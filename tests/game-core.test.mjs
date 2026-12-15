import test from "node:test";
import assert from "node:assert/strict";
import { generateDungeon } from "../game/dungeon-generator.js";
import { isPositionBlocked } from "../game/collision.js";
import { moveWithCollision } from "../game/movement.js";
import { serializePlayerState, validatePlayerState, applyPlayerState } from "../game/player-state.js";
import { LocalHostSession } from "../game/local-session.js";
import { serializeWorldState, validateWorldState } from "../game/world-state.js";
import { createFixedStepClock, getFrameDelta } from "../game/fixed-step.js";
import { hasLineOfSight, findGridPath } from "../game/pathfinding.js";
import { EnemyAI } from "../game/enemy-ai.js";
import { HeadlessGameRuntime } from "../game/headless-runtime.js";
import { Entity } from "../entities.js";
import { createTavernWorld, TAVERN_SPAWN, TAVERN_OBSTACLES } from "../game/tavern-layout.js";

test("dungeon generation is deterministic with an injected random source", () => {
  const makeRandom = () => {
    let state = 1;
    return () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 0x100000000;
    };
  };
  const first = generateDungeon({ random: makeRandom() });
  const second = generateDungeon({ random: makeRandom() });

  assert.deepEqual(first, second);
  assert.equal(first.world.length, 72);
  assert.equal(first.world.every(row => row.length === 72), true);
  assert.ok(first.rooms.length >= 16, "larger map should fit a healthy number of rooms");
  assert.ok(first.rooms.every(room => room.w >= 9 && room.h >= 8));
});

test("collision checks distinguish walkable and blocked tiles", () => {
  const world = Array.from({ length: 5 }, () => Array(5).fill(1));
  world[2][2] = 0;

  assert.equal(isPositionBlocked(world, 1.5, 1.5, 0.2), false);
  assert.equal(isPositionBlocked(world, 2.5, 2.5, 0.2), true);
});

test("collision checks include circular scene obstacles", () => {
  const world = Array.from({ length: 5 }, () => Array(5).fill(1));
  const obstacles = [{ x: 2, y: 2, r: 0.5 }];

  assert.equal(isPositionBlocked(world, 2.8, 2, 0.2, obstacles), false);
  assert.equal(isPositionBlocked(world, 2.6, 2, 0.2, obstacles), true);
});

test("movement preserves free movement and entity radius", () => {
  const entity = { x: 1, y: 1, radius: 0.2 };
  const next = moveWithCollision(entity, 1, 0.5, () => false);

  assert.ok(Math.abs(next.x - 2) < 1e-10);
  assert.ok(Math.abs(next.y - 1.5) < 1e-10);
  assert.deepEqual(entity, { x: 1, y: 1, radius: 0.2 });
});

test("movement slides along a blocked axis instead of stopping completely", () => {
  const entity = { x: 1, y: 1, radius: 0.2 };
  const next = moveWithCollision(
    entity,
    1,
    1,
    (x, y) => x > 1.5
  );

  assert.ok(next.x <= 1.5);
  assert.ok(next.y > 1.5);
});

test("movement subdivides long displacements to avoid tunnelling", () => {
  const entity = { x: 0, y: 0, radius: 0.1 };
  let collisionChecks = 0;
  const next = moveWithCollision(entity, 2, 0, () => {
    collisionChecks++;
    return false;
  }, 0.1);

  assert.ok(Math.abs(next.x - 2) < 1e-10);
  assert.ok(collisionChecks >= 40);
});


test("player state serializes only versioned plain gameplay fields", () => {
  const entity = {
    x: 2.5, y: 3.5, health: 75, maxHealth: 100, radius: 0.24,
    alive: true, faction: "player", kind: "player", hitFlash: 0.1,
    canvas: {},
  };
  const state = serializePlayerState(entity, { id: "local-player" });

  assert.deepEqual(state, {
    schemaVersion: 2, id: "local-player", x: 2.5, y: 3.5,
    health: 75, maxHealth: 100, radius: 0.24,
    alive: true, faction: "player", kind: "player",
    rpg: { schemaVersion: 1, level: 1, experience: 0, experienceToNextLevel: 100, unspentAttributePoints: 0, strength: 0, agility: 0, inventory: [] },
  });
  assert.equal(validatePlayerState(state), true);
  assert.equal("hitFlash" in state, false);
  assert.equal("canvas" in state, false);
});

