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

## How to run

Open the GitHub Pages link on a phone and rotate it to landscape. The page displays a rotation prompt in portrait mode. The browser version cannot reliably force orientation lock; an Android wrapper may request landscape later.

## Current implementation

- Single-file application. The whole game is inside `index.html`.
- Dungeon generation: 48 x 48 logical grid, 14 randomly placed rooms, two-cell-wide corridors.
- Rendering: isometric tiles drawn in diagonal order; low wall faces are drawn on exposed edges. `TILE=28` sets the closer camera framing.
- Player: simple pixel-art character; camera follows the player.
- Collision: circular player-vs-tile collision with sub-stepped movement to reduce corner snagging.
- Controls: virtual joystick; keyboard arrows/WASD for desktop testing.
- Lighting: dark overlay and warm glow use separate offscreen canvases. The player's light is clipped to a ray-cast visibility polygon. Rays traverse grid cells with DDA-style stepping and inspect both side cells when crossing an exact grid corner (supercover) to prevent diagonal leaks. The visibility polygon is recalculated whenever the player moves, rather than on a fixed timer, to reduce contour jitter. The hero's amber glow is clipped to the same visibility polygon as the darkness opening. The darkness-mask and colored-glow composites both use a 7px blur to soften the penumbra around corners. Verify on device that the softer edge does not create noticeable light bleed.
- Current player light radius: 230 screen pixels. Glow tint is stronger amber/orange.
- `LIGHT_SOURCES` remains reserved for future torches or other scenery lights; environmental lights do not yet have wall occlusion.

## Code map

- `drawMinimap()` — renders the full dungeon layout and player marker in a separate canvas inside the centered map overlay. Open and close it with `mapToggle` / `mapClose`. The overlay is a direct child of `body`, outside `#hud`, with a high stacking order so it reliably covers the entire game. Keep HTML/JavaScript source line breaks as actual newlines; escaped `\\n` outside strings will break script parsing. `mapBounds` is recalculated by `generate()`.

Search for these functions/constants in `index.html`:

- `generate()` — creates rooms and corridors and places the player.
- `solid()` and `move()` — collision and movement.
- `iso()` and `screenPoint()` — world-to-isometric and screen coordinate conversion.
- `drawTile()` and `drawPlayer()` — scene rendering.
- `LIGHT_SOURCES`, `getVisibilityPolygon()` and `drawLighting()` — light sources, wall occlusion and lighting.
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

- Wall-aware player lighting has been added, but its performance and shadow edges still require testing on the target phone.
- Environmental light sources are not placed in the generated dungeon yet.
- Enemies, melee combat, bow/projectiles and inventory are not implemented.
- Browser gameplay should be stabilized before APK packaging.
- APK route planned: Capacitor plus a cloud build workflow if feasible, without requiring a local PC. Signing credentials must remain private and must never be pasted into chat or committed.
