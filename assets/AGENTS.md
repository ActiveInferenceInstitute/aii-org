# AGENTS.md — Assets Directory

## Purpose

Static media assets for the Active Inference Institute website. Contains the simulation thumbnails displayed on `pages/simulations.html`, two cover images used across the site, and headshot subdirectories. The reference textbook PDF lives in the `large-files-v1` release, not in git.

## Structure

- **Root** — 11 simulation thumbnails (`sim-*.png`), cover images (`textbook-cover.jpg`, `fundamentals-26.jpg`), and `release-manifest.tsv` (asset, bytes, SHA-256 and path for each file kept in a release)
- **Released** — `2022_ActiveInference_Textbook.pdf` is a `large-files-v1` asset (gitignored); `scripts/fetch_release_assets.sh` restores it to `assets/` and verifies the digest. MIT Press copyright: © 2022 Massachusetts Institute of Technology, Creative Commons CC BY-NC-ND license, all rights reserved subject to that license; the repository's own licence does not cover it.
- **`bod/`** — Board of Directors headshot photos retained as a media archive (10 members); `pages/bod.html` now links the canonical membership roster instead of rendering portraits
- **`sab/`** — Scientific Advisory Board headshot photos retained as a media archive (29 members); `pages/sab.html` now links the canonical membership roster instead of rendering portraits

## Conventions

- Headshot filenames follow `firstname_lastname.jpg` convention (lowercase, underscores)
- Site images are referenced from `pages/` using relative paths (e.g., `src="../assets/sim-ink.png"`); the headshot subdirectories are currently unreferenced and retained as an archive
- No build step or image optimization pipeline — files are served as-is via GitHub Pages
