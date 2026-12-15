// Pure animation selection: which animation and frame an actor should show right now.
// No Canvas or DOM: it only maps gameplay state (from the runtime snapshot or entities) to a frame.
import { ANIMATION_INFO } from "./character-sprites.js";

export const ATTACK_ANIM_TIME = 0.24;

export function loopFrame(name, count, time) {
  const info = ANIMATION_INFO[name];
  const index = Math.floor(time * (info?.fps || 1));
  if (count <= 0) return 0;
  return info?.loop === false ? Math.min(count - 1, Math.max(0, index)) : ((index % count) + count) % count;
}

export function pickEnemyAnimation({ hitFlash = 0, stagger = 0, windup = 0, windupTotal = 0, attackAge = Infinity, moving = false } = {}) {
  if (hitFlash > 0 || stagger > 0) return { name: "hit", frame: hitFlash > 0.07 ? 0 : 1 };
  if (windup > 0 && windupTotal > 0) {
    const progress = Math.min(1, Math.max(0, 1 - windup / windupTotal));
    return { name: "windup", frame: Math.min(2, Math.floor(progress * 3)) };
  }
  if (attackAge < ATTACK_ANIM_TIME) return { name: "attack", frame: Math.min(2, Math.floor((attackAge / ATTACK_ANIM_TIME) * 3)) };
  return { name: moving ? "walk" : "idle", frame: null };
}

export function pickPlayerAnimation({
  alive = true, deathAge = 0, weapon = "sword", invulnerability = 0, dashing = false,
  swordProgress = null, shotAge = Infinity, moving = false,
} = {}) {
  if (!alive) return { name: "death", frame: Math.min(4, Math.floor(deathAge * ANIMATION_INFO.death.fps)) };
  if (invulnerability > 0.54) return { name: "hit", frame: invulnerability > 0.63 ? 0 : 1 };
  if (dashing) return { name: "dash", frame: 0 };
  if (weapon === "sword" && swordProgress !== null && swordProgress >= 0 && swordProgress < 1) {
    return { name: "attack", frame: Math.min(2, Math.floor(swordProgress * 3)) };
  }
  if (weapon !== "sword" && shotAge < ATTACK_ANIM_TIME) {
    return { name: weapon === "bow" ? "shoot" : "cast", frame: Math.min(2, Math.floor((shotAge / ATTACK_ANIM_TIME) * 3)) };
  }
  return { name: moving ? "walk" : "idle", frame: null };
}