test("player state rejects unsupported versions and invalid values", () => {
  const state = serializePlayerState({
    x: 1, y: 1, health: 100, maxHealth: 100, radius: 0.2,
    alive: true, faction: "player", kind: "player",
  });
  assert.throws(() => validatePlayerState({ ...state, schemaVersion: 99 }), /schema version/);
  assert.throws(() => validatePlayerState({ ...state, x: Infinity }), /finite/);
  assert.throws(() => validatePlayerState({ ...state, health: 101 }), /invalid health/);
});

test("player state can be applied to a runtime entity", () => {
  const state = {
    schemaVersion: 2, id: "local-player", x: 4, y: 5,
    health: 60, maxHealth: 100, radius: 0.24,
    alive: true, faction: "player", kind: "player",
    rpg: { schemaVersion: 1, level: 1, experience: 0, experienceToNextLevel: 100, unspentAttributePoints: 0, strength: 0, agility: 0, inventory: [] },
  };
  const entity = { x: 0, y: 0, health: 100, maxHealth: 100, radius: 0.2, alive: true };
  applyPlayerState(entity, state);
  assert.equal(entity.x, 4);
  assert.equal(entity.y, 5);
  assert.equal(entity.health, 60);
});

test("local session retains a detached serializable player snapshot", () => {
  const session = new LocalHostSession();
  session.start();
  const state = serializePlayerState({
    x: 2, y: 3, health: 90, maxHealth: 100, radius: 0.24,
    alive: true, faction: "player", kind: "player",
  });
  session.updatePlayerState("local-player", state);
  state.x = 999;

  const snapshot = session.getSnapshot();
  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(snapshot.players[0].state.x, 2);
  assert.equal(snapshot.players[0].state.rpg.level, 1);
  assert.equal(session.getPlayerState("local-player").health, 90);
});


function makeWorldState(overrides = {}) {
  return serializeWorldState({
    world: [[1, 1, 0], [1, 1, 1], [0, 1, 1]],
    rooms: [{ x: 0, y: 0, w: 2, h: 2, cx: 1, cy: 1 }],
    sceneMode: "dungeon",
    floorLevel: 2,
    coins: 7,
    dungeonGate: { x: 1.5, y: 1.5 },
    floorExit: { x: 2.5, y: 2.5 },
    campGate: { x: 9.5, y: 7.5 },
    mapBounds: { minX: 0, minY: 0, maxX: 2, maxY: 2 },
    explored: [[true, false], [false, true]],
    dungeonProps: [{ x: 1.5, y: 1.5, type: "crate", r: 0.27 }],
    lootDrops: [{ x: 2, y: 2, type: "coin" }],
    enemies: [{
      entity: {
        id: "enemy-2-0", x: 2, y: 1, health: 30, maxHealth: 45,
        radius: 0.22, alive: true, faction: "enemy", kind: "dungeon-stalker",
      },
      ai: {
        cooldown: 0.4, patrolIndex: 1, state: "chase",
        patrolPoints: [{ x: 1, y: 1 }, { x: 2, y: 2 }],
      },
    }],
    ...overrides,
  });
}

test("world state serializes the active map, obstacles, loot and enemy AI", () => {
  const state = makeWorldState();

  assert.equal(validateWorldState(state), true);
  assert.equal(state.schemaVersion, 1);
  assert.deepEqual(state.world.grid[0], [1, 1, 0]);
  assert.equal(state.world.props[0].type, "crate");
  assert.equal(state.enemies[0].id, "enemy-2-0");
  assert.equal(state.enemies[0].ai.state, "chase");
  assert.equal(state.lootDrops[0].type, "coin");
});

