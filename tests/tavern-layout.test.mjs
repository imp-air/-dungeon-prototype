import test from "node:test";
import assert from "node:assert/strict";
import { createTavernWorld, TAVERN_BOARD, TAVERN_OBSTACLES, TAVERN_SPAWN, TAVERN_SIZE, TAVERN_DEPTH } from "../game/tavern-layout.js";

function blocked(x, y) {
  if (!createTavernWorld()[Math.floor(y)]?.[Math.floor(x)]) return true;
  return TAVERN_OBSTACLES.some(o => Math.hypot(x - o.x, y - o.y) < o.r + 0.24);
}

test("isometric tavern uses the 18x13 floor and leaves its west exit open", () => {
  const world = createTavernWorld();
  assert.equal(world.length, TAVERN_DEPTH);
  assert.equal(world[0].length, TAVERN_SIZE);
  assert.equal(world[10][0], 1);
  assert.equal(world[11][0], 1);
  assert.equal(world[11][8], 1, "the former front-wall row becomes walkable");
  assert.equal(world[12][8], 0, "the front wall boundary moves one cell outward");
  assert.equal(world[9][0], 0);
  assert.equal(world[10][1], 1);
  assert.equal(world[10][17], 0);
  assert.equal(world[6][8], 1);
});

test("tavern spawn is walkable and the notice board is reachable", () => {
  assert.equal(blocked(TAVERN_SPAWN.x, TAVERN_SPAWN.y), false);
  const start = { x: Math.floor(TAVERN_SPAWN.x), y: Math.floor(TAVERN_SPAWN.y) };
  const target = { x: Math.floor(TAVERN_BOARD.x), y: Math.floor(TAVERN_BOARD.y) };
  const queue = [start], visited = new Set([start.x + "," + start.y]);
  let found = false;
  while (queue.length) {
    const p = queue.shift();
    if (Math.abs(p.x - target.x) <= 1 && Math.abs(p.y - target.y) <= 1) { found = true; break; }
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = p.x + dx, y = p.y + dy, key = x + "," + y;
      if (x < 0 || y < 0 || x >= TAVERN_SIZE || y >= TAVERN_DEPTH || visited.has(key) || blocked(x + 0.5, y + 0.5)) continue;
      visited.add(key); queue.push({ x, y });
    }
  }
  assert.equal(found, true, "the notice board should be reachable from the new spawn");
});
