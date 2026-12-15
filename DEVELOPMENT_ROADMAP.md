# Development Roadmap

This is the high-level development plan for Dungeon Prototype. It records the current state and a sensible order for future work. It is a living plan: priorities can change after mobile playtesting and discussion with the project owner.

## Project direction

- Isometric pixel-art dungeon game.
- Mobile browser is the first target; Android APK packaging comes later.
- Procedurally generated dungeon made of rooms and corridors.
- Real-time exploration and combat, with the player acting as a light source.
- Keep gameplay systems modular as they grow; avoid turning every feature into one large script.

## Immediate next step — tavern prototype playtest (2026-12-09)

**Do this before starting another feature:** run the published build on the target phone in landscape using [BROWSER_TEST_CHECKLIST.md](BROWSER_TEST_CHECKLIST.md).

In addition to the general checklist, verify the new route: start a local session, walk around the tavern, reach the notice board, accept the only expedition, arrive at camp, and enter the existing dungeon. Also verify the latest camp-combat regression:
- Start a local session and enter the camp.
- Attack the merchant once: the merchant should flee, both guards should become hostile, and the game must not show an error panel or freeze.
- Attack the melee guard and confirm it deals damage without crashing.
- Let the archer guard attack and confirm projectile damage without crashing.
- Enter the dungeon: camp guards must stop pursuing.
- Return to the camp and verify the scene still works.

Current published build recorded in `game/build-info.js`: `2026.12.09.05`.

After the test, report passed steps and any failed step with a screenshot/video if possible. Fix reproducible issues before adding new gameplay systems. Automated tests and a successful deployment do not replace this phone/browser test.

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
- [x] Add a walkable tavern scene before the camp, with a reachable notice board and a single expedition selection.
- [x] Change local-session startup and defeat recovery to return to the tavern; accepting the expedition moves to the existing camp before dungeon entry.

## Local-host prototype

- [x] Add a start menu with local and network mode selection.
- [x] Create a local session on the same device and register the local player as host.
- [x] Keep the current dungeon, camp, combat and controls as the first local-host gameplay test.
- [x] Extract procedural dungeon layout generation into game/dungeon-generator.js (pure module; no DOM or Canvas dependencies).
- [x] Extract circle-vs-tile and circle-vs-obstacle collision checks into game/collision.js.
- [x] Extract sub-stepped collision-aware movement into game/movement.js; player and enemy movement use the same function.
- [x] Add Node-based automated tests and GitHub Actions test workflow for Game Core modules.
- [x] Extract a versioned serializable player-state slice and publish it into the local session snapshot.
- [x] Extract a versioned world-state snapshot, including active/suspended scenes, map data, props, loot, enemies and AI state.
- [x] Add a fixed 30 Hz simulation clock independent of rendering.
- [x] Implement a DOM- and Canvas-free authoritative gameplay runtime for player movement, enemy AI, melee/projectile combat, damage, death and loot.
- [x] Connect the browser client to that runtime through input intent and render its live entity state.
- [x] Cover scene changes and floor replacement with runtime tests; clear scene-bound projectiles and buffered attacks on transitions.
- [ ] Add session teardown/restart handling and visible session diagnostics.
- [ ] Only after the shared core exists, attach a real host runtime and LAN transport.

The local host still runs in the browser tab and does not provide network multiplayer. However, the gameplay simulation itself is now a reusable DOM-free runtime; the next substantial milestone is running it in a real host process and connecting clients over LAN.

## Planned work — recommended order

### RPG foundation — first playable progression slice

- [x] Add versioned RPG state: level, experience, free attribute points, strength, agility and inventory stacks.
- [x] Award 25 experience for each defeated enemy; each level grants one attribute point.
- [x] Strength adds 3 melee damage per point; agility adds 5% movement speed per point; bow damage is unchanged.
- [x] Add a 50% independent monster-essence drop chance and pickup into inventory.
- [x] Add a characteristics view inside the inventory.
- [x] Replace the animated player sprite with a temporary placeholder matching the inventory portrait.
- [x] Replace the placeholder with animated procedural 2D sprites for the player and all enemies (`client/character-sprites.js`); hand-drawn art can replace them later behind the same keys.
- [ ] Playtest progression and item pickup on the target phone.

### 1. Stabilise the current gameplay loop

- [ ] Continue mobile playtesting using `BROWSER_TEST_CHECKLIST.md`: startup, movement, collision, combat, overlays, camp, floor transition and restart.
- [ ] Fix any reproducible bugs before adding several new systems at once.
- [ ] Check performance and touch-control usability on the target phone.
- [ ] Review combat balance: attack reach, timing, damage, enemy damage and spacing.

### 2. Improve enemy behaviour

- [ ] Prevent enemies from detecting or pursuing the player through solid walls.
- [ ] Add navigation around walls so enemies can reach the player through corridors instead of trying to move directly toward them.
- [x] Improve enemy attack feedback and hit reactions (telegraphs, stagger, damage numbers; needs phone playtest).
- [ ] Keep enemy decision-making separate from rendering and shared entity health.
- [x] Add distinct enemy types with their own behaviours: skeleton, goblin archer, crypt brute (needs phone playtest).

### 3. Complete basic player combat and survival

- [ ] Playtest the fireball on mobile: enemy hit, wall hit, multiple targets, caster self-damage and cooldown.

- [ ] Add a clear player defeat state and a reliable restart / continue flow.
- [x] Improve attack animation and feedback when an enemy is hit or defeated (needs phone playtest).
- [x] Add a player fireball prototype: slow straight projectile, collision-triggered area damage and friendly fire against the caster.
- [x] Add moving fireball light and a brief explosion flash.
- [x] Add a collision-aware player dash with a mobile control and cooldown.
- [ ] Expand ranged combat with a balanced bow and additional projectile/effect options.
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
