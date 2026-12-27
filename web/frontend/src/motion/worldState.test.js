import test from "node:test";
import assert from "node:assert/strict";
import { ARMORY_LEN, FORCE_LEN, actsAt, speedAt, stationAt, stationScroll } from "./worldState.js";

test("the acts run one after another, each from 0 to 1", () => {
  assert.deepEqual(actsAt(0), { leave: 0, force: 0, travel: 0, armory: 0 });
  assert.deepEqual(actsAt(1), { leave: 1, force: 0, travel: 0, armory: 0 });
  assert.equal(actsAt(1 + FORCE_LEN).force, 1);
  assert.equal(actsAt(2 + FORCE_LEN).travel, 1);
  assert.equal(actsAt(2 + FORCE_LEN).armory, 0);
  assert.ok(actsAt(2.01 + FORCE_LEN + ARMORY_LEN).armory === 1);
});

test("stations rest on whole numbers and never go backwards", () => {
  for (let i = 0; i < 4; i++) assert.equal(Math.round(stationAt(stationScroll(i)) * 1000) / 1000, i);
  let last = -1;
  for (let p = 0; p <= 1.0001; p += 0.01) {
    const s = stationAt(p);
    assert.ok(s >= last - 1e-9 && s >= 0 && s <= 3);
    last = s;
  }
});

test("the force act reaches the 8 m/s cap and holds it", () => {
  assert.equal(speedAt(0), 0);
  assert.equal(speedAt(0.9), 8);
  assert.equal(speedAt(1), 8);
});
