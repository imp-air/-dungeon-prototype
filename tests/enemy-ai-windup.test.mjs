import test from "node:test";
import assert from "node:assert/strict";
import { EnemyAI } from "../game/enemy-ai.js";
import { RangedEnemyAI } from "../game/ranged-enemy-ai.js";

const enemy = (o = {}) => ({ x: 0, y: 0, radius: 0.3, alive: true, ...o });
const player = (o = {}) => ({ x: 0.5, y: 0, radius: 0.24, alive: true, ...o });

test("telegraphed melee: windup first, hit only after the delay", () => {
  const log = [];
  const brain = new EnemyAI(enemy(), {
    attackWindup: 0.5, attackCooldown: 2, attackSlack: 0.4,
    onWindup: () => log.push("windup"), onAttack: () => log.push("hit"), onMiss: () => log.push("miss"),
  });
  const target = player();
  brain.update(1 / 30, target);
  assert.deepEqual(log, ["windup"]);
  assert.equal(brain.state, "attack");
  for (let i = 0; i < 10; i++) brain.update(1 / 30, target);
  assert.deepEqual(log, ["windup"], "no damage while the swing is still winding up");
  for (let i = 0; i < 10; i++) brain.update(1 / 30, target);
  assert.deepEqual(log, ["windup", "hit"]);
  assert.ok(brain.cooldown > 1.5, "cooldown starts when the swing lands, not when it begins");
});

test("telegraphed melee misses when the target escapes during the windup", () => {
  const log = [];
  const brain = new EnemyAI(enemy(), {
    attackWindup: 0.3, attackSlack: 0.3,
    onWindup: () => log.push("windup"), onAttack: () => log.push("hit"), onMiss: () => log.push("miss"),
  });
  const target = player();
  brain.update(1 / 30, target);
  target.x = 3;
  for (let i = 0; i < 12; i++) brain.update(1 / 30, target);
  assert.deepEqual(log, ["windup", "miss"]);
});

test("interrupt() cancels a swing that has not landed yet", () => {
  const log = [];
  const brain = new EnemyAI(enemy(), { attackWindup: 0.4, onAttack: () => log.push("hit") });
  const target = player();
  brain.update(1 / 30, target);
  for (let i = 0; i < 8; i++) brain.update(1 / 30, target);
  brain.interrupt();
  assert.equal(brain.windup, 0);
  // The interrupted swing would have landed by now; a fresh one needs its full windup again.
  for (let i = 0; i < 10; i++) brain.update(1 / 30, target);
  assert.deepEqual(log, [], "an interrupted swing must not land");
  for (let i = 0; i < 6; i++) brain.update(1 / 30, target);
  assert.deepEqual(log, ["hit"], "the restarted swing lands after its own windup");
});

test("default melee AI is unchanged: attackWindup 0 hits instantly", () => {
  const log = [];
  const brain = new EnemyAI(enemy(), { onAttack: () => log.push("hit"), onWindup: () => log.push("windup") });
  brain.update(1 / 30, player());
  assert.deepEqual(log, ["hit"]);
});

function archer(overrides = {}) {
  const moves = [], shots = [], windups = [];
  const actor = enemy({ x: 0, y: 0, radius: 0.26 });
  const brain = new RangedEnemyAI(actor, {
    minRange: 2.4, maxRange: 5.8, shotWindup: 0.5, shotCooldown: 1.7,
    move: (a, dx, dy, dt, speed) => { moves.push([dx, dy, speed]); a.x += dx * speed * dt; a.y += dy * speed * dt; },
    onShoot: (...args) => shots.push(args), onWindup: () => windups.push(true),
    ...overrides,
  });
  return { actor, brain, moves, shots, windups };
}

test("archer aims, waits out the windup, then shoots along the aim direction", () => {
  const { brain, shots, windups, moves } = archer();
  const target = { x: 4, y: 0, radius: 0.24, alive: true };
  brain.update(1 / 30, target);
  assert.equal(brain.state, "aim");
  assert.equal(windups.length, 1);
  for (let i = 0; i < 14; i++) brain.update(1 / 30, target);
  assert.equal(shots.length, 0, "shot must not leave before the telegraph ends");
  for (let i = 0; i < 3; i++) brain.update(1 / 30, target);
  assert.equal(shots.length, 1);
  assert.deepEqual(shots[0][2], { x: 1, y: 0 });
  assert.equal(moves.length, 0, "an aiming archer stands still");
  for (let i = 0; i < 30; i++) brain.update(1 / 30, target);
  assert.equal(shots.length, 1, "shot cooldown holds the next shot back");
});

test("archer backs away when the target gets too close", () => {
  const { actor, brain, moves } = archer();
  const target = { x: 1, y: 0, radius: 0.24, alive: true };
  brain.update(1 / 30, target);
  assert.equal(brain.state, "retreat");
  assert.ok(moves.at(-1)[0] < 0, "moves away from the target");
  assert.ok(actor.x < 0);
});

test("cornered archer shoots instead of running into a wall", () => {
  const { brain, windups } = archer({ move: () => {} });
  brain.update(1 / 30, { x: 1, y: 0, radius: 0.24, alive: true });
  assert.equal(brain.state, "aim");
  assert.equal(windups.length, 1);
});

test("archer without line of sight does not shoot and approaches instead", () => {
  const { brain, shots, windups } = archer({ canSee: () => false, findPath: () => [] });
  const target = { x: 4, y: 0, radius: 0.24, alive: true };
  for (let i = 0; i < 40; i++) brain.update(1 / 30, target);
  assert.equal(shots.length, 0);
  assert.equal(windups.length, 0);
});

test("staggering an archer cancels the aimed shot and delays the next one", () => {
  const { brain, shots } = archer();
  const target = { x: 4, y: 0, radius: 0.24, alive: true };
  brain.update(1 / 30, target);
  for (let i = 0; i < 5; i++) brain.update(1 / 30, target);
  brain.interrupt();
  assert.equal(brain.windup, 0);
  for (let i = 0; i < 5; i++) brain.update(1 / 30, target);
  assert.equal(shots.length, 0);
  assert.throws(() => archer({ minRange: 5, maxRange: 2 }), RangeError);
});
