/** Pure synchronous Toom dynamics. Rendering never participates in the update. */
export function createRandom(seed = 20261209) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function neighborhood(index, size, horizontal = 1) {
  const row = Math.floor(index / size);
  const col = index % size;
  return [index, ((row + size - 1) % size) * size + col, row * size + (col + size + horizontal) % size];
}

export function majorityStep(state, size, horizontal = 1) {
  if (!Number.isInteger(size) || size < 2 || state.length !== size * size) throw new RangeError('Grille carrée attendue');
  const next = new Uint8Array(state.length);
  const changed = [];
  for (let i = 0; i < state.length; i++) {
    const [center, north, side] = neighborhood(i, size, horizontal);
    next[i] = state[center] + state[north] + state[side] >= 2 ? 1 : 0;
    if (next[i] !== state[i]) changed.push(i);
  }
  return { state: next, changed };
}

export function noiseStep(state, probability, random) {
  if (probability < 0 || probability > 1 || !Number.isFinite(probability)) throw new RangeError('Probabilité hors de [0,1]');
  const next = state.slice();
  const flipped = [];
  for (let i = 0; i < next.length; i++) {
    if (random() < probability) { next[i] ^= 1; flipped.push(i); }
  }
  return { state: next, flipped };
}

export function planCycle(state, size, probability, random) {
  const correction = majorityStep(state, size);
  const noise = noiseStep(correction.state, probability, random);
  return { before: state.slice(), corrected: correction.state, after: noise.state, changed: correction.changed, flipped: noise.flipped, probability };
}

export function readMemory(state, initialBit = 0) {
  const ones = state.reduce((sum, bit) => sum + bit, 0);
  const logical = ones * 2 === state.length ? null : Number(ones * 2 > state.length);
  return { ones, logical, errors: initialBit === 0 ? ones : state.length - ones };
}

/** Paint a square patch on the torus. Idempotent: dragging never toggles twice. */
export function paintPatch(state, size, index, radius = 1, bit = 1) {
  const row = Math.floor(index / size), col = index % size;
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      state[((row + dr + size) % size) * size + (col + dc + size) % size] = bit;
    }
  }
}
