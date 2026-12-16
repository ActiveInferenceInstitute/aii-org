# Publish and version an Institute website change

Use this guide when a public fact changes, a link moves or the Institute releases
a new edition. Start with the page a visitor would open. Work out which source
owns the content and which other pages need to agree with it.

## Where to make a change

| Public surface | Change here | Check separately |
| --- | --- | --- |
| [Organisational website](https://activeinference.org/) | This repository owns the HTML, shared navigation, simulations, media and links. GitHub Pages serves the root of `main`. | Follow the link from the home page and load the changed URL directly. |
| [Institute Structure](https://activeinference.institute/structure/) | The [Institute website repository](https://github.com/ActiveInferenceInstitute/institute_website) publishes the structure overview, dated rosters and translations. | Compare the overview and each board page, including links from directories and translated versions. |
| [Public Institute document](https://docs.superhuman.com/d/_do5M5iYau8H/Welcome_sufA676j) | Its editor maintains the public pages and their history. For a synced list, correct the approved source and check the receiving view. | Reopen the entry page and the specific linked page as a visitor. Check the displayed values and access. |

Each destination has its own version history. Use the
[Institute website release guide](https://github.com/ActiveInferenceInstitute/institute_website/blob/main/RELEASING.md)
for changes there. Keep a single record of affected destinations so a partial
release is visible.

## P3IF review

For the process **Publishes and versions Institute websites and public pages**,
pair each perspective with a property a reviewer can check. One person may
cover several perspectives. Confirm publication authority separately.

| Perspective | Property | Action and evidence |
| --- | --- | --- |
| Officer | Approved scope | Identify the approved public fields, effective date, audiences and affected URLs. Keep restricted evidence with its owner. |
| Editor | Accuracy | Compare the proposed wording with the approved source. Record the old and new revisions and how to restore the affected section. |
| Translator | Consistency | Compare dates, names, counts and destinations in each affected language. Record any fallback or missing translation for review. |
| Editor as visitor | Accessibility | On a narrow and a wide screen, follow links with a keyboard. Record the final public URL, visible result and time checked. |
| Officer | Completion | Review evidence for each affected destination. Hold the completion notice while any required correction or check remains open. |

## Prepare and review a version

1. Start from the latest `main`. Record the previous good commit for each
   repository and a revision or dated snapshot for any document section.
   List the expected change and a visible fact that distinguishes the versions.
   Reuse an existing issue or pull request for the same change.
2. Make a focused branch in each affected repository. Preserve working URLs,
   dates and attributed history. For a new learning edition, check the
   [catalogue and original links](../../simulations/README.md). For reference
   corrections, retain the [source record](../reference/research-sources.md).
3. [Preview locally](local-development.md), then check the candidate using
   the [pinned Bun version](../../.tool-versions). Run the gate again from a
   clean checkout of the exact pull request head. Repeat after any change to
   that head. Record the SHA and results in the pull request.

```bash
git rev-parse HEAD
git status --short
git diff --check
git diff --cached --check
bun scripts/check-local.mjs
python3 -B -m unittest discover -s scripts -p test_check_deployed_site.py
```

4. Review the diff against the intended base. If the base moves, check the
   combined changes before merging. Record the merge SHA separately. The
   [optional workflow](validation.md#continuous-integration) covers a subset
   of the local checks.
5. Match the successful Pages deployment to the intended commit. From a
   checkout containing that commit, use the [readback commands](validation.md#github-pages-publication).
   Follow the changed links as a signed-out visitor. A matching file can
   still send a visitor to an outdated or restricted page.

## A board or advisor transition

The [advisor page](../../pages/sab.html) links to the [dated advisor cohorts](https://activeinference.institute/structure/scientific-advisory-board/).
The [directors page](../../pages/bod.html) links to the [published Board terms](https://activeinference.institute/structure/board-of-directors/).
Keep names, counts and the range of available years on the roster pages.
An annual change may need only a link check here.

- Compare the full approved lists, including joiners, departures, continuing
  members and changed roles. Matching totals alone can hide a substitution.
- Distinguish announced terms from those already in effect. Preserve past
  cohorts under their own years. Keep applications separate from membership.
- Follow both buttons, check older short links still in circulation and
  confirm that visitors can reach the intended year. Open application links
  only to check their destinations. No submission is needed.
- Record the public document revision and the website revisions separately.
  Recheck date-sensitive labels when a future term begins.

## Record the outcome and recover

Copy one row per destination into the release record. Include only public
information in a public issue or pull request. Keep private contacts, drafts
and approval records out of this repository.

| Public URL and language | Expected change and effective date | Prior version | Reviewed and released versions | Visitor result and UTC time | Outstanding work |
| --- | --- | --- | --- | --- | --- |
| … | … | … | … | Pending | … |

If publication is delayed, compare the deployed SHA with the reviewed change
before retrying. If content is wrong, correct its source or revert the affected
change in a new reviewed pull request. Preserve intervening work. For a public
document, restore just the affected content from its recorded version. A
permission problem needs the owner's review. Repeat the checks for all
affected destinations and record the corrected versions before announcing
completion.
