import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";
import { HMD_GLB, MONSTER_EXPERT_GLB } from "./modelUrls.js";
import { withMonsterDraco } from "./monsterAssets.js";
import { withQuestDraco } from "./questAssets.js";
import { buildQuest } from "./questModel.js";
import { damp, smoothstep } from "./sceneScroll.js";
import { HEAT_GLSL, NOISE_GLSL } from "./heat.js";
import { Flail, Hammer, Katana, Mace, Sword, makeSteel, steelTexture } from "./weapons.jsx";
import ErrorBoundary from "./ErrorBoundary.jsx";
import { getDeviceTier } from "../lib/deviceTier.js";
import { actsAt, speedAt, stationAt, world } from "../motion/worldState.js";

// The landing page's one 3D scene. It is a single long hall: the Harbor Tyrant in front of a molten cut (hero), a hammer that
// heats as you scroll (force), then a rack the camera trucks along (armory). One WebGL context, one camera, scroll is the clock.
// Everything reads window.scrollY and motion/worldState.js once per frame; nothing here re-renders React while scrolling.

const Glow = lazy(() => import("./Glow.jsx"));

const VOID = "#07090c";
const HERO_X = 2.2;
const RACK = [15, 22.5, 30, 37.5]; // hammers, swords, dock weapons, headset
const lerp = THREE.MathUtils.lerp;
const frame = { t: 0, heat: 0, station: 0, narrow: 0 };

/* ─────────────────────────────────────── the molten cut ─────────────────────────────────────── */

const cutFrag = /* glsl */ `
  uniform float uTime;
  uniform float uOpen;
  uniform float uFlash;
  varying vec2 vUv;
  ${NOISE_GLSL}
  ${HEAT_GLSL}
  void main() {
    vec2 p = vUv * 2.0 - 1.0;                       // -1..1, y along the cut
    float edge = (fbm(vec2(p.y * 5.0, 1.0)) - 0.5) * 0.09 + (fbm(vec2(p.y * 17.0, 4.0 + uTime * 0.05)) - 0.5) * 0.03;
    float taper = pow(max(0.0, 1.0 - p.y * p.y), 0.7);
    float w = (0.018 + 0.05 * fbm(vec2(p.y * 2.2 - uTime * 0.12, 9.0))) * taper * uOpen * (1.0 + uFlash * 1.4);
    float d = abs(p.x + edge) - w;
    float core = smoothstep(0.012, -0.012, d);
    float flow = fbm(vec2(p.x * 9.0, p.y * 6.0 - uTime * 0.35));
    float halo = exp(-max(d, 0.0) * 7.5) * taper * uOpen;
    vec3 col = heatRamp(0.68 + flow * 0.36) * core * 2.6;
    col += heatRamp(0.44) * halo * (0.5 + 0.35 * flow) * (1.0 + uFlash);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const plainVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const hazeFrag = /* glsl */ `
  uniform float uTime;
  uniform vec3 uTint;
  uniform float uAmount;
  varying vec2 vUv;
  ${NOISE_GLSL}
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float n = fbm(vec2(vUv.x * 5.0 - uTime * 0.03, vUv.y * 2.6 + uTime * 0.012));
    float body = smoothstep(1.0, 0.15, length(p * vec2(0.95, 1.0)));
    float low = smoothstep(0.75, -0.7, p.y);
    gl_FragColor = vec4(uTint, body * low * smoothstep(0.28, 0.85, n) * uAmount);
    #include <colorspace_fragment>
  }
