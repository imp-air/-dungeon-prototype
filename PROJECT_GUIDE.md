# Project Guide and Recovery Notes

This file is the project's operational notebook. It is intended to make the project understandable and recoverable even if the original ChatGPT conversation or account context is unavailable.

## Project identity

- Name: Dungeon Prototype
- Repository: https://github.com/imp-air/-dungeon-prototype
- Main branch: `main`
- Main game file: `index.html`
- Published browser build: https://imp-air.github.io/-dungeon-prototype/
- Technology: plain HTML, CSS, JavaScript and Canvas; no game engine or build step.
- Target: mobile browser first, Android APK later.
- Visual direction: pixel-art, isometric dungeon.

## Project planning

- `DEVELOPMENT_ROADMAP.md` is the high-level development plan: completed prototype systems, recommended next stages and later milestones.
- `SETTINGS_ROADMAP.md` is only for player-facing options; it is not a substitute for the overall development plan.
- Keep both roadmaps aligned when scope or priorities change.

## How to run

Open the GitHub Pages link on a phone and rotate it to landscape. The page displays a rotation prompt in portrait mode. The browser version cannot reliably force orientation lock; an Android wrapper may request landscape later. For the concrete phone test after a code update, follow [BROWSER_TEST_CHECKLIST.md](BROWSER_TEST_CHECKLIST.md); it lists the expected result for each step.

## Current implementation

