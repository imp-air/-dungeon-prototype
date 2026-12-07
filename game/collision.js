// Pure collision checks for the shared gameplay simulation.
// Coordinates and radii are measured in world-grid cells.

export function isPositionBlocked(world, x, y, radius, obstacles = []) {
  const minX = Math.floor(x - radius);
  const maxX = Math.floor(x + radius);
  const minY = Math.floor(y - radius);
  const maxY = Math.floor(y + radius);

  for (let tileY = minY; tileY <= maxY; tileY++) {
    for (let tileX = minX; tileX <= maxX; tileX++) {
      if (world[tileY]?.[tileX]) continue;

      const nearestX = Math.max(tileX, Math.min(x, tileX + 1));
      const nearestY = Math.max(tileY, Math.min(y, tileY + 1));
      const dx = x - nearestX;
      const dy = y - nearestY;
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }

  for (const obstacle of obstacles) {
    const dx = x - obstacle.x;
    const dy = y - obstacle.y;
    const combinedRadius = radius + obstacle.r;
    if (dx * dx + dy * dy <= combinedRadius * combinedRadius) return true;
  }

  return false;
}
