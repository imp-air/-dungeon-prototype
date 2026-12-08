import test from "node:test";
import assert from "node:assert/strict";
import { createSimulationStep } from "../game/simulation.js";

function makeSystems(overrides = {}) {
  const calls = [];
  const systems = {
    getPlayer: () => ({ alive: true }),
    getSceneMode: () => "dungeon",
    setDelta: value => calls.push(["setDelta", value]),
    onPlayerDeath: () => calls.push(["death"]),
    movePlayer: () => calls.push(["move"]),
    revealMap: () => calls.push(["reveal"]),
    updateLoot: () => calls.push(["loot"]),
    updateCombatTimers: value => calls.push(["combatTimers", value]),
    updateArrows: () => calls.push(["arrows"]),
    updateAttackAnimation: value => calls.push(["attackAnimation", value]),
    updateEntityTimers: value => calls.push(["entityTimers", value]),
    updateEnemyBrains: value => calls.push(["enemyBrains", value]),
    removeDeadEntities: () => calls.push(["removeDead"]),
    updateCombatUI: () => calls.push(["combatUI"]),
    updateInteractionUI: () => calls.push(["interactionUI"]),
    isHostRunning: () => false,
    publishPlayerState: () => calls.push(["publishPlayer"]),
    publishWorldState: () => calls.push(["publishWorld"]),
    ...overrides,
  };
  return { systems, calls };
}

test("simulation step runs gameplay systems in a stable order", () => {
  const { systems, calls } = makeSystems();
  const step = createSimulationStep(systems);
  step(1 / 30);

  assert.deepEqual(calls.map(call => call[0]), [
    "setDelta", "move", "reveal", "loot", "combatTimers",
    "arrows", "attackAnimation", "entityTimers", "enemyBrains",
    "removeDead", "combatUI", "interactionUI",
  ]);
});

test("camp simulation skips dungeon-only systems", () => {
  const { systems, calls } = makeSystems({ getSceneMode: () => "camp" });
  createSimulationStep(systems)(1 / 30);

  const names = calls.map(call => call[0]);
  for (const name of ["reveal", "loot", "arrows", "enemyBrains", "removeDead"]) {
    assert.equal(names.includes(name), false, name + " should not run in camp");
  }
  assert.ok(names.includes("move"));
  assert.ok(names.includes("combatUI"));
});

test("dead player stops active gameplay systems but host state still publishes", () => {
  const { systems, calls } = makeSystems({
    getPlayer: () => ({ alive: false }),
    isHostRunning: () => true,
  });
  createSimulationStep(systems)(1 / 30);

  assert.deepEqual(calls.map(call => call[0]), [
    "setDelta", "death", "publishPlayer",
  ]);
});

test("host publishes player state every tick and world snapshots at 15 Hz", () => {
  const { systems, calls } = makeSystems({ isHostRunning: () => true });
  const step = createSimulationStep(systems);
  step(1 / 30);
  step(1 / 30);
  step(1 / 30);
  step(1 / 30);

  assert.equal(calls.filter(call => call[0] === "publishPlayer").length, 4);
  assert.equal(calls.filter(call => call[0] === "publishWorld").length, 2);
});

test("simulation rejects invalid step durations", () => {
  const { systems } = makeSystems();
  const step = createSimulationStep(systems);
  assert.throws(() => step(-0.1), /non-negative finite/);
  assert.throws(() => step(Infinity), /non-negative finite/);
});

test("simulation requires all runtime adapters", () => {
  assert.throws(() => createSimulationStep({}), /getPlayer/);
  assert.throws(() => createSimulationStep(makeSystems().systems, { snapshotRate: 0 }), /Snapshot rate/);
});


test("headless simulation does not require browser presentation callbacks", () => {
  const calls = [];
  const systems = {
    getPlayer: () => ({ alive: true }),
    getSceneMode: () => "dungeon",
    setDelta: value => calls.push(["tick", value]),
    movePlayer: () => calls.push(["move"]),
    revealMap: () => calls.push(["reveal"]),
    updateLoot: () => calls.push(["loot"]),
    updateCombatTimers: () => calls.push(["combat", 1]),
    updateArrows: () => calls.push(["projectiles"]),
    updateAttackAnimation: () => calls.push(["attack"]),
    updateEntityTimers: () => calls.push(["timers"]),
    updateEnemyBrains: () => calls.push(["ai"]),
    removeDeadEntities: () => calls.push(["cleanup"]),
    isHostRunning: () => false,
    publishPlayerState: () => calls.push(["playerSnapshot"]),
    publishWorldState: () => calls.push(["worldSnapshot"]),
  };

  const step = createSimulationStep(systems);
  for (let tick = 0; tick < 30; tick++) step(1 / 30);

  assert.equal(calls.filter(([name]) => name === "move").length, 30);
  assert.equal(calls.filter(([name]) => name === "ai").length, 30);
  assert.equal(calls.some(([name]) => name === "combatUI" || name === "interactionUI"), false);
});

test("optional presentation hooks are validated when supplied", () => {
  const { systems } = makeSystems({ updateCombatUI: true });
  assert.throws(() => createSimulationStep(systems), /Optional simulation hook/);
});