- Modular browser application using native JavaScript ES modules; no bundler or build step.
- `index.html` owns browser input, Canvas rendering, lighting, HUD and the render loop. It sends movement/attack intent to `game/headless-runtime.js`, which owns live gameplay state and advances at 30 Hz through `game/fixed-step.js`.
- `entities.js` contains reusable entity health/damage/lifecycle primitives and the entity collection.
- `enemy-ai.js` contains the first enemy brain, isolated from rendering and health logic.
- Dungeon generation: game/dungeon-generator.js is a DOM/Canvas-independent Game Core module. It returns the 48 x 48 logical grid, up to 14 randomly placed rooms, two-cell-wide corridors, start/exit locations and map bounds. The random source can be injected. Player reset, dungeon props and enemy spawning remain in index.html.
- Collision: game/collision.js contains pure circle-vs-tile and circle-vs-obstacle checks. The browser runtime passes the active world and either camp obstacles or dungeon props.
- Movement: game/movement.js contains shared sub-stepped, axis-separated movement. Player and enemy movement both call it with the current scene's collision function; input interpretation and player facing remain in index.html.
- Player state: `game/player-state.js` serializes and validates a versioned player snapshot without render-only fields, including RPG progression and inventory. `game/rpg.js` owns experience thresholds, level-ups, attribute points and derived movement/melee values.
- World state: `game/world-state.js` serializes and validates a versioned snapshot of the active map, rooms, obstacles, exploration grid, loot, enemies and their AI state. While in camp, it also retains the suspended dungeon and its player return position.
- Local session: `game/local-session.js` stores detached player and world snapshots and exposes them through `getSnapshot()`; it validates world snapshots before accepting them.
- Gameplay runtime: `game/headless-runtime.js` is DOM-/Canvas-free and owns player movement, enemy AI, melee and projectile combat, damage, death, loot, pickups and scene-aware updates. The browser renders the runtime's entity objects; the same module can later run in a server host.
- Fixed-step timing: `game/fixed-step.js` accumulates render-frame time and invokes gameplay updates in constant 1/30-second ticks, with bounded catch-up after long stalls.
- Automated tests: `tests/game-core.test.mjs` covers generation, collision, movement, fixed-step timing, player serialization, world snapshots and detached session snapshots. Run with `npm test` (Node.js 22+). GitHub Actions runs the suite on pushes to main and pull requests.
- Rendering: isometric tiles drawn in diagonal order; low wall faces are drawn on exposed edges. `TILE=32` sets the closer camera framing. The player's screen-space light radius is 263px to preserve approximately the same world-space coverage after zooming in. Camera zoom should eventually become a player-facing setting; see `SETTINGS_ROADMAP.md`.
- Player: temporary canvas-drawn placeholder matching the inventory character portrait; full character animation and weapon poses are deferred. The player is an `Entity` with 100 health.
- Entity system: shared `Entity` class supports health, damage, healing, death state and hit flash. `EntityManager` stores enemies and removes defeated entities.
- First enemy: up to seven dungeon stalkers spawn in later rooms. Each has 45 health and patrols its room, detects the player within 5.2 cells, chases, and attacks within 0.88 cells. Enemy decisions live in `enemy-ai.js`; entity health is in `entities.js`.
- RPG: each defeated enemy awards 25 experience; the first level requires 100 XP and each subsequent level requires 100 more XP than the previous one. Every level grants one attribute point. Strength adds 3 melee damage per point; agility adds 5% movement speed per point. Bow damage is unaffected. Enemy drops always include a coin, retain the 25% heart chance and independently have a 50% chance to drop monster essence, which is added to the inventory when collected.
- Combat: weapon selector cycles sword, bow and fireball (keyboard 1/2/3). The fireball travels slowly in a straight line, casts a warm moving light, explodes on enemy or wall collision with a brief light flash, deals area damage to nearby enemies and also damages its caster when within the blast radius. Bow and melee remain separate attacks. On-screen attack button and Space key start the selected attack.
- Dash: the mobile РЫВОК button near the movement joystick triggers a 1.75-cell collision-aware burst in the current movement direction (or facing direction while stationary), with a 1.15-second cooldown. Shift triggers the same action during desktop testing. A dash stops at walls and does not change normal walking speed. Melee starts a melee attack with a 0.28-second visual animation and a separate 0.42-second active hit window (1.5 times longer), plus a 0.42-second cooldown. Hit detection runs throughout the active window, so rotating the player can sweep the cone across targets; each enemy can take damage only once per swing. The nominal cone is 60 degrees, with angular collision padding based on the enemy's body radius so edge overlaps are not missed. Collision reach also includes the target body radius, while the visible sector displays the 1.18-cell base reach. The slash sector is drawn in world coordinates with the dungeon's isometric transform. A successful hit pushes the enemy away by about 0.32 cells using collision-aware movement. Enemies retaliate for 9 damage; player has 100 health and a brief 0.72-second invulnerability window. Player and enemies have health bars.
- Collision: circular player-vs-tile collision with sub-stepped movement to reduce corner snagging.
- Controls: virtual joystick; keyboard arrows/WASD for desktop testing.
- Lighting: dark overlay and warm glow use separate offscreen canvases. The player's light is clipped to a ray-cast visibility polygon. Rays traverse grid cells with DDA-style stepping and inspect both side cells when crossing an exact grid corner (supercover) to prevent diagonal leaks. The visibility polygon is recalculated whenever the player moves, rather than on a fixed timer, to reduce contour jitter. The hero's amber glow is clipped to the same visibility polygon as the darkness opening. The darkness-mask and colored-glow composites both use a 7px blur to soften the penumbra around corners. Verify on device that the softer edge does not create noticeable light bleed.
- Current player light radius: 263 screen pixels (scaled with the current 32px tile size to preserve world-space coverage). Glow tint is stronger amber/orange.
- `LIGHT_SOURCES` remains reserved for future torches or other scenery lights; environmental lights do not yet have wall occlusion.

## Startup and local-host flow

- The page opens at the mode-selection menu; the game loop does not start until the player chooses Local Game.
- Network mode currently displays disabled create/connect placeholders and does not open a socket.
- Selecting Local Game creates a LocalHostSession from game/local-session.js, registers local-player as both host and player, then starts the existing game loop.
- Dungeon generation, collision, movement, fixed-step timing, gameplay simulation, player serialization and world snapshot serialization now live in DOM-free Game Core modules under `game/`. `index.html` supplies input and rendering; `game/headless-runtime.js` owns the live player/enemy simulation. The local session receives player snapshots at 30 Hz and validated world snapshots at 15 Hz. This is still a same-device host, not a network server.
- The current local session supports up to eight player slots as a target record, but only one local player is registered. This is not a multiplayer test yet.

## Expedition and social model

- `game/expedition-group.js` defines a mission-scoped group independently of persistent social identity. Each group has its own ID, mission ID, leader, members, invitations and lifecycle status. Solo expeditions are one-member groups. Invitations can be pending, accepted or declined; launch is blocked while invitations remain pending.
- The tavern exposes one available expedition, reserved locked location slots, and solo/party launch choices. The local roster contains only the real local player; no simulated remote players or network invitations are claimed.
- The inventory has a separate Social panel for persistent status, friends and future guild/association information. It is separate from the temporary expedition group.