test("world state serializes the tavern as a valid non-dungeon scene", () => {
  const state = makeWorldState({
    sceneMode: "tavern",
    mapBounds: null,
    explored: [],
    dungeonProps: [],
    dungeonState: null,
    rooms: [],
  });

  assert.equal(validateWorldState(state), true);
  assert.equal(state.sceneMode, "tavern");
  assert.deepEqual(state.world.explored, []);
  assert.deepEqual(state.world.props, []);
  assert.equal(state.dungeonState, null);
});

test("world state preserves the dungeon while the player is in camp", () => {
  const state = makeWorldState({
    world: [[1, 1], [1, 1]],
    rooms: [],
    sceneMode: "camp",
    mapBounds: null,
    dungeonProps: [],
    dungeonState: {
      world: [[1, 1, 0], [1, 1, 1], [0, 1, 1]],
      rooms: [{ x: 0, y: 0, w: 2, h: 2, cx: 1, cy: 1 }],
      mapBounds: { minX: 0, minY: 0, maxX: 2, maxY: 2 },
      playerX: 1.5,
      playerY: 1.5,
      explored: [[true, false]],
      dungeonProps: [{ x: 1.5, y: 1.5, type: "barrel", r: 0.27 }],
    },
  });

  assert.equal(validateWorldState(state), true);
  assert.equal(state.sceneMode, "camp");
  assert.deepEqual(state.world.grid, [[1, 1], [1, 1]]);
  assert.deepEqual(state.dungeonState.grid[0], [1, 1, 0]);
  assert.equal(state.dungeonState.props[0].type, "barrel");
});

test("world state rejects malformed grids and unsupported schema versions", () => {
  const state = makeWorldState();
  assert.throws(() => validateWorldState({ ...state, schemaVersion: 99 }), /schema version/);
  assert.throws(() => validateWorldState({
    ...state,
    world: { ...state.world, grid: [[1, 0], [1]] },
  }), /rectangular/);
});

test("local session stores detached world snapshots", () => {
  const session = new LocalHostSession();
  session.start();
  const state = makeWorldState();
  session.updateWorldState(state);
  state.world.grid[0][0] = 0;

  const snapshot = session.getSnapshot();
  assert.equal(snapshot.world.world.grid[0][0], 1);
  snapshot.world.world.grid[0][1] = 0;
  assert.equal(session.getWorldState().world.grid[0][1], 1);
});


test("fixed-step clock advances only in complete simulation ticks", () => {
  const clock = createFixedStepClock({ step: 0.1 });
  const updates = [];
  assert.deepEqual(clock.advance(0.06, step => updates.push(step)), { steps: 0, alpha: 0.6 });
  assert.deepEqual(clock.advance(0.04, step => updates.push(step)), { steps: 1, alpha: 0 });
  assert.deepEqual(updates, [0.1]);
});

test("fixed-step clock produces the same tick count across different render frame rates", () => {
  const run = deltas => {
    const clock = createFixedStepClock({ step: 1 / 30, maxFrameDelta: 1 });
    let ticks = 0;
    for (const delta of deltas) clock.advance(delta, () => ticks++);
    return ticks;
  };
  assert.equal(run(Array(60).fill(1 / 60)), 30);
  assert.equal(run(Array(30).fill(1 / 30)), 30);
  assert.equal(run(Array(15).fill(1 / 15)), 30);
});

test("fixed-step clock bounds catch-up work after a long frame stall", () => {
  const clock = createFixedStepClock({ step: 0.02, maxFrameDelta: 0.2, maxSteps: 3 });
  let ticks = 0;
  const result = clock.advance(1, () => ticks++);
  assert.equal(ticks, 3);
  assert.ok(result.steps <= 3);
  assert.ok(result.alpha >= 0 && result.alpha < 1);
});

