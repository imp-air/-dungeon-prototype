// Session lifecycle boundary. Disconnect/reconnect and persistence policies are TBD.
export class GameSession {
  constructor({id,room,state=null}={}) {
    if(!id||!room)throw new TypeError("A session id and room are required.");
    this.id=id;this.room=room;this.state=state;this.status="created";this.startedAt=null;this.endedAt=null;
  }
  start(){if(this.status!=="created")return false;this.status="running";this.startedAt=Date.now();return true;}
  end(reason="closed"){if(this.status==="ended")return false;this.status="ended";this.endReason=reason;this.endedAt=Date.now();return true;}
}
