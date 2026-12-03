// The landing "journey": one particle field that changes shape as the page scrolls, one shape per chapter.
// Everything here is plain math (no DOM, no three.js) so it can be unit-tested and called every frame.
//
// The state of the field is a pure function of the scroll position. Scrolling up runs every transition backwards,
// and jumping to an anchor lands on the same picture as scrolling there slowly.

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);

/**
 * Each shape, in page order, with why it is there. `heat` is the share of particles drawn in the strike colour; `idle` scales
 * the idle drift (default 1), so ordered shapes such as the lattice stay crisp.
 */
export const FORMATIONS = [
  { id: "hero", heat: 0.1, cam: [0, 0, 10, 0, 0, 0] }, // dust around the headset: energy before the first swing
  { id: "weapon", heat: 0.22, cam: [-1, 0.5, 9.4, 0, -0.3, 0] }, // the arc a blade travels
  { id: "impact", heat: 0.85, cam: [0, 0, 7.2, 0, 0, 0] }, // the burst on contact (mostly behind the dark chapter)
  { id: "arena", heat: 0.18, cam: [-0.5, 2.2, 9.6, -0.8, -1, 0] }, // the floor ring the Harbor Tyrant stands in, embers rising
  { id: "levels", heat: 0.16, cam: [0, 0.6, 10.5, 0, 0, 0] }, // a halo around each arena portrait, one, two, three rings: each a step up
  { id: "stream", heat: 0.3, cam: [0.6, 0.5, 9.6, 0, 0, 0] }, // hits travelling in lanes above and below the chapter, toward the dashboard
  { id: "research", heat: 0.06, idle: 0.2, cam: [1.4, 0.6, 9.2, 0.8, 0, 0] }, // a small measured lattice beside the headline: the careful, research side
  { id: "pulse", heat: 0.75, cam: [0, 0, 10, 0, 0.6, 0] }, // the heartbeat line from the wordmark: the page ends on a pulse
];

/** Share of particles that never change shape: a deep background layer that gives the camera moves parallax. */
export const AMBIENT_SHARE = 0.22;

/** Small seeded PRNG, so the field looks the same on every visit and in tests. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Where the scroll position sits between two neighbouring anchors.
 * `anchors` are ascending scroll offsets (one per formation). Returns the segment index `k` and raw progress `f` (0..1).
 */
export function segmentAt(anchors, y) {
  const n = anchors.length;
  if (n < 2 || y <= anchors[0]) return { k: 0, f: 0 };
  if (y >= anchors[n - 1]) return { k: Math.max(0, n - 2), f: 1 };
  let k = 0;
  while (k < n - 2 && y >= anchors[k + 1]) k += 1;
  const span = Math.max(1e-6, anchors[k + 1] - anchors[k]);
  return { k, f: clamp01((y - anchors[k]) / span) };
}

/** Holds each shape while its chapter is centred and morphs in between, so a chapter is never read mid-change. */
export const hold = (f, h = 0.16) => ease(clamp01((f - h) / (1 - 2 * h)));

/** Per-particle progress: particles leave in a ripple (by `delay`, 0..1) instead of all at once. */
export const particleT = (f, delay, spread = 0.38) => ease(clamp01((f - delay * spread) / (1 - spread)));

/** Anchors must rise strictly; layout quirks (tiny sections, clamped ends) must not make a segment zero or negative. */
export function monotonic(anchors, gap = 1) {
  const out = anchors.slice();
  for (let i = 1; i < out.length; i += 1) if (out[i] < out[i - 1] + gap) out[i] = out[i - 1] + gap;
  return out;
}

// Electrocardiogram, one beat every `period` units: P bump, QRS spike, T bump. Same rhythm as the wordmark line.
export function ecg(x, period = 5.2) {
  const p = (((x % period) + period) % period) / period;
  const g = (c, w, a) => a * Math.exp(-(((p - c) / w) ** 2));
  return g(0.18, 0.035, 0.18) - g(0.36, 0.012, 0.28) + g(0.4, 0.014, 1.5) - g(0.44, 0.012, 0.45) + g(0.66, 0.05, 0.32);
}

