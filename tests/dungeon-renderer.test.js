import test from "node:test";
import assert from "node:assert/strict";
import {
  DUNGEON_PROP_SPRITES,
  getDungeonFloorSpriteName,
  getDungeonSpriteRect
} from "../game/dungeon-renderer.js";

test("dungeon floor variation is deterministic and uses only supplied floor sprites", () => {
  const allowed = new Set([
    "floor_stone_a", "floor_stone_b", "floor_stone_big",
    "floor_cracked", "floor_mossy", "floor_dark"
  ]);
  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 20; x++) {
      const first = getDungeonFloorSpriteName(x, y);
      assert.equal(first, getDungeonFloorSpriteName(x, y));
      assert.ok(allowed.has(first));
    }
  }
});

test("dungeon sprite anchors are scaled consistently with TILE=32", () => {
  const sprite = { w: 128, h: 64, anchor: [64, 0] };
  assert.deepEqual(getDungeonSpriteRect(sprite, { x: 100, y: 80 }), {
    x: 68, y: 80, width: 64, height: 32
  });
});

test("generated obstacle types map to existing dungeon props", () => {
  assert.deepEqual(DUNGEON_PROP_SPRITES, {
    crate: "prop_crate",
    barrel: "prop_barrel",
    pillar: "prop_pillar"
  });
});
