import test from "node:test";
import assert from "node:assert/strict";
import { Entity } from "../entities.js";
import { HeadlessGameRuntime } from "../game/headless-runtime.js";

function makeWorld(size = 12) {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) =>
      x === 0 || y === 0 || x === size - 1 || y === size - 1 ? 0 : 1
    )
  );
}
function makeRuntime(overrides = {}) {
  const player = new Entity({ id: "p1", x: 3, y: 3, maxHealth: 100, radius: 0.24, faction: "player", kind: "player" });
  const enemy = new Entity({ id: "e1", x: 4, y: 3, maxHealth: 40, radius: 0.22, faction: "enemy", kind: "enemy" });
  return new HeadlessGameRuntime({
    world: makeWorld(), player, enemies: [enemy], random: () => 0.9,
    ...overrides,
  });
}

test("headless runtime advances player movement and enemy AI without browser globals", () => {
  const runtime = makeRuntime();
  const startX = runtime.player.x;
  runtime.setInput({ x: 1, y: 0 });
  for (let i = 0; i < 30; i++) runtime.step(1 / 30);
  assert.ok(runtime.player.x > startX);
  assert.ok(runtime.entities.entities[0].x > 4);
});

test("headless runtime resolves melee damage and deterministic enemy death loot", () => {
  const runtime = makeRuntime();
  runtime.entities.entities[0].health = 20;
  runtime.setInput({ attack: { x: 1, y: 0 } });
  runtime.step(1 / 30);
  assert.equal(runtime.entities.entities.length, 0);
  assert.equal(runtime.lootDrops.length, 1);
  assert.equal(runtime.lootDrops[0].type, "coin");
});

test("enemy damage is withheld until enemy and player hitboxes touch", () => {
  const runtime = makeRuntime();
  const enemy = runtime.entities.entities[0];
  enemy.x = runtime.player.x + 0.7;
  runtime.step(1 / 30);
  assert.equal(runtime.player.health, 100, "separated hitboxes must not cause damage");
  enemy.x = runtime.player.x + enemy.radius + runtime.player.radius;
  runtime.step(1 / 30);
  assert.equal(runtime.player.health, 91, "touching hitboxes should cause one hit");
});

test("headless runtime resolves enemy attacks and player death once", () => {
  let deaths = 0;
  const player = new Entity({ id: "p1", x: 3, y: 3, maxHealth: 9, radius: 0.24, faction: "player", kind: "player" });
  const enemy = new Entity({ id: "e1", x: 3.46, y: 3, maxHealth: 40, radius: 0.22, faction: "enemy", kind: "enemy" });
  const runtime = makeRuntime({ player, enemies: [enemy], onPlayerDeath: () => deaths++ });
  runtime.step(1 / 30);
  assert.equal(runtime.player.alive, false);
  runtime.step(1 / 30);
  assert.equal(deaths, 1);
});

test("currency and monster essence stay on the ground until explicit interaction", () => {
  const runtime = makeRuntime();
  runtime.lootDrops = [
    { x: runtime.player.x, y: runtime.player.y, type: "coin" },
    { x: runtime.player.x, y: runtime.player.y, type: "monster_essence", itemId: "monster_essence" },
  ];
  runtime.step(1 / 30);
  assert.equal(runtime.coins, 0);
  assert.equal(runtime.rpg.inventory.length, 0);
  assert.equal(runtime.lootDrops.length, 2);
  assert.equal(runtime.interactLoot().collected, true);
  assert.equal(runtime.coins, 1);
  assert.equal(runtime.rpg.inventory[0].id, "gold_bag");
  assert.equal(runtime.interactLoot().collected, true);
  assert.deepEqual(runtime.rpg.inventory.map(item => item.id), ["gold_bag", "monster_essence"]);
  assert.equal(runtime.lootDrops.length, 0);
});

