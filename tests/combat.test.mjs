import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeDirection,
  isTargetInMeleeArc,
  getProjectileSubsteps,
  isProjectileHit,
  updateProjectiles,
  resolveMeleeTargets,
} from "../game/combat.js";

test("attack direction is normalized and zero direction stays zero", () => {
  assert.deepEqual(normalizeDirection({ x: 3, y: 4 }), { x: 0.6, y: 0.8 });
  assert.deepEqual(normalizeDirection({ x: 0, y: 0 }), { x: 0, y: 0 });
});

test("melee arc accepts targets in front and rejects targets behind", () => {
  const args = {
    origin: { x: 0, y: 0 },
    target: { x: 1, y: 0, radius: 0.22, alive: true },
    direction: { x: 1, y: 0 },
    range: 1.18,
  };
  assert.equal(isTargetInMeleeArc(args), true);
  assert.equal(isTargetInMeleeArc({
    ...args,
    target: { x: -0.5, y: 0, radius: 0.22, alive: true },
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

test("projectile runtime advances, hits once, expires and removes dead targets", () => {
  const target = { x: 0.5, y: 0, radius: 0.22, alive: true };
  const projectile = { x: 0, y: 0, vx: 16.875, vy: 0, damage: 16, life: 1 };
  const hits = [];
  let cleanupCalls = 0;
  const remaining = updateProjectiles({
    projectiles: [projectile],
    delta: 1 / 30,
    isBlocked: () => false,
    targets: [target],
    onHit: (entity, damage) => { hits.push([entity, damage]); entity.alive = false; },
    removeDeadTargets: () => cleanupCalls++,
  });
  assert.equal(hits.length, 1);
  assert.equal(hits[0][1], 16);
  assert.equal(remaining.length, 0);
  assert.equal(cleanupCalls, 1);
});

test("projectile runtime stops at walls and expires without hitting", () => {
  const target = { x: 2, y: 0, radius: 0.22, alive: true };
  const projectile = { x: 0, y: 0, vx: 16.875, vy: 0, damage: 16, life: 1 };
  const remaining = updateProjectiles({
    projectiles: [projectile],
    delta: 1 / 30,
    isBlocked: (x) => x >= 0.2,
    targets: [target],
    onHit: () => assert.fail("Wall-blocked projectile must not hit"),
  });
  assert.equal(remaining.length, 0);
});

test("melee runtime damages each target once and applies directional knockback", () => {
  const first = { x: 1, y: 0, radius: 0.22, alive: true };
  const second = { x: -1, y: 0, radius: 0.22, alive: true };
  const hitTargets = new Set();
  const hits = [];
  const pushes = [];
  const args = {
    origin: { x: 0, y: 0 },
    direction: { x: 1, y: 0 },
    targets: [first, second],
    range: 1.18,
    damage: 24,
    hitTargets,
    onHit: (target, damage) => hits.push([target, damage]),
    onKnockback: (...values) => pushes.push(values),
  };
  assert.equal(resolveMeleeTargets(args), 1);
  assert.equal(resolveMeleeTargets(args), 0);
  assert.equal(hits.length, 1);
  assert.equal(hits[0][1], 24);
  assert.deepEqual(pushes, [[first, 1, 0, 0.32]]);
});


test("explosive projectiles invoke one blast callback on enemy or wall impact", () => {
  const target = { x: 0.5, y: 0, radius: 0.22, alive: true };
  const projectile = { x: 0, y: 0, vx: 16.875, vy: 0, damage: 18, explosionRadius: 1.2, life: 1 };
  const impacts = [];
  updateProjectiles({
    projectiles: [projectile], delta: 1 / 30, isBlocked: () => false,
    targets: [target], onHit: () => assert.fail("Explosion callback should own explosive impact"),
    onExplode: (shot, hit) => impacts.push([shot, hit]),
  });
  assert.equal(impacts.length, 1);
  assert.equal(impacts[0][1], target);

  const wallShot = { x: 0, y: 0, vx: 16.875, vy: 0, damage: 18, explosionRadius: 1.2, life: 1 };
  const wallImpacts = [];
  updateProjectiles({
    projectiles: [wallShot], delta: 1 / 30, isBlocked: x => x >= 0.12,
    targets: [target], onHit: () => assert.fail("Wall impact must not direct-hit a target"),
    onExplode: (shot, hit) => wallImpacts.push([shot, hit]),
  });
  assert.equal(wallImpacts.length, 1);
  assert.equal(wallImpacts[0][1], null);
});
