// Initial versioned wire protocol. All client input is untrusted and must be validated by host.
export const PROTOCOL_VERSION=1;
export const MESSAGE_TYPES=Object.freeze({
  CLIENT_INPUT:"client_input", WELCOME:"welcome", WORLD_SNAPSHOT:"world_snapshot", ERROR:"error", PING:"ping", PONG:"pong"
});
export function createClientInput({sequence,moveX=0,moveY=0,attack=false,aimX=0,aimY=0}) {
  return {type:MESSAGE_TYPES.CLIENT_INPUT,sequence,moveX,moveY,attack,aimX,aimY};
}
export function isClientInput(message) {
  return Boolean(message && message.type===MESSAGE_TYPES.CLIENT_INPUT &&
    Number.isInteger(message.sequence) && message.sequence>=0 &&
    Number.isFinite(message.moveX) && Number.isFinite(message.moveY) &&
    Number.isFinite(message.aimX??0) && Number.isFinite(message.aimY??0) &&
    Math.abs(message.moveX)<=1 && Math.abs(message.moveY)<=1 && typeof message.attack==="boolean");
}
export function createWorldSnapshot({tick,serverTime,players,enemies,loot}) {
  return {type:MESSAGE_TYPES.WORLD_SNAPSHOT,protocolVersion:PROTOCOL_VERSION,tick,serverTime,players,enemies,loot};
}
