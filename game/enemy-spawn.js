// Deterministic enemy placement from an already-generated dungeon layout.
// Each slot gets an archetype (melee / ranged / tank) from game/enemy-types.js.
import { chooseEnemyKind, getEnemyType } from "./enemy-types.js?v=20261215-03";

const ENEMY_GAP = 0.035;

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
  const occupied = [];
  const plan = [];

  const positionsFor = room => {
    const positions = [];
    // Prefer the old anchor points, then fill the room with tile-center spots.
    positions.push(
      { x: room.x + 1.5, y: room.y + 1.5 },
      { x: room.x + room.w - 1.5, y: room.y + room.h - 1.5 },
      { x: room.cx + 0.5, y: room.cy + 0.5 },
    );
    for (let y = room.y + 1; y < room.y + room.h - 1; y++) {
      for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
        positions.push({ x: x + 0.5, y: y + 0.5 });
      }
    }
    return positions;
  };

  const roomPositions = candidates.map(room => positionsFor(room));
  for (let i = 0; i < count && candidates.length; i++) {
    const preferredRoom = i % candidates.length;
    const kind = chooseEnemyKind(i, floorLevel);
    const type = getEnemyType(kind);
    let selected = null;
    let selectedRoomIndex = -1;
    for (let offset = 0; offset < candidates.length && !selected; offset++) {
      const roomIndex = (preferredRoom + offset) % candidates.length;
      for (const point of roomPositions[roomIndex]) {
        if (isBlocked(point.x, point.y, type.radius)) continue;
        if (Math.hypot(point.x - player.x, point.y - player.y) < 1.2) continue;
        if (Math.hypot(point.x - floorExit.x, point.y - floorExit.y) < 1.2) continue;
        if (occupied.some(other => Math.hypot(point.x - other.x, point.y - other.y) <
          type.radius + other.radius + ENEMY_GAP)) continue;
        selected = { ...point };
        selectedRoomIndex = roomIndex;
        break;
      }
    }
    if (!selected) break;
    occupied.push({ ...selected, radius: type.radius });
    const room = candidates[selectedRoomIndex];
    plan.push({
      id: "enemy-" + floorLevel + "-" + i,
      ...selected,
      maxHealth: type.maxHealth,
      radius: type.radius,
      faction: "enemy",
      kind,
      experienceReward: type.experience,
      patrolPoints: [
        { x: selected.x, y: selected.y },
        ...[
          { x: room.x + 1.5, y: room.y + 1.5 },
          { x: room.x + room.w - 1.5, y: room.y + room.h - 1.5 },
        ].filter(point => !isBlocked(point.x, point.y, type.radius)),
      ],
    });
  }

  return plan;
}
