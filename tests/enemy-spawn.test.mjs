import test from "node:test";
import assert from "node:assert/strict";
import { createEnemySpawnPlan } from "../game/enemy-spawn.js";

const rooms = [
  { x: 1, y: 1, w: 6, h: 6, cx: 3.5, cy: 3.5 },
  { x: 12, y: 12, w: 8, h: 8, cx: 15.5, cy: 15.5 },
  { x: 30, y: 30, w: 6, h: 6, cx: 32.5, cy: 32.5 },
];

test("enemy spawn plan scales by floor and creates stable identities", () => {
  const plan = createEnemySpawnPlan({
    rooms,
    floorExit: { x: 2, y: 2 },
    player: { x: 3, y: 3 },
    floorLevel: 2,
  });
  assert.equal(plan.length, 10);
  assert.equal(plan[0].id, "enemy-2-0");
  assert.equal(plan[9].id, "enemy-2-9");
  assert.equal(plan[0].maxHealth, 45);
  assert.ok(plan[0].patrolPoints.length >= 2);
});

test("enemy spawn plan skips rooms too close to player or exit", () => {
  const plan = createEnemySpawnPlan({
    rooms: [rooms[0]],
    floorExit: { x: 2, y: 2 },
    player: { x: 3, y: 3 },
  });
  assert.deepEqual(plan, []);
});

test("spawn planner skips rooms when every candidate is blocked", () => {
  const plan = createEnemySpawnPlan({
    rooms,
    floorExit: { x: 2, y: 2 },
    player: { x: 3, y: 3 },
    floorLevel: 1,
    isBlocked: () => true,
  });
  assert.deepEqual(plan, []);
});

test("spawn planner rejects invalid floor and missing inputs", () => {
  assert.throws(() => createEnemySpawnPlan({ rooms, floorExit: {}, player: {}, floorLevel: 0 }), /positive integer/);
  assert.throws(() => createEnemySpawnPlan({}), /requires rooms/);
});

test("regression: blocked preferred room -> enemy patrols only its actual spawn room, on walkable points", () => {
  const A = { x: 12, y: 12, w: 8, h: 8, cx: 15.5, cy: 15.5 };
  const B = { x: 30, y: 30, w: 8, h: 8, cx: 33.5, cy: 33.5 };
  const inRoom = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  const isBlocked = (x, y) => inRoom({ x, y }, A) || (Math.abs(x - (B.x + 1.5)) < 0.6 && Math.abs(y - (B.y + 1.5)) < 0.6);
  const plan = createEnemySpawnPlan({
    rooms: [A, B], floorExit: { x: 2, y: 2 }, player: { x: 3, y: 3 }, floorLevel: 1, isBlocked,
  });
  assert.ok(plan.length > 0);
  for (const enemy of plan) {
    assert.ok(inRoom(enemy, B) && !inRoom(enemy, A), enemy.id + " must spawn in room B");
    assert.ok(enemy.patrolPoints.length >= 1);
    for (const point of enemy.patrolPoints) {
      assert.ok(inRoom(point, B), enemy.id + " patrol point outside spawn room");
      assert.ok(!isBlocked(point.x, point.y), enemy.id + " patrol point not walkable");
    }
  }
});
