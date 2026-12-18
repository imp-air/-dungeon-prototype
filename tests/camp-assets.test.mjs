import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createCampAssetRenderer } from "../game/camp-renderer.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(await readFile(resolve(root, "assets/camp_iso.json"), "utf8"));

test("camp manifest describes a 20x14 isometric location", () => {
  assert.equal(manifest.projection, "isometric 2:1");
  assert.deepEqual(manifest.map.tiles, [20, 14]);
  assert.deepEqual(manifest.sceneCanvas.size, [2296, 1611]);
});

test("camp layouts exist for every supported party size and reference known sprites", () => {
  const spriteNames = new Set(Object.values(manifest.sprites).map(sprite => sprite.name));
  for (let count = 1; count <= 8; count++) {
    assert.ok(Array.isArray(manifest.layouts[String(count)]), `missing layout for ${count} players`);
    for (const placement of manifest.layouts[String(count)]) {
      assert.ok(spriteNames.has(placement.sprite), `unknown sprite ${placement.sprite} in layout ${count}`);
    }
  }
});

test("all manifest sprite files are present", async () => {
  for (const sprite of Object.values(manifest.sprites)) {
    await access(resolve(root, sprite.file));
  }
});

test("camp entry and exit triggers stay inside the map", () => {
  const [width, height] = manifest.map.tiles;
  const tiles = [
    ...manifest.triggers.dungeon.tiles,
    ...manifest.triggers.exitToTavern.tiles,
    ...manifest.triggers.returnFromDungeon,
    ...manifest.triggers.partySpawn
  ];
  for (const [x, y] of tiles) {
    assert.ok(x >= 0 && x < width && y >= 0 && y < height, `trigger outside map: ${x},${y}`);
  }
});

test("camp renderer imports and safely falls back before assets load", () => {
  const renderer = createCampAssetRenderer();
  assert.equal(renderer.ready, false);
  assert.equal(renderer.draw({}, { screenPoint: () => ({ x: 0, y: 0 }) }), false);
  assert.deepEqual(renderer.getObstacles(), []);
});
