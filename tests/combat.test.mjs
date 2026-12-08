import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeDirection,
  isTargetInMeleeArc,
  getProjectileSubsteps,
  isProjectileHit,
} from "../game/combat.js";

test("attack direction is normalized and zero direction uses the default", () => {
  assert.deepEqual(normalizeDirection({ x: 3, y: 4 }), { x: 0.6, y: 0.8 });
  assert.deepEqual(normalizeDirection({ x: 0, y: 0 }), { x: 0, y: 1 });
});

test("melee arc accepts targets in front and rejects targets behind", () => {
  const args = {
    origin: { x: 0, y: 0 },
    target: { x: 1, y: 0, radius: 0.22 },
    direction: { x: 1, y: 0 },
    range: 1.18,
  };
  assert.equal(isTargetInMeleeArc(args), true);
  assert.equal(isTargetInMeleeArc({
    ...args,
    target: { x: -0.5, y: 0, radius: 0.22 },
  }), false);
});

test("melee reach includes target body radius and angular overlap", () => {
  const base = {
    origin: { x: 0, y: 0 },
    direction: { x: 1, y: 0 },
    range: 1.18,
  };
  assert.equal(isTargetInMeleeArc({
    ...base,
    target: { x: 1.35, y: 0, radius: 0.22 },
  }), true);
  assert.equal(isTargetInMeleeArc({
    ...base,
    target: { x: 0.9, y: 0.62, radius: 0.22 },
  }), true);
});

test("projectile substeps limit travel distance per collision check", () => {
  assert.equal(getProjectileSubsteps(16.875, 0, 1 / 30), 5);
  assert.equal(getProjectileSubsteps(0, 0, 1 / 30), 1);
});

test("projectile hit uses target radius plus collision padding", () => {
  const projectile = { x: 1, y: 1 };
  assert.equal(isProjectileHit(projectile, { x: 1.3, y: 1, radius: 0.22 }), true);
  assert.equal(isProjectileHit(projectile, { x: 1.36, y: 1, radius: 0.22 }), false);
});
