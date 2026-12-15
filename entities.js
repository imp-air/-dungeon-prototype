// Shared entity primitives: health, damage, life cycle and collection management.
export class Entity {
  constructor({id=null,x=0,y=0,maxHealth=100,radius=0.22,faction="neutral",kind="entity"}={}) {
    this.id=id;
    this.x=x; this.y=y; this.maxHealth=maxHealth; this.health=maxHealth;
    this.radius=radius; this.faction=faction; this.kind=kind; this.alive=true; this.hitFlash=0;
    // Seconds of hit-stun left: while > 0 the host skips this entity's AI decisions.
    this.stagger=0;
  }
  takeDamage(amount) {
    if (!this.alive || amount<=0) return 0;
    const dealt=Math.min(this.health,amount);
    this.health=Math.max(0,this.health-dealt);
    this.hitFlash=0.14;
    if (this.health===0) this.alive=false;
    return dealt;
  }
  heal(amount) {
    if (!this.alive || amount<=0) return 0;
    const before=this.health;
    this.health=Math.min(this.maxHealth,this.health+amount);
    return this.health-before;
  }
  updateTimers(dt) { this.hitFlash=Math.max(0,this.hitFlash-dt); this.stagger=Math.max(0,this.stagger-dt); }
}
export class EntityManager {
  constructor() { this.entities=[]; }
  add(entity) { this.entities.push(entity); return entity; }
  removeDead() { this.entities=this.entities.filter(entity=>entity.alive); }
  clear() { this.entities.length=0; }
  updateTimers(dt) { for (const entity of this.entities) entity.updateTimers(dt); }
  forEach(callback) { this.entities.forEach(callback); }
  get aliveCount() { return this.entities.reduce((n,entity)=>n+(entity.alive?1:0),0); }
}
