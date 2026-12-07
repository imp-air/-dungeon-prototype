// Snapshot buffer for client-side presentation; never mutates authoritative state.
export class SnapshotBuffer {
  constructor({maxSnapshots=32}={}) { this.maxSnapshots=Math.max(2,maxSnapshots); this.snapshots=[]; }
  push(snapshot) {
    if(!snapshot || !Number.isFinite(snapshot.serverTime)) throw new TypeError("Snapshot must include a finite serverTime.");
    const last=this.snapshots[this.snapshots.length-1];
    if(last && snapshot.serverTime<=last.serverTime) return false;
    this.snapshots.push(snapshot);
    if(this.snapshots.length>this.maxSnapshots)this.snapshots.shift();
    return true;
  }
  get length(){return this.snapshots.length;}
  clear(){this.snapshots.length=0;}
  getSurroundingPair(renderTime) {
    if(!Number.isFinite(renderTime)||this.snapshots.length<2)return null;
    for(let i=1;i<this.snapshots.length;i++)if(this.snapshots[i].serverTime>=renderTime)return {older:this.snapshots[i-1],newer:this.snapshots[i]};
    return null;
  }
}
