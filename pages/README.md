# Site Pages — Active Inference Institute Website

Informational pages that form the core structure of the institute's website. Include shared styling and components dynamically.

## Contents

| File | Description |
|------|-------------|
| `history.html` | Timeline of the Institute's origin and milestones |
| `vision-mission.html` | Strategic framework and core objectives |
| `bod.html` | Board of Directors: governance role and link to the canonical membership roster |
| `sab.html` | Scientific Advisory Board: advisory role and link to the canonical membership roster |
| [simulations.html](simulations.html) | Filter lessons by level, format and chapter. See the [inventory](../simulations/README.md) for original editions and unlisted files |
| `research.html` | Directions for 2027, research programmes, textbooks and symposium records with direct source links, open-source repositories and the [GNN research catalogue](research.html#gnn) |
| `symposium.html` | Symposium viewer: a screen raised over the Institute's collage, a receiver console (select and volume knobs, display, band keys, and year presets for every Symposium from 2021 to 2026) to tune through each year's programme, the full programme of the chosen year below, and links to the earlier symposia's records. Data from `assets/symposium/`, built by [`scripts/symposium/`](../scripts/symposium/README.md) |
| `education.html` | Details on courses, textbook groups, and internships |
| `tools.html` | Directory of code libraries including RxInfer.jl |

For a [board or advisor transition](../docs/guides/publishing.md#a-board-or-advisor-transition),
check the roster and application links separately. Keep dated lists on the
Institute structure pages. Run `bun test scripts/roster-links.test.js` to
check the destinations in these two page files.

All pages are accessible from the navigation mega-menu injected by `site-components.js`.

Each page includes the shared stylesheet, header/footer mount points, and script, as specified in [`AGENTS.md`](AGENTS.md). The content belongs in `<main id="main-content" tabindex="-1">` for keyboard access through the shared skip link. Local URLs remain relative so both custom-domain and `/aii-org/` previews work.

From the repository root, run `bun scripts/check-site.mjs` after editing links or anchors and `bun scripts/check-local.mjs` before submitting. For research metadata, direct scholarly records and unresolved citation decisions are documented in [`docs/reference/research-sources.md`](../docs/reference/research-sources.md). See [`CONTRIBUTING.md`](../CONTRIBUTING.md) for rendered and external-link checks.
