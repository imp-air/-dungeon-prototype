// Standalone, DOM-free local game runtime.
// It owns player movement, enemy decisions, combat, projectiles, damage and loot.
// A browser client may render its state; a server host may advance the same runtime.
import { Entity, EntityManager } from "../entities.js";
import { EnemyAI } from "./enemy-ai.js?v=20261215-01";
import { RangedEnemyAI } from "./ranged-enemy-ai.js?v=20261215-01";
import { getEnemyType } from "./enemy-types.js?v=20261215-01";
import { hasLineOfSight, findGridPath, canWalkStraight } from "./pathfinding.js";
import { applyDamage } from "./damage.js";
import { isPositionBlocked } from "./collision.js";
import { moveWithCollision } from "./movement.js";
import { updateProjectiles, resolveMeleeTargets, normalizeDirection } from "./combat.js?v=20261214-01";
import { createEnemyLootDrops } from "./loot.js";
import { createRpgState, awardExperience, spendAttributePoint, getDerivedPlayerStats, validateRpgState } from "./rpg.js";
import { createShopStock } from "./shop-catalog.js";

const PLAYER_RADIUS = 0.24;
const ENEMY_DAMAGE = 9;
const PLAYER_INVULNERABILITY = 0.72;
const MELEE_COOLDOWN = 0.42;
const MELEE_WINDOW = 0.42;
const MELEE_DURATION = 0.28;
const MELEE_RANGE = 1.18;
const BOW = Object.freeze({ cooldown: 0.52, damage: 16, speed: 16.875, life: 1.1 });
const FIREBALL = Object.freeze({ cooldown: 1.1, damage: 18, speed: 5.4, life: 2.4, explosionRadius: 1.2 });
const DASH = Object.freeze({ distance: 1.75, speed: 11.5, cooldown: 1.15 });
// One-shot gameplay events (damage, windup, shoot...) stay in a short ring buffer so a
// client can render feedback without the simulation knowing anything about rendering.
const EVENT_BUFFER = 64;

export class HeadlessGameRuntime {
  constructor({
    world,
    player,
    enemies = [],
    obstacles = [],
    sceneMode = "dungeon",
    random = Math.random,
    onPlayerDeath = () => {},
    onCoin = () => {},
    onLootCollected = () => {},
    isEntityActive = () => true,
  } = {}) {
    if (!Array.isArray(world) || world.length === 0 || !Array.isArray(player)) {
      // The second check intentionally rejects accidental positional player arrays.
      if (!Array.isArray(world) || world.length === 0 || !player || typeof player !== "object") {
        throw new TypeError("Runtime requires a world grid and player entity");
      }
    }
    if (!["dungeon", "camp", "tavern"].includes(sceneMode)) throw new TypeError("Unsupported runtime scene");
    if (typeof random !== "function" || typeof onPlayerDeath !== "function" ||
        typeof onCoin !== "function" || typeof onLootCollected !== "function") {
      throw new TypeError("Runtime callbacks and random source must be functions");
    }
    this.world = world.map(row => row.slice());
    this.player = player;
    this.rpg = createRpgState(player.rpg || {});
    player.rpg = this.rpg;
    this.obstacles = obstacles.map(item => ({ ...item }));
    this.sceneMode = sceneMode;
    this.random = random;
    this.callbacks = { onPlayerDeath, onCoin, onLootCollected };
    if (typeof isEntityActive !== "function") throw new TypeError("Entity activity test must be a function");
    this.entityActivityTest = isEntityActive;
    this.entities = new EntityManager();
    for (const enemy of enemies) this.entities.add(enemy);
    this.enemyBrains = [];
    this.campMerchant = null;
    this.campGuards = [];
    this.campAlert = false;
    this.campMerchantDeparted = false;
    this.lootDrops = [];
    this.projectiles = [];
    this.explosions = [];
    this.events = [];
    this.eventSeq = 0;
    this.coins = 0;
    this.inventoryCapacity = 20;
    this.shopStock = createShopStock();
    this.input = { x: 0, y: 0, attack: null, weapon: "sword", dash: false };
    this.facing = { x: 0, y: 1 };
    this.dashDirection = { x: 0, y: 1 };
    this.dashRemaining = 0;
    this.dashCooldown = 0;
    this.playerInvulnerability = 0;
    this.attackCooldown = 0;
    this.attackWindow = 0;
    this.attackAnimation = 0;
    this.attackFacing = { x: 0, y: 1 };
    this.attackHitTargets = new Set();
    this.bowCooldown = 0;
    this.fireballCooldown = 0;
    this.deathNotified = false;

    for (const enemy of this.entities.entities) this.enemyBrains.push(this.createEnemyBrain(enemy));
  }

