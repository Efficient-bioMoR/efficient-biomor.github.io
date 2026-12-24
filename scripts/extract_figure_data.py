"""Read the values behind the paper's figures from their vector PDFs.

Usage: python3 scripts/extract_figure_data.py FIGURE_DIR
Writes static/data/figures.json. FIGURE_DIR is the figs/ folder of the paper source.
Needs PyMuPDF. Values printed in the paper (Tables 1-2, Figs. 4-5) are typed in from
the paper; curves, boxes and checkpoints are measured from the drawings.
"""
import json
import pathlib
import re
import sys

import fitz

FIGS = pathlib.Path(sys.argv[1])
ROOT = pathlib.Path(__file__).resolve().parent.parent
COLOR = {"Vanilla": (.6, .6, .6), "Recursive": (.9, .62, 0), "MoR": (.34, .71, .91), "bioMoR": (0, .62, .45)}


def page(name):
    return fitz.open(FIGS / f"{name}.pdf")[0]


def near(c, ref, tol=.02):
    return c is not None and all(abs(a - b) < tol for a, b in zip(c, ref))


def fit(pos, val):
    """Least-squares line through (position, tick value); fails if the ticks do not line up."""
    n = len(pos)
    assert n == len(val) and n > 1, (pos, val)
    mp, mv = sum(pos) / n, sum(val) / n
    b = sum((p - mp) * (v - mv) for p, v in zip(pos, val)) / sum((p - mp) ** 2 for p in pos)
    f = lambda p: mv + b * (p - mp)
    assert max(abs(f(p) - v) for p, v in zip(pos, val)) < .004 * (max(val) - min(val)), "ticks do not fit a line"
    return f


def grid(p, yvals, xvals):
    """Axis calibration from the long thin grid lines."""
    ys, xs = set(), set()
    for d in p.get_drawings():
        if d["type"] != "s" or len(d["items"]) != 1:
            continue
        r = d["rect"]
        if d.get("color") and min(d["color"]) > .5 and d["width"] < .7:
            if r.height < .01 and r.width > 60:
                ys.add(round(r.y0, 3))
            if r.width < .01 and r.height > 60:
                xs.add(round(r.x0, 3))
    return fit(sorted(ys, reverse=True), yvals), fit(sorted(xs), xvals)


def points(d):
    out = []
    for it in d["items"]:
        if it[0] == "l":
            for q in it[1:3]:
                if not out or abs(out[-1][0] - q.x) + abs(out[-1][1] - q.y) > 1e-4:
                    out.append((q.x, q.y))
    return out


def curves(name, yvals):
    p = page(name)
    fy, fx = grid(p, yvals, list(range(0, 55, 6)))
    res = {}
    for m, c in COLOR.items():
        line = max((d for d in p.get_drawings() if d["type"] == "s" and near(d.get("color"), c)),
                   key=lambda d: len(d["items"]))
        pts = [(fx(x), fy(y)) for x, y in points(line)]
        # matplotlib drops collinear points, so interpolate back to one value per epoch
        last = round(pts[-1][0])
        assert abs(pts[0][0] - 1) < .05, pts[0]
        band = max((d for d in p.get_drawings() if d["type"] == "f" and near(d.get("fill"), c)),
                   key=lambda d: d["rect"].width)
        bp = [(fx(x), fy(y)) for x, y in points(band)]
        mean, lo, hi = [], [], []
        for e in range(1, last + 1):
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                if x0 - .02 <= e <= x1 + .02:
                    mean.append(round(y0 + (y1 - y0) * (e - x0) / (x1 - x0), 3))
                    break
            ys = []
            for (x0, y0), (x1, y1) in zip(bp, bp[1:] + bp[:1]):
                if abs(x1 - x0) < 1e-3:
                    if abs(x0 - e) < .03:
                        ys += [y0, y1]
                elif min(x0, x1) - .03 <= e <= max(x0, x1) + .03:
                    ys.append(y0 + (y1 - y0) * (e - x0) / (x1 - x0))
            lo.append(round(min(ys), 3) if ys else mean[-1])
            hi.append(round(max(ys), 3) if ys else mean[-1])
        assert len(mean) == last
        assert all(a <= b + .02 and b <= c_ + .02 for a, b, c_ in zip(lo, mean, hi)), (name, m)
        res[m] = {"mean": mean, "lo": lo, "hi": hi}
    return res