test("fixed-step clock can reset its accumulated partial tick", () => {
  const clock = createFixedStepClock({ step: 0.1 });
  clock.advance(0.06, () => {});
  clock.reset();
  const result = clock.advance(0.04, () => {});
  assert.equal(result.steps, 0);
  assert.ok(Math.abs(result.alpha - 0.4) < 1e-12);
});


test("frame delta treats the first animation frame as zero", () => {
  assert.equal(getFrameDelta(16.2, null), 0);
});

test("frame delta clamps backwards timestamps and caps long frames", () => {
  assert.equal(getFrameDelta(15, 16), 0);
  assert.equal(getFrameDelta(500, 100), 0.1);
  assert.ok(Number.isFinite(getFrameDelta(120, 100)));
});

test("frame delta rejects invalid timestamps", () => {
  assert.throws(() => getFrameDelta(NaN, 10), /timestamp must be finite/);
  assert.throws(() => getFrameDelta(10, Infinity), /previousTimestamp/);
});


test("enemy line of sight is blocked by solid dungeon walls", () => {
  const world=Array.from({length:6},()=>Array(6).fill(1));
  for(let y=0;y<4;y++)world[y][2]=0;
  assert.equal(hasLineOfSight(world,{x:1.5,y:1.5},{x:3.5,y:1.5}),false);
  assert.equal(hasLineOfSight(world,{x:1.5,y:4.5},{x:3.5,y:4.5}),true);
});

test("grid pathfinding routes around walls without cutting blocked corners", () => {
  const world=Array.from({length:12},()=>Array(12).fill(1));
  for(let y=0;y<8;y++)world[y][5]=0;
  const path=findGridPath(world,{x:2.5,y:2.5},{x:9.5,y:2.5});
  assert.ok(path.length>2);
  assert.ok(path.some(point=>point.y>=7));
  assert.equal(path.every(point=>world[Math.floor(point.y)]?.[Math.floor(point.x)]===1),true);
});

test("grid pathfinding returns no route across a sealed wall", () => {
  const world=Array.from({length:5},()=>Array(5).fill(1));
  for(let y=0;y<5;y++)world[y][2]=0;
  assert.deepEqual(findGridPath(world,{x:1.5,y:2.5},{x:3.5,y:2.5}),[]);
});

test("enemy AI follows a supplied route when direct sight is blocked", () => {
  const enemy={x:1.5,y:1.5,radius:0.2,alive:true};
  const moved=[];
  let visible=true;
  const brain=new EnemyAI(enemy,{
    canSee:()=>visible,
    findPath:()=>[{x:1.5,y:2.5},{x:2.5,y:2.5}],
    move:(_entity,dx,dy)=>moved.push({dx,dy}),
  });
  const player={x:3.5,y:1.5,radius:0.2,alive:true};
  brain.update(1/30,player);
  visible=false;
  brain.update(1/30,player);
  assert.equal(brain.state,"chase");
  assert.equal(moved.length,3);
  assert.ok(moved.at(-1).dy>0);
});


test("enemy remembers the last visible player position briefly behind cover", () => {
  const enemy={x:1.5,y:1.5,radius:0.2,alive:true};
  let visible=true;
  const pathTargets=[];
  const moved=[];
  const brain=new EnemyAI(enemy,{
    canSee:()=>visible,
    findPath:(_actor,target)=>{pathTargets.push({...target});return [{x:2.5,y:1.5}];},
    move:(_entity,dx,dy)=>moved.push({dx,dy}),
    memoryDuration:2,
    trackDuration:0,
    pathRefresh:0.1,
  });
  const player={x:3.5,y:1.5,radius:0.2,alive:true};
  brain.update(1/30,player);
  visible=false;
  player.x=4.5;
  brain.update(1/30,player);
  assert.equal(brain.state,"chase");
  assert.deepEqual(pathTargets.at(-1),{x:3.5,y:1.5});
  for(let i=0;i<150;i++)brain.update(1/30,player);
  assert.equal(brain.state,"patrol");
});

