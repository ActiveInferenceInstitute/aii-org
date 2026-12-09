# Brief: new editions of the Institute's simulations

You are building ONE new-edition simulation for the Active Inference Institute's public website, as a single self-contained HTML page in `simulations/`. The original page stays exactly as it is; yours sits beside it. Read this whole brief, then your assignment at the end of your prompt.

## Who it is for

The Institute is a professional, public-facing scientific organisation. Visitors are students, teachers, researchers from neighbouring fields, clinicians, engineers and curious members of the public, many on a phone. The page should be good enough to be shown in a lecture by one of the cited authors. Think of the standard of a Wellcome Collection or Royal Society interactive: calm, exact, beautiful, and honest about its limits.

## Read first

1. The original page you are replacing (named in your assignment). Read all of it. Keep what is good about its idea; fix what is weak. Note any place where it shows a number that is not computed, a formula that does not match the code, or a claim with no source.
2. `simulations/kit/shell.template` — the page shell. Use its structure and copy its `<style>` block unchanged, so that all new editions look like one family.
3. `simulations/kit/aif-core.js` and `simulations/tests/aif_core.test.js` — a small, tested library for exact discrete-state active inference. If your piece is discrete, paste the library into your `<script id="model">` block and use it; do not rewrite these functions.
4. The textbook, as plain text: restore the PDF first with `scripts/fetch_release_assets.sh` (it downloads `assets/2022_ActiveInference_Textbook.pdf` from the `large-files-v1` release and verifies its SHA-256; the PDF is not tracked, because it is MIT Press material published open access under CC BY-NC-ND — © 2022 Massachusetts Institute of Technology), then make a text file with `pdftotext -layout assets/2022_ActiveInference_Textbook.pdf textbook.txt` (Parr, Pezzulo & Friston 2022, *Active Inference*, MIT Press). Use `grep -n` to find passages. Any quotation on your page must be copied from this file character for character (repair only line-break hyphenation) and given with chapter and page.
5. `TO-DO.md` at the repository root lists known defects in the originals (items named G24-SIM-…). Do not reproduce the ones that concern your piece.

## Content rules (non-negotiable)

- **Active inference and the free energy principle only.** Every concept, label, equation and explanation on the page must come from the published active inference / FEP literature, or from standard published science of the system being shown (physiology, ethology, physics). Give author and year, and a DOI link, in the Sources list. Do not introduce any other theoretical framework, any unpublished framework, or any coined terminology.
- **Cite only what you are sure exists.** If you are not certain of a reference's authors, year, journal or DOI, leave it out, or give it without a DOI and add it to the "could not verify" list in your final report. Never invent a DOI, a quotation or a page number.
- **No words in real people's mouths.** The originals have "Virtual Karl Friston" and similar narrators. Do not do this. Use real quotations with their source, or the page's own plain voice.
- **Every number on screen is computed by the model, or is clearly labelled as a setting.** No decorative numbers. If a quantity is an approximation or a proxy, the label says so.
- **The equation shown is the equation run.** Each displayed equation must correspond to named code in the model block. Under each equation show its terms with their current values, so a visitor can check the arithmetic by eye.
- **Say what is left out.** The page ends with what is established (cited), and what this model leaves out or simplifies. If the published model you follow is larger than yours, say how yours differs.
- **Status.** The free energy principle is a principle and a modelling framework; these pages are illustrations of it, not evidence for it. Do not write that a simulation "proves", "confirms" or "shows that the brain does" anything.

## The mathematics: one notation for every page

Use the textbook's notation. Natural logarithms; report information in nats (you may add bits in brackets).

**Discrete time (textbook ch. 4 and 7; Da Costa et al. 2020; Smith, Friston & Whyte 2022).** Hidden states *s*, outcomes *o*, policies *π*, actions *u*.
- Generative model: **A** = P(o | s), **B**(u) = P(s′ | s, u), **C** = P(o) preferred outcomes (as log-preferences ln P(o) where convenient), **D** = P(s₁), **E** = prior over policies (habit), γ = 1/β precision of policy beliefs.
- Variational free energy of a belief Q(s) given outcome o:
  F = E_Q[ln Q(s) − ln P(o, s)] = D_KL[Q(s) ‖ P(s)] − E_Q[ln P(o | s)] (complexity − accuracy) = D_KL[Q(s) ‖ P(s | o)] − ln P(o) (divergence + surprise). Hence F ≥ −ln P(o), with equality at the exact posterior.
