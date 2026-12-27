import { useMemo } from "react";
import * as THREE from "three";
import { HEAT_GLSL, NOISE_GLSL } from "./heat.js";

// The armory, built from code: forged steel, leather and brass. These are illustrations of what each level hands you
// (lib/game.js LEVELS.weapons), not the game's own meshes: those come from asset packs (docs/CREDITS.md) and stay in Unity.

/** Brushed, slightly pitted steel: one small canvas used as roughness and bump. */
let steelTex;
export function steelTexture() {
  if (steelTex) return steelTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d");
  x.fillStyle = "#8a8a8a";
  x.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 1500; i++) {
    const g = 90 + rnd() * 120;
    x.strokeStyle = `rgba(${g},${g},${g},${0.1 + rnd() * 0.25})`;
    x.beginPath();
    const y = rnd() * 256;
    const s = rnd() * 256;
    x.moveTo(s, y);
    x.lineTo(s + 20 + rnd() * 120, y + (rnd() - 0.5) * 5);
    x.stroke();
  }
  for (let i = 0; i < 240; i++) {
    x.fillStyle = `rgba(40,40,40,${rnd() * 0.3})`;
    x.beginPath();
    x.arc(rnd() * 256, rnd() * 256, rnd() * 2.6, 0, 7);
    x.fill();
  }
  steelTex = new THREE.CanvasTexture(c);
  steelTex.wrapS = steelTex.wrapT = THREE.RepeatWrapping;
  return steelTex;
}

/**
 * Steel that can be heated. `uHeat` (0..1) spreads from `from` toward `to` along `axis` (object space), with an uneven front.
 * One uniform object per material, so the scene sets `mat.userData.heat.value`.
 */
export function makeSteel({ color = "#8f9aa6", roughness = 0.38, axis = "y", from = 0, to = 1 } = {}) {
  const tex = steelTexture();
  const m = new THREE.MeshStandardMaterial({ color, metalness: 0.96, roughness, roughnessMap: tex, bumpMap: tex, bumpScale: 0.35 });
  const uHeat = { value: 0 };
  m.userData.heat = uHeat;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHeat = uHeat;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vObj;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uHeat;\nvarying vec3 vObj;\n${NOISE_GLSL}\n${HEAT_GLSL}`)
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float along = clamp((vObj.${axis} - (${from.toFixed(3)})) / (${(to - from).toFixed(3)}), 0.0, 1.0);
        float n = fbm(vObj.xy * 3.1 + vObj.z * 2.3);
        float h = uHeat * 1.32 - along * (1.05 - uHeat * 0.75) - (n - 0.5) * 0.34;
        h = clamp(h, 0.0, 1.0);
        totalEmissiveRadiance += heatRamp(h) * (0.55 + 0.35 * n) * (0.8 + h * 0.75);`
      );
  };
  m.customProgramCacheKey = () => `steel-${axis}-${from}-${to}`;
  return m;
}

const leather = new THREE.MeshStandardMaterial({ color: "#4a3428", roughness: 0.78, metalness: 0 });
const wood = new THREE.MeshStandardMaterial({ color: "#5a4334", roughness: 0.62, metalness: 0 });
const cord = new THREE.MeshStandardMaterial({ color: "#7b1620", roughness: 0.8, metalness: 0 });
const brass = new THREE.MeshStandardMaterial({ color: "#a88a55", roughness: 0.34, metalness: 1 });
const darkSteel = new THREE.MeshStandardMaterial({ color: "#5b6671", roughness: 0.4, metalness: 1 });

