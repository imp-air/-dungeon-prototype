// Ranged enemy brain: keeps its distance, telegraphs a shot, then looses it.
// It reuses EnemyAI for patrol / chase / search / return and only takes over while the
// target is visible and inside its firing band. Like EnemyAI it knows nothing about
// rendering, health or projectiles: shooting is delegated to the injected onShoot().
import { EnemyAI } from "./enemy-ai.js?v=20261215-01";

export class RangedEnemyAI extends EnemyAI {
  constructor(entity, {
    minRange = 2.4, maxRange = 5.8, retreatSpeed = 1.25,
    shotWindup = 0.5, shotCooldown = 1.7,
    onShoot, onWindup, ...base
  } = {}) {
    super(entity, { detectRange: 7, ...base, onWindup });
    if (!(minRange >= 0) || !(maxRange > minRange)) throw new RangeError("Ranged AI needs 0 <= minRange < maxRange");
    this.minRange = minRange;
    this.maxRange = maxRange;
    this.retreatSpeed = retreatSpeed;
    this.shotWindup = shotWindup;
    this.shotCooldown = shotCooldown;
    this.shotTimer = 0;
    this.aimDirection = { x: 1, y: 0 };
    this.onShoot = onShoot || (() => {});
  }

  markSeen(player) {
    this.lastSeen = { x: player.x, y: player.y };
    this.memoryTimer = this.memoryDuration;
    this.unseenTime = 0;
    this.searchTimer = 0;
    this.searchTarget = null;
  }

  // A staggered archer loses its aim and has to wait a moment before aiming again.
  interrupt() {
    super.interrupt();
    this.shotTimer = Math.max(this.shotTimer, 0.4);
  }

  update(dt, player) {
    const e = this.entity;
    if (!e.alive || !player?.alive) return;
    this.shotTimer = Math.max(0, this.shotTimer - dt);
    const dx = player.x - e.x, dy = player.y - e.y;
    const distance = Math.hypot(dx, dy) || 1e-6;
    const nx = dx / distance, ny = dy / distance;

    if (this.windup > 0) {
      this.windup = Math.max(0, this.windup - dt);
      this.state = "aim"; this.path = [];
      this.aimDirection = { x: nx, y: ny };
      this.markSeen(player);
      if (this.windup === 0) {
        this.shotTimer = this.shotCooldown;
        this.onShoot(e, player, { x: nx, y: ny });
      }
      return;
    }

    const sees = distance <= this.lockRange || (distance <= this.detectRange && this.canSee(e, player));
    if (sees) {
      this.markSeen(player);
      this.aimDirection = { x: nx, y: ny };
      if (distance < this.minRange) {
        const beforeX = e.x, beforeY = e.y;
        this.state = "retreat"; this.path = [];
        this.move(e, -nx, -ny, dt, this.retreatSpeed);
        if (Math.hypot(e.x - beforeX, e.y - beforeY) >= this.retreatSpeed * dt * 0.25) return;
        // Cornered against a wall: stop running and shoot at point-blank instead.
      }
      if (distance <= this.maxRange) {
        this.state = "aim"; this.path = [];
        if (this.shotTimer === 0) {
          if (this.shotWindup > 0) {
            this.windup = this.shotWindup;
            this.onWindup(e, player);
          } else {
            this.shotTimer = this.shotCooldown;
            this.onShoot(e, player, { x: nx, y: ny });
          }
        }
        return;
      }
    }
    // Too far away or out of sight: approach, search and patrol like a normal enemy.
    super.update(dt, player);
  }
}
