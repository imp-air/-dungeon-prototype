import test from "node:test";
import assert from "node:assert/strict";
import { createSeededRandom, hashSeed } from "../game/random.js";

test("seeded random streams reproduce the same sequence", () => {
  const first = createSeededRandom(123456);
  const second = createSeededRandom(123456);
  assert.deepEqual(Array.from({ length: 20 }, first), Array.from({ length: 20 }, second));
});

test("seeded random state can be saved and restored", () => {
  const random = createSeededRandom(42);
  random();
  const checkpoint = random.getState();
  const expected = [random(), random(), random()];
  random.setState(checkpoint);
  assert.deepEqual([random(), random(), random()], expected);
});

test("string seed hashing is stable and produces unsigned 32-bit values", () => {
  assert.equal(hashSeed("session-alpha"), hashSeed("session-alpha"));
  assert.notEqual(hashSeed("session-alpha"), hashSeed("session-beta"));
  assert.ok(hashSeed("session-alpha") >= 0 && hashSeed("session-alpha") <= 0xffffffff);
});

test("random generator rejects invalid seeds and states", () => {
  assert.throws(() => createSeededRandom(-1), /unsigned 32-bit/);
  assert.throws(() => createSeededRandom(1.5), /unsigned 32-bit/);
  const random = createSeededRandom(1);
  assert.throws(() => random.setState(Infinity), /unsigned 32-bit/);
});
