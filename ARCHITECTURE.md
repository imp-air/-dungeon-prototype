# Co-op Architecture

This document describes the intended architecture for the cooperative version of Dungeon Prototype. It is a design contract, not a claim that multiplayer is already implemented.

## Confirmed direction

- **Players:** target party size is 5–8 simultaneous players; the architecture must support a maximum of 8.
- **Session format:** party-based runs from one shared camp into a shared dungeon world.
- **Authority:** host-authoritative simulation. Clients send input intent; the host validates and simulates the world.
- **Host modes:** either one player hosts and also plays, or a separate device runs the host.
- **Transport:** WebSocket over a local network for the first multiplayer prototype.
- **First connection flow:** manual host address is acceptable; discovery can be added later.
- **Android:** APK packaging is a later milestone. A dedicated Android host needs a native process/service or wrapper support; an ordinary browser page cannot simply expose a listening server port.

## Runtime boundaries

`client/` is responsible for presentation and local input:
- Canvas rendering, camera, lighting and HUD.
- Touch and keyboard input.
- WebSocket connection and presentation of authoritative snapshots.
- Client-side interpolation only; it must not decide authoritative hits, enemy AI, loot or world state.

`game/` is the simulation layer:
- World and dungeon data.
- Player/enemy state, movement and collision.
- Combat, AI, loot and scene transitions.
- Deterministic or reproducible update functions where practical.
- No DOM, Canvas, browser input or network socket dependencies.

`network/` defines the wire protocol and client snapshot helpers:
- Versioned message types and validation.
- Input commands from clients to host.
- Authoritative snapshots and later delta updates.
- Interpolation helpers for smooth remote movement.

`server/` owns sessions and authoritative runtime:
- Session and room lifecycle.
- Player admission and disconnection handling.
- Fixed-step simulation and snapshot broadcast.
- WebSocket transport adapter.
- Host process entry point.

The existing `index.html` remains the current playable application during the transition. Existing root-level `entities.js` and `enemy-ai.js` remain in place until their logic is deliberately migrated; compatibility re-exports under `game/` prevent premature duplication.

## Initial performance targets (to validate, not guarantees)

- Simulation target: 20–30 ticks per second.
- Snapshot target: 15–20 updates per second.
- Initial load test: 2 real clients, then up to 8 simulated clients.
- Initial encounter load: 20–40 active enemies as a stress-test scenario, not a fixed gameplay cap.
- Keep network payloads compact; begin with full snapshots, then introduce delta snapshots only when measurements justify them.
- Redmi 9A with 2 GB RAM is a candidate for an experimental dedicated host, not a confirmed supported device. Measure CPU, memory pressure, heat, tick stability and Wi-Fi latency before deciding.

## Session rules

- The host is authoritative for dungeon generation, movement validation, collisions, AI, combat, loot and persistence.
- The player-host is a normal participant; hosting must not grant combat or loot advantages.
- All players share one camp and one active dungeon run.
- Initial host-disconnect behaviour: end the session cleanly. Host migration is explicitly deferred.
- Reconnection policy, player death/revival, loot ownership and persistence rules remain design decisions and must be agreed before those systems are implemented.

## Message contract (initial draft)

Client to host:
- `client_input`: monotonically increasing sequence, movement axes, attack intent and optional aim direction.
- `ping`: latency measurement.

Host to client:
- `welcome`: protocol version, assigned player ID and session metadata.
- `world_snapshot`: tick, server timestamp and authoritative player/enemy/world state.
- `error`: safe, user-readable session or protocol error.
- `pong`: response to latency measurement.

All client input is untrusted. The host validates ranges, rate and player ownership. Clients never send authoritative positions, health, damage results or loot outcomes.

## Android and dedicated-host direction

- Keep the server runtime independent from rendering so it can run on a small Linux/Node-capable host first.
- Test on a PC before attempting to host on the Redmi 9A.
- Android hosting later requires an Android-compatible foreground service/native wrapper, lifecycle handling, wake/sleep policy and local-network permissions.
- LAN discovery (mDNS, UDP broadcast or QR/manual address) is later; manual IP is sufficient for the first test.
- Do not select or flash a custom ROM until the exact Redmi 9A variant and codename are confirmed. A custom ROM does not increase the physical CPU or RAM.

## Migration strategy

1. Preserve the current single-player build while documenting the target boundaries.
2. Extract pure game state and simulation from `index.html` in small, testable steps.
3. Move rendering, camera, lighting, HUD and input into client modules without changing gameplay.
4. Implement protocol validation and a minimal WebSocket host.
5. Connect two clients and verify that both see the same players and authoritative movement.
6. Add shared enemies and combat, then scale load tests toward eight players.
7. Add party/camp flow, reconnect policy, loot and persistence after rules are agreed.
8. Package the client for Android; evaluate embedded hosting separately.

## Non-goals for the scaffold

- No multiplayer is enabled by these placeholder modules.
- No server is listening and no external dependency is installed.
- The existing game loop is not yet moved out of `index.html`.
- Placeholder exports deliberately fail loudly rather than silently pretending to work.