/** An n-sided box with its long edges cut: the hammer's head. */
function chamferedBar(w, h, len, cut) {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = h / 2;
  s.moveTo(-x + cut, -y);
  s.lineTo(x - cut, -y);
  s.lineTo(x, -y + cut);
  s.lineTo(x, y - cut);
  s.lineTo(x - cut, y);
  s.lineTo(-x + cut, y);
  s.lineTo(-x, y - cut);
  s.lineTo(-x, -y + cut);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, steps: 1 });
  g.translate(0, 0, -len / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

/** A row of wraps on a grip. */
function Wraps({ y0, y1, r, n, material = leather }) {
  const geo = useMemo(() => new THREE.TorusGeometry(r, r * 0.2, 6, 20), [r]);
  return Array.from({ length: n }, (_, i) => (
    <mesh key={i} geometry={geo} material={material} position={[0, y0 + ((y1 - y0) * i) / (n - 1), 0]} rotation={[Math.PI / 2 + 0.16, 0, 0]} />
  ));
}

/** Level 1: a forging hammer. Head along x (face at +x), handle down -y, the head centred on the origin. */
export function Hammer({ steel }) {
  const g = useMemo(
    () => ({
      head: chamferedBar(0.56, 0.6, 1.0, 0.13),
      face: chamferedBar(0.7, 0.74, 0.2, 0.17),
      collar: chamferedBar(0.64, 0.68, 0.09, 0.15),
      peen: new THREE.ConeGeometry(0.34, 0.62, 4, 1),
      handle: new THREE.CylinderGeometry(0.085, 0.105, 2.5, 18),
      ring: new THREE.CylinderGeometry(0.135, 0.135, 0.12, 20),
      cap: new THREE.SphereGeometry(0.14, 20, 14),
    }),
    []
  );
  return (
    <group>
      <mesh geometry={g.head} material={steel} />
      <mesh geometry={g.face} material={steel} position={[0.62, 0, 0]} />
      <mesh geometry={g.collar} material={steel} position={[0.36, 0, 0]} />
      <mesh geometry={g.collar} material={steel} position={[-0.38, 0, 0]} />
      <mesh geometry={g.peen} material={steel} position={[-0.8, 0, 0]} rotation={[Math.PI / 4, 0, Math.PI / 2]} />
      <mesh geometry={g.handle} material={wood} position={[0, -1.25, 0]} />
      <mesh geometry={g.ring} material={darkSteel} position={[0, -0.4, 0]} />
      <mesh geometry={g.ring} material={darkSteel} position={[0, -1.35, 0]} />
      <Wraps y0={-1.5} y1={-2.34} r={0.105} n={11} />
      <mesh geometry={g.cap} material={darkSteel} position={[0, -2.52, 0]} />
    </group>
  );
}

/** A tapering diamond-section blade: `spine(t)` gives [x offset, half width, half thickness] at t = 0 (guard) .. 1 (tip). */
function bladeGeometry(len, spine, seg = 28) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const [ox, hw, ht] = spine(t);
    const y = t * len;
    const ring = [
      [ox - hw, y, 0],
      [ox, y, ht],
      [ox + hw, y, 0],
      [ox, y, -ht],
    ];
    // each face gets its own vertices, so the ridge stays a hard edge
    for (let k = 0; k < 4; k++) {
      const a = ring[k];
      const b = ring[(k + 1) % 4];
      pos.push(...a, ...b);
      uv.push(0, t * 3, 0.4, t * 3);
      if (i < seg) {
        const o = i * 8 + k * 2;
        const n = (i + 1) * 8 + k * 2;
        idx.push(o, o + 1, n + 1, o, n + 1, n);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Level 2: an arming sword, hilt at the origin, point up. */
export function Sword({ steel }) {
  const g = useMemo(() => {
    const guard = new THREE.CylinderGeometry(0.05, 0.075, 0.44, 8);
    guard.rotateZ(Math.PI / 2);
    return {
      blade: bladeGeometry(2.75, (t) => [0, t > 0.86 ? 0.105 * ((1 - t) / 0.14) + 0.002 : 0.15 - t * 0.052, 0.036 * (1 - t * 0.6)]),
      fuller: new THREE.BoxGeometry(0.035, 1.75, 0.062),
      guard,
      block: new THREE.BoxGeometry(0.2, 0.15, 0.17),
      grip: new THREE.CylinderGeometry(0.055, 0.062, 0.62, 14),
      pommel: new THREE.DodecahedronGeometry(0.12, 0),
    };
  }, []);
  return (
    <group>
      <mesh geometry={g.blade} material={steel} position={[0, 0.06, 0]} />
      <mesh geometry={g.fuller} material={darkSteel} position={[0, 0.98, 0]} />
      <mesh geometry={g.guard} material={darkSteel} position={[0.26, 0.05, 0]} rotation={[0, 0, 0.2]} />
      <mesh geometry={g.guard} material={darkSteel} position={[-0.26, 0.05, 0]} rotation={[0, 0, Math.PI - 0.2]} />
      <mesh geometry={g.block} material={brass} />
      <mesh geometry={g.grip} material={leather} position={[0, -0.38, 0]} />
      <Wraps y0={-0.14} y1={-0.64} r={0.062} n={9} />
      <mesh geometry={g.pommel} material={brass} position={[0, -0.78, 0]} />
    </group>
  );
}

/** Level 3, on the dock: a flanged mace. */
export function Mace({ steel }) {
  const g = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0.08, -0.42);
    s.lineTo(0.24, -0.28);
    s.lineTo(0.43, 0.02);
    s.lineTo(0.28, 0.3);
    s.lineTo(0.08, 0.44);
    s.closePath();
    const flange = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 });
    flange.translate(0, 0, -0.022);
    return {
      flange,
      core: new THREE.CylinderGeometry(0.12, 0.13, 0.92, 16),
      tip: new THREE.ConeGeometry(0.1, 0.24, 12),
      shaft: new THREE.CylinderGeometry(0.06, 0.07, 2.0, 16),
      ring: new THREE.CylinderGeometry(0.115, 0.115, 0.07, 18),
    };
  }, []);
  return (
    <group>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} geometry={g.flange} material={steel} rotation={[0, (i / 7) * Math.PI * 2, 0]} />
      ))}
      <mesh geometry={g.core} material={steel} />
      <mesh geometry={g.tip} material={steel} position={[0, 0.57, 0]} />
      <mesh geometry={g.shaft} material={darkSteel} position={[0, -1.4, 0]} />
      <mesh geometry={g.ring} material={brass} position={[0, -0.52, 0]} />
      <mesh geometry={g.ring} material={brass} position={[0, -1.62, 0]} />
      <Wraps y0={-1.72} y1={-2.32} r={0.075} n={9} />
      <mesh geometry={g.ring} material={darkSteel} position={[0, -2.42, 0]} />
    </group>
  );
}

