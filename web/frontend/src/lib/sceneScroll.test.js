import test from "node:test";
import assert from "node:assert/strict";
import { damp, smoothstep, sectionProgress } from "../3d/sceneScroll.js";

test("smoothstep is 0 below the range, 1 above it and eased in between", () => {
  assert.equal(smoothstep(0.2, 0.8, 0), 0);
  assert.equal(smoothstep(0.2, 0.8, 1), 1);
  assert.ok(Math.abs(smoothstep(0.2, 0.8, 0.5) - 0.5) < 1e-9);
  const quarter = smoothstep(0, 1, 0.25);
  assert.ok(quarter > 0 && quarter < 0.25, "ease-in: slower than linear at the start");
});

test("damp moves toward the target without overshooting and is frame-rate independent", () => {
  const once = damp(0, 1, 5, 0.1);
  assert.ok(once > 0 && once < 1);
  const twoHalfSteps = damp(damp(0, 1, 5, 0.05), 1, 5, 0.05);
  assert.ok(Math.abs(once - twoHalfSteps) < 1e-9);
  assert.equal(damp(0.7, 0.7, 5, 0.1), 0.7);
});

test("sectionProgress is 0 without a browser or element", () => {
  assert.equal(sectionProgress(null), 0);
  assert.equal(sectionProgress({ getBoundingClientRect: () => ({ top: 0, height: 100 }) }), 0);
});
