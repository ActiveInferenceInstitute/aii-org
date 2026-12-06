# Symposium viewer

`pages/symposium.html` plays the Applied Active Inference Symposium in one screen, raised over the
Institute's collage, with a receiver console to tune through every session and the full programme
underneath. Preset keys on the console switch between the six Symposia, 2021 to 2026. The volume knob and the display's clock talk to the YouTube player through its standard
`postMessage` interface (`enablejsapi=1`); nothing loads from YouTube until play is pressed. This folder builds what it
reads.

| File | Purpose |
|------|---------|
| `videos-2026.json` | Edited by hand. Which YouTube video holds each contribution in the 2026 Presenter Program, which live sessions it was given in, the published video titles, and the chapter times of the day streams. |
| `videos-2021.json` … `videos-2025.json` | Edited by hand. Each earlier year's contributions, transcribed from its record on Zenodo, with the recording that holds each. |
| `build.py` | Checks the mapping (against the program, for 2026) and writes `assets/symposium/symposium-YEAR.js` and the thumbnails in `assets/symposium/YEAR/`. |

## Source of truth

The programme comes from the Symposium repository's public program,
[`data/public/2026/program.json`](https://github.com/ActiveInferenceInstitute/Symposium/blob/main/data/public/2026/program.json),
which is the source of the Presenter Program on Zenodo
([concept DOI 10.5281/zenodo.23986504](https://doi.org/10.5281/zenodo.23986504)). `build.py` stops if any
contribution or session in that program has no recording in `videos-2026.json`, so nothing in the
Zenodo record can be left out silently.

## Earlier years

There is no program.json before 2026, so each `videos-YEAR.json` lists the contributions itself, in
the order of that year's record, and places each in the recordings:

| Year | Record | Recordings | How contributions are placed |
|------|--------|------------|------------------------------|
| 2025 | [Book of abstracts](https://doi.org/10.5281/zenodo.17575211), 39 contributions | Three full-day streams (Parts 1 to 3); the recorded talks were played inside them | The part, where a search of the Institute's YouTube listing for the title or presenter finds it in one part only (30). No start times yet. 9 not yet found. |
| 2024 | [Book of abstracts](https://doi.org/10.5281/zenodo.14106553), 28 contributions | Two full parts, and separate uploads in the Symposium playlist | The separate upload, matched by title and presenter (23); the part, found by search (2); 3 not yet found. Six uploads in the playlist that the book does not list are included and marked. Alexey Tolchinsky's talk was uploaded under another title ("A convergence of TAME…"), matched on its subject and the playlist. |
| 2023 | None on Zenodo | Two sessions | The two sessions only. |
| 2022 | [Proceedings](https://doi.org/10.5281/zenodo.7402485) | Two sessions | Exact start times, as the proceedings give them. |
| 2021 | [Transcript](https://doi.org/10.5281/zenodo.5797072) | Three parts: education, communication, tools | The three parts. |

To place a 2025 or 2024 contribution exactly, add `"t"` (seconds into the part) to its slot, from
the stream's chapter list, and rebuild.

## Rebuild

```bash
git clone --depth 1 https://github.com/ActiveInferenceInstitute/Symposium.git /tmp/Symposium
```

```bash
python3 scripts/symposium/build.py 2026 --program /tmp/Symposium/data/public/2026/program.json
```

```bash
for y in 2025 2024 2023 2022 2021; do python3 scripts/symposium/build.py $y; done
```

Needs Python 3 with Pillow. Thumbnails already in `assets/symposium/YEAR/` are kept; delete one to fetch it again.

## Live sessions and chapter times

Live sessions open in the day's stream. Where `chapters` in `videos-2026.json` gives a session's
start in seconds (keyed by the program's session id), the page uses it. Otherwise the start is
worked out from the published schedule (`start_utc` of the session minus `start_utc` of the stream),
so it may be a few minutes either side. Sessions the program lists as keynotes are labelled
Keynote, with the session's own title where it differs (Karl Friston's talk is in the Opening Keynote
and Panel, 13:00 on Day 1). To make them exact, copy the
chapter times from each day stream's YouTube description into `chapters` and rebuild.

## Another year

Add `videos-YEAR.json` in one of the two shapes, run `build.py YEAR`, and add a `<script>` for
`symposium-YEAR.js` in the page; the preset key appears by itself.
