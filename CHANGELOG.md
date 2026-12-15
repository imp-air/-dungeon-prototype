## 2026-12-15 — Enemy variety, combat feedback and 2D character sprites

- Added three enemy archetypes in `game/enemy-types.js`: skeleton (melee, unchanged), goblin archer (keeps distance, telegraphed shot, green bolts) and crypt brute (120 HP, slow, resists knockback, telegraphed heavy swing, cannot be staggered). Floor 1 spawns one brute and several archers; deeper floors mix all three.
- `EnemyAI` gained optional telegraphed swings (`attackWindup`, `onWindup`, `onMiss`, `interrupt()`); defaults keep the old behaviour. New `RangedEnemyAI` handles aim / retreat / shoot.
- The runtime now emits serialisable gameplay events (`damage`, `windup`, `attack`, `shoot`) with sequence numbers (`getEventsSince`, `snapshot.events`), plus hit-stun for light enemies and knockback resistance. Snapshots include enemy kind, AI state and windup.
- Client feedback driven only by those events: floating damage numbers, hit sparks and rings, red windup telegraphs, "!" marker, enemy bolts, death animation, screen shake and a red hurt vignette.
- New procedural pixel-art sprites (`client/character-sprites.js`) with idle/walk/windup/attack/hit/death for all enemies and the player (sword, bow and staff sets, dash, shoot, cast). `node tools/render-sprite-preview.mjs out.png` renders a contact sheet.
- Spawned enemies now keep their patrol points (previously lost when the runtime rebuilt their AI) and carry per-type experience.
- Added 34 tests (185 total).

## 2026-12-14 — Fireball lighting and player dash

- Added a moving warm light around the fireball and a short-lived light burst at its explosion point.
- Added a collision-aware player dash with a 1.75-cell travel distance and 1.15-second cooldown.
- Added a mobile dash button beside the right-hand action controls, separate from the left movement joystick; retained the Shift-key shortcut for desktop testing and a short dash trail.
- Added runtime tests for dash distance, cooldown and wall blocking.

## 2026-12-14 — Player fireball prototype

- Added a third player weapon: a slow, straight-flying fireball with a 1.2-cell area blast.
- The blast damages every nearby enemy and also the caster when they are inside its radius; wall and enemy impacts both trigger the explosion.
- Added a distinct fireball visual and aim guide. Weapon button cycles sword → bow → fireball; keyboard shortcuts 1/2/3 select each weapon.
- Added automated coverage for explosive projectile impacts, multi-target area damage and friendly fire.

## 2026-12-09 — Enemy navigation foundation

- Added wall-aware line-of-sight checks for enemy detection.
- Added A* grid pathfinding with diagonal corner protection and obstacle-aware walkability.
- Enemies now pursue through corridors when direct sight is blocked, refreshing routes as the player changes cells.
- Kept existing patrol, contact attack, detection distance and movement speeds.
- Added automated tests for occlusion, route finding, sealed barriers and AI route following.

## 2026-12-09 — Mission-scoped expedition groups

- Added a tavern location selector with one available dungeon and reserved locked slots.
- Split launch into solo and party choices. The local party roster shows the actual local player only; remote players and network invitations are not simulated.
- Added a mission-scoped group model with leader, members, invitation states, launch validation and completion. Solo expeditions are one-member groups.
- Added a separate Social panel entry. Persistent friends/association data remains separate from temporary mission groups and is informational only for now.
- Added tests for solo groups, invitations, acceptance/decline, launch validation and completion.

## 2026-12-09 — Tavern world-state serialization fix

- Added `tavern` to the supported serialized world scene modes. The first local simulation snapshot no longer rejects the newly added tavern scene.
- Added a regression test for serializing and validating a tavern snapshot without a suspended dungeon state.

## 2026-12-09 — Tavern and expedition entry prototype

- Added a walkable tavern as the first in-game location after choosing Local Game. The technical local/network selector remains outside the game world.
- Added a separate tavern layout with wooden floor, fireplace, bar, notice board, stairs, tables, benches and barrels. Furniture collision leaves a clear route from the entrance to the notice board; the staircase has its own unobstructed footprint.
- Added the first quest-board interaction with one available expedition. Accepting it moves the player to the existing camp; the camp-to-dungeon transition and procedural dungeon generator remain in place.
- Death/continue now returns to the tavern and the player can select a new expedition.
- Added a tavern scene mode to the headless runtime and automated tests for the tavern layout, entrance and board route.
- This is a code-drawn prototype, not the final Claude asset integration. Exact artwork, room composition and prop placement remain provisional pending the finished asset pack.

