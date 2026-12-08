// Fixed-step clock for deterministic, host-authoritative gameplay updates.
// Rendering may run at any frame rate; gameplay advances in constant-sized steps.
export function createFixedStepClock({ step = 1 / 30, maxFrameDelta = 0.1, maxSteps = 5 } = {}) {
  if (!Number.isFinite(step) || step <= 0) throw new RangeError("step must be greater than zero");
  if (!Number.isFinite(maxFrameDelta) || maxFrameDelta <= 0) throw new RangeError("maxFrameDelta must be greater than zero");
  if (!Number.isInteger(maxSteps) || maxSteps < 1) throw new RangeError("maxSteps must be a positive integer");

  let accumulator = 0;

  return {
    advance(frameDelta, update) {
      if (!Number.isFinite(frameDelta) || frameDelta < 0) throw new RangeError("frameDelta must be a non-negative finite number");
      if (typeof update !== "function") throw new TypeError("update callback is required");

      accumulator += Math.min(frameDelta, maxFrameDelta);
      let steps = 0;
      while (accumulator + 1e-12 >= step && steps < maxSteps) {
        update(step);
        accumulator -= step;
        steps++;
      }

      // Drop excess whole ticks after a long stall instead of entering a spiral of death.
      if (steps === maxSteps && accumulator >= step) accumulator %= step;
      return { steps, alpha: accumulator / step };
    },
    reset() {
      accumulator = 0;
    },
    get alpha() {
      return accumulator / step;
    },
  };
}
