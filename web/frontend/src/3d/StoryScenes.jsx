import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useUiStore } from "../store/ui.js";
import { getDeviceTier } from "../lib/deviceTier.js";
import { damp, sectionProgress, smoothstep } from "./sceneScroll.js";

// Illustration scenes for the landing chapters (weapon, impact, telemetry). All geometry is procedural, so the chapters cost no
// extra model download. Every scene: renders only while its canvas is on screen, reads the scroll position of its own <section>,
// and holds one still composition when `reduced` (prefers-reduced-motion or Calm mode) is on.

const INK = "#121210";
const STRIKE = "#ff3b1d";
const BONE = "#f4f1e9";

/** The scroll progress (0..1) of the <section> that holds this canvas, smoothed. Fixed value when `reduced`. */
function useChapterProgress(reduced, still) {
  const gl = useThree((s) => s.gl);
  const section = useRef(null);
  const p = useRef(still);
  useEffect(() => {
    section.current = gl.domElement.closest("section");
  }, [gl]);
  return (dt) => {
    if (reduced) return still;
    const target = sectionProgress(section.current);
    p.current = damp(p.current, target, 7, Math.min(dt, 0.05));
    return p.current;
  };
}

/** Narrow stages (phones) scale the composition down so nothing is cut off. */
function useFit(wide = 1.25) {
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  return Math.min(1, aspect / wide);
}

/* ─────────────────────────────────────────── Chapter 2 — the weapon ─────────────────────────────────────────── */

function Sword() {
  const blade = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.13, 0);
    s.lineTo(-0.115, 2.15);
    s.lineTo(0, 2.78);
    s.lineTo(0.115, 2.15);
    s.lineTo(0.13, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.014, bevelSegments: 1, steps: 1 });
    g.translate(0, 0, -0.025);
    return g;
  }, []);
  const edges = useMemo(() => new THREE.EdgesGeometry(blade, 28), [blade]);
  return (
    <group position={[0, -1.0, 0]}>
      <mesh geometry={blade}>
        <meshStandardMaterial color="#34332f" metalness={0.5} roughness={0.28} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={STRIKE} transparent opacity={0.75} />
      </lineSegments>
      {/* fuller: the one strike-coloured accent down the blade */}
      <mesh position={[0, 1.2, 0.04]}>
        <boxGeometry args={[0.022, 1.9, 0.02]} />
        <meshStandardMaterial color={STRIKE} emissive={STRIKE} emissiveIntensity={0.9} />
      </mesh>
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[0.92, 0.1, 0.15]} />
        <meshStandardMaterial color="#232321" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.42, 0]}>
        <cylinderGeometry args={[0.052, 0.058, 0.68, 16]} />
        <meshStandardMaterial color="#0e0e0d" roughness={0.85} />
      </mesh>
      <mesh position={[0, -0.8, 0]}>
        <sphereGeometry args={[0.09, 20, 14]} />
        <meshStandardMaterial color="#232321" metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

export function WeaponScene({ reduced = false }) {
  const turn = useRef();
  const bob = useRef();
  const fit = useFit(0.95);
  const progress = useChapterProgress(reduced, 0.5);

  useFrame((state, dt) => {
    if (!turn.current) return;
    const p = progress(dt);
    const t = reduced ? 0 : state.clock.elapsedTime;
    const e = smoothstep(0, 1, p);
    // The blade turns a half revolution as the chapter passes, tilting from guard-down to guard-up; idle sway rides on top.
    turn.current.rotation.y = -1.15 + e * 2.3 + Math.sin(t * 0.5) * 0.06;
    turn.current.rotation.z = -0.62 + (e - 0.5) * 0.28;
    turn.current.rotation.x = 0.1 + Math.sin(t * 0.4) * 0.03;
    bob.current.position.y = Math.sin(t * 0.8) * 0.05 + (0.5 - p) * 0.5;
  });

  return (
    <>
      <ambientLight intensity={0.55} />
      <hemisphereLight args={["#ffffff", "#d8d3c4", 0.7]} />
      <directionalLight position={[3, 4, 5]} intensity={2.2} color="#fff4e6" />
      <directionalLight position={[-4, 1.5, -3]} intensity={3.2} color={STRIKE} />
      <directionalLight position={[-3, -2, 3]} intensity={0.6} color="#ffffff" />
      <group ref={bob} scale={1.12 * fit}>
        <group ref={turn}>
          <Sword />
        </group>
      </group>
    </>
  );
}

