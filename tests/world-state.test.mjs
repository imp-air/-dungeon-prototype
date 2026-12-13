import test from "node:test";
import assert from "node:assert/strict";
import { serializeWorldState, validateWorldState } from "../game/world-state.js";

const baseSnapshot = {
  world: [[0, 0, 0], [0, 1, 0], [0, 0, 0]],
  rooms: [],
  dungeonGate: { x: 1.5, y: 1.5 },
  floorExit: { x: 1.5, y: 1.5 },
  campGate: { x: 1.5, y: 1.5 },
  enemies: [],
};

test("AI test arena scene can be serialized for host world snapshots", () => {
  const snapshot = serializeWorldState({ ...baseSnapshot, sceneMode: "ai_test" });
  assert.equal(snapshot.sceneMode, "ai_test");
  assert.equal(validateWorldState(snapshot), true);
  assert.deepEqual(snapshot.world.explored, []);
  assert.deepEqual(snapshot.world.props, []);
});

test("unknown scene modes remain rejected", () => {
  assert.throws(
    () => serializeWorldState({ ...baseSnapshot, sceneMode: "unknown_scene" }),
    /invalid scene mode/
  );
});
