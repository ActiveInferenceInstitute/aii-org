# Page-header collages

The dark header on every page carries a torn-paper collage: fragments of the Institute's livestreams,
symposia, textbook groups and simulations, with a few diagrams drawn for it. This folder holds
everything needed to change one or make a new one. The finished images live in
`assets/collage/`; which page uses which is listed in
[`assets/README.md`](../../assets/README.md).

## What is here

| File | Purpose |
|------|---------|
| `collage.py` | The engine: source table, torn edges, tape, halftone, layout skeletons, baking. Also downloads the YouTube stills. |
| `specs.json` | One entry per collage: skeleton, pieces in order, underlay strips, paper labels. Most edits happen here. |
| `capture.cjs` | Screenshots the site's simulations and renders the drawn cards. |
| `cards-a.html`, `cards-b.html` | The drawn diagrams (POMDP, free energy, Markov blanket, Gaussian update, predictive coding, likelihood matrix, learning and policy selection, free-energy landscape, reading notes). |
| `.cache/` | Downloaded and captured sources. Not committed: rebuild it with the two commands below. |

The raw YouTube frames are deliberately not committed. Some show people, and the collage only ever
uses those frames as a coarse halftone. `collage.py` downloads them by video ID from YouTube's public
still images (`i.ytimg.com/vi/{id}/maxres1–3.jpg`).

## Rebuild

Needs Python 3 with Pillow and NumPy, and Node with Playwright and Chromium.

```bash
python3 scripts/collage/collage.py fetch
```

```bash
node scripts/collage/capture.cjs
```

```bash
python3 scripts/collage/collage.py build tools --out /tmp/collage-try
```

The last command writes `tools.webp`, `tools-sm.webp` and a full-strength `tools-preview.jpg` to the
folder you name, so you can look before replacing anything. Without `--out` it writes straight to
`assets/collage/`. `build all` rebuilds every collage.

The simulations are animated, so a fresh capture catches different moments, and a rebuilt collage will
differ in detail from the one on the site. Rebuild only the collage you mean to change.

## Making changes

- **Swap or reorder pieces:** edit `pieces` in `specs.json`. Pieces are placed back to front in the
  skeleton's slots, so the last few are on top. Keep the largest front slots for the science.
- **Add a source:** add a line to the table `F` in `collage.py`: the file under `.cache/`, a crop
  box, and a treatment. Use `photo` for any frame that shows people (or `photo-fine`, a finer dot
  screen, where a little more of the scene should read), and crop slides so that presenters' video
  tiles are left out.
- **Change the layout:** the skeletons `A`, `B` (and their vertical flips `C`, `D`, and the two-sided
  home layout `H`) are lists of `(x, y, width, rotation)` on a 2400×960 canvas. Text sits on the left
  of inner pages, so keep the left 55% sparse.
- **Zoom out:** `zoom` in a spec (`scale`, `size`, `step`, `out`, `pieces`) lays the composition at its
  usual size in the middle of a larger sheet, fills the rest with further pieces on an even, jittered
  grid (`step` apart), and scales the sheet down to `out`. The home collage uses it with `out` 2400×1200,
  a 2:1 image that suits the taller home header, and carries both textbook covers.
- **Strength:** `alpha` in a spec (default 0.24) sets how far the collage is darkened into the black.
  The fade away from the text is CSS: `.aii-pagehero::after` in `site.css`, and `.hp-hero::after` in
  `index.html` for the home page.
- **Labels:** name only real series or events.

A new page gets its collage by adding a spec, building it, and putting `data-collage="name"` on its
`.aii-pagehero` with matching rules in `site.css`.