  ensureCampMerchant({ x = 7.5, y = 9.7 } = {}) {
    if (this.campMerchantDeparted) return null;
    let merchant = this.entities.entities.find(entity => entity.id === "camp-merchant");
    if (!merchant) {
      merchant = new Entity({ id: "camp-merchant", x, y, maxHealth: 70, radius: 0.24, faction: "neutral", kind: "camp_merchant" });
      merchant.experienceReward = 10;
      merchant.hostile = false;
      this.entities.add(merchant);
    }
    this.campMerchant = merchant;
    return merchant;
  }

  ensureCampGuards() {
    const specs = [
      { id: "camp-guard-melee", x: 6.1, y: 9.7, weapon: "sword" },
      { id: "camp-guard-archer", x: 8.9, y: 9.7, weapon: "bow" },
    ];
    for (const spec of specs) {
      let guard = this.entities.entities.find(entity => entity.id === spec.id);
      if (!guard) {
        guard = new Entity({ id: spec.id, x: spec.x, y: spec.y, maxHealth: 120, radius: 0.24, faction: "neutral", kind: "camp_guard" });
        guard.weapon = spec.weapon;
        // Level-50 veterans: all 49 earned points are allocated by combat role.
        guard.level = 50;
        guard.strength = spec.weapon === "sword" ? 20 : 10;
        guard.agility = spec.weapon === "sword" ? 29 : 39;
        guard.experienceReward = 50;
        guard.hostile = false;
        this.entities.add(guard);
      }
      if (!this.campGuards.includes(guard)) this.campGuards.push(guard);
    }
    return this.campGuards;
  }

  activateCampAlert() {
    if (this.campAlert) return false;
    this.campAlert = true;
    for (const guard of this.campGuards) {
      if (!guard?.alive) continue;
      guard.hostile = true;
      guard.faction = "enemy";
      const agilityMultiplier = 1 + guard.agility * 0.05;
      if (guard.weapon === "sword") {
        this.enemyBrains.push(this.createEnemyBrain(guard, {
          detectRange: 30,
          chaseSpeed: 1.35 * agilityMultiplier,
          attackCooldown: 1.15,
          onAttack: () => this.enemyAttack(50),
        }));
      } else {
        const brain = {
          entity: guard,
          cooldown: 0,
          update: (delta, player) => {
            if (!guard.alive || !player?.alive) return;
            brain.cooldown = Math.max(0, brain.cooldown - delta);
            const dx = player.x - guard.x, dy = player.y - guard.y, distance = Math.hypot(dx, dy) || 1;
            if (distance > 5.5) {
              this.moveEntity(guard, dx / distance, dy / distance, delta, 1.15 * agilityMultiplier);
            } else if (distance < 2.8) {
              this.moveEntity(guard, -dx / distance, -dy / distance, delta, 1.0 * agilityMultiplier);
            } else if (brain.cooldown <= 0) {
              const nx = dx / distance, ny = dy / distance;
              this.projectiles.push({ x: guard.x + nx * 0.32, y: guard.y + ny * 0.32,
                vx: nx * 10, vy: ny * 10, damage: 50, life: 1.4, faction: "enemy" });
              brain.cooldown = 1.35;
            }
          },
        };
        this.enemyBrains.push(brain);
      }
    }
    if (this.campMerchant?.alive) this.campMerchant.fleeing = true;
    return true;
  }

  updateCampMerchant(delta) {
    const merchant = this.campMerchant;
    if (!merchant?.alive || !merchant.fleeing) return;
    const targetX = 9.5, targetY = this.world.length - 1.35;
    const dx = targetX - merchant.x, dy = targetY - merchant.y;
    const obstacles = this.obstacles.filter(item =>
      Math.hypot((item.x ?? 0) - 7.5, (item.y ?? 0) - 9.7) > 0.01
    );
    const distance = Math.hypot(dx, dy) || 1;
    const next = moveWithCollision(merchant, dx / distance * 2.8 * delta, dy / distance * 2.8 * delta,
      (x, y, radius) => isPositionBlocked(this.world, x, y, radius, obstacles), 0.075);
    merchant.x = next.x; merchant.y = next.y;
    if (merchant.y >= targetY - 0.08 && Math.abs(merchant.x - targetX) < 0.25) {
      this.entities.entities = this.entities.entities.filter(entity => entity !== merchant);
      this.enemyBrains = this.enemyBrains.filter(brain => brain.entity !== merchant);
      merchant.alive = false;
      this.campMerchant = null;
      this.campMerchantDeparted = true;
    }
  }

  setEntityActivityTest(test) {
    if (typeof test !== "function") throw new TypeError("Entity activity test must be a function");
    this.entityActivityTest = test;
  }

