// Combat feedback state: floating damage numbers, hit sparks, death ghosts, screen shake and
// the "player hurt" flash. It consumes the runtime's serialisable events, never gameplay
// state, so a network client can drive it from host events exactly like the local game.
const SOURCE_COLORS = Object.freeze({ fireball: "#ffb347", arrow: "#e8e0b0", melee: "#ffffff" });

export class CombatFx {
  constructor(random = Math.random) {
    this.random = random;
    this.texts = [];
    this.sparks = [];
    this.ghosts = [];
    this.rings = [];
    this.shakeTime = 0;
    this.shakePower = 0;
    this.hurtFlash = 0;
  }

  handleEvent(event) {
    if (event?.type !== "damage") return;
    const player = event.targetKind === "player";
    const amount = Math.round(event.amount);
    if (player) {
      this.hurtFlash = Math.min(0.55, 0.3 + amount / 60);
      this.addShake(0.2, Math.min(7, 3 + amount / 6));
      this.addText(event.x, event.y, "-" + amount, "#ff6070", 0.9, amount >= 14);
      this.burst(event.x, event.y, "#d94e62", 6, 70);
      return;
    }
    const color = event.killed ? "#ffd75e" : (SOURCE_COLORS[event.source] || "#ffffff");
    this.addText(event.x, event.y, String(amount), color, event.killed ? 1.0 : 0.7, event.killed || amount >= 24);
    this.burst(event.x, event.y, event.killed ? "#f0d7a8" : "#ffffff", event.killed ? 12 : 5, event.killed ? 95 : 65);
    this.rings.push({ x: event.x, y: event.y, life: 0.22, maxLife: 0.22, big: event.killed });
    if (event.killed) {
      this.ghosts.push({ kind: event.targetKind, x: event.x, y: event.y, age: 0, life: 1.1, faceLeft: this.random() < 0.5 });
      this.addShake(0.1, 2);
    }
  }

  addShake(time, power) {
    this.shakeTime = Math.max(this.shakeTime, time);
    this.shakePower = Math.max(this.shakePower, power);
  }

  addText(x, y, text, color, life, big = false) {
    this.texts.push({
      x, y, text, color, life, maxLife: life, big,
      ox: (this.random() - 0.5) * 14, rise: 0, vy: -34,
    });
    if (this.texts.length > 40) this.texts.shift();
  }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const angle = this.random() * Math.PI * 2, power = speed * (0.4 + this.random() * 0.6);
      this.sparks.push({
        x, y, ox: 0, oy: -14, vx: Math.cos(angle) * power, vy: Math.sin(angle) * power * 0.6 - 18,
        life: 0.28 + this.random() * 0.2, maxLife: 0.48, color,
      });
    }
    if (this.sparks.length > 160) this.sparks.splice(0, this.sparks.length - 160);
  }

  update(dt) {
    for (const t of this.texts) { t.life -= dt; t.rise += t.vy * dt; t.vy *= Math.pow(0.04, dt); }
    for (const s of this.sparks) { s.life -= dt; s.ox += s.vx * dt; s.oy += s.vy * dt; s.vy += 160 * dt; }
    for (const g of this.ghosts) { g.age += dt; g.life -= dt; }
    for (const r of this.rings) r.life -= dt;
    this.texts = this.texts.filter(t => t.life > 0);
    this.sparks = this.sparks.filter(s => s.life > 0);
    this.ghosts = this.ghosts.filter(g => g.life > 0);
    this.rings = this.rings.filter(r => r.life > 0);
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.shakeTime === 0) this.shakePower = 0;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
  }

  shakeOffset() {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const k = Math.min(1, this.shakeTime / 0.2) * this.shakePower;
    return { x: (this.random() - 0.5) * 2 * k, y: (this.random() - 0.5) * 2 * k };
  }

  clear() { this.texts = []; this.sparks = []; this.ghosts = []; this.rings = []; this.shakeTime = 0; this.hurtFlash = 0; }
}
