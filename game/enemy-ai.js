// Enemy decisions are isolated from entity health and rendering.
export class EnemyAI {
  constructor(entity,{patrolPoints=[],move,onAttack,canSee=()=>true,findPath=()=>[],detectRange=5.2,attackRange=0.88,attackCooldown=1.15,chaseSpeed=1.35,patrolSpeed=0.62,pathRefresh=0.35}={}) {
    this.entity=entity;this.patrolPoints=patrolPoints;this.move=move||(()=>{});
    this.onAttack=onAttack||(()=>{});this.canSee=canSee;this.findPath=findPath;
    this.detectRange=detectRange;this.attackRange=attackRange;
    this.attackCooldown=attackCooldown;this.chaseSpeed=chaseSpeed;this.patrolSpeed=patrolSpeed;
    this.pathRefresh=pathRefresh;this.pathTimer=0;this.path=[];this.pathTarget=null;
    this.cooldown=0;this.patrolIndex=0;this.state="patrol";
  }
  update(dt,player) {
    const e=this.entity;
    if(!e.alive||!player?.alive)return;
    this.cooldown=Math.max(0,this.cooldown-dt);
    this.pathTimer=Math.max(0,this.pathTimer-dt);
    const dx=player.x-e.x,dy=player.y-e.y,distance=Math.hypot(dx,dy);
    const contactDistance=(e.radius||0)+(player.radius||0);
    if(distance<=contactDistance+1e-9){
      this.state="attack";this.path=[];
      if(this.cooldown===0){this.onAttack(e,player);this.cooldown=this.attackCooldown;}
      return;
    }
    const visible=distance<=this.detectRange&&this.canSee(e,player);
    if(visible){
      this.state="chase";this.path=[];
      const length=distance||1;this.move(e,dx/length,dy/length,dt,this.chaseSpeed);return;
    }
    const targetCell={x:Math.floor(player.x),y:Math.floor(player.y)};
    const targetChanged=!this.pathTarget||this.pathTarget.x!==targetCell.x||this.pathTarget.y!==targetCell.y;
    if(distance<=this.detectRange*2&&(targetChanged||this.pathTimer===0||!this.path.length)){
      this.path=this.findPath(e,player)||[];
      this.pathTarget=targetCell;this.pathTimer=this.pathRefresh;
    }
    while(this.path.length&&Math.hypot(this.path[0].x-e.x,this.path[0].y-e.y)<0.2)this.path.shift();
    if(this.path.length){
      this.state="chase";
      const target=this.path[0],tx=target.x-e.x,ty=target.y-e.y,length=Math.hypot(tx,ty)||1;
      this.move(e,tx/length,ty/length,dt,this.chaseSpeed);return;
    }
    this.state="patrol";this.pathTarget=null;this.pathTimer=0;
    if(!this.patrolPoints.length)return;
    const target=this.patrolPoints[this.patrolIndex],tx=target.x-e.x,ty=target.y-e.y,remaining=Math.hypot(tx,ty);
    if(remaining<0.16){this.patrolIndex=(this.patrolIndex+1)%this.patrolPoints.length;return;}
    this.move(e,tx/remaining,ty/remaining,dt,this.patrolSpeed);
  }
}