test("gold is stored in bags of at most 100 coins and uses inventory slots", () => {
  const runtime = makeRuntime();
  runtime.setGoldAmount(250);
  assert.deepEqual(runtime.rpg.inventory.filter(item => item.id === "gold_bag").map(item => item.amount), [100, 100, 50]);
  assert.equal(runtime.coins, 250);
  runtime.addGold(75);
  assert.deepEqual(runtime.rpg.inventory.filter(item => item.id === "gold_bag").map(item => item.amount), [100, 100, 100, 25]);
  assert.equal(runtime.coins, 325);
});

test("inventory items can be dropped back into the world", () => {
  const runtime = makeRuntime();
  runtime.addInventoryItem("monster_essence");
  assert.equal(runtime.dropInventoryItem(0), true);
  assert.equal(runtime.rpg.inventory.length, 0);
  assert.equal(runtime.lootDrops.at(-1).type, "monster_essence");
  assert.equal(runtime.getNearbyLoot().type, "monster_essence");
});

test("full inventory leaves currency and essence on the ground", () => {
  const runtime = makeRuntime();
  runtime.rpg.inventory = Array.from({ length: 20 }, (_, i) => ({ id: "item_" + i, quantity: 1 }));
  runtime.lootDrops = [{ x: runtime.player.x, y: runtime.player.y, type: "coin" }];
  assert.equal(runtime.interactLoot().reason, "inventory_full");
  assert.equal(runtime.lootDrops.length, 1);
  assert.equal(runtime.coins, 0);
});

test("headless runtime rejects invalid time steps and movement input", () => {
  const runtime = makeRuntime();
  assert.throws(() => runtime.step(-1), /delta/);
  assert.throws(() => runtime.setInput({ x: Infinity }), /finite/);
});

test("headless runtime does not mutate the supplied world grid", () => {
  const world = makeWorld();
  const runtime = makeRuntime({ world });
  runtime.world[2][2] = 0;
  assert.equal(world[2][2], 1);
});


test("headless runtime can replace a floor and switch scenes without replacing the player", () => {
  const runtime = makeRuntime();
  const player = runtime.player;
  const nextWorld = makeWorld(8);
  const nextEnemy = new Entity({ id: "e2", x: 5, y: 5, maxHealth: 45, faction: "enemy" });
  runtime.setWorld({ world: nextWorld, enemies: [nextEnemy], obstacles: [], sceneMode: "dungeon" });
  assert.equal(runtime.player, player);
  assert.equal(runtime.entities.entities.length, 1);
  assert.equal(runtime.entities.entities[0].id, "e2");
  const sharedEnemyArray = runtime.entities.entities;
  sharedEnemyArray.push(new Entity({ id: "e3", x: 6, y: 6, faction: "enemy" }));
  runtime.setWorld({ world: nextWorld, enemies: sharedEnemyArray, obstacles: [], sceneMode: "dungeon" });
  assert.equal(runtime.entities.entities.length, 2);
  runtime.setScene({ world: makeWorld(18), obstacles: [], sceneMode: "camp" });
  assert.equal(runtime.getSnapshot().sceneMode, "camp");
  assert.equal(runtime.entities.entities.length, 2);
});


test("scene transitions discard projectiles and buffered attacks from the previous scene", () => {
  const runtime = makeRuntime();
  runtime.entities.clear(); // Keep the projectile in flight so this test isolates scene cleanup.
  runtime.setInput({ weapon: "bow", attack: { x: 1, y: 0 } });
  runtime.step(1 / 30);
  assert.equal(runtime.projectiles.length, 1);

  runtime.setInput({ weapon: "bow", attack: { x: 0, y: 1 } });
  runtime.setScene({ world: makeWorld(18), obstacles: [], sceneMode: "camp" });
  assert.equal(runtime.projectiles.length, 0);
  assert.equal(runtime.attackWindow, 0);
  runtime.step(1 / 30);
  assert.equal(runtime.projectiles.length, 0);
});