  setScene({ world, obstacles = [], sceneMode = this.sceneMode } = {}) {
    if (!Array.isArray(world) || world.length === 0 || !["dungeon", "camp", "tavern"].includes(sceneMode)) {
      throw new TypeError("Runtime scene requires a world grid and supported scene mode");
    }
    const sceneChanged = sceneMode !== this.sceneMode;
    this.world = world.map(row => row.slice());
    this.obstacles = obstacles.map(item => ({ ...item }));
    this.sceneMode = sceneMode;
    if (sceneChanged) {
      // Camp guards abandon combat immediately when the player leaves the camp.
      if (sceneMode !== "camp") {
        // Camp NPCs belong only to the camp scene. Removing their AI alone
        // leaves visible, untargetable guard sprites in the next location.
        for (const guard of this.campGuards) {
          if (guard?.alive) { guard.hostile = false; guard.faction = "neutral"; }
        }
        this.entities.entities = this.entities.entities.filter(entity =>
          entity.kind !== "camp_guard" && entity.kind !== "camp_merchant"
        );
        this.enemyBrains = this.enemyBrains.filter(brain =>
          brain.entity.kind !== "camp_guard" && brain.entity.kind !== "camp_merchant"
        );
        this.campAlert = false;
        this.campGuards = [];
        this.campMerchant = null;
        this.campMerchantDeparted = false;
      }
      // Projectiles and buffered attacks belong to the scene they were created in.
      this.projectiles = [];
      this.explosions = [];
      this.input.attack = null;
      this.attackWindow = 0;
      this.attackAnimation = 0;
      this.attackHitTargets.clear();
      this.dashRemaining = 0;
    }
  }

  setWorld({ world, enemies = [], obstacles = [], sceneMode = "dungeon", lootDrops = [], coins = 0 } = {}) {
    this.setScene({ world, obstacles, sceneMode });
    if (!Array.isArray(enemies) || !Array.isArray(lootDrops) || !Number.isFinite(coins) || coins < 0) {
      throw new TypeError("Runtime world requires valid enemy, loot and coin collections");
    }
    // Copy first: browser adapters may pass the same backing array owned by this manager.
    const nextEnemies = [...enemies];
    this.entities.clear();
    this.campMerchant = null;
    this.campGuards = [];
    this.campAlert = false;
    this.campMerchantDeparted = false;
    for (const enemy of nextEnemies) this.entities.add(enemy);
    this.enemyBrains = this.entities.entities.map(enemy => this.createEnemyBrain(enemy));
    this.lootDrops = lootDrops.map(drop => ({ ...drop }));
    this.setGoldAmount(coins);
    this.projectiles = [];
    this.explosions = [];
    this.events = [];
    this.attackHitTargets.clear();
    this.attackCooldown = 0;
    this.attackWindow = 0;
    this.attackAnimation = 0;
    this.bowCooldown = 0;
    this.fireballCooldown = 0;
    this.playerInvulnerability = 0;
    this.dashRemaining = 0;
    this.dashCooldown = 0;
    this.dashDirection = { x: 0, y: 1 };
    this.deathNotified = false;
    this.input = { x: 0, y: 0, attack: null, weapon: "sword", dash: false };
  }

  setInput({ x = this.input.x, y = this.input.y, attack = null, weapon = this.input.weapon, dash = false } = {}) {
    if (![x, y].every(Number.isFinite)) throw new TypeError("Movement input must be finite");
    if (!["sword", "bow", "fireball"].includes(weapon)) throw new TypeError("Unsupported weapon");
    if (typeof dash !== "boolean") throw new TypeError("Dash input must be boolean");
    if (attack !== null && (!Number.isFinite(attack.x) || !Number.isFinite(attack.y))) {
      throw new TypeError("Attack direction must contain finite coordinates");
    }
    this.input = { x, y, attack: attack ? normalizeDirection(attack) : null, weapon, dash };
  }

  isBlocked(x, y, radius) {
    return isPositionBlocked(this.world, x, y, radius, this.obstacles, this.sceneMode === "dungeon");
  }

  moveEntity(entity, dx, dy, delta, speed) {
    const isActorBlocked = (x, y, radius) => {
      if (this.isBlocked(x, y, radius)) return true;
      if (entity.faction !== "enemy") return false;
      for (const other of this.entities.entities) {
        if (other === entity || !other.alive || other.faction !== "enemy") continue;
        const minimum = radius + (other.radius || 0.28);
        const nextDistance = Math.hypot(x - other.x, y - other.y);
        if (nextDistance >= minimum) continue;
        const currentDistance = Math.hypot(entity.x - other.x, entity.y - other.y);
        // Existing overlaps are allowed to resolve, but never get deeper.
        if (currentDistance >= minimum || nextDistance <= currentDistance + 1e-6) return true;
      }
      return false;
    };
    const next = moveWithCollision(entity, dx * speed * delta, dy * speed * delta,
      isActorBlocked, 0.05);
    entity.x = next.x;
    entity.y = next.y;
    return next;
  }

  pushEvent(event) {
    this.eventSeq++;
    this.events.push({ seq: this.eventSeq, ...event });
    if (this.events.length > EVENT_BUFFER) this.events.splice(0, this.events.length - EVENT_BUFFER);
  }

