# Interactive Simulations — Active Inference Institute

This directory contains 16 standalone educational simulation HTML files. The public catalogue presents 12 main entries and three supplemental “More To Explore” entries. One discussion experiment remains unlisted. These are educational illustrations, not empirical validation of the framework.

## Catalogue

### Beginner
| File | Name | Key Concepts |
|------|------|--------------|
| `Ink.html` | Life Emerges – Living Ink | Free Energy, Self-Organisation, Markov Blanket |
| `Apple-Frog.html` | Apple or Frog? | Bayesian Inference, Prior Beliefs |
| `fep_surprise.html` | Surprise Minimisation | Prediction Error, Belief Updating |
| `school6.html` | Fish Schooling | Collective Agency, Generalised Synchrony |

### Intermediate
| File | Name | Key Concepts |
|------|------|--------------|
| `fep_tutorial.html` | From Beliefs to Action | Generative Model, VFE, EFE |
| `self_evidencing_tree.html` | The Self-Evidencing Tree | Path selection by attention, irreversible forks |
| `ant_colony.html` | Active InferAnts | Stigmergy, Niche Construction |
| `active_inference_network.html` | Active Inference Network | Markov Blankets, Collective Autonomy |

### Advanced
| File | Name | Key Concepts |
|------|------|--------------|
| `t_maze_fep.html` | T-Maze (FEP) | Expected Free Energy, POMDP |
| `dopamine_daniel.html` | The Dopamine Dial | Neuromodulation, DA:5-HT Ratio |
| `hierarchical_blankets.html` | Hierarchical Markov Blankets | Nested Systems, Hierarchy |
| `tree_with_quiz.html` | Tree Morphology Quiz | Precision, Prior Preferences, Hierarchy, Bounded Rationality, Markov Blankets |

### Supplemental catalogue entries

| File | Exposure and runtime |
|------|----------------------|
| `cochlea.html` | Listed under “More To Explore”; Canvas 2D and optional microphone capture requiring permission |
| `human_eye.html` | Listed under “More To Explore”; requires WebGL plus a Canvas 2D overlay |
| `t_maze_crr.html` | Listed under “More To Explore”; standalone CRR T-maze variant |

### Unlisted discussion experiment

| File | Note |
|------|------|
| `human_ai_fep(experiment_only_for_discussion_AICACP).html` | Retained for discussion and not linked from the public catalogue; unlisted is not a privacy boundary |

The public catalogue in [`pages/simulations.html`](../pages/simulations.html) is the source of truth for presented entries. Preserve the 12-main-plus-three-supplemental exposure unless its owner explicitly approves a change. Most files use Canvas 2D; `human_eye.html` also requires working WebGL. No external graphics-library installation is needed. Some simulations request Google Fonts.

### What changes when the Dopamine Dial resets?

