// Data-driven enemy archetypes. Pure data: no DOM, Canvas or transport dependencies.
// The `kind` string stored on every enemy entity is the key into this registry, so a
// host and its clients only need to agree on the kind id to share behaviour and visuals.
export const DEFAULT_ENEMY_KIND = "dungeon-stalker";

export const ENEMY_TYPES = Object.freeze({
  // Fast-ish melee skeleton: the original enemy, behaviour unchanged.
  "dungeon-stalker": Object.freeze({
    id: "dungeon-stalker",
    label: "Скелет",
    behavior: "melee",
    maxHealth: 45,
    radius: 0.28,
    damage: 9,
    experience: 25,
    stagger: 0.16,
    knockbackResist: 0,
    ai: Object.freeze({
      detectRange: 5.2, chaseSpeed: 1.35, patrolSpeed: 0.62,
      attackCooldown: 1.15, attackWindup: 0,
    }),
  }),
  // Squishy goblin that keeps its distance and shoots a telegraphed dart.
  "dungeon-archer": Object.freeze({
    id: "dungeon-archer",
    label: "Гоблин-стрелок",
    behavior: "ranged",
    maxHealth: 28,
    radius: 0.26,
    damage: 7,
    experience: 30,
    stagger: 0.3,
    knockbackResist: 0,
    ai: Object.freeze({
      detectRange: 7, chaseSpeed: 1.2, patrolSpeed: 0.6,
      minRange: 2.4, maxRange: 5.8, retreatSpeed: 1.25,
      shotWindup: 0.5, shotCooldown: 1.7,
      projectileSpeed: 7.5, projectileLife: 1.3,
    }),
  }),
  // Slow armoured tank: lots of health, resists knockback, heavy telegraphed swing.
  "dungeon-brute": Object.freeze({
    id: "dungeon-brute",
    label: "Склепный громила",
    behavior: "melee",
    maxHealth: 120,
    radius: 0.36,
    damage: 16,
    experience: 60,
    stagger: 0,
    knockbackResist: 0.7,
    ai: Object.freeze({
      detectRange: 5, chaseSpeed: 0.85, patrolSpeed: 0.45,
      attackCooldown: 1.9, attackWindup: 0.55, attackSlack: 0.45,
    }),
  }),
});

export function getEnemyType(kind) {
  return Object.prototype.hasOwnProperty.call(ENEMY_TYPES, kind) ? ENEMY_TYPES[kind] : null;
}

// Deterministic composition so the same floor + index always yields the same enemy.
// Floor 1 is gentle (one brute); deeper floors mix all three types more evenly.
const FLOOR_ONE_CYCLE = Object.freeze([
  "dungeon-stalker", "dungeon-stalker", "dungeon-archer", "dungeon-stalker",
  "dungeon-archer", "dungeon-stalker", "dungeon-stalker", "dungeon-brute",
]);
const DEEPER_CYCLE = Object.freeze([
  "dungeon-stalker", "dungeon-archer", "dungeon-stalker", "dungeon-brute",
  "dungeon-archer", "dungeon-stalker", "dungeon-brute", "dungeon-archer",
]);

export function chooseEnemyKind(index, floorLevel = 1) {
  if (!Number.isInteger(index) || index < 0) throw new RangeError("Enemy index must be a non-negative integer");
  if (!Number.isInteger(floorLevel) || floorLevel < 1) throw new RangeError("Enemy floor must be a positive integer");
  const cycle = floorLevel === 1 ? FLOOR_ONE_CYCLE : DEEPER_CYCLE;
  return cycle[index % cycle.length];
}
