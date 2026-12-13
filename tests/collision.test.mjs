import test from "node:test";
import assert from "node:assert/strict";
import { isPositionBlocked, DUNGEON_WALL_COLLISION_MARGIN } from "../game/collision.js";
import { createTavernWorld, TAVERN_OBSTACLES, TAVERN_SPAWN } from "../game/tavern-layout.js";
import { moveWithCollision } from "../game/movement.js";

const room = Array.from({ length: 7 }, (_, y) =>
  Array.from({ length: 7 }, (_, x) => x >= 1 && x <= 5 && y >= 1 && y <= 5 ? 1 : 0)
);

test("wall collision uses the lower base footprint of the upper wall sprites", () => {
  assert.equal(DUNGEON_WALL_COLLISION_MARGIN, 0.05);
  assert.equal(isPositionBlocked(room, 2.4, 3.5, 0.22), true);
  assert.equal(isPositionBlocked(room, 2.15, 3.5, 0.22), false);
  assert.equal(isPositionBlocked(room, 3.5, 2.4, 0.22), true);
  assert.equal(isPositionBlocked(room, 3.5, 2.15, 0.22), false);
});

test("front low wall collision preserves the visual underhang", () => {
  assert.equal(isPositionBlocked(room, 5.4, 3.5, 0.22), true);
  assert.equal(isPositionBlocked(room, 5.1, 3.5, 0.22), false);
  assert.equal(isPositionBlocked(room, 3.5, 5.4, 0.22), true);
  assert.equal(isPositionBlocked(room, 3.5, 5.1, 0.22), false);
});

test("wall base geometry leaves the central room walkable", () => {
  assert.equal(isPositionBlocked(room, 3.5, 3.5, 0.24), false);
});

test("a multi-cell corridor remains passable between wall bases", () => {
  const corridor = Array.from({ length: 7 }, (_, y) =>
    Array.from({ length: 7 }, (_, x) => x >= 1 && x <= 5 && y >= 1 && y <= 5 ? 1 : 0)
  );
  assert.equal(isPositionBlocked(corridor, 3.5, 3.5, 0.24), false);
  assert.equal(isPositionBlocked(corridor, 3.5, 4.5, 0.24), false);
});

test("ordinary solid obstacles still block actors", () => {
  assert.equal(isPositionBlocked(room, 3.5, 3.5, 0.24, [{ x: 3.5, y: 3.5, r: 0.3 }]), true);
});

test("tavern uses the same front and back wall-base collision as dungeon rooms", () => {
  const tavern = createTavernWorld();
  assert.equal(isPositionBlocked(tavern, 4.5, 10.5, 0.24, [], true), true);
  assert.equal(isPositionBlocked(tavern, 4.5, 10.1, 0.24, [], true), false);
  assert.equal(isPositionBlocked(tavern, 2.5, 5.5, 0.24, [], true), true);
  assert.equal(isPositionBlocked(tavern, 2.9, 5.5, 0.24, [], true), false);
});

test("tavern spawn is walkable with the shared wall-base collision enabled", () => {
  const tavern = createTavernWorld();
  assert.equal(isPositionBlocked(tavern, TAVERN_SPAWN.x, TAVERN_SPAWN.y, 0.24, TAVERN_OBSTACLES, true), false);
});

test("tavern movement stops at the front wall base, not at an invisible shifted boundary", () => {
  const tavern = createTavernWorld();
  const player = { ...TAVERN_SPAWN, radius: 0.24 };
  const moved = moveWithCollision(
    player,
    0,
    3,
    (x, y, radius) => isPositionBlocked(tavern, x, y, radius, [], true),
    0.01
  );
  assert.ok(moved.y > 10.15 && moved.y < 10.3, `player should stop at the front wall base; got y=${moved.y}`);
});

test("tavern furniture keeps the full actor collision radius", () => {
  const tavern = createTavernWorld();
  const obstacle = [{ x: 2.5, y: 10.5, r: 0.2 }];
  assert.equal(isPositionBlocked(tavern, 2.5, 10.82, 0.24, obstacle, true), true);
});
