# Development Roadmap

This is the high-level development plan for Dungeon Prototype. It records the current state and a sensible order for future work. It is a living plan: priorities can change after mobile playtesting and discussion with the project owner.

## Project direction

- Isometric pixel-art dungeon game.
- Mobile browser is the first target; Android APK packaging comes later.
- Procedurally generated dungeon made of rooms and corridors.
- Real-time exploration and combat, with the player acting as a light source.
- Keep gameplay systems modular as they grow; avoid turning every feature into one large script.

## Current state

### Implemented prototype foundation

- [x] Isometric Canvas rendering and player-follow camera.
- [x] Procedural dungeon generation (48 x 48 grid, approximately 14 rooms and connecting corridors).
- [x] Player movement, mobile virtual joystick and wall collision.
- [x] Landscape-oriented mobile layout.
- [x] Player-centred warm light, wall-aware visibility and softened shadows.
- [x] On-demand full dungeon map overlay.
- [x] Shared entity and health system in `entities.js`.
- [x] First enemy AI in `enemy-ai.js`: patrol, detection, pursuit and melee attack.
- [x] Player melee attack with directional cone, active hit window, enemy damage and knockback.
- [x] Player and enemy health bars.
- [x] Basic scene transition between the dungeon and a separate camp clearing, with gates and preserved dungeon state.

## Planned work — recommended order

### 1. Stabilise the current gameplay loop

- [ ] Continue mobile playtesting: movement, wall collision, lighting, map overlay and combat.
- [ ] Fix any reproducible bugs before adding several new systems at once.
- [ ] Check performance and touch-control usability on the target phone.
- [ ] Review combat balance: attack reach, timing, damage, enemy damage and spacing.

### 2. Improve enemy behaviour

- [ ] Prevent enemies from detecting or pursuing the player through solid walls.
- [ ] Add navigation around walls so enemies can reach the player through corridors instead of trying to move directly toward them.
- [ ] Improve enemy attack feedback and hit reactions.
- [ ] Keep enemy decision-making separate from rendering and shared entity health.
- [ ] Later: add distinct enemy types with their own behaviours.

### 3. Complete basic player combat and survival

- [ ] Add a clear player defeat state and a reliable restart / continue flow.
- [ ] Improve attack animation and feedback when an enemy is hit or defeated.
- [ ] Add ranged combat (bow and projectiles), as part of the original concept.
- [ ] Tune melee and ranged combat together so both have a useful role.

### 4. Build out the camp and make the dungeon feel inhabited

- [ ] Develop the camp into a useful static base location with simple scenery and interaction points.
- [ ] Add a convincing daylight palette and lighting treatment for outdoor scenes.
- [ ] Define later camp functions such as rest, recovery or preparation before implementing them.

### 5. Add dungeon atmosphere

- [ ] Add environmental light sources such as torches.
- [ ] Make environmental lights respect wall occlusion, like the player's light.
- [ ] Add basic dungeon props and visual variation.
- [ ] Consider loot and simple rewards after the core combat loop is stable.

### 6. Add progression systems

- [ ] Decide on the intended run / dungeon progression loop.
- [ ] Add inventory and equipment only after item and loot rules are defined.
- [ ] Add more enemy types and encounters in a way that reuses the modular entity and AI architecture.
- [ ] Consider bosses or special rooms after ordinary encounters work reliably.

### 7. Player-facing settings and interface polish

- [ ] Implement a settings menu.
- [ ] Add camera zoom control (tracked separately in `SETTINGS_ROADMAP.md`).
- [ ] Consider joystick size, position and sensitivity options.
- [ ] Add audio controls when music and sound effects exist.
- [ ] Add graphics/performance options only where they provide a real benefit on mobile.
- [ ] Refine HUD, menus, feedback and accessibility for a small touch screen.

### 8. Prepare an Android release

- [ ] Stabilise and test the browser version first.
- [ ] Choose and configure the Android wrapper/build approach (planned direction: Capacitor and a cloud build workflow, since local PC access is not available).
- [ ] Test installation, screen layout, touch input, performance and app lifecycle on Android.
- [ ] Configure release signing securely; never store signing credentials or tokens in the repository or chat.

## Later / not yet specified

These are possible directions, not confirmed requirements:

- [ ] Save/load and persistent progression.
- [ ] More elaborate character animation and visual effects.
- [ ] Additional dungeon themes and environmental hazards.
- [ ] More advanced enemy encounters and boss mechanics.

## Working rules

- Work in small, testable increments.
- Prefer fixing and testing the current feature before starting several new features.
- After meaningful changes, update this roadmap, `PROJECT_GUIDE.md` and `CHANGELOG.md` as appropriate.
- Treat a feature as complete only after its implementation is committed and the relevant behaviour has been tested. A GitHub commit alone does not prove that the published game works on the phone.
- Keep confirmed requirements separate from optional ideas. The project owner makes the final call on scope and priorities.


## 9. Cooperative multiplayer foundation (confirmed direction)

The project owner has confirmed a party-based co-op target for **5–8 players**, with a maximum supported party size of 8. Hosting must work both as a player-host and as a separate dedicated device.

- [x] Record the host-authoritative architecture and module boundaries in `ARCHITECTURE.md`.
- [x] Add inactive module scaffolds for client, shared game, network and server responsibilities.
- [ ] Keep the existing single-player game playable while the architecture is extracted incrementally.
- [ ] Separate pure simulation from Canvas rendering, DOM, input and network transport.
- [ ] Add a host-authoritative WebSocket session over LAN.
- [ ] First prove two clients can join one session and observe the same player movement.
- [ ] Expand tests to 5–8 players and shared enemy encounters.
- [ ] Add shared camp-to-dungeon party flow and agree loot, death and reconnect rules before implementing them.
- [ ] Add host shutdown/disconnect handling. Initial policy: session ends; host migration is deferred.
- [ ] Add dedicated-host load tests at 20–30 simulation ticks/sec and 15–20 snapshots/sec.
- [ ] Evaluate Redmi 9A (2 GB RAM) as an experimental host only after a measured PC prototype; monitor memory, CPU, temperature, tick stability and Wi-Fi latency.
- [ ] Add LAN discovery after manual-IP connections work.
- [ ] Evaluate Android embedded hosting separately from Android client packaging; browser pages cannot act as listening servers by themselves.

### Multiplayer implementation order

1. Extract game state and simulation interfaces without changing current gameplay.
2. Extract client rendering, camera, lighting, HUD and input.
3. Finalize protocol validation and a minimal WebSocket host.
4. Connect two real clients; verify authoritative movement and reconnect/error handling.
5. Add shared AI, combat and world interactions.
6. Load-test up to eight players and 20–40 active enemies.
7. Implement camp/party/run lifecycle, persistence and agreed loot/death rules.
8. Package Android client; investigate foreground-service hosting on Android as a separate capability.

### Scaffold status

The new `client/`, `game/`, `network/` and `server/` modules are architectural placeholders or narrow foundations. They are **not wired into the live game**, and placeholder functions intentionally throw clear errors. Do not mark multiplayer as implemented until end-to-end tests pass.
