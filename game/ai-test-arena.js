// A deterministic 40x40 arena for exercising enemy perception, navigation and crowd movement.
export const AI_TEST_ARENA_SIZE = 40;
export const AI_TEST_ARENA_SPAWN = Object.freeze({ x: 5.5, y: 5.5 });

export function createAiTestArena() {
  const size = AI_TEST_ARENA_SIZE;
  const world = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) =>
      x > 0 && y > 0 && x < size - 1 && y < size - 1 ? 1 : 0
    )
  );
  const wall = (x, y) => { if (world[y]?.[x] !== undefined) world[y][x] = 0; };

  // Cross-shaped barrier: openings at the ends force enemies to route around it.
  for (let x = 8; x <= 18; x++) if (x !== 8 && x !== 18) wall(x, 12);
  for (let y = 6; y <= 18; y++) if (y !== 6 && y !== 18) wall(13, y);

  // L-shaped corners and a narrow passage.
  for (let x = 22; x <= 31; x++) wall(x, 7);
  for (let y = 7; y <= 15; y++) wall(22, y);
  for (let x = 26; x <= 35; x++) wall(x, 17);
  for (let y = 17; y <= 26; y++) wall(35, y);
  for (let y = 23; y <= 34; y++) if (y !== 28) wall(9, y);
  for (let x = 9; x <= 18; x++) if (x !== 14) wall(x, 33);
  for (let y = 25; y <= 33; y++) if (y !== 29) wall(18, y);

  // A few offset blocks create turns, dead ends and alternate routes.
  for (const [x, y] of [[4,25],[5,25],[6,25],[6,26],[6,27],[12,23],[13,23],[14,23],
    [24,29],[25,29],[26,29],[26,30],[26,31],[30,23],[31,23],[32,23]]) wall(x, y);

  const obstacles = [
    { x: 24.5, y: 22.5, r: 0.62, kind: "table" },
    { x: 27.0, y: 22.5, r: 0.32, kind: "stool" },
    { x: 22.5, y: 26.0, r: 0.42, kind: "barrel" },
    { x: 25.0, y: 26.0, r: 0.36, kind: "crate" },
    { x: 29.0, y: 26.0, r: 0.52, kind: "pillar" },
    { x: 32.5, y: 29.0, r: 0.62, kind: "table" },
    { x: 35.0, y: 31.0, r: 0.30, kind: "stool" },
    { x: 23.0, y: 33.5, r: 0.48, kind: "barrel" },
    { x: 27.0, y: 34.0, r: 0.38, kind: "crate" },
    { x: 31.0, y: 35.0, r: 0.58, kind: "pillar" },
  ];

  const enemies = [
    { id: "ai-test-open", x: 12.5, y: 5.5, patrolPoints: [{x:11.5,y:5.5},{x:15.5,y:5.5}] },
    { id: "ai-test-cross", x: 19.5, y: 14.5, patrolPoints: [{x:20.5,y:14.5},{x:20.5,y:16.5}] },
    { id: "ai-test-corner", x: 29.5, y: 11.5, patrolPoints: [{x:29.5,y:11.5},{x:32.5,y:14.5}] },
    { id: "ai-test-corridor", x: 5.5, y: 35.5, patrolPoints: [{x:5.5,y:35.5},{x:7.5,y:30.5}] },
    { id: "ai-test-furniture-a", x: 21.5, y: 30.5, patrolPoints: [{x:21.5,y:30.5},{x:22.5,y:32.5}] },
    { id: "ai-test-furniture-b", x: 30.5, y: 21.5, patrolPoints: [{x:29.5,y:21.5},{x:30.5,y:20.5}] },
    { id: "ai-test-pack-a", x: 16.5, y: 26.5, patrolPoints: [{x:16.5,y:26.5},{x:15.5,y:29.5}] },
    { id: "ai-test-pack-b", x: 15.5, y: 27.5, patrolPoints: [{x:15.5,y:27.5},{x:15.5,y:29.5}] },
    { id: "ai-test-pack-c", x: 16.5, y: 28.5, patrolPoints: [{x:16.5,y:28.5},{x:15.5,y:31.5}] },
  ];
  // Dedicated open swarm lane: twenty enemies begin separated and patrol in a compact block.
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 5; column++) {
      const x = 2.5 + column * 1.25;
      const y = 16.5 + row * 1.35;
      enemies.push({
        id: "ai-test-swarm-" + (row * 5 + column + 1),
        x, y,
        patrolPoints: [{ x: x - 0.3, y }, { x: x + 0.3, y }],
      });
    }
  }

  return { world, obstacles, enemies, spawn: { ...AI_TEST_ARENA_SPAWN }, size };
}
