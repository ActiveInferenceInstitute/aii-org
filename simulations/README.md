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
  microphone access. In the new edition, select **Stop microphone** or
  choose a built-in sound to stop listening. If the input disconnects,
  select **Use my microphone** to try again.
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

In the [original simulation](dopamine_daniel.html), choose **Partial reset**
to send the forager back to the nest while the simulation clock keeps
running. On a narrow screen, open **Controls** first. The second edition
has a separate model.

| State | Immediately after a reset |
| --- | --- |
| Dopamine, serotonin, octopamine, tyramine | Controls and readouts return to 47, 20, 36 and 14 model units |
| Forager and food | The forager is idle at the nest with no target, food or trail. Collected seeds return to zero. Each reset samples five new food patches from the continuing random sequence. |
| Environment and channels | Humidity, accumulated evidence, precision, rupture phases, counters and channel timers carry over. |
| Time and narration | Elapsed time, the display timer, the current narration and its progress carry over. |
| Display | The scene and open brain inset refresh immediately. The statistics panel and footer both show zero seeds and a dopamine-to-serotonin ratio of 2.35. |

The reset keeps the last computed water risk, free energy and decision.
The next animation frame advances the channels and displays the new scores
immediately. The regular refresh still occurs when its timer exceeds
0.25 seconds. Resetting twice need not give the same layout or later scores.

On 21 December 2026 the project owner chose this partial reset and immediate
refresh for [issue 38](https://github.com/ActiveInferenceInstitute/aii-org/issues/38),
preserving the model behaviour at [revision 1936d45d](https://github.com/ActiveInferenceInstitute/aii-org/blob/1936d45df6ef4aa8e07eb209416ee28f41f65d5c/simulations/dopamine_daniel.html#L712-L715).
The [regression tests](tests/dopamine_daniel.test.js) check these boundaries.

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
controls alone cannot reconstruct the pre-step state.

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

### How often does a split school re-form?

In [A school with no leader](fish_school_v2.html#try), watch which fish
rejoin after a strike. The live display counts every split. The
[seeded comparison](tests/fish_school_v2.test.js) in section 19 counts a
split if at least 25 seconds have elapsed since the strike by the end of
the run, or if the school has already re-formed. A new strike can end the
previous encounter sooner. These counts answer different questions.

| Observation | [Recorded run](tests/fish_school_v2.output.txt) |
| --- | ---: |
| Autopilot strikes, seeds 31–40 | 53 |
| Splits | 42 |
| Fountains | 18 |
| Eligible splits that re-formed | 22 of 35 |
| Catches per strike at sensory precision 1, section 20 | 7 of 33 |
| Catches per strike at sensory precision 0.05, section 20 | 4 of 34 |

The recorded run now covers ten seeds (31–40). Before this change the
archive came from four seeds under V8: 20 strikes, 18 splits, a fountain
in 6 and 7 of 14 eligible splits re-formed; a Node replay of those four
seeds counted 19, 17 and 4 of 15. That gap was not model drift.
`Math.sin`, `Math.cos`, `Math.atan2` and `Math.hypot` differ by about one
ulp between V8 and JavaScriptCore, and this chaotic school amplifies one
ulp until discrete bets flip. The model now carries a splitmix32
generator over `Uint32` (explicit `>>> 0`) and the fdlibm kernels for
those four functions, built only from IEEE-754 arithmetic and
`Math.sqrt`. Motor noise is a standardised twelve-draw sum (mean 0,
variance 1) rather than Box–Muller, so no logarithm or platform sine
enters the sampler. Node and Bun now print byte-identical output; only
the elapsed-seconds line differs.

With the widened ten-seed sample the original prediction that at least
60% of eligible splits would re-form holds (22 of 35), where the
four-seed V8 samples missed it (7 of 14 and 4 of 15). The one-third
threshold added after the first run is met with a wide margin. Neither
comparison in section 20 reached the predicted 1.5-fold increase in
catches (0.12 against 0.21 per strike).

To repeat the comparison, run `node simulations/tests/fish_school_v2.test.js`
from the repository root. The recorded run used Node 26.15.1 on macOS
arm64 and ended with 87 passing checks, no failures, and six separately
recorded predictions that did not hold.

## Retained files outside the catalogue

The original `human_eye.html` uses WebGL with a Canvas 2D overlay.
`human_ai_fep(experiment_only_for_discussion_AICACP).html` is a discussion
experiment. Both files remain publicly accessible by path.
