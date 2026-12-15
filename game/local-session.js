// Runtime session registry for same-device hosting.
import { validateWorldState } from "./world-state.js?v=20261215-03";
import { hashSeed } from "./random.js";
export class LocalHostSession {
  constructor({ maxPlayers = 8, playerName = "Игрок", seed = null } = {}) {
    this.id = createSessionId();
    this.seed = seed === null ? hashSeed(this.id) : normalizeSeed(seed);
    this.maxPlayers = Math.max(1, Math.min(8, Math.floor(maxPlayers)));
    this.playerName = playerName;
    this.status = "created";
    this.createdAt = null;
    this.players = new Map();
    this.worldState = null;
  }

  start() {
    if (this.status !== "created") {
      throw new Error("A local host session can only be started once.");
    }

    this.createdAt = Date.now();
    this.status = "running";
    const playerId = "local-player";
    this.players.set(playerId, {
      id: playerId,
      name: this.playerName,
      isHost: true,
      connected: true,
      state: null,
    });

    return this.getInfo();
  }

  updatePlayerState(playerId, state) {
    if (this.status !== "running") {
      throw new Error("Cannot update player state outside a running session.");
    }
    const player = this.players.get(playerId);
    if (!player || !player.connected) {
      throw new Error("Cannot update state for an unknown or disconnected player.");
    }
    if (!state || state.id !== playerId || !Number.isInteger(state.schemaVersion)) {
      throw new TypeError("Player state must be versioned and match the registered player id.");
    }

    // Store a plain-data copy so runtime entities and mutable references never leak into session state.
    player.state = {
      schemaVersion: state.schemaVersion,
      id: state.id,
      x: state.x,
      y: state.y,
      health: state.health,
      maxHealth: state.maxHealth,
      radius: state.radius,
      alive: state.alive,
      faction: state.faction,
      kind: state.kind,
      rpg: state.rpg ? JSON.parse(JSON.stringify(state.rpg)) : null,
    };
    return this.getPlayerState(playerId);
  }

  getPlayerState(playerId) {
    const player = this.players.get(playerId);
    return player?.state ? { ...player.state } : null;
  }

  updateWorldState(state) {
    if (this.status !== "running") {
      throw new Error("Cannot update world state outside a running session.");
    }
    validateWorldState(state);
    this.worldState = JSON.parse(JSON.stringify(state));
    return this.getWorldState();
  }

  getWorldState() {
    return this.worldState ? JSON.parse(JSON.stringify(this.worldState)) : null;
  }

  getSnapshot() {
    return {
      schemaVersion: 1,
      sessionId: this.id,
      seed: this.seed,
      status: this.status,
      world: this.getWorldState(),
      players: [...this.players.values()].map(player => ({
        id: player.id,
        name: player.name,
        isHost: player.isHost,
        connected: player.connected,
        state: player.state ? { ...player.state } : null,
      })),
    };
  }

  getInfo() {
    return {
      id: this.id,
      seed: this.seed,
      status: this.status,
      maxPlayers: this.maxPlayers,
      playerCount: this.players.size,
      hostPlayerId: "local-player",
      createdAt: this.createdAt,
    };
  }

  close() {
    if (this.status !== "running") return false;
    this.status = "closed";
    this.players.clear();
    return true;
  }
}

function createSessionId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return "local-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

function normalizeSeed(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError("Session seed must be an unsigned 32-bit integer");
  }
  return seed >>> 0;
}
