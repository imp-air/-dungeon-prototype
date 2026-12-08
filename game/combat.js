// Browser-independent combat geometry and projectile stepping rules.
export function normalizeDirection(direction, fallback = { x: 0, y: 1 }) {
  const x = direction?.x || 0;
  const y = direction?.y || 0;
  const length = Math.hypot(x, y) || 1;
  if (length === 1 && x === 0 && y === 0) {
    return { x: fallback.x, y: fallback.y };
  }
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
