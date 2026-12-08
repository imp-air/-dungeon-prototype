// First enemy brain. Decisions are isolated from entity health and rendering.
export class EnemyAI {
  constructor(entity,{patrolPoints=[],move,onAttack,detectRange=5.2,attackRange=0.88,attackCooldown=1.15,chaseSpeed=1.35,patrolSpeed=0.62}={}) {
    this.entity=entity; this.patrolPoints=patrolPoints; this.move=move||(()=>{});
    this.onAttack=onAttack||(()=>{}); this.detectRange=detectRange;
    this.attackCooldown=attackCooldown; this.chaseSpeed=chaseSpeed; this.patrolSpeed=patrolSpeed;
    this.cooldown=0; this.patrolIndex=0; this.state="patrol";
  }
  update(dt,player) {
    const e=this.entity;
    if (!e.alive || !player?.alive) return;
    this.cooldown=Math.max(0,this.cooldown-dt);
    const dx=player.x-e.x,dy=player.y-e.y,distance=Math.hypot(dx,dy);
    const contactDistance=(e.radius||0)+(player.radius||0);
    if (distance<=contactDistance+1e-9) {
      this.state="attack";
      if (this.cooldown===0) { this.onAttack(e,player); this.cooldown=this.attackCooldown; }
      return;
    }
    if (distance<=this.detectRange) {
      this.state="chase"; const length=distance||1;
      this.move(e,dx/length,dy/length,dt,this.chaseSpeed); return;
    }
    this.state="patrol";
    if (!this.patrolPoints.length) return;
    const target=this.patrolPoints[this.patrolIndex];
    const tx=target.x-e.x,ty=target.y-e.y,remaining=Math.hypot(tx,ty);
    if (remaining<0.16) { this.patrolIndex=(this.patrolIndex+1)%this.patrolPoints.length; return; }
    this.move(e,tx/remaining,ty/remaining,dt,this.patrolSpeed);
  }
}
