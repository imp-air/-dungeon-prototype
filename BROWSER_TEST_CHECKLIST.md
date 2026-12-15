# Browser Launch Test Checklist

Use this checklist after opening the published GitHub Pages build on the phone:

https://imp-air.github.io/-dungeon-prototype/

Test in landscape orientation. This is a visual/gameplay smoke test; the automated Node tests do not replace it.

## 1. Startup

- [ ] The page loads without a blank screen or visible JavaScript error panel.
- [ ] The start menu appears with **Локальная игра** and **Сетевая игра**.
- [ ] Tap **Локальная игра** once.
- [ ] The menu disappears and the dungeon appears.
- [ ] The top-left hint says **ЛОКАЛЬНЫЙ ХОСТ · ИГРОК 1/8** and shows a session ID.

Expected: local session starts and the existing game loop begins. This is still a same-device prototype, not multiplayer.

## 2. Movement and collision

- [ ] Move with the left virtual joystick in all four diagonal directions.
- [ ] Release the joystick; the character stops.
- [ ] Walk into a wall from several angles.
- [ ] Move along a wall while holding a diagonal direction.

Expected: the character moves smoothly, does not pass through walls, and can slide along a wall instead of getting completely stuck.

## 3. Dungeon and combat

- [ ] Check that the dungeon has rooms, corridors, walls and the player light.
- [ ] Find an enemy and approach it.
- [ ] Let an enemy attack; check that the player health value/bar decreases.
- [ ] Attack an enemy with the attack control.
- [ ] Switch between sword and bow if the bow control is available.

Expected: enemies move and attack; health changes; attacks affect enemies. Report any freezing, missing effects or controls that stop responding.

## 4. Interface

- [ ] Open and close **Карта**.
- [ ] Open and close **Инвентарь**.
- [ ] Check that the overlays cover the game and can be dismissed.
- [ ] Check that the health bar and floor number remain readable.

## 5. Camp and floor transition

- [ ] Find the stone gate in the first room and approach it.
- [ ] Use the contextual interaction button to enter the camp.
- [ ] Walk around the camp and return through its gate.
- [ ] Find the exit marker in the dungeon and use it to descend to the next floor.

Expected: the camp loads, the return gate works, and the next floor generates. Returning from camp should preserve the current dungeon instance.

## 6. Death and restart

- [ ] If practical, allow the player to lose all health.
- [ ] Check that the defeat overlay appears.
- [ ] Tap its return button.

Expected: the game restarts into the camp flow without a blank screen or stuck controls.

## 7. Network menu — informational only

- [ ] Open **Сетевая игра** and check that the two options are visible but disabled.
- [ ] Return to the main menu.

Expected: this is intentional. LAN hosting and connecting are not implemented yet; do not treat disabled network buttons as a bug.

---

## What to send back

A short report is enough:

1. **Works:** the checklist sections that passed.
2. **Broken:** the step number and what happened instead.
3. **Device/browser:** phone model and browser name, if known.
4. **Screenshot/video:** only if the issue is visual or difficult to describe.

If the page looks unchanged immediately after a commit, wait for GitHub Pages to finish deploying, then reload the page. A successful repository commit does not guarantee that the published page has updated yet.

## Enemy variety and feedback (build 2026.12.15.01)

- Floor 1 shows skeletons, goblin archers (green, bow) and one armoured brute (horned helmet, spiked club).
- Archer: red dashed aim line and "!" for half a second, then a green bolt; backs away when you get close; a hit interrupts the aim.
- Brute: red circle on the ground and "!" before a heavy swing; stepping out of the circle avoids the hit; slow; barely pushed back.
- Every hit shows a damage number and sparks; kills show a gold number and a collapse animation; getting hurt shakes the screen and flashes red edges.
- Player sprite changes with the selected weapon (sword / bow / staff) and plays walk, attack, dash and death animations.
- Report any stutter on the phone: sprites are cached, but this was not measured on a real device.

## What this build changed internally

The browser sends movement and attack intent to the DOM-free `game/headless-runtime.js` at a fixed 30 Hz. That runtime owns movement, enemy AI, melee and projectile combat, damage, loot and death handling; the browser renders its entities. The local session stores versioned player snapshots at 30 Hz and world snapshots at 15 Hz. Scene changes clear projectiles and buffered attacks so actions do not leak between the dungeon and camp. This remains a same-device host, not LAN multiplayer. This build intentionally changes enemy sprites, animations, attack telegraphs and combat feedback; check these on a real phone.