In the [original simulation](dopamine_daniel.html), **Reset to baseline**
restores four controls and restarts the forager. Two resets need not yield
the same trajectory. The [regression tests](tests/dopamine_daniel.test.js)
characterise the current implementation while the
[model owner considers reset semantics](https://github.com/ActiveInferenceInstitute/aii-org/issues/38).
The second edition has a separate model.

| State | Immediately after a reset |
| --- | --- |
| Dopamine, serotonin, octopamine, tyramine | Controls and readouts return to 47, 20, 36 and 14 model units |
| Forager and food | Forager back at the nest, trail empty, seed count zero, five food patches sampled anew |
| Environment and channels | Humidity, channel accumulation, rupture phase and counters retained |
| Clock and display | Elapsed time, narrative progress and previous scores remain until the simulation advances |

**A controlled comparison.** Hold humidity at 17% and restore serotonin to
20 units. At the next channel step the model uses a scale of
`50 / 20 = 2.5`. For the two histories below, the precision is
`exp(C / 2.5) / 2.5`, where `C` denotes the accumulated value entering
that step. The water-risk score is `0.83 × 0.12 × precision`.
Neither the exponential cap nor the score cap binds in this example.

| Retained C | Serotonin precision | Water-risk score |
| ---: | ---: | ---: |
| 0.05 | 0.408081 | 0.040645 |
| 0.20 | 0.433315 | 0.043158 |

These are dimensionless outputs of the teaching model. The test holds
the random seed fixed between the two histories. Resetting the visible
controls alone cannot reconstruct the pre-step state. A change to reset
behaviour should specify which state is retained, when scores refresh
and how to handle the random food layout.

## New editions

Each catalogue simulation also has a new edition, listed beside the original on [`pages/simulations.html`](../pages/simulations.html). The original pages remain available alongside the new editions. New editions are single self-contained files with no external requests; each keeps its calculations in a `<script id="model">` block that runs under Node, shows every equation with live values, and lists its sources and what it leaves out.

| Original | New edition | Title |
|----------|-------------|-------|
| `Ink.html` | `living_ink_v2.html` | Ink that keeps its form |
| `Apple-Frog.html` | `apple_frog_v2.html` | Apple or frog? Perception as inference |
| `fep_surprise.html` | `fep_surprise_v2.html` | The fish that expects its water |
| `school6.html` | `fish_school_v2.html` | A school with no leader |
| `fep_tutorial.html` | `fep_tutorial_v2.html` | From beliefs to action: the complete loop |
| `self_evidencing_tree.html` | `self_evidencing_tree_v2.html` | The self-evidencing tree |
| `ant_colony.html` | `ant_colony_v2.html` | A trail is a belief written in the ground |
| `active_inference_network.html` | `active_inference_network_v2.html` | Agents that model one another fall into step |
| `t_maze_fep.html` | `t_maze_fep_v2.html` | The T-maze: looking before choosing |
| `hierarchical_blankets.html` | `hierarchical_blankets_v2.html` | Hierarchical Markov blankets |
| `dopamine_daniel.html` | `dopamine_dial_v2.html` | The dopamine dial: confidence in what to do |
| `tree_with_quiz.html` | `tree_quiz_v2.html` | Predict, then test: the tree quiz |
| `cochlea.html` | `cochlea_v2.html` | The cochlea listens |
| `human_eye.html` | `human_eye_v2.html` | The eye asks questions |
| `t_maze_crr.html` | `t_maze_learning_v2.html` | T-Maze: learning, habit and reversal |

### The arcade

| File | Game | Idea |
|------|------|------|
| `arcade.html` | Front page | Three original games in classic genres |
| `arcade_maze.html` | Forage | Beliefs about what cannot be seen; the value of looking |
| `arcade_rally.html` | Rally | Prediction and precision in a bat-and-ball game |
| `arcade_hill.html` | Hill | Planning over a horizon |

### Kit and tests

- `kit/BRIEF.md` — the rules every new edition follows (content, notation, pedagogy, look, engineering, testing).
- `kit/shell.template` — the shared page shell and styles.
- `kit/aif-core.js` — a small library for exact discrete-state active inference, pasted into the discrete pieces.
- `tests/<name>.test.js` — model checks for each page, with the pass threshold written beside each check; `tests/<name>.output.txt` is the recorded output. Run one with `node simulations/tests/<name>.test.js` from the repository root. Some take several minutes. Checks that failed are kept in the record, and each page says where its model did not do what was expected.
- `tests/references_ledger.md` — the verification record for every cited work.

New-edition thumbnails are in `assets/v2/`.

### Research in focus

`isomura_lab/` — "Takuya Isomura’s Research", a walk-through laboratory in several files (`index.html`, scripts, and Wikimedia Commons photographs in `img/`, credited inside). It uses a local copy of three.js r128 (MIT) and loads web fonts. It is a teaching aid that the researchers have not reviewed; its opening notice says so. Its visitors’ book is not kept on this site. Its viewing room plays two YouTube recordings of Isomura on its screen, requested only when the visitor presses play. Add `?q=low`, `?q=mid` or `?q=high` to the address to fix the level of lighting detail; otherwise the page lowers it by itself on slow machines.

### New walk-throughs

| File | Title | Idea |
|------|-------|------|
| `perception_flips.html` | The cube that flips | Bistable perception: unexplained evidence accumulates until the percept switches |
| `tickle.html` | Why you can’t tickle yourself | Sensory attenuation: precision turned down for self-made sensations; force matching and the tickle |
| `harvester_ants.html` | When to go out | Collective regulation of foraging in red harvester ants; evidence accumulation, water and restraint; an active inference reading labelled as interpretation |
| `woodlice.html` | Of woodlice and shade | Orthokinesis: speed depends on place, density follows 1/v; surprisal, entropy, and a game of protecting the animals by shaping their world |
| `murmuration.html` | A murmuration, one expectation at a time | Starlings in three dimensions, each reducing prediction error about the distance to its seven nearest neighbours (after Heins et al. 2024); six small scenes build the mathematics from one bird; synthesised starling song |
| `thermostat.html` | The thermostat that plans | Reacting against planning: a one-step and a multi-step agent on the same seeded weather, scored by minutes outside the comfort band; expected free energy over policies |
| `hide_and_seek.html` | Hide and seek | Belief sharing among three children who each see three of nine places in a meadow: each broadcasts what it expects and hears the other two, gaze chosen by expected information gain alone, with a replay of the paper's eight-step walk; after Friston et al. 2024, Section 3 |
| `committee.html` | A committee decides | Belief sharing among five members with private evidence, shown as speech bubbles: one member speaks and the others’ beliefs move; exact pooling, majority vote, and selective listening that splits the room |

### Video clips (AII: EduActive)

Most pages carry a section with id `watch` (`clips` on `apple_frog_v2.html`): short passages from the Institute's recordings, each with a plain statement of the idea, one quoted line, a button that sets the simulation up, and notes on the model. Each cover is drawn on the page; the YouTube frame is created only when the visitor presses play, so nothing external loads with the page. `isomura_lab/` plays its two films on the screen of its viewing room (`cinema.js`): the YouTube frame is laid over the 3D screen and created only on play, with a programme of chapters in the label and a plain timed link for each; opened from a file, or with `window.LAB_NO_EMBED` set, it offers the links alone.
