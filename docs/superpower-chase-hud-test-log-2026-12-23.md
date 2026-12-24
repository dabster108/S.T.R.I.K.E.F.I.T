# Test log: superpowers, speed-matched chase, enemy health bar, ML synthetic data (23-24 December 2026)

Everything below was measured in the Unity Editor in Play mode through Unity MCP (`http://127.0.0.1:8080`), on `Level1_Easy`,
`Level2_Medium` and `Level3_Hard`, with real swings driven through the game's own hit detection (`CombatVerification` "sim") and the
real button path (`ControllerInput.InjectDown`, the same debounced path as an A / X press). Telemetry went to a dead local port.
Harness: `Assets/Editor/SuperpowerHarness.cs`, `Run("all" | "edge" | "speed" | "hpbar" | "wall")`; a few captures are in
`docs/screenshots/superpowers-2026-12-24/`. A Quest was not used: see "Headset-only checks" at the end.

## Summary

| Area | Result |
|---|---|
| EditMode tests (`SuperpowerCoreTests` + all others) | 124 / 124 pass, run before the changes and again on the final code |
| Superpowers, L1 / L2 / L3 | all required behaviour passes (tables below) after 3 fixes |
| Chase matches player speed, L1 / L2 / L3 | passes after 1 fix to the chase and 1 to wall avoidance |
| Enemy bar beside the monster, L1 / L2 / L3 | passes; player HUD moved lower so it clears the monster's torso |
| ML pipeline (pytest) | 20 / 20 pass; all 6 notebooks run top to bottom; real results reproduced exactly |

## Bugs found and fixed

| # | Bug (how it was found) | Fix |
|---|---|---|
| 1 | **Knockback ended early when paused.** In a pause `Time.deltaTime` is 0, the knockback step was 0 and read as "against a wall", so the push stopped (edge job: pause during the hit-stop). | `SuperpowerController.Knockback` waits through a pause. After the fix: 0.00 m moved while paused, 0.60 m after the resume (asked 0.6), all three levels. |
| 2 | **Level 2 knockback went through a wall.** Level 2's walls are mesh colliders whose contact normal can lean 16-51 deg off the face. `MonsterAI.AvoidObstacles` slid the whole step along that normal, into the wall; once the sphere overlapped it, the cast ignored it and the monster passed through (traced: 0.40 m behind `Wall_Front_1`). It also used the first hit in the array, not the nearest. | Move up to the contact minus a 3 cm skin, slide only the rest of the step, re-cast the slide, nearest hit wins. After: the monster stops 0.33-0.38 m (its radius) in front of the wall plane in all three traced pushes, including a 41 deg glancing one. Chase and recentring use the same function, so they benefit too. |
| 3 | **A power stagger could overlap a Level 3 chained attack.** In the short gap between two chained attacks no attack is "running", so a pending stagger started there, and the chain then launched its next link while the monster was staggered (frame monitor: 15 frames in one run) and later cleared the stagger's busy flag. | The chain stops when a stagger begins in the gap and leaves `busy` to the stagger (`MonsterAI.TableAttackRoutine`). Deterministic check added (edge job "chain gap"). |
| 4 | Chase: a running player escaped Level 1 and 3 (fixed run 0.63 / 1.94 m/s, distance-based only). | Speed matching (`PlayerMotion`, below). |
| 5 | Player HUD sat over the monster's hips and belly (21 deg below the gaze). | 30 deg below the gaze. |
| 6 | A swing too slow to count was only reported to telemetry; the player got no feedback. | HUD says TOO SLOW · SWING HARDER (Task 5). The first version also fired when the boss brushed a weapon held still (seen in a Level 3 capture); it now needs a real but weak swing (at least half the counting speed) and shows at most every 2.5 s. |

## Task 1: superpowers

Charge (job "all", real swings, one swing every 1.3 s):

| | Level 1 Power Strike | Level 2 Shockwave Blast | Level 3 Ultimate Fury |
|---|---|---|---|
| Press before full | no activation | no activation | no activation |
| Charge per hit (light / medium / full) | 7 / 10 / 13-14 % | 7 / 10 / 13 % | x0.7 (5 / 7 / 9 %) |
| Parry (real swing) | +3 %, capped at 50 % | +3 % | +2 % |
| Meter full | 8 hits, 14 s | 14 hits, 79 s | 11 hits, 71 s |
| READY | ring READY, prompt PRESS A / X, chime, double tap, weapons pulse | same | same |
| A press | activated, meter 0, locked | same | same |
| X at once (lockout) | still 1 activation | same | same |

The power itself:

