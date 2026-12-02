# AGENTS.md — Active Inference Institute Website

## Purpose

This repository is the **public-facing organizational website** for the Active Inference Institute, deployed as a static GitHub Pages site. It contains core informational pages and 16 standalone educational simulation HTML files: 12 main-catalogue entries, three supplemental “More To Explore” entries, and one unlisted discussion experiment.

## Architecture & Modular Structure

The codebase is organized into strict functional modules:

- **Repository root** — `index.html` entry, shared `site.css` (design tokens), and `site-components.js`. No build system or bundler.
- **`pages/`** — The core site UI. These files depend on root CSS/JS using dynamic `basePath` resolution. Header/footer are injected into `<div id="site-header"></div>` and `<div id="site-footer"></div>`.
- **`simulations/`** — 16 self-contained HTML applications with inline CSS/JS and no root-component dependency. The public catalogue presents 12 main entries plus `cochlea.html`, `human_eye.html`, and `t_maze_crr.html` as supplemental entries. `human_ai_fep(experiment_only_for_discussion_AICACP).html` remains unlisted, not private. Most render with Canvas 2D; `human_eye.html` requires WebGL plus a Canvas 2D overlay.
- **New editions and arcade** — `simulations/*_v2.html` (15 new editions shown beside the originals) and `simulations/arcade*.html` (4 arcade pages) are self-contained, make no external requests, and have model tests in `simulations/tests/`; the shared rules and shell are in `simulations/kit/`. See [`simulations/README.md`](simulations/README.md).
- **Catalogue (2027 refresh)** — `pages/simulations.html` shelves the entries under six headings with level, format and chapter filters. The original `human_eye.html` is no longer listed (the file is kept); its new edition is shown alone. New walk-throughs: `woodlice.html`, `perception_flips.html`, `tickle.html`, `harvester_ants.html`. The home page is `index.html`; the previous home page is kept as `index_original.html`. All pages share the `aii-` components in the last section of `site.css`.
- **`assets/`** — Static media (11 simulation thumbnails, 2 cover images, favicons and a social-preview image, BOD/SAB headshot subdirectories retained as a media archive, and a PDF payload). The roster pages link the canonical membership roster instead of rendering portraits.
- **`docs/`** — Cross-cutting documentation only: [`docs/README.md`](docs/README.md) is the index, covering the [site architecture](docs/architecture/site-architecture.md), [local development](docs/guides/local-development.md), [validation](docs/guides/validation.md), and the research-bibliography [source records](docs/reference/research-sources.md). Directory-specific details stay in the `pages/`, `simulations/`, and `assets/` guides.

## Key Conventions

1. **Shared components (`site-components.js`)** — Injects the header, footer, mega-menu, and mobile slide-out nav. Exposes a `basePath` computed dynamically from the URL depth, making navigation resilient whether running locally or deployed.
2. **Authored spelling** — UK spelling is an authoring convention, not runtime localization. `site-components.js` does not rewrite text according to browser locale. Preserve publication titles and attributed quotations.
3. **Canvas logos** — The π-symbol logo is drawn via Canvas API in both header and footer (no image file).
4. **Design tokens** — Defined in `:root` of `site.css` (`--accent: #c54a2a`, `--black`, `--white`, Georgia serif, breakpoints at 1200px/1024px/900px/768px/480px).
5. **No external dependencies in the core site** — No CDN, npm, or loaded JS libraries. Some standalone simulations load Google Fonts for typography (`Cormorant Garamond`, `JetBrains Mono`).

## File Inventory

Counts are live, not copied into prose; they drift whenever a page, simulation or asset is added. Regenerate them with:

```bash
for d in pages simulations assets assets/bod assets/sab docs; do
  printf '%-16s %s files\n' "$d/" "$(find "$d" -maxdepth 1 -type f | wc -l)"
done
```

| Category | Directory | Description |
|----------|-----------|-------------|
| Core layout | `/` | `index.html` landing page (`index_original.html` is the previous home page) |
| Shared logic | `/` | `site.css`, `site-components.js` |
| Site pages | `/pages/` | history, vision-mission, bod, sab, simulations, research, education, tools |
| Simulations | `/simulations/` | Standalone HTML: main, supplemental, `_v2` editions, arcade, walk-throughs and one unlisted discussion file; `kit/` and `tests/` hold shared rules and model tests |
| Base media | `/assets/` | Simulation thumbnails, cover images, site icons, social-preview image, PDF payload |
| BOD headshots | `/assets/bod/` | Retained as a media archive; the roster page links the canonical registry |
| SAB headshots | `/assets/sab/` | Retained as a media archive; the roster page links the canonical registry |
| Documentation | `/docs/` | Cross-cutting guides (index, architecture, local development, validation) plus the research-bibliography source records |

## Editing Notes

- **URL Paths:** Because GitHub Pages maps to `/aii-org/`, avoid leading slashes (`/`) in URLs. Use the relative `basePath` or `../` structure.
- **New simulation:** Drop a self-contained `.html` into `simulations/`, name it using `snake_case`, and update the catalog in `pages/simulations.html` and `simulations/README.md`.

## Local Development

No build system is used. Serve the repo root with any static HTTP server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` to test. All navigation, asset paths, and `basePath` logic work correctly under this setup.

## Validation

Run the local validation gate before committing:

```bash
bun scripts/check-local.mjs
```

It checks links, assets and fragments, then runs the focused simulation
regressions with Bun. See the [validation guide](docs/guides/validation.md)
for the browser and model checks relevant to your change.

## Merge gate

Merges are gated by this repository's local checks, run on the exact commit
being merged. GitHub Actions workflows run only when started by hand
(`workflow_dispatch`) and are never a merge requirement. Re-enabling an
automatic trigger is a deliberate, per-workflow decision.
