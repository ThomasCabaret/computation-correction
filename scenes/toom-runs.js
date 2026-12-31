import { createRandom, majorityStep, neighborhood, noiseStep, readMemory } from '../simulation.js';
import { smooth } from './intro-scenes.js';

const WEST = -1;
const CORRECTION_PHASE = .38;
const NOISE_PHASE = .68;

export function cycleRun(size, count, dt, seed, probabilityAt) {
  let state = new Uint8Array(size ** 2);
  const rng = createRandom(seed);
  const measurements = [{ time: 0, count: 0 }];
  const cycles = Array.from({ length: count }, (_, i) => {
    const probability = probabilityAt(i);
    const before = state;
    const { state: corrected, changed } = majorityStep(before, size, WEST);
    const { state: after, flipped } = noiseStep(corrected, probability, rng);
    state = after;
    const countAfter = readMemory(after).ones;
    measurements.push({ time: (i + CORRECTION_PHASE) * dt, count: readMemory(corrected).ones },
      { time: (i + NOISE_PHASE) * dt, count: countAfter });
    return {
      before, corrected, after, flipped, probability, countAfter,
      repaired: changed.filter(index => corrected[index] === 0),
      spread: changed.filter(index => corrected[index] === 1),
    };
  });
  return { size, cycles, measurements, dt, duration: count * dt };
}

export function sustainedSwitch(run, length = 6) {
  let streak = 0;
  for (const [index, cycle] of run.cycles.entries()) {
    streak = cycle.countAfter * 2 > run.size ** 2 ? streak + 1 : 0;
    if (streak === length) return (index - length + 1 + NOISE_PHASE) * run.dt;
  }
  return null;
}

export function sampledCycle(run, clock, placement, { alpha = 1, lossAt = null } = {}) {
  const stopped = lossAt !== null && clock + 1e-9 >= lossAt;
  const time = Math.max(0, Math.min(run.duration, stopped ? lossAt : clock));
  const index = Math.min(run.cycles.length - 1, Math.floor(time / run.dt));
  const position = time / run.dt - index;
  const corrected = time >= (index + CORRECTION_PHASE) * run.dt;
  const disturbed = time >= (index + NOISE_PHASE) * run.dt;
  const step = run.cycles[index];
  const state = disturbed ? step.after : corrected ? step.corrected : step.before;
  const running = !stopped && clock >= 0 && clock < run.duration;
  const flashes = [];
  let cue, highlights = [], vote = null;
  if (running) {
    if (placement === 'side' && !corrected && step.repaired.length) {
      const target = step.repaired[index % step.repaired.length];
      highlights = neighborhood(target, run.size, WEST);
      cue = { rule: 'toom', target };
      if (position >= .17) vote = 0;
    }
    if (corrected && position < .75) {
      const intensity = 1 - smooth((position - CORRECTION_PHASE) / (.75 - CORRECTION_PHASE));
      flashes.push({ cells: step.repaired, kind: 'correction', intensity }, { cells: step.spread, kind: 'spread', intensity });
    }
    if (disturbed) flashes.push({ cells: step.flipped, kind: 'noise', intensity: 1 - smooth((position - NOISE_PHASE) / (1 - NOISE_PHASE)) });
  }
  const { ones, logical } = readMemory(state);
  return {
    cycle: index, size: run.size, state, cue, vote, highlights, flashes, stopped,
    phase: placement === 'side' ? 'monitoring' : 'noise-ramp',
    monitor: { placement, alpha, time, probability: step.probability, count: ones, logical, lossAt, measurements: run.measurements },
  };
}
