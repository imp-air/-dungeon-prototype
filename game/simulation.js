// Deterministic gameplay-step orchestration. Gameplay systems are injected by an adapter;
// presentation callbacks are optional so the same tick can run without a DOM or Canvas.
export function createSimulationStep(systems, { snapshotRate = 15 } = {}) {
  if (!systems || typeof systems !== "object") {
    throw new TypeError("Simulation systems are required");
  }
  if (!Number.isFinite(snapshotRate) || snapshotRate <= 0) {
    throw new RangeError("Snapshot rate must be a positive finite number");
  }

  const required = [
    "getPlayer", "getSceneMode", "setDelta", "movePlayer",
    "revealMap", "updateLoot", "updateCombatTimers", "updateArrows",
    "updateAttackAnimation", "updateEntityTimers", "updateEnemyBrains",
    "removeDeadEntities", "isHostRunning", "publishPlayerState", "publishWorldState",
  ];
  for (const name of required) {
    if (typeof systems[name] !== "function") {
      throw new TypeError("Simulation system is required: " + name);
    }
  }

  // UI hooks may be supplied by a browser adapter, but are never required by the core tick.
  for (const name of ["onPlayerDeath", "updateCombatUI", "updateInteractionUI"]) {
    if (systems[name] !== undefined && typeof systems[name] !== "function") {
      throw new TypeError("Optional simulation hook must be a function: " + name);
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
      systems.onPlayerDeath?.();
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

      systems.updateCombatUI?.();
      systems.updateInteractionUI?.();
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