| Check | Level 1 | Level 2 | Level 3 |
|---|---|---|---|
| Damage | 2.5x on the next landed hit (e.g. 91.4 vs 26.0 for the next normal hit); one blow only | exactly 8 % of max HP (54.4 of 680), when the wave reaches it | 1.75x for 8 s; 2-3 powered hits in the sim's 8 s (it lands few hits on the boss) |
| Guard | raised guard shattered (guard breaks 0 -> 1, GUARD SHATTERED) | raised guard broken (0 -> 1) | roar stagger drops the guard |
| Hit-stop / knockback | hit-stop 0.13 s, 0.60 m (asked 0.6) | 0.3 s gather, then 1.20 m (asked 1.2) | no knockback by design |
| Stagger | yes, after any running attack ends | yes | roar stagger at once |
| Next attack delayed | - | 0.0 -> 1.8 s | - |
| Chain shock every 4th hit | - | - | 2 chain shocks on 8 hits sent straight through the damage hook (hits 4 and 8); never reached with simulated swings, which landed at most 3 in 8 s |
| Warning last 2 s | - | - | flicker + 2 ticks |
| Burst limit raised, phase resistance kept | - | - | 8 Fury hits of 70: dealt 525 with Fury's x1.75 allowance vs 348 at the normal limit (window 295 / 516); in a phase shift a Fury hit of 70 dealt 17.5 (x0.25) |
| Result screen | "SUPERPOWER x1 · power strike, 91 dmg" | "x1 · shockwave blast, 54 dmg" | "x1 · ultimate fury, 93 dmg" |

Rules (job "edge", every level):

| Rule | L1 | L2 | L3 |
|---|---|---|---|
| A / X with a full meter while paused does nothing; meter stays full | pass | pass | pass |
| Pause freezes the power | Strike stays armed through 2 s | Blast gather held 2 s, lands 0.53 s after resume | Fury clock 5.93 s before and after 3 s paused |
| Knockback paused in its hit-stop finishes after resume | 0.60 m | 0.60 m | 0.60 m |
| Power hits never charge the next meter | meter 0 % right after the powered hit | locked during the wave | 0 % when Fury ends |
| Stagger waits for the running attack | attack ended 1.53 s, stagger 1.57 s | 1.10 / 1.13 s | 1.50 / 1.53 s |
| Frames staggered while an attack ran (whole job) | 0 | 0 | 0 of 2,628 after fix 3; a stagger requested in a chain gap began and no further link started |
| Walls stop knockback (monster 0.25 m from a wall, 1.2 m asked) | moved 0.22 m, stops 0.06 m short | 0.40 m, 0.05 m short (before fix 2: through the wall) | 0.22 m, 0.07 m short |

Sound and haptics (job "power": charged through the real hit handler, every call recorded with its time; the Editor has no
controllers, so each pulse is issued but the device refuses it, and nobody has heard or felt these on a headset):

| | Sounds started | Vibration calls, in order (amplitude) |
|---|---|---|
| Level 1 | 3 (ready chime, arm, impact) | almost ready 0.32; ready x2 0.60; strike armed 0.90; heartbeat 0.35 / 0.26 every 0.9 s until the blow; strike 1.00 |
| Level 2 | 2 (ready chime, blast) | almost ready; ready x2; gather 0.36, 0.54, 0.72; blast 1.00; impact 1.00 when the wave reaches the monster |
| Level 3 | 2, plus one per Fury hit | almost ready; ready x2; fury 0.90; heartbeat; every hit 1.00, a longer pulse on the 4th; ending ticks 0.55 at 6 s and 7 s; end pulse |

No vibration call was made while paused in the middle of a power (1.5 s, all three levels). The shortest power pulse is now 0.06 s: the
almost-ready and Fury-ending ticks were 0.035 and 0.04 s, which `CombatFeedback` notes as hard to feel on Quest controllers.

Story Mode and Free Play (`StoryFlowTrace`, "new;defeat;abandon;continue;free"): all five paths pass, 0 console errors: new story to
Chapter 2, defeat and retry, pause and abandon, continue to "Story complete" (3 / 3), then a free-play fight back to the level select.
Fights are ended by a debug win or loss there, so the powers themselves were exercised in the level runs above, not inside a story
chapter; both modes load the same scenes and the same `SuperpowerController`.

## Task 2: chase that matches the player's speed

`PlayerMotion` measures the headset's floor speed (0.3 s smoothing, 0.2 m/s dead zone, tracking jumps dropped). The monster comes at
(speed away + 0.8 x side-step) x match, runs once the player passes the run speed, eases off at 1.2 m/s per s after the player
stops, never above the cap and never faster than it can stop at its reach. Numbers in `CombatTuning` (`ApplyChase()`).

Job "speed", attacks held so the chase itself is measured (gap = distance to the player; reach 1.65 / 1.85 / 1.45 m):

