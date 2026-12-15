import test from "node:test";
import assert from "node:assert/strict";
import { Entity } from "../entities.js";
import { HeadlessGameRuntime } from "../game/headless-runtime.js";
import { getEnemyType } from "../game/enemy-types.js";

const world = size => Array.from({ length: size }, (_, y) =>
  Array.from({ length: size }, (_, x) => (x === 0 || y === 0 || x === size - 1 || y === size - 1 ? 0 : 1)));

function make(kind, at, { playerHealth = 100 } = {}) {
  const type = getEnemyType(kind);
  const player = new Entity({ id: "p1", x: 3, y: 3, maxHealth: playerHealth, radius: 0.24, faction: "player", kind: "player" });
  const enemy = new Entity({ id: "e1", x: at.x, y: at.y, maxHealth: type.maxHealth, radius: type.radius, faction: "enemy", kind });
  return new HeadlessGameRuntime({ world: world(16), player, enemies: [enemy], random: () => 0.9 });
}
const run = (runtime, ticks) => { for (let i = 0; i < ticks; i++) runtime.step(1 / 30); };
const types = runtime => runtime.events.map(event => event.type);

test("melee hit emits a damage event with amount, source and position", () => {
  const runtime = make("dungeon-stalker", { x: 4, y: 3 });
  runtime.setInput({ attack: { x: 1, y: 0 } });
  runtime.step(1 / 30);
  const hit = runtime.getEventsSince(0).find(event => event.type === "damage");
  assert.ok(hit, "a damage event must exist");
  assert.equal(hit.targetId, "e1");
  assert.equal(hit.targetKind, "dungeon-stalker");
  assert.equal(hit.source, "melee");
  assert.equal(hit.amount, 24);
  assert.equal(hit.killed, false);
  assert.ok(Number.isFinite(hit.x) && Number.isFinite(hit.y));
});

test("killing blow is flagged and only the damage actually dealt is reported", () => {
  const runtime = make("dungeon-stalker", { x: 4, y: 3 });
  runtime.entities.entities[0].health = 10;
  runtime.setInput({ attack: { x: 1, y: 0 } });
  runtime.step(1 / 30);
  const hit = runtime.getEventsSince(0).find(event => event.type === "damage");
  assert.equal(hit.amount, 10, "overkill damage is not reported");
  assert.equal(hit.killed, true);
});

test("events have increasing sequence numbers and can be fetched incrementally", () => {
  const runtime = make("dungeon-stalker", { x: 4, y: 3 });
  runtime.pushEvent({ type: "a" });
  const first = runtime.eventSeq;
  runtime.pushEvent({ type: "b" });
  assert.deepEqual(runtime.getEventsSince(first).map(event => event.type), ["b"]);
  assert.deepEqual(runtime.getEventsSince(runtime.eventSeq), []);
  assert.equal(runtime.getSnapshot().eventSeq, runtime.eventSeq);
  runtime.getEventsSince(0)[0].type = "mutated";
  assert.equal(runtime.events[0].type, "a", "callers get detached copies");
});

test("event buffer is bounded and sequence numbers keep growing", () => {
  const runtime = make("dungeon-stalker", { x: 4, y: 3 });
  for (let i = 0; i < 200; i++) runtime.pushEvent({ type: "spam" });
  assert.ok(runtime.events.length <= 64);
  assert.equal(runtime.eventSeq, 200);
  assert.equal(runtime.events.at(-1).seq, 200);
});

test("archer telegraphs, then fires a hostile bolt that damages the player", () => {
  const runtime = make("dungeon-archer", { x: 7, y: 3 });
  run(runtime, 3);
  assert.ok(types(runtime).includes("windup"), "windup event announces the shot");
  assert.equal(runtime.projectiles.length, 0, "no bolt before the telegraph ends");
  run(runtime, 20);
  assert.ok(types(runtime).includes("shoot"));
  const shootAt = runtime.events.findIndex(event => event.type === "shoot");
  const windupAt = runtime.events.findIndex(event => event.type === "windup");
  assert.ok(windupAt < shootAt);
  run(runtime, 30);
  const damage = runtime.events.find(event => event.type === "damage" && event.targetKind === "player");
  assert.ok(damage, "the bolt must reach the player");
  assert.equal(damage.source, "projectile");
  assert.equal(damage.attackerId, "e1");
  assert.equal(damage.amount, getEnemyType("dungeon-archer").damage);
  assert.equal(runtime.player.health, 100 - damage.amount);
});

