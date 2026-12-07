// Dedicated/player-host runtime entry boundary. No active simulation loop yet.
export class HostRuntime {
  constructor({room,session,tickRate=20,snapshotRate=15}={}) {
    if(!room||!session)throw new TypeError("HostRuntime requires a room and session.");
    this.room=room;this.session=session;this.tickRate=tickRate;this.snapshotRate=snapshotRate;this.running=false;
  }
  async start(){throw new Error("Host runtime is not implemented yet. See ARCHITECTURE.md.");}
  async stop(){this.running=false;}
}
