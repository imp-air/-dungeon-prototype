// Pure authoritative simulation boundary.
// Keep this module free of DOM, Canvas, browser input and network APIs.
// The current simulation still lives in index.html and will be extracted incrementally.

export function stepSimulation(_state, _commands, _deltaSeconds) {
  throw new Error("Simulation is not implemented yet. See ARCHITECTURE.md.");
}
