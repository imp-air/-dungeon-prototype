// Shared serializable state shape for the future authoritative simulation.
// This factory is intentionally small; gameplay state migration happens in later steps.

export function createInitialGameState({ worldSeed = null } = {}) {
  return {
    protocolVersion: 1,
    tick: 0,
    scene: "camp",
    worldSeed,
    world: null,
    players: {},
    enemies: {},
    loot: {},
  };
}

export function assertGameState(state) {
  if (!state || typeof state !== "object") {
    throw new TypeError("Game state must be an object.");
  }
  if (!Number.isInteger(state.tick) || state.tick < 0) {
    throw new TypeError("Game state tick must be a non-negative integer.");
  }
  for (const key of ["players", "enemies", "loot"]) {
    if (!state[key] || typeof state[key] !== "object" || Array.isArray(state[key])) {
      throw new TypeError(`Game state ${key} must be an object keyed by entity ID.`);
    }
  }
  return state;
}
