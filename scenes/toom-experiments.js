import { createRandom, majorityStep, neighborhood, noiseStep, readMemory } from '../simulation.js';
import { mix, smooth } from './intro-scenes.js';

const WEST = -1;
const SMALL_SIZE = 8;
const MEDIUM_SIZE = 10;
const FIELD_SIZE = 36;
const SMALL_CYCLES = 64;
const SMALL_TICK = .32;
const FIELD_TICK = .095;
const SCREEN = { x: 960, y: 540, pitch: 104 };
const SPLIT = { x: 490, y: 540, pitch: 86 };
const MEDIUM = { x: 960, y: 540, pitch: 83 };
const FIELD = { x: 960, y: 423, pitch: 75, crop: 846 };

export const EXPERIMENT_DURATION = 92;
const SMALL_RUN = 3.5;
export const EXPERIMENT_TIMES = {
  smallRun: SMALL_RUN, smallStop: SMALL_RUN + SMALL_CYCLES * SMALL_TICK, fade: 26, shiftBack: 27.5, column: 31.4,
  enlarge: 37.5, segment: 42, field: 50, ramp: 53.6,
};

function cameraBetween(from, to, progress) {
  return { x: mix(from.x, to.x, progress), y: mix(from.y, to.y, progress), pitch: mix(from.pitch, to.pitch, progress) };
}

function cycleRun(size, count, dt, seed, probabilityAt) {
  let state = new Uint8Array(size ** 2);
  const rng = createRandom(seed);
  const measurements = [{ time: 0, count: 0 }];
  const cycles = Array.from({ length: count }, (_, i) => {
    const probability = probabilityAt(i);
    const before = state;
    const { state: corrected, changed } = majorityStep(before, size, WEST);
    const { state: after, flipped } = noiseStep(corrected, probability, rng);
    state = after;
    for (const [phase, grid] of [[.38, corrected], [.68, after]]) {
      measurements.push({ time: (i + phase) * dt, count: readMemory(grid).ones });
    }
    return {
      before, corrected, after, flipped, probability,
      repaired: changed.filter(index => corrected[index] === 0),
      spread: changed.filter(index => corrected[index] === 1),
    };
  });
  return { size, cycles, measurements, dt, duration: count * dt };
}

function sampledCycle(run, clock, placement, alpha = 1) {
  const time = Math.max(0, Math.min(run.duration, clock));
  const index = Math.min(run.cycles.length - 1, Math.floor(time / run.dt));
  const position = time / run.dt - index;
  const step = run.cycles[index];
  const state = position < .38 ? step.before : position < .68 ? step.corrected : step.after;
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
    if (position >= .68) flashes.push({ cells: step.flipped, kind: 'noise', intensity: 1 - smooth((position - .68) / .32) });
  }
  return {
    cycle: index, size: run.size, state, cue, vote, highlights, flashes,
    phase: placement === 'side' ? 'monitoring' : 'noise-ramp',
    monitor: { placement, alpha, time, probability: step.probability, count: readMemory(state).ones, measurements: run.measurements },
  };
}

function frameOf(state, size, camera, phase, extra = {}) {
  return { state, size, camera, phase, highlights: [], flashes: [], vote: null, ...extra };
}

