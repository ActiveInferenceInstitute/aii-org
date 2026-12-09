# Assets — Active Inference Institute Website

Static assets (images and documents) for the organizational website.

## Contents

### Simulation Thumbnails
Used on `pages/simulations.html`.
| File | Simulation | Level |
|------|-----------|-------|
| `sim-ink.png` | Life Emerges – Living Ink | Beginner |
| `sim-apple-frog.png` | Apple or Frog? | Beginner |
| `sim-surprise.png` | Surprise Minimisation | Beginner |
| `sim-school.png` | Collective Active Inference | Beginner |
| `sim-beliefs-action.png` | From Beliefs to Action | Intermediate |
| `sim-tree.png` | The Self-Evidencing Tree | Intermediate |
| `sim-ants.png` | The Colony as Inference | Intermediate |
| `sim-network.png` | Active Inference Network | Intermediate |
| `sim-tmaze.png` | T-Maze – Expected Free Energy | Advanced |
| `sim-blankets.png` | Hierarchical Markov Blankets | Advanced |
| `sim-dopamine.png` | The Dopamine Dial | Advanced |

### Page-header collages
Every dark page header carries its own torn-paper collage of the Institute's streams, symposia, textbook groups and simulations, masked away from the text. Each is one baked image (2400×960, plus a 1200×480 `-sm` version for phones), already darkened, so the CSS only positions and masks it.

| File | Page | Leading pieces |
|------|------|----------------|
| `collage/aii-collage.webp` | Research (and any header without `data-collage`) | Markov blanket partition, POMDP, free-energy equations, cochlea |
| `collage/simulations.webp` | Simulations | textbook generative-process figure, Gaussian belief update; woodlice, harvester ants, starlings |
| `collage/education.webp` | Education | BookStream pages, hand-written derivations, predictive coding |
| `collage/history.webp` | History (shown at 45% strength) | 2020–21 streams, Symposium 2021, "nature of things" |
| `collage/tools.webp` | Tools | ActiveInference.jl, PPLs in Julia, factor graph, free-energy landscape |
| `collage/bod.webp` | Board of Directors | homeostat model, Markov blanket, ontology project |
| `collage/sab.webp` | Scientific Advisory Board | hierarchy slide, transformer scaling, predictive coding |
| `collage/vision.webp` | Vision, Mission & Goals | "nature of things", POMDP, starlings |
| `collage/home.webp` | Home (both edges, centre kept clear) | a mix of all of the above |

Pages choose their collage with `data-collage="…"` on `.aii-pagehero` (rules in `site.css`); the home page's rule is in `index.html`.

Sources, all the Institute's own or drawn for the collages:
- Stills YouTube publishes for the Institute's videos (`i.ytimg.com/vi/{id}/maxres1–3.jpg`), from about 40 videos across 2020–2026, weighted towards the most viewed. Frames showing people are reduced to a coarse halftone so no one is recognisable at reading distance; slide crops are trimmed to exclude presenters' video tiles.
- Screenshots of this site's simulations.
- Drawn for the collages, not copied from any publication: a POMDP generative model, variational and expected free energy, a Markov blanket partition, Gaussian belief updating, a predictive-coding hierarchy, a likelihood matrix, Dirichlet learning and policy selection, a free-energy landscape, and a reading-notes card. Labels name real series (Livestream, ModelStream, GuestStream, MorphStream, BookStream, Textbook Group cohorts, Fundamentals sessions, Symposium years).

To change a collage, rebuild the image with the tools in [`scripts/collage/`](../scripts/collage/README.md) rather than layering more CSS.

### Symposium viewer
`symposium/symposium-YEAR.js` (2021 to 2026) is the data `pages/symposium.html` reads: for 2026 all 55 contributions in the Presenter Program, for earlier years the contributions in that year's Zenodo record, each with the video or stream slot that holds it. `symposium/YEAR/` holds one 480×270 thumbnail per video (and 1280×720 `-lg` stills for the preview and the full streams), taken from the stills YouTube publishes for the Institute's videos, so the page makes no request to YouTube until someone presses play. Both are generated: edit [`scripts/symposium/`](../scripts/symposium/README.md), not these files.

### Other Assets
| File | Description |
|------|-------------|
| `textbook-cover.jpg` | Cover of *Active Inference: The Free Energy Principle in Mind, Brain, and Behavior* (Parr, Pezzulo & Friston, MIT Press 2022) |
| `fundamentals-26.jpg` | Cover of *Fundamentals of Active Inference* (Namjoshi, MIT Press 2026) |
| `2022_ActiveInference_Textbook.pdf` | Open-access textbook (Parr, Pezzulo & Friston, MIT Press 2022), restored from the `large-files-v1` release — see below |
| `favicon-32.png`, `favicon-64.png` | Browser favicons |
| `apple-touch-icon.png` | Apple touch icon |
| `og-image.png` | Social-preview image |

### Released assets
Files too large for the repository are published as GitHub release assets and restored on demand. The repository keeps only their digests in `assets/release-manifest.tsv`.

| Release | Asset | Restore |
|---------|-------|---------|
| `large-files-v1` | `2022_ActiveInference_Textbook.pdf` | `scripts/fetch_release_assets.sh 2022_ActiveInference_Textbook.pdf` |

`2022_ActiveInference_Textbook.pdf` is *Active Inference: The Free Energy Principle in Mind, Brain, and Behavior* (Parr, Pezzulo & Friston, MIT Press 2022), published open access. Its copyright page reads: "© 2022 Massachusetts Institute of Technology. This work is subject to a Creative Commons CC BY-NC-ND license. Subject to such license, all rights are reserved." The file is not covered by the repository's own licence; restore it with [`scripts/fetch_release_assets.sh`](../scripts/fetch_release_assets.sh), which verifies the recorded SHA-256.

### Subdirectories
| Directory | Contents | Count |
|-----------|----------|-------|
| `bod/` | Board of Directors headshot photos, retained as a media archive (the roster page now links the canonical registry) | 10 images |
| `sab/` | Scientific Advisory Board headshot photos, retained as a media archive (the roster page now links the canonical registry) | 29 images |

## Naming Conventions
- Simulation thumbnails: `sim-{short-name}.png`
- Headshot photos: `firstname_lastname.jpg` (all lowercase, underscores)
