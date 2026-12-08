// Deterministic gameplay-step orchestration. Runtime-specific systems are injected
// by the browser adapter; this module owns update order and snapshot cadence.
export function createSimulationStep(systems, { snapshotRate = 15 } = {}) {
  if (!systems || typeof systems !== "object") {
    throw new TypeError("Simulation systems are required");
  }
  if (!Number.isFinite(snapshotRate) || snapshotRate <= 0) {
    throw new RangeError("Snapshot rate must be a positive finite number");
  }

  const required = [
    "getPlayer", "getSceneMode", "setDelta", "onPlayerDeath", "movePlayer",
    "revealMap", "updateLoot", "updateCombatTimers", "updateArrows",
    "updateAttackAnimation", "updateEntityTimers", "updateEnemyBrains",
    "removeDeadEntities", "updateCombatUI", "updateInteractionUI",
    "isHostRunning", "publishPlayerState", "publishWorldState",
  ];
  for (const name of required) {
    if (typeof systems[name] !== "function") {
      throw new TypeError("Simulation system is required: " + name);
    }
  }

  const snapshotInterval = 1 / snapshotRate;
  let snapshotAccumulator = 0;

  return function updateSimulationStep(stepDelta) {
    if (!Number.isFinite(stepDelta) || stepDelta < 0) {
      throw new RangeError("Simulation step must be a non-negative finite number");
    }

    systems.setDelta(stepDelta);
    const player = systems.getPlayer();
    const inDungeon = systems.getSceneMode() === "dungeon";

    if (!player?.alive) {
      systems.onPlayerDeath();
    } else {
      systems.movePlayer();
      if (inDungeon) {
        systems.revealMap();
        systems.updateLoot();
      }

      systems.updateCombatTimers(stepDelta);
      if (inDungeon) systems.updateArrows();
      systems.updateAttackAnimation(stepDelta);
      systems.updateEntityTimers(stepDelta);

      if (inDungeon) {
        systems.updateEnemyBrains(stepDelta);
        systems.removeDeadEntities();
      }

      systems.updateCombatUI();
      systems.updateInteractionUI();
    }

    if (systems.isHostRunning()) {
      systems.publishPlayerState();
      snapshotAccumulator += stepDelta;
      if (snapshotAccumulator >= snapshotInterval) {
        snapshotAccumulator %= snapshotInterval;
        systems.publishWorldState();
      }
    }
  };
}