`;

function Cut() {
  const cut = useRef();
  const haze = useRef();
  const a = useRef();
  const b = useRef();
  const u = useMemo(() => ({ uTime: { value: 0 }, uOpen: { value: 0 }, uFlash: { value: 0 } }), []);
  const h = useMemo(() => ({ uTime: { value: 0 }, uTint: { value: new THREE.Color("#7a1c18") }, uAmount: { value: 0.5 } }), []);
  const seen = useRef(world.hits);
  useFrame((s, dt) => {
    const d = Math.min(dt, 0.05);
    u.uTime.value += d;
    h.uTime.value += d;
    u.uOpen.value = damp(u.uOpen.value, 1, 2.6, d);
    if (seen.current !== world.hits) {
      seen.current = world.hits;
      u.uFlash.value = 0.25 + world.hitHeat;
    }
    u.uFlash.value = damp(u.uFlash.value, 0, 5, d);
    const flick = 0.93 + Math.sin(u.uTime.value * 7.3) * 0.03 + Math.sin(u.uTime.value * 3.1) * 0.04;
    const k = u.uOpen.value * flick * (1 + u.uFlash.value * 1.6);
    a.current.intensity = 190 * k;
    b.current.intensity = 16 * k;
  });
  return (
    <group position={[HERO_X + 0.2, 1.9, -2.6]}>
      <mesh ref={cut} rotation={[0, 0, -0.245]}>
        <planeGeometry args={[9, 13]} />
        <shaderMaterial uniforms={u} vertexShader={plainVert} fragmentShader={cutFrag} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </mesh>
      <mesh ref={haze} position={[0, -0.6, 1.2]}>
        <planeGeometry args={[15, 6]} />
        <shaderMaterial uniforms={h} vertexShader={plainVert} fragmentShader={hazeFrag} transparent depthWrite={false} fog={false} />
      </mesh>
      <pointLight ref={a} position={[0.7, 1.5, 0.5]} color="#ff4a2a" distance={14} decay={2} />
      <pointLight ref={b} position={[-0.6, -0.9, 0.7]} color="#ffae45" distance={9} decay={2} />
    </group>
  );
}

/* ─────────────────────────────────────── the guardian ─────────────────────────────────────── */

/** The site's Harbor Tyrant sculpt (it ships as a bare silhouette mesh), given normals and a wet, dark hide. */
function Tyrant() {
  const gltf = useLoader(GLTFLoader, MONSTER_EXPERT_GLB, withMonsterDraco);
  const g = useRef();
  const recoil = useRef({ v: 0, x: 0, side: 1, seen: world.hits });
  const root = useMemo(() => {
    const scene = gltf.scene.clone(true);
    const mat = new THREE.MeshStandardMaterial({ color: "#1c2026", roughness: 0.5, metalness: 0.35, envMapIntensity: 0.55 });
    scene.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.getAttribute("normal")) o.geometry.computeVertexNormals();
      o.material = mat;
    });
    return scene;
  }, [gltf]);
  useFrame((s, dt) => {
    if (!g.current) return;
    const d = Math.min(dt, 0.05);
    const r = recoil.current;
    if (r.seen !== world.hits) {
      r.seen = world.hits;
      r.v += 2.2 + world.hitHeat * 5;
      r.side = world.hitX > (frame.narrow ? 0 : 0.35) ? -1 : 1;
    }
    // a stiff spring: knocked back, then braced again
    r.v += (-r.x * 90 - r.v * 11) * d;
    r.x += r.v * d;
    const t = s.clock.elapsedTime;
    g.current.rotation.y = -Math.PI / 2 - 0.12 + world.px * 0.09 + r.x * 0.5 * r.side;
    g.current.rotation.x = r.x * -0.3;
    g.current.position.z = -r.x * 0.9;
    g.current.scale.y = 1 + Math.sin(t * 1.15) * 0.0045; // breath
  });
  return (
    <group position={[HERO_X, 0, 0]} scale={1.82}>
      <group ref={g}>
        <primitive object={root} />
      </group>
    </group>
  );
}

/* ─────────────────────────────────────── sparks ─────────────────────────────────────── */

const sparkVert = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uPx;
  uniform float uRate;
  uniform vec3 uAxis;       // spread of the emitter
  uniform vec3 uDrift;
  varying float vHeat;
  varying float vA;
  void main() {
    float life = fract(aSeed.x + uTime * (0.16 + aSeed.y * 0.2));
    vec3 p = position + uAxis * (aSeed.z - 0.5) * 2.0;
    p += uDrift * life * (0.4 + aSeed.y);
    p.x += sin(aSeed.w * 40.0 + life * 5.0) * 0.12;
    p.y -= life * life * (0.5 + aSeed.w);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vHeat = 0.95 - life * 0.6;
    vA = step(aSeed.w, uRate) * smoothstep(0.0, 0.06, life) * (1.0 - life);
    gl_PointSize = clamp((0.012 + aSeed.y * 0.022) * uPx / -mv.z, 1.0, 9.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const sparkFrag = /* glsl */ `
  varying float vHeat;
  varying float vA;
  ${HEAT_GLSL}
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5 || vA < 0.01) discard;
    gl_FragColor = vec4(heatRamp(vHeat) * 2.0, vA * smoothstep(0.5, 0.1, r));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
