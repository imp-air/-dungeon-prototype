// Enemy decisions are isolated from entity health and rendering.
export class EnemyAI {
  constructor(entity,{patrolPoints=[],move,onAttack,canSee=()=>true,canReach=()=>true,findPath=()=>[],detectRange=5.2,attackRange=0.88,attackCooldown=1.15,chaseSpeed=1.35,patrolSpeed=0.62,pathRefresh=0.35,memoryDuration=3.5,trackDuration=1.5,lockRange=1.5}={}) {
    this.entity=entity;this.patrolPoints=patrolPoints;this.move=move||(()=>{});
    this.onAttack=onAttack||(()=>{});this.canSee=canSee;this.canReach=canReach;this.findPath=findPath;
    this.detectRange=detectRange;this.attackRange=attackRange;
    this.attackCooldown=attackCooldown;this.chaseSpeed=chaseSpeed;this.patrolSpeed=patrolSpeed;
    this.pathRefresh=pathRefresh;this.pathTimer=0;this.path=[];this.pathTarget=null;
    this.memoryDuration=memoryDuration;this.memoryTimer=0;this.lastSeen=null;
    this.trackDuration=trackDuration;this.lockRange=lockRange;this.unseenTime=Infinity;
    this.cooldown=0;this.patrolIndex=0;this.state="patrol";
  }
  followPath(dt,speed=this.chaseSpeed) {
    const e=this.entity;
    while(this.path.length&&Math.hypot(this.path[0].x-e.x,this.path[0].y-e.y)<0.08)this.path.shift();
    if(!this.path.length)return false;
    const target=this.path[0],dx=target.x-e.x,dy=target.y-e.y,length=Math.hypot(dx,dy)||1;
    this.move(e,dx/length,dy/length,dt,speed);
    return true;
  }
  nextPatrolPoint() {
    this.patrolIndex=(this.patrolIndex+1)%this.patrolPoints.length;
    this.path=[];this.pathTimer=0;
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
      this.lastSeen={x:player.x,y:player.y};this.memoryTimer=this.memoryDuration;this.unseenTime=0;
      if(this.cooldown===0){this.onAttack(e,player);this.cooldown=this.attackCooldown;}
      return;
    }
    const visible=distance<=this.lockRange||(distance<=this.detectRange&&this.canSee(e,player));
    if(visible){
      this.lastSeen={x:player.x,y:player.y};this.memoryTimer=this.memoryDuration;this.unseenTime=0;this.state="chase";
      const length=distance||1,nx=dx/length,ny=dy/length;
      if(this.canReach(e,player)){
        const beforeX=e.x,beforeY=e.y;
        this.move(e,nx,ny,dt,this.chaseSpeed);
        const progress=(e.x-beforeX)*nx+(e.y-beforeY)*ny;
        if(progress>=this.chaseSpeed*dt*0.2){this.path=[];this.pathTarget=null;return;}
      }
      if(this.pathTimer===0||!this.path.length){
        this.path=this.findPath(e,{x:player.x,y:player.y})||[];
        this.pathTarget={x:Math.floor(player.x),y:Math.floor(player.y)};this.pathTimer=this.pathRefresh;
      }
      this.followPath(dt);return;
    }
    this.unseenTime+=dt;
    if(this.unseenTime<=this.trackDuration&&distance<=this.detectRange*1.5)this.lastSeen={x:player.x,y:player.y};
    this.memoryTimer=Math.max(0,this.memoryTimer-dt);
    const rememberedTarget=this.memoryTimer>0?this.lastSeen:null;
    const targetCell=rememberedTarget?{x:Math.floor(rememberedTarget.x),y:Math.floor(rememberedTarget.y)}:null;
    const targetChanged=targetCell&&(!this.pathTarget||this.pathTarget.x!==targetCell.x||this.pathTarget.y!==targetCell.y);
    if(targetCell&&(targetChanged||this.pathTimer===0)){
      this.path=this.findPath(e,rememberedTarget)||[];this.pathTarget=targetCell;this.pathTimer=this.pathRefresh;
    }
    if(targetCell){this.state="chase";this.followPath(dt);return;}
    if(this.state!=="patrol"){this.path=[];this.pathTarget=null;this.pathTimer=0;}
    this.lastSeen=null;this.state="patrol";
    if(!this.patrolPoints.length)return;
    const target=this.patrolPoints[this.patrolIndex],tx=target.x-e.x,ty=target.y-e.y,remaining=Math.hypot(tx,ty);
    if(remaining<0.16){this.nextPatrolPoint();return;}
    if(this.canReach(e,target)){this.path=[];this.move(e,tx/remaining,ty/remaining,dt,this.patrolSpeed);return;}
    if(this.pathTimer===0||!this.path.length){this.path=this.findPath(e,target)||[];this.pathTimer=this.pathRefresh;}
    if(!this.followPath(dt,this.patrolSpeed))this.nextPatrolPoint();
  }
}