// Particles a shape does not need sink into the deep background instead of cluttering the shape.
const deep = (r) => [(r() * 2 - 1) * 11, (r() * 2 - 1) * 7, -6 - r() * 7];

function onSphere(r) {
  const u = r() * 2 - 1;
  const a = r() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  return [s * Math.cos(a), u, s * Math.sin(a)];
}

/**
 * Build every formation for `n` particles. Returns { count, ambient, positions: Float32Array[] (one per formation),
 * delay, size, tone, swirl } where tone (0..1) decides which particles turn strike-coloured first.
 */
export function buildFormations(n, seed = 7) {
  const r = rng(seed);
  const ambient = Math.floor(n * AMBIENT_SHARE);
  const m = n - ambient;
  const positions = FORMATIONS.map(() => new Float32Array(n * 3));
  const delay = new Float32Array(n);
  const size = new Float32Array(n);
  const tone = new Float32Array(n);
  const swirl = new Float32Array(n * 3);

  const put = (f, i, x, y, z) => {
    positions[f][i * 3] = x;
    positions[f][i * 3 + 1] = y;
    positions[f][i * 3 + 2] = z;
  };

  for (let i = 0; i < n; i += 1) {
    delay[i] = r();
    tone[i] = r();
    size[i] = i < ambient ? 0.5 + r() * 0.6 : 0.7 + r() * 0.9;
    const s = onSphere(r);
    swirl[i * 3] = s[0];
    swirl[i * 3 + 1] = s[1];
    swirl[i * 3 + 2] = s[2];
  }

  // Deep background: the same place in every formation.
  for (let i = 0; i < ambient; i += 1) {
    const x = (r() * 2 - 1) * 10;
    const y = (r() * 2 - 1) * 6.5;
    const z = -3 - r() * 8;
    for (let f = 0; f < FORMATIONS.length; f += 1) put(f, i, x, y, z);
  }

  const LAT = [16, 9, 4]; // research lattice: columns, rows, layers
  const latticeCount = LAT[0] * LAT[1] * LAT[2];
  for (let j = 0; j < m; j += 1) {
    const i = ambient + j;
    const u = j / Math.max(1, m - 1);

    // hero — a loose shell around the headset on the right.
    {
      const d = onSphere(r);
      const rad = 2.1 + r() ** 0.6 * 1.1;
      put(0, i, 3.1 + d[0] * rad, 0.15 + d[1] * rad * 0.82, -0.8 + d[2] * rad);
    }
    // weapon — a swing arc over the sword, from above the headline to lower right, widening toward the leading edge like a
    // motion trail. It starts right of the copy column so it never runs through the text.
    {
      const a = Math.PI * 0.86 - (u ** 0.85) * Math.PI * 0.98;
      const w = (r() - 0.5) * (0.18 + u * 0.75);
      const R = 4.4 + w;
      put(1, i, 2 + Math.cos(a) * R * 1.12, -1.6 + Math.sin(a) * R * 0.74, -1.4 + Math.cos(a) * 1.5 + (r() - 0.5) * 0.4);
    }
    // impact — a dense core that thins outward.
    {
      const d = onSphere(r);
      const rad = 0.35 + r() ** 1.7 * 5.6;
      put(2, i, d[0] * rad * 1.15, 0.2 + d[1] * rad * 0.8, d[2] * rad * 0.7);
    }
    // arena — floor ring under the Tyrant (left half), three in ten particles are embers above it.
    {
      const a = r() * Math.PI * 2;
      if (j % 10 < 3) {
        const rr = Math.sqrt(r()) * 2.4;
        put(3, i, -3.2 + Math.cos(a) * rr, -2 + r() ** 2 * 4.5, -0.5 + Math.sin(a) * rr);
      } else {
        const rr = 2.6 + (r() - 0.5) * 0.16;
        put(3, i, -3.2 + Math.cos(a) * rr, -2 + (r() - 0.5) * 0.06, -0.5 + Math.sin(a) * rr);
      }
    }
    // levels — a halo outside each of the three arena portraits: one ring, two rings, three rings. Each a step up.
    {
      const level = j % 3;
      const ring = Math.floor(r() * (level + 1));
      const a = r() * Math.PI * 2;
      const rr = 1.5 + ring * 0.2 + (r() - 0.5) * 0.04;
      // Tilted back a little, so the camera moves between chapters show them as rings in space, not flat circles.
      put(4, i, (level - 1) * 3.95 + Math.cos(a) * rr, -0.1 + Math.sin(a) * rr * 0.96, Math.sin(a) * rr * 0.28);
    }
    // stream — packets of hits in lanes: three under the chapter and four above it, leaving the copy, the bars and the caption
    // clear (x is animated: see sampleFormation).
    {
      const lane = j % 7;
      const packet = Math.floor(r() * 7);
      const ly = lane < 3 ? -2.65 - lane * 0.3 : 2.05 + (lane - 3) * 0.3;
      put(5, i, packet * 2.6 - 9 + (r() - 0.5) * 1.1, ly + (r() - 0.5) * 0.04, -0.4 - (lane % 3) * 0.7);
    }
    // research — a small regular lattice in the empty space beside the headline (turns slowly: see sampleFormation).
    if (j < latticeCount) {
      const gx = j % LAT[0];
      const gy = Math.floor(j / LAT[0]) % LAT[1];
      const gz = Math.floor(j / (LAT[0] * LAT[1]));
      const sp = 0.26;
      put(6, i, (gx - (LAT[0] - 1) / 2) * sp, (gy - (LAT[1] - 1) / 2) * sp, (gz - (LAT[2] - 1) / 2) * sp);
    } else {
      put(6, i, ...deep(r));
    }
    // pulse — the heartbeat line across the top of the footer (y is animated: see sampleFormation).
    {
      put(7, i, -9 + u * 18, 2 + (r() - 0.5) * 0.05, (r() - 0.5) * 0.3);
    }
  }

  return { count: n, ambient, positions, delay, size, tone, swirl, latticeCount };
}