  // Events newer than `seq`, as detached copies. Clients remember the last seq they saw.
  getEventsSince(seq = 0) {
    return this.events.filter(event => event.seq > seq).map(event => ({ ...event }));
  }

  directionToPlayer(actor) {
    return normalizeDirection({ x: this.player.x - actor.x, y: this.player.y - actor.y });
  }

  createEnemyBrain(entity, options = {}) {
    const common = {
      patrolPoints: entity.patrolPoints || [],
      move: (actor, dx, dy, delta, speed) => this.moveEntity(actor, dx, dy, delta, speed),
      canSee: (actor, target) => hasLineOfSight(this.world, actor, target, {
        obstacles: this.obstacles, radius: 0.05,
      }),
      canReach: (actor, target) => canWalkStraight(this.world, actor, target, {
        obstacles: this.obstacles, radius: actor.radius || 0.28,
        stopShort: (actor.radius || 0.28) + (target.radius || 0),
      }),
      findPath: (actor, target) => findGridPath(this.world, actor, target, {
        obstacles: this.obstacles, radius: actor.radius || 0.28,
      }),
    };
    const type = getEnemyType(entity.kind);
    if (!type) {
      return new EnemyAI(entity, { ...common, onAttack: () => this.enemyAttack(), ...options });
    }
    const eventBase = actor => ({ id: actor.id, kind: actor.kind, x: actor.x, y: actor.y });
    if (type.behavior === "ranged") {
      return new RangedEnemyAI(entity, {
        ...common, ...type.ai,
        onWindup: actor => {
          const dir = this.directionToPlayer(actor);
          this.pushEvent({
            type: "windup", ...eventBase(actor), duration: type.ai.shotWindup, ranged: true,
            dx: dir.x, dy: dir.y,
          });
        },
        onShoot: (actor, _target, dir) => {
          this.projectiles.push({
            type: "enemy_bolt", faction: "enemy", ownerId: actor.id,
            x: actor.x + dir.x * 0.32, y: actor.y + dir.y * 0.32,
            vx: dir.x * type.ai.projectileSpeed, vy: dir.y * type.ai.projectileSpeed,
            damage: type.damage, life: type.ai.projectileLife,
          });
          this.pushEvent({ type: "shoot", ...eventBase(actor), dx: dir.x, dy: dir.y });
        },
        ...options,
      });
    }
    return new EnemyAI(entity, {
      ...common, ...type.ai,
      onWindup: actor => {
        const dir = this.directionToPlayer(actor);
        this.pushEvent({
          type: "windup", ...eventBase(actor), duration: type.ai.attackWindup, ranged: false,
          dx: dir.x, dy: dir.y,
        });
      },
      onAttack: actor => {
        const dir = this.directionToPlayer(actor);
        this.pushEvent({ type: "attack", ...eventBase(actor), dx: dir.x, dy: dir.y });
        this.enemyAttack(type.damage, "melee", actor);
      },
      onMiss: actor => {
        const dir = this.directionToPlayer(actor);
        this.pushEvent({ type: "attack", ...eventBase(actor), dx: dir.x, dy: dir.y, missed: true });
      },
      ...options,
    });
  }

  startDash() {
    if (!this.player.alive || this.sceneMode === "tavern" ||
        this.dashCooldown > 0 || this.dashRemaining > 0) return false;
    const movementLength = Math.hypot(this.input.x, this.input.y);
    const direction = movementLength > 0.08
      ? { x: this.input.x / movementLength, y: this.input.y / movementLength }
      : this.facing;
    this.dashDirection = normalizeDirection(direction);
    this.dashRemaining = DASH.distance;
    this.dashCooldown = DASH.cooldown;
    return true;
  }

  movePlayer(delta) {
    if (!this.player.alive) return;
    const { x, y } = this.input;
    if (this.input.attack === null && Math.hypot(x, y) > 0.08) {
      this.facing = normalizeDirection({ x, y });
    }
    if (this.dashRemaining > 0) {
      const distance = Math.min(this.dashRemaining, DASH.speed * delta);
      const beforeX = this.player.x, beforeY = this.player.y;
      this.moveEntity(this.player, this.dashDirection.x, this.dashDirection.y,
        distance / DASH.speed, DASH.speed);
      const moved = Math.hypot(this.player.x - beforeX, this.player.y - beforeY);
      this.dashRemaining = Math.max(0, this.dashRemaining - distance);
      // Sliding along a wall is still movement: end early only when fully blocked.
      if (moved < 1e-4) this.dashRemaining = 0;
      return;
    }
    this.moveEntity(this.player, x, y, delta, getDerivedPlayerStats(this.rpg).moveSpeed);
  }

  enemyAttack(amount = ENEMY_DAMAGE, source = "enemy", attacker = null) {
    if (this.playerInvulnerability <= 0 && this.player.alive) {
      const result = applyDamage(this.player, amount);
      this.playerInvulnerability = PLAYER_INVULNERABILITY;
      this.pushDamageEvent(this.player, result, source, "player", attacker?.id ?? null);
    }
  }