/* ─────────────────────────────────────────── Chapter 3 — the impact ─────────────────────────────────────────── */

const TRAIL_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-3.0, 1.9, -0.5),
  new THREE.Vector3(-1.9, 2.05, 0.2),
  new THREE.Vector3(-0.45, 1.1, 0.7),
  new THREE.Vector3(0.7, -0.2, 0.45),
  new THREE.Vector3(1.45, -1.15, 0),
]);
const IMPACT = TRAIL_CURVE.getPoint(1);

const trailVert = /* glsl */ `
  attribute float aU;
  attribute float aS;
  attribute vec3 aSide;
  uniform float uHead;
  uniform float uTrail;
  uniform float uWidth;
  varying float vD;
  varying float vEdge;
  void main() {
    float d = uHead - aU;                         // distance behind the swing head, along the arc
    float w = uWidth * (1.0 - smoothstep(0.0, uTrail, d)) * smoothstep(-0.015, 0.04, d);
    vec3 p = position + aSide * aS * w;
    vD = d;
    vEdge = aS;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const trailFrag = /* glsl */ `
  uniform float uTrail;
  uniform vec3 uCold;
  uniform vec3 uHot;
  varying float vD;
  varying float vEdge;
  void main() {
    if (vD < 0.0 || vD > uTrail) discard;
    float fade = 1.0 - smoothstep(0.0, uTrail, vD);
    float feather = 1.0 - pow(abs(vEdge), 3.0) * 0.7;
    vec3 col = mix(uCold, uHot, smoothstep(uTrail * 0.75, 0.0, vD));
    col = mix(col, vec3(1.0), smoothstep(0.05, 0.0, vD) * 0.7);
    gl_FragColor = vec4(col, fade * feather);
  }
`;

const sparkVert = /* glsl */ `
  attribute vec3 aDir;
  attribute float aSeed;
  uniform float uBurst;
  uniform float uPx;
  uniform vec3 uOrigin;
  varying float vA;
  varying float vSeed;
  void main() {
    float travel = 1.0 - exp(-4.2 * uBurst);
    vec3 p = uOrigin + aDir * travel * (0.6 + aSeed * 0.8);
    p.y -= 1.1 * uBurst * uBurst;                  // gravity
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float life = clamp(1.0 - uBurst, 0.0, 1.0);
    vA = step(0.0001, uBurst) * pow(life, 1.4);
    vSeed = aSeed;
    gl_PointSize = max(1.0, (0.035 + aSeed * 0.06) * uPx * (0.5 + life * 0.5) / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const sparkFrag = /* glsl */ `
  uniform vec3 uA;
  uniform vec3 uB;
  varying float vA;
  varying float vSeed;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c);
    if (r > 0.5 || vA < 0.01) discard;
    gl_FragColor = vec4(mix(uA, uB, step(0.55, vSeed)), vA * (1.0 - r * 1.6));
  }
`;

function Trail({ headRef }) {
  const geo = useMemo(() => {
    const N = 96;
    const pos = new Float32Array((N + 1) * 2 * 3);
    const side = new Float32Array((N + 1) * 2 * 3);
    const u = new Float32Array((N + 1) * 2);
    const s = new Float32Array((N + 1) * 2);
    const idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const p = TRAIL_CURVE.getPoint(t);
      const tan = TRAIL_CURVE.getTangent(t);
      const nrm = new THREE.Vector3(-tan.y, tan.x, 0.18).normalize();
      for (let k = 0; k < 2; k++) {
        const j = i * 2 + k;
        pos.set([p.x, p.y, p.z], j * 3);
        side.set([nrm.x, nrm.y, nrm.z], j * 3);
        u[j] = t;
        s[j] = k === 0 ? -1 : 1;
      }
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSide", new THREE.BufferAttribute(side, 3));
    g.setAttribute("aU", new THREE.BufferAttribute(u, 1));
    g.setAttribute("aS", new THREE.BufferAttribute(s, 1));
    g.setIndex(idx);
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: trailVert,
        fragmentShader: trailFrag,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uHead: { value: 0 },
          uTrail: { value: 0.58 },
          uWidth: { value: 0.34 },
          uCold: { value: new THREE.Color(BONE).multiplyScalar(0.55) },
          uHot: { value: new THREE.Color(STRIKE) },
        },
      }),
    []
  );
  headRef.current = mat;
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat]
  );
  return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}

