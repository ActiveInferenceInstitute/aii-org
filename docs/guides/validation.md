# Validation

The repository's automated site check is `scripts/check-site.mjs`. It verifies
local links, assets, and HTML fragments.

## The site check

Run it from the repository root with [Bun](https://bun.sh/) (its built-in
`HTMLRewriter` parses the HTML; no packages are installed):

```bash
bun scripts/check-site.mjs
```

The Bun version is pinned in [`.tool-versions`](../../.tool-versions), which
`mise` (and asdf) read locally and the workflow passes to `setup-bun`. With mise
installed, `mise install` provisions the pinned Bun.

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

It exits non-zero on any missing target and prints a summary line of the form:

```
PASS: <documents> documents, <references> local references (including shared navigation).
```

### What it does not check

External services, Markdown heading fragments, CSS `url(...)` references, and
links generated inside simulation scripts. A green check means local
destinations resolve; it does not establish that an external page is live or that
it is the right source (see
[`research-sources.md`](../reference/research-sources.md) for scholarly-link policy).

## Sitemap

`sitemap.xml` is generated, not hand-edited:

```bash
bun scripts/build-sitemap.mjs          # rewrite sitemap.xml
bun scripts/build-sitemap.mjs --check  # fail if the listed addresses are out of date
```

It lists the home page, every page in `pages/`, and every simulation the
catalogue presents as a main entry. Original editions offered under "Open the
original" are left out, so each topic has one listed address. `<lastmod>` is the
date of each file's last commit (run it from a clone with enough history to
reach those commits). The `--check` form runs inside `check-local.mjs` and
compares addresses only, so a new page or catalogue entry fails the gate until
the sitemap is rebuilt. `robots.txt` points crawlers to the sitemap.

## Continuous integration

