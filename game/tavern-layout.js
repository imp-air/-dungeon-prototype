// First playable tavern layout. Coordinates use the same world grid as the camp.
export const TAVERN_SIZE = 18;
export const TAVERN_SPAWN = Object.freeze({ x: 9.5, y: 15.25 });
export const TAVERN_BOARD = Object.freeze({ x: 5.1, y: 3.15 });

// Keep the room perimeter solid, except for the southern entrance.
export function createTavernWorld() {
  return Array.from({ length: TAVERN_SIZE }, (_, y) =>
    Array.from({ length: TAVERN_SIZE }, (_, x) => {
      const entrance = y === TAVERN_SIZE - 1 && (x === 8 || x === 9);
      return entrance || (x > 0 && y > 0 && x < TAVERN_SIZE - 1 && y < TAVERN_SIZE - 1) ? 1 : 0;
    })
  );
}

// Furniture collision is deliberately conservative. The central route from the
// entrance to the notice board remains open; stairs are not blocked by cabinets.
export const TAVERN_OBSTACLES = Object.freeze([
  { x: 2.15, y: 5.2, r: 0.72, kind: "stairs" },
  { x: 5.1, y: 2.55, r: 0.38, kind: "notice_board" },
  { x: 9.0, y: 2.45, r: 0.7, kind: "fireplace" },
  { x: 14.0, y: 4.0, r: 1.0, kind: "bar_counter" },
  { x: 5.4, y: 7.3, r: 0.62, kind: "table" },
  { x: 9.5, y: 9.4, r: 0.68, kind: "table" },
  { x: 13.4, y: 11.3, r: 0.72, kind: "table" },
  { x: 14.9, y: 14.8, r: 0.45, kind: "barrel" },
  { x: 16.1, y: 15.2, r: 0.45, kind: "barrel" },
]);

export function isTavernCellOpen(world, x, y) {
  return !!world[Math.floor(y)]?.[Math.floor(x)];
}