function Sparks({ count, burstRef }) {
  const geo = useMemo(() => {
    const dir = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const pos = new Float32Array(count * 3);
    let r = 7;
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647); // seeded: the same burst every visit
    for (let i = 0; i < count; i++) {
      // Mostly up and back along the swing, fanning out around it.
      const a = rnd() * Math.PI * 2;
      const e = Math.acos(1 - rnd() * 1.4);
      const sp = 0.8 + rnd() * 2.2;
      dir.set([Math.sin(e) * Math.cos(a) * sp - 0.5, Math.cos(e) * sp * 0.9 + 0.35, Math.sin(e) * Math.sin(a) * sp], i * 3);
      seed[i] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    return g;
  }, [count]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: sparkVert,
        fragmentShader: sparkFrag,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uBurst: { value: 0 },
          uPx: { value: 600 },
          uOrigin: { value: IMPACT.clone() },
          uA: { value: new THREE.Color(STRIKE) },
          uB: { value: new THREE.Color(BONE) },
        },
      }),
    []
  );
  burstRef.current = mat;
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat]
  );
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

export function ImpactScene({ reduced = false }) {
  const trail = useRef();
  const sparks = useRef();
  const ring = useRef();
  const ring2 = useRef();
  const fit = useFit(1.1);
  const progress = useChapterProgress(reduced, 0.62);
  const tier = getDeviceTier();

  useFrame((state, dt) => {
    const p = progress(dt);
    // Swing 0.18→0.52 (the head runs the arc), impact at 0.52, then the trail dissolves and the sparks fly.
    const swing = smoothstep(0, 1, Math.max(0, (p - 0.18) / 0.34));
    const head = p < 0.52 ? swing : 1 + (p - 0.52) * 1.7;
    const burst = THREE.MathUtils.clamp((p - 0.52) / 0.36, 0, 1);
    if (trail.current) trail.current.uniforms.uHead.value = head;
    if (sparks.current) {
      sparks.current.uniforms.uBurst.value = burst;
      const fov = (state.camera.fov * Math.PI) / 180;
      sparks.current.uniforms.uPx.value = (state.size.height * state.gl.getPixelRatio()) / (2 * Math.tan(fov / 2));
    }
    const rg = (m, delay, grow) => {
      if (!m) return;
      const b = THREE.MathUtils.clamp((burst - delay) / (1 - delay), 0, 1);
      m.scale.setScalar(0.3 + b * grow);
      m.material.opacity = burst > 0 ? Math.pow(1 - b, 2) * 0.85 : 0;
    };
    rg(ring.current, 0, 2.5);
    rg(ring2.current, 0.12, 1.7);
    // Camera: slow push-in over the chapter, and one short, damped jolt on contact.
    const shake = burst > 0 && burst < 0.22 && !reduced ? Math.sin(burst * 150) * 0.07 * (1 - burst / 0.22) : 0;
    state.camera.position.set(-0.1 + Math.sin(p * 2.2) * 0.25 + shake, 0.3 + shake * 0.6, 8.4 - p * 1.0);
    state.camera.lookAt(-0.1, 0.15, 0);
  });

  return (
    <>
      <group scale={fit}>
        <Trail headRef={trail} />
        <Sparks count={tier === "high" ? 150 : 80} burstRef={sparks} />
        <mesh ref={ring} position={IMPACT} rotation={[0, 0, 0]}>
          <ringGeometry args={[0.46, 0.5, 64]} />
          <meshBasicMaterial color={STRIKE} transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh ref={ring2} position={IMPACT}>
          <ringGeometry args={[0.46, 0.475, 64]} />
          <meshBasicMaterial color={BONE} transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </>
  );
}

