// Browser-independent combat geometry and runtime rules.
// World collision, damage application and entity cleanup are injected by the host.
export function normalizeDirection(direction) {
  const x = direction?.x || 0;
  const y = direction?.y || 0;
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

export function isTargetInMeleeArc({
  origin,
  target,
  direction,
  range,
  halfAngle = Math.PI / 6,
}) {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const distance = Math.hypot(dx, dy);
  if (distance > range + target.radius) return false;

  const dot = (dx * direction.x + dy * direction.y) / (distance || 1);
  // A target is a circle: its body can overlap the cone beyond its centre angle.
  const angularPadding = Math.asin(
    Math.min(1, target.radius / Math.max(distance, 0.0001)),
  );
  return dot >= Math.cos(halfAngle + angularPadding);
}

export function getProjectileSubsteps(vx, vy, delta, maxStepDistance = 0.12) {
  return Math.max(1, Math.ceil(Math.hypot(vx, vy) * delta / maxStepDistance));
}

export function isProjectileHit(projectile, target, hitPadding = 0.13) {
  return Math.hypot(target.x - projectile.x, target.y - projectile.y)
    < target.radius + hitPadding;
}

export function updateProjectiles({
  projectiles,
  delta,
  isBlocked,
  targets,
  onHit,
  onExplode = null,
  removeDeadTargets = () => {},
}) {
  if (!Array.isArray(projectiles) || !Array.isArray(targets)) {
    throw new TypeError("Projectile and target collections must be arrays");
  }
  if (!Number.isFinite(delta) || delta < 0) {
    throw new RangeError("Projectile delta must be a non-negative finite number");
  }
  if (typeof isBlocked !== "function" || typeof onHit !== "function" ||
      (onExplode !== null && typeof onExplode !== "function")) {
    throw new TypeError("Projectile collision and hit callbacks are required");
  }

  const remaining = [];
  for (const projectile of projectiles) {
    const steps = getProjectileSubsteps(projectile.vx, projectile.vy, delta);
    for (let i = 0; i < steps && !projectile.dead; i++) {
      projectile.x += projectile.vx * delta / steps;
      projectile.y += projectile.vy * delta / steps;
      if (isBlocked(projectile.x, projectile.y, 0.035)) {
        if (projectile.explosionRadius > 0 && onExplode) onExplode(projectile, null);
        projectile.dead = true;
        continue;
      }
      for (const target of targets) {
        if (projectile.dead || !target.alive) continue;
        if (isProjectileHit(projectile, target)) {
          if (projectile.explosionRadius > 0 && onExplode) onExplode(projectile, target);
          else onHit(target, projectile.damage, projectile);
          projectile.dead = true;
        }
      }
    }
    projectile.life -= delta;
    if (projectile.life <= 0) projectile.dead = true;
    if (!projectile.dead) remaining.push(projectile);
  }

  removeDeadTargets();
  return remaining;
}

export function resolveMeleeTargets({
  origin,
  direction,
  targets,
  range,
  damage,
  hitTargets,
  onHit,
  onKnockback,
  removeDeadTargets = () => {},
}) {
  if (!Array.isArray(targets) || !(hitTargets instanceof Set)) {
    throw new TypeError("Melee targets and hit-target set are required");
  }
  if (typeof onHit !== "function" || typeof onKnockback !== "function") {
    throw new TypeError("Melee hit and knockback callbacks are required");
  }

  let hitCount = 0;
  for (const target of targets) {
    if (!target.alive || hitTargets.has(target)) continue;
    const dx = target.x - origin.x;
    const dy = target.y - origin.y;
    const distance = Math.hypot(dx, dy);
    if (!isTargetInMeleeArc({ origin, target, direction, range })) continue;

    hitTargets.add(target);
    onHit(target, damage);
    hitCount++;
    if (distance > 0.001) {
      onKnockback(target, dx / distance, dy / distance, 0.32);
    }
  }

  removeDeadTargets();
  return hitCount;
}
