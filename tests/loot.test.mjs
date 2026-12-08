import test from "node:test";
import assert from "node:assert/strict";
import { collectNearbyLoot } from "../game/loot.js";

test("nearby coins and hearts are collected with their respective callbacks", () => {
  const player = { x: 1, y: 1 };
  const coin = { x: 1.1, y: 1, type: "coin" };
  const heart = { x: 1, y: 1.2, type: "heart" };
  const far = { x: 3, y: 3, type: "coin" };
  const coins = [];
  const heals = [];
  const changes = [];
  const remaining = collectNearbyLoot({
    player,
    lootDrops: [coin, heart, far],
    onCoin: drop => coins.push(drop),
    onHeal: (amount, drop) => heals.push([amount, drop]),
    onChange: drop => changes.push(drop),
  });
  assert.deepEqual(coins, [coin]);
  assert.deepEqual(heals, [[9, heart]]);
  assert.deepEqual(changes, [coin, heart]);
  assert.deepEqual(remaining, [far]);
  assert.equal(coin.collected, true);
  assert.equal(heart.collected, true);
});

test("loot outside pickup radius remains and collected drops are discarded", () => {
  const collected = { x: 1, y: 1, type: "coin", collected: true };
  const far = { x: 2, y: 1, type: "coin" };
  assert.deepEqual(collectNearbyLoot({
    player: { x: 0, y: 0 },
    lootDrops: [collected, far],
  }), [far]);
});

test("loot pickup configuration rejects invalid values", () => {
  assert.throws(() => collectNearbyLoot({ player: {}, lootDrops: [], radius: -1 }), /non-negative/);
  assert.throws(() => collectNearbyLoot({ player: {}, lootDrops: [], healAmount: Infinity }), /non-negative/);
});

test("enemy death always drops a coin and has a configurable heart chance", async () => {
  const { createEnemyLootDrops } = await import("../game/loot.js");
  const enemy = { x: 4, y: 7 };
  assert.deepEqual(createEnemyLootDrops(enemy, () => 0.1), [
    { x: 4, y: 7, type: "coin" },
    { x: 4.18, y: 7.12, type: "heart" },
    { x: 3.82, y: 6.88, type: "monster_essence", itemId: "monster_essence" },
  ]);
  assert.deepEqual(createEnemyLootDrops(enemy, () => 0.9), [
    { x: 4, y: 7, type: "coin" },
  ]);
  const rolls=[0.9,0.4];assert.deepEqual(createEnemyLootDrops(enemy,()=>rolls.shift()).map(d=>d.type),["coin","monster_essence"]);
});

test("monster essence pickup is delivered to the inventory callback",()=>{
 const item={x:1,y:1,type:"monster_essence",itemId:"monster_essence"};const picked=[];
 const remaining=collectNearbyLoot({player:{x:1,y:1},lootDrops:[item],onItem:drop=>picked.push(drop)});
 assert.deepEqual(picked,[item]);assert.deepEqual(remaining,[]);
});
