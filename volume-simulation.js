import { createRandom, majorityStep, noiseStep, paintPatch } from './simulation.js';

/** Wolfram convention: bits of the rule are indexed by 4*left + 2*self + right. */
export function ecaStep(line, rule) {
  const next = new Uint8Array(line.length);
  for (let x = 0; x < line.length; x++) {
    const code = 4 * line[(x + line.length - 1) % line.length] + 2 * line[x] + line[(x + 1) % line.length];
    next[x] = (rule >>> code) & 1;
  }
  return next;
}

export function calculateVolume(state, length, area, rule) {
  const calculated = new Uint8Array(state.length);
  for (let x = 0; x < length; x++) {
    const left = ((x + length - 1) % length) * area;
    const center = x * area, right = ((x + 1) % length) * area;
    for (let i = 0; i < area; i++) {
      const code = 4 * state[left + i] + 2 * state[center + i] + state[right + i];
      calculated[center + i] = (rule >>> code) & 1;
    }
  }
  return calculated;
}

export class VolumeSimulation {
  constructor({ length = 48, size = 8, rule = 54, seed = 20261209, pattern = 'mixed' } = {}) {
    this.length = length; this.size = size; this.area = size * size;
    this.rule = rule; this.seed = seed; this.pattern = pattern;
    this.reset();
  }

  reset() {
    const initialRandom = createRandom(this.seed ^ 0x1234abcd);
    this.random = createRandom(this.seed);
    this.reference = new Uint8Array(this.length);
    for (let x = 0; x < this.length; x++) {
      this.reference[x] = this.pattern === 'single' ? Number(x === Math.floor(this.length / 2))
        : this.pattern === 'pulses' ? Number(x % 9 === 3) : Number(initialRandom() < 0.4);
    }
    this.state = new Uint8Array(this.length * this.area);
    for (let x = 0; x < this.length; x++) this.state.fill(this.reference[x], x * this.area, (x + 1) * this.area);
    this.cycle = 0; this.generation = 0; this.history = [];
    this.record();
  }

  step(probability = 0.003, compute = true) {
    const before = this.state;
    const referenceBefore = this.reference;
    const corrected = new Uint8Array(this.state.length);
    for (let x = 0; x < this.length; x++) {
      const start = x * this.area;
      corrected.set(majorityStep(this.state.subarray(start, start + this.area), this.size).state, start);
    }
    let calculated = corrected;
    if (compute) {
      calculated = calculateVolume(corrected, this.length, this.area, this.rule);
      // Observation-only reference: never used to repair or evolve physical cells.
      this.reference = ecaStep(this.reference, this.rule);
      this.generation++;
    }
    const noise = noiseStep(calculated, probability, this.random);
    this.state = noise.state;
    this.cycle++;
    this.record();
    // Optional observation for a scripted scene; callers can ignore this return.
    return { before, corrected, calculated, after: this.state, flipped: noise.flipped,
      referenceBefore, referenceAfter: this.reference, probability };
  }

  decode() {
    const logical = new Int8Array(this.length);
    for (let x = 0; x < this.length; x++) {
      let ones = 0;
      for (let i = 0; i < this.area; i++) ones += this.state[x * this.area + i];
      logical[x] = ones * 2 === this.area ? -1 : Number(ones * 2 > this.area);
    }
    return logical;
  }

  measure() {
    let physicalErrors = 0;
    const errorIndices = [];
    for (let x = 0; x < this.length; x++) for (let i = 0; i < this.area; i++) {
      const index = x * this.area + i;
      if (this.state[index] !== this.reference[x]) { physicalErrors++; errorIndices.push(index); }
    }
    const decoded = this.decode();
    let logicalErrors = 0;
    for (let x = 0; x < this.length; x++) if (decoded[x] !== this.reference[x]) logicalErrors++;
    return { physicalErrors, logicalErrors, errorIndices, decoded };
  }

  record() {
    this.history.push({ cycle: this.cycle, generation: this.generation, ideal: this.reference.slice(), decoded: this.decode() });
    if (this.history.length > 144) this.history.shift();
  }

  paint(plane, index, radius = 1) {
    const slice = this.state.subarray(plane * this.area, (plane + 1) * this.area);
    // Controlled disturbance only; the update rule itself never sees the reference.
    paintPatch(slice, this.size, index, radius, 1 - this.reference[plane]);
    this.refreshCurrentRecord();
  }

  flipPlane(plane) {
    for (let i = 0; i < this.area; i++) this.state[plane * this.area + i] ^= 1;
    this.refreshCurrentRecord();
  }

  refreshCurrentRecord() {
    this.history[this.history.length - 1] = { cycle: this.cycle, generation: this.generation, ideal: this.reference.slice(), decoded: this.decode() };
  }
}
