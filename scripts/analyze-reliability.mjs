import { createRandom, planCycle, readMemory } from '../simulation.js';
import { VolumeSimulation, ecaStep } from '../volume-simulation.js';
import { mkdir, writeFile } from 'node:fs/promises';

const trials = Number(process.env.TRIALS || 12);
const horizon = Number(process.env.HORIZON || 1500);
function memoryFailure(seed, probability) {
  let state = new Uint8Array(64);
  const random = createRandom(seed);
  for (let t = 1; t <= horizon; t++) {
    state = planCycle(state, 8, probability, random).after;
    if (readMemory(state).logical !== 0) return t;
  }
  return null;
}
function volumeFailure(seed, probability, compute) {
  const model = new VolumeSimulation({ seed });
  for (let t = 1; t <= horizon; t++) {
    model.step(probability, compute);
    const latest = model.history.at(-1);
    if (latest.decoded.some((bit, i) => bit !== latest.ideal[i])) return t;
  }
  return null;
}
function summarize(times) {
  const failures = times.filter(t => t !== null).sort((a, b) => a - b);
  return { firstFailureCycles: times, failures: failures.length, rightCensored: trials - failures.length,
    empiricalMedian: failures.length >= Math.ceil(trials / 2) ? failures[Math.ceil(trials / 2) - 1] : null };
}
const output = { trials, horizon, seedStart: 20261209, criterion: 'First cycle with an incorrect decoded bit or a majority tie; any of 48 bits for volume cases.', cases: [] };
for (const probability of [0.036, 0.08]) {
  for (const kind of ['single-memory', '48-memories-without-computation', '48-bits-rule54']) {
    const times = [];
    for (let i = 0; i < trials; i++) {
      const seed = output.seedStart + i;
      times.push(kind === 'single-memory' ? memoryFailure(seed, probability) : volumeFailure(seed, probability, kind === '48-bits-rule54'));
    }
    const result = { probability, kind, ...summarize(times) };
    output.cases.push(result);
    console.log(JSON.stringify(result));
  }
}

// Reproduce a particular trajectory and distinguish widespread divergence from 100% wrong bits.
const model = new VolumeSimulation();
let firstFailure = null, peakWrongBits = 0;
for (let t = 1; t <= 500; t++) {
  model.step(0.036);
  const errors = model.measure().logicalErrors;
  if (errors && firstFailure === null) firstFailure = t;
  peakWrongBits = Math.max(peakWrongBits, errors);
}
output.exampleTrajectory = { seed: 20261209, probability: 0.036, cycles: 500, firstFailure, peakWrongBits, finalWrongBits: model.measure().logicalErrors };

// Counterexample to the claim that every logical error necessarily persists forever.
const rejoining = new VolumeSimulation({ seed: 1 });
let ideal = rejoining.reference.slice(), perturbed = ideal.slice();
perturbed[12] ^= 1;
for (let t = 1; t <= 100; t++) {
  ideal = ecaStep(ideal, 54); perturbed = ecaStep(perturbed, 54);
  if (ideal.every((bit, i) => bit === perturbed[i])) { output.logicalRejoinExample = { rule: 54, seed: 1, flippedPlane: 12, rejoinsAfter: t, noise: 0 }; break; }
}
await mkdir('output/analysis', { recursive: true });
await writeFile('output/analysis/reliability.json', JSON.stringify(output, null, 2) + '\n');
console.log(JSON.stringify({ exampleTrajectory: output.exampleTrajectory, logicalRejoinExample: output.logicalRejoinExample }));