  pushDamageEvent(target, result, source, kind = target.kind, attackerId = null) {
    if (!(result.applied > 0)) return;
    this.pushEvent({
      type: "damage", targetId: target.id ?? kind, targetKind: kind, faction: target.faction,
      x: target.x, y: target.y, amount: result.applied, killed: result.killed, source, attackerId,
    });
  }

  // A hit briefly staggers light enemies and cancels a swing/shot that has not landed.
  // Tanks have stagger 0 ("super armour"), so a wound never interrupts their attack.
  staggerEnemy(enemy) {
    const duration = getEnemyType(enemy.kind)?.stagger ?? 0;
    if (!(duration > 0) || !enemy.alive) return;
    enemy.stagger = Math.max(enemy.stagger || 0, duration);
    this.enemyBrains.find(brain => brain.entity === enemy)?.interrupt?.();
  }

  damageEnemy(enemy, amount, source = "melee") {
    if (this.sceneMode === "camp" && (enemy?.kind === "camp_merchant" || enemy?.kind === "camp_guard")) {
      this.activateCampAlert();
    }
    const result = applyDamage(enemy, amount, {
      onDeath: killed => {
        // Camp merchants are NPCs, not dungeon enemies: they must not use the
        // standard enemy loot table or leave drops behind during scene changes.
        if (killed.kind !== "camp_merchant") {
          this.lootDrops.push(...createEnemyLootDrops(killed, this.random));
        }
        awardExperience(this.rpg, Number.isInteger(killed.experienceReward) && killed.experienceReward > 0 ? killed.experienceReward : 25);
      },
    });
    this.pushDamageEvent(enemy, result, source);
    if (!result.killed) this.staggerEnemy(enemy);
    return result;
  }

  startAttack(direction) {
    if (!this.player.alive || this.sceneMode === "tavern") return;
    if (this.input.weapon === "fireball") {
      if (this.fireballCooldown > 0) return;
      this.fireballCooldown = FIREBALL.cooldown;
      this.attackFacing = normalizeDirection(direction || this.facing);
      this.projectiles.push({
        type: "fireball",
        faction: "player",
        x: this.player.x + this.attackFacing.x * 0.34,
        y: this.player.y + this.attackFacing.y * 0.34,
        vx: this.attackFacing.x * FIREBALL.speed,
        vy: this.attackFacing.y * FIREBALL.speed,
        damage: FIREBALL.damage,
        explosionRadius: FIREBALL.explosionRadius,
        life: FIREBALL.life,
      });
      return;
    }
    if (this.input.weapon === "bow") {
      if (this.bowCooldown > 0) return;
      this.bowCooldown = BOW.cooldown;
      const aim = direction || this.facing;
      this.attackFacing = normalizeDirection(aim);
      this.projectiles.push({
        x: this.player.x + this.attackFacing.x * 0.34,
        y: this.player.y + this.attackFacing.y * 0.34,
        vx: this.attackFacing.x * BOW.speed,
        vy: this.attackFacing.y * BOW.speed,
        damage: BOW.damage,
        life: BOW.life,
      });
      return;
    }
    if (this.attackCooldown > 0) return;
    this.attackFacing = normalizeDirection(direction || this.facing);
    this.attackCooldown = MELEE_COOLDOWN;
    this.attackWindow = MELEE_WINDOW;
    this.attackAnimation = MELEE_DURATION;
    this.attackHitTargets.clear();
  }

  updateMelee() {
    if (this.attackWindow <= 0 || !this.player.alive) return;
    resolveMeleeTargets({
      origin: this.player,
      direction: this.attackFacing,
      targets: this.sceneMode === "camp"
        ? this.entities.entities.filter(enemy => enemy.kind === "camp_merchant" || enemy.kind === "camp_guard")
        : this.entities.entities.filter(enemy => enemy.kind !== "camp_merchant" && enemy.kind !== "camp_guard"),
      range: MELEE_RANGE,
      damage: getDerivedPlayerStats(this.rpg).meleeDamage,
      hitTargets: this.attackHitTargets,
      onHit: (enemy, amount) => this.damageEnemy(enemy, amount),
      onKnockback: (enemy, dx, dy, push) => this.moveEntity(enemy, dx, dy, 1,
          push * (1 - (getEnemyType(enemy.kind)?.knockbackResist ?? 0))),
      removeDeadTargets: () => this.entities.removeDead(),
    });
  }

  updateLoot() {
    // Healing remains an immediate world pickup. Currency and materials require
    // an explicit interaction and therefore remain on the dungeon floor.
    const remaining = [];
    for (const drop of this.lootDrops) {
      if (drop.type === "heart" && Math.hypot(this.player.x - drop.x, this.player.y - drop.y) < 0.48) {
        this.player.heal(9);
        this.callbacks.onLootCollected(drop);
      } else {
        remaining.push(drop);
      }
    }
    this.lootDrops = remaining;
  }

