import test from "node:test";
import assert from "node:assert/strict";
import { isPositionBlocked, DUNGEON_WALL_COLLISION_MARGIN, TAVERN_BOUNDARY_CLEARANCE } from "../game/collision.js";
import { createTavernWorld, createTavernCollisionWorld, TAVERN_SPAWN } from "../game/tavern-layout.js";
import { moveWithCollision } from "../game/movement.js";

const room = Array.from({ length: 7 }, (_, y) =>
  Array.from({ length: 7 }, (_, x) => x >= 1 && x <= 5 && y >= 1 && y <= 5 ? 1 : 0)
);

test("wall collision uses the lower base footprint of the upper wall sprites", () => {
  assert.equal(DUNGEON_WALL_COLLISION_MARGIN, 0.05);
  // Upper/left wall base is inset from the grid seam by the sprite anchor.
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


test("tavern-style grid does not inherit dungeon wall sprite footprints", () => {
  // A walkable cell beside the left perimeter is valid in a non-dungeon
  // scene; its decorative/cutaway wall has no dungeon sprite-base collision.
  assert.equal(isPositionBlocked(room, 2.6, 3.5, 0.24, [], true), true);
  assert.equal(isPositionBlocked(room, 2.6, 3.5, 0.24, [], false), false);
});


test("tavern player can approach the outer floor edge more closely", () => {
  const tavern = createTavernCollisionWorld();
  assert.equal(TAVERN_BOUNDARY_CLEARANCE, 0.02);
  // The visual wall row remains at y=11, but the collision wall is now at y=13.
  assert.equal(isPositionBlocked(tavern, 2.5, 11.82, 0.24, [], false, TAVERN_BOUNDARY_CLEARANCE), false);
  assert.equal(isPositionBlocked(tavern, 2.5, 12.92, 0.24, [], false, TAVERN_BOUNDARY_CLEARANCE), false);
  assert.equal(isPositionBlocked(tavern, 2.5, 12.99, 0.24, [], false, TAVERN_BOUNDARY_CLEARANCE), true);
});

test("tavern furniture keeps the full actor collision radius", () => {
  const tavern = createTavernWorld();
  const obstacle = [{ x: 2.5, y: 10.5, r: 0.2 }];
  assert.equal(isPositionBlocked(tavern, 2.5, 10.82, 0.24, obstacle, false, TAVERN_BOUNDARY_CLEARANCE), true);
});


test("tavern movement reaches the visible front floor edge without crossing it", () => {
  const tavern = createTavernCollisionWorld();
  const player = { ...TAVERN_SPAWN, radius: 0.24 };
  const moved = moveWithCollision(
    player,
    0,
    3,
    (x, y, radius) => isPositionBlocked(
      tavern, x, y, radius, [], false, TAVERN_BOUNDARY_CLEARANCE
    ),
    0.01
  );
  assert.ok(moved.y > 12.9, `player should approach the shifted front boundary; got y=${moved.y}`);
  assert.ok(moved.y < 13, `player must remain inside the shifted collision boundary; got y=${moved.y}`);
});
