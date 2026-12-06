# Assets — Active Inference Institute Website

Static assets (images and documents) for the organizational website.

## Contents

### Simulation Thumbnails
Used on `pages/simulations.html`.
| File | Simulation | Level |
|------|-----------|-------|
| `sim-ink.png` | Life Emerges – Living Ink | Beginner |
| `sim-apple-frog.png` | Apple or Frog? | Beginner |
| `sim-surprise.png` | Surprise Minimisation | Beginner |
| `sim-school.png` | Collective Active Inference | Beginner |
| `sim-beliefs-action.png` | From Beliefs to Action | Intermediate |
| `sim-tree.png` | The Self-Evidencing Tree | Intermediate |
| `sim-ants.png` | The Colony as Inference | Intermediate |
| `sim-network.png` | Active Inference Network | Intermediate |
| `sim-tmaze.png` | T-Maze – Expected Free Energy | Advanced |
| `sim-blankets.png` | Hierarchical Markov Blankets | Advanced |
| `sim-dopamine.png` | The Dopamine Dial | Advanced |

### Page-header collage
`collage/aii-collage.webp` (2400×960) and `collage/aii-collage-sm.webp` (1200×480, phones) sit behind the dark page header on every inner page (`.aii-pagehero::after` in `site.css`), masked away from the text. It is one baked image: torn and taped fragments, already darkened, so the CSS only positions and masks it.

Sources, all the Institute's own or drawn for the collage:
- Stills YouTube publishes for Institute videos (`i.ytimg.com/vi/{id}/maxres1–3.jpg`): `szCSh8pVEa4`, `y4tljwMAWho`, `WxTOeCnQNmY`, `ygmAhA18mkQ`, `ogV63M3uTlQ`, `INRaCBikpso`, `-v4IaFY9MZI`, `cIBIecj7UZE`, `4zc0Eh23LmI`, `imqNCmLJMts`, `qUJK1IDxKzg`, `XSYxOt8CRDI`, `ccze9ay8D0o`, `Wp7OebX_k70`, `ULPPTRUvmg4`, `7hxWcEat7Z0`. Frames showing people are reduced to a coarse halftone so no one is recognisable at reading distance.
- Screenshots of this site's simulations: cochlea, school of fish, network ring, living ink, murmuration, harvester ants, the catalogue staircase, perception flips, arcade rally, ant colony.
- Drawn for the collage, not copied from any publication: a POMDP generative model, the variational and expected free energy equations, and a Markov blanket partition.

To change it, rebuild the image rather than layering more CSS.

### Other Assets
| File | Description |
|------|-------------|
| `textbook-cover.jpg` | Cover of *Active Inference: The Free Energy Principle in Mind, Brain, and Behavior* (Parr, Pezzulo & Friston, MIT Press 2022) |
| `fundamentals-26.jpg` | Cover of *Fundamentals of Active Inference* (Namjoshi, MIT Press 2026) |
| `2022_ActiveInference_Textbook.pdf` | Textbook reference |
| `favicon-32.png`, `favicon-64.png` | Browser favicons |
| `apple-touch-icon.png` | Apple touch icon |
| `og-image.png` | Social-preview image |

### Subdirectories
| Directory | Contents | Count |
|-----------|----------|-------|
| `bod/` | Board of Directors headshot photos, retained as a media archive (the roster page now links the canonical registry) | 10 images |
| `sab/` | Scientific Advisory Board headshot photos, retained as a media archive (the roster page now links the canonical registry) | 29 images |

## Naming Conventions
- Simulation thumbnails: `sim-{short-name}.png`
- Headshot photos: `firstname_lastname.jpg` (all lowercase, underscores)
