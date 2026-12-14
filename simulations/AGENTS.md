# Contributing to the simulations

Read the [site instructions](../AGENTS.md) and [learner guide](README.md).
The [catalogue](../pages/simulations.html) owns placement, filters and
links. The simulations run independently of the site header and styles.

## Where a change belongs

| Surface | Runtime and source of truth | What to verify |
| --- | --- | --- |
| Originals | Inline HTML, CSS and JavaScript with page-specific structure. Some request Google Fonts. | Keep established URLs and case, especially `Ink.html` and `Apple-Frog.html`. Read the matching regression before moving script boundaries. |
| New editions (`*_v2.html`) and single-page lessons | The inline `<script id="model">` holds the calculation. The interface and media controls run separately in the browser. | Test the embedded code, then compare the displayed quantities with the model. Preserve both editions when the catalogue offers a comparison. |
| Arcade | [The hub](arcade.html) runs miniatures. Each game has its own HTML, model block and test. | Check the affected game and the hub independently, including input and restart behaviour. |
| [Isomura lab](isomura_lab/index.html) | Local scripts, a bundled [Three.js](isomura_lab/three.min.js), photographs and a reading fallback. | Serve the whole directory. Check the tour, image credits, fallback and [cinema](isomura_lab/cinema.js) links. |
| [Authoring kit](kit/BRIEF.md) | [Shell](kit/shell.template) and [discrete calculations](kit/aif-core.js) used to author pages. | Pages embed their own copies. A kit edit leaves existing HTML unchanged. Identify the pages that need the change and test each copy. |

The 24 shelf entries cover 15 new editions, eight other single-page lessons
and the lab. Fourteen entries also link an original. With three games and
their hub, the catalogue links 42 of 44 HTML files. Keep the original
`human_eye.html` and the discussion experiment outside the catalogue unless
their exposure is deliberately changed. Unlisted files remain public.

## Adding or changing an activity

1. Follow the [brief](kit/BRIEF.md) for notation, accessible controls,
   visual style and attribution. Use lower-case `snake_case` for new files
   and UK spelling for authored text. Keep page resources relative to the
   file, accounting for the lab’s extra directory level.
2. Name the function behind each displayed equation. State assumptions,
   approximations and units. Distinguish variational free energy for a
   current belief from expected free energy for a policy. Mark teaching
   analogies clearly and check the [references](tests/references_ledger.md).
3. Keep calculations independent of the DOM. Test invariants and a
   counterexample or limiting case with reproducible inputs. Record the
   threshold before running the test, including any exploratory adjustments.
4. For a public lesson, update the catalogue entry, its level, format and
   chapter metadata, a [thumbnail](../assets/v2/arcade.jpg) under `assets/v2/` and
   the [inventory](README.md) together. Check linked originals separately.

## Verification from the repository root

Use Bun for the site gate and Node for individual model scripts. Some
scripts, including the [arcade check](tests/arcade.test.js), also launch
a browser. For those, make the Playwright package and its Chromium browser
available in the test environment. The site itself needs neither at runtime.

```bash
bun scripts/check-local.mjs
node simulations/tests/aif_core.test.js
node simulations/tests/t_maze_fep_v2.test.js
node simulations/tests/arcade.test.js
```

The [Bun gate](../scripts/check-local.mjs) checks links, the sitemap and a
selected set of original regressions. Run the relevant Node scripts as
well. For a page with a model block, use `simulations/tests/<stem>.test.js`
and compare against its recorded `.output.txt`. Review differences before
refreshing the record. A passing model check covers the calculation only.

When a seeded result differs from the archived run, retain both sets of
counts and the original threshold. Record the Git revision, Node and V8
versions, platform, seeds and eligibility rule. Check the live counter
against the test denominator. The [schooling example](README.md#how-often-does-a-split-school-re-form)
shows how a difference can affect a conclusion. A missed prediction alone
cannot establish that an effect is negligible.

Follow the [browser checks](../docs/guides/validation.md) on a local server.
Try the affected filter, keyboard navigation, narrow layouts and reset.
For media changes, check microphone refusal on the cochlea pages and
player loading only after play. For 3D changes, also check the unavailable
graphics state. The murmuration uses WebGL 2.