test("leaving the camp removes camp NPCs and their orphaned sprites", () => {
  const world=Array.from({length:18},()=>Array(18).fill(1));
  const player=new Entity({id:"player",x:4,y:4,maxHealth:100,radius:0.24,faction:"player",kind:"player"});
  const runtime=new HeadlessGameRuntime({world,player,sceneMode:"camp"});
  runtime.ensureCampMerchant({x:7.5,y:9.7});
  runtime.ensureCampGuards();
  assert.equal(runtime.entities.entities.filter(entity=>entity.kind==="camp_guard").length,2);
  runtime.setScene({world,obstacles:[],sceneMode:"dungeon"});
  assert.equal(runtime.entities.entities.some(entity=>entity.kind==="camp_guard"),false);
  assert.equal(runtime.entities.entities.some(entity=>entity.kind==="camp_merchant"),false);
  assert.equal(runtime.enemyBrains.some(brain=>brain.entity.kind==="camp_guard"),false);
  assert.equal(runtime.campGuards.length,0);
});


test("enemy collision radii prevent two pursuers from occupying the same space", () => {
  const world = Array.from({ length: 10 }, () => Array(10).fill(1));
  const player = new Entity({ id: "player", x: 4.5, y: 7.5, maxHealth: 100, radius: 0.24, faction: "player", kind: "player" });
  const first = new Entity({ id: "enemy-a", x: 4.0, y: 3.0, maxHealth: 45, radius: 0.28, faction: "enemy", kind: "dungeon-stalker" });
  const second = new Entity({ id: "enemy-b", x: 5.0, y: 3.0, maxHealth: 45, radius: 0.28, faction: "enemy", kind: "dungeon-stalker" });
  const runtime = new HeadlessGameRuntime({ world, player, enemies: [first, second] });
  for (let i = 0; i < 180; i++) runtime.step(1 / 30);
  assert.ok(Math.hypot(first.x - second.x, first.y - second.y) >= first.radius + second.radius - 1e-4);
});

test("enemy spawn plan never places enemy collision circles on top of each other", async () => {
  const { createEnemySpawnPlan } = await import("../game/enemy-spawn.js");
  const rooms = [
    { x: 2, y: 2, w: 8, h: 8, cx: 6, cy: 6 },
    { x: 14, y: 2, w: 8, h: 8, cx: 18, cy: 6 },
  ];
  const plan = createEnemySpawnPlan({
    rooms, floorExit: { x: 22, y: 22 }, player: { x: 1, y: 1 }, isBlocked: () => false,
  });
  assert.equal(plan.length, 8);
  for (let i = 0; i < plan.length; i++) {
    for (let j = i + 1; j < plan.length; j++) {
      assert.ok(Math.hypot(plan[i].x - plan[j].x, plan[i].y - plan[j].y) >=
        plan[i].radius + plan[j].radius + 0.034);
    }
  }
});

test("enemy keeps searching when a remembered route is temporarily unavailable", () => {
  const enemy = { x: 1.5, y: 1.5, radius: 0.28, alive: true };
  let visible = true;
  let routeAttempts = 0;
  const brain = new EnemyAI(enemy, {
    canSee: () => visible,
    findPath: () => { routeAttempts++; return []; },
    move: () => {},
    memoryDuration: 2,
    pathRefresh: 0.1,
  });
  const player = { x: 3.5, y: 1.5, radius: 0.24, alive: true };
  brain.update(1 / 30, player);
  visible = false;
  brain.update(1 / 30, player);
  for (let i = 0; i < 12; i++) brain.update(1 / 30, player);
  assert.equal(brain.state, "chase");
  assert.ok(routeAttempts >= 2);
});


