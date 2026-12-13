import test from "node:test";
import assert from "node:assert/strict";
import { createAiTestArena, AI_TEST_ARENA_SIZE, AI_TEST_ARENA_SPAWN } from "../game/ai-test-arena.js";
import { isPositionBlocked } from "../game/collision.js";

test("AI test arena is a 40 by 40 room with a solid perimeter", () => {
  const arena = createAiTestArena();
  assert.equal(arena.size, 40);
  assert.equal(arena.world.length, AI_TEST_ARENA_SIZE);
  assert.ok(arena.world.every(row => row.length === AI_TEST_ARENA_SIZE));
  for (let i = 0; i < AI_TEST_ARENA_SIZE; i++) {
    assert.equal(arena.world[0][i], 0);
    assert.equal(arena.world[AI_TEST_ARENA_SIZE - 1][i], 0);
    assert.equal(arena.world[i][0], 0);
    assert.equal(arena.world[i][AI_TEST_ARENA_SIZE - 1], 0);
  }
});

test("spawn and all enemy patrol points are walkable", () => {
  const arena = createAiTestArena();
  assert.equal(isPositionBlocked(arena.world, AI_TEST_ARENA_SPAWN.x, AI_TEST_ARENA_SPAWN.y, 0.24, arena.obstacles, true), false);
  for (const enemy of arena.enemies) {
    assert.equal(isPositionBlocked(arena.world, enemy.x, enemy.y, 0.24, arena.obstacles, true), false, enemy.id);
    for (const point of enemy.patrolPoints) {
      assert.equal(isPositionBlocked(arena.world, point.x, point.y, 0.24, arena.obstacles, true), false, enemy.id);
    }
  }
});

test("arena contains cross walls, corner turns, corridor gates and varied furniture", () => {
  const arena = createAiTestArena();
  assert.equal(arena.world[12][12], 0, "horizontal arm of cross");
  assert.equal(arena.world[10][13], 0, "vertical arm of cross");
  assert.equal(arena.world[7][27], 0, "corner wall");
  assert.ok(arena.obstacles.some(item => item.kind === "table"));
  assert.ok(arena.obstacles.some(item => item.kind === "barrel"));
  assert.ok(arena.obstacles.some(item => item.kind === "pillar"));
  assert.ok(arena.obstacles.some(item => item.kind === "crate"));
});

test("arena provides separate patrol groups for solo and crowd tests", () => {
  const arena = createAiTestArena();
  assert.ok(arena.enemies.length >= 28);
  assert.ok(arena.enemies.some(enemy => enemy.id.includes("pack")));
  assert.ok(arena.enemies.every(enemy => enemy.patrolPoints.length >= 2));
  const swarm = arena.enemies.filter(enemy => enemy.id.startsWith("ai-test-swarm-"));
  assert.equal(swarm.length, 20);
  for (const enemy of swarm) {
    assert.equal(isPositionBlocked(arena.world, enemy.x, enemy.y, 0.28, arena.obstacles), false, enemy.id);
  }
});
