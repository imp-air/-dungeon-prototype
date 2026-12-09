import test from "node:test";
import assert from "node:assert/strict";
import { createTavernWorld, TAVERN_BOARD, TAVERN_OBSTACLES, TAVERN_SPAWN, TAVERN_SIZE } from "../game/tavern-layout.js";

function blocked(x, y) {
  if (!createTavernWorld()[Math.floor(y)]?.[Math.floor(x)]) return true;
  return TAVERN_OBSTACLES.some(o => Math.hypot(x - o.x, y - o.y) < o.r + 0.24);
}

test("tavern has a southern entrance and an enclosed walkable interior", () => {
  const world = createTavernWorld();
  assert.equal(world.length, TAVERN_SIZE);
  assert.equal(world[17][8], 1);
  assert.equal(world[17][9], 1);
  assert.equal(world[17][7], 0);
  assert.equal(world[8][8], 1);
});

test("tavern entrance, spawn and notice board are reachable without crossing furniture", () => {
  const start = { x: 8.5, y: 16.5 };
  const target = { x: Math.floor(TAVERN_BOARD.x), y: Math.floor(TAVERN_BOARD.y) };
  const queue = [start], visited = new Set([start.x + "," + start.y]);
  let found = false;
  while (queue.length) {
    const p = queue.shift();
    if (Math.abs(p.x - target.x) <= 1 && Math.abs(p.y - target.y) <= 1) { found = true; break; }
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = p.x + dx, y = p.y + dy, key = x + "," + y;
      if (x < 1 || y < 1 || x > 16 || y > 16 || visited.has(key) || blocked(x + 0.5, y + 0.5)) continue;
      visited.add(key); queue.push({ x, y });
    }
  }
  assert.equal(found, true, "the board should be reachable from the entrance");
  assert.equal(blocked(TAVERN_SPAWN.x, TAVERN_SPAWN.y), false);
});
