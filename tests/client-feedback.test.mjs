import test from "node:test";
import assert from "node:assert/strict";
import { SPRITE_KEYS, getCharacterSprites } from "../client/character-sprites.js";
import { pickEnemyAnimation, pickPlayerAnimation, loopFrame } from "../client/actor-anim.js";
import { CombatFx } from "../client/combat-fx.js";

test("every character has all core animations with visible, in-bounds, deterministic frames", () => {
  for (const key of SPRITE_KEYS) {
    const sprites = getCharacterSprites(key);
    for (const name of ["idle", "walk", "windup", "attack", "hit", "death"]) {
      const frames = sprites.animations[name];
      assert.ok(frames?.length > 0, key + " lacks " + name);
      for (const frame of frames) {
        assert.equal(frame.width, sprites.width);
        assert.ok(frame.opaqueCount() > 20, key + ":" + name + " frame is empty");
      }
    }
    assert.equal(sprites.animations.walk.length, 6);
    assert.equal(sprites.animations.death.length, 5);
    assert.ok(sprites.anchor.y < sprites.height);
    // Idle sprite must not touch the buffer border (would be clipped).
    const b = sprites.animations.idle[0].bounds();
    assert.ok(b.minX > 0 && b.minY > 0 && b.maxX < sprites.width - 1 && b.maxY < sprites.height - 1, key);
  }
  const again = getCharacterSprites("dungeon-brute");
  assert.equal(again, getCharacterSprites("dungeon-brute"), "sprite sets are cached");
  assert.throws(() => getCharacterSprites("nope"), RangeError);
});

test("player sets expose the animations their weapon needs", () => {
  assert.ok(getCharacterSprites("player-bow").animations.shoot);
  assert.ok(getCharacterSprites("player-fireball").animations.cast);
  for (const w of ["sword", "bow", "fireball"]) assert.ok(getCharacterSprites("player-" + w).animations.dash);
});

test("enemy animation priority: hit > windup > attack > walk > idle", () => {
  assert.equal(pickEnemyAnimation({ hitFlash: 0.1, windup: 0.3, windupTotal: 0.5 }).name, "hit");
  assert.equal(pickEnemyAnimation({ stagger: 0.1, moving: true }).name, "hit");
  const wind = pickEnemyAnimation({ windup: 0.5, windupTotal: 0.5 });
  assert.deepEqual(wind, { name: "windup", frame: 0 });
  assert.equal(pickEnemyAnimation({ windup: 0.01, windupTotal: 0.5 }).frame, 2);
  assert.equal(pickEnemyAnimation({ attackAge: 0.05 }).name, "attack");
  assert.equal(pickEnemyAnimation({ attackAge: 1, moving: true }).name, "walk");
  assert.equal(pickEnemyAnimation({}).name, "idle");
});

test("player animation covers death, hit, dash, sword swing and ranged shots", () => {
  assert.equal(pickPlayerAnimation({ alive: false, deathAge: 10 }).frame, 4);
  assert.equal(pickPlayerAnimation({ invulnerability: 0.7 }).name, "hit");
  assert.equal(pickPlayerAnimation({ invulnerability: 0.3, dashing: true }).name, "dash");
  assert.equal(pickPlayerAnimation({ swordProgress: 0.5 }).name, "attack");
  assert.equal(pickPlayerAnimation({ weapon: "bow", shotAge: 0.05 }).name, "shoot");
  assert.equal(pickPlayerAnimation({ weapon: "fireball", shotAge: 0.05 }).name, "cast");
  assert.equal(pickPlayerAnimation({ weapon: "bow", shotAge: 5, moving: true }).name, "walk");
});

test("looping frames wrap and one-shot animations hold the last frame", () => {
  assert.equal(loopFrame("walk", 6, 0), 0);
  assert.ok(loopFrame("walk", 6, 123.4) < 6);
  assert.equal(loopFrame("death", 5, 99), 4);
});

test("combat fx turns damage events into numbers, sparks, shake and a death ghost", () => {
  const fx = new CombatFx(() => 0.5);
  fx.handleEvent({ type: "damage", targetKind: "dungeon-stalker", x: 3, y: 4, amount: 24, killed: false, source: "melee" });
  assert.equal(fx.texts[0].text, "24");
  assert.ok(fx.sparks.length > 0 && fx.ghosts.length === 0);
  fx.handleEvent({ type: "damage", targetKind: "dungeon-stalker", x: 3, y: 4, amount: 10, killed: true, source: "arrow" });
  assert.equal(fx.ghosts.length, 1);
  assert.equal(fx.ghosts[0].kind, "dungeon-stalker");
  fx.handleEvent({ type: "damage", targetKind: "player", x: 1, y: 1, amount: 9, killed: false });
  assert.ok(fx.hurtFlash > 0 && fx.shakeTime > 0);
  assert.equal(fx.texts.at(-1).text, "-9");
  fx.handleEvent({ type: "windup", id: "x" });
  const before = fx.texts.length;
  fx.update(5);
  assert.equal(fx.texts.length, 0, "numbers expire");
  assert.ok(before > 0);
  assert.equal(fx.hurtFlash, 0);
  assert.deepEqual(fx.shakeOffset(), { x: 0, y: 0 });
});

test("combat fx keeps its buffers bounded", () => {
  const fx = new CombatFx();
  for (let i = 0; i < 500; i++) fx.handleEvent({ type: "damage", targetKind: "x", x: 0, y: 0, amount: 1, killed: true });
  assert.ok(fx.texts.length <= 40 && fx.sparks.length <= 160);
});
