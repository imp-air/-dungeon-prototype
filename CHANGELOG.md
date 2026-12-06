# Changelog

Meaningful project changes are recorded here. Newest entries go first.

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