test("enemy defeat awards experience and each level grants one attribute point",()=>{
 const r=makeRuntime();const enemy=r.entities.entities[0];r.damageEnemy(enemy,enemy.health);
 assert.equal(r.rpg.experience,25);r.rpg.experience=90;
 const next=new Entity({id:"e2",x:4,y:3,maxHealth:20,faction:"enemy",kind:"enemy"});r.entities.add(next);r.damageEnemy(next,next.health);
 assert.equal(r.rpg.level,2);assert.equal(r.rpg.unspentAttributePoints,1);
 assert.equal(r.spendAttributePoint("strength"),true);assert.equal(r.rpg.strength,1);
});

test("temporary debug overrides set gold and attributes without spending level-up points", () => {
  const runtime = makeRuntime();
  runtime.rpg.unspentAttributePoints = 2;
  const snapshot = runtime.applyDebugOverrides({ coins: 750, strength: 8, agility: 12 });
  assert.equal(runtime.coins, 750);
  assert.equal(runtime.rpg.strength, 8);
  assert.equal(runtime.rpg.agility, 12);
  assert.equal(runtime.rpg.unspentAttributePoints, 2);
  assert.equal(snapshot.coins, 750);
  assert.equal(snapshot.rpg.strength, 8);
  assert.throws(() => runtime.applyDebugOverrides({ coins: -1 }), /non-negative/);
  assert.throws(() => runtime.applyDebugOverrides({ strength: 1.5 }), /non-negative/);
});

test("stack actions can drop a chosen quantity and preserve the remainder", () => {
  const runtime = makeRuntime();
  runtime.rpg.inventory = [{ id: "monster_essence", quantity: 7 }];
  assert.equal(runtime.dropInventoryItem(0, 3), true);
  assert.deepEqual(runtime.rpg.inventory, [{ id: "monster_essence", quantity: 4 }]);
  assert.equal(runtime.lootDrops.at(-1).quantity, 3);
  assert.equal(runtime.dropInventoryItem(0, 5), false);
});

test("gold bags can be split when dropping a chosen coin amount", () => {
  const runtime = makeRuntime();
  runtime.setGoldAmount(80);
  assert.equal(runtime.dropInventoryItem(0, 25), true);
  assert.equal(runtime.rpg.inventory[0].amount, 55);
  assert.equal(runtime.lootDrops.at(-1).amount, 25);
  assert.equal(runtime.coins, 55);
});

test("merchant purchases spend bagged gold and add real inventory stacks", () => {
  const runtime = makeRuntime();
  runtime.setGoldAmount(100);
  const result = runtime.buyShopItem("monster_essence", 2);
  assert.equal(result.ok, true);
  assert.equal(result.total, 36);
  assert.equal(runtime.coins, 64);
  assert.deepEqual(runtime.rpg.inventory.map(item => item.id), ["gold_bag", "monster_essence"]);
  assert.equal(runtime.rpg.inventory[1].quantity, 2);
});

test("merchant sales remove a chosen stack quantity and pay into gold bags", () => {
  const runtime = makeRuntime();
  runtime.rpg.inventory = [{ id: "monster_essence", quantity: 5 }];
  const result = runtime.sellInventoryItem(0, 3);
  assert.equal(result.ok, true);
  assert.equal(result.total, 24);
  assert.deepEqual(runtime.rpg.inventory, [
    { id: "monster_essence", quantity: 2 },
    { id: "gold_bag", quantity: 1, amount: 24 },
  ]);
});

test("merchant refuses purchases without funds, stock or inventory space", () => {
  const runtime = makeRuntime();
  assert.equal(runtime.buyShopItem("monster_essence", 1).reason, "not_enough_gold");
  runtime.setGoldAmount(1000);
  runtime.shopStock.find(item => item.id === "monster_essence").stock = 0;
  assert.equal(runtime.buyShopItem("monster_essence", 1).reason, "stock");
  runtime.shopStock.find(item => item.id === "monster_essence").stock = 10;
  runtime.rpg.inventory = Array.from({ length: 20 }, (_, i) => ({ id: "item_" + i, quantity: 1 }));
  assert.equal(runtime.buyShopItem("monster_essence", 1).reason, "inventory_full");
});


