import test from "node:test";
import assert from "node:assert/strict";
import { getDungeonWallCells } from "../game/dungeon-renderer.js";

const room = [
  [0, 0, 0, 0, 0],
  [0, 1, 1, 1, 0],
  [0, 1, 1, 1, 0],
  [0, 1, 1, 1, 0],
  [0, 0, 0, 0, 0]
];

test("dungeon walls are generated only along exposed walkable cells", () => {
  const back = getDungeonWallCells(room, "back");
  const front = getDungeonWallCells(room, "front");
  assert.equal(back.length, 5);
  assert.equal(front.length, 5);
  for (const wall of [...back, ...front]) {
    assert.equal(room[wall.y][wall.x], 1);
    assert.ok(["back", "front"].includes(wall.layer));
    assert.ok(wall.sprite.startsWith(wall.layer === "back" ? "wall_" : "wall_low_"));
  }
});

test("dungeon wall layers are stable and sorted back-to-front", () => {
  for (const layer of ["back", "front"]) {
    const first = getDungeonWallCells(room, layer);
    assert.deepEqual(first, getDungeonWallCells(room, layer));
    for (let i = 1; i < first.length; i++) {
      const previousDepth = first[i - 1].x + first[i - 1].y;
      const currentDepth = first[i].x + first[i].y;
      assert.ok(currentDepth >= previousDepth);
    }
  }
});

test("interior floor cells do not receive wall sprites", () => {
  const back = getDungeonWallCells(room, "back");
  const front = getDungeonWallCells(room, "front");
  assert.equal(back.some(wall => wall.x === 2 && wall.y === 2), false);
  assert.equal(front.some(wall => wall.x === 2 && wall.y === 2), false);
});
