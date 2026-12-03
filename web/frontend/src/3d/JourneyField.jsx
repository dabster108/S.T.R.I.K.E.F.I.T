import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getDeviceTier } from "../lib/deviceTier.js";
import { FORMATIONS, buildFormations, hold, monotonic, particleT, sampleFormation, segmentAt } from "../motion/journey.js";
import { damp } from "./sceneScroll.js";

// One fixed particle field behind the whole landing page (the "journey"). It carries the reader from chapter to chapter:
// dust around the headset becomes the arc of a swing, the swing bursts on impact, the burst settles into the arena floor ring,
// then three stepped rings for the levels, lanes of hits streaming to the dashboard, a measured lattice for the research,
// and finally the heartbeat line of the wordmark. The shape is a pure function of the scroll position (motion/journey.js),
// so scrolling up plays every change backwards and a jump to an anchor lands on the right picture.
//
// It sits under the page (z-index 1, the paper sections are transparent) and disappears behind the one dark chapter.
// The parent mounts it only when motion is allowed and the device is not low tier.

// Page anchors in the same order as FORMATIONS. The first is the top of the page, the last is the end of the page.
const ANCHORS = [".sf-hero", "#ch-weapon", "#ch-impact", "#ch-monsters", "#levels", "#your-turn", "#softwarica", "#demo"];

const hex = (h) => [1, 3, 5].map((o) => parseInt(h.slice(o, o + 2), 16) / 255);

function measureAnchors() {
  const vh = window.innerHeight;
  const max = Math.max(1, document.documentElement.scrollHeight - vh);
  let last = 0;
  const ys = ANCHORS.map((sel, i) => {
    if (i === 0) return 0;
    if (i === ANCHORS.length - 1) return max;
    const el = document.querySelector(sel);
    if (!el) return last;
    const r = el.getBoundingClientRect();
    // The shape is fully formed when the section's middle is in the middle of the screen.
    last = Math.min(max, Math.max(0, r.top + window.scrollY + r.height / 2 - vh / 2));
    return last;
  });
  return monotonic(ys, 1);
}

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uPx;
  uniform float uFit;
  uniform float uHeat;
  uniform float uTurb;
  uniform float uPush;
  uniform float uIdle;
  uniform vec3 uRayO;
  uniform vec3 uRayD;
  attribute float aSize;
  attribute float aTone;
  attribute float aDelay;
  varying float vHot;
  varying float vFade;
  void main() {
    vec3 p = position;
    p.x *= uFit;
    // Idle breathing, and turbulence that grows with scroll speed.
    p += 0.05 * uIdle * vec3(sin(uTime * 0.6 + aDelay * 40.0), cos(uTime * 0.5 + aTone * 31.0), sin(uTime * 0.4 + aDelay * 17.0));
    p += uTurb * vec3(sin(aTone * 91.0 + uTime * 3.0), cos(aDelay * 73.0 + uTime * 2.6), sin(aTone * 57.0 + uTime * 2.2));
    // The pointer parts the field: find the point on the pointer ray at this particle's depth and push away from it.
    float t = (p.z - uRayO.z) / uRayD.z;
    vec2 m = (uRayO + uRayD * t).xy;
    vec2 d = p.xy - m;
    float dist = length(d) + 1e-4;
    p.xy += (d / dist) * uPush * 0.8 * smoothstep(1.7, 0.0, dist);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPx * (10.0 / -mv.z);
    vHot = 1.0 - smoothstep(uHeat - 0.04, uHeat + 0.04, aTone);
    // Far particles fade into the paper; anything that swings very close to the lens fades out instead of growing into a blob.
    vFade = clamp(1.0 - (-mv.z - 8.0) / 14.0, 0.22, 1.0) * smoothstep(1.5, 4.0, -mv.z);
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uInk;
  uniform vec3 uStrike;
  uniform float uAlpha;
  varying float vHot;
  varying float vFade;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.18, d);
    gl_FragColor = vec4(mix(uInk, uStrike, vHot), a * vFade * uAlpha * (1.0 + vHot * 0.3));
  }
