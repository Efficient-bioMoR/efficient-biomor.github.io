/* Interactive figures for the bioMoR project page.
   Plain JavaScript and SVG; no libraries. Values come from static/data/figures.json,
   which scripts/extract_figure_data.py builds from the paper's own figures and tables. */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var COLOR = { Vanilla: '#7b8794', Recursive: '#c97a00', MoR: '#2f7fc4', bioMoR: '#138a5b' };
  var INK = '#17212b', MUTED = '#5a6675', LINE = '#e2e8ee';
  var base = function (m) { return m.split('-')[0]; };
  var color = function (m) { return COLOR[base(m)]; };
  var fmt = function (v, d) { return v.toFixed(d === undefined ? 1 : d); };

  /* ---------- small helpers ---------- */
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }
  function s(parent, tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e);
    return e;
  }
  function svg(w, ht, label) {
    var e = document.createElementNS(NS, 'svg');
    e.setAttribute('viewBox', '0 0 ' + w + ' ' + ht);
    e.setAttribute('width', w); e.setAttribute('height', ht);
    e.setAttribute('role', 'group'); e.setAttribute('aria-label', label);
    return e;
  }
  function scale(d0, d1, r0, r1) { return function (v) { return r0 + (v - d0) / (d1 - d0) * (r1 - r0); }; }

  /* ---------- tooltip ---------- */
  var tip = h('div', { class: 'ix-tip', role: 'status', hidden: '' });
  document.body.appendChild(tip);
  function showTip(html, x, y) {
    tip.innerHTML = html; tip.hidden = false;
    var w = tip.offsetWidth, ht = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x + 14)) + 'px';
    tip.style.top = (y - ht - 12 > 8 ? y - ht - 12 : y + 18) + 'px';
  }
  function hideTip() { tip.hidden = true; }
  window.addEventListener('scroll', hideTip, { passive: true });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideTip(); });
  // hover, tap and keyboard focus all open the same tooltip
  function hot(el, html) {
    el.setAttribute('tabindex', '0'); el.setAttribute('role', 'img');
    var tmp = h('div', { html: html.replace(/<br>/g, ', ') }); el.setAttribute('aria-label', tmp.textContent);
    el.classList.add('ix-hot');
    el.addEventListener('pointermove', function (e) { showTip(html, e.clientX, e.clientY); });
    el.addEventListener('pointerdown', function (e) { showTip(html, e.clientX, e.clientY); });
    el.addEventListener('pointerleave', hideTip);
    el.addEventListener('focus', function () {
      var r = el.getBoundingClientRect(); showTip(html, r.left + r.width / 2, r.top);
    });
    el.addEventListener('blur', hideTip);
  }

  /* ---------- controls ---------- */
  function choices(host, label, items, start, onPick) {
    var row = h('div', { class: 'ix-seg', role: 'group', 'aria-label': label });
    row.appendChild(h('span', { class: 'ix-lab', text: label }));
    var btns = items.map(function (it) {
      var b = h('button', { type: 'button', text: it[1], 'aria-pressed': String(it[0] === start) });
      b.addEventListener('click', function () { set(it[0]); });
      row.appendChild(b);
      return b;
    });
    function set(v) {
      items.forEach(function (it, i) { btns[i].setAttribute('aria-pressed', String(it[0] === v)); });
      onPick(v);
    }
    host.appendChild(row);
    return set;
  }
  // legend whose entries can be pressed to focus one model; press again to clear
  function legend(host, items, onFocus) {
    var row = h('div', { class: 'ix-legend', role: 'group', 'aria-label': 'Highlight a model' }), on = null;
    items.forEach(function (it) {
      var b = h('button', { type: 'button', 'aria-pressed': 'false' }, [
        h('i', { class: it.hollow ? 'hollow' : '', style: '--c:' + it.color }), h('span', { text: it.name })]);
      b.addEventListener('click', function () {
        on = on === it.name ? null : it.name;
        Array.prototype.forEach.call(row.children, function (c) { c.setAttribute('aria-pressed', String(c === b && on !== null)); });
        onFocus(on);
      });
      row.appendChild(b);
    });
    host.appendChild(row);
  }
  // draw now and again whenever the width changes
  function responsive(host, draw) {
    var last = 0;
    function run(force) {
      var w = Math.floor(host.clientWidth);
      if (w < 40 || (!force && w === last)) return;
      last = w; host.replaceChildren(); draw(host, w);
    }
    if (window.ResizeObserver) new ResizeObserver(function () { run(false); }).observe(host);
    else window.addEventListener('resize', function () { run(false); });
    run(true);
    return function () { run(true); };
  }
  function table(host, head, rows) {
    var d = host.closest('.fig-card').querySelector('.paper-fig');
    var t = h('table', { class: 'table is-narrow is-fullwidth ix-table' }, [
      h('thead', {}, [h('tr', {}, head.map(function (x) { return h('th', { text: x, scope: 'col' }); }))]),
      h('tbody', {}, rows.map(function (r) {
        return h('tr', {}, r.map(function (x, i) { return h(i ? 'td' : 'th', { text: String(x) }); }));
      }))]);
    d.appendChild(h('div', { class: 'table-container' }, [t]));
  }
  function xaxis(g, x, ticks, y0, y1, f) {
    ticks.forEach(function (v) {
      s(g, 'line', { x1: x(v), x2: x(v), y1: y0, y2: y1, stroke: LINE });
      s(g, 'text', { x: x(v), y: y1 + 17, 'text-anchor': 'middle', class: 'tk' }, f ? f(v) : v);
    });
  }
  function yaxis(g, y, ticks, x0, x1, f) {
    ticks.forEach(function (v) {
      s(g, 'line', { x1: x0, x2: x1, y1: y(v), y2: y(v), stroke: LINE });
      s(g, 'text', { x: x0 - 7, y: y(v) + 4, 'text-anchor': 'end', class: 'tk' }, f ? f(v) : v);
    });
  }
  function dot(g, x, y, r, c, hollow) {
    return s(g, 'circle', { cx: x, cy: y, r: r, fill: hollow ? '#fff' : c, stroke: hollow ? c : '#fff', 'stroke-width': hollow ? 2.5 : 1.5 });
  }

  function star(g, x, y, r, c) {
    var pts = [];
    for (var i = 0; i < 10; i++) { var a = Math.PI * (i / 5 - .5), q = i % 2 ? r * .42 : r; pts.push((x + q * Math.cos(a)) + ',' + (y + q * Math.sin(a))); }
    s(g, 'polygon', { points: pts.join(' '), fill: c, stroke: '#fff', 'stroke-width': 1.2, 'stroke-linejoin': 'round' });
  }

  // horizontal rows of mean +/- SD; the common form for Table 1 and the external baselines
  function meanRows(host, w, rows, dom, ticks, digits, label, ref) {
    var L = Math.min(150, w * .34), R = 62, rh = 36, T = 8, H = T + rows.length * rh + 44;
    var g = svg(w, H, label), x = scale(dom[0], dom[1], L, w - R);
    rows.forEach(function (r, i) { if (r.ours) s(g, 'rect', { x: 0, y: T + rh * i, width: w, height: rh, fill: '#eef7f2' }); });
    xaxis(g, x, ticks, T, T + rows.length * rh);
    s(g, 'text', { x: (L + w - R) / 2, y: H - 6, 'text-anchor': 'middle', class: 'ax' }, label);
    if (ref !== undefined) s(g, 'line', { x1: x(ref), x2: x(ref), y1: T, y2: T + rows.length * rh, stroke: COLOR.bioMoR, 'stroke-dasharray': '4 4', opacity: .7 });
    rows.forEach(function (r, i) {
      var y = T + rh * (i + .5), row = s(g, 'g', {});
      s(row, 'rect', { x: 0, y: y - rh / 2, width: w, height: rh, fill: 'transparent' });
      s(row, 'text', { x: L - 12, y: y + 4, 'text-anchor': 'end', class: 'nm' + (r.ours ? ' ours' : '') }, r.name);
      if (r.sd) {
        s(row, 'line', { x1: x(Math.max(dom[0], r.mean - r.sd)), x2: x(Math.min(dom[1], r.mean + r.sd)), y1: y, y2: y, stroke: r.color, 'stroke-width': 3, 'stroke-linecap': 'round', opacity: .35 });
      }
      dot(row, x(r.mean), y, 6.5, r.color, r.hollow);
      s(row, 'text', { x: w - 4, y: y + 4, 'text-anchor': 'end', class: 'val' }, fmt(r.mean, digits));
      hot(row, r.tip);
    });
    host.appendChild(g);
  }

  /* ---------- Figure 1: guided tour of the overview ---------- */
  var TOUR = [
    { t: 'Whole figure', r: null, h: 'How the pieces fit', b: 'Genes or pathways become tokens. One Transformer block is reused at every depth, and the biology graph enters at three numbered sites. Pick a part to zoom in.' },
    { t: 'Input', r: [.004, .385, .175, .9], h: 'Input: cells or tumors', b: 'Single-cell data enter as gene expression. Multi-omics data are first pooled into named Reactome pathways, so every token is a gene or a pathway that a biologist can read.' },
    { t: 'Biology graph', r: [.385, .01, .742, .275], h: 'Biological knowledge', b: 'Gene co-expression (single-cell) or curated Reactome relations (multi-omics) form one fixed graph, <i>A</i>. The same graph feeds all three sites.' },
    { t: '1 · Smoothing', r: [.192, .33, .395, .9], h: 'Site 1: embedding smoothing', b: 'Each token takes in some of its biological neighbors before recursion starts: <span class="eq">T&#771; = (1 &minus; &lambda;)&thinsp;T + &lambda;&thinsp;A&thinsp;T</span>, with &lambda; learned.' },
    { t: '2 · Routing', r: [.41, .33, .717, .9], h: 'Site 2: biology-guided routing', b: 'A router scores each token and keeps the top <i>k</i>. bioMoR adds a learned correction from the token\u2019s neighborhood. The correction starts at zero, so training begins as plain MoR.' },
    { t: '3 · Attention', r: [.71, .28, .84, .9], h: 'Site 3: attention bias', b: 'Related tokens attend to each other more: <span class="eq">softmax(QK<sup>&top;</sup>/&radic;d + &lambda;<sub>attn</sub>&thinsp;1[A&nbsp;&gt;&nbsp;0])&thinsp;V</span>.' },
    { t: 'Recursion', r: [.41, .41, .84, 1], h: 'Recursion: more depth, same parameters', b: 'Kept tokens pass through the same shared block again, up to <i>K</i> times. Depth adds computation but no parameters.' },
    { t: 'Output', r: [.855, .36, 1, .9], h: 'Output', b: 'The final tokens predict a cell type or state, or a survival risk.' }
  ];
  function overview(host) {
    var img = h('img', { src: 'static/images/figures/overview.png', alt: 'bioMoR overview: genomic tokenization and three biology-injection sites in a weight-shared recursive Transformer' });
    var spot = h('div', { class: 'spot' }), stage = h('div', { class: 'stage' }, [img, spot]);
    var view = h('div', { class: 'ix-tour' }, [stage]), text = h('div', { class: 'ix-say', 'aria-live': 'polite' });
    var bar = h('div', { class: 'ix-bar' }), at = 0, timer = null;
    var set = choices(bar, 'Look at', TOUR.map(function (t, i) { return [i, t.t]; }), 0, function (i) { go(i); });
    var play = h('button', { type: 'button', class: 'ix-play', text: 'Play tour' });
    bar.appendChild(play);
    function stop() { clearInterval(timer); timer = null; play.textContent = 'Play tour'; }
    play.addEventListener('click', function () {
      if (timer) { stop(); return; }
      play.textContent = 'Pause'; step();
      timer = setInterval(step, 5000);
    });
    function step() { var n = at + 1; auto = true; set(n >= TOUR.length ? 0 : n); auto = false; if (n >= TOUR.length) stop(); }
    var auto = false;
    function go(i) {
      if (!auto && timer) stop();
      at = i; var t = TOUR[i], r = t.r;
      text.innerHTML = '<b>' + t.h + '.</b> ' + t.b;
      if (!r) { stage.style.transform = 'none'; spot.style.opacity = 0; return; }
      var z = Math.max(1, Math.min(2.6, .92 / (r[2] - r[0]), .92 / (r[3] - r[1])));
      var lim = function (c) { return Math.max(1 - z, Math.min(0, .5 - z * c)) * 100; };
      stage.style.transform = 'translate(' + lim((r[0] + r[2]) / 2) + '%,' + lim((r[1] + r[3]) / 2) + '%) scale(' + z + ')';
      spot.style.cssText = 'opacity:1;left:' + r[0] * 100 + '%;top:' + r[1] * 100 + '%;width:' + (r[2] - r[0]) * 100 + '%;height:' + (r[3] - r[1]) * 100 + '%';
    }
    host.append(bar, view, text); go(0);
  }

  /* ---------- Table 1 explorer ---------- */
  function table1(host, D) {
    var T = D.table1, metric = 'Macro-F1', ds = -1, bar = h('div', { class: 'ix-bar' }), plot = h('div', { class: 'ix-plot' });
    var note = h('div', { class: 'ix-say', 'aria-live': 'polite' }), redraw;
    host.append(bar, plot, note);
    choices(bar, 'Metric', [['Macro-F1', 'Macro-F1'], ['Balanced accuracy', 'Balanced accuracy']], metric, function (v) { metric = v; redraw(); });
    choices(bar, 'Dataset', [[-1, 'Average']].concat(T.datasets.map(function (d, i) { return [i, d]; })), -1, function (v) { ds = v; redraw(); });
    redraw = responsive(plot, function (el, w) {
      var where = ds < 0 ? 'average of eight datasets' : T.datasets[ds];
      var rows = T.rows.filter(function (r) { return r.metric === metric; }).map(function (r) {
        var v = ds < 0 ? [r.avg, 0] : r.values[ds], ours = base(r.model) === 'bioMoR';
        return { name: r.model, mean: v[0], sd: v[1], ours: ours, color: color(r.model), hollow: /Token/.test(r.model),
          tip: '<b>' + r.model + '</b><br>' + metric + ' ' + fmt(v[0]) + (v[1] ? ' \u00b1 ' + fmt(v[1]) : '') + '<br>' + where };
      });
      var top = function (o) { return rows.filter(function (r) { return r.ours === o; }).reduce(function (a, b) { return b.mean > a.mean ? b : a; }); };
      var a = top(true), b = top(false), d = a.mean - b.mean;
      var lo = Math.min.apply(0, rows.map(function (r) { return r.mean - r.sd; })), hi = Math.max.apply(0, rows.map(function (r) { return r.mean + r.sd; }));
      lo = Math.floor((lo - 2) / 10) * 10; hi = Math.min(100, Math.ceil((hi + 1) / 10) * 10);
      var ticks = []; for (var t = lo; t <= hi; t += 10) ticks.push(t);
      meanRows(el, w, rows, [lo, hi], ticks, 1, metric + ' (%), ' + where, b.mean);
      note.innerHTML = '<b>' + a.name + '</b> is ' + fmt(Math.abs(d)) + ' points ' + (d >= 0 ? 'above' : 'below') + ' the strongest baseline here, ' + b.name + ' (dashed line).';
    });
  }

  /* ---------- external baselines ---------- */
  function sota(host, D) {
    var ds = 'PAN-2M', bar = h('div', { class: 'ix-bar' }), plot = h('div', { class: 'ix-plot' }), redraw;
    host.append(bar, plot);
    choices(bar, 'Dataset', [['PAN-2M', '(a) PAN-2M, pathways'], ['Lung', '(b) Lung, single-cell']], ds, function (v) { ds = v; redraw(); });
    redraw = responsive(plot, function (el, w) {
      var R = D.sota[ds];
      meanRows(el, w, R.map(function (r, i) {
        var gap = R[0][1] - r[1];
        return { name: r[0], mean: r[1], sd: r[2], ours: !i, color: i ? COLOR.Vanilla : COLOR.bioMoR,
          tip: '<b>' + r[0] + '</b><br>macro-F1 ' + fmt(r[1], 2) + ' \u00b1 ' + fmt(r[2], 2) + (i ? '<br>' + fmt(gap, 2) + ' below bioMoR' : '') };
      }), [0, 1], [0, .2, .4, .6, .8, 1], 2, 'Macro-F1 on ' + ds + ' (mean and SD)', R[0][1]);
    });
    var rows = [];
    Object.keys(D.sota).forEach(function (k) { D.sota[k].forEach(function (r) { rows.push([k, r[0], fmt(r[1], 2) + ' \u00b1 ' + fmt(r[2], 2)]); }); });
    table(host, ['Dataset', 'Model', 'Macro-F1'], rows);
  }

  /* ---------- survival ---------- */
  function survival(host, D) {
    var names = Object.keys(D.survival.KIRP), focus = null, redraw;
    legend(host, names.map(function (n) { return { name: n, color: color(n), hollow: /Token/.test(n) }; }), function (f) { focus = f; redraw(); });
    var plot = h('div', { class: 'ix-plot' }); host.appendChild(plot);
    redraw = responsive(plot, function (el, w) {
      var n = w > 640 ? 4 : w > 380 ? 2 : 1, pw = Math.floor(w / n), ph = 270;
      var g = svg(w, Math.ceil(4 / n) * ph, 'C-index on four TCGA cohorts');
      Object.keys(D.survival).forEach(function (c, i) {
        var ox = (i % n) * pw, oy = Math.floor(i / n) * ph, y = scale(40, 90, oy + ph - 24, oy + 32), x0 = ox + 34, x1 = ox + pw - 6, st = (x1 - x0) / names.length;
        s(g, 'text', { x: (x0 + x1) / 2, y: oy + 18, 'text-anchor': 'middle', class: 'hd' }, c);
        yaxis(g, y, [40, 50, 60, 70, 80, 90], x0, x1);
        names.forEach(function (m, k) {
          var v = D.survival[c][m], cx = x0 + st * (k + .5), bw = Math.min(20, st * .62), tok = /Token/.test(m), col = color(m);
          var b = s(g, 'g', { opacity: focus && focus !== m ? .15 : 1 });
          s(b, 'rect', { x: cx - st / 2, y: y(90), width: st, height: y(40) - y(90), fill: 'transparent' });
          s(b, 'line', { x1: cx, x2: cx, y1: y(v[0]), y2: y(v[4]), stroke: col, 'stroke-width': 1.5 });
          s(b, 'rect', { x: cx - bw / 2, y: y(v[3]), width: bw, height: y(v[1]) - y(v[3]), rx: 3, fill: tok ? '#fff' : col, stroke: col, 'stroke-width': 2 });
          s(b, 'line', { x1: cx - bw / 2, x2: cx + bw / 2, y1: y(v[2]), y2: y(v[2]), stroke: tok ? col : '#fff', 'stroke-width': 2 });
          hot(b, '<b>' + m + '</b> on ' + c + '<br>center ' + fmt(v[2]) + '<br>box ' + fmt(v[1]) + '\u2013' + fmt(v[3]) + '<br>whiskers ' + fmt(v[0]) + '\u2013' + fmt(v[4]));
        });
      });
      el.appendChild(g);
    });
    var rows = [];
    Object.keys(D.survival).forEach(function (c) { names.forEach(function (m) { var v = D.survival[c][m]; rows.push([c, m, fmt(v[2]), fmt(v[1]) + '\u2013' + fmt(v[3]), fmt(v[0]) + '\u2013' + fmt(v[4])]); }); });
    table(host, ['Cohort', 'Model', 'Center line', 'Box', 'Whiskers'], rows);
  }

  /* ---------- ablation ---------- */
  function ablation(host, D) {
    var A = D.ablation, on = 3, bar = h('div', { class: 'ix-bar' }), plot = h('div', { class: 'ix-plot' }), note = h('div', { class: 'ix-say', 'aria-live': 'polite' }), redraw;
    host.append(bar, plot, note);
    choices(bar, 'Inject biology at', A.sites.map(function (n, i) { return [i, n]; }), on, function (v) { on = v; redraw(); });
    var sets = Object.keys(A.data);
    redraw = responsive(plot, function (el, w) {
      var L = Math.min(104, w * .27), R = 54, rh = 54, T = 8, H = T + sets.length * rh + 42, g = svg(w, H, 'Injection-site ablation'), x = scale(45, 100, L, w - R);
      xaxis(g, x, [50, 60, 70, 80, 90, 100], T, T + sets.length * rh);
      s(g, 'text', { x: (L + w - R) / 2, y: H - 6, 'text-anchor': 'middle', class: 'ax' }, 'Macro-F1 (%)');
      sets.forEach(function (d, i) {
        var y = T + rh * (i + .5), v = A.data[d];
        s(g, 'text', { x: L - 12, y: y + 4, 'text-anchor': 'end', class: 'nm' }, d);
        s(g, 'line', { x1: x(Math.min.apply(0, v.map(function (q) { return q[0]; }))), x2: x(v[3][0]), y1: y, y2: y, stroke: '#c8d2db', 'stroke-width': 2 });
        [0, 1, 2, 3].filter(function (k) { return k !== on; }).concat(on).forEach(function (k) {
          var p = s(g, 'g', {});
          if (k === on) s(p, 'line', { x1: x(v[k][0] - v[k][1]), x2: x(Math.min(100, v[k][0] + v[k][1])), y1: y, y2: y, stroke: COLOR.bioMoR, 'stroke-width': 9, opacity: .22, 'stroke-linecap': 'round' });
          dot(p, x(v[k][0]), y, k === on ? 8 : 5.5, k === on ? COLOR.bioMoR : '#a9b5c0');
          hot(p, '<b>' + A.sites[k] + '</b> on ' + d + '<br>macro-F1 ' + fmt(v[k][0]) + ' \u00b1 ' + fmt(v[k][1]));
        });
        s(g, 'text', { x: w - 4, y: y + 4, 'text-anchor': 'end', class: 'val' }, fmt(v[on][0]));
      });
      el.appendChild(g);
      note.innerHTML = '<b>' + A.sites[on] + '</b> has average rank ' + fmt(A.rank[on]) + ' of 4 across these datasets (1 is best). Gray dots are the other three choices.';
    });
    table(host, ['Dataset'].concat(A.sites), sets.map(function (d) { return [d].concat(A.data[d].map(function (v) { return fmt(v[0]) + ' \u00b1 ' + fmt(v[1]); })); }));
  }

  /* ---------- T-cell efficiency: four linked panels ---------- */
  function efficiency(host, D) {
    var E = D.tcell, M = ['Vanilla', 'Recursive', 'MoR', 'bioMoR'], focus = null, epoch = 20, route = 'Expert', draws = [];
    var all = function () { draws.forEach(function (f) { f(); }); };
    legend(host, M.map(function (m) { return { name: m, color: COLOR[m] }; }), function (f) { focus = f; all(); });
    var ctl = h('div', { class: 'ix-bar' }), rng = h('input', { type: 'range', min: 1, max: 55, value: epoch, id: 'ep' }), out = h('output', { for: 'ep', text: 'epoch ' + epoch });
    ctl.appendChild(h('div', { class: 'ix-range' }, [h('label', { for: 'ep', class: 'ix-lab', text: 'Epoch in (a) and (b)' }), rng, out]));
    host.appendChild(ctl);
    function setEpoch(e) { e = Math.max(1, Math.min(55, e)); if (e === epoch) return; epoch = e; rng.value = e; out.textContent = 'epoch ' + e; draws[0](); draws[1](); }
    rng.addEventListener('input', function () { setEpoch(+rng.value); });
    var grid = h('div', { class: 'ix-grid2' }); host.appendChild(grid);
    function panel(title) { var b = h('div', { class: 'ix-plot' }), p = h('div', { class: 'ix-panel' }, [h('h3', { text: title }), b]); grid.appendChild(p); return [b, p]; }
    function dim(m) { return focus && focus !== m ? .12 : 1; }

    function lines(key, title, dom, ticks, digits, unit) {
      var b = panel(title)[0];
      draws.push(responsive(b, function (el, w) {
        var L = 38, H = 300, T = 10, B = 86, g = svg(w, H, title), x = scale(1, 55, L, w - 12), y = scale(dom[0], dom[1], H - B, T);
        yaxis(g, y, ticks, L, w - 12);
        [1, 10, 20, 30, 40, 50].forEach(function (v) { s(g, 'text', { x: x(v), y: H - B + 17, 'text-anchor': 'middle', class: 'tk' }, v); });
        s(g, 'text', { x: (L + w) / 2, y: H - B + 34, 'text-anchor': 'middle', class: 'ax' }, 'epoch');
        M.forEach(function (m) {
          var v = E[key][m], up = v.hi.map(function (q, i) { return x(i + 1) + ',' + y(q); }), dn = v.lo.map(function (q, i) { return x(i + 1) + ',' + y(q); }).reverse();
          s(g, 'polygon', { points: up.concat(dn).join(' '), fill: COLOR[m], opacity: .13 * dim(m) });
          s(g, 'polyline', { points: v.mean.map(function (q, i) { return x(i + 1) + ',' + y(q); }).join(' '), fill: 'none', stroke: COLOR[m], 'stroke-width': m === 'bioMoR' ? 3 : 2, 'stroke-linejoin': 'round', opacity: dim(m) });
        });
        s(g, 'line', { x1: x(epoch), x2: x(epoch), y1: T, y2: H - B, stroke: INK, 'stroke-width': 1, 'stroke-dasharray': '3 3' });
        var cw = (w - L) / 4;
        M.forEach(function (m, i) {
          var v = E[key][m].mean[epoch - 1];
          if (v !== undefined) { var c = dot(g, x(epoch), y(v), 5, COLOR[m]); c.setAttribute('opacity', dim(m)); }
          s(g, 'circle', { cx: L + cw * i + 5, cy: H - 28, r: 4.5, fill: COLOR[m] });
          s(g, 'text', { x: L + cw * i + 14, y: H - 24, class: 'tk' }, m);
          s(g, 'text', { x: L + cw * i + 14, y: H - 7, class: 'val' }, v === undefined ? 'stopped' : fmt(v, digits) + unit);
        });
        var hit = s(g, 'rect', { x: L, y: T, width: w - L - 12, height: H - B - T, fill: 'transparent', style: 'cursor:crosshair;touch-action:pan-y' });
        var mv = function (e) { var r = g.getBoundingClientRect(); setEpoch(Math.round(1 + ((e.clientX - r.left) * w / r.width - L) / (w - 12 - L) * 54)); };
        hit.addEventListener('pointermove', mv); hit.addEventListener('pointerdown', mv);
        el.appendChild(g);
      }));
    }
    lines('loss', '(a) Training loss', [0, 2.25], [0, .5, 1, 1.5, 2], 2, '');
    lines('f1', '(b) Validation macro-F1 (%)', [0, 75], [0, 20, 40, 60], 1, '');

    var c = panel('(c) Test macro-F1 at the chosen checkpoint')[0];
    draws.push(responsive(c, function (el, w) {
      var L = 38, H = 300, T = 10, B = 64, g = svg(w, H, 'Checkpoints'), x = scale(10, 60, L, w - 16), y = scale(44, 74, H - B, T);
      yaxis(g, y, [45, 50, 55, 60, 65, 70], L, w - 12);
      [10, 20, 30, 40, 50, 60].forEach(function (v) { s(g, 'text', { x: x(v), y: H - B + 17, 'text-anchor': 'middle', class: 'tk' }, v); });
      s(g, 'text', { x: (L + w) / 2, y: H - B + 34, 'text-anchor': 'middle', class: 'ax' }, 'training epoch of the checkpoint');
      s(g, 'text', { x: (L + w) / 2, y: H - 8, 'text-anchor': 'middle', class: 'tk' }, '\u2605 best validation macro-F1    \u25cb lowest validation loss');
      M.forEach(function (m) {
        var v = E.checkpoints[m], col = COLOR[m], p = s(g, 'g', { opacity: dim(m) });
        s(p, 'rect', { x: x(v.best_f1_epoch), y: y(v.hi), width: x(v.best_loss_epoch) - x(v.best_f1_epoch), height: y(v.lo) - y(v.hi), fill: col, opacity: .1 });
        s(p, 'line', { x1: x(v.best_f1_epoch), x2: x(v.best_loss_epoch), y1: y(v.f1), y2: y(v.f1), stroke: col, 'stroke-width': 2.5 });
        star(p, x(v.best_f1_epoch), y(v.f1), 10, col);
        dot(p, x(v.best_loss_epoch), y(v.f1), 6, col, true);
        hot(p, '<b>' + m + '</b>: test macro-F1 ' + fmt(v.f1) + '<br>\u2605 epoch ' + v.best_f1_epoch + '<br>\u25cb epoch ' + v.best_loss_epoch);
      });
      s(g, 'text', { x: x(45), y: y(E.checkpoints.bioMoR.f1) - 14, 'text-anchor': 'middle', class: 'nm ours' }, 'bioMoR 69.9');
      el.appendChild(g);
    }));

    var dp = panel('(d) Test macro-F1 against compute'), dbar = h('div', { class: 'ix-bar' });
    dp[1].insertBefore(dbar, dp[0]);
    choices(dbar, 'Routing', [['Expert', 'Expert'], ['Token', 'Token']], route, function (v) { route = v; draws[3](); });
    draws.push(responsive(dp[0], function (el, w) {
      var L = 38, H = 262, T = 10, B = 44, g = svg(w, H, 'Macro-F1 against FLOPs'), x = scale(.35, 1.05, L, w - 14), y = scale(44, 74, H - B, T);
      yaxis(g, y, [45, 50, 55, 60, 65, 70], L, w - 12);
      [.4, .6, .8, 1].forEach(function (v) { s(g, 'text', { x: x(v), y: H - B + 17, 'text-anchor': 'middle', class: 'tk' }, fmt(v)); });
      s(g, 'text', { x: (L + w) / 2, y: H - 6, 'text-anchor': 'middle', class: 'ax' }, 'FLOPs, as a fraction of Vanilla');
      M.forEach(function (m) {
        var V = E.depth[m] || E.depth[m + '-' + route], ks = Object.keys(V), big = m === 'Vanilla' ? 17 : 11;
        s(g, 'polyline', { points: ks.map(function (k) { return x(V[k][0]) + ',' + y(V[k][1]); }).join(' '), fill: 'none', stroke: COLOR[m], 'stroke-width': 2, 'stroke-dasharray': '4 4', opacity: .6 * dim(m) });
        ks.forEach(function (k) {
          var v = V[k], p = s(g, 'g', { opacity: dim(m) });
          s(p, 'circle', { cx: x(v[0]), cy: y(v[1]), r: big, fill: COLOR[m], stroke: '#fff', 'stroke-width': 1.5, 'fill-opacity': .88 });
          s(p, 'text', { x: x(v[0]), y: y(v[1]) + 3.5, 'text-anchor': 'middle', class: 'in' }, 'K' + k);
          hot(p, '<b>' + m + '</b>, K = ' + k + '<br>macro-F1 ' + fmt(v[1]) + ' \u00b1 ' + fmt(v[2]) + '<br>' + (v[0] < 1 ? Math.round((1 - v[0]) * 100) + '% fewer FLOPs than Vanilla' : 'same FLOPs as Vanilla') + '<br>' + (m === 'Vanilla' ? '300K' : '75K') + ' parameters');
        });
      });
      el.appendChild(g);
    }));
    table(host, ['Model', 'K', 'FLOPs vs Vanilla', 'Macro-F1'], Object.keys(E.depth).reduce(function (a, m) {
      return a.concat(Object.keys(E.depth[m]).map(function (k) { var v = E.depth[m][k]; return [m, k, fmt(v[0], 2), fmt(v[1]) + ' \u00b1 ' + fmt(v[2])]; }));
    }, []));
  }

  /* ---------- UMAP: filters the paper's own image by color ---------- */
  function umap(host) {
    // crop and label boxes, in units of the 1200 x 1104 layout of umap_viz.png
    var P = [['Vanilla', .81, [85, 95, 535, 445], [328, 394, 534, 442]], ['Recursive', .86, [700, 95, 1155, 437], [948, 388, 1155, 437]],
      ['MoR', .75, [75, 680, 497, 1020], [289, 969, 497, 1018]], ['bioMoR', .92, [735, 680, 1183, 1023], [974, 972, 1183, 1021]]];
    var C = [[[27, 158, 119]], [[117, 112, 179]], [[209, 73, 91]], [[90, 178, 194]], [[204, 121, 167]], [[230, 171, 2], [230, 168, 26]], [[140, 140, 140]], [[102, 166, 30], [166, 118, 29], [217, 95, 2]]];
    var names = ['Green', 'Purple', 'Red', 'Teal', 'Pink', 'Gold', 'Gray', 'Rare types'], on = null, big = null;
    var row = h('div', { class: 'ix-legend', role: 'group', 'aria-label': 'Show one cell type' }), grid = h('div', { class: 'ix-umap' });
    row.appendChild(h('span', { class: 'ix-lab', text: 'Show one cell type' }));
    names.forEach(function (n, i) {
      var b = h('button', { type: 'button', 'aria-pressed': 'false' }, [h('i', { style: '--c:rgb(' + C[i][0].join() + ')' }), h('span', { text: n })]);
      b.addEventListener('click', function () {
        on = on === i ? null : i;
        row.querySelectorAll('button').forEach(function (q) { q.setAttribute('aria-pressed', String(q === b && on !== null)); });
        paint();
      });
      row.appendChild(b);
    });
    host.append(row, grid);
    var img = new Image(), panes = P.map(function (p) {
      var cv = h('canvas', { role: 'img', 'aria-label': 'UMAP of ' + p[0] + ' embeddings' });
      var b = h('button', { type: 'button', class: 'pane' + (p[0] === 'bioMoR' ? ' ours' : ''), 'aria-label': 'Enlarge the ' + p[0] + ' map' }, [
        h('span', { class: 'cap', html: '<b>' + p[0] + '</b> probe accuracy ' + p[1].toFixed(2) }), cv]);
      b.addEventListener('click', function () { big = big === b ? null : b; grid.classList.toggle('one', !!big); grid.querySelectorAll('.pane').forEach(function (q) { q.classList.toggle('big', q === big); }); });
      grid.appendChild(b); return { p: p, cv: cv };
    });
    img.onload = function () {
      var k = img.naturalWidth / 1200, z = 1;
      panes.forEach(function (q) {
        var c = q.p[2], l = q.p[3], w = Math.round((c[2] - c[0]) * k * z), ht = Math.round((c[3] - c[1]) * k * z), x = q.cv.getContext('2d', { willReadFrequently: true });
        q.cv.width = w; q.cv.height = ht; x.fillStyle = '#fff'; x.fillRect(0, 0, w, ht);
        x.drawImage(img, c[0] * k, c[1] * k, (c[2] - c[0]) * k, (c[3] - c[1]) * k, 0, 0, w, ht);
        x.fillRect((l[0] - c[0]) * k * z, (l[1] - c[1]) * k * z, (l[2] - l[0]) * k * z, (l[3] - l[1]) * k * z);
        q.src = x.getImageData(0, 0, w, ht); q.x = x; q.cls = classify(q.src.data);
      });
      paint();
    };
    // nearest palette color after undoing the blend with white at dot edges
    function classify(d) {
      var n = d.length / 4, out = new Uint8Array(n);
      for (var i = 0; i < n; i++) {
        var r = 255 - d[4 * i], g = 255 - d[4 * i + 1], b = 255 - d[4 * i + 2], len = Math.sqrt(r * r + g * g + b * b), best = 9, bs = -1;
        if (len < 14) { out[i] = 255; continue; }
        for (var c = 0; c < C.length; c++) for (var j = 0; j < C[c].length; j++) {
          var q = C[c][j], a0 = 255 - q[0], a1 = 255 - q[1], a2 = 255 - q[2], v = (r * a0 + g * a1 + b * a2) / len / Math.sqrt(a0 * a0 + a1 * a1 + a2 * a2);
          if (v > bs) { bs = v; best = c; }
        }
        out[i] = best;
      }
      return out;
    }
    function paint() {
      panes.forEach(function (q) {
        if (!q.x) return;
        var o = new ImageData(new Uint8ClampedArray(q.src.data), q.cv.width, q.cv.height), d = o.data;
        if (on !== null) for (var i = 0; i < q.cls.length; i++) if (q.cls[i] !== on && q.cls[i] !== 255) {
          var m = 235 - (765 - d[4 * i] - d[4 * i + 1] - d[4 * i + 2]) / 25; d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = m;
        }
        q.x.putImageData(o, 0, 0);
      });
    }
    img.src = 'static/images/figures/umap_viz.png';
  }

  /* ---------- case study ---------- */
  var CASE = [
    { n: 256, stop: 0, keep: [], freeze: [] },
    { n: 192, stop: 64, keep: ['Macroautophagy', 'Signaling by Hippo', 'Insulin receptor signalling cascade'], freeze: ['Regulation of complement cascade', 'Initial triggering of complement', 'Complement cascade'] },
    { n: 144, stop: 48, keep: ['DNA double-strand break repair', 'mTOR signaling', 'Glycolysis'], freeze: ['Signaling by TGF-beta receptor complex', 'Orc1 removal from chromatin', 'Regulation of PLK1 activity at G2/M transition'] },
    { n: 108, stop: 36, keep: ['Wnt signaling pathway', 'Epithelial-to-mesenchymal transition', 'PI3K\u2013Akt signaling'], freeze: ['Neutrophil degranulation', 'Platelet activation', 'Hemostasis'] }
  ];
  function casestudy(host) {
    var bar = h('div', { class: 'ix-bar' }), dots = h('div', { class: 'ix-tokens', 'aria-hidden': 'true' }), say = h('div', { class: 'ix-say', 'aria-live': 'polite' }), lists = h('div', { class: 'ix-lists' }), timer = null;
    for (var i = 0; i < 256; i++) dots.appendChild(h('i'));
    var set = choices(bar, 'Depth', [[0, '1'], [1, '2'], [2, '3'], [3, '4']], 0, function (d) { if (!auto) stop(); go(d); }), auto = false, at = 0;
    var play = h('button', { type: 'button', class: 'ix-play', text: 'Run the router' }); bar.appendChild(play);
    function stop() { clearInterval(timer); timer = null; play.textContent = 'Run the router'; }
    play.addEventListener('click', function () {
      if (timer) { stop(); return; }
      auto = true; set(0); auto = false; play.textContent = 'Pause';
      timer = setInterval(function () { auto = true; set(at + 1); auto = false; if (at === 3) stop(); }, 1800);
    });
    host.append(bar, h('div', { class: 'ix-case' }, [h('div', {}, [dots, say]), lists]));
    function go(d) {
      at = d; var c = CASE[d];
      Array.prototype.forEach.call(dots.children, function (e, i) { e.className = i < c.n ? 'k' : i < c.n + c.stop ? 'f' : 'p'; });
      say.innerHTML = '<b>Depth ' + (d + 1) + ': ' + c.n + ' pathway tokens are active.</b> ' + (d ? c.stop + ' stopped at this step (gold) and keep their current state' + (d > 1 ? '; ' + (256 - c.n - c.stop) + ' stopped earlier (pale).' : '.') : 'All tokens pass through the shared block once.') + ' Squares show counts, not particular pathways.';
      lists.replaceChildren();
      [1, 2, 3].forEach(function (k) {
        var q = CASE[k], li = function (cls) { return function (n) { return h('li', { class: cls, text: n }); }; };
        lists.appendChild(h('div', { class: 'col' + (k === d ? ' now' : k > d ? ' later' : '') }, [
          h('h3', { text: 'Depth ' + (k + 1) }), h('p', { text: 'Go deeper' }), h('ul', {}, q.keep.map(li('k'))), h('p', { text: 'Stop here' }), h('ul', {}, q.freeze.map(li('f')))]));
      });
    }
    go(0);
  }

  /* ---------- start ---------- */
  function mount(id, f, D) {
    var e = document.getElementById(id);
    if (!e) return;
    try { f(e, D); } catch (err) { console.error(id, err); fallback(e); }
  }
  // if a chart cannot run, show the paper's figure instead
  function fallback(e) {
    e.replaceChildren();
    var d = e.closest('.fig-card') && e.closest('.fig-card').querySelector('.paper-fig');
    if (d) d.open = true;
  }
  mount('ix-overview', overview); mount('ix-umap', umap); mount('ix-case', casestudy);
  fetch('static/data/figures.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (D) {
    mount('ix-table1', table1, D); mount('ix-sota', sota, D); mount('ix-survival', survival, D); mount('ix-ablation', ablation, D); mount('ix-efficiency', efficiency, D);
  }).catch(function (err) {
    console.error(err);
    ['ix-table1', 'ix-sota', 'ix-survival', 'ix-ablation', 'ix-efficiency'].forEach(function (i) { fallback(document.getElementById(i)); });
  });
})();
