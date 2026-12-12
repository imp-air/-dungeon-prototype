// Pure collision checks for the shared gameplay simulation.
// Coordinates and radii are measured in world-grid cells.

// Keep a small numerical cushion; the sprite's base footprint supplies the
// actual wall offset. Do not use the former large visual-height buffer here.
export const DUNGEON_WALL_COLLISION_MARGIN = 0.05;

// Tavern-only clearance between the player's foot point and the outer room edge.
export const TAVERN_BOUNDARY_CLEARANCE = 0.10;

function distanceToSegment(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared)) : 0;
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

export function isPositionBlocked(world, x, y, radius, obstacles = [], useWallBaseGeometry = true, boundaryRadius = radius) {
  // Wall PNGs are drawn at (tileX + 0.5, tileY + 0.5). In the 2:1
  // isometric projection, the lower contact diamond extends one world cell
  // from that anchor. Collision therefore follows the base diamond, not the
  // grid edge at the top of the tall wall texture.
  const wallRadius = radius + DUNGEON_WALL_COLLISION_MARGIN;
  const minX = Math.floor(x - wallRadius - 1.5);
  const maxX = Math.floor(x + wallRadius - 0.5);
  const minY = Math.floor(y - wallRadius - 1.5);
  const maxY = Math.floor(y + wallRadius - 0.5);

  for (let tileY = Math.floor(y - radius); tileY <= Math.floor(y + radius); tileY++) {
    for (let tileX = Math.floor(x - radius); tileX <= Math.floor(x + radius); tileX++) {
      if (world[tileY]?.[tileX] !== 1) {
        const row = world[tileY];
        const outsideMap = !row || tileX < 0 || tileX >= row.length;
        const perimeterCell = !outsideMap && (
          tileY === 0 || tileY === world.length - 1 || tileX === 0 || tileX === row.length - 1
        );
        const cellRadius = outsideMap || perimeterCell ? Math.min(radius, boundaryRadius) : radius;
        if (cellRadius <= 0) continue;
        const nearestX = Math.max(tileX, Math.min(x, tileX + 1));
        const nearestY = Math.max(tileY, Math.min(y, tileY + 1));
        const dx = x - nearestX, dy = y - nearestY;
        if (dx * dx + dy * dy < cellRadius * cellRadius) return true;
      }
    }
  }

  if (useWallBaseGeometry) {
  for (let tileY = minY; tileY <= maxY; tileY++) {
    for (let tileX = minX; tileX <= maxX; tileX++) {
      if (world[tileY]?.[tileX] !== 1) continue;

      // Back (upper) walls: the player approaches the lower/front sides of
      // the base diamond. These are +x and +y in world-grid coordinates.
      if (world[tileY]?.[tileX - 1] !== undefined && world[tileY][tileX - 1] !== 1 &&
          distanceToSegment(x, y, tileX + 1.5, tileY + 0.5, tileX + 1.5, tileY + 1.5) < wallRadius) return true;
      if (world[tileY - 1]?.[tileX] !== undefined && world[tileY - 1][tileX] !== 1 &&
          distanceToSegment(x, y, tileX + 0.5, tileY + 1.5, tileX + 1.5, tileY + 1.5) < wallRadius) return true;

      // Front (low) walls: the player approaches the upper/back sides of
      // their base diamond, leaving the intended visual overhang traversable.
      if (world[tileY]?.[tileX + 1] !== undefined && world[tileY][tileX + 1] !== 1 &&
          distanceToSegment(x, y, tileX + 0.5, tileY + 0.5, tileX + 0.5, tileY + 1.5) < wallRadius) return true;
      if (world[tileY + 1]?.[tileX] !== undefined && world[tileY + 1][tileX] !== 1 &&
          distanceToSegment(x, y, tileX + 0.5, tileY + 0.5, tileX + 1.5, tileY + 0.5) < wallRadius) return true;
    }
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
