# Dungeon Prototype

A small browser-playable isometric dungeon prototype. The game uses native JavaScript modules and runs directly in the browser without a build step.

## Play

GitHub Pages: https://imp-air.github.io/-dungeon-prototype/

Open on a phone in landscape orientation. The browser version asks you to rotate the phone; it does not force orientation itself. After each development update, use the [Browser Launch Test Checklist](BROWSER_TEST_CHECKLIST.md) to check the published build.

## Startup modes

- The start menu offers local and network modes.
- Local mode creates a same-device host session and registers the local player as host (1/8).
- The browser client sends movement and attack intent to `game/headless-runtime.js`, which owns the live gameplay simulation at a fixed 30 Hz. The local session receives versioned player snapshots at 30 Hz and world snapshots at 15 Hz.
- The same DOM-free runtime is designed to be reused by a future server host. This is still a same-device local session: there is no LAN listener, WebSocket transport or remote player connection.
- Network create/join actions are visible as planned options but remain disabled until a real LAN host exists.

## Current features

- Procedurally generated dungeon with 14 rooms and connecting corridors.
- Isometric pixel-art style rendered on HTML Canvas.
- Player movement, camera follow, rounded collision against walls.
- Mobile virtual joystick and keyboard controls.
- Player-centred amber light with darkness outside the illuminated area.
- Wall-aware visibility: grid raycasting blocks both the player's light opening and its amber glow at walls; diagonal corner crossings use supercover checks to prevent light leaks. Shadow boundaries use a wider soft penumbra.
- Closer camera framing (32px tile scale; player light radius scaled to match).
- New-dungeon button.
- A stone gate in the first dungeon room leads to a separate, simple green camp clearing; a matching gate returns to the same dungeon instance.

## Navigation

- Full-dungeon map opens on demand in a centered overlay; it does not stay visible during play.
- Shows all carved rooms and corridors, plus the player's position and facing direction.
- The entire layout is visible; no fog of war.
- The map is available only while inside the dungeon. Near either gate, an interaction button appears; the `E` key also works on keyboards.

## Project structure

- `index.html` — page shell, player/world runtime, movement integration, rendering, lighting, input and combat integration; consumes the extracted dungeon generator and collision rules.
- `entities.js` — shared entity health, damage, healing, life cycle and collection.
- `game/local-session.js` — local host session lifecycle, player registration and detached player/world snapshots.
- `game/player-state.js` — versioned player-state serialization and validation.
- `game/world-state.js` — versioned world snapshots: map grid, rooms, props, loot, enemies, AI state and the suspended dungeon while in camp.
- `game/dungeon-generator.js` — pure procedural dungeon layout generation (grid, rooms, corridors, gates and map bounds).
- `game/collision.js` — pure world collision checks for circular entities against tiles and scene obstacles.
- `game/movement.js` — collision-aware world movement shared by player and enemy simulation.
- `game/fixed-step.js` — fixed-step clock that advances gameplay at 30 ticks per second regardless of render frame rate.
- `game/headless-runtime.js` — DOM- and Canvas-free authoritative gameplay runtime for movement, enemy AI, combat, projectiles, damage, loot and scene state.
- `tests/headless-runtime.test.mjs` — automated runtime tests, including scene-transition cleanup.
- `tests/game-core.test.mjs` — automated Node tests for generation, collision, movement, fixed-step timing, player state, world snapshots and session snapshots.
- `package.json` — Node.js test command (`npm test`).
- `ARCHITECTURE.md` — confirmed co-op direction and staged migration boundaries.
- `enemy-ai.js` — first enemy decision logic: patrol, detection, pursuit and attack.
- `README.md` — project overview and how to run it.
- `PROJECT_GUIDE.md` — recovery notes, architecture and safe editing workflow.
- `CHANGELOG.md` — chronological list of changes.
- `SETTINGS_ROADMAP.md` — planned player-facing settings to implement later.
- `DEVELOPMENT_ROADMAP.md` — overall project stages, current implementation status and future milestones.

## Automated Game Core tests

Run `npm test` with Node.js 22 or newer. GitHub Actions also runs the test suite on pushes to `main` and pull requests.

## Editing safely

1. Read `PROJECT_GUIDE.md` before making structural changes.
2. Fetch the latest `main` version of `index.html` before editing. Never work from an old copy.
3. Make one logical change at a time and commit it with a descriptive message.
4. After a commit, fetch the file again and verify the changed section.
5. Test the GitHub Pages version on the phone. A successful GitHub commit does not guarantee that Pages has finished deploying.
6. Keep this file and the guide updated when architecture or controls change.

## Important limitations

- Wall shadows use a cached ray-cast visibility polygon; performance and edge cases still need testing on mobile.
- First enemy prototype: patrol, player detection, chase, melee attack and health.
- Basic directional melee combat uses a 60-degree cone, a 0.28-second visual animation and a separate 0.42-second active hit window. Hit checks run throughout the active window, with at most one hit per enemy per swing. Angular collision padding accounts for the enemy's body radius at the cone edges; the visual sector shows the 1.18-cell base reach. Successful hits cause a short collision-aware knockback. Player health and enemy health bars are implemented. More enemy types, ranged combat and loot remain planned.
- Android APK packaging is a later milestone, after the browser version is stable.


## Camp forest ring

The camp's outer forest backdrop is defined by `assets/camp_ring/camp_ring.json`; its 33 sprites and preview are stored beside the manifest. The renderer draws the forest ground first and sorts its props with camp props in a shared isometric painter order.
