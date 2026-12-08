// Shared health transitions. No browser APIs, rendering, or transport dependencies.
export function applyDamage(target, amount, { onDeath = () => {} } = {}) {
  if (!target || typeof target.takeDamage !== "function" || typeof target.alive !== "boolean") {
    throw new TypeError("Damage target must expose alive state and takeDamage()");
  }
  if (!Number.isFinite(amount) || amount < 0) {
    throw new RangeError("Damage amount must be a non-negative finite number");
  }
  if (typeof onDeath !== "function") {
    throw new TypeError("Death callback must be a function");
  }
  if (!target.alive || amount === 0) return { applied: 0, killed: false };

  const wasAlive = target.alive;
  const applied = target.takeDamage(amount);
  const killed = wasAlive && !target.alive;
  if (killed) onDeath(target);
  return { applied, killed };
}

export function applyHealing(target, amount) {
  if (!target || typeof target.heal !== "function" || typeof target.alive !== "boolean") {
    throw new TypeError("Healing target must expose alive state and heal()");
  }
  if (!Number.isFinite(amount) || amount < 0) {
    throw new RangeError("Healing amount must be a non-negative finite number");
  }
  if (!target.alive || amount === 0) return 0;
  return target.heal(amount);
}
