// Web Audio synth engine. Muted by default; unlocks on first gesture. No external files.

let ctx;
let master;
let filter;
let ambient = [];
let ambientGain;
let unlocked = false;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.4;
  filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 8000;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 18;
  comp.ratio.value = 3;
  filter.connect(comp);
  comp.connect(master);
  master.connect(ctx.destination);
  return ctx;
}

export async function unlockAudio() {
  const c = ensure();
  if (!c) return false;
  if (c.state === "suspended") await c.resume();
  unlocked = true;
  return true;
}

export function isAudioUnlocked() {
  return unlocked;
}

function beep({ freq = 440, type = "sine", dur = 0.08, gain = 0.08, slideTo } = {}) {
  const c = ensure();
  if (!c || c.state !== "running") return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  if (slideTo != null) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g);
  g.connect(filter);
  o.start();
  o.stop(c.currentTime + dur + 0.02);
}

function noiseBurst({ dur = 0.09, gain = 0.05, band = [400, 3000] } = {}) {
  const c = ensure();
  if (!c || c.state !== "running") return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = (band[0] + band[1]) / 2;
  bp.Q.value = 0.8;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  src.connect(bp);
  bp.connect(g);
  g.connect(filter);
  src.start();
}

export const audio = {
  async unlock() {
    return unlockAudio();
  },
  setMaster(on) {
    const c = ensure();
    if (!master || !c) return;
    master.gain.cancelScheduledValues(c.currentTime);
    master.gain.linearRampToValueAtTime(on ? 0.22 : 0.0001, c.currentTime + 0.25);
    if (on) this.startAmbient();
    else this.stopAmbient();
  },
  startAmbient() {
    const c = ensure();
    if (!c || ambient.length) return;
    ambientGain = c.createGain();
    ambientGain.gain.value = 0.0001;
    ambientGain.connect(filter);
    const make = (f, detune = 0) => {
      const o = c.createOscillator();
      o.type = f < 60 ? "sine" : "triangle";
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(ambientGain);
      o.start();
      return o;
    };
    ambient = [make(55), make(55.4, 4)];
    ambientGain.gain.linearRampToValueAtTime(0.012, c.currentTime + 2.5);
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 900;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    ambient.push(lfo);
  },
  stopAmbient() {
    ambient.forEach((o) => {
      try {
        o.stop();
      } catch {
        /* already stopped */
      }
    });
    ambient = [];
    ambientGain = null;
  },
  duckAmbient(ms = 220) {
    if (!ambientGain || !ctx) return;
    const now = ctx.currentTime;
    ambientGain.gain.cancelScheduledValues(now);
    ambientGain.gain.setValueAtTime(ambientGain.gain.value, now);
    ambientGain.gain.linearRampToValueAtTime(0.01, now + 0.04);
    ambientGain.gain.linearRampToValueAtTime(0.012, now + ms / 1000);
  },
  hover() {
    beep({ freq: 1200, dur: 0.03, gain: 0.04 });
  },
  click() {
    noiseBurst({ dur: 0.09, gain: 0.05, band: [200, 1800] });
    beep({ freq: 180, type: "triangle", dur: 0.09, gain: 0.06, slideTo: 90 });
  },
  hit() {
    this.duckAmbient(220);
    beep({ freq: 60, type: "sine", dur: 0.22, gain: 0.12, slideTo: 35 });
    noiseBurst({ dur: 0.12, gain: 0.08, band: [800, 5000] });
  },
  whoosh() {
    noiseBurst({ dur: 0.28, gain: 0.02, band: [500, 2200] });
  },
  scoreTick(i = 0) {
    beep({ freq: 520 + i * 18, dur: 0.04, gain: 0.03 });
  },
  scoreLand() {
    beep({ freq: 440, dur: 0.12, gain: 0.05 });
    beep({ freq: 554, dur: 0.14, gain: 0.04 });
  },
  win() {
    [523, 659, 784].forEach((f, i) => setTimeout(() => beep({ freq: f, dur: 0.12, gain: 0.05 }), i * 90));
  },
  loss() {
    beep({ freq: 110, type: "sine", dur: 0.28, gain: 0.05 });
  },
  setFilterFromVelocity(v) {
    if (!filter || !ctx) return;
    const hz = 600 + Math.min(1, Math.abs(v) * 40) * 1800;
    filter.frequency.setTargetAtTime(hz, ctx.currentTime, 0.08);
  },
};
