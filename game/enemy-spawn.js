// Deterministic enemy placement from an already-generated dungeon layout.
export function createEnemySpawnPlan({
  rooms,
  floorExit,
  player,
  floorLevel = 1,
  isBlocked = () => false,
}) {
  if (!Array.isArray(rooms) || !floorExit || !player || typeof isBlocked !== "function") {
    throw new TypeError("Enemy spawn planning requires rooms, exits, player and collision query");
  }
  if (!Number.isInteger(floorLevel) || floorLevel < 1) {
    throw new RangeError("Enemy spawn floor must be a positive integer");
  }

  const candidates = rooms.filter(room =>
    Math.hypot(room.cx + 0.5 - floorExit.x, room.cy + 0.5 - floorExit.y) > 2.5
    && Math.hypot(room.cx + 0.5 - player.x, room.cy + 0.5 - player.y) > 3
  );
  const count = 6 + floorLevel * 2;
  const plan = [];

  for (let i = 0; i < count; i++) {
    const room = candidates[i % candidates.length];
    if (!room) continue;

    const spots = [
      { x: room.x + 1.5, y: room.y + 1.5 },
      { x: room.x + room.w - 1.5, y: room.y + room.h - 1.5 },
      { x: room.cx + 0.5, y: room.cy + 0.5 },
    ];
    let { x, y } = spots[(i + Math.floor(i / candidates.length)) % 3];
    if (isBlocked(x, y, 0.24)) {
      x = room.cx + 0.5;
      y = room.cy + 0.5;
    }

    plan.push({
      id: "enemy-" + floorLevel + "-" + i,
      x,
      y,
      maxHealth: 45,
      radius: 0.22,
      faction: "enemy",
      kind: "dungeon-stalker",
      patrolPoints: [
        { x: room.x + 1.5, y: room.y + 1.5 },
        { x: room.x + room.w - 1.5, y: room.y + room.h - 1.5 },
      ],
    });
  }

  return plan;
}
