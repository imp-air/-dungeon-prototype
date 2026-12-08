import test from "node:test";
import assert from "node:assert/strict";
import { Entity } from "../entities.js";
import { applyDamage, applyHealing } from "../game/damage.js";

test("damage reports actual health loss and triggers death exactly once", () => {
  const target = new Entity({ maxHealth: 10 });
  const deaths = [];
  assert.deepEqual(applyDamage(target, 4, { onDeath: entity => deaths.push(entity) }), { applied: 4, killed: false });
  assert.deepEqual(applyDamage(target, 20, { onDeath: entity => deaths.push(entity) }), { applied: 6, killed: true });
  assert.deepEqual(deaths, [target]);
  assert.deepEqual(applyDamage(target, 5, { onDeath: entity => deaths.push(entity) }), { applied: 0, killed: false });
  assert.equal(deaths.length, 1);
});

test("damage rejects invalid targets and amounts", () => {
  assert.throws(() => applyDamage({}, 1), /takeDamage/);
  assert.throws(() => applyDamage(new Entity(), -1), /non-negative/);
  assert.throws(() => applyDamage(new Entity(), Infinity), /non-negative/);
});

test("healing is clamped by entity health and does not revive dead entities", () => {
  const target = new Entity({ maxHealth: 10 });
  applyDamage(target, 6);
  assert.equal(applyHealing(target, 20), 6);
  assert.equal(target.health, 10);
  applyDamage(target, 10);
  assert.equal(applyHealing(target, 5), 0);
  assert.equal(target.health, 0);
});

test("healing rejects invalid targets and amounts", () => {
  assert.throws(() => applyHealing({}, 1), /heal/);
  assert.throws(() => applyHealing(new Entity(), -1), /non-negative/);
  assert.throws(() => applyHealing(new Entity(), NaN), /non-negative/);
});