Run the local checks from a clean checkout of the exact commit being merged.
Record the commit SHA and check results in the pull request. See the
[merge gate](../../AGENTS.md#merge-gate) and the local sequence below.

The [`Site check` workflow](../../.github/workflows/ci.yml) is available as an
optional manual run (`workflow_dispatch`). The job uses

- `ubuntu-latest`, with a ten-minute job timeout;
- a read-only checkout (`permissions: contents: read`, credentials not
  persisted);
- `oven-sh/setup-bun` to install the Bun version pinned in `.tool-versions`; and
- `bun scripts/check-site.mjs`.

A `concurrency` group cancels superseded runs for the same ref.
[`../.github/dependabot.yml`](../../.github/dependabot.yml) keeps the pinned actions
current.

## Recommended local sequence

Before opening a pull request, from the repository root:

```bash
git diff --check
bun scripts/check-local.mjs
python3 -m http.server 8000   # then preview the changed page
```

The local gate runs the [roster link tests](../../scripts/roster-links.test.js),
which compare the public page, roster and form addresses in the HTML. They
run offline. Follow the [publishing guide](publishing.md) to verify the
destination content and effective dates.

The [redirect tests](../../scripts/redirects.test.js) check that each
[retired address](../architecture/site-architecture.md#retired-addresses) has
matching refresh, canonical and visible links and is absent from the sitemap.
They do not check that the destination is live.

The local gate uses Bun for the site check and for every regression file in
`simulations/tests/`, each in its own process, plus the redirect and roster
link tests. It needs no package installation for the model checks; the files
that drive a browser through Playwright are reported as skipped when that
package is not available, with the missing package named. Use the
[preview workflow](local-development.md) and the simulation-specific checks
below for the pages you change.

## Simulation model checks

When changing simulation logic, use Node.js to run the relevant check in `simulations/tests/`. For the original tree quiz, run this from the repository root:

```bash
node simulations/tests/tree_quiz.test.js
```

The [simulation guide](../../simulations/README.md) explains the available model checks and their recorded outputs. The GitHub Actions site check runs the Bun link and asset checks. Run the Node model checks locally.

### Microphone lifetime in the original cochlea

Run `node --test simulations/tests/cochlea.test.js` to exercise the
[original simulation](../../simulations/cochlea.html) with synthetic
permission requests, tracks and audio nodes. The local Bun gate runs the
same regressions. A cancelled request must dispose of a late stream.
A stream with no usable track must leave the button ready to retry.
When a track ends, the simulation disconnects the input and stops its
remaining tracks. An active tone keeps its own use of the shared audio
context until the tone stops or the page closes.

These checks use no microphone. Record real capture separately under
[issue 13](https://github.com/ActiveInferenceInstitute/aii-org/issues/13)
only after the device owner authorises it.

The synthetic cases include a refusal delivered after cancellation and
page teardown, a queued callback from a second track on an old stream,
and analyser setup failure while a tone owns the shared context. In each
case the tests check which stream survives and count the released resources.

For an authorised device trial, record the source commit, browser and
operating system, permission outcome and visible capture indicator.
Check permission cancellation, retry, disable and page exit separately.
Observe whether the tone continues when capture ends and whether the
browser releases the microphone. Record denied or unavailable checks
separately. No recording or unique device identifier is needed.

### Microphone lifetime in the new cochlea

The same [synthetic tests](../../simulations/tests/cochlea.test.js) exercise
the separate controller in [The cochlea listens](../../simulations/cochlea_v2.html).
If a stream is empty or contains an ended track, the controller should
stop all its tracks without opening an audio context. A delayed disconnect
from a previous stream must leave a retry intact, even after it goes live.
Check permission refusal separately from an analyser setup failure.
If closing a context fails, the page should report the error in the
console and keep any new request intact.

When testing navigation, check the microphone button after a cancelled
exit as well as a completed one. The first exit event must clear the
listening indicator and allow another request. A subsequent `pagehide`
must leave the released tracks and context alone.

### Authorised microphone trial on both editions

On 29 December 2026 (Pacific time), the device owner authorised a local
test of the built-in microphone on an Apple silicon Mac running macOS
27.3.1 and Chrome 152. Both pages ran from commit
`a6fb3909a386a28b1298452e02fa432cde3115db`. Chrome initially reported
permission as denied for the original edition. It then allowed capture.
The second edition reported permission as granted.

In both editions, the test delayed delivery of a real stream to the page.
Cancelling the request left the button inactive. When the delayed stream
arrived, its track ended and the page did not start listening. A retry
activated one live track and the listening indicator. Turning capture off
ended that track and closed its audio context. Navigating away during a
fresh capture also cleared the indicator, ended the track and closed the
context.

In the original edition, a separate trial kept a silent test tone running.
Turning off the microphone ended the track and left the shared context
running until the tone stopped. The test checked the indicators on the
pages and the browser's track and context states. The macOS privacy
indicator was not independently observed. No audio was recorded, retained
or transmitted. Refusal and setup failures were exercised separately in
the software tests.

### Reset state in the original Dopamine Dial

Run `node --test simulations/tests/dopamine_daniel.test.js` to check the
[partial reset](../../simulations/README.md#what-changes-when-the-dopamine-dial-resets),
including repeated activations, random food placement, retained channel
history and the timing of the next score update.

Follow **Open the original** from the catalogue. At a narrow width, open
**Controls**. Tab to **Partial reset** and check that its description
explains what carries over. Change the humidity and let the forager collect
seeds. Use Enter and then Space. Check that focus stays on the button, the
forager returns to the nest, both seed counts show zero immediately and
humidity stays at the chosen value. The next frame should display the new
scores without restarting the regular refresh timer.

## GitHub Pages publication

Run the readback verifier's offline loopback tests with Python 3, Git and
`curl`. Use your platform's Python 3 launcher if it differs from `python3`.

```bash
python3 -B -m unittest discover -s scripts -p test_check_deployed_site.py
```

GitHub Pages publishes the repository root from `main`. Verify the successful
deployment's exact Git SHA in GitHub and compare the public site shell and
representative simulations against that commit:

```bash
python3 scripts/check_deployed_site.py --commit "$(git rev-parse HEAD)" > /path/to/pages-readback.json
```

For a Board or advisor change, use the governance scope on the deployed commit.
It covers the home page, shared JavaScript and CSS, and both governance pages.
The default scope remains unchanged. Run both scopes if both areas changed.

```bash
python3 scripts/check_deployed_site.py --scope governance --commit "$(git rev-parse HEAD)" > ../governance-readback.json
```

Check `status`, `commit`, `artifact_scope`, `checked_at` and `failures`.
The receipt covers only the files in `expected`. Verify the external rosters,
translated pages and public document separately.

The verifier reads the original Git objects and ignores local replacement
refs. The reviewed commit and selected file blobs must already be available
locally. Missing objects stop verification before requests to the site.

The checker uses configured network transport. It compares the selected public
files by exact bytes and rereads the homepage and shared JavaScript at the end.
A missing, stale, changed, or timed-out file produces an unverified receipt
and a nonzero exit. Review other affected URLs for changes outside this scope.

When Pages remains stale, a maintainer with Pages write permission can request
a build of the configured source:

```bash
gh api -X POST repos/ActiveInferenceInstitute/aii-org/pages/builds
```

## InstituteOS federation

The site check runs independently of the InstituteOS SDK. Before advancing the
InstituteOS federation pin, validate the sidecar declarations and run this
site check on the exact candidate revision in a clean checkout. The historical
baseline in `.aii/readiness.json` describes an earlier assessment. Current site
validation must come from a fresh run on the candidate.
