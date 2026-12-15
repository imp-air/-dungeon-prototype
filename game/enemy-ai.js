// Enemy decisions are isolated from entity health and rendering.
export class EnemyAI {
  constructor(entity,{patrolPoints=[],move,onAttack,onWindup,onMiss,canSee=()=>true,canReach=()=>true,findPath=()=>[],detectRange=5.2,attackRange=0.88,attackCooldown=1.15,attackWindup=0,attackSlack=0.3,chaseSpeed=1.35,patrolSpeed=0.62,pathRefresh=0.35,memoryDuration=3.5,trackDuration=1.5,lockRange=1.5,searchDuration=2.5}={}) {
    this.entity=entity;this.patrolPoints=patrolPoints;this.move=move||(()=>{});
    this.onAttack=onAttack||(()=>{});this.onWindup=onWindup||(()=>{});this.onMiss=onMiss||(()=>{});this.canSee=canSee;this.canReach=canReach;this.findPath=findPath;
    this.detectRange=detectRange;this.attackRange=attackRange;
    this.attackCooldown=attackCooldown;this.chaseSpeed=chaseSpeed;this.patrolSpeed=patrolSpeed;
    // A windup > 0 turns the contact hit into a telegraphed swing: the enemy stands still
    // for attackWindup seconds, then hits only if the target is still within attackSlack.
    this.attackWindup=attackWindup;this.attackSlack=attackSlack;this.windup=0;
    this.pathRefresh=pathRefresh;this.pathTimer=0;this.path=[];this.pathTarget=null;
    this.memoryDuration=memoryDuration;this.memoryTimer=0;this.lastSeen=null;
    this.trackDuration=trackDuration;this.lockRange=lockRange;this.unseenTime=Infinity;
    this.searchDuration=searchDuration;this.searchTimer=0;this.searchTarget=null;
    this.home={x:entity.x,y:entity.y};
    this.cooldown=0;this.patrolIndex=0;this.state="patrol";
  }
  // Runs A* and, when it finds nothing, backs off (0.35s -> 2s) instead of re-searching every tick.
  plan(target) {
    const path=this.findPath(this.entity,target)||[];
    this.path=path;
    if(path.length){this.pathFailures=0;this.pathTimer=this.pathRefresh;}
    else{this.pathFailures=(this.pathFailures||0)+1;this.pathTimer=Math.min(2,this.pathRefresh*2**this.pathFailures);}
    return path.length>0;
  }
  followPath(dt,speed=this.chaseSpeed) {
    const e=this.entity;
    while(this.path.length&&Math.hypot(this.path[0].x-e.x,this.path[0].y-e.y)<0.08)this.path.shift();
    if(!this.path.length)return false;
    const target=this.path[0],dx=target.x-e.x,dy=target.y-e.y,length=Math.hypot(dx,dy)||1;
    this.move(e,dx/length,dy/length,dt,speed);
    return true;
  }
  moveToward(target,dt,speed) {
    const e=this.entity,dx=target.x-e.x,dy=target.y-e.y,distance=Math.hypot(dx,dy);
    if(distance<0.16){this.path=[];this.pathTarget=null;return true;}
    if(this.canReach(e,target)){
      this.path=[];this.pathTarget=null;
      this.move(e,dx/distance,dy/distance,dt,speed);
      return false;
    }
    const cell={x:Math.floor(target.x),y:Math.floor(target.y)};
    if(this.pathTimer===0||(!this.pathFailures&&(this.pathTarget?.x!==cell.x||this.pathTarget?.y!==cell.y))){
      this.pathTarget=cell;this.plan(target);
    }
    this.followPath(dt,speed);
    return false;
  }
  // Called when the enemy is staggered: cancels a swing that has not landed yet.
  interrupt() {
    this.windup=0;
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
    if(this.windup>0){
      this.windup=Math.max(0,this.windup-dt);this.state="attack";this.path=[];
      this.lastSeen={x:player.x,y:player.y};this.memoryTimer=this.memoryDuration;this.unseenTime=0;
      if(this.windup===0){
        this.cooldown=this.attackCooldown;
        if(distance<=contactDistance+this.attackSlack)this.onAttack(e,player);else this.onMiss(e,player);
      }
      return;
    }
    if(distance<=contactDistance+1e-9){
      this.state="attack";this.path=[];
      this.lastSeen={x:player.x,y:player.y};this.memoryTimer=this.memoryDuration;this.unseenTime=0;
      if(this.cooldown===0){
        if(this.attackWindup>0){this.windup=this.attackWindup;this.onWindup(e,player);}
        else{this.onAttack(e,player);this.cooldown=this.attackCooldown;}
      }
      return;
    }
    const visible=distance<=this.lockRange||(distance<=this.detectRange&&this.canSee(e,player));
    if(visible){
      this.lastSeen={x:player.x,y:player.y};this.memoryTimer=this.memoryDuration;this.unseenTime=0;
      this.searchTimer=0;this.searchTarget=null;this.state="chase";
      const length=distance||1,nx=dx/length,ny=dy/length;
      if(this.canReach(e,player)){
        const beforeX=e.x,beforeY=e.y;
        this.move(e,nx,ny,dt,this.chaseSpeed);
        const progress=(e.x-beforeX)*nx+(e.y-beforeY)*ny;
        if(progress>=this.chaseSpeed*dt*0.2){this.path=[];this.pathTarget=null;return;}
      }
      if(this.pathTimer===0){
        this.pathTarget={x:Math.floor(player.x),y:Math.floor(player.y)};this.plan({x:player.x,y:player.y});
      }
      this.followPath(dt);return;
    }

    this.unseenTime+=dt;
    if(this.unseenTime<=this.trackDuration&&distance<=this.detectRange*1.5){
      this.lastSeen={x:player.x,y:player.y};
    }
    this.memoryTimer=Math.max(0,this.memoryTimer-dt);
    const rememberedTarget=this.memoryTimer>0?this.lastSeen:null;
    if(rememberedTarget){
      this.state="chase";
      const targetCell={x:Math.floor(rememberedTarget.x),y:Math.floor(rememberedTarget.y)};
      if(this.pathTimer===0||(!this.pathFailures&&(!this.pathTarget||this.pathTarget.x!==targetCell.x||this.pathTarget.y!==targetCell.y))){
        this.pathTarget=targetCell;this.plan(rememberedTarget);
      }
      this.followPath(dt);return;
    }

    if(this.state==="chase"||this.state==="attack"){
      this.state="search";this.searchTarget=this.lastSeen?{...this.lastSeen}:{x:e.x,y:e.y};
      this.searchTimer=this.searchDuration;this.path=[];this.pathTarget=null;this.pathTimer=0;
      return;
    }
    if(this.state==="search"){
      this.moveToward(this.searchTarget,dt,this.patrolSpeed);
      this.searchTimer=Math.max(0,this.searchTimer-dt);
      if(this.searchTimer===0){
        this.state="return";this.path=[];this.pathTarget=null;this.pathTimer=0;
      }
      return;
    }
    if(this.state==="return"){
      const returnTarget=this.patrolPoints.length?this.patrolPoints[this.patrolIndex]:this.home;
      if(this.moveToward(returnTarget,dt,this.patrolSpeed)){
        this.state="patrol";this.lastSeen=null;this.searchTarget=null;this.unseenTime=Infinity;
        this.path=[];this.pathTarget=null;this.pathTimer=0;
      }
      return;
    }

    this.lastSeen=null;this.state="patrol";
    if(!this.patrolPoints.length)return;
    const target=this.patrolPoints[this.patrolIndex],tx=target.x-e.x,ty=target.y-e.y,remaining=Math.hypot(tx,ty);
    if(remaining<0.16){this.nextPatrolPoint();return;}
    if(this.canReach(e,target)){this.path=[];this.move(e,tx/remaining,ty/remaining,dt,this.patrolSpeed);return;}
    if(!this.path.length){
      if(this.pathTimer>0)return; // recent search failed: wait instead of re-running A*
      if(!this.plan(target)){
        const retryDelay=this.pathTimer;
        this.nextPatrolPoint();
        this.pathTimer=retryDelay;
        return;
      }
    }
    if(!this.followPath(dt,this.patrolSpeed))this.nextPatrolPoint();
  }
}
