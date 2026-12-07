# Game Architecture

This document records the intended multiplayer architecture and the current migration state.

## Confirmed direction

- Party-based co-op for 5–8 players, with a maximum of 8.
- Shared camp and shared dungeon run.
- Host-authoritative gameplay: the host owns world state, movement validation, enemy AI, combat and loot.
- Both player-host and separate dedicated-host modes.
- First network transport: WebSocket over LAN. Manual host address is acceptable initially.
- Android client packaging and Android dedicated hosting are separate later milestones.

## Runtime modes

### Local mode — currently implemented as a first step

1. The start menu creates a LocalHostSession in game/local-session.js.
2. The session registers the local user as local-player, who is also the host.
3. The current game loop generates and runs the world on the same device.
4. The existing Canvas, touch controls, combat, camp and enemy AI remain active.

**Important boundary:** the session registry is now separate, but the actual gameplay simulation still lives in index.html. This is a transitional local-host prototype, not yet the extracted shared Game Core.

### Network mode — planned, not implemented

- A player-host or dedicated host will own the authoritative simulation.
- Browser clients will send input intent and render host snapshots.
- The host will validate all client input and resolve movement, combat, AI and loot.
- The first network milestone is two clients observing the same player movement; scale toward eight only after that works.

## Intended module responsibilities

- game/: serializable world state and pure gameplay simulation, independent of DOM, Canvas and sockets.
- client/: rendering, camera, lighting, HUD, input and network presentation.
- network/: versioned message protocol, validation and snapshot interpolation.
- server/: session lifecycle, room admission, fixed-step host runtime and WebSocket transport.

The exact module split will be introduced incrementally. Do not duplicate the current game logic into a second implementation.

## Migration order

1. Keep the existing game playable behind the local-mode menu. **Current step.**
2. Extract world state and simulation from index.html while preserving gameplay.
3. Move rendering and input into client modules.
4. Implement a real host runtime and WebSocket transport.
5. Connect two clients over LAN and verify authoritative movement.
6. Add shared enemies, combat, camp flow and agreed loot/death/reconnect rules.
7. Load-test up to eight players and assess dedicated-host hardware.
8. Package the Android client; evaluate Android hosting separately.

## Performance targets to measure

- Simulation: 20–30 ticks/sec.
- Snapshot delivery: 15–20 updates/sec.
- Initial load test: two real clients, then simulated clients up to eight.
- Redmi 9A with 2 GB RAM is an experimental candidate only; no stability guarantee before measurement.

## Explicit non-goals of the current local prototype

- No LAN listener or WebSocket server is started.
- Network create/join actions are not enabled.
- No separate process is used for local hosting.
- Gameplay simulation has not yet been extracted from index.html.
- A menu label or local session record does not imply multiplayer support.
