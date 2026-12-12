// Isometric 18x12 tavern layout. Coordinates follow the scene manifest.
export const TAVERN_SIZE = 18;
export const TAVERN_DEPTH = 12;
export const TAVERN_SPAWN = Object.freeze({ x: 2.6, y: 10.5 });
export const TAVERN_BOARD = Object.freeze({ x: 4.7, y: 1.9 });

// The cutaway walls are visible in the scene image; the grid keeps their
// perimeter solid, with the doorway in the left wall kept open.
export function createTavernWorld() {
  return Array.from({ length: TAVERN_DEPTH }, (_, y) =>
    Array.from({ length: TAVERN_SIZE }, (_, x) => {
      const exitDoor = x === 0 && (y === 10 || y === 11);
      return exitDoor || (x > 0 && y > 0 && x < TAVERN_SIZE - 1 && y < TAVERN_DEPTH - 1) ? 1 : 0;
    })
  );
}

// Collision uses a separate grid: the visible front wall stays where it is,
// while its logical boundary is moved one cell outward (south).
export function createTavernCollisionWorld() {
  const visualWorld = createTavernWorld();
  const collisionWorld = visualWorld.map((row, y) =>
    y === TAVERN_DEPTH - 1
      ? row.map((cell, x) => x === 0 || x === TAVERN_SIZE - 1 ? cell : 1)
      : [...row]
  );
  collisionWorld.push(Array(TAVERN_SIZE).fill(0));
  collisionWorld.push(Array.from({ length: TAVERN_SIZE }, (_, x) =>
    x === 0 || x === TAVERN_SIZE - 1 ? 0 : 0
  ));
  // The new outer perimeter is solid; preserve the west doorway.
  collisionWorld[ TAVERN_DEPTH - 1 ] = Array.from({ length: TAVERN_SIZE }, (_, x) =>
    x === 0 || x === TAVERN_SIZE - 1 ? 0 : 1
  );
  collisionWorld[ TAVERN_DEPTH ] = Array.from({ length: TAVERN_SIZE }, (_, x) =>
    x === 0 || x === TAVERN_SIZE - 1 ? 0 : 1
  );
  collisionWorld[ TAVERN_DEPTH + 1 ] = Array(TAVERN_SIZE).fill(0);
  return collisionWorld;
}

// Conservative circles approximating the furniture footprints from the
// supplied manifest. The staircase obstacle is omitted while its art is hidden.
export const TAVERN_OBSTACLES = Object.freeze([
  { x: 0.43, y: 5.0, r: 0.55, kind: "key_cabinet" },
  { x: 2.0, y: 6.9, r: 1.05, kind: "registration_desk" },
  { x: 4.6, y: 4.8, r: 0.42, kind: "table_1" },
  { x: 4.6, y: 3.5, r: 0.32, kind: "stool" },
  { x: 5.9, y: 6.6, r: 0.32, kind: "stool" },
  { x: 8.2, y: 6.6, r: 0.32, kind: "stool" },
  { x: 8.2, y: 6.6, r: 1.0, kind: "table_2" },
  { x: 11.8, y: 6.2, r: 0.9, kind: "table_3" },
  { x: 14.7, y: 9.2, r: 1.05, kind: "table_4" },
  { x: 14.9, y: 8.5, r: 0.4, kind: "bench_1" },
  { x: 14.9, y: 10.2, r: 0.4, kind: "bench_2" },
  { x: 12.0, y: 3.0, r: 0.85, kind: "bar_counter" },
  { x: 13.0, y: 1.6, r: 0.45, kind: "keg_1" },
  { x: 14.2, y: 1.5, r: 0.45, kind: "keg_2" },
  { x: 16.5, y: 1.5, r: 0.55, kind: "bar_crates" },
  { x: 9.5, y: 3.0, r: 0.55, kind: "sleeping_dog" },
  { x: 1.3, y: 9.4, r: 0.55, kind: "trunk" },
  { x: 15.0, y: 11.2, r: 0.55, kind: "crates" },
  { x: 15.9, y: 11.3, r: 0.55, kind: "barrel" },
  { x: 16.9, y: 11.0, r: 0.55, kind: "barrel" },
]);

export function isTavernCellOpen(world, x, y) {
  return !!world[Math.floor(y)]?.[Math.floor(x)];
}