test("attacking the merchant triggers both guards while the merchant flees without fighting", () => {
  const runtime = makeRuntime();
  runtime.setScene({ world: Array.from({ length: 18 }, () => Array(18).fill(1)), obstacles: [], sceneMode: "camp" });
  runtime.entities.clear();
  runtime.enemyBrains = [];
  const merchant = runtime.ensureCampMerchant({ x: 4, y: 3 });
  const guards = runtime.ensureCampGuards();
  assert.equal(guards.length, 2);
  assert.deepEqual(guards.map(guard => guard.weapon), ["sword", "bow"]);
  runtime.damageEnemy(merchant, 1);
  assert.equal(merchant.hostile, false);
  assert.equal(merchant.fleeing, true);
  assert.ok(guards.every(guard => guard.hostile));
  assert.equal(runtime.rpg.experience, 0);
  for (let i = 0; i < 300; i++) runtime.updateCampMerchant(1 / 30);
  assert.equal(runtime.campMerchant, null, "merchant should leave through the camp edge");
  assert.equal(runtime.campMerchantDeparted, true);
  assert.equal(runtime.rpg.experience, 0, "fleeing is not a kill");
});

test("camp guards deal 50 damage and stop pursuing after returning to the dungeon", () => {
  const runtime = makeRuntime();
  runtime.setScene({ world: makeWorld(18), obstacles: [], sceneMode: "camp" });
  runtime.entities.clear();
  runtime.enemyBrains = [];
  runtime.player.x = 6.1; runtime.player.y = 9.1;
  runtime.ensureCampMerchant();
  const guards = runtime.ensureCampGuards();
  runtime.activateCampAlert();
  const melee = guards.find(guard => guard.weapon === "sword");
  melee.x = runtime.player.x + melee.radius + runtime.player.radius;
  melee.y = runtime.player.y;
  runtime.step(1 / 30);
  assert.equal(runtime.player.health, 50);
  runtime.setScene({ world: makeWorld(), obstacles: [], sceneMode: "dungeon" });
  assert.equal(guards.every(guard => !guard.hostile), true);
  const x = melee.x, y = melee.y;
  runtime.player.x = 2; runtime.player.y = 2;
  for (let i = 0; i < 30; i++) runtime.step(1 / 30);
  assert.equal(melee.x, x);
  assert.equal(melee.y, y);
});


test("camp guards are level-50 veterans with role-based attributes and faster movement", () => {
  const runtime = makeRuntime();
  runtime.setScene({ world: makeWorld(18), obstacles: [], sceneMode: "camp" });
  runtime.entities.clear();
  runtime.enemyBrains = [];
  const guards = runtime.ensureCampGuards();
  const melee = guards.find(guard => guard.weapon === "sword");
  const archer = guards.find(guard => guard.weapon === "bow");
  assert.deepEqual([melee.level, melee.strength, melee.agility], [50, 20, 29]);
  assert.deepEqual([archer.level, archer.strength, archer.agility], [50, 10, 39]);
  assert.equal(melee.strength + melee.agility, 49);
  assert.equal(archer.strength + archer.agility, 49);
  runtime.activateCampAlert();
  const meleeBrain = runtime.enemyBrains.find(brain => brain.entity === melee);
  assert.ok(meleeBrain.chaseSpeed > 1.35);
  const archerStartX = archer.x;
  runtime.player.x = 16; runtime.player.y = 9.7;
  for (let i = 0; i < 10; i++) runtime.step(1 / 30);
  assert.ok(Math.abs(archer.x - archerStartX) > 0.1, "archer should close distance faster");
});

test("camp archer fires hostile projectiles for 50 damage", () => {
  const runtime = makeRuntime();
  runtime.setScene({ world: makeWorld(18), obstacles: [], sceneMode: "camp" });
  runtime.entities.clear();
  runtime.enemyBrains = [];
  runtime.player.x = 8.9; runtime.player.y = 6.2;
  runtime.ensureCampMerchant();
  const guards = runtime.ensureCampGuards();
  runtime.activateCampAlert();
  for (let i = 0; i < 20; i++) runtime.step(1 / 30);
  assert.equal(runtime.player.health, 50, "an archer hit should deal 50 damage");
});

