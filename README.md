# Active Inference Institute — Organizational Website

[![GitHub Pages](https://img.shields.io/badge/deployed-GitHub%20Pages-blue)](https://activeinference.org/)
[![501(c)(3)](https://img.shields.io/badge/status-501(c)(3)%20Nonprofit-green)](https://activeinference.org/)

The **Active Inference Institute** is a volunteer-led **501(c)(3) nonprofit**
dedicated to improving the accessibility, rigour and applicability of the
**Free Energy Principle** and **Active Inference** through open science.
Co-founded by **Daniel Friedman**, the Institute traces its
[origins to the Active Inference Lab in 2020](pages/history.html#y2020).
The Lab [began formal operations in 2021](pages/history.html#y2021) and
[became the Institute in 2022](pages/history.html#y2022). Today it supports
a global community of researchers, students, engineers and enthusiasts
across education, research and tool development.

This repository contains the Institute's public website. GitHub Pages serves
the files directly. Start at the [home page](index.html), browse the
[simulation catalogue](pages/simulations.html) or consult the
[research sources](docs/reference/research-sources.md).

### Preview the website locally

From the repository root, run the following command and open
`http://127.0.0.1:8000/pages/simulations.html` in a browser.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Try filtering by level and chapter. Where a lesson offers an original version,
compare it with the current edition. Stop the server with Ctrl+C. Before
submitting changes, use the [pinned Bun version](.tool-versions) and run
`bun scripts/check-local.mjs` to check links, sitemap entries and focused
simulation regressions. See the [validation guide](docs/guides/validation.md)
for keyboard, mobile and browser checks.

---

## About Active Inference

**Active Inference** is a framework for modelling perception and action using generative models. Variational free energy is an upper bound on surprisal under a model; it is not a synonym for surprise. Perception updates beliefs about hidden causes, while action and policy selection depend on the model, prior preferences, and expected outcomes. The textbooks below develop these ideas and their assumptions; see also the mathematical formulation in [*Generalised free energy and active inference*](https://pmc.ncbi.nlm.nih.gov/articles/PMC6848054/).

---

## Key Resources

| Resource | Link |
|----------|------|
| **Website** | [activeinference.org](https://activeinference.org/) |
| **YouTube** | [youtube.com/c/ActiveInference](https://www.youtube.com/c/ActiveInference) |
| **Discord** | [discord.com/invite/FSUvYD2p9S](https://discord.com/invite/FSUvYD2p9S) |
| **GitHub** | [github.com/ActiveInferenceInstitute](https://github.com/ActiveInferenceInstitute) |
| **Symposium** | [symposium.activeinference.institute](https://symposium.activeinference.institute/) |
| **Email** | blanket@activeinference.institute |

### Textbooks

- **[Active Inference: The Free Energy Principle in Mind, Brain, and Behavior](https://mitpress.mit.edu/9780262045353/active-inference/)** — Thomas Parr, Giovanni Pezzulo & Karl Friston (MIT Press, 2022). The Institute hosts recurring [Textbook Group](https://textbook-group.activeinference.institute/) cohorts.
- **[Fundamentals of Active Inference: Principles, Algorithms, and Applications of the Free Energy Principle for Engineers](https://mitpress.mit.edu/9780262050951/fundamentals-of-active-inference/)** — Sanjeev V. Namjoshi (MIT Press, 17 March 2026 · ISBN 9780262050951). An engineering-focused introduction with worked examples and simulations. The 12 interactive simulations in this repository accompany this textbook.

<p align="center">
  <img src="assets/fundamentals-26.jpg" alt="Fundamentals of Active Inference cover" width="200">
</p>

### Applied Active Inference Symposium Series

| Year | Edition | Theme | Link |
|------|---------|-------|------|
| 2021 | 1st | — | [Zenodo Record](https://zenodo.org/records/5797072) |
| 2022 | 2nd | Robotics | [Proceedings](https://doi.org/10.5281/zenodo.7402485) |
| 2023 | 3rd | Enacting Ecosystems of Shared Intelligence | [Recordings](https://www.youtube.com/playlist?list=PLNm0u2n1IwdqlKoFes0LEWfMpggEoT2D8) |
| 2024 | 4th | — | [Program](https://coda.io/d/Applied-Active-Inference-Symposium-2024_dQa03zJJkvJ/Symposium-Program_surazvwP#Session-timestamps_tuN06EQq) |
| 2025 | 5th | Industry | [Program](https://coda.io/d/Applied-Active-Inference-Symposium-2025_d08cdDbWwRy/Symposium-Program_surazvwP#_luf3ZkIk) |
| 2026 | 6th | — | [Symposium hub](https://symposium.activeinference.institute/) |

---

## Directory Structure & Architecture

This repository uses a modular folder structure to enforce clean boundaries between core site pages and learning applications.

```
aii-org/
├── index.html                      ← Home page (entry point)
├── site.css                        ← Shared design tokens
├── site-components.js              ← Shared navigation, header, footer logic
├── pages/                          ← Core static site pages
│   ├── history.html                ← History timeline
│   ├── vision-mission.html         ← Strategy & Goals
│   ├── bod.html                    ← Board of Directors
│   ├── sab.html                    ← Scientific Advisory Board
│   ├── simulations.html            ← Simulation catalogue and filters
│   ├── research.html               ← Past, current & future projects
│   ├── education.html              ← Courses, textbook groups, internships
│   ├── symposium.html              ← Symposium viewer and programmes
│   └── tools.html                  ← RxInfer.jl & open-source code
├── simulations/                    ← Lessons, original editions and arcade
│   ├── isomura_lab/                ← Walk-through with local scripts and images
│   ├── kit/                        ← Shared model source and shell
│   └── tests/                      ← Simulation regressions
├── assets/                         ← Static payload (images, icons, PDF)
│   ├── bod/                        ← BOD headshots
│   └── sab/                        ← SAB headshots
├── docs/                           ← Cross-cutting documentation index
├── scripts/                        ← link, sitemap, gate and release-asset scripts
├── .github/                        ← CI workflow and Dependabot configuration
├── README.md                       ← This file
└── AGENTS.md                       ← Agentic context & conventions
```

### Technical Notes

- **No build system or bundler.** Pure HTML, CSS, and vanilla JavaScript.
- **Core pages** use local CSS and JavaScript. Some simulations request Google Fonts.
- `site.css` → Design tokens, typography, header/footer styles.
- `site-components.js` → Injects the header, footer, canvas logos, and desktop/mobile navigation; resolves links from the root and inner pages with `basePath`.
- Keep the [Isomura lab](simulations/isomura_lab/index.html) with its companion scripts and images when serving a copy.

---

## Interactive Simulations

Use the [catalogue](pages/simulations.html) to find lessons by level, format
or textbook chapter. Start with [Apple or Frog?](simulations/apple_frog_v2.html)
to explore how prior beliefs affect perception, then try the
[T-maze](simulations/t_maze_fep_v2.html) for decisions under uncertainty.
The [arcade](simulations/arcade.html) groups the games. These examples
illustrate the models. Evaluating a scientific claim requires separate evidence.

The [simulation guide](simulations/README.md) distinguishes current editions,
originals and files outside the catalogue. A file can be publicly accessible
even when the catalogue omits it.

## Documentation

For a public update, use the [publishing and versioning guide](docs/guides/publishing.md)
to identify the source, check the released pages and record a recoverable version.

This repository keeps documentation close to the files it describes:

- [`docs/README.md`](docs/README.md) — index of the cross-cutting documentation: [site architecture](docs/architecture/site-architecture.md), [local development](docs/guides/local-development.md), and [validation](docs/guides/validation.md).
- [`pages/README.md`](pages/README.md) — core site pages and shared-component requirements.
- [`simulations/README.md`](simulations/README.md) — public simulation catalogue and experimental files.
- [`assets/README.md`](assets/README.md) — site media, documents, and asset subdirectories.
- [`assets/bod/README.md`](assets/bod/README.md) — Board of Directors headshots.
- [`assets/sab/README.md`](assets/sab/README.md) — Scientific Advisory Board headshots.
- [`AGENTS.md`](AGENTS.md) and directory-level `AGENTS.md` files — repository conventions for maintainers and automated agents.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — contribution, local preview, and pull-request guidance.
- [`docs/reference/research-sources.md`](docs/reference/research-sources.md) — primary-source records and editorial decisions for the research bibliography.
- [`scripts/check-site.mjs`](scripts/check-site.mjs) — local link, asset, and HTML fragment checks, including shared navigation; run with `bun scripts/check-site.mjs`.
- [`TO-DO.md`](TO-DO.md) — outstanding scoped work; completed items are removed.

---

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for the complete contribution and local-development guide.

---

## License

This repository is licensed under the [Creative Commons Attribution 4.0
International licence (CC BY 4.0)](LICENSE). See `LICENSE` for the legal terms.

## InstituteOS sidecar

This repository carries a committed [`.aii/`](.aii/README.md) sidecar with curated
InstituteOS metadata (`aii-sidecar/v1`): category, maturity, ecosystem relations,
key artifacts, provenance, and portable tasks. InstituteOS reads this metadata.

## Active Inference Skills

See the [repository skill bundle](skills/README.md) for portable procedures, their source revisions, and installation instructions.
