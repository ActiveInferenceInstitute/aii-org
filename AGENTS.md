# AGENTS.md — Active Inference Institute Website

## Purpose

GitHub Pages serves the Institute's public website. Use the
[page guide](pages/AGENTS.md) for shared navigation and the
[simulation guide](simulations/AGENTS.md) for lessons, games and original editions.

## Architecture & Modular Structure

The codebase is organized into strict functional modules:

- **Repository root** — `index.html` entry, shared `site.css` (design tokens), and `site-components.js`. No build system or bundler.
- **`pages/`** — The core site UI. These files depend on root CSS/JS using dynamic `basePath` resolution. Header/footer are injected into `<div id="site-header"></div>` and `<div id="site-footer"></div>`.
- **Learning applications** live under `simulations/`. Most have inline scripts.
  Keep [the Isomura lab](simulations/isomura_lab/index.html) together with its
  scripts and images. The [simulation inventory](simulations/README.md)
  describes the editions and their runtime requirements.
- **Public catalogue** visibility follows the links in [the catalogue](pages/simulations.html).
  Check which version the primary link opens and whether a separate original
  is offered. Files left out of that page remain publicly accessible.
- **`assets/`** — Static media (11 simulation thumbnails, 2 cover images, favicons and a social-preview image, BOD/SAB headshot subdirectories retained as a media archive, and a PDF payload). The roster pages link the canonical membership roster instead of rendering portraits.
- **`docs/`** — Cross-cutting documentation only: [`docs/README.md`](docs/README.md) is the index, covering the [site architecture](docs/architecture/site-architecture.md), [local development](docs/guides/local-development.md), [validation](docs/guides/validation.md), and the research-bibliography [source records](docs/reference/research-sources.md). Directory-specific details stay in the `pages/`, `simulations/`, and `assets/` guides.

## Key Conventions

1. **Shared components (`site-components.js`)** — Injects the header, footer, mega-menu, and mobile slide-out nav. Exposes a `basePath` computed dynamically from the URL depth, making navigation resilient whether running locally or deployed.
2. **Authored spelling** — UK spelling is an authoring convention, not runtime localization. `site-components.js` does not rewrite text according to browser locale. Preserve publication titles and attributed quotations.
3. **Canvas logos** — The π-symbol logo is drawn via Canvas API in both header and footer (no image file).
4. **Design tokens** — Defined in `:root` of `site.css` (`--accent: #c54a2a`, `--black`, `--white`, Georgia serif, breakpoints at 1200px/1024px/900px/768px/480px).
5. **No external dependencies in the core site** — No CDN, npm, or loaded JS libraries. Some simulations load Google Fonts for typography (`Cormorant Garamond`, `JetBrains Mono`).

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
| Site pages | `/pages/` | history, vision-mission, bod, sab, simulations, research, education, symposium, tools |
| Redirects | `/about/`, `/education/`, `/home/`, `/research/` | [Retired addresses](docs/architecture/site-architecture.md#retired-addresses) that forward to current pages |
| Simulations | `/simulations/` | Standalone HTML: main, supplemental, `_v2` editions, arcade, walk-throughs and one unlisted discussion file; `kit/` and `tests/` hold shared rules and model tests |
| Base media | `/assets/` | Simulation thumbnails, cover images, site icons, social-preview image, PDF payload |
| BOD headshots | `/assets/bod/` | Retained as a media archive; the roster page links the canonical registry |
| SAB headshots | `/assets/sab/` | Retained as a media archive; the roster page links the canonical registry |
| Documentation | `/docs/` | Cross-cutting guides (index, architecture, local development, validation) plus the research-bibliography source records |

## Editing Notes

- **URL Paths:** The custom domain (`CNAME`) serves the site at the root, and `https://activeinferenceinstitute.github.io/aii-org/` previews it under `/aii-org/`. Avoid leading slashes (`/`) so both mount points resolve; use the relative `basePath` or `../` structure.
- **New simulation** — Check the [directory conventions](simulations/AGENTS.md).
  For a public entry update its catalogue links, filter metadata and inventory.
  Run `bun scripts/build-sitemap.mjs --check`. If the set of public addresses
  changed, regenerate with `bun scripts/build-sitemap.mjs` and review the diff.

## Local Development

No build system is used. Serve the repo root with any static HTTP server:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/`. For relative path changes, also test the
[project mount](docs/guides/local-development.md) and keyboard navigation.

## Validation

Run the local validation gate before committing:

```bash
bun scripts/check-local.mjs
```

It checks links, assets, HTML fragments and sitemap entries, then runs the focused simulation
regressions with Bun. See the [validation guide](docs/guides/validation.md)
for the browser and model checks relevant to your change.

## Publishing and versioning

Follow the [P3IF review](docs/guides/publishing.md) for public updates.
Check each destination independently and record the released version.
For board changes, run the [governance readback](docs/guides/validation.md#github-pages-publication)
after publication and verify both external roster links.

## Merge gate

Merges are gated by this repository's local checks, run on the exact commit
being merged. GitHub Actions workflows run only when started by hand
(`workflow_dispatch`) and are never a merge requirement. Re-enabling an
automatic trigger is a deliberate, per-workflow decision.
