// Grid navigation shared by local and future authoritative server runtimes.
import { isPositionBlocked } from "./collision.js";
const DIRECTIONS=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]];
const SUBDIVISIONS=4,SWEEP_STEP=0.08;
export function canWalkStraight(world,from,to,{obstacles=[],radius=0.22,stopShort=0}={}) {
  if(!Array.isArray(world)||!from||!to)return false;
  const distance=Math.hypot(to.x-from.x,to.y-from.y),length=Math.max(0,distance-stopShort);
  if(distance===0||length===0)return true;
  const steps=Math.ceil(length/SWEEP_STEP);
  for(let i=1;i<=steps;i++){const t=(length*i/steps)/distance;if(isPositionBlocked(world,from.x+(to.x-from.x)*t,from.y+(to.y-from.y)*t,radius,obstacles))return false;}
  return true;
}
export function hasLineOfSight(world,from,to,{obstacles=[],radius=0.02}={}) {
  if(!Array.isArray(world)||!from||!to)return false;
  const distance=Math.hypot(to.x-from.x,to.y-from.y),steps=Math.max(1,Math.ceil(distance/0.12));
  for(let i=1;i<steps;i++){const t=i/steps,x=from.x+(to.x-from.x)*t,y=from.y+(to.y-from.y)*t;if(isPositionBlocked(world,x,y,radius,obstacles))return false;}
  return true;
}
class MinHeap {
  constructor(){this.items=[];}
  push(item){const a=this.items;a.push(item);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p].f<=item.f)break;a[i]=a[p];i=p;}a[i]=item;}
  pop(){const a=this.items;if(!a.length)return null;const root=a[0],last=a.pop();if(a.length){let i=0;while(true){let l=i*2+1,r=l+1;if(l>=a.length)break;let c=r<a.length&&a[r].f<a[l].f?r:l;if(a[c].f>=last.f)break;a[i]=a[c];i=c;}a[i]=last;}return root;}
  get size(){return this.items.length;}
}
function smoothPath(world,start,points,options) {
  const result=[];let anchor=start,i=0;
  while(i<points.length){let next=i;while(next+1<points.length&&canWalkStraight(world,anchor,points[next+1],options))next++;anchor=points[next];result.push(anchor);i=next+1;}
  return result;
}
export function findGridPath(world,start,goal,{obstacles=[],radius=0.22,maxVisited=40000}={}) {
  if(!Array.isArray(world)||!world.length||!start||!goal)return [];
  const step=1/SUBDIVISIONS,height=world.length*SUBDIVISIONS,width=Math.max(...world.map(row=>row.length))*SUBDIVISIONS;
  const inside=(x,y)=>x>=0&&y>=0&&x<width&&y<height,key=(x,y)=>y*width+x,cache=new Map();
  const blocked=(x,y)=>{const k=key(x,y);let value=cache.get(k);if(value===undefined){value=isPositionBlocked(world,x*step,y*step,radius,obstacles);cache.set(k,value);}return value;};
  const nearestNode=(point,reach,mustReach)=>{const cx=Math.round(point.x/step),cy=Math.round(point.y/step);let best=null;
    for(let y=cy-reach;y<=cy+reach;y++)for(let x=cx-reach;x<=cx+reach;x++){if(!inside(x,y)||blocked(x,y))continue;const d=Math.hypot(x*step-point.x,y*step-point.y);if(best&&d>=best.d)continue;if(mustReach&&!canWalkStraight(world,point,{x:x*step,y:y*step},{obstacles,radius}))continue;best={x,y,d};}return best;};
  const startNode=nearestNode(start,2,true)||nearestNode(start,2,false);
  const goalNode=nearestNode(goal,3*SUBDIVISIONS,false);
  if(!startNode||!goalNode)return [];
  const {x:sx,y:sy}=startNode,{x:gx,y:gy}=goalNode,startKey=key(sx,sy);
  const heuristic=(x,y)=>{const dx=Math.abs(gx-x),dy=Math.abs(gy-y);return Math.max(dx,dy)+(Math.SQRT2-1)*Math.min(dx,dy);};
  const open=new MinHeap(),costs=new Map([[startKey,0]]),parents=new Map();open.push({x:sx,y:sy,g:0,f:heuristic(sx,sy)});
  const closed=new Set();let visited=0;
  while(open.size&&visited++<maxVisited){const current=open.pop(),ck=key(current.x,current.y);if(closed.has(ck))continue;
    if(current.x===gx&&current.y===gy){const points=[];let cursor=ck;while(cursor!==startKey){points.push({x:(cursor%width)*step,y:Math.floor(cursor/width)*step});cursor=parents.get(cursor);if(cursor===undefined)return [];}points.push({x:sx*step,y:sy*step});points.reverse();if(canWalkStraight(world,points[points.length-1],goal,{obstacles,radius}))points.push({x:goal.x,y:goal.y});return smoothPath(world,start,points,{obstacles,radius});}
    closed.add(ck);
    for(const [dx,dy,cost] of DIRECTIONS){const x=current.x+dx,y=current.y+dy,k=key(x,y);if(!inside(x,y)||closed.has(k)||blocked(x,y))continue;if(dx&&dy&&(blocked(current.x+dx,current.y)||blocked(current.x,current.y+dy)))continue;const g=current.g+cost;if(g>=(costs.get(k)??Infinity))continue;costs.set(k,g);parents.set(k,ck);open.push({x,y,g,f:g+heuristic(x,y)});}
  }
  return [];
}