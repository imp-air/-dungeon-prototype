// Pure collision checks for the shared gameplay simulation.
// Coordinates and radii are measured in world-grid cells.

export const DUNGEON_WALL_COLLISION_MARGIN = 0.20;

function distanceToSegment(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared)) : 0;
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

export function isPositionBlocked(world, x, y, radius, obstacles = []) {
  const minX = Math.floor(x - radius - DUNGEON_WALL_COLLISION_MARGIN);
  const maxX = Math.floor(x + radius + DUNGEON_WALL_COLLISION_MARGIN);
  const minY = Math.floor(y - radius - DUNGEON_WALL_COLLISION_MARGIN);
  const maxY = Math.floor(y + radius + DUNGEON_WALL_COLLISION_MARGIN);

  for (let tileY = Math.floor(y - radius); tileY <= Math.floor(y + radius); tileY++) {
    for (let tileX = Math.floor(x - radius); tileX <= Math.floor(x + radius); tileX++) {
      if (world[tileY]?.[tileX]) continue;

      const nearestX = Math.max(tileX, Math.min(x, tileX + 1));
      const nearestY = Math.max(tileY, Math.min(y, tileY + 1));
      const dx = x - nearestX;
      const dy = y - nearestY;
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }

  // Wall sprites overhang the walkable tile on all exposed sides. Collision
  // must follow the floor/wall seam, not only the near (+x/+y) edges.
  const wallRadius = radius + DUNGEON_WALL_COLLISION_MARGIN;
  for (let tileY = minY; tileY <= maxY; tileY++) {
    for (let tileX = minX; tileX <= maxX; tileX++) {
      if (world[tileY]?.[tileX] !== 1) continue;

      if (world[tileY]?.[tileX - 1] !== 1 &&
          distanceToSegment(x, y, tileX, tileY, tileX, tileY + 1) < wallRadius) return true;
      if (world[tileY - 1]?.[tileX] !== 1 &&
          distanceToSegment(x, y, tileX, tileY, tileX + 1, tileY) < wallRadius) return true;
      if (world[tileY]?.[tileX + 1] !== 1 &&
          distanceToSegment(x, y, tileX + 1, tileY, tileX + 1, tileY + 1) < wallRadius) return true;
      if (world[tileY + 1]?.[tileX] !== 1 &&
          distanceToSegment(x, y, tileX, tileY + 1, tileX + 1, tileY + 1) < wallRadius) return true;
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
