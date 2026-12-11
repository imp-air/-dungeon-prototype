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
  assert.equal(DUNGEON_WALL_COLLISION_MARGIN, 0.12);
  assert.equal(isPositionBlocked(room, 1.7, 1.5, 0.24), true);
  assert.equal(isPositionBlocked(room, 1.5, 1.5, 0.24), false);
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