test("enemy navigates around a barrel instead of circling against it", () => {
  const world = Array.from({ length: 10 }, () => Array(10).fill(1));
  const player = new Entity({ id: "player", x: 6.5, y: 4.5, maxHealth: 100, radius: 0.24, faction: "player", kind: "player" });
  const enemy = new Entity({ id: "enemy-barrel-test", x: 2.5, y: 4.5, maxHealth: 45, radius: 0.28, faction: "enemy", kind: "dungeon-stalker" });
  const runtime = new HeadlessGameRuntime({
    world, player, enemies: [enemy], obstacles: [{ x: 4.5, y: 4.5, r: 0.5 }],
  });
  const brain = runtime.enemyBrains[0];
  brain.lastSeen = { x: player.x, y: player.y };
  brain.memoryTimer = 3.5;
  const startDistance = Math.hypot(player.x - enemy.x, player.y - enemy.y);
  for (let i = 0; i < 240; i++) runtime.step(1 / 30);
  const endDistance = Math.hypot(player.x - enemy.x, player.y - enemy.y);
  assert.ok(endDistance < startDistance - 1.5, "enemy should route around barrel; distance " + startDistance + " -> " + endDistance);
});


test("enemies outside the active light fully pause AI and entity timers", () => {
  const world = Array.from({ length: 14 }, () => Array(14).fill(1));
  const player = new Entity({ id: "player", x: 2.5, y: 2.5, maxHealth: 100, radius: 0.24, faction: "player", kind: "player" });
  const enemy = new Entity({ id: "paused-enemy", x: 8.5, y: 2.5, maxHealth: 45, radius: 0.28, faction: "enemy", kind: "dungeon-stalker" });
  let active = false;
  const runtime = new HeadlessGameRuntime({ world, player, enemies: [enemy], isEntityActive: () => active });
  const brain = runtime.enemyBrains[0];
  const start = { x: enemy.x, y: enemy.y };
  enemy.hitFlash = 0.1;
  enemy.stagger = 0.2;
  runtime.step(0.1);
  assert.deepEqual({ x: enemy.x, y: enemy.y }, start);
  assert.equal(enemy.hitFlash, 0.1);
  assert.equal(enemy.stagger, 0.2);
  assert.equal(brain.state, "patrol");
  active = true;
  runtime.step(0.1);
  assert.ok(enemy.hitFlash < 0.1);
  assert.ok(enemy.stagger < 0.2);
});

test("tavern spawn is clear and the player can move immediately", () => {
  const world = createTavernWorld();
  const player = new Entity({ x: TAVERN_SPAWN.x, y: TAVERN_SPAWN.y, radius: 0.24, faction: "player", kind: "player" });
  const runtime = new HeadlessGameRuntime({
    world, player, obstacles: TAVERN_OBSTACLES, sceneMode: "tavern",
    random: () => 0.5,
  });
  assert.equal(runtime.isBlocked(player.x, player.y, player.radius), false);
  runtime.setInput({ x: 1, y: 0 });
  runtime.step(0.1);
  assert.ok(player.x > TAVERN_SPAWN.x, "player should move horizontally from tavern spawn");
});


test("paths hug wall collision geometry instead of staying at cell centres", () => {
  const world = Array.from({ length: 14 }, (_, y) =>
    Array.from({ length: 14 }, (_, x) => x > 0 && y > 0 && x < 13 && y < 13 ? 1 : 0)
  );
  for (let y = 4; y <= 9; y++) world[y][6] = 0;
  const path = findGridPath(world, { x: 8, y: 3 }, { x: 8, y: 11 }, { radius: 0.28 });
  assert.ok(path.length > 0);
  assert.ok(path.every(point => point.x <= 8.25));
});

test("generated dungeon rooms remain reachable through their actual collision openings", () => {
  let state = 1;
  const random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 0x100000000; };
  const dungeon = generateDungeon({ random });
  const start = { x: dungeon.startRoom.cx + 0.5, y: dungeon.startRoom.cy + 0.5 };
  for (const room of dungeon.rooms) {
    const target = { x: room.cx + 0.5, y: room.cy + 0.5 };
    if (Math.hypot(target.x - start.x, target.y - start.y) < 0.01) continue;
    const path = findGridPath(dungeon.world, start, target, { radius: 0.24 });
    assert.ok(path.length > 0, "room at " + target.x + "," + target.y + " should have a navigable entrance");
  }
});
