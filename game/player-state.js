// Versioned, transport-safe player state shared by local and future network hosts.
// Keep this module independent of DOM, Canvas, browser input and rendering.

export const PLAYER_STATE_SCHEMA_VERSION = 2;
import { createRpgState, validateRpgState } from "./rpg.js";

export function serializePlayerState(player, { id = "local-player" } = {}) {
  if (!player || typeof player !== "object") {
    throw new TypeError("serializePlayerState requires a player entity");
  }

  const state = {
    schemaVersion: PLAYER_STATE_SCHEMA_VERSION,
    id,
    x: player.x,
    y: player.y,
    health: player.health,
    maxHealth: player.maxHealth,
    radius: player.radius,
    alive: player.alive,
    faction: player.faction,
    kind: player.kind,
    rpg: createRpgState(player.rpg || {}),
  };

  validatePlayerState(state);
  return state;
}

export function validatePlayerState(state) {
  if (!state || typeof state !== "object") {
    throw new TypeError("Player state must be an object");
  }
  if (state.schemaVersion !== PLAYER_STATE_SCHEMA_VERSION) {
    throw new RangeError("Unsupported player state schema version");
  }
  if (typeof state.id !== "string" || state.id.length === 0) {
    throw new TypeError("Player state requires a stable non-empty id");
  }

  for (const key of ["x", "y", "health", "maxHealth", "radius"]) {
    if (!Number.isFinite(state[key])) {
      throw new TypeError("Player state field " + key + " must be finite");
    }
  }
  if (state.maxHealth <= 0 || state.health < 0 || state.health > state.maxHealth || state.radius <= 0) {
    throw new RangeError("Player state contains invalid health or radius values");
  }
  if (typeof state.alive !== "boolean") {
    throw new TypeError("Player state field alive must be boolean");
  }
  if (typeof state.faction !== "string" || typeof state.kind !== "string") {
    throw new TypeError("Player state faction and kind must be strings");
  }

  validateRpgState(state.rpg);
  return true;
}

export function applyPlayerState(player, state) {
  if (!player || typeof player !== "object") {
    throw new TypeError("applyPlayerState requires a player entity");
  }
  validatePlayerState(state);

  for (const key of ["x", "y", "health", "maxHealth", "radius", "alive", "faction", "kind"]) {
    player[key] = state[key];
  }
  player.rpg = createRpgState(state.rpg);
  return player;
}
