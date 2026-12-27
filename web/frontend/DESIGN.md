---
name: STRIKEFIT
description: Cold steel that heats up where force lands
colors:
  void: "#06080b"
  ground: "#0b0e12"
  surface: "#12171d"
  surface-muted: "#1a2129"
  surface-raised: "#242d37"
  ink: "#edf2f6"
  ink-secondary: "#aab6c3"
  ink-tertiary: "#8593a3"
  titanium: "#c3ccd6"
  strike: "#ff2f3b"
  strike-hot: "#ff6a5c"
  strike-ink: "#0b0e12"
  heat-tap: "#6b7a8a"
  heat-light: "#c22f3f"
  heat-medium: "#ff4a33"
  heat-full: "#ffb02e"
  level-1: "#b9dc45"
  level-2: "#a985ff"
  level-3: "#ff8347"
  ice: "#8ecbf2"
  win: "#45d49b"
  loss: "#f0718f"
typography:
  display:
    fontFamily: "Anybody Variable, Arial Black, sans-serif"
    fontSize: "clamp(3rem, 0.6rem + 7.3vw, 7.4rem)"
    fontWeight: 880
    lineHeight: 0.86
    letterSpacing: "-0.032em"
  headline:
    fontFamily: "Anybody Variable, Arial Black, sans-serif"
    fontSize: "clamp(2rem, 1.1rem + 3.3vw, 4.25rem)"
    fontWeight: 820
    lineHeight: 0.96
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Saira Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
  label:
    fontFamily: "Saira Variable, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
rounded:
  sm: "2px"
  md: "3px"
  lg: "4px"
components:
  button-primary:
    backgroundColor: "{colors.strike}"
    textColor: "{colors.strike-ink}"
    rounded: "{rounded.sm}"
    padding: "0.7rem 1.9rem"
    height: "3.15rem"
  button-primary-hover:
    backgroundColor: "{colors.heat-full}"
    textColor: "{colors.strike-ink}"
  field:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 0.85rem"
    height: "2.75rem"
---

# Design System: STRIKEFIT

## Overview

**Creative North Star: "Tempered Steel"**

In the game, the speed of the arm is the damage. The site uses the same rule for colour: everything starts as cold steel, and heat appears only where force lands. A slow tap stays grey, a full-power swing burns amber. So a bright colour always says something about effort, and a page with no effort on it is mostly charcoal.

The public pages are loud: large wide capitals, real 3D models, a hero you can swing at. The dashboard is calm: the same type, the same slanted controls, flat panels and quiet lines, so the numbers lead.

Tokens live in `src/styles/tokens.css`. That file is the source; the values above are copies for tools. `PRODUCT.md` holds the facts about the product and its users.

**Key Characteristics:**
- Charcoal grounds, titanium as the one light surface, one signal red
- A heat scale that means swing speed and nothing else
- One hue per guardian, used on every page
- A single slant of -14 degrees on buttons, bars and section cuts
- Edges of 2 to 4 px, no pills, no glass, no glow around panels

## Colors

Cold blue-grey neutrals with one hot accent.