## Code map

- `drawMinimap()` — renders the full dungeon layout and player marker in a separate canvas inside the centered map overlay. Open and close it with `mapToggle` / `mapClose`. The overlay is a direct child of `body`, outside `#hud`, with a high stacking order so it reliably covers the entire game. Keep HTML/JavaScript source line breaks as actual newlines; escaped `\\n` outside strings will break script parsing. `mapBounds` is recalculated by `generate()`.

Search for these functions/constants in `index.html`:

- `generate()` — requests a layout from `game/dungeon-generator.js`, resets player state and spawns enemies.
- `enterCamp()` / `returnToDungeon()` — switch between the camp and the preserved dungeon scene.
- `interact()` / `updateInteractionUI()` — handle gate proximity and the contextual interaction button.
- `drawGate()` / `drawCampTile()` — render the simple gates and camp floor.
- `spawnEnemies()` — creates test enemies and attaches their separate AI controllers.
- `performAttack()` / `drawAttackEffect()` — directional melee damage and visual sweep.
- `moveEntity()` / `drawEnemy()` — enemy movement collision and rendering.
- `solid()` — supplies the active scene's world and obstacles to `game/collision.js`.
- `move()` / `moveEntity()` — adapt player input or enemy AI displacement to the shared `game/movement.js` function.
- `iso()` and `screenPoint()` — world-to-isometric and screen coordinate conversion.
- `drawTile()` and `drawPlayer()` — scene rendering.
- `LIGHT_SOURCES`, `getVisibilityPolygon()` and `drawLighting()` — light sources, wall occlusion and lighting.
- `game/dungeon-generator.js`, `game/collision.js`, `game/movement.js`, `game/player-state.js`, `game/world-state.js`, `game/local-session.js`, `entities.js` and `enemy-ai.js` are loaded as native ES modules; preserve their relative paths.
- `frame()` — main animation loop and draw order.
- `setJoy()` — mobile joystick conversion.

## Editing and recovery procedure

1. Open the repository and confirm the branch is `main`.
2. Fetch the current `index.html` from `main`; do not overwrite it with an older local copy.
3. Make a backup commit before a risky structural change. Git history is the rollback mechanism.
4. Make small, focused commits. Use messages that describe the actual change.
5. After each write, fetch the file again and inspect the changed area.
6. Check the GitHub Pages deployment/status before concluding that a change is live. Pages may take time to publish a commit.
7. Test on the phone in landscape. Do not claim a visual/browser test has passed unless it was actually performed.
8. Update `CHANGELOG.md` after meaningful changes and update this guide when architecture, controls, or project status changes.

## GitHub recovery basics

- The repository is the durable source of truth; the chat conversation is not the only copy of the project.
- GitHub commit history preserves earlier versions of tracked files. If a change breaks the game, restore the previous working version from the file's history or revert the offending commit.
- Keep the repository private or public according to the owner's preference; either way, never commit passwords, access tokens, signing keys, or other secrets.
- Keep access to the GitHub account secured with a current recovery email and multi-factor authentication. Store recovery codes somewhere safe outside the repository.
- If the original assistant/chat is unavailable, this guide plus `README.md`, `CHANGELOG.md`, and the Git history should provide the project context needed to continue.

## Current known limitations / next milestones

- Scene transitions are implemented as a prototype; the camp is currently only a plain green clearing. Daylight rendering, camp decoration and a more complete base-camp layout remain future work.
- Player-facing settings are not implemented yet. Track planned options in `SETTINGS_ROADMAP.md`; camera zoom is the first confirmed item.

- Wall-aware player lighting has been added, but its performance and shadow edges still require testing on the target phone.
- Environmental light sources are not placed in the generated dungeon yet.
- One enemy type, melee, bow and a first fireball prototype are implemented. The fireball currently uses fixed prototype values and needs mobile balance/visual testing. Enemy variety, additional ranged options, death animations and balance remain future work.
- Browser gameplay should be stabilized before APK packaging.
- APK route planned: Capacitor plus a cloud build workflow if feasible, without requiring a local PC. Signing credentials must remain private and must never be pasted into chat or committed.
