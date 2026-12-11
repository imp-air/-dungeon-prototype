import test from "node:test";
import assert from "node:assert/strict";
import { partitionTavernObjectLayers } from "../game/tavern-renderer.js";

test("tavern object layers are split around the player by manifest footprint depth", () => {
  const layers = [
    { name: "back-table", footprint: [2, 2, 4, 4] },
    { name: "front-table", footprint: [7, 7, 9, 9] },
    { name: "no-footprint" }
  ];
  const result = partitionTavernObjectLayers(layers, 5, 5);
  assert.deepEqual(result.behind.map(layer => layer.name), ["back-table"]);
  assert.deepEqual(result.inFront.map(layer => layer.name), ["front-table", "no-footprint"]);
});

test("tavern object layer order is preserved within each depth partition", () => {
  const layers = [
    { name: "a", footprint: [0, 0, 1, 1] },
    { name: "b", footprint: [4, 4, 5, 5] },
    { name: "c", footprint: [1, 1, 2, 2] }
  ];
  const result = partitionTavernObjectLayers(layers, 4, 4);
  assert.deepEqual(result.behind.map(layer => layer.name), ["a", "c"]);
  assert.deepEqual(result.inFront.map(layer => layer.name), ["b"]);
});
