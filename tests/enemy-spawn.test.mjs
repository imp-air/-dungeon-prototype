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
  assert.equal(plan[0].patrolPoints.length, 2);
});

test("enemy spawn plan skips rooms too close to player or exit", () => {
  const plan = createEnemySpawnPlan({
    rooms: [rooms[0]],
    floorExit: { x: 2, y: 2 },
    player: { x: 3, y: 3 },
  });
  assert.deepEqual(plan, []);
});

test("blocked spawn positions fall back to room centre", () => {
  const plan = createEnemySpawnPlan({
    rooms,
    floorExit: { x: 2, y: 2 },
    player: { x: 3, y: 3 },
    floorLevel: 1,
    isBlocked: () => true,
  });
  assert.equal(plan.length, 8);
  assert.deepEqual({ x: plan[0].x, y: plan[0].y }, { x: 15.5, y: 15.5 });
});

test("spawn planner rejects invalid floor and missing inputs", () => {
  assert.throws(() => createEnemySpawnPlan({ rooms, floorExit: {}, player: {}, floorLevel: 0 }), /positive integer/);
  assert.throws(() => createEnemySpawnPlan({}), /requires rooms/);
});