  getNearbyLoot(radius = 0.72) {
    let nearest = null;
    let nearestDistance = radius;
    for (const drop of this.lootDrops) {
      if (!["coin", "gold_bag", "monster_essence"].includes(drop.type)) continue;
      const distance = Math.hypot(this.player.x - drop.x, this.player.y - drop.y);
      if (distance < nearestDistance) { nearest = drop; nearestDistance = distance; }
    }
    return nearest ? { ...nearest, distance: nearestDistance } : null;
  }

  addInventoryItem(itemId) {
    const stack = this.rpg.inventory.find(item => item.id === itemId && item.id !== "gold_bag");
    if (stack) { stack.quantity++; return true; }
    if (this.rpg.inventory.length >= this.inventoryCapacity) return false;
    this.rpg.inventory.push({ id: itemId, quantity: 1 });
    return true;
  }

  canStoreGold(amount) {
    const partialCapacity = this.rpg.inventory.filter(item => item.id === "gold_bag").reduce((sum, bag) => sum + Math.max(0, 100 - bag.amount), 0);
    const freeSlots = Math.max(0, this.inventoryCapacity - this.rpg.inventory.length);
    return partialCapacity + freeSlots * 100 >= amount;
  }

  addGold(amount = 1) {
    if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError("Gold amount must be a non-negative safe integer");
    if (amount === 0) return 0;
    let remaining = amount;
    for (const bag of this.rpg.inventory.filter(item => item.id === "gold_bag" && item.amount < 100)) {
      const moved = Math.min(100 - bag.amount, remaining);
      bag.amount += moved; remaining -= moved;
      if (!remaining) break;
    }
    while (remaining > 0 && this.rpg.inventory.length < this.inventoryCapacity) {
      const moved = Math.min(100, remaining);
      this.rpg.inventory.push({ id: "gold_bag", quantity: 1, amount: moved });
      remaining -= moved;
    }
    const stored = amount - remaining;
    this.coins = this.rpg.inventory.filter(item => item.id === "gold_bag").reduce((sum, bag) => sum + bag.amount, 0);
    return stored;
  }

  setGoldAmount(amount) {
    if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError("Gold amount must be a non-negative safe integer");
    this.rpg.inventory = this.rpg.inventory.filter(item => item.id !== "gold_bag");
    this.coins = 0;
    this.addGold(amount);
    return this.coins;
  }

  interactLoot() {
    const drop = this.getNearbyLoot();
    if (!drop) return { collected: false, reason: "none" };
    let collected = false;
    if (drop.type === "coin" || drop.type === "gold_bag") {
      const value = drop.type === "gold_bag" ? (drop.amount || 100) : (drop.amount || 1);
      if (!this.canStoreGold(value)) return { collected: false, reason: "inventory_full", drop };
      collected = this.addGold(value) === value;
    } else if (drop.type === "monster_essence") {
      collected = this.addInventoryItem(drop.itemId || "monster_essence");
    }
    if (!collected) return { collected: false, reason: "inventory_full", drop };
    const index = this.lootDrops.findIndex(candidate => candidate.x === drop.x && candidate.y === drop.y && candidate.type === drop.type);
    if (index >= 0) this.lootDrops.splice(index, 1);
    this.callbacks.onLootCollected(drop);
    this.callbacks.onCoin(drop, this.coins);
    return { collected: true, drop, coins: this.coins };
  }

  removeInventoryItem(index, quantity = 1) {
    if (!Number.isInteger(index) || index < 0 || index >= this.rpg.inventory.length ||
        !Number.isInteger(quantity) || quantity < 1) return false;
    const item = this.rpg.inventory[index];
    if (item.id === "gold_bag" || quantity > item.quantity) return false;
    if (quantity === item.quantity) this.rpg.inventory.splice(index, 1);
    else item.quantity -= quantity;
    return true;
  }

  spendGold(amount) {
    if (!Number.isSafeInteger(amount) || amount < 0 || amount > this.coins) return false;
    let remaining = amount;
    for (let i = this.rpg.inventory.length - 1; i >= 0 && remaining > 0; i--) {
      const bag = this.rpg.inventory[i];
      if (bag.id !== "gold_bag") continue;
      const spent = Math.min(bag.amount, remaining);
      bag.amount -= spent;
      remaining -= spent;
      if (bag.amount === 0) this.rpg.inventory.splice(i, 1);
    }
    this.coins = this.rpg.inventory.filter(item => item.id === "gold_bag").reduce((sum, bag) => sum + bag.amount, 0);
    return remaining === 0;
  }

