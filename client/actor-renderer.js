// Canvas drawing of animated characters. Gameplay state in, pixels out; it never mutates the game.
import { getCharacterSprites, ANIMATION_INFO } from "./character-sprites.js";
import { pickEnemyAnimation, pickPlayerAnimation, loopFrame, ATTACK_ANIM_TIME } from "./actor-anim.js";

const SCALE = 2;
const KIND_SPRITE = { "dungeon-stalker": "dungeon-stalker", "dungeon-archer": "dungeon-archer", "dungeon-brute": "dungeon-brute" };
const FLASH = [255, 255, 255, 255];

export class ActorRenderer {
  constructor(tile = 32) {
    this.tile = tile;
    this.canvases = new WeakMap();
    this.flashes = new WeakMap();
    this.actors = new Map(); // enemy id -> animation memory
    this.player = { last: null, faceLeft: false, shotAge: Infinity, shots: { bow: 0, fireball: 0 }, deathStart: null };
    this.topCache = new Map();
  }

  frameCanvas(buffer) {
    let canvas = this.canvases.get(buffer);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = buffer.width; canvas.height = buffer.height;
      canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(buffer.data), buffer.width, buffer.height), 0, 0);
      this.canvases.set(buffer, canvas);
    }
    return canvas;
  }

  flashCanvas(buffer) {
    let canvas = this.flashes.get(buffer);
    if (!canvas) {
      const white = buffer.silhouette(FLASH);
      canvas = document.createElement("canvas");
      canvas.width = white.width; canvas.height = white.height;
      canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(white.data), white.width, white.height), 0, 0);
      this.flashes.set(buffer, canvas);
    }
    return canvas;
  }

  // Height of the sprite above its feet in screen pixels (for health bars).
  spriteHeight(key) {
    if (!this.topCache.has(key)) {
      const sprites = getCharacterSprites(key);
      const bounds = sprites.animations.idle[0].bounds();
      this.topCache.set(key, (sprites.anchor.y - (bounds ? bounds.minY : 0)) * SCALE);
    }
    return this.topCache.get(key);
  }

  draw(ctx, key, anim, time, x, y, faceLeft, flash = 0, alpha = 1) {
    const sprites = getCharacterSprites(key);
    const frames = sprites.animations[anim.name] || sprites.animations.idle;
    const index = anim.frame ?? loopFrame(anim.name, frames.length, time);
    const buffer = frames[Math.min(index, frames.length - 1)];
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(faceLeft ? -SCALE : SCALE, SCALE);
    ctx.drawImage(this.frameCanvas(buffer), -sprites.anchor.x, -sprites.anchor.y);
    if (flash > 0) { ctx.globalAlpha = Math.min(1, flash) * alpha; ctx.drawImage(this.flashCanvas(buffer), -sprites.anchor.x, -sprites.anchor.y); }
    ctx.restore();
  }

  shadow(ctx, x, y, radius) {
    ctx.fillStyle = "rgba(9,11,18,.45)";
    ctx.beginPath(); ctx.ellipse(x, y, radius, radius * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  }

  handleEvent(event) {
    if (!event?.id) return;
    const actor = this.actorState(event.id);
    if (event.type === "windup") actor.windupTotal = event.duration;
    if (event.type === "attack" || event.type === "shoot") actor.attackAge = 0;
  }

  actorState(id) {
    let actor = this.actors.get(id);
    if (!actor) { actor = { last: null, faceLeft: false, attackAge: Infinity, windupTotal: 0, seen: 0, animationTime: 0 }; this.actors.set(id, actor); }
    return actor;
  }

  // One call per drawn enemy. `pos` is the interpolated world position, `screen` its pixel position.
  drawEnemy(ctx, enemy, brain, screen, pos, dt, now) {
    const actor = this.actorState(enemy.id);
    actor.seen = now;
    const key = KIND_SPRITE[enemy.kind] || "dungeon-stalker";
    let moving = false;
    if (actor.last) {
      const dx = pos.x - actor.last.x, dy = pos.y - actor.last.y;
      moving = Math.hypot(dx, dy) > 0.0015;
      if (Math.abs(dx - dy) > 0.0008) actor.faceLeft = dx - dy < 0;
    }
    actor.last = { x: pos.x, y: pos.y };
    actor.attackAge += dt;
    actor.animationTime += dt;
    const windup = brain?.windup || 0;
    if (windup > 0 && brain.state !== "patrol") {
      const target = brain.lastSeen;
      if (target) actor.faceLeft = (target.x - enemy.x) - (target.y - enemy.y) < 0;
    }
    const anim = pickEnemyAnimation({
      hitFlash: enemy.hitFlash, stagger: enemy.stagger, windup, windupTotal: actor.windupTotal,
      attackAge: actor.attackAge, moving,
    });
    const groundY = screen.y + 8;
    this.shadow(ctx, screen.x, groundY, 8 + enemy.radius * 14);
    this.draw(ctx, key, anim, actor.animationTime + (enemy.id?.length || 0) * 0.17, screen.x, groundY, actor.faceLeft, enemy.hitFlash > 0 ? enemy.hitFlash / 0.14 : 0);
    return { anim, top: this.spriteHeight(key), groundY };
  }

  forgetStale(now) {
    for (const [id, actor] of this.actors) if (now - actor.seen > 5000) this.actors.delete(id);
  }

  drawGhost(ctx, ghost, screen) {
    const key = KIND_SPRITE[ghost.kind] || "dungeon-stalker";
    const sprites = getCharacterSprites(key);
    const info = ANIMATION_INFO.death;
    const index = Math.min(sprites.animations.death.length - 1, Math.floor(ghost.age * info.fps));
    const fade = ghost.life < 0.45 ? Math.max(0, ghost.life / 0.45) : 1;
    this.draw(ctx, key, { name: "death", frame: index }, 0, screen.x, screen.y + 8, ghost.faceLeft, ghost.age < 0.12 ? 1 : 0, fade);
  }

  // `state`: { x, y (screen px), weapon, moving, joy:{x,y}, attackFacing, attackAnimation, attackDuration,
  //   dashing, invulnerability, alive, bowCooldown, fireballCooldown, aim }
  drawPlayer(ctx, state, dt, now) {
    const p = this.player;
    const weapon = state.weapon;
    for (const w of ["bow", "fireball"]) {
      const cooldown = w === "bow" ? state.bowCooldown : state.fireballCooldown;
      if (cooldown > (p.shots[w] || 0) + 0.05 && weapon === w) p.shotAge = 0;
      p.shots[w] = cooldown;
    }
    p.shotAge += dt;
    const sideOf = v => v.x - v.y;
    const swinging = state.attackAnimation > 0 && weapon === "sword";
    const aimVec = swinging || p.shotAge < ATTACK_ANIM_TIME ? state.attackFacing : (state.moving ? state.joy : null);
    if (aimVec && Math.abs(sideOf(aimVec)) > 0.05) p.faceLeft = sideOf(aimVec) < 0;
    if (!state.alive) { if (p.deathStart === null) p.deathStart = now; } else p.deathStart = null;
    const anim = pickPlayerAnimation({
      alive: state.alive, deathAge: p.deathStart === null ? 0 : (now - p.deathStart) / 1000, weapon,
      invulnerability: state.invulnerability, dashing: state.dashing,
      swordProgress: swinging ? 1 - state.attackAnimation / state.attackDuration : null,
      shotAge: p.shotAge, moving: state.moving,
    });
    const key = "player-" + weapon;
    const groundY = state.y + 8;
    this.shadow(ctx, state.x, groundY, 10);
    const flash = state.invulnerability > 0.6 ? (state.invulnerability - 0.6) / 0.12 : 0;
    // Blink while invulnerable after the hit flash, so the safe window is readable.
    const blink = state.alive && state.invulnerability > 0 && state.invulnerability <= 0.54 && Math.floor(now / 70) % 2 === 0 ? 0.55 : 1;
    this.draw(ctx, key, anim, now / 1000, state.x, groundY, p.faceLeft, flash, blink);
    return anim;
  }
}
