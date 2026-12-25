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
| `thumbnails.json` | Pinned provenance manifest for every generated thumbnail: the source URL on `i.ytimg.com`, the source image SHA-256 and dimensions, and each output's SHA-256 and dimensions. `build.py` refuses missing entries, untrusted URLs, digest/dimension mismatches and downloads larger than 8 MiB before writing any asset. |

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
| 2025 | [Book of abstracts](https://doi.org/10.5281/zenodo.17575211), 39 contributions | Three full-day streams (Parts 1 to 3); the recorded talks were played inside them | The chapter times in each part's YouTube description (38 of 39; one not found in any part). The welcome, roundtable, lightning talks and other sessions the chapters list but the book does not are included and marked. |
| 2024 | [Book of abstracts](https://doi.org/10.5281/zenodo.14106553), 28 contributions | Two full parts, a partner roundtable on Day 3 (FP1's channel, linked from the Institute's Symposium page), and separate uploads in the Symposium playlist | The session timestamps in the Symposium's public programme (Parts 1 and 2), with each talk's own upload where there is one; 3 not found. Six sessions in the streams that the book does not list are included and marked. |
| 2023 | None on Zenodo | Two sessions | The presenters and chapter times in each session's YouTube description, which give no talk titles. |
| 2022 | [Proceedings](https://doi.org/10.5281/zenodo.7402485) | Two sessions | Exact start times, as the proceedings give them. |
| 2021 | [Transcript](https://doi.org/10.5281/zenodo.5797072) | Three parts: education, communication, tools | The three parts. |

The descriptions were read from the playlists' RSS feeds (`youtube.com/feeds/videos.xml?playlist_id=…`),
which carry each video's full description. A feed lists only a playlist's latest 15 videos.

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

Needs Python 3 with Pillow. Thumbnails already in `assets/symposium/YEAR/` are kept and checked against `thumbnails.json`; delete one to fetch it again from the pinned source, verifying its SHA-256 and dimensions before writing. A download failure or a manifest mismatch fails the build explicitly; it is never silently accepted.

## Live sessions and chapter times

Live sessions open in the day's stream. `chapters` in `videos-2026.json` gives each session's start in
seconds (keyed by the program's session id), copied from the chapter list in each day stream's
description; without one, the start would be worked out from the published schedule. `extras` lists
the lightning talks the streams hold that are not in the program. Sessions the program lists as
keynotes are labelled Keynote, with the session's own title where it differs (Karl Friston's talk is
in the Opening Keynote and Panel, 56:08 into Day 1).

## Another year

Add `videos-YEAR.json` in one of the two shapes, run `build.py YEAR`, and add a `<script>` for
`symposium-YEAR.js` in the page; the preset key appears by itself.
