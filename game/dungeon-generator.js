// Pure dungeon layout generation.
// This module has no DOM, Canvas, player, or rendering dependencies.
export const DUNGEON_CORRIDOR_WIDTH = 4;

export function generateDungeon({
  cols = 72,
  rows = 72,
  roomTarget = 20,
  maxAttempts = 1600,
  random = Math.random,
} = {}) {
  const rand = (min, max) => Math.floor(random() * (max - min + 1)) + min;
  const world = Array.from({ length: rows }, () => Array(cols).fill(0));
  const rooms = [];

  const carve = (x, y) => {
    if (x >= 0 && y >= 0 && x < cols && y < rows) world[y][x] = 1;
  };

  // Larger rooms need a little breathing room so wide corridors remain legible.
  let attempts = 0;
  while (rooms.length < roomTarget && attempts++ < maxAttempts) {
    const w = rand(9, 14);
    const h = rand(8, 12);
    const x = rand(2, cols - w - 3);
    const y = rand(2, rows - h - 3);

    const overlaps = rooms.some(room =>
      x < room.x + room.w + 1 &&
      x + w + 1 > room.x &&
      y < room.y + room.h + 1 &&
      y + h + 1 > room.y
    );
    if (overlaps) continue;

    const room = {
      x, y, w, h,
      cx: Math.floor(x + w / 2),
      cy: Math.floor(y + h / 2),
    };
    rooms.push(room);

    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) carve(xx, yy);
    }
  }

  rooms.sort((a, b) => a.cx - b.cx);

  // Four tiles across, centered on the route. The -1..+2 offsets keep
  // the corridor width even and make L-turn junctions a full 4x4 opening.
  const halfWidthStart = -1;
  const halfWidthEnd = DUNGEON_CORRIDOR_WIDTH - 2;
  const carveHorizontal = (x1, x2, y) => {
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) {
      for (let offset = halfWidthStart; offset <= halfWidthEnd; offset++) carve(x, y + offset);
    }
  };
  const carveVertical = (y1, y2, x) => {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) {
      for (let offset = halfWidthStart; offset <= halfWidthEnd; offset++) carve(x + offset, y);
    }
  };

  for (let i = 1; i < rooms.length; i++) {
    const previous = rooms[i - 1];
    const current = rooms[i];
    if (random() < 0.5) {
      carveHorizontal(previous.cx, current.cx, previous.cy);
      carveVertical(previous.cy, current.cy, current.cx);
    } else {
      carveVertical(previous.cy, current.cy, previous.cx);
      carveHorizontal(previous.cx, current.cx, current.cy);
    }
  }

  const startRoom = rooms[0] || { cx: 4, cy: 4, x: 3, y: 3, w: 8, h: 8 };
  const lastRoom = rooms[rooms.length - 1] || startRoom;
  const exitRoom = rooms.reduce((farthest, room) =>
    Math.hypot(room.cx - startRoom.cx, room.cy - startRoom.cy) >
    Math.hypot(farthest.cx - startRoom.cx, farthest.cy - startRoom.cy)
      ? room
      : farthest,
    lastRoom
  );

  const dungeonGate = {
    x: startRoom.x + startRoom.w - 1.5,
    y: startRoom.y + 0.5,
  };
  const floorExit = { x: exitRoom.cx + 0.5, y: exitRoom.cy + 0.5 };

  let minX = cols;
  let minY = rows;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!world[y][x]) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }

  return {
    world,
    rooms,
    startRoom,
    exitRoom,
    dungeonGate,
    floorExit,
    mapBounds: { minX, minY, maxX, maxY },
  };
}