### Primary
- **Strike** (#ff2f3b): the main action, the current page, the monster's health. Text on it is near-black (#0b0e12), never white.
- **Strike Hot** (#ff6a5c): small red text on dark surfaces, where Strike is too dark to read.

### Secondary: the heat scale
- **Tap** (#6b7a8a), **Light** (#c22f3f), **Medium** (#ff4a33), **Full power** (#ffb02e): the four swing tiers, in charts, gauges, the heatmap and the hero blade.

### Tertiary: the guardians and the fight
- **Gatekeeper** (#b9dc45), **Crimson Warden** (#a985ff), **Harbor Tyrant** (#ff8347): Levels 1, 2 and 3. Set `data-level` on an element and read `--lv`.
- **Ice** (#8ecbf2): the player's side in a fight, and the second colour in a chart.
- **Win** (#45d49b) and **Loss** (#f0718f): outcomes only.

### Neutral
- **Void** (#06080b), **Ground** (#0b0e12), **Surface** (#12171d), **Surface Muted** (#1a2129), **Surface Raised** (#242d37): page to raised control.
- **Ink** (#edf2f6), **Ink Secondary** (#aab6c3), **Ink Tertiary** (#8593a3): text.
- **Titanium** (#c3ccd6): the one light ground. Add `.on-plate` and every token inside flips, including a darker red (#b5101f) with white text.

### Materials
The 3D weapons use their own steel, leather and brass colours (`src/3d/weapons.jsx`). These are materials under a light, not interface colours.

### Named Rules
**The Heat Rule.** Amber, orange-red and dark red from the heat scale mark swing speed. Do not use them to decorate.
**The Guardian Rule.** A level keeps its hue on every page and chart. Compare uses the hues of Levels 1 and 2 for its two sides; nothing else borrows them.

## Typography

**Display Font:** Anybody Variable (falls back to Arial Black)
**Body Font:** Saira Variable (falls back to system-ui)
**Mono Font:** JetBrains Mono, for code and formulas only

Anybody changes width as well as weight. Headlines are set wide and scores are set narrow, so one family gives both the poster and the scoreboard.

### Hierarchy
- **Display** (880, width 128%, clamp 3 to 7.4 rem, line height 0.86): the landing hero, capitals. Other public pages open at 820 and clamp 2.7 to 6 rem.
- **Headline** (820, width 132%, clamp 2 to 4.25 rem, line height 0.96): section titles, capitals.
- **Page title** (clamp 1.9 to 3.3 rem): the h1 of a dashboard page.
- **Score** (width 72%, clamp 2.5 to 4.5 rem, tabular figures): big numbers.
- **Body** (400, 1 rem; lead text up to 1.32 rem at line height 1.5): at most 54 characters a line for lead text.
- **Interface text** (0.75, 0.875, 0.95 and 1.05 to 1.15 rem): dashboard copy and controls. Nothing a person has to read is below 0.75 rem; only keyboard hints and initials inside an avatar are smaller.
- **Label** (600, about 0.875 rem, sentence case): names of figures, controls and table heads.

### Named Rules
**The Plain Heading Rule.** A heading stands alone: no small label above it and no section number beside it.

## Layout

Public sections run edge to edge with side padding of `--edge` (1.1 to 4.5 rem). The dashboard has a 15.5 rem sidebar that folds to 4.5 rem and becomes a menu on small screens. Layouts change mainly at 640, 768, 900 and 1000 to 1024 px.

Every direct child of a `.grid` has `min-width: 0`, so a wide table scrolls inside its panel and never pushes the page. Keep that rule.

## Elevation & Depth

Flat. Depth comes from the step between Ground, Surface and Surface Raised, plus a thin line. Cards have no shadow.

### Shadow Vocabulary
- **Large** (`0 24px 60px -24px rgba(0,0,0,0.8)`): dialogs and menus over the page.
- **Lift** (`0 16px 36px -18px rgba(0,0,0,0.85)`): small floating pieces such as toasts.

## Shapes

Corners are 2, 3 or 4 px, like machined metal. Full circles are for dots and avatars. The slant `--cut: -14deg` is the angle of a swing: buttons, tabs, health bars and section cuts lean by it. Lean the background with a pseudo-element and leave the text upright.

## Components

### Buttons
- **Primary (`.strike-btn`):** slanted red plate, dark text, 3.15 rem high. On hover amber runs across it from the left in 320 ms.
- **Secondary (`.line-btn`):** the same shape with a 1.5 px outline; fills with Ink on hover.
- **Small (`--sm`)** is 2.5 rem high. **Dark (`.strike-btn--dark`)** is for red or titanium grounds.

### Chips and tabs
- **Segmented control (`.seg`):** slanted plates 3 px apart; the chosen one is Strike with dark text.
- **Level tag (`.lvl`):** a leaning swatch in the guardian's hue, then the name in Ink.

### Cards and panels
- Surface on Ground, 4 px corners, thin line. Never a card inside a card; divide with a line.

### Inputs
- **Field (`.field`):** Surface Muted, strong 1 px border, at least 2.75 rem high, 1 rem text so phones do not zoom.

### Navigation
- Public pages: top bar, transparent over the hero, solid once scrolled. Dashboard: grouped sidebar, current page on a slanted red plate.

### Signature: the swing
- The hero, Practice and the Live Arena gauge turn a swing speed into a tier, a colour and a damage figure with the game's own formula (`simulateHit`). A number estimated from a pointer says so next to it.

### Motion
- 150, 250 and 400 ms on `cubic-bezier(0.22, 1, 0.36, 1)`. No bounce. Every animated scene has a still version for reduced motion, Calm mode and browsers without WebGL.

## Do's and Don'ts

### Do:
- **Do** take colours from `tokens.css`, and set `data-level` for a guardian's hue.
- **Do** keep text at 4.5:1 or better; use Strike Hot (#ff6a5c) for small red text.
- **Do** label estimates (calories, pointer speed) as estimates.
- **Do** show an empty state that says what is missing when the data is missing.

### Don't:
- **Don't** put white text on Strike (#ff2f3b).
- **Don't** use gradient text, frosted glass, pills, glowing panels or a coloured stripe down one side of a card.
- **Don't** return to cream and orange, or to italic serif headlines.
- **Don't** add screenshots, quotes or numbers that do not exist. Levels 1 and 3 have no gameplay footage yet.
- **Don't** draw a player or a player's weapon as if it were a game asset; the rack weapons are stylised and the page says so.
