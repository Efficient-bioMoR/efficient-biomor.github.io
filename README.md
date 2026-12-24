# bioMoR project page

Source of <https://efficient-biomor.github.io/>, the page for
**bioMoR: Biology-Guided Mixture-of-Recursions for Effective Genomic Learning**
by Koushik Howlader, Tirtho Roy, Md Tauhidul Islam and Wei Le.

**Accepted at AAAI-27, Main Technical Track, for oral presentation.**

[Website](https://efficient-biomor.github.io/) ·
[Paper](https://efficient-biomor.github.io/static/paper/paper.pdf) ·
[arXiv](https://arxiv.org/abs/2608.06727) ·
[Talk](https://youtu.be/lWX0FQSI6sg)

bioMoR brings Mixture-of-Recursions to gene- and pathway-level learning. A biology graph guides three
parts of the model: token embeddings, attention, and how many times each token is processed. Across eight
benchmarks it improves average macro-F1 by 8.2 points over the strongest biology-agnostic MoR baseline,
with 75% fewer parameters and up to 58% fewer FLOPs than a non-recursive Transformer.

## Interactive figures

Every figure in the main paper is interactive. The original stays one click away under each chart.

| Section | Paper | What you can do |
| --- | --- | --- |
| Overview | Fig. 1 | Zoom through the model part by part, or play the tour |
| Main results | Table 1 | Switch metric and dataset |
| Survival | Fig. 2 | Highlight one model across four cohorts |
| Representations | Fig. 3 | Follow one cell type across four models; enlarge a map |
| Baselines | Fig. 4 | Switch dataset and read the gap to bioMoR |
| Ablation | Fig. 5 | Choose where biology is injected |
| Efficiency | Fig. 6 | Scrub through the epochs; switch routing |
| Interpretability | Fig. 7 | Step through the recursion depths |

### Where the values come from

`static/data/figures.json` holds the values. `scripts/extract_figure_data.py` builds it from the paper:

- **Printed in the paper:** Table 1, Table 2 (used for Fig. 6d), and the labels in Figs. 4 and 5.
- **Measured from the vector drawings:** Fig. 2, and Fig. 6a to 6c.
- **Not redrawn:** the Fig. 3 maps are the paper's image, filtered by color. No points were added.

To rebuild after the paper changes (needs PyMuPDF and the paper's `figs/` folder):

```bash
python3 scripts/extract_figure_data.py /path/to/figs
```

## Layout

```
index.html                  the page
static/css/                 biomor.css and index.css (page), figures.css (charts), Bulma, Font Awesome
static/js/                  figures.js (the interactive figures, no libraries), Font Awesome
static/data/figures.json    values behind the charts
static/images/figures/      figures from the paper
static/images/logos/        AAAI and NSF logos
static/images/team/         photos
static/paper/paper.pdf      the paper
scripts/                    figure-data extraction
.github/workflows/          deploys main to GitHub Pages
```

## Preview

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Opening `index.html` as a file will not load the chart values; use the server.

## Citation

```bibtex
@inproceedings{howlader2027biomor,
  title     = {bioMoR: Biology-Guided Mixture-of-Recursions for Effective Genomic Learning},
  author    = {Howlader, Koushik and Roy, Tirtho and Islam, Md Tauhidul and Le, Wei},
  booktitle = {Proceedings of the AAAI Conference on Artificial Intelligence (AAAI-27)},
  year      = {2027},
  eprint    = {2608.06727},
  archivePrefix = {arXiv},
  url       = {https://efficient-biomor.github.io/}
}
```

## License

- **Website source:** [CC BY-SA 4.0](LICENSE), as the template requires.
- **Paper and figures:** © 2026, Association for the Advancement of Artificial Intelligence. All rights
  reserved. The CC BY-SA license does not cover them.
- **arXiv preprint:** [CC BY 4.0](https://arxiv.org/abs/2608.06727).

[NOTICE.md](NOTICE.md) lists which files fall under which terms.

## Acknowledgment

Funded by the Iowa State University D4 NRT Fellowship. Partially supported by the National Science
Foundation under Grant No. 2152117.
