// Versioned, transport-safe snapshot of the active world and its persistent dungeon state.
// This module deliberately knows nothing about DOM, Canvas, rendering or network transport.

export const WORLD_STATE_SCHEMA_VERSION = 1;
// Every state EnemyAI / RangedEnemyAI can report. Unknown states are stored as "patrol".
const ENEMY_AI_STATES = ["patrol", "chase", "attack", "search", "return", "aim", "retreat"];

export function serializeWorldState({
  world,
  rooms = [],
  sceneMode = "dungeon",
  floorLevel = 1,
  coins = 0,
  dungeonGate,
  floorExit,
  campGate,
  mapBounds = null,
  explored = [],
  dungeonProps = [],
  lootDrops = [],
  enemies = [],
  dungeonState = null,
} = {}) {
  const state = {
    schemaVersion: WORLD_STATE_SCHEMA_VERSION,
    sceneMode,
    floorLevel,
    coins,
    world: {
      grid: copyGrid(world, "world"),
      rooms: copyRooms(rooms, "rooms"),
      mapBounds: copyBounds(mapBounds),
      explored: copyGrid(sceneMode === "dungeon" ? explored : [], "explored", true),
      props: (sceneMode === "dungeon" ? dungeonProps : []).map(copyObstacle),
    },
    dungeonGate: copyPoint(dungeonGate, "dungeonGate"),
    floorExit: copyPoint(floorExit, "floorExit"),
    campGate: copyPoint(campGate, "campGate"),
    lootDrops: lootDrops.map(copyLoot),
    enemies: enemies.map(copyEnemy),
    dungeonState: dungeonState ? {
      grid: copyGrid(dungeonState.world, "dungeonState.world"),
      rooms: copyRooms(dungeonState.rooms, "dungeonState.rooms"),
      mapBounds: copyBounds(dungeonState.mapBounds),
      playerPosition: {
        x: finite(dungeonState.playerX, "dungeonState.playerX"),
        y: finite(dungeonState.playerY, "dungeonState.playerY"),
      },
      explored: copyGrid(dungeonState.explored || [], "dungeonState.explored", true),
      props: (dungeonState.dungeonProps || []).map(copyObstacle),
    } : null,
  };

  validateWorldState(state);
  return state;
}

export function validateWorldState(state) {
  if (!state || typeof state !== "object") throw new TypeError("World state must be an object");
  if (state.schemaVersion !== WORLD_STATE_SCHEMA_VERSION) throw new RangeError("Unsupported world state schema version");
  if (!["dungeon", "camp", "tavern", "ai_test"].includes(state.sceneMode)) throw new TypeError("World state has an invalid scene mode");
  if (!Number.isInteger(state.floorLevel) || state.floorLevel < 1) throw new RangeError("World floor level must be a positive integer");
  if (!Number.isFinite(state.coins) || state.coins < 0) throw new RangeError("World coins must be a non-negative number");

  validateGrid(state.world?.grid, "world.grid", false);
  validateRooms(state.world.rooms, "world.rooms");
  validateBounds(state.world.mapBounds);
  validateGrid(state.world.explored, "world.explored", true);
  state.world.props.forEach(validateObstacle);
  validatePoint(state.dungeonGate, "dungeonGate");
  validatePoint(state.floorExit, "floorExit");
  validatePoint(state.campGate, "campGate");
  state.lootDrops.forEach(validateLoot);
  state.enemies.forEach(validateEnemy);

  if (state.dungeonState) {
    validateGrid(state.dungeonState.grid, "dungeonState.grid", false);
    validateRooms(state.dungeonState.rooms, "dungeonState.rooms");
    validateBounds(state.dungeonState.mapBounds);
    validatePoint(state.dungeonState.playerPosition, "dungeonState.playerPosition");
    validateGrid(state.dungeonState.explored, "dungeonState.explored", true);
    state.dungeonState.props.forEach(validateObstacle);
  }
  if (state.sceneMode === "camp" && !state.dungeonState) {
    throw new TypeError("Camp state must retain the suspended dungeon state");
  }
  return true;
}

function copyGrid(grid, name, allowEmpty = false) {
  if (!Array.isArray(grid) || (!allowEmpty && grid.length === 0)) {
    throw new TypeError(name + " must be a non-empty grid");
  }
  if (allowEmpty && grid.length === 0) return [];
  return grid.map((row, y) => {
    if (!Array.isArray(row)) throw new TypeError(name + "[" + y + "] must be a row");
    return row.map((cell, x) => {
      if (typeof cell !== "boolean" && cell !== 0 && cell !== 1) {
        throw new TypeError(name + " cells must be boolean or 0/1 values");
      }
      return cell ? 1 : 0;
    });
  });
}

function copyRooms(rooms, name) {
  if (!Array.isArray(rooms)) throw new TypeError(name + " must be an array");
  return rooms.map((room, index) => {
    const prefix = name + "[" + index + "]";
    return {
      x: finite(room.x, prefix + ".x"),
      y: finite(room.y, prefix + ".y"),
      w: positive(room.w, prefix + ".w"),
      h: positive(room.h, prefix + ".h"),
      cx: finite(room.cx, prefix + ".cx"),
      cy: finite(room.cy, prefix + ".cy"),
    };
  });
}