export function createToomExperiments() {
  const T = EXPERIMENT_TIMES;
  const small = cycleRun(SMALL_SIZE, SMALL_CYCLES, SMALL_TICK, 86142, i => mix(.034, .057, i / (SMALL_CYCLES - 1)));
  // A fixed noisy trajectory that retains zero at first and later crosses the majority on this finite field.
  const field = cycleRun(FIELD_SIZE, 340, FIELD_TICK, 544, i => .028 + .092 * Math.min(1, i / 236));
  const column = new Uint8Array(SMALL_SIZE ** 2);
  const extended = new Uint8Array(MEDIUM_SIZE ** 2);
  for (let row = 0; row < SMALL_SIZE; row++) {
    column[row * SMALL_SIZE + 4] = 1;
    extended[(row + 1) * MEDIUM_SIZE + 5] = 1;
  }
  const segment = [{ state: extended, changed: [] }];
  for (let i = 0; i < SMALL_SIZE; i++) segment.push(majorityStep(segment.at(-1).state, MEDIUM_SIZE, WEST));

  const chapters = [
    [0, 'Installation du suivi'], [T.smallRun, 'Suivi du bruit sur 8 × 8'],
    [T.smallStop, 'Pause du suivi'], [T.column, 'Colonne de 1 sur le tore'],
    [T.enlarge, 'Agrandissement à 10 × 10'], [T.segment, 'Érosion du segment'],
    [T.field, 'Champ étendu'], [T.ramp, 'Montée du taux de défaillance'],
  ];
  const lastZeroMajority = field.measurements.findLastIndex(point => point.count * 2 <= FIELD_SIZE ** 2);
  const switchPoint = field.measurements[lastZeroMajority + 1];
  if (switchPoint) chapters.push([T.ramp + switchPoint.time, 'Bascule vers 1']);

  function sample(time) {
    if (time < T.fade) {
      const camera = cameraBetween(SCREEN, SPLIT, smooth(time / 2.8));
      const view = sampledCycle(small, time - T.smallRun, 'side', smooth((time - .65) / 2.15));
      return { ...view, camera, phase: time < T.smallRun ? 'monitor-in' : time >= T.smallStop ? 'monitor-hold' : view.phase };
    }
    if (time < T.column) {
      const alpha = 1 - smooth((time - T.fade) / (T.shiftBack - T.fade));
      const view = sampledCycle(small, small.duration, 'side', alpha);
      const camera = cameraBetween(SPLIT, SCREEN, smooth((time - T.shiftBack) / 2.6));
      return { ...view, camera, phase: 'recenter' };
    }
    if (time < T.enlarge) {
      const visible = Math.min(SMALL_SIZE, Math.floor((time - T.column) / .18) + 1);
      const state = column.map((bit, index) => Math.floor(index / SMALL_SIZE) < visible ? bit : 0);
      return frameOf(state, SMALL_SIZE, SCREEN, 'persistent-column');
    }
    if (time < T.segment) {
      const camera = { ...cameraBetween(SCREEN, MEDIUM, smooth((time - T.enlarge) / 2)),
        outerAlpha: smooth((time - T.enlarge) / .42) };
      return frameOf(extended, MEDIUM_SIZE, camera, 'resize');
    }
    if (time < T.field) {
      const clock = (time - T.segment) / .59;
      const cycle = Math.min(segment.length - 1, Math.floor(clock));
      const position = clock - cycle;
      const shot = segment[cycle];
      const next = segment[cycle + 1];
      const target = next?.changed[0];
      const cue = target !== undefined && position > .45 ? { rule: 'toom', target } : undefined;
      return frameOf(shot.state, MEDIUM_SIZE, MEDIUM, 'segment-erosion', {
        cycle, cue, vote: cue ? 0 : null, highlights: cue ? neighborhood(target, MEDIUM_SIZE, WEST) : [],
        flashes: shot.changed.length && position < .46 ?
          [{ cells: shot.changed, kind: 'correction', intensity: 1 - smooth(position / .46) }] : [],
      });
    }
    const u = smooth((time - T.field) / 3.05);
    const camera = { ...cameraBetween(MEDIUM, FIELD, u), crop: mix(1080, FIELD.crop, u), extent: mix(5, 20, u) };
    const view = sampledCycle(field, time - T.ramp, 'bottom', smooth((time - T.field - .55) / 2.2));
    return { ...view, camera, phase: time < T.ramp ? 'wide-grid' : time >= T.ramp + field.duration ? 'wide-hold' : view.phase };
  }

  return { chapters, sample };
}
