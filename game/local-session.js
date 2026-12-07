// Runtime session registry for same-device hosting.
// Gameplay simulation remains in index.html for this first migration step.
export class LocalHostSession {
  constructor({ maxPlayers = 8, playerName = "Игрок" } = {}) {
    this.id = createSessionId();
    this.maxPlayers = Math.max(1, Math.min(8, Math.floor(maxPlayers)));
    this.playerName = playerName;
    this.status = "created";
    this.createdAt = null;
    this.players = new Map();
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
    });

    return this.getInfo();
  }

  getInfo() {
    return {
      id: this.id,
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
