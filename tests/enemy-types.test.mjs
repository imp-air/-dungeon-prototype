import test from "node:test";
import assert from "node:assert/strict";
import { ENEMY_TYPES, getEnemyType, chooseEnemyKind } from "../game/enemy-types.js";
import { createEnemySpawnPlan } from "../game/enemy-spawn.js";

test("registry defines melee, ranged and tank archetypes with distinct roles", () => {
  const stalker = getEnemyType("dungeon-stalker");
  const archer = getEnemyType("dungeon-archer");
  const brute = getEnemyType("dungeon-brute");
  assert.equal(stalker.behavior, "melee");
  assert.equal(archer.behavior, "ranged");
  assert.equal(brute.behavior, "melee");
  assert.ok(archer.maxHealth < stalker.maxHealth && stalker.maxHealth < brute.maxHealth);
  assert.ok(brute.ai.chaseSpeed < stalker.ai.chaseSpeed, "tank is slower");
  assert.ok(brute.ai.attackWindup > 0 && stalker.ai.attackWindup === 0, "only the tank telegraphs a melee swing");
  assert.ok(brute.knockbackResist > 0 && stalker.knockbackResist === 0);
  assert.ok(archer.ai.minRange < archer.ai.maxRange);
  assert.ok(Object.isFrozen(ENEMY_TYPES) && Object.isFrozen(brute) && Object.isFrozen(brute.ai));
});

test("unknown kinds have no archetype so legacy enemies keep their defaults", () => {
  assert.equal(getEnemyType("enemy"), null);
  assert.equal(getEnemyType("camp_guard"), null);
  assert.equal(getEnemyType("toString"), null, "prototype keys must not resolve");
});

test("enemy composition is deterministic and validated", () => {
  assert.equal(chooseEnemyKind(0, 1), "dungeon-stalker");
  assert.equal(chooseEnemyKind(3, 2), chooseEnemyKind(3, 2));
  const floorOne = Array.from({ length: 8 }, (_, i) => chooseEnemyKind(i, 1));
  assert.deepEqual(new Set(floorOne), new Set(["dungeon-stalker", "dungeon-archer", "dungeon-brute"]));
  assert.equal(floorOne.filter(kind => kind === "dungeon-brute").length, 1, "floor 1 has a single tank");
  assert.throws(() => chooseEnemyKind(-1, 1), RangeError);
  assert.throws(() => chooseEnemyKind(0, 0), RangeError);
});

test("spawn plan carries archetype stats, kind and experience for every enemy", () => {
  const rooms = [
    { x: 12, y: 12, w: 10, h: 10, cx: 16, cy: 16 },
    { x: 30, y: 30, w: 10, h: 10, cx: 34, cy: 34 },
    { x: 12, y: 30, w: 10, h: 10, cx: 16, cy: 34 },
  ];
  const plan = createEnemySpawnPlan({ rooms, floorExit: { x: 2, y: 2 }, player: { x: 3, y: 3 }, floorLevel: 1 });
  assert.equal(plan.length, 8);
  for (const spawn of plan) {
    const type = getEnemyType(spawn.kind);
    assert.ok(type, spawn.kind);
    assert.equal(spawn.maxHealth, type.maxHealth);
    assert.equal(spawn.radius, type.radius);
    assert.equal(spawn.experienceReward, type.experience);
  }
  assert.ok(plan.some(spawn => spawn.kind === "dungeon-archer"));
  assert.ok(plan.some(spawn => spawn.kind === "dungeon-brute"));
  // Larger bodies must not overlap their neighbours.
  for (let i = 0; i < plan.length; i++) for (let j = i + 1; j < plan.length; j++) {
    assert.ok(Math.hypot(plan[i].x - plan[j].x, plan[i].y - plan[j].y) >= plan[i].radius + plan[j].radius);
  }
});


test("fallback spawn patrol points come from the room that supplied the spawn", () => {
  const rooms = [
    { x: 10, y: 10, w: 6, h: 6, cx: 12, cy: 12 },
    { x: 30, y: 30, w: 6, h: 6, cx: 32, cy: 32 },
  ];
  const blockedRoom = (x, y) => x < 20;
  const plan = createEnemySpawnPlan({
    rooms, floorExit: { x: 2, y: 2 }, player: { x: 3, y: 3 }, floorLevel: 1, isBlocked: blockedRoom,
  });
  assert.ok(plan.length > 0);
  assert.ok(plan[0].x >= 30 && plan[0].y >= 30, "spawn should use the fallback room");
  assert.ok(plan[0].patrolPoints.every(point => point.x >= 30 && point.y >= 30),
    "patrol route should stay in the room that supplied the spawn");
});
