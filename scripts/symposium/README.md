# Symposium viewer

`pages/symposium.html` plays the Applied Active Inference Symposium in one screen, raised over the
Institute's collage, with a receiver console to tune through every session and the full programme
underneath. The volume knob and the display's clock talk to the YouTube player through its standard
`postMessage` interface (`enablejsapi=1`); nothing loads from YouTube until play is pressed. This folder builds what it
reads.

| File | Purpose |
|------|---------|
| `videos-2026.json` | Edited by hand. Which YouTube video holds each contribution in the 2026 Presenter Program, which live sessions it was given in, the published video titles, and the chapter times of the day streams. |
| `build.py` | Checks that mapping against the program and writes `assets/symposium/symposium-2026.js` and the thumbnails in `assets/symposium/2026/`. |

## Source of truth

The programme comes from the Symposium repository's public program,
[`data/public/2026/program.json`](https://github.com/ActiveInferenceInstitute/Symposium/blob/main/data/public/2026/program.json),
which is the source of the Presenter Program on Zenodo
([concept DOI 10.5281/zenodo.23986504](https://doi.org/10.5281/zenodo.23986504)). `build.py` stops if any
contribution or session in that program has no recording in `videos-2026.json`, so nothing in the
Zenodo record can be left out silently.

## Rebuild

```bash
git clone --depth 1 https://github.com/ActiveInferenceInstitute/Symposium.git /tmp/Symposium
```

```bash
python3 scripts/symposium/build.py 2026 --program /tmp/Symposium/data/public/2026/program.json
```

Needs Python 3 with Pillow. Thumbnails already in `assets/symposium/2026/` are kept; delete one to fetch it again.

## Live sessions and chapter times

Live sessions open in the day's stream. Where `chapters` in `videos-2026.json` gives a session's
start in seconds (keyed by the program's session id), the page uses it and says so. Otherwise the
start is worked out from the published schedule (`start_utc` of the session minus `start_utc` of the
stream), and the page says it may be a few minutes either side. To make them exact, copy the
chapter times from each day stream's YouTube description into `chapters` and rebuild.

## Another year

Add `videos-YEAR.json` in the same shape, run `build.py YEAR`, and load `symposium-YEAR.js` in the page.
