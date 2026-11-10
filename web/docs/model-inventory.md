# STRIKEFIT model inventory

Scanned: `_SourceDownloads/Models/`, Unity `Assets/Models/`, `Assets/Animations/`.
Copied working set → `web/frontend/models-src/` (git-ignored sources for the web pipeline).
`fbx2gltf` / `gltf-transform` were **not** installed on this machine → runtime `FBXLoader` fallback (+ procedural placeholders). No assets downloaded.

## Role assignments

| Role | Source | Notes |
|------|--------|-------|
| **HMD** | `models-src/oculus-quest-2/Oculus quest 2_uv.fbx` (9.9 MB, FBX 7400) | Meshes: `Oculus Headset`, `Controllers`, `Controllers.001`. Split controllers by mesh name in code. |
| **CONTROLLER_L / R** | Same FBX (`Controllers` / `Controllers.001`) | Textures shared Controllers_* maps. |
| **CHARACTER** | **None found** (no player body FBX; only `Player_Future` sword anims + weapon meshes) | Use **procedural fighter** + GSAP poses in `src/3d/poses.js`. Anim ref: `character/attack-ref.fbx` (clip only, no usable body). |
| **MONSTER-01 (Easy)** | `Hip Hop Dancing.fbx` → `monsters/monster-01-easy-hiphop.fbx` (12 MB) | Mixamo `mixamorig:*` skeleton + cloth bones. Prefab: `Monster_Easy_HipHop`. Clip: hip-hop idle (AnimStack present). |
| **MONSTER-02 (Medium)** | `Vampire A Lusth.fbx` → `monster-02-medium-vampire.fbx` (15 MB) | Mixamo vampire + skirt bones. Maps: diffuse / normal / specular / emission (paths inside FBX point at Mixamo tmp — rebind from Unity `Level2/Textures` at load). |
| **MONSTER-03 (Hard)** | `ArmoredExecutioner.fbx` → `monster-03-hard-executioner.fbx` (51 MB) | Largest; boss. Prefab: `Monster_Hard_TwinAxeBrute`. |
| **MONSTER-03b** | `Ch25_nonPBR.fbx` (79 MB) | Alternate hard body; prefer Executioner for web (smaller). |
| **MONSTER-DRAGON** | `black-dragon-…fbx` (5 MB) | Level-3 hazard prop / VFX companion, not a primary level guardian. |

### Difficulty tags
- Easy → Hip Hop (smallest Mixamo humanoid among guardians)
- Medium → Vampire (filename + Level2 folder)
- Hard → Armored Executioner (Level3 + triangle/size)

## HMD + controllers detail

**File:** `Oculus quest 2_uv.fbx`

| Field | Value |
|-------|--------|
| Meshes (from strings) | `Oculus Headset`, `Controllers`, `Controllers.001` |
| Materials | Phong surfaces bound to Headset_* / Controllers_* textures |
| Bones / clips | No humanoid skeleton; Action stacks: `Oculus HeadsetAction`, `ControllersAction` (transform takes — treat as static; animate in GSAP) |
| Textures | All **4096×4096** PNG: BaseColor, Metallic, Normal, Roughness (+ Headset Emissive). Controllers Normal ~21 MB on disk |
| Triangles / bbox | Exact counts require load-time measure (`FitCamera` logs when `?debug3d=1`) |

**Part-map targets (fuzzy):** `shell`←Headset, `lensL/R`←name/UV heuristics, `strap`/`facePad`/`sensors`←submeshes or procedural proxies, `triggerL/R` `gripL/R` `thumbstick` `ring`←controller children.

## Monsters detail

### monster-01-easy-hiphop
- Skeleton: full Mixamo (`Hips`→fingers, `BackCloth*`, `FrontCloth*`, eyes, jaw)
- Animation: Mixamo hip-hop clip embedded (idle dance) — use for idle; attack/hit/death via `poses.js` GSAP on bones if extra clips missing
- Type: Easy / Level 1

### monster-02-medium-vampire
- Skeleton: Mixamo + `F_skirt*` / `L_A_skirt*`
- Textures referenced inside FBX (may need Unity Level2/Textures rebinding)
- Animation: AnimStack present; hit/death often need GSAP overlay
- Type: Medium / Level 2

### monster-03-hard-executioner
- 51 MB source — **must** Draco/simplify before shipping GLB (target ≤3 MB)
- Animation: sparse in FBX strings; Unity drives via `Monster_*` controllers → web: GSAP poses + optional clip
- Type: Hard / Level 3 (boss → xray + slow-mo hit)

## Weapons (optional props)

| File | Size | Role |
|------|------|------|
| `weapons/sword.fbx` | 521 KB | Player prop |
| `weapons/animated-sword.fbx` | 473 KB | Animated sword |
| `weapons/axe.fbx` | 200 KB | Monster prop |

## Animation strategy summary

| Asset | Clips usable in web? | Fallback |
|-------|----------------------|----------|
| HMD / controllers | Static / transform takes | GSAP float, explode, trigger press |
| Character | No body mesh | Procedural mesh + `poses.js` (idle breathe, jab, cross, hook) |
| Easy HipHop | Idle dance clip | GSAP hit-react / death on bones |
| Vampire | Partial | GSAP attack / hit / dissolve |
| Executioner | Prefer Unity-driven in game | GSAP lean/lunge/bob + dissolve shader |

## Pipeline notes

- `npm run models` → `scripts/build-models.sh` (fbx2gltf → gltf-transform). If fbx2gltf missing: **skip convert**, keep FBX under `models-src`, load with `FBXLoader` at runtime, log once.
- Normalize: auto-center, largest dim → 1, floor y=0 (`FitCamera` + `normalizeModel`).
- Manifest: `public/models/manifest.json`.
