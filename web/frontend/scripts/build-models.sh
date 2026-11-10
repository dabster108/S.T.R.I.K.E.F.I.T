#!/usr/bin/env bash
# npm run models — convert models-src FBX → optimized GLB in public/models
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/models-src"
OUT="$ROOT/public/models"
DRACO="$ROOT/public/draco"
mkdir -p "$OUT" "$DRACO"

have_fbx2gltf=0
have_gltf=0
command -v fbx2gltf >/dev/null 2>&1 && have_fbx2gltf=1
command -v gltf-transform >/dev/null 2>&1 && have_gltf=1

echo "[models] fbx2gltf=$have_fbx2gltf gltf-transform=$have_gltf"

copy_draco() {
  # Prefer drei/three examples decoders if present in node_modules
  local cand
  for cand in \
    "$ROOT/node_modules/three/examples/jsm/libs/draco" \
    "$ROOT/node_modules/@dimforge/draco3d/draco"
  do
    if [[ -d "$cand" ]]; then
      cp -R "$cand"/* "$DRACO/" 2>/dev/null || true
      echo "[models] draco → public/draco"
      return
    fi
  done
  echo "[models] WARN: no Draco decoder folder found; GLB Draco decode may fail in browser"
}

normalize_note() {
  echo "[models] Runtime normalizeModel() centers + scales largest dim to 1, floor y=0"
}

convert_one() {
  local in="$1" name="$2"
  local tmp="$OUT/${name}.raw.glb"
  local final="$OUT/${name}.glb"
  if [[ $have_fbx2gltf -eq 0 ]]; then
    echo "[models] SKIP convert $name (no fbx2gltf) — runtime FBXLoader from models-src"
    return 0
  fi
  fbx2gltf --binary --input "$in" --output "$tmp" || {
    echo "[models] fbx2gltf FAILED for $name — runtime FBXLoader fallback"
    return 0
  }
  if [[ $have_gltf -eq 1 ]]; then
    gltf-transform optimize "$tmp" "$final" --compress draco --texture-compress webp --texture-size 1024 || cp "$tmp" "$final"
  else
    cp "$tmp" "$final"
  fi
  local bytes
  bytes=$(wc -c < "$final" | tr -d ' ')
  if [[ "$bytes" -gt 3145728 && $have_gltf -eq 1 ]]; then
    echo "[models] $name >3MB ($bytes) — simplify .5"
    gltf-transform simplify "$final" "$final" --ratio 0.5 || true
  fi
  rm -f "$tmp"
  echo "[models] wrote $final"
}

copy_draco
normalize_note

# Role map
[[ -f "$SRC/oculus-quest-2/Oculus quest 2_uv.fbx" ]] && convert_one "$SRC/oculus-quest-2/Oculus quest 2_uv.fbx" "hmd"
[[ -f "$SRC/monsters/monster-01-easy-hiphop.fbx" ]] && convert_one "$SRC/monsters/monster-01-easy-hiphop.fbx" "monster-01"
[[ -f "$SRC/monsters/monster-02-medium-vampire.fbx" ]] && convert_one "$SRC/monsters/monster-02-medium-vampire.fbx" "monster-02"
[[ -f "$SRC/monsters/monster-03-hard-executioner.fbx" ]] && convert_one "$SRC/monsters/monster-03-hard-executioner.fbx" "monster-03"
[[ -f "$SRC/monsters/monster-dragon.fbx" ]] && convert_one "$SRC/monsters/monster-dragon.fbx" "monster-dragon"
[[ -f "$SRC/weapons/sword.fbx" ]] && convert_one "$SRC/weapons/sword.fbx" "sword"

# Controllers are inside hmd FBX — split at runtime by mesh name
node "$ROOT/scripts/write-manifest.mjs"
echo "[models] done"
