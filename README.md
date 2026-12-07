# Dungeon Prototype

A small browser-playable isometric dungeon prototype. The game uses native JavaScript modules and runs directly in the browser without a build step.

## Play

GitHub Pages: https://imp-air.github.io/-dungeon-prototype/

Open on a phone in landscape orientation. The browser version asks you to rotate the phone; it does not force orientation itself.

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

- `index.html` — page shell, world generation, movement, rendering, lighting, input and combat integration.
- `entities.js` — shared entity health, damage, healing, life cycle and collection.
- `enemy-ai.js` — first enemy decision logic: patrol, detection, pursuit and attack.
- `README.md` — project overview and how to run it.
- `PROJECT_GUIDE.md` — recovery notes, architecture and safe editing workflow.
- `CHANGELOG.md` — chronological list of changes.
- `SETTINGS_ROADMAP.md` — planned player-facing settings to implement later.
- `DEVELOPMENT_ROADMAP.md` — overall project stages, current implementation status and future milestones.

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


## Cooperative multiplayer direction

The confirmed target is a shared party run for 5–8 players (maximum 8), with either a player-host or a separate dedicated host. The planned model is host-authoritative: clients send input intent, while the host owns movement validation, world state, AI, combat and loot.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the module boundaries, protocol draft, LAN/Android hosting constraints and migration sequence. The new `client/`, `game/`, `network/` and `server/` files are scaffolds only; multiplayer is not active and the existing single-player game remains in `index.html`.

The first network milestone is two clients on a LAN, then load tests toward eight players. Initial targets (20–30 simulation ticks/sec and 15–20 snapshots/sec) are engineering goals to validate, not performance guarantees. Redmi 9A with 2 GB RAM is an experimental host candidate, not yet a supported platform.
