import test from "node:test";
import assert from "node:assert/strict";
import { getDungeonWallCells, getDungeonWallOcclusionAlpha } from "../game/dungeon-renderer.js";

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


test("front walls become transparent for any live entity occupying their tile", () => {
  const wall = getDungeonWallCells(room, "front")[0];
  assert.equal(getDungeonWallOcclusionAlpha(wall, [{ x: wall.x + 0.5, y: wall.y + 0.5 }]), 0.28);
  assert.equal(getDungeonWallOcclusionAlpha(wall, [{ x: wall.x + 0.5, y: wall.y + 0.5, alive: false }]), 1);
  assert.equal(getDungeonWallOcclusionAlpha(wall, [{ x: wall.x + 2, y: wall.y + 2 }]), 1);
});

test("front wall occlusion fades the covered segment and two neighbors along its edge", () => {
  const wall = { x: 2, y: 2, layer: "front", sides: ["x"] };
  for (const entity of [
    { x: 2.5, y: 1.5 },
    { x: 2.5, y: 2.5 },
    { x: 2.5, y: 3.5 }
  ]) assert.equal(getDungeonWallOcclusionAlpha(wall, [entity]), 0.28);
  assert.equal(getDungeonWallOcclusionAlpha(wall, [{ x: 2.5, y: 4.5 }]), 1);
});

test("back walls are never faded by entity overlap", () => {
  const wall = getDungeonWallCells(room, "back")[0];
  assert.equal(getDungeonWallOcclusionAlpha(wall, [{ x: wall.x + 0.5, y: wall.y + 0.5 }]), 1);
});


test("front-all mode uses near-wall sprites on every exposed side", () => {
  const walls = getDungeonWallCells(room, "front-all");
  assert.ok(walls.length > 0);
  assert.ok(walls.every(wall => wall.layer === "front" && wall.sprite.startsWith("wall_low_")));
  const exposedSides = new Set(walls.flatMap(wall => wall.sides));
  assert.ok(exposedSides.has("x"));
  assert.ok(exposedSides.has("y"));
});