def survival():
    p = page("survival_cindex")
    cols = [("bioMoR-Expert", (.44, .62, .71)), ("bioMoR-Token", (.11, .61, .57)), ("MoR-Expert", (.67, .65, .91)),
            ("MoR-Token", (.57, .31, .71)), ("Recursive", (.91, .64, .23)), ("Vanilla", (.91, .44, .44))]
    dr = p.get_drawings()
    ys = sorted({round(d["rect"].y0, 3) for d in dr if d["type"] == "s" and near(d.get("color"), (.6, .6, .6))
                 and d["rect"].height < .01 and d["rect"].width > 60}, reverse=True)
    fy = fit(ys, [40, 50, 60, 70, 80, 90])
    black = [d["rect"] for d in dr if d["type"] == "s" and near(d.get("color"), (0, 0, 0))]
    out = {}
    for k, name in enumerate(["PAN-2M", "KIRP", "COAD", "UCEC", "HNSC"]):
        rows = {}
        for m, c in cols:
            box = sorted((d["rect"] for d in dr if d.get("fill") and near(d["fill"], c) and d["rect"].y1 < 135),
                         key=lambda r: r.x0)[k]
            cx = (box.x0 + box.x1) / 2
            stem = [r for r in black if r.width < .01 and abs(r.x0 - cx) < .05]
            med = [r for r in black if r.height < .01 and abs(r.x0 - box.x0) < .05 and abs(r.x1 - box.x1) < .05]
            assert len(stem) == 2 and len(med) == 1, (name, m, len(stem), len(med))
            rows[m] = [round(fy(v), 1) for v in (max(r.y1 for r in stem), box.y1, med[0].y0, box.y0,
                                                  min(r.y0 for r in stem))]
        if name != "PAN-2M":  # the paper's Figure 2 shows the four TCGA cohorts only
            out[name] = rows
    return out


def checkpoints():
    p = page("tcell_pointdiagram")
    fy, fx = grid(p, [45, 50, 55, 60, 65, 70, 75], [20, 40, 60])
    out = {}
    for m, c in COLOR.items():
        ln = max((d for d in p.get_drawings() if d["type"] == "s" and near(d.get("color"), c)
                  and d["rect"].height < .01), key=lambda d: d["rect"].width)["rect"]
        bx = max((d for d in p.get_drawings() if d["type"] == "f" and near(d.get("fill"), c)
                  and abs(d["rect"].width - ln.width) < .1), key=lambda d: d["rect"].height)["rect"]
        out[m] = {"best_f1_epoch": round(fx(ln.x0)), "best_loss_epoch": round(fx(ln.x1)),
                  "f1": round(fy(ln.y0), 1), "lo": round(fy(bx.y1), 1), "hi": round(fy(bx.y0), 1)}
    return out


def table1():
    """Table 1 is read from index.html, which holds it in full."""
    t = (ROOT / "index.html").read_text()
    t = t[t.index('id="results"'):t.index('id="sota"')]
    data, metric = [], None
    for tr in re.findall(r"<tr.*?</tr>", t, re.S):
        td = [re.sub(r"<[^>]+>", "", x).replace("&mdash;", "").replace("(ours)", "").strip()
              for x in re.findall(r"<td.*?</td>", tr, re.S)]
        if len(td) == 1:
            metric = td[0]
        elif len(td) == 12:
            v = [[float(q) for q in x.split("&plusmn;")] for x in td[3:11]]
            avg = float(td[11])
            assert abs(sum(a for a, _ in v) / 8 - avg) < .06, (td[0], avg)
            data.append({"metric": metric, "model": f"{td[0]}{'-' + td[1] if td[1] else ''}", "values": v, "avg": avg})
    assert len(data) == 12
    return {"datasets": ["Segerstolpe", "Lung", "T-cell", "Muraro", "Spleen", "BLCA", "PAN-2M", "PAN-3M"], "rows": data}


