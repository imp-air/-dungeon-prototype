// Standalone, DOM-free local game runtime.
// It owns player movement, enemy decisions, combat, projectiles, damage and loot.
// A browser client may render its state; a server host may advance the same runtime.
import { EntityManager } from "../entities.js";
import { EnemyAI } from "./enemy-ai.js";
import { applyDamage } from "./damage.js";
import { isPositionBlocked } from "./collision.js";
import { moveWithCollision } from "./movement.js";
import { updateProjectiles, resolveMeleeTargets, normalizeDirection } from "./combat.js";
import { collectNearbyLoot, createEnemyLootDrops } from "./loot.js";
import { createRpgState, awardExperience, spendAttributePoint, getDerivedPlayerStats, validateRpgState } from "./rpg.js";

const PLAYER_RADIUS = 0.24;
const ENEMY_DAMAGE = 9;
const PLAYER_INVULNERABILITY = 0.72;
const MELEE_COOLDOWN = 0.42;
const MELEE_WINDOW = 0.42;
const MELEE_DURATION = 0.28;
const MELEE_RANGE = 1.18;
const BOW = Object.freeze({ cooldown: 0.52, damage: 16, speed: 16.875, life: 1.1 });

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
  } = {}) {
    if (!Array.isArray(world) || world.length === 0 || !Array.isArray(player)) {
      // The second check intentionally rejects accidental positional player arrays.
      if (!Array.isArray(world) || world.length === 0 || !player || typeof player !== "object") {
        throw new TypeError("Runtime requires a world grid and player entity");
      }
    }
    if (!["dungeon", "camp"].includes(sceneMode)) throw new TypeError("Unsupported runtime scene");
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
    this.entities = new EntityManager();
    for (const enemy of enemies) this.entities.add(enemy);
    this.enemyBrains = [];
    this.lootDrops = [];
    this.projectiles = [];
    this.coins = 0;
    this.input = { x: 0, y: 0, attack: null, weapon: "sword" };
    this.facing = { x: 0, y: 1 };
    this.playerInvulnerability = 0;
    this.attackCooldown = 0;
    this.attackWindow = 0;
    this.attackAnimation = 0;
    this.attackFacing = { x: 0, y: 1 };
    this.attackHitTargets = new Set();
    this.bowCooldown = 0;
    this.deathNotified = false;

    for (const enemy of this.entities.entities) {
      this.enemyBrains.push(new EnemyAI(enemy, {
        patrolPoints: enemy.patrolPoints || [],
        move: (entity, dx, dy, delta, speed) => this.moveEntity(entity, dx, dy, delta, speed),
        onAttack: () => this.enemyAttack(),
      }));
    }
  }

  setScene({ world, obstacles = [], sceneMode = this.sceneMode } = {}) {
    if (!Array.isArray(world) || world.length === 0 || !["dungeon", "camp"].includes(sceneMode)) {
      throw new TypeError("Runtime scene requires a world grid and supported scene mode");
    }
    const sceneChanged = sceneMode !== this.sceneMode;
    this.world = world.map(row => row.slice());
    this.obstacles = obstacles.map(item => ({ ...item }));
    this.sceneMode = sceneMode;
    if (sceneChanged) {
      // Projectiles and buffered attacks belong to the scene they were created in.
      this.projectiles = [];
      this.input.attack = null;
      this.attackWindow = 0;
      this.attackAnimation = 0;
      this.attackHitTargets.clear();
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
    for (const enemy of nextEnemies) this.entities.add(enemy);
    this.enemyBrains = this.entities.entities.map(enemy => new EnemyAI(enemy, {
      patrolPoints: enemy.patrolPoints || [],
      move: (entity, dx, dy, delta, speed) => this.moveEntity(entity, dx, dy, delta, speed),
      onAttack: () => this.enemyAttack(),
    }));
    this.lootDrops = lootDrops.map(drop => ({ ...drop }));
    this.coins = coins;
    this.projectiles = [];
    this.attackHitTargets.clear();
    this.attackCooldown = 0;
    this.attackWindow = 0;
    this.attackAnimation = 0;
    this.bowCooldown = 0;
    this.playerInvulnerability = 0;
    this.deathNotified = false;
    this.input = { x: 0, y: 0, attack: null, weapon: "sword" };
  }

  setInput({ x = this.input.x, y = this.input.y, attack = null, weapon = this.input.weapon } = {}) {
    if (![x, y].every(Number.isFinite)) throw new TypeError("Movement input must be finite");
    if (!["sword", "bow"].includes(weapon)) throw new TypeError("Unsupported weapon");
    if (attack !== null && (!Number.isFinite(attack.x) || !Number.isFinite(attack.y))) {
      throw new TypeError("Attack direction must contain finite coordinates");
    }
    this.input = { x, y, attack: attack ? normalizeDirection(attack) : null, weapon };
  }

  isBlocked(x, y, radius) {
    return isPositionBlocked(this.world, x, y, radius, this.obstacles);
  }

  moveEntity(entity, dx, dy, delta, speed) {
    const next = moveWithCollision(entity, dx * speed * delta, dy * speed * delta,
      (x, y, radius) => this.isBlocked(x, y, radius), 0.075);
    entity.x = next.x;
    entity.y = next.y;
  }

  movePlayer(delta) {
    if (!this.player.alive) return;
    const { x, y } = this.input;
    if (this.input.attack === null && Math.hypot(x, y) > 0.08) {
      this.facing = normalizeDirection({ x, y });
    }
    this.moveEntity(this.player, x, y, delta, getDerivedPlayerStats(this.rpg).moveSpeed);
  }

  enemyAttack() {
    if (this.playerInvulnerability <= 0 && this.player.alive) {
      applyDamage(this.player, ENEMY_DAMAGE);
      this.playerInvulnerability = PLAYER_INVULNERABILITY;
    }
  }

  damageEnemy(enemy, amount) {
    applyDamage(enemy, amount, {
      onDeath: killed => {
        this.lootDrops.push(...createEnemyLootDrops(killed, this.random));
        awardExperience(this.rpg, Number.isInteger(killed.experienceReward) && killed.experienceReward > 0 ? killed.experienceReward : 25);
      },
    });
  }

  startAttack(direction) {
    if (!this.player.alive) return;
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
      targets: this.entities.entities,
      range: MELEE_RANGE,
      damage: getDerivedPlayerStats(this.rpg).meleeDamage,
      hitTargets: this.attackHitTargets,
      onHit: (enemy, amount) => this.damageEnemy(enemy, amount),
      onKnockback: (enemy, dx, dy, push) => this.moveEntity(enemy, dx, dy, 1, push),
      removeDeadTargets: () => this.entities.removeDead(),
    });
  }

  updateLoot() {
    this.lootDrops = collectNearbyLoot({
      player: this.player,
      lootDrops: this.lootDrops,
      onCoin: drop => { this.coins += 1; this.callbacks.onCoin(drop, this.coins); },
      onHeal: amount => this.player.heal(amount),
      onItem: drop => this.addInventoryItem(drop.itemId || drop.type),
      onChange: drop => this.callbacks.onLootCollected(drop),
    });
  }

  addInventoryItem(itemId) { const stack=this.rpg.inventory.find(item=>item.id===itemId); if(stack)stack.quantity++; else this.rpg.inventory.push({id:itemId,quantity:1}); }
  applyDebugOverrides({ coins, strength, agility } = {}) {
    if (coins !== undefined) {
      if (!Number.isSafeInteger(coins) || coins < 0) throw new RangeError("Debug coins must be a non-negative safe integer");
      this.coins = coins;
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

    this.movePlayer(delta);
    if (this.input.attack) this.startAttack(this.input.attack);
    if (this.sceneMode === "dungeon") {
      this.updateLoot();
      this.updateMelee();
      this.projectiles = updateProjectiles({
        projectiles: this.projectiles,
        delta,
        isBlocked: (x, y, radius) => this.isBlocked(x, y, radius),
        targets: this.entities.entities,
        onHit: (enemy, amount) => this.damageEnemy(enemy, amount),
        removeDeadTargets: () => this.entities.removeDead(),
      });
      this.enemyBrains.forEach(brain => brain.update(delta, this.player));
      this.entities.removeDead();
    }

    this.playerInvulnerability = Math.max(0, this.playerInvulnerability - delta);
    this.attackCooldown = Math.max(0, this.attackCooldown - delta);
    this.bowCooldown = Math.max(0, this.bowCooldown - delta);
    this.attackWindow = Math.max(0, this.attackWindow - delta);
    this.attackAnimation = Math.max(0, this.attackAnimation - delta);
    this.player.updateTimers?.(delta);
    this.entities.updateTimers(delta);

    this.input.attack = null;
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
      enemies: this.entities.entities.map(enemy => ({
        id: enemy.id, x: enemy.x, y: enemy.y,
        health: enemy.health, maxHealth: enemy.maxHealth, alive: enemy.alive,
      })),
      loot: this.lootDrops.map(drop => ({ ...drop })),
      projectiles: this.projectiles.map(projectile => ({ ...projectile })),
      combat: {
        attackCooldown: this.attackCooldown,
        attackWindow: this.attackWindow,
        attackAnimation: this.attackAnimation,
        playerInvulnerability: this.playerInvulnerability,
      },
    };
  }
}