| Scenario | Level 1 (walk 0.35, cap 1.6) | Level 2 (walk 0.94, cap 2.1) | Level 3 (walk 1.08, cap 2.5) |
|---|---|---|---|
| Player walks away 0.5 m/s | monster walks 0.52 m/s, no running, gap 1.65 m after | walks 0.53 m/s, gap 1.81 m | walks 0.51 m/s, gap 1.41 m |
| Player runs away 2.0 m/s | runs at the 1.6 cap the whole time; back in reach 2 s after (was: never caught up) | runs 2.07 (peak 2.10); back in reach (1.44 m) | runs up to 2.20; in reach (1.20 m) |
| Player backs away 1.0 m/s | 0.50 mean, peak 1.28; gap 1.50 m | 0.84 mean; gap 1.75 m | 0.42 mean, peak 1.39; gap 1.25 m |
| Player circles 1.8 m/s facing it | 0.56 mean, peak 1.52; gap 1.67 m | mostly turns in place (target stays in reach: gap 1.81 m) | 0.77 mean, peak 2.33; gap 1.20 m |
| Idle while free and out of reach | 0.00 s in every scenario | 0.00 s | 0.00 s |
| Closest approach | 1.43 m | 1.44 m | 1.04 m (head clearance 0.6 m: never through the player) |

With attacks on (earlier runs) Level 2 and 3 often answer a retreat with an attack that started in reach (Lunging Cleave, Backhand
Double Chop): the chase correctly waits for it. The gait (`MonsterGait`) strides at the measured ground speed (weight 1.0 while
moving), now with footsteps.

## Task 3: enemy health bar beside the monster

`PlayerViewHud` places the bar 24 deg left of the monster as seen, near eye level (-4 / +9 / -5 deg), about 16 deg wide, scaled for
distance; it keeps the damage trail, HP number, phase marks and guard meter. It is drawn on top so a shoulder never hides it, and
now fades to 0.28 while a weapon in action is in its patch of the view (the monster's weapon while it attacks, the player's while it
moves over 1.5 m/s), then returns to full. Job "hpbar":

| | Level 1 | Level 2 | Level 3 |
|---|---|---|---|
| Bar position | 24 deg left, 1.65 m, 16 deg wide | 24 deg left, 1.88 m | 24 deg left, 1.46 m |
| Damage trail after a 40 % hit | holds at 1.00, drains to 0.60 | same | same |
| Forced attacks: frames the bar faded over a weapon | 32 of 277 (lowest 0.28), back to 1.00 | 65 of 204; 0.43 and rising at the 1.5 s sample (back to 1.00 in the earlier run) | 100 of 324, back to 1.00 |
| Player HUD vs monster torso (top edge vs hips, looking ahead) | 24.1 vs 22.8 deg: clear | 24.1 vs 16.5 deg: clear | 24.1 vs 23.9 deg: clear, by 0.2 deg only |

On Level 1 the right end of the bar overlaps the Gatekeeper's red shoulder armour; it does not cover the face, and the bar fades for
the weapon. The flat green patch on the Level 3 boss is its right-forearm weak point (`MonsterWeakPoint`), not a rendering fault.

Captures: `docs/screenshots/superpowers-2026-12-24/<level>_hpbar_start.jpg`; the harness writes the full set again on every run.

## Task 5: in-fight engagement

- Under the power ring: **+N %** for every charge (bigger and labelled FULL POWER for a full swing, PARRY for a parry), **SWING HARDER**
  for a landed tap that adds nothing and **TOO SLOW · SWING HARDER** for a contact under the speed gate. Seen live: "+13% FULL POWER"
  (L1), "+10%" (L2).
- At 75 % a light tick on both controllers and a breathing ring (one tick per fill on every level).
- Monster footsteps from the procedural gait, soft at a walk, heavy when it runs (generated thud, 3D at the monster).
- Fairness unchanged: telegraphs, dodge windows, the speed gate, the burst limit and the chase cap all hold.

## Task 4: ML

- `strikefit_ml.synthetic` writes SYNTHETIC head + two-hand recordings (idle, walk, dodge, sword strike, retreat, circle) at 20 Hz in
  the Touché layout; `pipeline --synthetic` runs all nine steps into `ml-services/synthetic/` only. Without the real files the normal
  run stops with a message; it never falls back.
- Real (Touché, 5-fold CV): stay still 46.8, constant velocity 101.6, MLP 31.7, **GRU 31.0** cm, identical to the committed numbers;
  ONNX SHA-256 `cd484372…` unchanged; Unity copies identical (`sync_model_to_unity.sh --check`).
- Synthetic (hold-out, 4 test recordings): stay still 35.9, constant velocity 37.1, MLP 20.6, GRU 20.5 cm; ONNX parity 8e-7.
- Expert-mode fallback is covered by the passing EditMode tests (`NaNOutput_DisablesExpert`, `SlowInference_DisablesExpert…`,
  `MissingModel_Throws_SoThePredictorFallsBack`).

## Headset-only checks (need a Quest)

- Real A / X presses and haptic feel (ready double tap, 75 % tick, Fury ticks, impact pulses, the heartbeat); audio levels of the power sounds and
  footsteps.
- Real walking / running speeds in a room and how the matched chase feels (is Level 1's 1.6 m/s cap readable, Level 3's 2.5 threatening).
- Comfort of the HUD at 30 deg below the gaze and readability of the enemy bar and its fade at Quest resolution.
- Frame time on Quest with the new footstep audio and per-frame bar checks.
- Human balance of meter fill times (sim: 14 / 79 / 71 s).
