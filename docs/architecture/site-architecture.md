# Site architecture

The website is a static [GitHub Pages](https://pages.github.com/) site: plain
HTML, one shared stylesheet, and vanilla JavaScript. There is no build system,
bundler, or package installation. This document describes how the pieces fit
together; [`../AGENTS.md`](../../AGENTS.md) is the terse convention list and
[`../pages/AGENTS.md`](../../pages/AGENTS.md) states the per-page rules.

## Layout

```
aii-org/
├── index.html          ← Home page (entry point)
├── site.css            ← Shared design tokens and layout
├── site-components.js  ← Shared header, footer, and navigation injection
├── pages/              ← Core informational pages (9)
├── about/, education/, home/, research/ ← Redirects from retired addresses
├── simulations/        ← Lessons, earlier editions, the Isomura lab, games and the arcade
├── assets/             ← Images, icons, and a reference PDF
│   ├── bod/            ← Board of Directors headshots (media archive)
│   └── sab/            ← Scientific Advisory Board headshots (media archive)
├── docs/               ← This documentation tree
├── scripts/            ← `check-site.mjs` (links), `build-sitemap.mjs`, `check-local.mjs`,
│                          `check_deployed_site.py`, `fetch_release_assets.sh` and their tests
└── .github/            ← CI workflow and Dependabot configuration
```

`pages/README.md`, `simulations/README.md`, and `assets/README.md` inventory the
contents of their directories.

## Shared components

`site-components.js` is injected into every core page. It:

- injects the header, footer, mega-menu, and mobile slide-out navigation into the
  `<div id="site-header"></div>` and `<div id="site-footer"></div>` mount points;
- computes a `basePath` dynamically from the page's URL depth, so navigation
  links resolve correctly whether the page is served from the repository root or
  nested in `pages/`;
- draws the π-symbol logo with the Canvas API in both the header and footer, so
  no logo image file is required.

UK spelling is an authoring convention. The shared component does not rewrite text according to browser locale; preserve publication titles and attributed quotations.

Design tokens (colours, type, and breakpoints) are defined in the `:root` block
of `site.css`. The core site loads no external CSS or JavaScript libraries;
some standalone simulations load Google Fonts for typography.

## Page contract

A core page under `pages/` must include, as specified in
[`../pages/AGENTS.md`](../../pages/AGENTS.md) and
[`../CONTRIBUTING.md`](../../CONTRIBUTING.md):

- `<link rel="stylesheet" href="../site.css">` in `<head>`;
- `<div id="site-header"></div>` before the page content;
- the page content wrapped in `<main id="main-content" tabindex="-1">` so the
  shared skip link has a focusable target;
- `<div id="site-footer"></div>` after the page content; and
- `<script src="../site-components.js"></script>` before `</body>`.

## URL rules

The site is served at the custom-domain root (`CNAME` is `activeinference.org`);
the GitHub Pages project URL (`https://activeinferenceinstitute.github.io/aii-org/`)
previews it under `/aii-org/`. Use relative URLs (`../`, or the shared `basePath`)
and never leading-root paths, so both mounts resolve the same way.

## Retired addresses

GitHub Pages has no server-side redirect rules. Retired addresses that are still
linked from archived newsletters and other repositories have a small
`<old-path>/index.html` under `about/`, `education/`, `home/` or `research/`. Each one
holds a meta refresh, a `noindex` tag, and a canonical and visible link to the
current page. These files are not core pages: they skip the page contract and
stay out of the navigation and the sitemap.

To add one, copy an existing file, point it straight at the final address rather
than at another redirect, and add the pair to
[`redirects.test.js`](../../scripts/redirects.test.js). Paths are case-sensitive.

## Simulations

The [public catalogue](../../pages/simulations.html) presents 24 activities
across six shelves, plus three games and their [arcade hub](../../simulations/arcade.html).
Most lessons are single HTML files independent of the shared site components.
Keep the [Isomura lab](../../simulations/isomura_lab/index.html) together with
its local scripts and images.

Fourteen shelf entries also offer **Open the original**. These links include
`cochlea.html` and `t_maze_crr.html`. Each pair of editions shares one shelf
entry. The catalogue therefore links 42 of the 44 HTML files under
`simulations/`, counting the lab’s nested index. The original `human_eye.html`
and `human_ai_fep(experiment_only_for_discussion_AICACP).html` remain
unlisted and publicly accessible. The [simulation inventory](../../simulations/README.md)
identifies the featured editions, originals and runtime requirements.

## Adding content

- **A new page** — follow the page contract above, then add it to the navigation
  in `site-components.js` and the checks in
  [`validation.md`](../guides/validation.md).
- **A new simulation** — follow the [activity guide](../../simulations/AGENTS.md).
  For public entries, update the catalogue and inventory together and recheck
  the counts above, including any link to an earlier edition.

After any change to navigation or local links, run the check described in
[`validation.md`](../guides/validation.md).
