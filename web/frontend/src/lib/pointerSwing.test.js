import test from "node:test";
import assert from "node:assert/strict";
import { createPointerSwing } from "./pointerSwing.js";

// 900 px = 1 m (practice.js DRAG): px per 16 ms sample for a speed in m/s
const step = (ms) => (ms * 900 * 16) / 1000;
function run(speeds, opts) {
  const s = createPointerSwing(opts);
  let x = 0;
  const swings = [];
  speeds.forEach((v, i) => {
    x += step(v);
    const r = s.push({ t: i * 16, x, y: 0 });
    if (r.swing) swings.push(r.swing);
  });
  return { s, swings, t: speeds.length * 16 };
}

test("a slow pointer is never a swing", () => {
  assert.equal(run(Array(60).fill(0.5)).swings.length, 0);
});

test("a fast pass is one swing, at its peak speed", () => {
  const { swings } = run([...Array(6).fill(0.2), ...Array(14).fill(5), ...Array(12).fill(0.1)]);
  assert.equal(swings.length, 1);
  assert.ok(Math.abs(swings[0].speed - 5) < 0.6, `peak ${swings[0].speed}`);
});

test("speed is capped at the game's 8 m/s", () => {
  const { swings } = run([...Array(14).fill(20), ...Array(12).fill(0)]);
  assert.equal(swings[0].speed, 8);
});

test("a short twitch does not count", () => {
  assert.equal(run([0, 0, 1.4, 1.4, 0, 0, 0, 0, 0]).swings.length, 0);
});

test("end() closes a swing the pointer walked out of", () => {
  const { s, swings, t } = run(Array(14).fill(4));
  assert.equal(swings.length, 0);
  const last = s.end(t);
  assert.ok(last && last.speed > 3.4);
  assert.equal(s.end(t + 10), null);
});

test("a pause ends the open swing at the last point seen", () => {
  const { s, t } = run(Array(14).fill(4));
  const r = s.push({ t: t + 400, x: 5000, y: 900 });
  assert.ok(r.swing && r.swing.y === 0);
});