test("camp combat does not let the player damage dungeon enemies", () => {
  const runtime = makeRuntime();
  runtime.setScene({ world: makeWorld(), obstacles: [], sceneMode: "camp" });
  runtime.setInput({ attack: { x: 1, y: 0 } });
  runtime.step(1 / 30);
  assert.equal(runtime.entities.entities[0].health, 40);
});


test("camp merchant death does not generate dungeon loot", () => {
  const runtime = makeRuntime({ sceneMode: "camp" });
  runtime.entities.clear();
  runtime.enemyBrains = [];
  const merchant = runtime.ensureCampMerchant({ x: 4, y: 3 });
  runtime.damageEnemy(merchant, merchant.health);
  assert.equal(merchant.alive, false);
  assert.equal(runtime.lootDrops.length, 0);
  assert.equal(runtime.rpg.experience, 10);
});

test("camp continues running safely after the merchant is killed", () => {
  const runtime = makeRuntime();
  runtime.setScene({ world: makeWorld(), obstacles: [], sceneMode: "camp" });
  runtime.entities.clear();
  runtime.enemyBrains = [];
  const merchant = runtime.ensureCampMerchant({ x: 4, y: 3 });
  runtime.damageEnemy(merchant, merchant.health);
  assert.equal(merchant.alive, false);
  runtime.setInput({ x: 1, y: 0 });
  assert.doesNotThrow(() => {
    for (let i = 0; i < 30; i++) runtime.step(1 / 30);
  });
  assert.equal(runtime.campMerchant, null);
  assert.equal(runtime.entities.entities.length, 0);
  assert.ok(runtime.player.x > 3);
});

test("camp guard AI snapshots serialize when custom brains omit patrol fields", async () => {
  const { serializeWorldState } = await import("../game/world-state.js");
  const guard = new Entity({ id: "camp-guard-archer", x: 8, y: 9, maxHealth: 120, radius: 0.24, faction: "enemy", kind: "camp_guard" });
  const state = serializeWorldState({
    world: makeWorld(12),
    rooms: [],
    sceneMode: "camp",
    floorLevel: 1,
    coins: 0,
    dungeonGate: { x: 2, y: 2 },
    floorExit: { x: 3, y: 3 },
    campGate: { x: 4, y: 4 },
    explored: [],
    dungeonProps: [],
    lootDrops: [],
    enemies: [{ entity: guard, ai: { cooldown: 0 } }],
    dungeonState: {
      world: makeWorld(12), rooms: [], mapBounds: null,
      playerX: 3, playerY: 3, explored: [], dungeonProps: [],
    },
  });
  assert.equal(state.enemies[0].ai.patrolIndex, 0);
  assert.equal(state.enemies[0].ai.state, "patrol");
  assert.deepEqual(state.enemies[0].ai.patrolPoints, []);
});

test("headless runtime accepts tavern as a walkable non-combat scene", () => {
  const runtime = makeRuntime();
  const world = makeWorld();
  runtime.setScene({ world, obstacles: [], sceneMode: "tavern" });
  assert.equal(runtime.sceneMode, "tavern");
  assert.equal(runtime.world.length, world.length);
});

test("tavern scene suppresses player attacks", () => {
  const runtime = makeRuntime();
  const enemy = runtime.entities.entities[0];
  enemy.health = 20;
  runtime.setScene({ world: makeWorld(), sceneMode: "tavern" });
  runtime.setInput({ attack: { x: 1, y: 0 } });
  runtime.step(1 / 30);
  assert.equal(enemy.health, 20);
  assert.equal(runtime.entities.entities.length, 1);
});


