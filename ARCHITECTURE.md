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

### Local mode — transitional prototype

1. The start menu creates a LocalHostSession in game/local-session.js.
2. The session registers the local user as local-player, who is also the host.
3. The current game loop generates and runs the world on the same device.
4. The existing Canvas, touch controls, combat, camp and enemy AI remain active.

**Current extraction:** dungeon generation, collision, movement and versioned player-state serialization now live in DOM-free Game Core modules. The local runtime writes the player's plain-data snapshot into its LocalHostSession. `index.html` still owns the live player entity, world state, combat, enemy updates and frame loop; there is not yet a shared authoritative simulation or fixed tick. This is a first state boundary, not a complete network snapshot.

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

1. Keep the existing game playable behind the local-mode menu. **Done.**
2. Extract pure dungeon layout generation into game/dungeon-generator.js. **Done.**
3. Extract pure world collision rules into game/collision.js. **Done.**
4. Extract collision-aware movement into game/movement.js. **Done.**
5. Establish versioned serializable player state and store it in the local session. **Player slice done; world state and simulation pending.**
6. Extract serializable world state and simulation from index.html while preserving gameplay.
7. Move rendering and input into client modules.
8. Implement a real host runtime and WebSocket transport.
9. Connect two clients over LAN and verify authoritative movement.
10. Add shared enemies, combat, camp flow and agreed loot/death/reconnect rules.
11. Load-test up to eight players and assess dedicated-host hardware.
12. Package the Android client; evaluate Android hosting separately.

## Automated checks

The DOM-free Game Core modules have Node tests under `tests/`. Run them with `npm test`; GitHub Actions runs the same command for pushes to `main` and pull requests.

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