function useSeeds(n) {
  return useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, () => Math.random()), 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3);
    return g;
  }, [n]);
}
function Sparks({ n, position, axis, drift, rate }) {
  const geo = useSeeds(n);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const u = useMemo(() => ({ uTime: { value: Math.random() * 40 }, uPx: { value: 900 }, uRate: { value: 0 }, uAxis: { value: new THREE.Vector3(...axis) }, uDrift: { value: new THREE.Vector3(...drift) } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  u.uPx.value = size.height * dpr * 1.7;
  useFrame((_, dt) => {
    u.uTime.value += Math.min(dt, 0.05);
    u.uRate.value = rate();
  });
  return (
    <points geometry={geo} position={position}>
      <shaderMaterial uniforms={u} vertexShader={sparkVert} fragmentShader={sparkFrag} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

const burstVert = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uAge;
  uniform float uPx;
  uniform float uForce;
  varying float vHeat;
  varying float vA;
  void main() {
    float th = aSeed.x * 6.2831;
    float ph = acos(2.0 * aSeed.y - 1.0);
    vec3 dir = vec3(sin(ph) * cos(th), sin(ph) * sin(th) * 0.9 + 0.25, cos(ph) * 0.7 + 0.4);
    float go = 1.0 - exp(-5.0 * uAge);
    vec3 p = dir * go * (0.35 + aSeed.z * 1.5) * uForce;
    p.y -= 2.4 * uAge * uAge;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vHeat = 1.0 - uAge * 0.7;
    vA = clamp(1.0 - uAge / (0.4 + aSeed.w * 0.6), 0.0, 1.0);
    gl_PointSize = clamp((0.016 + aSeed.w * 0.04) * uPx / -mv.z, 1.0, 14.0);
    gl_Position = projectionMatrix * mv;
  }
`;
/** One shower of sparks where a pointer swing lands. */
function Burst({ n }) {
  const geo = useSeeds(n);
  const ref = useRef();
  const light = useRef();
  const seen = useRef(world.hits);
  const { camera, size } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);
  const u = useMemo(() => ({ uAge: { value: 9 }, uPx: { value: 900 }, uForce: { value: 1 } }), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  u.uPx.value = size.height * dpr * 1.7;
  useFrame((_, dt) => {
    u.uAge.value += Math.min(dt, 0.05);
    if (seen.current !== world.hits) {
      seen.current = world.hits;
      v.set(world.hitX, world.hitY, 0.5).unproject(camera).sub(camera.position).normalize();
      const z = 1.1;
      v.multiplyScalar((z - camera.position.z) / v.z).add(camera.position);
      ref.current.position.copy(v);
      light.current.position.copy(v);
      u.uAge.value = 0;
      u.uForce.value = 0.5 + world.hitHeat * 1.3;
    }
    ref.current.visible = u.uAge.value < 1.1;
    light.current.intensity = Math.max(0, 1 - u.uAge.value * 4) * 60 * u.uForce.value;
  });
  return (
    <>
      <points ref={ref} geometry={geo} visible={false}>
        <shaderMaterial uniforms={u} vertexShader={burstVert} fragmentShader={sparkFrag} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      <pointLight ref={light} color="#ffb066" distance={6} decay={2} intensity={0} />
    </>
  );
}

/* ─────────────────────────────────────── floor ─────────────────────────────────────── */

function Floor() {
  const mat = useMemo(() => {
    const t = steelTexture().clone();
    t.repeat.set(26, 9);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ color: "#11161c", metalness: 0.75, roughness: 0.62, roughnessMap: t, bumpMap: t, bumpScale: 0.8, envMapIntensity: 0.35 });
  }, []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[19, 0, 0]} material={mat}>
      <planeGeometry args={[80, 26]} />
    </mesh>
  );
}

/* ─────────────────────────────────────── force, then the rack ─────────────────────────────────────── */

function Hammers() {
  const lead = useRef();
  const twin = useRef();
  const key = useRef();
  const steel = useMemo(() => makeSteel({ color: "#87929e", axis: "x", from: 0.75, to: -1.1 }), []);
  const steel2 = useMemo(() => makeSteel({ color: "#87929e", axis: "x", from: 0.75, to: -1.1 }), []);
  useFrame((s) => {
    const a = actsAt(frame.t);
    const v = speedAt(a.force) / 8;
    const rest = smoothstep(0.1, 0.9, a.travel);
    const heat = v * (1 - rest * 0.96);
    frame.heat = heat;
    steel.userData.heat.value = heat;
    const t = s.clock.elapsedTime;
    // cocked back, then through; full power shudders in the hand
    const swing = smoothstep(0, 1, a.force);
    const shake = Math.max(0, v - 0.6) * 0.012 * (1 - rest);
    const l = lead.current;
    l.rotation.z = lerp(lerp(0.95, -0.28, swing), 0.34, rest) + Math.sin(t * 61) * shake;
    l.rotation.y = lerp(lerp(-0.75, 0.28, swing), -0.5 + Math.sin(t * 0.35) * 0.12, rest);
    l.rotation.x = lerp(0.1, 0.02, rest);
    l.position.set(lerp(0.1, -0.72, rest), lerp(1.95 + Math.sin(t * 47) * shake, 2.15, rest), lerp(0, 0.2, rest));
    const k = twin.current;
    k.position.set(lerp(6, 0.85, rest), lerp(3.4, 2.05, rest), lerp(-2, -0.35, rest));
    k.rotation.set(0, Math.PI + 0.55 + Math.sin(t * 0.35) * 0.12, lerp(-1.6, -0.34, rest));
    k.visible = rest > 0.01;
    key.current.intensity = heat * 22;
  });
  return (
    <group position={[RACK[0], 0, 0]}>
      <group ref={lead}>
        <Hammer steel={steel} />
      </group>
      <group ref={twin}>
        <Hammer steel={steel2} />
      </group>
      <pointLight ref={key} color="#ff5a2e" position={[1.1, 2, 1.1]} distance={7} decay={2} intensity={0} />
    </group>
  );
}

const beamFrag = /* glsl */ `
  uniform vec3 uTint;
  uniform float uOn;
  uniform float uTime;
  varying vec2 vUv;
  ${NOISE_GLSL}
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float edge = smoothstep(1.0, 0.94, abs(p.x));              // a hard-edged shaft
    float fall = mix(0.16, 1.0, pow(1.0 - vUv.y, 1.3)) * smoothstep(0.0, 0.08, vUv.y);
    float dust = 0.72 + 0.5 * fbm(vec2(vUv.x * 4.0, vUv.y * 3.0 - uTime * 0.05));
    gl_FragColor = vec4(uTint * edge * fall * dust * uOn, 1.0);
    #include <colorspace_fragment>
  }
`;
const HUES = ["#b9dc45", "#a985ff", "#ff8347", "#8ecbf2"]; // the guardians' colours, then ice for the player's own kit

/** The shaft of light each rack item stands in, in the colour of the guardian it is for. */
function Beam({ i }) {
  const m = useRef();
  const u = useMemo(() => ({ uTint: { value: new THREE.Color(HUES[i]) }, uOn: { value: 0 }, uTime: { value: 0 } }), [i]);
  useFrame((_, dt) => {
    const a = actsAt(frame.t);
    const near = Math.max(0, 1 - Math.abs(frame.station - i) * 1.25);
    u.uOn.value = near * near * smoothstep(0.35, 1, a.travel) * 0.34;
    u.uTime.value += Math.min(dt, 0.05);
    m.current.visible = u.uOn.value > 0.002;
  });
  return (
    <mesh ref={m} position={[RACK[i] + 0.1, 2.3, -2.6]} rotation={[0, 0, -0.245]}>
      <planeGeometry args={[3.7, 8.5]} />
      <shaderMaterial uniforms={u} vertexShader={plainVert} fragmentShader={beamFrag} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
    </mesh>
  );
}

/** A key and a rim light that travel with the camera along the rack. */
function RackLight() {
  const g = useRef();
  const a = useRef();
  const b = useRef();
  useFrame(() => {
    const on = smoothstep(0.1, 0.9, actsAt(frame.t).travel);
    g.current.position.x = RACK[0] + (RACK[1] - RACK[0]) * frame.station;
    a.current.intensity = on * 70;
    b.current.intensity = on * 46;
  });
  return (
    <group ref={g}>
      <pointLight ref={a} position={[-2.6, 3.6, 4]} color="#e6f0fa" distance={11} decay={2} intensity={0} />
      <pointLight ref={b} position={[2.4, 1.2, 2]} color="#ffd9c4" distance={9} decay={2} intensity={0} />
    </group>
  );
}

/** Turns a rack item toward the camera as it arrives and away as it leaves. */
function Station({ i, children }) {
  const g = useRef();
  useFrame(() => {
    const o = frame.station - i;
    g.current.visible = Math.abs(o) < 1.3 && frame.t > 3;
    g.current.rotation.y = o * 0.75;
    g.current.position.y = Math.abs(o) * -0.25;
  });
  return (
    <group position={[RACK[i], 0, 0]}>
      <group ref={g}>{children}</group>
    </group>
  );
}

function Rack({ lite }) {
  const steel = useMemo(() => makeSteel({ color: "#a7b2be", roughness: 0.3, axis: "y", from: 2.6, to: 0 }), []);
  const a = useRef();
  const b = useRef();
  useFrame((s) => {
    const sway = Math.sin(s.clock.elapsedTime * 0.4) * 0.1;
    if (a.current) a.current.rotation.y = sway + 0.35;
    if (b.current) b.current.rotation.y = -sway - 0.35;
  });
  return (
    <>
      {HUES.map((_, i) => (
        <Beam key={i} i={i} />
      ))}
      <RackLight />
      <Station i={1}>
        <group position={[-0.62, 0.95, 0.1]} rotation={[0, 0, -0.3]} scale={0.88}>
          <group ref={a}>
            <Sword steel={steel} />
          </group>
        </group>
        <group position={[0.62, 0.95, -0.2]} rotation={[0, 0, 0.3]} scale={0.88}>
          <group ref={b}>
            <Sword steel={steel} />
          </group>
        </group>
      </Station>
      <Station i={2}>
        <group position={[-1.35, 2.75, 0]} rotation={[0, 0.3, 0.12]} scale={0.88}>
          <Mace steel={steel} />
        </group>
        <group position={[-0.35, 2.95, -0.1]} rotation={[0, 0.2, 0]} scale={0.88}>
          <Flail steel={steel} />
        </group>
        <group position={[1.15, 1.35, 0.1]} rotation={[0, -0.45, -0.06]} scale={0.8}>
          <Katana steel={steel} />
        </group>
      </Station>
      <Station i={3}>
        <Suspense fallback={null}>
          <ErrorBoundary>
            <Quest lite={lite} />
          </ErrorBoundary>
        </Suspense>
      </Station>
    </>
  );
}

function Quest({ lite }) {
  const gltf = useLoader(GLTFLoader, HMD_GLB, withQuestDraco);
  const { root, controllers, unit } = useMemo(() => buildQuest(gltf.scene, { lite }), [gltf, lite]);
  const g = useRef();
  useFrame((s) => {
    const o = Math.min(1, Math.abs(frame.station - 3));
    g.current.rotation.y = 0.5 + Math.sin(s.clock.elapsedTime * 0.35) * 0.22 + o * 1.2;
    const out = (0.05 + o * 0.35) / unit;
    for (const c of controllers) c.mesh.position.set(c.base.x + c.side * out, c.base.y + out * 0.3, c.base.z + out * 0.4);
  });
  return (
    <group position={[0, 0.95, 0]} scale={2.5}>
      <group ref={g}>
        <primitive object={root} />
      </group>
    </group>
  );
}

/* ─────────────────────────────────────── camera ─────────────────────────────────────── */

const P = new THREE.Vector3();
const L = new THREE.Vector3();
const mix3 = (out, a, b, k) => out.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));

function Rig() {
  const { camera, size } = useThree();
  const s = useRef({ t: null, px: 0, py: 0, kick: 0, seen: world.hits });
  const narrow = size.width / size.height < 0.95;
  frame.narrow = narrow ? 1 : 0;
  useEffect(() => {
    camera.fov = narrow ? 44 : 32;
    camera.updateProjectionMatrix();
  }, [camera, narrow]);
  useFrame((state, dt) => {
    const d = Math.min(dt, 0.05);
    const r = s.current;
    const target = window.scrollY / Math.max(1, window.innerHeight);
    r.t = r.t === null ? target : damp(r.t, target, 9, d);
    frame.t = r.t;
    const a = actsAt(r.t);
    frame.station = stationAt(a.armory);
    r.px = damp(r.px, world.px, 3, d);
    r.py = damp(r.py, world.py, 3, d);
    if (r.seen !== world.hits) {
      r.seen = world.hits;
      r.kick = 0.05 + world.hitHeat * 0.13;
    }
    r.kick = damp(r.kick, 0, 7, d);

    // Wide screens keep the subject right of the words; tall ones keep it above them.
    const hero = narrow ? [HERO_X, 1.2, 10.4] : [0, 1.62, 8.6];
    const heroL = narrow ? [HERO_X, 0.95, 0] : [0, 1.72, 0];
    const past = narrow ? [HERO_X + 1, 1.4, 5.2] : [HERO_X + 1.6, 1.5, 4.2];
    const pastL = [HERO_X + 5, 1.6, -1];
    const f0 = narrow ? [RACK[0], 1.5, 8.2] : [RACK[0] - 1.35, 1.7, 5.4];
    const f0L = narrow ? [RACK[0], 0.9, 0] : [RACK[0] - 1.05, 1.62, 0];
    const f1 = narrow ? [RACK[0] + 0.1, 1.5, 6.9] : [RACK[0] - 1.0, 1.85, 4.5];
    const f1L = narrow ? [RACK[0] + 0.1, 0.95, 0] : [RACK[0] - 0.75, 1.78, 0];
    const leave = smoothstep(0, 1, a.leave);
    if (leave < 0.5) {
      const k = smoothstep(0, 0.5, leave);
      mix3(P, hero, past, k);
      mix3(L, heroL, pastL, k);
    } else {
      const k = smoothstep(0.5, 1, leave);
      mix3(P, past, f0, k);
      mix3(L, pastL, f0L, k);
    }
    if (a.force > 0) {
      const k = smoothstep(0, 1, a.force);
      mix3(P, f0, f1, k);
      mix3(L, f0L, f1L, k);
    }
    if (a.travel > 0) {
      const x = RACK[0] + (RACK[1] - RACK[0]) * frame.station; // the rack is evenly spaced
      const back = narrow ? 9.8 : 8.2;
      const pull = Math.sin(frame.station * Math.PI) ** 2 * 0.9; // steps back between stations
      const st = narrow ? [x, 1.5, back + pull] : [x - 1.5, 1.75, back + pull];
      const stL = narrow ? [x, 0.75, 0] : [x - 1.5, 1.72, 0];
      const k = smoothstep(0, 1, a.travel);
      mix3(P, f1, st, k);
      mix3(L, f1L, stL, k);
    }
    const sway = narrow ? 0.15 : 1;
    camera.position.set(P.x + r.px * 0.3 * sway, P.y + r.py * 0.14 * sway, P.z - r.kick * 2);
    camera.lookAt(L.x, L.y, L.z);
    camera.rotateZ(Math.sin(state.clock.elapsedTime * 70) * r.kick * 0.07);
  });
  return null;
}

/** Calls back once the first real frame has been drawn (the page fades the stage in then). */
function Ready({ onReady }) {
  const n = useRef(0);
  useFrame(() => {
    if (++n.current === 3) onReady?.();
  });
  return null;
}

export default function World({ onReady, active = true }) {
  const tier = getDeviceTier();
  const high = tier === "high";
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio || 1, high ? 1.6 : 1.15));
  const [glow, setGlow] = useState(high);
  return (
    <Canvas
      dpr={dpr}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 1.62, 8.6], fov: 32, near: 0.1, far: 60 }}
      gl={{ antialias: !high, powerPreference: "high-performance", stencil: false, alpha: false }}
      onCreated={({ gl }) => gl.setClearColor(VOID)}
    >
      <fog attach="fog" args={[VOID, 8, 19]} />
      <PerformanceMonitor
        flipflops={2}
        onDecline={() => {
          setGlow(false);
          setDpr((d) => Math.max(0.8, d * 0.8));
        }}
      />
      <Rig />
      <ambientLight intensity={0.12} />
      <directionalLight position={[-6, 5, 6]} intensity={0.7} color="#a9c6e6" />
      <Environment resolution={high ? 256 : 128} frames={1}>
        <color attach="background" args={["#05070a"]} />
        <Lightformer form="rect" intensity={2.2} color="#dfeaf6" position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[9, 2.4, 1]} />
        <Lightformer form="rect" intensity={3.4} color="#f2f7fc" position={[-6, 2, 3]} rotation-y={Math.PI / 2.4} scale={[1.1, 7, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#9fc0e2" position={[4, 1, 6]} rotation-y={Math.PI} scale={[3, 4, 1]} />
        <Lightformer form="rect" intensity={4.2} color="#ff3a28" position={[6, 1.5, -2]} rotation-y={-Math.PI / 2} scale={[1.4, 7, 1]} />
      </Environment>
      <Floor />
      <Suspense fallback={null}>
        <ErrorBoundary>
          <Tyrant />
        </ErrorBoundary>
        <Ready onReady={onReady} />
      </Suspense>
      <Cut />
      <Sparks n={high ? 240 : 110} position={[HERO_X + 0.2, 1.6, -2.2]} axis={[0.75, 3, 0.2]} drift={[-1.5, 0.9, 2.6]} rate={() => (frame.t < 1.2 ? 1 : 0)} />
      <Burst n={high ? 220 : 110} />
      <Hammers />
      <Sparks n={high ? 260 : 120} position={[RACK[0] + 0.6, 2, 0.2]} axis={[0.4, 0.4, 0.3]} drift={[-3.4, 1.3, 1.2]} rate={() => Math.max(0, frame.heat - 0.45) * 1.9} />
      <Rack lite={!high} />
      {glow && (
        <Suspense fallback={null}>
          <Glow />
        </Suspense>
      )}
    </Canvas>
  );
}
