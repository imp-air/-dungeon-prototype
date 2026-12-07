// Browser-side WebSocket transport wrapper; not connected to the game yet.
export class NetworkClient {
  constructor({ onMessage = () => {}, onStatus = () => {}, WebSocketImpl = globalThis.WebSocket } = {}) {
    this.onMessage=onMessage; this.onStatus=onStatus; this.WebSocketImpl=WebSocketImpl; this.socket=null;
  }
  connect(url) {
    if (!this.WebSocketImpl) throw new Error("WebSocket is not available in this environment.");
    if (this.socket && this.socket.readyState <= 1) throw new Error("NetworkClient is already connecting or connected.");
    const socket=new this.WebSocketImpl(url); this.socket=socket;
    socket.addEventListener("open",()=>this.onStatus("connected"));
    socket.addEventListener("close",()=>this.onStatus("disconnected"));
    socket.addEventListener("error",()=>this.onStatus("error"));
    socket.addEventListener("message",event=>{try{this.onMessage(JSON.parse(event.data));}catch{this.onStatus("invalid-message");}});
    this.onStatus("connecting"); return socket;
  }
  send(message) {
    if (!this.socket || this.socket.readyState!==1) return false;
    this.socket.send(JSON.stringify(message)); return true;
  }
  disconnect(code=1000,reason="Client closed connection") {
    if(this.socket && this.socket.readyState<2)this.socket.close(code,reason);
    this.socket=null;
  }
}
