# Product

<!-- impeccable:product-schema 1 -->

<!-- Written unattended from the redesign brief, the repository and the live site. Lines marked (inferred) were not confirmed by the owner. -->

## Platform

web

## Users

- Players aged 18 to 24 who fight in the Meta Quest headset and come back to the site for their score, rank, streak and replay.
- Spectators who watch a fight on a projector or a phone (Live Arena, Broadcast).
- The researcher and examiners at Softwarica College who need the method, the lab charts and the CSV export.
- First-time visitors who have never put the headset on and want to know what it feels like. (inferred)

## Product Purpose

STRIKEFIT is a VR fitness fighting game. The player swings tracked controllers as weapons at three guardians. The site explains the game, streams every hit live and keeps every fight.

## Positioning

The speed of the controller at the moment of impact is the damage. It is not gesture detection: a tap barely registers and a full swing lands.

## Operating Context

- Unity on Meta Quest 2 sends each hit through SessionReporter to a Node API. This site reads that API and a live event stream.
- The Live Arena is read from across a room on a projector. The dashboard is read on a laptop. Player pages and Practice are opened on phones.
- Demo mode (`?demo=1`) runs the whole site on recorded data with no backend.

## Capabilities and Constraints

- Three playable levels: The Gatekeeper (500 HP, dual hammers, Lite Dungeon), The Crimson Warden (800 HP, dual swords, dark dungeon), The Harbor Tyrant (5,600 HP, mace, war flail or katana, Old Sea Port).
- Swing bands per level run from 0 to 8 m/s: no hit, tap, light, medium, full power. Damage stops scaling at 8 m/s.
- Frontend only: routes, API contracts, live stream and storage keys must not change.
- No medical claims. Calories are estimates.

## Brand Commitments

- Name: STRIKEFIT. Guardian names and lore come from `src/content/story.json`.
- The owner rejected the earlier look: cream and orange, italic serif headlines, generic SaaS cards.
- The owner wants a premium gaming and VR identity: near-black and graphite grounds, metallic neutrals, one energetic accent, athletic futuristic type, real 3D.

## Evidence on Hand

- `public/video/level2-demo.*`: real Level 2 gameplay clip.
- `public/monsters/*`: portraits rendered from the real game models.
- `public/models/quest2.glb`, `public/models/monster-03-expert.glb`: real 3D models.
- No screenshots of Levels 1 and 3, no testimonials, no press, no store page. Do not invent them.

## Product Principles

1. Effort is the mechanic. Whatever the page emphasises should be effort.
2. Real footage, real models and real numbers before decoration.
3. Say what is estimated and what is illustrated.
4. The arena is loud, the data is calm.
5. Respect the body: clear space, stop if dizzy, reduced motion honoured.

## Accessibility & Inclusion

WCAG 2.2 AA contrast and keyboard use. `prefers-reduced-motion` and the site's own Calm mode both switch motion off.
