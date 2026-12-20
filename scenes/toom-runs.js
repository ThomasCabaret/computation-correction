import { createRandom, majorityStep, neighborhood, noiseStep, readMemory } from '../simulation.js';
import { smooth } from './intro-scenes.js';

const WEST = -1;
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
    measurements.push({ time: (i + .38) * dt, count: readMemory(corrected).ones },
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

export function sampledCycle(run, clock, placement, alpha = 1) {
  const time = Math.max(0, Math.min(run.duration, clock));
  const index = Math.min(run.cycles.length - 1, Math.floor(time / run.dt));
  const position = time / run.dt - index;
  const step = run.cycles[index];
  const state = position < .38 ? step.before : position < NOISE_PHASE ? step.corrected : step.after;
  const running = clock >= 0 && clock < run.duration;
  const flashes = [];
  let cue, highlights = [], vote = null;
  if (running) {
    if (placement === 'side' && position < .38 && step.repaired.length) {
      const target = step.repaired[index % step.repaired.length];
      highlights = neighborhood(target, run.size, WEST);
      cue = { rule: 'toom', target };
      if (position >= .17) vote = 0;
    }
    if (position >= .38 && position < .75) {
      const intensity = 1 - smooth((position - .38) / .37);
      flashes.push({ cells: step.repaired, kind: 'correction', intensity }, { cells: step.spread, kind: 'spread', intensity });
    }
    if (position >= NOISE_PHASE) flashes.push({ cells: step.flipped, kind: 'noise', intensity: 1 - smooth((position - NOISE_PHASE) / (1 - NOISE_PHASE)) });
  }
  return {
    cycle: index, size: run.size, state, cue, vote, highlights, flashes,
    phase: placement === 'side' ? 'monitoring' : 'noise-ramp',
    monitor: { placement, alpha, time, probability: step.probability, count: readMemory(state).ones, measurements: run.measurements },
  };
}
