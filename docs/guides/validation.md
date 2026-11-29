# Validation

The repository's automated site check is `scripts/check-site.mjs`. It verifies
local links, assets, and HTML fragments.

## The site check

Run it from the repository root with [Bun](https://bun.sh/) (its built-in
`HTMLRewriter` parses the HTML; no packages are installed):

```bash
bun scripts/check-site.mjs
```

An optional directory argument checks a copy instead of the working tree:

```bash
bun scripts/check-site.mjs /path/to/site-copy
```

### What it checks

- Local links in `.html` files and inline Markdown links in `.md` files.
- Local documentation links inside the committed `.aii/` sidecar.
- Local assets (`href` and `src` destinations).
- HTML fragment (`#id`) targets within local HTML documents.
- Same-domain absolute URLs that point back into the site.
- Links injected by the shared `headerHTML` and `footerHTML` templates in
  `site-components.js`, resolved with the same `basePath` the page uses.

It exits non-zero on any missing target and prints a summary line, for example:

```
PASS: 42 documents, 456 local references (including shared navigation).
```

### What it does not check

External services, Markdown heading fragments, CSS `url(...)` references, and
links generated inside simulation scripts. A green check means local
destinations resolve; it does not establish that an external page is live or that
it is the right source (see
[`research-sources.md`](../reference/research-sources.md) for scholarly-link policy).

## Continuous integration

GitHub currently reports the hosted `Site check` workflow as manually disabled.
While it is paused, run the local check from a clean checkout and record its
output and the exact revision with the pull request.

[`ci.yml`](../../.github/workflows/ci.yml) defines the site check for pushes to
`main` and pull requests targeting `main`:

- `ubuntu-latest`, with a ten-minute job timeout;
- a read-only checkout (`permissions: contents: read`, credentials not
  persisted);
- `oven-sh/setup-bun` to install Bun; and
- `bun scripts/check-site.mjs`.

A `concurrency` group cancels superseded runs for the same ref.
[`../.github/dependabot.yml`](../../.github/dependabot.yml) keeps the pinned actions
current.

## Recommended local sequence

Before opening a pull request, from the repository root:

```bash
git diff --check
bun scripts/check-site.mjs
python3 -m http.server 8000   # then preview the changed page
```

See [`local-development.md`](local-development.md) for the preview workflow.

## GitHub Pages publication

GitHub Pages publishes the repository root from `main`. After a publication,
verify that the successful deployment matches the intended `main` revision,
then check the affected URLs on the live site.

## InstituteOS federation

The site check runs independently of the InstituteOS SDK. Before advancing the
InstituteOS federation pin, validate the sidecar declarations and run this
site check on the exact candidate revision in a clean checkout. The historical
baseline in `.aii/readiness.json` describes an earlier assessment. Current site
validation must come from a fresh run on the candidate.