test("fireball explodes in an area and damages nearby enemies and its caster", () => {
  const runtime = makeRuntime();
  const first = runtime.entities.entities[0];
  first.x = 4.0; first.y = 3;
  const second = new Entity({ id: "e-near", x: 4.75, y: 3, maxHealth: 40, radius: 0.22, faction: "enemy", kind: "enemy" });
  const distant = new Entity({ id: "e-far", x: 6.2, y: 3, maxHealth: 40, radius: 0.22, faction: "enemy", kind: "enemy" });
  runtime.entities.add(second);
  runtime.entities.add(distant);
  runtime.enemyBrains = [];
  runtime.setInput({ weapon: "fireball", attack: { x: 1, y: 0 } });
  for (let i = 0; i < 12; i++) runtime.step(1 / 30);
  assert.equal(first.health, 22, "first enemy should take area damage");
  assert.equal(second.health, 22, "second enemy inside the blast should also take damage");
  assert.equal(distant.health, 40, "enemy outside the blast should remain unharmed");
  assert.equal(runtime.player.health, 82, "the caster inside the blast must take friendly fire");
  assert.equal(runtime.projectiles.length, 0, "the fireball should be consumed on impact");
});

test("runtime accepts fireball as a player weapon and rejects unknown weapons", () => {
  const runtime = makeRuntime();
  assert.doesNotThrow(() => runtime.setInput({ weapon: "fireball" }));
  assert.throws(() => runtime.setInput({ weapon: "wand" }), /Unsupported weapon/);
});


test("player dash moves a fixed distance quickly and starts a cooldown", () => {
  const runtime = makeRuntime();
  runtime.entities.clear();
  runtime.enemyBrains = [];
  const startX = runtime.player.x;
  runtime.setInput({ x: 1, y: 0, dash: true });
  runtime.step(1 / 30);
  assert.ok(runtime.player.x > startX + 0.3, "dash should cover much more distance than a normal tick");
  assert.ok(runtime.dashCooldown > 1, "dash should enter cooldown immediately");
  runtime.setInput({ x: 0, y: 0 });
  for (let i = 0; i < 5; i++) runtime.step(1 / 30);
  assert.ok(runtime.player.x > startX + 1.5, "dash should travel close to its configured distance");
  assert.equal(runtime.dashRemaining, 0, "dash should end after its distance is consumed");
});

test("player dash stops at solid walls instead of passing through them", () => {
  const world = makeWorld();
  world[3][4] = 0;
  const runtime = makeRuntime({ world });
  runtime.entities.clear();
  runtime.enemyBrains = [];
  runtime.setInput({ x: 1, y: 0, dash: true });
  for (let i = 0; i < 8; i++) {
    runtime.step(1 / 30);
    runtime.setInput({ x: 0, y: 0 });
  }
  assert.ok(runtime.player.x < 3.8, "player radius must keep the dash on the near side of the wall");
  assert.equal(runtime.dashRemaining, 0, "a blocked dash should end immediately");
});

test("dash cannot be retriggered while its cooldown is active", () => {
  const runtime = makeRuntime();
  runtime.entities.clear();
  runtime.enemyBrains = [];
  runtime.setInput({ x: 1, y: 0, dash: true });
  runtime.step(1 / 30);
  const remaining = runtime.dashRemaining;
  runtime.setInput({ x: 0, y: 0, dash: true });
  runtime.step(1 / 30);
  assert.ok(runtime.dashRemaining < remaining, "the second request must not reset the dash distance");
  assert.ok(runtime.dashCooldown > 1);
});


test("dash keeps going while sliding along a wall", () => {
  const world = Array.from({ length: 12 }, (_, y) =>
    Array.from({ length: 12 }, (_, x) => (x > 0 && y > 0 && x < 11 && y < 11 ? 1 : 0)));
  const runtime = new HeadlessGameRuntime({
    world, sceneMode: "dungeon",
    player: { x: 3, y: 2.85, radius: 0.24, health: 100, maxHealth: 100, alive: true },
  });
  runtime.setInput({ x: 1, y: -1, dash: true });
  for (let i = 0; i < 8; i++) { runtime.step(1 / 30); runtime.setInput({ x: 0, y: 0 }); }
  assert.ok(runtime.player.x > 4, "the free axis must keep moving");
});