  buyShopItem(itemId, quantity = 1) {
    if (!Number.isInteger(quantity) || quantity < 1) return { ok: false, reason: "quantity" };
    const stock = this.shopStock.find(item => item.id === itemId);
    if (!stock || stock.stock < quantity) return { ok: false, reason: "stock" };
    const existing = this.rpg.inventory.find(item => item.id === itemId && item.id !== "gold_bag");
    if (!existing && this.rpg.inventory.length >= this.inventoryCapacity) return { ok: false, reason: "inventory_full" };
    const total = stock.buyPrice * quantity;
    if (!Number.isSafeInteger(total) || this.coins < total) return { ok: false, reason: "not_enough_gold" };
    if (!this.spendGold(total)) return { ok: false, reason: "not_enough_gold" };
    if (existing) existing.quantity += quantity;
    else this.rpg.inventory.push({ id: itemId, quantity });
    stock.stock -= quantity;
    return { ok: true, item: { ...stock }, quantity, total, coins: this.coins };
  }

  sellInventoryItem(index, quantity = 1) {
    if (!Number.isInteger(index) || index < 0 || index >= this.rpg.inventory.length ||
        !Number.isInteger(quantity) || quantity < 1) return { ok: false, reason: "item" };
    const item = this.rpg.inventory[index];
    if (item.id === "gold_bag" || quantity > item.quantity) return { ok: false, reason: "quantity" };
    const catalogue = this.shopStock.find(entry => entry.id === item.id);
    const unitPrice = catalogue?.sellPrice ?? 2;
    const total = unitPrice * quantity;
    if (!Number.isSafeInteger(total) || !this.canStoreGold(total)) return { ok: false, reason: "inventory_full" };
    this.removeInventoryItem(index, quantity);
    this.addGold(total);
    return { ok: true, itemId: item.id, quantity, total, coins: this.coins };
  }

  dropInventoryItem(index, quantity = 1) {
    if (!Number.isInteger(index) || index < 0 || index >= this.rpg.inventory.length ||
        !Number.isInteger(quantity) || quantity < 1) return false;
    const item = this.rpg.inventory[index];
    let dropped;
    if (item.id === "gold_bag") {
      if (quantity > item.amount) return false;
      dropped = { x: this.player.x, y: this.player.y, type: "gold_bag", amount: quantity };
      item.amount -= quantity;
      if (item.amount === 0) this.rpg.inventory.splice(index, 1);
    } else {
      if (quantity > item.quantity) return false;
      dropped = { x: this.player.x, y: this.player.y, type: item.id, itemId: item.id, quantity };
      if (item.quantity === quantity) this.rpg.inventory.splice(index, 1);
      else item.quantity -= quantity;
    }
    this.lootDrops.push(dropped);
    this.coins = this.rpg.inventory.filter(entry => entry.id === "gold_bag").reduce((sum, bag) => sum + bag.amount, 0);
    return true;
  }
  applyDebugOverrides({ coins, strength, agility } = {}) {
    if (coins !== undefined) {
      if (!Number.isSafeInteger(coins) || coins < 0) throw new RangeError("Debug coins must be a non-negative safe integer");
      this.setGoldAmount(coins);
    }
    for (const [attribute, value] of [["strength", strength], ["agility", agility]]) {
      if (value === undefined) continue;
      if (!Number.isSafeInteger(value) || value < 0) {
        throw new RangeError("Debug " + attribute + " must be a non-negative safe integer");
      }
      this.rpg[attribute] = value;
    }
    validateRpgState(this.rpg);
    return this.getSnapshot();
  }

  spendAttributePoint(attribute) { return spendAttributePoint(this.rpg,attribute); }