## 2026-12-09 — Level-50 camp guards

- Promoted both camp guards to level 50 and allocated all 49 attribute points by role: swordsman 20 strength / 29 agility; archer 10 strength / 39 agility.
- Applied the existing +5% movement-per-agility-point rule to guard movement. Swordsman chase speed: 3.31; archer approach speed: 3.39 and retreat speed: 2.95.
- Kept guard damage at 50 per hit; the stat assignment does not silently alter established damage.
- Added automated coverage for level, attribute totals and faster movement.

## 2026-12-08 — RPG progression foundation

- Added a versioned RPG state with experience, increasing level thresholds, one attribute point per level, strength, agility and inventory stacks.
- Enemy defeats award 25 XP; strength adds 3 melee damage per point, while agility adds 5% movement speed per point. Bow damage is unaffected.
- Added a 50% independent monster-essence drop chance, pickup handling and inventory count.
- Added an inventory characteristics view with level progress and attribute allocation controls.
- Replaced the animated character sprite with a temporary canvas placeholder matching the inventory portrait; weapon visuals remain omitted.
- Added automated coverage for RPG progression, derived stats and inventory item drops. Mobile visual testing remains outstanding.

## 2026-12-08 — Browser runtime integration and scene-transition hardening

- Connected the browser client directly to `game/headless-runtime.js`: the client sends movement/attack intent and renders the runtime-owned player, enemies, projectiles and loot.
- Gameplay now runs through the DOM-free runtime on a fixed 30 Hz tick; the local session receives player snapshots at 30 Hz and world snapshots at 15 Hz.
- Scene changes now discard projectiles and buffered attacks from the previous scene; added a regression test for this boundary.
- Updated the architecture, roadmap, launch checklist and recovery guide to reflect the actual implementation.
- GitHub Actions passed the runtime test suite and Pages build/deployment for the integration commit. Real-device visual/gameplay testing remains outstanding; no LAN multiplayer is claimed.

## 2026-12-08 — Standalone headless gameplay runtime

- Added a DOM- and Canvas-free runtime that owns player movement, enemy AI, melee and projectile combat, health transitions, enemy death drops, pickup collection and player-death notification.
- The runtime uses the existing shared collision, movement, combat, entity, damage, loot and enemy-AI modules.
- Added integration tests for a 30 Hz movement/chase loop, melee kill and loot, enemy retaliation, one-time player death, pickups and input validation.
- This is the first executable gameplay runtime independent of the browser. The existing browser client remains on its current adapter until parity checks are completed; network transport is not included.

## 2026-12-08 — Headless simulation boundary

- Made browser presentation callbacks optional in the fixed-tick simulation module; the gameplay tick can now be constructed and advanced in Node without DOM or Canvas hooks.
- Kept browser UI updates as optional adapter hooks, without changing gameplay order, timings, or snapshot cadence.
- Added a 30-tick headless regression test to prove the simulation loop does not depend on presentation callbacks.
- This is a testable boundary, not yet a complete standalone server runtime; world collision, movement input, combat effects and enemy actions are still supplied by the runtime adapter.

## 2026-12-08 — Shared damage and healing rules

- Added a DOM-free damage module for applying damage, detecting the exact alive-to-dead transition and invoking death effects once.
- Moved enemy damage/death-drop dispatch, enemy attack damage and healing pickup application from the browser adapter into shared core rules.
- Kept invulnerability timing, loot presentation and health UI in the runtime adapter; no combat values or healing amounts changed.
- Added automated tests for overkill clamping, one-time death callbacks, healing limits and invalid inputs.

## 2026-12-08 — Seeded host random source

- Added a small deterministic PRNG with serializable internal state and stable string-to-seed hashing.
- Local host sessions now receive a reproducible 32-bit seed; dungeon generation and enemy loot use the same host-owned random stream.
- Kept the random source injectable in the existing pure generation and loot modules; no gameplay probabilities or layout rules were changed.
- Added tests for repeatability, state save/restore, seed hashing and invalid values.

## 2026-12-08 — Enemy spawning and death drops extraction

- Moved enemy spawn selection, safe-room filtering, stable IDs and patrol-point generation into a browser-independent spawn planner.
- Moved enemy death drop generation into the loot module with an injectable random source, preserving the existing coin guarantee and 25% heart chance.
- Added tests for floor-scaled enemy counts, safe spawn filtering, collision fallback and loot probability branches.

## 2026-12-08 — Loot and enemy AI core extraction

