import test from "node:test";
import assert from "node:assert/strict";
import { FORMATIONS, buildFormations, ecg, hold, monotonic, particleT, sampleFormation, segmentAt } from "./journey.js";

test("segmentAt clamps before the first and after the last anchor", () => {
  const a = [0, 100, 300];
  assert.deepEqual(segmentAt(a, -50), { k: 0, f: 0 });
  assert.deepEqual(segmentAt(a, 999), { k: 1, f: 1 });
  assert.deepEqual(segmentAt(a, 50), { k: 0, f: 0.5 });
  assert.deepEqual(segmentAt(a, 200), { k: 1, f: 0.5 });
  assert.deepEqual(segmentAt(a, 100), { k: 1, f: 0 });
});

test("the same scroll position gives the same state, whichever way the user arrived", () => {
  const a = [0, 400, 900, 1500];
  const down = [];
  const up = [];
  for (let y = 0; y <= 1500; y += 50) down.push(segmentAt(a, y));
  for (let y = 1500; y >= 0; y -= 50) up.unshift(segmentAt(a, y));
  assert.deepEqual(down, up);
});

test("hold keeps a shape still near its anchor and finishes the morph before the next one", () => {
  assert.equal(hold(0), 0);
  assert.equal(hold(0.1), 0);
  assert.equal(hold(0.9), 1);
  assert.equal(hold(1), 1);
  assert.ok(hold(0.5) > 0.45 && hold(0.5) < 0.55);
});

test("particleT starts late particles later but every particle arrives by the end", () => {
  assert.equal(particleT(0, 0), 0);
  assert.equal(particleT(1, 1), 1);
  assert.ok(particleT(0.3, 0) > particleT(0.3, 1));
});

test("monotonic never lets an anchor fall behind the previous one", () => {
  assert.deepEqual(monotonic([0, 500, 400, 400, 900]), [0, 500, 501, 502, 900]);
});

test("ecg is periodic with one tall spike per beat", () => {
  assert.ok(Math.abs(ecg(1.3) - ecg(1.3 + 5.2)) < 1e-9);
  let max = -Infinity;
  for (let x = 0; x < 5.2; x += 0.01) max = Math.max(max, ecg(x));
  assert.ok(max > 1.2);
});

test("buildFormations gives every formation a finite position for every particle", () => {
  const d = buildFormations(600);
  assert.equal(d.positions.length, FORMATIONS.length);
  for (const p of d.positions) {
    assert.equal(p.length, 1800);
    assert.ok(p.every(Number.isFinite));
  }
  // The background layer does not move between formations.
  for (let i = 0; i < d.ambient; i += 1) assert.equal(d.positions[0][i * 3], d.positions[5][i * 3]);
});

test("animated formations stay in bounds over time", () => {
  const d = buildFormations(400);
  const out = [0, 0, 0];
  for (let f = 0; f < FORMATIONS.length; f += 1) {
    for (const t of [0, 3.3, 97.1]) {
      for (let i = 0; i < d.count; i += 1) {
        sampleFormation(d, f, i, t, out);
        assert.ok(out.every((v) => Number.isFinite(v) && Math.abs(v) < 20), `${FORMATIONS[f].id} ${i} ${out}`);
      }
    }
  }
});

test("buildFormations is deterministic for a seed", () => {
  assert.deepEqual(buildFormations(200, 3).positions[1], buildFormations(200, 3).positions[1]);
});