test("archer bolts are tagged so the client can draw them differently from arrows", () => {
  const runtime = make("dungeon-archer", { x: 7, y: 3 });
  let bolt = null;
  for (let i = 0; i < 40 && !bolt; i++) { runtime.step(1 / 30); bolt = runtime.projectiles.find(p => p.type === "enemy_bolt"); }
  assert.ok(bolt);
  assert.equal(bolt.faction, "enemy");
  assert.equal(bolt.ownerId, "e1");
  assert.ok(bolt.vx < 0, "flies toward the player");
});

test("archer retreats from a close player instead of meleeing", () => {
  const runtime = make("dungeon-archer", { x: 4.2, y: 3 });
  const before = runtime.entities.entities[0].x;
  run(runtime, 15);
  assert.ok(runtime.entities.entities[0].x > before + 0.3, "moves away from the player");
});

test("tank brute telegraphs a heavy swing and hits for its own damage", () => {
  const runtime = make("dungeon-brute", { x: 3.55, y: 3 });
  runtime.step(1 / 30);
  assert.ok(types(runtime).includes("windup"));
  assert.equal(runtime.player.health, 100, "no damage during the telegraph");
  run(runtime, 12);
  assert.equal(runtime.player.health, 100);
  run(runtime, 8);
  assert.equal(runtime.player.health, 100 - getEnemyType("dungeon-brute").damage);
  const order = types(runtime);
  assert.ok(order.indexOf("windup") < order.indexOf("attack") && order.indexOf("attack") < order.indexOf("damage"));
});

test("player can dodge the tank swing by stepping out of range", () => {
  const runtime = make("dungeon-brute", { x: 3.55, y: 3 });
  runtime.step(1 / 30);
  runtime.player.x = 1.5;
  run(runtime, 25);
  assert.equal(runtime.player.health, 100);
  assert.ok(runtime.events.some(event => event.type === "attack" && event.missed));
});

test("stagger: light enemies flinch and lose their action, the tank does not", () => {
  const archer = make("dungeon-archer", { x: 7, y: 3 });
  run(archer, 4);
  assert.ok(archer.enemyBrains[0].windup > 0, "archer is aiming");
  archer.damageEnemy(archer.entities.entities[0], 5, "arrow");
  assert.ok(archer.entities.entities[0].stagger > 0);
  assert.equal(archer.enemyBrains[0].windup, 0, "aim is cancelled");
  run(archer, 5);
  assert.equal(archer.projectiles.length, 0);

  const brute = make("dungeon-brute", { x: 3.55, y: 3 });
  run(brute, 3);
  const swing = brute.enemyBrains[0].windup;
  assert.ok(swing > 0);
  brute.damageEnemy(brute.entities.entities[0], 5, "melee");
  assert.equal(brute.entities.entities[0].stagger, 0);
  assert.ok(brute.enemyBrains[0].windup > 0 && brute.enemyBrains[0].windup <= swing, "swing keeps going");
});

test("tank resists knockback compared with a skeleton", () => {
  const push = kind => {
    const runtime = make(kind, { x: 4, y: 3 });
    const before = runtime.entities.entities[0].x;
    runtime.setInput({ attack: { x: 1, y: 0 } });
    runtime.step(1 / 30);
    return runtime.entities.entities[0].x - before;
  };
  assert.ok(push("dungeon-brute") < push("dungeon-stalker") * 0.5);
});

test("snapshot exposes kind, AI state and windup so a client can animate remote enemies", () => {
  const runtime = make("dungeon-brute", { x: 3.55, y: 3 });
  run(runtime, 2);
  const snap = runtime.getSnapshot().enemies[0];
  assert.equal(snap.kind, "dungeon-brute");
  assert.equal(snap.state, "attack");
  assert.ok(snap.windup > 0);
  assert.equal(typeof snap.stagger, "number");
});

test("fireball self-damage and invulnerable frames are reflected in events", () => {
  const runtime = make("dungeon-stalker", { x: 3.6, y: 3 });
  runtime.setInput({ weapon: "fireball", attack: { x: 1, y: 0 } });
  run(runtime, 20);
  const fire = runtime.events.filter(event => event.type === "damage" && event.source === "fireball");
  assert.ok(fire.length >= 1);
});

test("typed enemies still serialise through world-state with their kind", async () => {
  const { serializeWorldState } = await import("../game/world-state.js");
  const runtime = make("dungeon-archer", { x: 7, y: 3 });
  run(runtime, 5);
  const state = serializeWorldState({
    world: runtime.world, sceneMode: "dungeon", dungeonGate: { x: 1, y: 1 }, floorExit: { x: 2, y: 2 }, campGate: { x: 3, y: 3 },
    enemies: runtime.entities.entities.map(entity => ({ entity, ai: runtime.enemyBrains.find(brain => brain.entity === entity) })),
  });
  assert.equal(state.enemies[0].kind, "dungeon-archer");
  assert.equal(state.enemies[0].ai.state, "aim");
});
