// The force scale as a colour ramp, shared by the DOM (hex) and the shaders (GLSL). 0 = cold steel, 1 = white heat.
// The stops are the --heat-* tokens in styles/tokens.css.
const STOPS = [
  [0, [38, 48, 58]],
  [0.18, [107, 122, 138]],
  [0.36, [194, 47, 63]],
  [0.62, [255, 74, 51]],
  [0.86, [255, 176, 46]],
  [1, [255, 241, 207]],
];

export function heatRgb(h) {
  const v = Math.min(1, Math.max(0, h));
  let i = 1;
  while (i < STOPS.length - 1 && v > STOPS[i][0]) i++;
  const [a, ca] = STOPS[i - 1];
  const [b, cb] = STOPS[i];
  const f = (v - a) / (b - a);
  return ca.map((c, k) => Math.round(c + (cb[k] - c) * f));
}
export const heatCss = (h, alpha = 1) => `rgb(${heatRgb(h).join(" ")} / ${alpha})`;

export const HEAT_GLSL = /* glsl */ `
  vec3 heatRamp(float h) {
    vec3 c = mix(vec3(0.0), vec3(0.42, 0.012, 0.02), smoothstep(0.0, 0.3, h));
    c = mix(c, vec3(1.0, 0.09, 0.035), smoothstep(0.25, 0.6, h));
    c = mix(c, vec3(1.0, 0.42, 0.05), smoothstep(0.55, 0.86, h));
    return mix(c, vec3(1.0, 0.86, 0.6), smoothstep(0.84, 1.0, h));
  }
`;
export const NOISE_GLSL = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return vnoise(p) * 0.55 + vnoise(p * 2.13 + 7.1) * 0.29 + vnoise(p * 4.31 + 3.7) * 0.16; }
`;