/** Level 3, on the dock: a war flail (shaft, chain, spiked head). */
export function Flail({ steel }) {
  const { spikes, ...g } = useMemo(() => {
    const ico = new THREE.IcosahedronGeometry(0.27, 0).getAttribute("position");
    const seen = new Map();
    for (let i = 0; i < ico.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(ico, i);
      seen.set(v.toArray().map((n) => n.toFixed(2)).join(), v);
    }
    const up = new THREE.Vector3(0, 1, 0);
    return {
      spikes: [...seen.values()].map((v) => ({ p: v.clone().multiplyScalar(1.22), q: new THREE.Quaternion().setFromUnitVectors(up, v.clone().normalize()) })),
      ball: new THREE.IcosahedronGeometry(0.29, 2),
      spike: new THREE.ConeGeometry(0.065, 0.26, 8),
      link: new THREE.TorusGeometry(0.072, 0.02, 8, 18),
      shaft: new THREE.CylinderGeometry(0.06, 0.075, 1.9, 16),
      cap: new THREE.CylinderGeometry(0.095, 0.08, 0.2, 16),
    };
  }, []);
  return (
    <group>
      <mesh geometry={g.shaft} material={wood} position={[0, -1.35, 0]} />
      <mesh geometry={g.cap} material={darkSteel} position={[0, -0.36, 0]} />
      <Wraps y0={-1.6} y1={-2.2} r={0.08} n={9} />
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} geometry={g.link} material={darkSteel} position={[0.06 + i * 0.1, -0.2 + Math.sin((i / 6) * Math.PI) * 0.2, 0]} rotation={[i % 2 ? Math.PI / 2 : 0, 0, 0.5 - i * 0.24]} scale={[1.15, 0.85, 1]} />
      ))}
      <group position={[0.86, -0.42, 0]}>
        <mesh geometry={g.ball} material={steel} />
        {spikes.map((s, i) => (
          <mesh key={i} geometry={g.spike} material={steel} position={s.p} quaternion={s.q} />
        ))}
      </group>
    </group>
  );
}

/** Level 3, on the dock: a katana. */
export function Katana({ steel }) {
  const g = useMemo(
    () => ({
      blade: bladeGeometry(2.75, (t) => [t * t * 0.3, t > 0.93 ? 0.072 * ((1 - t) / 0.07) + 0.002 : 0.08, 0.026], 36),
      tsuba: new THREE.CylinderGeometry(0.19, 0.19, 0.035, 28),
      collar: new THREE.BoxGeometry(0.15, 0.13, 0.075),
      grip: new THREE.CylinderGeometry(0.052, 0.058, 0.86, 14),
      cap: new THREE.CylinderGeometry(0.066, 0.066, 0.06, 14),
    }),
    []
  );
  return (
    <group>
      <mesh geometry={g.blade} material={steel} position={[0, 0.04, 0]} />
      <mesh geometry={g.collar} material={brass} position={[0, 0.1, 0]} />
      <mesh geometry={g.tsuba} material={darkSteel} />
      <mesh geometry={g.grip} material={leather} position={[0, -0.46, 0]} />
      <Wraps y0={-0.08} y1={-0.84} r={0.06} n={10} material={cord} />
      <mesh geometry={g.cap} material={darkSteel} position={[0, -0.92, 0]} />
    </group>
  );
}