- Expected free energy of a policy, per future step τ:
  G(π, τ) = D_KL[Q(o_τ | π) ‖ P(o_τ)] + E_{Q(s_τ | π)}[H[P(o_τ | s_τ)]] (risk + ambiguity) = −E_{Q(o_τ | π)}[D_KL[Q(s_τ | o_τ, π) ‖ Q(s_τ | π)]] − E_{Q(o_τ | π)}[ln P(o_τ)] (−epistemic value − pragmatic value). G(π) = Σ_τ G(π, τ).
- Policy posterior: Q(π) = σ(ln E − γ G − F), with σ the softmax.
- Precision (Friston et al. 2017, process theory): π₀ = σ(ln E − γG), π = σ(ln E − γG − F), β ← β₀ + (π − π₀)·G at the fixed point, γ = 1/β. Changes in γ are the model's account of phasic dopamine (Schwartenbeck et al. 2015).
- Learning: Dirichlet counts, **a** ← **a** + o ⊗ Q(s); novelty (expected information gain about parameters) enters G with a minus sign.
- These are implemented and tested in `aif-core.js`. Signs matter: G is a cost; lower is better.

**Continuous time (textbook ch. 4, 5 and 8; Friston 2010; Bogacz 2017; Buckley et al. 2017).** Under the Laplace approximation, with sensory prediction error ε_y = y − g(μ), prior error ε_μ = μ − η, precisions Π:
- F = ½ ε_yᵀ Π_y ε_y + ½ ε_μᵀ Π_μ ε_μ − ½ ln|Π_y| − ½ ln|Π_μ| + const.
- Perception: μ̇ = −κ_μ ∂F/∂μ (plus Dμ in generalised coordinates if you use them). Action: ȧ = −κ_a ∂F/∂a = −κ_a (∂y/∂a)ᵀ Π_y ε_y. Action can only change F through sensations.
- For a linear Gaussian model the fixed point must equal the exact posterior mean (precision-weighted average). Test this.

**Self-organisation (textbook ch. 3; Friston 2013, 2019; Da Costa et al. 2021; Parr, Da Costa & Friston 2020).**
- A Markov blanket b separates internal states μ from external states η: p(μ, η | b) = p(μ | b) p(η | b).
- For a stationary process ẋ = f(x) + ω with steady-state density p(x), the flow decomposes as f = (Q − Γ)∇ℑ with surprisal ℑ(x) = −ln p(x), Γ the diffusion (dissipative part) and Q antisymmetric (solenoidal part).
- The time average of surprisal is the entropy of the steady-state density, so a system that persists keeps the entropy of its states bounded.
- For linear Gaussian systems everything above is exact and checkable: conditional independence is a zero block in the precision matrix, and the most likely internal state given the blanket is a function σ of the most likely external state (the synchronisation map of Da Costa et al. 2021).
- Be careful and modest here: say that blankets in sparsely coupled systems are an active research question (Aguilera et al. 2022; Biehl et al. 2021) if your page leans on the claim.

**Your own derivations.** Where your piece needs a formula not listed here, derive it in a comment in the model block, cite the paper it follows, and test it numerically against an independent calculation (a brute-force sum, a finite difference, a long-run average, an analytic limit).

A background note for you only, not for the page: many of these models share one temporal shape, and it is a good spine for teaching. Evidence or error accumulates under the current beliefs; at some point the current model is abandoned (a belief flips, a policy switches, a boundary breaks, precision collapses); then structure is rebuilt from what was learned before. Use that arc to order the guided steps: let the visitor watch something build, break it, and watch it recover. Describe each stage only in active inference terms (evidence accumulation, belief updating, surprise, precision, model reduction, learning, self-evidencing).

## Pedagogy

- The page teaches one main idea, named in the title and stated in the lede. Everything on the page serves it.
- Opening state: something already happening and worth looking at, with no instructions needed.
- "Try this": three to six steps. Each step asks the visitor to predict, then do, then see. Each has a button that sets the simulation up for that step. Order the steps as above: build, perturb, recover.
- A live sentence (the `#say` element) says in plain words what has just happened, using the current numbers.
- "The mathematics": the two to five equations that matter, in MathML, each with live values. Introduce each symbol in words the first time.
- Words: plain British English, short sentences, no hype, no rhetorical questions, no exclamation marks. Define each technical term once, in a sentence, where it first appears. Reading age of a bright sixteen-year-old for the top half of the page; the mathematics section may assume a first-year undergraduate.
- A person who only looks at the picture and reads the lede should still leave with the main idea.

## Look

