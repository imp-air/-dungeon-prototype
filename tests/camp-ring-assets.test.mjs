import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const manifest = JSON.parse(await readFile(resolve(root, "assets/camp_ring/camp_ring.json"), "utf8"));

test("camp forest ring has a 10-tile border around the 20x14 camp", () => {
  assert.deepEqual(manifest.mapTiles, [20, 14]);
  assert.equal(manifest.ringWidth, 10);
  assert.equal(manifest.groundCells.length, 1080);
  assert.equal(manifest.props.length, 931);
});

test("all forest-ring sprites and placements resolve to assets", async () => {
  const names = new Set(manifest.sprites.map(sprite => sprite.name));
  for (const sprite of manifest.sprites) {
    await access(resolve(root, sprite.file));
  }
  for (const [sprite] of manifest.props) {
    assert.ok(names.has(sprite), `unknown forest sprite: ${sprite}`);
  }
  for (const [, , sprite] of manifest.groundCells) {
    assert.ok(names.has(sprite), `unknown ground sprite: ${sprite}`);
  }
});
