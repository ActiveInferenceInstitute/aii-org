# Interactive simulations

Use the [public catalogue](../pages/simulations.html) to filter activities by
level, format or textbook chapter. To run them from a checkout, serve the
repository root with `python3 -m http.server 8000 --bind 127.0.0.1` and open
<http://127.0.0.1:8000/pages/simulations.html>. The links below point to
the source files. Stop the server with Ctrl+C when finished.

## Try two experiments

1. **Update a belief.** In [Apple or frog?](apple_frog_v2.html), start
   with a strong prior for an apple. Predict how many observations of
   *It jumps* it will take to favour a frog. Each posterior becomes the
   next prior. Compare variational free energy with surprise as you adjust
   the belief.
2. **Decide whether to look.** In the [T-maze](t_maze_fep_v2.html), keep
   the two arms equally likely and lower **Cue validity** from 1 to 0.5.
   A perfect cue resolves one binary uncertainty (about 0.693 nats).
   At chance it offers no information about the rewarding side. Watch the
   expected free energy of policies and the first move separately. Several
   policies can start with the same move.

## Catalogue

The six shelves contain 24 activities. The first link in each row opens
the edition featured in the catalogue. Where two editions are listed,
compare their assumptions and reset behaviour before comparing scores.

### Start here

| Activity | Try changing | Earlier edition |
| --- | --- | --- |
| [Of woodlice and shade](woodlice.html) | Speed in light and shade | — |
| [Apple or frog?](apple_frog_v2.html) | Prior odds and repeated observations | [Original](Apple-Frog.html) |
| [Ink that keeps its form](living_ink_v2.html) | Disturb the pattern and watch it recover | [Original](Ink.html) |
| [The cube that flips](perception_flips.html) | Evidence for competing interpretations | — |
| [The thermostat that plans](thermostat.html) | Planning horizon under the same weather | — |

### The framework, step by step

| Activity | Question | Earlier edition |
| --- | --- | --- |
| [The fish that expects its water](fep_surprise_v2.html) | What makes an observation surprising? | [Original](fep_surprise.html) |
| [From beliefs to action](fep_tutorial_v2.html) | How do observations and future preferences enter different calculations? | [Original](fep_tutorial.html) |
| [The T-maze](t_maze_fep_v2.html) | When is a cue worth a detour? | [Original](t_maze_fep.html) |
| [Learning, habit and reversal](t_maze_learning_v2.html) | What happens when a familiar reward moves? | [CRR version](t_maze_crr.html) |
| [The dopamine dial](dopamine_dial_v2.html) | How does precision affect the choice of policy? | [Original](dopamine_daniel.html) |

### Bodies and senses

- [The cochlea listens](cochlea_v2.html) and its [original](cochlea.html)
  explore hearing. Try the built-in sounds before choosing whether to grant
  microphone access.
- [The eye asks questions](human_eye_v2.html) explores which glance would
  reduce uncertainty.
- [Why you can’t tickle yourself](tickle.html) explores sensory attenuation
  for self-generated sensations.

### Living systems

| Activity | Compare | Earlier edition |
| --- | --- | --- |
| [Hide and seek](hide_and_seek.html) | Private views and shared beliefs | — |
| [A committee decides](committee.html) | Evidence pooling, voting and selective listening | — |
| [A murmuration](murmuration.html) | Neighbour distances and flock motion (WebGL 2) | — |
| [A school with no leader](fish_school_v2.html) | Individual motion and group order | [Original](school6.html) |
| [A trail is a belief written in the ground](ant_colony_v2.html) | Local decisions and collective trails | [Original](ant_colony.html) |
| [When to go out](harvester_ants.html) | Foraging activity and water cost | — |
| [The self-evidencing tree](self_evidencing_tree_v2.html) | Attention and irreversible branching | [Original](self_evidencing_tree.html) |
| [Predict, then test](tree_quiz_v2.html) | Your predictions and the model’s behaviour | [Original quiz](tree_with_quiz.html) |

### Boundaries and networks

- [Hierarchical Markov blankets](hierarchical_blankets_v2.html) and the
  [original](hierarchical_blankets.html) explore nested boundaries.
- [Agents that model one another](active_inference_network_v2.html) and the
  [original](active_inference_network.html) explore synchrony.

### Research in focus

[Takuya Isomura’s research](isomura_lab/index.html) is a walk-through
laboratory. Keep the whole directory together when serving it. The 3D
tour needs WebGL. A reading version is available on the same page.

### The arcade

The [arcade](arcade.html) links three games. Track hidden locations in
[Forage](arcade_maze.html), anticipate the ball in [Rally](arcade_rally.html)
or test a longer planning horizon in [Hill](arcade_hill.html).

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

## Video clips and network access

Where a lesson offers a video, pressing play loads a YouTube player.
The [lab cinema](isomura_lab/cinema.js) offers timed links alone when
opened as a local file or with `window.LAB_NO_EMBED` set. Some original
pages and the lab also request Google Fonts. Core model checks run locally.

## Kit and tests

To check the T-maze calculation independently of the interface, run
`node simulations/tests/t_maze_fep_v2.test.js` from the repository root.
Compare the [checks](tests/t_maze_fep_v2.test.js) with the
[recorded output](tests/t_maze_fep_v2.output.txt). Each threshold describes
a particular model prediction. See the [source ledger](tests/references_ledger.md)
for citations and [contributor guide](AGENTS.md) for runtime and test coverage.

## Retained files outside the catalogue

The original `human_eye.html` uses WebGL with a Canvas 2D overlay.
`human_ai_fep(experiment_only_for_discussion_AICACP).html` is a discussion
experiment. Both files remain publicly accessible by path.