- Moved pickup range, collected-drop lifecycle and coin/heart pickup decisions into the DOM-free loot module.
- Moved enemy AI into the Game Core directory; patrol, chase, attack and cooldown decisions remain independent of rendering and DOM.
- Added automated tests for loot pickup callbacks and enemy AI state transitions.
- The browser adapter continues to provide player health, currency, world collision and enemy movement implementations.

## 2026-12-08 — Combat runtime extraction

- Moved projectile stepping, wall and enemy collision checks, projectile expiry, melee target selection, hit-once tracking and knockback decisions into the browser-independent combat module.
- The browser runtime now supplies world collision, damage application, entity collections and cleanup callbacks; Canvas rendering remains outside the core.
- Added runtime tests for projectile hits, wall blocking, expiry, melee damage and knockback.
- Preserved the original zero-vector attack-direction behavior and existing combat values.

## 2026-12-08 — Combat rules extraction

- Moved attack-direction normalization, melee-cone target checks, projectile substep calculation and projectile hit geometry into the browser-independent `game/combat.js` module.
- Kept damage application, loot drops, collision-world queries, projectile lifecycle and rendering in the runtime adapter; these still depend on the active game world.
- Added automated tests for direction normalization, melee reach and angular overlap, projectile collision padding and substep calculation.
- No intended combat balance or timing changes.

## 2026-12-08 — Simulation orchestration extraction

- Moved fixed-tick gameplay update ordering and 15 Hz host snapshot scheduling into `game/simulation.js`.
- Kept browser-specific gameplay systems injected through a small runtime adapter; rendering and input remain in the browser layer.
- Added tests for system order, camp/dungeon separation, death handling, host snapshot cadence and invalid tick durations.
- This is an incremental boundary: it does not yet move individual combat or enemy systems out of the browser runtime.

## 2026-12-08 — PostHog game telemetry foundation

- Added privacy-conscious telemetry for application startup, local game-session starts and uncaught runtime errors.
- Telemetry is disabled safely when the project token is not configured; no session replay or automatic click recording is enabled.
- Added a GitHub Pages deployment workflow that injects the PostHog project token from the `POSTHOG_PROJECT_TOKEN` repository variable at build time, keeping it out of tracked source files.
- PostHog receives only technical metadata, build identity and error diagnostics; no account details or player-generated text are collected.
- The Pages workflow requires GitHub Pages to use the GitHub Actions deployment source and the repository variable to be configured.

## 2026-12-08 — Runtime build identification

- Added a shared build-info module with a human-readable game version, unique deployment build ID and release channel.
- Display the active build in the start menu and include it in runtime error reports, so stale browser deployments can be distinguished from current code.
- Bump BUILD_ID for each published deployment; the ID is a deployment label, not a Git commit hash.

## 2026-12-08 — Fixed-step simulation clock\n\n- Added `game/fixed-step.js`, a reusable fixed-step clock configured for 30 gameplay ticks per second.\n- Separated gameplay update timing from Canvas rendering frequency.\n- Bounded catch-up work after long frame stalls to prevent an unbounded update spiral.\n- Added tests for tick accumulation, frame-rate independence, catch-up limits and reset.\n- The update callback and gameplay decisions remain in `index.html`; extracting them into the shared simulation module is the next stage.\n\n## 2026-12-08 — Versioned world-state snapshots

- Added `game/world-state.js` to serialize and validate a transport-safe snapshot of the active scene, dungeon grid, rooms, explored cells, props, loot, enemies and enemy AI state.
- The snapshot preserves the suspended dungeon and return position while the player is in camp.
- Added stable IDs to runtime entities and publish the world snapshot into `LocalHostSession` alongside the player snapshot.
- Capture world snapshots at 15 Hz rather than every rendered frame to limit serialization overhead on mobile devices.
- Extended automated tests for dungeon/camp snapshots, malformed grids and detached session copies.
- The browser runtime still owns gameplay decisions and the animation loop; this milestone establishes a real world-state boundary, not the shared simulation or multiplayer server.

## 2026-12-08 — Versioned player state and browser test checklist

- Added `game/player-state.js` with schema-versioned serialization, validation and application of gameplay-only player fields.
- The local runtime now publishes a detached player snapshot into `LocalHostSession`; render-only/runtime fields are excluded.
- Added `BROWSER_TEST_CHECKLIST.md` with concrete phone launch steps and expected results, and linked it from the README and project guide.
- This does not yet extract the world state, enemy simulation or authoritative fixed tick. Browser/device testing is still required.

## 2026-12-08 — Third Game Core extraction: shared movement and automated tests