const STREAM_SPEED = [1.3, 2.1, 1.6, 2.4, 1.2, 1.9, 1.5];

/**
 * The target position of particle `i` in formation `f` at time `t` (seconds), written into `out`.
 * Most shapes are still; the arena embers rise, the stream flows, the lattice turns and the pulse travels.
 */
export function sampleFormation(data, f, i, t, out) {
  const p = data.positions[f];
  let x = p[i * 3];
  let y = p[i * 3 + 1];
  let z = p[i * 3 + 2];
  if (i >= data.ambient) {
    const j = i - data.ambient;
    const id = FORMATIONS[f].id;
    if (id === "arena" && j % 10 < 3) {
      y = -2 + ((((y + 2) / 4.5 + t * 0.07) % 1) + 1) % 1 * 4.5;
    } else if (id === "stream") {
      x = ((((x + 9 + t * STREAM_SPEED[j % 7]) % 18) + 18) % 18) - 9;
    } else if (id === "research" && j < data.latticeCount) {
      const a = 0.55 + Math.sin(t * 0.16) * 0.4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const tilt = 0.38;
      const rx = x * c - z * s;
      const rz = x * s + z * c;
      const ry = y * Math.cos(tilt) - rz * Math.sin(tilt);
      const tz = y * Math.sin(tilt) + rz * Math.cos(tilt);
      x = 3.9 + rx;
      y = 1.5 + ry;
      z = -1 + tz;
    } else if (id === "pulse") {
      y += ecg(x - t * 1.8) * 0.7;
    }
  }
  out[0] = x;
  out[1] = y;
  out[2] = z;
  return out;
}
