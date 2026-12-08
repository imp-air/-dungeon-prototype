// Small deterministic PRNG for host-owned gameplay decisions.
// A session seed lets the host reproduce generation and random drops in tests/replays.
export function hashSeed(value) {
  const input = String(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function createSeededRandom(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError("Random seed must be an unsigned 32-bit integer");
  }

  let state = seed >>> 0;
  if (state === 0) state = 0x6d2b79f5;

  const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 0x100000000;
  };

  random.getState = () => state;
  random.setState = nextState => {
    if (!Number.isInteger(nextState) || nextState < 0 || nextState > 0xffffffff) {
      throw new RangeError("Random state must be an unsigned 32-bit integer");
    }
    state = nextState >>> 0;
    if (state === 0) state = 0x6d2b79f5;
  };
  return random;
}
