// Grid navigation shared by local and future authoritative server runtimes.
import { isPositionBlocked } from "./collision.js";

const DIRECTIONS = [
  [1,0,1],[-1,0,1],[0,1,1],[0,-1,1],
  [1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2],
];

function cellWalkable(world,x,y,isBlocked,radius) {
  return !!world[y]?.[x] && !isBlocked(x+0.5,y+0.5,radius);
}

export function hasLineOfSight(world, from, to, { obstacles = [], radius = 0.02 } = {}) {
  if (!Array.isArray(world) || !from || !to) return false;
  const distance=Math.hypot(to.x-from.x,to.y-from.y);
  const steps=Math.max(1,Math.ceil(distance/0.12));
  for(let i=1;i<steps;i++){
    const t=i/steps,x=from.x+(to.x-from.x)*t,y=from.y+(to.y-from.y)*t;
    if(isPositionBlocked(world,x,y,radius,obstacles)) return false;
  }
  return true;
}

class MinHeap {
  constructor(){this.items=[];}
  push(item){
    const a=this.items;a.push(item);let i=a.length-1;
    while(i>0){const p=(i-1)>>1;if(a[p].f<=item.f)break;a[i]=a[p];i=p;}
    a[i]=item;
  }
  pop(){
    const a=this.items;if(!a.length)return null;
    const root=a[0],last=a.pop();
    if(a.length){let i=0;while(true){let l=i*2+1,r=l+1;if(l>=a.length)break;let c=r<a.length&&a[r].f<a[l].f?r:l;if(a[c].f>=last.f)break;a[i]=a[c];i=c;}a[i]=last;}
    return root;
  }
  get size(){return this.items.length;}
}

export function findGridPath(world, start, goal, { obstacles = [], radius = 0.22, maxVisited = 5000 } = {}) {
  if(!Array.isArray(world)||!world.length||!start||!goal)return [];
  const height=world.length,width=Math.max(...world.map(row=>row.length));
  const blocked=(x,y)=>!cellWalkable(world,x,y,(px,py,r)=>isPositionBlocked(world,px,py,r,obstacles),radius);
  const sx=Math.floor(start.x),sy=Math.floor(start.y);
  let gx=Math.floor(goal.x),gy=Math.floor(goal.y);
  if(sx<0||sy<0||sx>=width||sy>=height||gx<0||gy<0||gx>=width||gy>=height)return [];
  if(blocked(sx,sy))return [];
  if(blocked(gx,gy)){
    let nearest=null;
    for(let ring=1;ring<=3&&!nearest;ring++){
      for(let y=gy-ring;y<=gy+ring;y++)for(let x=gx-ring;x<=gx+ring;x++){
        if(Math.max(Math.abs(x-gx),Math.abs(y-gy))!==ring||x<0||y<0||x>=width||y>=height||blocked(x,y))continue;
        const d=Math.hypot(x+0.5-goal.x,y+0.5-goal.y);
        if(!nearest||d<nearest.d)nearest={x,y,d};
      }
    }
    if(!nearest)return [];
    gx=nearest.x;gy=nearest.y;
  }
  if(sx===gx&&sy===gy)return [];
  const key=(x,y)=>y*width+x;
  const heuristic=(x,y)=>{const dx=Math.abs(gx-x),dy=Math.abs(gy-y);return Math.max(dx,dy)+(Math.SQRT2-1)*Math.min(dx,dy);};
  const open=new MinHeap(),costs=new Map([[key(sx,sy),0]]),parents=new Map();
  open.push({x:sx,y:sy,g:0,f:heuristic(sx,sy)});
  const closed=new Set();let visited=0;
  while(open.size&&visited++<maxVisited){
    const current=open.pop(),ck=key(current.x,current.y);
    if(closed.has(ck))continue;
    if(current.x===gx&&current.y===gy){
      const path=[];let cursor=ck;
      while(cursor!==key(sx,sy)){
        const x=cursor%width,y=Math.floor(cursor/width);
        path.push({x:x+0.5,y:y+0.5});cursor=parents.get(cursor);
        if(cursor===undefined)return [];
      }
      return path.reverse();
    }
    closed.add(ck);
    for(const [dx,dy,step] of DIRECTIONS){
      const x=current.x+dx,y=current.y+dy,k=key(x,y);
      if(x<0||y<0||x>=width||y>=height||closed.has(k)||blocked(x,y))continue;
      if(dx&&dy&&(blocked(current.x+dx,current.y)||blocked(current.x,current.y+dy)))continue;
      const g=current.g+step;
      if(g>=(costs.get(k)??Infinity))continue;
      costs.set(k,g);parents.set(k,ck);open.push({x,y,g,f:g+heuristic(x,y)});
    }
  }
  return [];
}
