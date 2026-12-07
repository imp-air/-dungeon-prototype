// Server-side room model. Networking and game simulation are not attached yet.
export class GameRoom {
  constructor({id,maxPlayers=8}={}) {
    if(!id)throw new TypeError("A room id is required.");
    this.id=id; this.maxPlayers=Math.min(8,Math.max(1,maxPlayers)); this.players=new Map(); this.status="waiting"; this.createdAt=Date.now();
  }
  addPlayer(playerId,connection) {
    if(!playerId||this.players.has(playerId)||this.players.size>=this.maxPlayers||this.status==="closed")return false;
    this.players.set(playerId,{connection,connected:true}); return true;
  }
  removePlayer(playerId){return this.players.delete(playerId);}
  close(){this.status="closed";this.players.clear();}
}
