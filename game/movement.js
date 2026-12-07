// World-space movement shared by local and network simulations.
// The collision callback is supplied by the active world/scene.

export function moveWithCollision(
  entity,
  deltaX,
  deltaY,
  isBlocked,
  maxStep = 0.08
) {
  if (!entity || typeof isBlocked !== "function") {
    throw new TypeError("moveWithCollision requires an entity and collision callback");
  }
  if (!(maxStep > 0)) {
    throw new RangeError("maxStep must be greater than zero");
  }

  const steps = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(deltaX), Math.abs(deltaY)) / maxStep)
  );
  const stepX = deltaX / steps;
  const stepY = deltaY / steps;
  let x = entity.x;
  let y = entity.y;

  for (let i = 0; i < steps; i++) {
    const nextX = x + stepX;
    const nextY = y + stepY;
    if (!isBlocked(nextX, y, entity.radius)) x = nextX;
    if (!isBlocked(x, nextY, entity.radius)) y = nextY;
  }

  return { x, y };
}
