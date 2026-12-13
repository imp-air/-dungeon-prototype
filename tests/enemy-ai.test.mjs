import test from "node:test";
import assert from "node:assert/strict";
import { EnemyAI } from "../game/enemy-ai.js";

function makeEnemy(overrides = {}) {
  return { x: 0, y: 0, radius: 0.22, alive: true, ...overrides };
}

test("enemy attacks immediately in range and respects its cooldown", () => {
  const enemy = makeEnemy();
  const attacks = [];
  const brain = new EnemyAI(enemy, { onAttack: (...args) => attacks.push(args) });
  const player = { x: 0.47, y: 0, radius: 0.24, alive: true };
  brain.update(1 / 30, player);
  assert.equal(attacks.length, 0, "enemy must not attack while hitboxes are separated");
  player.x = 0.46;
  brain.update(1 / 30, player);
  assert.equal(attacks.length, 1, "touching hitboxes should allow an attack");
  assert.equal(brain.state, "attack");
  brain.update(0.5, player);
  assert.equal(attacks.length, 1, "attack cooldown should prevent repeated hits");
  brain.update(0.7, player);
  assert.equal(attacks.length, 2);
});

test("enemy chases inside detection range and patrols outside it", () => {
  const enemy = makeEnemy();
  const moves = [];
  const brain = new EnemyAI(enemy, {
    patrolPoints: [{ x: 2, y: 0 }],
    move: (...args) => moves.push(args),
  });
  brain.update(1 / 30, { x: 2, y: 0, alive: true });
  assert.equal(brain.state, "chase");
  assert.deepEqual(moves.at(-1).slice(1), [1, 0, 1 / 30, 1.35]);
  brain.update(3.6, { x: 8, y: 0, alive: true });
  assert.equal(brain.state, "patrol");
  assert.deepEqual(moves.at(-1).slice(1), [1, 0, 3.6, 0.62]);
});

test("enemy advances patrol index after reaching a patrol point", () => {
  const enemy = makeEnemy({ x: 1.9, y: 0 });
  const brain = new EnemyAI(enemy, { patrolPoints: [{ x: 2, y: 0 }, { x: 4, y: 0 }] });
  brain.update(1 / 30, { x: 20, y: 0, alive: true });
  assert.equal(brain.patrolIndex, 1);
});

test("dead enemy or dead player stops AI updates", () => {
  const enemy = makeEnemy({ alive: false });
  const brain = new EnemyAI(enemy);
  brain.cooldown = 1;
  brain.update(0.5, { x: 1, y: 0, alive: true });
  assert.equal(brain.cooldown, 1);
  enemy.alive = true;
  brain.update(0.5, { x: 1, y: 0, alive: false });
  assert.equal(brain.cooldown, 1);
});


test("enemy keeps tracking the player briefly after losing sight", () => {
  const enemy = makeEnemy();
  let visible = true;
  const targets = [];
  const brain = new EnemyAI(enemy, {
    canSee: () => visible,
    findPath: (_actor, target) => { targets.push({ ...target }); return []; },
  });
  const player = { x: 3, y: 0, radius: 0.24, alive: true };
  brain.update(0.1, player);
  visible = false;
  player.y = 1;
  brain.update(0.1, player);
  assert.deepEqual(targets.at(-1), { x: 3, y: 1 });
  player.y = 2;
  brain.update(1.5, player);
  assert.deepEqual(brain.lastSeen, { x: 3, y: 1 }, "short tracking must end");
});

test("enemy routes back to patrol instead of pushing into a wall", () => {
  const moves = [];
  const brain = new EnemyAI(makeEnemy(), {
    patrolPoints: [{ x: 3, y: 0 }],
    canReach: () => false,
    findPath: () => [{ x: 0, y: 1 }],
    move: (...args) => moves.push(args),
  });
  brain.update(1 / 30, { x: 20, y: 0, alive: true });
  assert.deepEqual(moves.at(-1).slice(1, 3), [0, 1]);
});


test("enemy keeps the player acquired inside the close-range lock radius even without line of sight", () => {
  const enemy = makeEnemy();
  let visible = false;
  const moves = [];
  const brain = new EnemyAI(enemy, {
    lockRange: 1.5,
    memoryDuration: 0,
    canSee: () => visible,
    move: (...args) => moves.push(args),
  });
  const player = { x: 1.4, y: 0, radius: 0.24, alive: true };
  brain.update(0.1, player);
  assert.equal(brain.state, "chase");
  assert.equal(moves.length, 1, "close-range lock should continue pursuit through temporary occlusion");
  player.x = 1.6;
  brain.update(0.1, player);
  assert.equal(brain.state, "patrol", "outside lock radius and without sight, ordinary memory rules apply");
});
