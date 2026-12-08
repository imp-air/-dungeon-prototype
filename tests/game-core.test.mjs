import test from "node:test";
import assert from "node:assert/strict";
import { generateDungeon } from "../game/dungeon-generator.js";
import { isPositionBlocked } from "../game/collision.js";
import { moveWithCollision } from "../game/movement.js";
import { serializePlayerState, validatePlayerState, applyPlayerState } from "../game/player-state.js";
import { LocalHostSession } from "../game/local-session.js";

test("dungeon generation is deterministic with an injected random source", () => {
  const sequence = Array.from({ length: 20000 }, (_, i) => ((i * 73) % 997) / 997);
  const makeRandom = () => {
    let index = 0;
    return () => sequence[index++ % sequence.length];
  };
  const first = generateDungeon({ random: makeRandom() });
  const second = generateDungeon({ random: makeRandom() });

  assert.deepEqual(first, second);
  assert.equal(first.world.length, 48);
  assert.equal(first.world.every(row => row.length === 48), true);
  assert.ok(first.rooms.length > 0);
});

test("collision checks distinguish walkable and blocked tiles", () => {
  const world = Array.from({ length: 5 }, () => Array(5).fill(1));
  world[2][2] = 0;

  assert.equal(isPositionBlocked(world, 1.5, 1.5, 0.2), false);
  assert.equal(isPositionBlocked(world, 2.5, 2.5, 0.2), true);
});

test("collision checks include circular scene obstacles", () => {
  const world = Array.from({ length: 5 }, () => Array(5).fill(1));
  const obstacles = [{ x: 2, y: 2, r: 0.5 }];

  assert.equal(isPositionBlocked(world, 2.8, 2, 0.2, obstacles), false);
  assert.equal(isPositionBlocked(world, 2.6, 2, 0.2, obstacles), true);
});

test("movement preserves free movement and entity radius", () => {
  const entity = { x: 1, y: 1, radius: 0.2 };
  const next = moveWithCollision(entity, 1, 0.5, () => false);

  assert.ok(Math.abs(next.x - 2) < 1e-10);
  assert.ok(Math.abs(next.y - 1.5) < 1e-10);
  assert.deepEqual(entity, { x: 1, y: 1, radius: 0.2 });
});

test("movement slides along a blocked axis instead of stopping completely", () => {
  const entity = { x: 1, y: 1, radius: 0.2 };
  const next = moveWithCollision(
    entity,
    1,
    1,
    (x, y) => x > 1.5
  );

  assert.ok(next.x <= 1.5);
  assert.ok(next.y > 1.5);
});

test("movement subdivides long displacements to avoid tunnelling", () => {
  const entity = { x: 0, y: 0, radius: 0.1 };
  let collisionChecks = 0;
  const next = moveWithCollision(entity, 2, 0, () => {
    collisionChecks++;
    return false;
  }, 0.1);

  assert.ok(Math.abs(next.x - 2) < 1e-10);
  assert.ok(collisionChecks >= 40);
});


test("player state serializes only versioned plain gameplay fields", () => {
  const entity = {
    x: 2.5, y: 3.5, health: 75, maxHealth: 100, radius: 0.24,
    alive: true, faction: "player", kind: "player", hitFlash: 0.1,
    canvas: {},
  };
  const state = serializePlayerState(entity, { id: "local-player" });

  assert.deepEqual(state, {
    schemaVersion: 1, id: "local-player", x: 2.5, y: 3.5,
    health: 75, maxHealth: 100, radius: 0.24,
    alive: true, faction: "player", kind: "player",
  });
  assert.equal(validatePlayerState(state), true);
  assert.equal("hitFlash" in state, false);
  assert.equal("canvas" in state, false);
});

test("player state rejects unsupported versions and invalid values", () => {
  const state = serializePlayerState({
    x: 1, y: 1, health: 100, maxHealth: 100, radius: 0.2,
    alive: true, faction: "player", kind: "player",
  });
  assert.throws(() => validatePlayerState({ ...state, schemaVersion: 99 }), /schema version/);
  assert.throws(() => validatePlayerState({ ...state, x: Infinity }), /finite/);
  assert.throws(() => validatePlayerState({ ...state, health: 101 }), /invalid health/);
});

test("player state can be applied to a runtime entity", () => {
  const state = {
    schemaVersion: 1, id: "local-player", x: 4, y: 5,
    health: 60, maxHealth: 100, radius: 0.24,
    alive: true, faction: "player", kind: "player",
  };
  const entity = { x: 0, y: 0, health: 100, maxHealth: 100, radius: 0.2, alive: true };
  applyPlayerState(entity, state);
  assert.equal(entity.x, 4);
  assert.equal(entity.y, 5);
  assert.equal(entity.health, 60);
});

test("local session retains a detached serializable player snapshot", () => {
  const session = new LocalHostSession();
  session.start();
  const state = serializePlayerState({
    x: 2, y: 3, health: 90, maxHealth: 100, radius: 0.24,
    alive: true, faction: "player", kind: "player",
  });
  session.updatePlayerState("local-player", state);
  state.x = 999;

  const snapshot = session.getSnapshot();
  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(snapshot.players[0].state.x, 2);
  assert.equal(session.getPlayerState("local-player").health, 90);
});