/* ─────────────────────────────────────────── Chapter 5 — telemetry ─────────────────────────────────────────── */

const COLS = 38;

// An abstract trace of effort: ridges of bars carry "hits" along them, and the harder the page is scrolled the more energy they hold.
// Nothing here is measured data. It is an illustration of the idea (a hit goes in, a pulse comes out).
export function TelemetryScene({ reduced = false }) {
  const mesh = useRef();
  const group = useRef();
  const energy = useRef(0);
  const tier = getDeviceTier();
  const ROWS = tier === "high" ? 7 : 4;
  const count = COLS * ROWS;
  const fit = useFit(1.95);
  const progress = useChapterProgress(reduced, 0.5);
  const tmp = useMemo(() => ({ m: new THREE.Object3D(), c: new THREE.Color(), ink: new THREE.Color("#2b2a27"), hot: new THREE.Color(STRIKE) }), []);

  const draw = (t, p, boost) => {
    const im = mesh.current;
    if (!im) return;
    const { m, c, ink, hot } = tmp;
    for (let r = 0; r < ROWS; r++) {
      const tr = t - r * 0.22;
      for (let i = 0; i < COLS; i++) {
        let h = 0.06 + 0.1 * (0.5 + 0.5 * Math.sin(i * 0.46 + tr * 0.9 + r * 0.7));
        // three "hits" at different speeds crossing the row; each leaves a narrow pulse
        for (let k = 0; k < 3; k++) {
          const span = COLS + 14;
          const cx = ((tr * (2.6 + k * 0.7) + k * 13.3) % span) - 7;
          const dx = (i - cx) / (1.5 + k * 0.4);
          h += (0.75 + k * 0.25) * (1 + boost) * Math.exp(-dx * dx) * (1 - r * 0.08);
        }
        const w = 0.16;
        m.position.set((i - COLS / 2) * 0.22, h / 2, (r - ROWS / 2) * 0.42);
        m.scale.set(w, h, w);
        m.updateMatrix();
        im.setMatrixAt(r * COLS + i, m.matrix);
        im.setColorAt(r * COLS + i, c.copy(ink).lerp(hot, THREE.MathUtils.clamp((h - 0.45) / 0.8, 0, 1)));
      }
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    if (group.current) group.current.rotation.y = (p - 0.5) * 0.6 - 0.18;
  };

  useFrame((state, dt) => {
    const p = progress(dt);
    const v = reduced ? 0 : Math.abs(useUiStore.getState().scrollVelocity || 0);
    energy.current = damp(energy.current, Math.min(1, v * 0.06), 4, Math.min(dt, 0.05));
    draw(reduced ? 3.1 : state.clock.elapsedTime, p, energy.current);
  });

  return (
    <>
      <ambientLight intensity={1.1} />
      <hemisphereLight args={["#ffffff", "#cfc9b8", 0.8]} />
      <directionalLight position={[3, 6, 4]} intensity={2.0} color="#fff4e6" />
      <directionalLight position={[-5, 2, -2]} intensity={1.4} color={STRIKE} />
      <group ref={group} scale={fit} position={[0, -0.3, 0]}>
        <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial roughness={0.55} metalness={0.1} />
        </instancedMesh>
      </group>
    </>
  );
}
