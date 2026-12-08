// Pickup rules shared by local and future network-authoritative simulations.
export function collectNearbyLoot({
  player,
  lootDrops,
  radius = 0.48,
  healAmount = 9,
  onCoin = () => {},
  onHeal = () => {},
  onItem = () => {},
  onChange = () => {},
}) {
  if (!player || !Array.isArray(lootDrops)) {
    throw new TypeError("Loot collection requires a player and loot array");
  }
  if (!Number.isFinite(radius) || radius < 0 || !Number.isFinite(healAmount) || healAmount < 0) {
    throw new RangeError("Loot pickup radius and heal amount must be non-negative finite numbers");
  }

  const remaining = [];
  for (const drop of lootDrops) {
    if (drop.collected) continue;
    if (Math.hypot(player.x - drop.x, player.y - drop.y) < radius) {
      drop.collected = true;
      if (drop.type === "coin") onCoin(drop);
      else if (drop.type === "heart") onHeal(healAmount, drop);
      else onItem(drop);
      onChange(drop);
    } else {
      remaining.push(drop);
    }
  }
  return remaining;
}

export function createEnemyLootDrops(enemy, random = Math.random) {
  if (!enemy || !Number.isFinite(enemy.x) || !Number.isFinite(enemy.y)) {
    throw new TypeError("Enemy loot requires a valid enemy position");
  }
  if (typeof random !== "function") {
    throw new TypeError("Enemy loot random source must be a function");
  }

  const drops = [{ x: enemy.x, y: enemy.y, type: "coin" }];
  if (random() < 0.25) drops.push({ x: enemy.x + 0.18, y: enemy.y + 0.12, type: "heart" });
  if (random() < 0.5) drops.push({ x: enemy.x - 0.18, y: enemy.y - 0.12, type: "monster_essence", itemId: "monster_essence" });
  return drops;
}
