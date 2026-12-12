import test from "node:test";
import assert from "node:assert/strict";
import { isPositionBlocked, DUNGEON_WALL_COLLISION_MARGIN } from "../game/collision.js";

const room = [
  [0, 0, 0, 0, 0],
  [0, 1, 1, 1, 0],
  [0, 1, 1, 1, 0],
  [0, 1, 1, 1, 0],
  [0, 0, 0, 0, 0]
];

test("front wall collision margin stops actors before the visible wall edge", () => {
  assert.equal(DUNGEON_WALL_COLLISION_MARGIN, 0.20);
  assert.equal(isPositionBlocked(room, 3.7, 1.5, 0.24), true);
  assert.equal(isPositionBlocked(room, 3.35, 1.5, 0.22), false);
});

test("expanded wall buffer prevents the player from visually climbing the wall edge", () => {
  assert.equal(isPositionBlocked(room, 3.6, 1.5, 0.22), true);
  assert.equal(isPositionBlocked(room, 3.35, 1.5, 0.22), false);
});

test("back wall seam blocks entry from the far sides of the room", () => {
  assert.equal(isPositionBlocked(room, 2.5, 1.35, 0.22), true);
  assert.equal(isPositionBlocked(room, 1.35, 2.5, 0.22), true);
  assert.equal(isPositionBlocked(room, 2.5, 1.55, 0.22), false);
  assert.equal(isPositionBlocked(room, 1.55, 2.5, 0.22), false);
});

test("wall collision margin does not block the center of a room", () => {
  assert.equal(isPositionBlocked(room, 2.5, 2.5, 0.24), false);
});

test("an opening between walkable cells remains passable", () => {
  const corridor = [
    [0, 0, 0, 0, 0],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0]
  ];
  assert.equal(isPositionBlocked(corridor, 2.5, 2.5, 0.24), false);
});