`;

export default function JourneyField() {
  const { camera, gl, size } = useThree();
  const count = getDeviceTier() === "high" ? 2600 : 1300;
  const data = useMemo(() => buildFormations(count), [count]);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(data.positions[0].slice(), 3);
    pos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", pos);
    g.setAttribute("aSize", new THREE.BufferAttribute(data.size, 1));
    g.setAttribute("aTone", new THREE.BufferAttribute(data.tone, 1));
    g.setAttribute("aDelay", new THREE.BufferAttribute(data.delay, 1));
    return g;
  }, [data]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uPx: { value: 2.6 },
          uFit: { value: 1 },
          uHeat: { value: FORMATIONS[0].heat },
          uTurb: { value: 0 },
          uPush: { value: 0 },
          uIdle: { value: 1 },
          uRayO: { value: new THREE.Vector3(0, 0, 10) },
          uRayD: { value: new THREE.Vector3(0, 0, -1) },
          // Raw sRGB values: this material skips three's colour conversion, so these land on screen as written.
          uInk: { value: new THREE.Vector3(...hex("#121210")) },
          uStrike: { value: new THREE.Vector3(...hex("#ff3b1d")) },
          uAlpha: { value: 0.5 },
        },
      }),
    []
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  // Anchors move when fonts, images and lazy sections settle: re-measure on resize and whenever the page height changes.
  const anchors = useRef(null);
  useEffect(() => {
    const measure = () => {
      anchors.current = measureAnchors();
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    const page = document.querySelector(".sf-landing");
    if (ro && page) ro.observe(page);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // Pointer (fine pointers only): normalised device coordinates and the time it last moved.
  const pointer = useRef({ x: 0, y: 0, at: -10, fine: false });
  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    pointer.current.fine = fine;
    if (!fine) return undefined;
    const move = (e) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
      pointer.current.at = performance.now() / 1000;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const state = useRef({ y: window.scrollY, lastY: window.scrollY, vel: 0, px: 0, py: 0, fov: 40 });
  const a = useMemo(() => [0, 0, 0], []);
  const b = useMemo(() => [0, 0, 0], []);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const look = useMemo(() => new THREE.Vector3(), []);

  useFrame((frame, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = frame.clock.elapsedTime;
    const s = state.current;
    const u = material.uniforms;

    // Scroll: smoothed position for the shape, smoothed speed for the turbulence and the lens kick.
    const y = window.scrollY;
    const raw = (y - s.lastY) / Math.max(dt, 1e-3);
    s.lastY = y;
    s.vel = damp(s.vel, raw, 6, dt);
    s.y = damp(s.y, y, 9, dt);
    const speed = Math.min(1, Math.abs(s.vel) / 3200);

    const list = anchors.current || [0, 1, 2, 3, 4, 5, 6, 7];
    const { k, f } = segmentAt(list, s.y);
    const g = hold(f);
    const next = Math.min(k + 1, FORMATIONS.length - 1);

    // Particles: blend the two neighbouring shapes, each particle on its own delay and through a small arc, not a straight line.
    const out = geometry.attributes.position.array;
    for (let i = 0; i < data.count; i += 1) {
      const pt = g <= 0 ? 0 : g >= 1 ? 1 : particleT(g, data.delay[i]);
      if (pt < 1) sampleFormation(data, k, i, t, a);
      if (pt > 0) sampleFormation(data, next, i, t, b);
      const o = i * 3;
      if (pt <= 0) {
        out[o] = a[0];
        out[o + 1] = a[1];
        out[o + 2] = a[2];
      } else if (pt >= 1) {
        out[o] = b[0];
        out[o + 1] = b[1];
        out[o + 2] = b[2];
      } else {
        const arc = Math.sin(Math.PI * pt) * 1.1;
        out[o] = a[0] + (b[0] - a[0]) * pt + data.swirl[o] * arc;
        out[o + 1] = a[1] + (b[1] - a[1]) * pt + data.swirl[o + 1] * arc;
        out[o + 2] = a[2] + (b[2] - a[2]) * pt + data.swirl[o + 2] * arc;
      }
    }
    geometry.attributes.position.needsUpdate = true;

    // Camera: each chapter has its own vantage point; the move between them follows the same eased progress as the shapes.
    const fit = Math.min(1, Math.max(0.45, size.width / Math.max(1, size.height) / 1.7));
    const c0 = FORMATIONS[k].cam;
    const c1 = FORMATIONS[next].cam;
    const lerp = (i) => c0[i] + (c1[i] - c0[i]) * g;
    s.px = damp(s.px, pointer.current.fine ? pointer.current.x : 0, 2.5, dt);
    s.py = damp(s.py, pointer.current.fine ? pointer.current.y : 0, 2.5, dt);
    camera.position.set(lerp(0) * fit + s.px * 0.35, lerp(1) + s.py * 0.22, lerp(2));
    look.set(lerp(3) * fit, lerp(4), lerp(5));
    camera.lookAt(look);
    const fov = 40 + speed * 5;
    if (Math.abs(fov - s.fov) > 0.01) {
      s.fov = damp(s.fov, fov, 5, dt);
      camera.fov = s.fov;
      camera.updateProjectionMatrix();
    }

    u.uTime.value = t;
    u.uFit.value = fit;
    // Phones stack copy and pictures in one column, so shapes cross text more often there: keep the field quieter.
    u.uAlpha.value = size.width < 700 ? 0.34 : 0.5;
    u.uPx.value = 2.6 * gl.getPixelRatio();
    u.uHeat.value = FORMATIONS[k].heat + (FORMATIONS[next].heat - FORMATIONS[k].heat) * g;
    const idle0 = FORMATIONS[k].idle ?? 1;
    u.uIdle.value = idle0 + ((FORMATIONS[next].idle ?? 1) - idle0) * g;
    u.uTurb.value = damp(u.uTurb.value, speed * 0.28, 5, dt);

    // Pointer push: on while the pointer has moved in the last two seconds.
    const active = pointer.current.fine && t >= 0 && performance.now() / 1000 - pointer.current.at < 2;
    u.uPush.value = damp(u.uPush.value, active ? 1 : 0, 4, dt);
    if (u.uPush.value > 0.001) {
      ray.setFromCamera({ x: pointer.current.x, y: pointer.current.y }, camera);
      u.uRayO.value.copy(ray.ray.origin);
      u.uRayD.value.copy(ray.ray.direction);
    }
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