- Added `game/movement.js` with collision-aware, sub-stepped axis movement; the player and enemies now use the same implementation.
- Preserved the existing movement speeds, step thresholds, axis sliding and collision callback semantics.
- Added `tests/game-core.test.mjs` covering deterministic generation, tile and obstacle collision, free movement, wall sliding and long-displacement subdivision.
- Added `package.json` with `npm test` and a GitHub Actions workflow to run the Game Core tests on pushes to main and pull requests.
- The browser runtime still owns input interpretation, player state, combat, enemy AI decisions and rendering. Visual behaviour still needs browser/device playtesting.

## 2026-12-08 — Second Game Core extraction: collision rules

- Added game/collision.js with pure circle-vs-tile and circle-vs-obstacle collision checks.
- Updated index.html to select the current scene's obstacle list and delegate collision decisions to the shared module.
- Kept player and enemy movement integration in the browser runtime; the extracted module only decides whether a world-space position is blocked.
- Compared the new collision function against the previous implementation across 20,000 randomized cases with matching results.

## 2026-12-08 — First Game Core extraction: dungeon generation

- Added game/dungeon-generator.js, a DOM- and Canvas-independent module that creates the dungeon grid, rooms, two-cell corridors, gates, floor exit and map bounds.
- Updated index.html to consume the returned layout while keeping player resets, props, enemy spawning and UI updates in the existing runtime.
- Preserved the current generation rules and made the random source injectable for deterministic testing.
- This is the first extracted Game Core slice, not yet a shared authoritative simulation; movement, combat, enemies and the main loop remain in index.html.

## 2026-12-08 — Start menu and local-host session bootstrap

- Added a mode-selection screen with Local Game and Network Game.
- Local Game now creates a local host session, registers the same-device player as host (1/8), and only then starts the existing game loop.
- Network create/connect options are shown as planned but disabled; no fake network connection is attempted.
- Added ARCHITECTURE.md and documented the next migration step: extract a shared Game Core from index.html.
- The current gameplay simulation remains in index.html; this milestone establishes session startup, not multiplayer or a separate host process.

## 2026-12-07 — Dungeon and camp scene transitions

- Added a stone gate in the first dungeon room and a separate green camp clearing with a matching return gate.
- Added contextual interaction near gates through an on-screen button and the `E` keyboard key.
- Preserve the dungeon grid, rooms, player position, enemies and enemy AI state while visiting camp; returning resumes the same dungeon instance.
- Camp currently uses a simple bright grass palette and disables dungeon combat, lighting and map UI. Outdoor lighting and camp decoration remain future work.

## 2026-12-07 — Overall development roadmap

- Added `DEVELOPMENT_ROADMAP.md` with the project's direction, completed prototype systems, recommended work order and later milestones.
- Linked the roadmap from the README and project guide; kept it distinct from the player-settings list.

## 2026-12-07 — Camera zoom and settings roadmap

- Increased the isometric tile scale from 28px to 32px for a closer camera view.
- Increased the player's screen-space light radius from 230px to 263px to keep its approximate world-space coverage consistent.
- Added `SETTINGS_ROADMAP.md` to track future player-facing settings; camera zoom is the first confirmed item.

# Changelog

## 2026-12-08 — Fixed-step startup timing fix
- Fixed the first `requestAnimationFrame` callback occasionally producing a negative elapsed time when the previous timestamp was initialized with `performance.now()`.
- Added safe frame-delta normalization: first frame is zero, backwards timestamps clamp to zero, and long frames remain capped.
- Added regression tests for startup, backwards timestamps, long frames, and invalid timestamp inputs.


## 2026-12-07 — Longer active swing and edge collision

- Separated attack hit-window timing from the visual slash animation: the hit window now lasts 0.42 seconds while the animation remains 0.28 seconds.
- Expanded angular hit detection by the enemy's apparent body radius, so targets overlapping the drawn cone near either edge can register.
- Kept one-hit-per-enemy protection for each swing.


## 2026-12-07 — Sustained melee attack window

- Changed melee attacks from a single instant hit check to a 0.28-second active window that checks for targets throughout the animation.
- Prevented repeated damage to the same enemy during one swing.
- Reduced the visible sector radius to the actual 1.18-cell attack reach; enemy body radius remains part of collision detection only.


## 2026-12-07 — Melee hitbox and visual alignment

- Rebuilt the slash sector in world coordinates using the dungeon's isometric transform, so the visual cone follows the same geometry as hit detection.
- Included the target's body radius in melee collision, allowing hits when the visible attack edge reaches the enemy.

## 2026-12-07 — Melee arc and knockback tuning