- Use the shell. Black bar, paper page, the Institute's red `#c54a2a` as the one accent, Georgia for reading, a sans for labels, a mono for numbers. Square corners. Hairlines. Generous space. No gradients on the chrome, no drop shadows, no emoji, no icon fonts.
- The stage is where the beauty goes. Make the picture itself as fine as you can: physically plausible light and motion, real depth, careful colour, restraint. Where the subject is a living thing, draw it well enough that a biologist would not wince. Where it is abstract (beliefs, matrices, graphs), draw it like a figure in a very good journal: exact, labelled, legible at a glance, with direct labels instead of legends where possible.
- Encode quantities consistently across the family: beliefs/posteriors in `--blue`, preferences/prior in `--gold`, prediction error/surprise/free energy in `--accent`, precision in `--violet`, outcomes/evidence in `--green`. On the dark stage use lighter tints of the same hues.
- Both themes must work: the shell follows `prefers-color-scheme`. The stage may stay dark in both.
- Drawing: Canvas 2D or plain WebGL. No libraries, no CDN scripts, no web fonts. Draw at device pixel ratio (cap 2; 1.5 below 700 px wide).

## Engineering

- One self-contained `.html` file: inline CSS and JS, no build step, no external requests of any kind. Relative links only (`../pages/simulations.html`, the original's file name).
- `<script id="model">` holds all calculation with no DOM access, and ends by exposing one global object (for example `window.MODEL = ...` guarded so it also works under Node: `if (typeof module !== 'undefined') module.exports = MODEL;`). The view script draws and handles input.
- Deterministic: use a seeded random generator (`AIF.rng(seed)`) in the model so runs can be replayed and tested. Time-step the model by elapsed time with a fixed internal step, not once per frame, so speed does not depend on refresh rate.
- Works at 390 px wide with no horizontal scroll; touch targets at least 44 px; visible focus rings; every control reachable and usable by keyboard; canvases have `role="img"` and an `aria-label` that is updated to describe the current state; live read-outs that matter are announced through `aria-live="polite"` (not every frame: on events).
- `prefers-reduced-motion`: start paused on a meaningful frame, with a Play button; never run heavy catch-up loops.
- Pause the loop when the tab is hidden or the stage is off screen. Adapt quality if frames are slow. It must be smooth on an ordinary laptop and usable on a mid-range phone.
- Sound only if it teaches something, only after a user gesture, with a clear on/off control, and never required.
- No localStorage for anything essential. No analytics. No cookies.

## Testing (required; do not skip looking at the pictures)

1. **Model tests, written before they are run.** Write `simulations/tests/<your_file_stem>.test.js`. It reads your HTML file, extracts the `<script id="model">` block, evaluates it under Node, and checks the mathematics: identities (the forms of F agree; risk + ambiguity = −epistemic − pragmatic), exact limits (posterior means, analytic steady states, known critical values), conservation, and the behaviours the page text claims ("the agent visits the cue first", "entropy rises to ln N"). Write each bet (the threshold for pass or fail) in the test before running. Run it and save the output to `simulations/tests/<your_file_stem>.output.txt`. Report failures as they came out. If a claim on the page fails its test, change the page's words or fix the model; never loosen the bet silently. If you change a bet after seeing a result, say so in a comment and in your report.
2. **Page tests.** Playwright and Chromium are installed (`require('playwright')` works from any directory; `chromium.launch()` needs no options; for WebGL add `args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']`). Load the page from `file://`. Require zero `pageerror` and zero console errors. Check no horizontal scroll at 390 px. Exercise every control and every "Try this" button. Check each on-screen number you can against the model object.
3. **Look at it.** Take screenshots at 1280×800 and at 390×844 (and in dark theme: `colorScheme:'dark'`), read them with the Read tool, and fix what looks wrong: overlapping labels, cramped panels, text over busy drawing, empty space, ugly proportions. Iterate until it is genuinely beautiful. Software rendering is slow here; judge speed by reasoning about the work per frame, not by the headless frame rate.
4. Put scratch scripts and screenshots in a scratch folder outside the repository. Save one final 1280×800 screenshot of the stage in a good state as `assets/v2/<your_file_stem>.png` (crop to the stage, 16:10).

## Boundaries

- Write only: your page in `simulations/`, your test and its output in `simulations/tests/`, and your thumbnail in `assets/v2/`. Do not edit, move or delete any other file. Do not edit the catalogue page; that is done centrally.
- Do not run git commit, git push, or any server that outlives your tests.
- Finish with a report of at most 400 words: the file written; the main idea; the model and the equations; each bet and its result, including failures; every source cited, marking any you could not verify; what the original got wrong that you fixed; what you could not check; and the paths of your final screenshots.
