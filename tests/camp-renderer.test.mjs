import test from "node:test";
import assert from "node:assert/strict";
import { createCampAssetRenderer } from "../game/camp-renderer.js";

test("camp renderer is importable and exposes a safe loading fallback", () => {
  const renderer = createCampAssetRenderer();
  assert.equal(renderer.ready, false);
  assert.equal(renderer.draw({}, { screenPoint: () => ({ x: 0, y: 0 }) }), false);
  assert.deepEqual(renderer.getObstacles(), []);
});