def main():
    sota = {}
    words = page("sota_compare").get_text()
    a, b = words.split("(a) PANCANCER")[0], words.split("(b) LUNG")[0].split("(a) PANCANCER")[1]
    P = [["bioMoR", .86, .01], ["scBiGNN", .84, .01], ["CNN(ei)", .79, .02], ["P-NET", .78, .01],
         ["Random Forest", .63, .03], ["Pathformer", .55, .09], ["MOGONET", .33, .24]]
    L = [["bioMoR", .80, .01], ["TabNet", .78, .03], ["Random Forest", .76, .00], ["Linear", .75, .00],
         ["TOSICA", .74, .01], ["NearestCentroid", .68, .00], ["scTransSort", .66, .03]]
    for rows, txt in ((P, a + words.split("(a) PANCANCER")[1].split("bioMoR")[0]),
                      (L, b + words.split("(b) LUNG")[1])):
        for n, m, s in rows:
            assert n in txt and f"{m:.2f}" in txt and f"±{s:.2f}" in txt, (n, m, s)
    sota = {"PAN-2M": P, "Lung": L}

    abl = {"Spleen": [[50.3, 2.0], [51.4, 1.7], [61.5, 1.3], [62.5, 1.0]],
           "Segerstolpe": [[63.2, 4.9], [66.6, 2.7], [66.7, 5.4], [76.7, 6.4]],
           "Xin": [[70.1, 7.0], [66.1, .7], [73.8, 5.5], [77.3, 6.0]],
           "PAN-3M": [[97.0, .7], [95.7, 1.4], [97.3, 1.0], [98.6, .7]]}
    txt = page("ablation_bar").get_text()
    for r in abl.values():
        for m, s in r:
            assert f"{m}±{s}" in txt, (m, s)

    depth = {"Vanilla": {"4": [1.0, 52.1, 3.5]},
             "Recursive": {"2": [.5, 53.0, 2.0], "3": [.75, 49.8, 4.4], "4": [1.0, 50.5, 3.5]},
             "MoR-Expert": {"2": [.42, 50.6, 4.9], "3": [.59, 52.3, 2.4], "4": [.76, 50.9, 4.7]},
             "MoR-Token": {"2": [.42, 50.7, 2.2], "3": [.52, 55.8, 3.0], "4": [.56, 50.4, 2.2]},
             "bioMoR-Expert": {"2": [.42, 69.2, .7], "3": [.59, 69.6, .6], "4": [.76, 70.0, 1.9]},
             "bioMoR-Token": {"2": [.42, 68.6, 1.7], "3": [.52, 68.6, .9], "4": [.56, 69.8, 1.2]}}

    ck = checkpoints()
    printed = {"Vanilla": 49.5, "Recursive": 50.5, "MoR": 48.3, "bioMoR": 69.9}
    for m, v in printed.items():
        assert abs(ck[m]["f1"] - v) < .15, (m, ck[m], v)
        ck[m]["f1"] = v
    out = {"table1": table1(), "sota": sota, "survival": survival(),
           "ablation": {"sites": ["Router", "Attention bias", "Embedding", "All three"], "data": abl,
                        "rank": [3.5, 3.5, 2.0, 1.0]},
           "tcell": {"loss": curves("tcell_loss", [.5, 1, 1.5, 2]), "f1": curves("tcell_val_f1", list(range(0, 71, 10))),
                     "checkpoints": ck, "depth": depth}}
    f = ROOT / "static/data/figures.json"
    f.parent.mkdir(exist_ok=True)
    f.write_text(json.dumps(out, separators=(",", ":")) + "\n")
    print("wrote", f, f.stat().st_size, "bytes")


main()