- Set the melee hit cone and visible slash arc to 60 degrees total, centred on the player's facing direction.
- Added a short, collision-aware pushback to enemies hit by the player's attack, reducing the need to retreat several cells before attacking again.

Meaningful project changes are recorded here. Newest entries go first.

## 2026-12-07 — Entity foundation and first enemy combat prototype

- Extracted shared entity health, damage, healing, hit feedback, death state and entity collection into `entities.js`.
- Extracted enemy decision-making into `enemy-ai.js`: room patrol, player detection, pursuit and melee attack.
- Converted the page to native JavaScript ES modules; no bundler or build step is required.
- Added up to seven test enemies across later rooms, enemy health bars, player health UI, directional melee attack button and Space-key attack.
- Added basic enemy retaliation, player invulnerability frames and collision-aware enemy movement.
- Updated the project guide and README to document the modular structure and current prototype.


Meaningful project changes are recorded here. Newest entries go first.

## 2026-12-07 — Map overlay stacking fix

- Moved the map overlay outside the HUD container and raised its stacking order so it reliably covers the game canvas and controls.
- The map remains hidden until the player taps the map button.

## 2026-12-07 — On-demand map overlay

- Removed the always-visible minimap from the HUD.
- Added a `Карта` button that opens the full dungeon map in a centered overlay.
- Added close button, backdrop click and Escape-key dismissal. The overlay blocks gameplay input while open.

## 2026-12-07 — Minimap markup and script parsing fix

- Corrected escaped newline characters that had been inserted into the HTML and JavaScript while adding the minimap. The invalid JavaScript prevented the game script from running, so the minimap could not appear.
- Verified that the minimap markup, renderer, and animation-frame call are present in the latest `index.html`.

## 2026-12-07 — Full-dungeon minimap

- Added a compact minimap in the upper-right HUD.
- Shows all generated rooms and corridors as a top-down floor layout, plus the player's current position and facing direction.
- The map bounds are recalculated after every dungeon generation. No fog of war; the entire layout is visible for navigation.

## 2026-12-07 — Softer shadow penumbra

- Increased blur on the darkness-mask composite and added matching blur to the colored-glow composite.
- Both layers now soften the visibility polygon edge so shadows fade more naturally around corners instead of ending as a hard straight line.
- The blur is intentionally moderate; verify the result on the target phone for any light bleed.

## 2026-12-07 — Fix glow leakage and diagonal wall gaps

- Clipped the player's amber glow to the same wall-aware visibility polygon as the darkness cutout, so colored light no longer paints through room boundaries.
- Added supercover checks for rays crossing exact grid corners; both side-adjacent cells are checked before entering the diagonal cell.
- Increased angular sampling and removed time-based visibility refresh while moving to reduce shadow contour jitter.
- Reduced the mask blur slightly. Device testing is still required, especially around diagonal corners and while moving.

## 2026-12-07 — More reliable wall shadows and softer edges

- Replaced fixed-distance ray sampling with grid traversal so rays cannot skip narrow wall cells at corners.
- Increased angular sampling around wall corners to reduce shadow gaps.
- Applied a subtle blur when compositing the darkness mask to soften the transition into shadow.
- Mobile performance and visual quality still require real-device testing.

## 2026-12-07 — Wall-aware amber lighting and camera framing

- Increased tile scale from 24 to 28 for a closer camera view.
- Added a cached ray-cast visibility polygon around the player; nearby wall cells now block the player's light and create corner shadows.
- Increased the player's light radius and shifted the glow from pale warm-white toward amber/orange.
- Updated project documentation. Mobile performance and visual edge cases still need real-device testing.

## 2026-12-07 — Lighting separation and project documentation

- Reworked `drawLighting()` so the darkness mask and warm glow use separate offscreen canvases.
- Restricted `destination-out` to the darkness mask; the glow now uses a separate layer with screen blending.
- Added explanatory comments around major code sections.
- Added `README.md` and `PROJECT_GUIDE.md` with architecture, current status, recovery and safe-editing instructions.
- Browser rendering has not yet been visually verified on the user's device. Check the published Pages build after deployment.

## Previous implementation baseline

- Single-file HTML/CSS/JavaScript Canvas game.
- Procedural isometric dungeon with 14 rooms and two-cell-wide corridors.
- Mobile joystick, camera follow and rounded wall collision.
- Initial player-centred radial lighting.


## 2026-12-14 — Mobile dash control placement

- Moved the dash button from the movement-joystick area to the right-hand action area, beside the weapon button and above the right action joystick.
- Left thumb remains dedicated to movement; the right thumb can trigger dash independently.
