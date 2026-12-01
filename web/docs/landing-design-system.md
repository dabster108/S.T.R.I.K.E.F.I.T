# Landing and dashboard design system

One look across the landing, the dashboard and the inner pages. The rules live in
`web/frontend/src/styles/landing-art.css` (loaded last, so it refines `experience.css` and `studio.css` without editing them).

## Surface
- Bone paper `#f4f1e9`; dashboard cards one step lighter (`#faf8f2`); one ink, one strike accent `#ff3b1d`.
- A static film-grain layer on `body::after` (no blend mode, no animation).
- The Impact chapter is the only dark section and melts in and out of the paper with gradients.

## Type
| Role | Face |
|---|---|
| Display / page titles | Instrument Serif 400 + italic (it has no bold, so titles stay at weight 400); the italic phrase is strike-coloured |
| Body, UI, wordmark | Inter Tight |
| Labels | JetBrains Mono |

Tight display tracking is for the wordmark only (`-0.035em` to `-0.04em`).

## Scope
- `html.sf-experience`: landing, `/monsters`, `/demo`.
- `html.studio-site`: dashboard and inner pages (set by `PageChrome`; it is also present on the landing).
- `experience.css` paints the 3D stages white with `!important`; overrides need the `html.sf-experience` prefix and `!important`.

## Landing chapters
01 Hero · 02 Weapon · 03 Impact · 04 Arena · 05 Levels · 06 Live telemetry · 07 Research.
Chapters 02, 03 and 06 are procedural Three.js scenes (`src/3d/StoryScenes.jsx`) with inline SVG fallbacks for low-end devices and reduced motion.
The telemetry scene is an illustration, not live data, and is captioned as such.

## Motion and accessibility
- Reduced motion and Calm mode hold a still frame; essential content never depends on animation.
- Canvases mount near the viewport and pause when scrolled out of view (`LazyCanvas`).