  step(delta) {
    if (!Number.isFinite(delta) || delta < 0) throw new RangeError("Step delta must be non-negative and finite");
    if (!this.player.alive) {
      if (!this.deathNotified) {
        this.deathNotified = true;
        this.callbacks.onPlayerDeath(this.player);
      }
      return this.getSnapshot();
    }

    if (this.input.dash) this.startDash();
    this.movePlayer(delta);
    if (this.input.attack) this.startAttack(this.input.attack);
    // A dead camp merchant must be removed even though no hostile AI remains to tick.
    if (this.sceneMode === "camp" && this.campMerchant && !this.campMerchant.alive) {
      this.entities.removeDead();
      this.campMerchant = null;
      this.enemyBrains = this.enemyBrains.filter(brain => brain.entity.alive);
    }
    const campActorsPresent = this.sceneMode === "camp" &&
      this.entities.entities.some(enemy => (enemy.kind === "camp_merchant" || enemy.kind === "camp_guard") && enemy.alive);
    if (this.sceneMode === "camp") this.updateCampMerchant(delta);
    if (this.sceneMode === "dungeon" || campActorsPresent) {
      if (this.sceneMode === "dungeon") this.updateLoot();
      this.updateMelee();
      const enemyShots = this.projectiles.filter(projectile => projectile.faction === "enemy");
      const playerShots = this.projectiles.filter(projectile => projectile.faction !== "enemy");
      const updatedPlayerShots = updateProjectiles({
        projectiles: playerShots,
        delta,
        isBlocked: (x, y, radius) => this.isBlocked(x, y, radius),
        targets: this.sceneMode === "camp"
          ? this.entities.entities.filter(enemy => enemy.kind === "camp_merchant" || enemy.kind === "camp_guard")
          : this.entities.entities.filter(enemy => enemy.kind !== "camp_merchant" && enemy.kind !== "camp_guard"),
        onHit: (enemy, amount) => this.damageEnemy(enemy, amount, "arrow"),
        onExplode: (projectile) => {
          this.explosions.push({ x: projectile.x, y: projectile.y, radius: projectile.explosionRadius, life: 0.28, maxLife: 0.28 });
          const blastTargets = [...this.entities.entities, this.player];
          for (const target of blastTargets) {
            if (!target.alive) continue;
            const distance = Math.hypot(target.x - projectile.x, target.y - projectile.y);
            if (distance > projectile.explosionRadius + (target.radius || 0)) continue;
            if (target === this.player) {
              const result = applyDamage(this.player, projectile.damage);
              this.playerInvulnerability = PLAYER_INVULNERABILITY;
              this.pushDamageEvent(this.player, result, "fireball", "player");
            } else {
              this.damageEnemy(target, projectile.damage, "fireball");
            }
          }
        },
        removeDeadTargets: () => this.entities.removeDead(),
      });
      const updatedEnemyShots = updateProjectiles({
        projectiles: enemyShots,
        delta,
        isBlocked: (x, y, radius) => this.isBlocked(x, y, radius),
        targets: [this.player],
        onHit: (_player, amount, projectile) => this.enemyAttack(amount, "projectile", { id: projectile?.ownerId ?? null }),
        removeDeadTargets: () => {},
      });
      this.projectiles = [...updatedPlayerShots, ...updatedEnemyShots];
      this.enemyBrains.forEach(brain => {
        if (!this.entityActivityTest(brain.entity)) return;
        if (brain.entity.stagger > 0) return;
        if (this.sceneMode === "dungeon"
          ? brain.entity.kind !== "camp_merchant" && brain.entity.kind !== "camp_guard"
          : brain.entity.kind === "camp_guard" && brain.entity.hostile) {
          brain.update(delta, this.player);
        }
      });
      this.entities.removeDead();
      if (this.campMerchant && !this.campMerchant.alive) this.campMerchant = null;
    }

    this.explosions = this.explosions
      .map(explosion => ({ ...explosion, life: explosion.life - delta }))
      .filter(explosion => explosion.life > 0);
    this.playerInvulnerability = Math.max(0, this.playerInvulnerability - delta);
    this.attackCooldown = Math.max(0, this.attackCooldown - delta);
    this.bowCooldown = Math.max(0, this.bowCooldown - delta);
    this.fireballCooldown = Math.max(0, this.fireballCooldown - delta);
    this.dashCooldown = Math.max(0, this.dashCooldown - delta);
    this.attackWindow = Math.max(0, this.attackWindow - delta);
    this.attackAnimation = Math.max(0, this.attackAnimation - delta);
    this.player.updateTimers?.(delta);
    for (const entity of this.entities.entities) {
      if (this.entityActivityTest(entity)) entity.updateTimers(delta);
    }

    this.input.attack = null;
    this.input.dash = false;
    return this.getSnapshot();
  }

  getSnapshot() {
    return {
      sceneMode: this.sceneMode,
      coins: this.coins,
      rpg: { ...this.rpg, inventory: this.rpg.inventory.map(item => ({ ...item })) },
      player: {
        id: this.player.id,
        x: this.player.x, y: this.player.y,
        health: this.player.health, maxHealth: this.player.maxHealth,
        radius: this.player.radius, alive: this.player.alive,
      },
      enemies: this.entities.entities.map(enemy => {
        const brain = this.enemyBrains.find(candidate => candidate.entity === enemy);
        return {
          id: enemy.id, x: enemy.x, y: enemy.y, kind: enemy.kind,
          health: enemy.health, maxHealth: enemy.maxHealth, alive: enemy.alive,
          state: brain?.state ?? null, windup: brain?.windup ?? 0, stagger: enemy.stagger || 0,
        };
      }),
      loot: this.lootDrops.map(drop => ({ ...drop })),
      nearbyLoot: this.getNearbyLoot(),
      projectiles: this.projectiles.map(projectile => ({ ...projectile })),
      explosions: this.explosions.map(explosion => ({ ...explosion })),
      eventSeq: this.eventSeq,
      events: this.events.map(event => ({ ...event })),
      combat: {
        attackCooldown: this.attackCooldown,
        attackWindow: this.attackWindow,
        attackAnimation: this.attackAnimation,
        playerInvulnerability: this.playerInvulnerability,
        bowCooldown: this.bowCooldown,
        fireballCooldown: this.fireballCooldown,
        dashCooldown: this.dashCooldown,
        dashRemaining: this.dashRemaining,
        dashDirection: { ...this.dashDirection },
      },
    };
  }
}