function copyBounds(bounds) {
  if (bounds === null) return null;
  const result = {};
  for (const key of ["minX", "minY", "maxX", "maxY"]) result[key] = finite(bounds[key], "mapBounds." + key);
  return result;
}

function copyPoint(point, name) {
  if (!point) throw new TypeError(name + " is required");
  return { x: finite(point.x, name + ".x"), y: finite(point.y, name + ".y") };
}

function copyObstacle(item) {
  return {
    ...copyPoint(item, "obstacle"),
    type: typeof item.type === "string" ? item.type : "obstacle",
    r: positive(item.r, "obstacle.r"),
  };
}

function copyLoot(item) {
  return {
    x: finite(item.x, "loot.x"),
    y: finite(item.y, "loot.y"),
    type: item.type,
    ...(item.itemId ? { itemId: item.itemId } : {}),
  };
}

function copyEnemy(entry) {
  const entity = entry.entity || entry;
  const ai = entry.ai || null;
  return {
    id: entity.id,
    x: finite(entity.x, "enemy.x"),
    y: finite(entity.y, "enemy.y"),
    health: finite(entity.health, "enemy.health"),
    maxHealth: positive(entity.maxHealth, "enemy.maxHealth"),
    radius: positive(entity.radius, "enemy.radius"),
    alive: entity.alive,
    faction: entity.faction,
    kind: entity.kind,
    ai: ai ? {
      cooldown: finite(ai.cooldown, "enemy.ai.cooldown"),
      patrolIndex: Number.isInteger(ai.patrolIndex) && ai.patrolIndex >= 0 ? ai.patrolIndex : 0,
      state: ENEMY_AI_STATES.includes(ai.state) ? ai.state : "patrol",
      patrolPoints: (Array.isArray(ai.patrolPoints) ? ai.patrolPoints : [])
        .map(point => copyPoint(point, "enemy.ai.patrolPoint")),
    } : null,
  };
}

function validateGrid(grid, name, allowEmpty) {
  if (!Array.isArray(grid) || (!allowEmpty && grid.length === 0)) throw new TypeError(name + " must be a grid");
  if (allowEmpty && grid.length === 0) return;
  const width = grid[0]?.length;
  if (!Number.isInteger(width) || width < 1) throw new TypeError(name + " rows must not be empty");
  for (const row of grid) {
    if (!Array.isArray(row) || row.length !== width) throw new TypeError(name + " must be rectangular");
    for (const cell of row) if (cell !== 0 && cell !== 1) throw new TypeError(name + " cells must be 0 or 1");
  }
}

function validateRooms(rooms, name) {
  if (!Array.isArray(rooms)) throw new TypeError(name + " must be an array");
  for (const room of rooms) {
    for (const key of ["x", "y", "cx", "cy"]) finite(room[key], name + "." + key);
    positive(room.w, name + ".w"); positive(room.h, name + ".h");
  }
}

function validateBounds(bounds) {
  if (bounds === null) return;
  for (const key of ["minX", "minY", "maxX", "maxY"]) finite(bounds[key], "mapBounds." + key);
  if (bounds.maxX < bounds.minX || bounds.maxY < bounds.minY) throw new RangeError("Map bounds are inverted");
}

function validatePoint(point, name) {
  finite(point?.x, name + ".x"); finite(point?.y, name + ".y");
}

function validateObstacle(item) {
  validatePoint(item, "obstacle"); positive(item.r, "obstacle.r");
  if (typeof item.type !== "string") throw new TypeError("Obstacle type must be a string");
}

function validateLoot(item) {
  validatePoint(item, "loot");
  if (!["coin", "heart", "monster_essence"].includes(item.type)) throw new TypeError("Loot type is unsupported");
  if (item.type === "monster_essence" && item.itemId !== "monster_essence") throw new TypeError("Monster essence loot requires its item id");
}

function validateEnemy(enemy) {
  if (typeof enemy.id !== "string" || !enemy.id) throw new TypeError("Enemy requires a stable id");
  validatePoint(enemy, "enemy");
  positive(enemy.maxHealth, "enemy.maxHealth"); positive(enemy.radius, "enemy.radius");
  if (!Number.isFinite(enemy.health) || enemy.health < 0 || enemy.health > enemy.maxHealth) throw new RangeError("Enemy health is invalid");
  if (typeof enemy.alive !== "boolean" || typeof enemy.faction !== "string" || typeof enemy.kind !== "string") {
    throw new TypeError("Enemy gameplay fields are invalid");
  }
  if (enemy.ai) {
    finite(enemy.ai.cooldown, "enemy.ai.cooldown");
    if (!Number.isInteger(enemy.ai.patrolIndex) || enemy.ai.patrolIndex < 0) throw new RangeError("Enemy patrol index is invalid");
    if (!ENEMY_AI_STATES.includes(enemy.ai.state)) throw new TypeError("Enemy AI state is invalid");
    if (!Array.isArray(enemy.ai.patrolPoints)) throw new TypeError("Enemy patrol points must be an array");
    enemy.ai.patrolPoints.forEach(point => validatePoint(point, "enemy.ai.patrolPoint"));
  }
}

function finite(value, name) {
  if (!Number.isFinite(value)) throw new TypeError(name + " must be finite");
  return value;
}

function positive(value, name) {
  finite(value, name);
  if (value <= 0) throw new RangeError(name + " must be greater than zero");
  return value;
}
