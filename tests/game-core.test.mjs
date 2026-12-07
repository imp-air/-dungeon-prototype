import test from "node:test";
import assert from "node:assert/strict";
import { generateDungeon } from "../game/dungeon-generator.js";
import { isPositionBlocked } from "../game/collision.js";
import { moveWithCollision } from "../game/movement.js";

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
