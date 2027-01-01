import { createRandom, majorityStep, neighborhood } from '../simulation.js';
import { film, smooth } from './intro-scenes.js';
import { createToomExperiments, EXPERIMENT_DURATION } from './toom-experiments.js';
import { COMPARISON_DURATION, createToomComparison } from './toom-comparison.js';

export const TOOM_SIZE = 8;
export const WRAP_START = 23.52;
export const WRAP_DURATION = 9.48;
export const OPENING_DURATION = 112 + WRAP_DURATION;
export const COMPARISON_START = OPENING_DURATION + EXPERIMENT_DURATION;
const COUNT = TOOM_SIZE ** 2;
const CELLS = Array.from({ length: COUNT }, (_, index) => index);
const WEST = -1;
const CLOCKWISE_SQUARE = [27, 28, 36, 35];
const FOCAL_FAULT = 28;
const BLOB = [
  '00000000',
  '00011000',
  '00111100',
  '01111110',
  '01111100',
  '00111100',
  '00010000',
  '00000000',
].join('');

function inputs(index, rule) {
  const [center, north, west] = neighborhood(index, TOOM_SIZE, WEST);
  if (rule === 'toom') return [center, north, west];
  const [, , east] = neighborhood(index, TOOM_SIZE);
  return [center, north, east, (index + TOOM_SIZE) % COUNT, west];
}

function verdict(state, members) {
  return Number(members.filter(index => state[index] === 1).length * 2 > members.length);
}

export function createToomPartOne() {
  let state = new Int8Array(COUNT).fill(-1);
  const random = createRandom(509721);
  const snapshots = [{ at: 0, state }];
  const marks = [], cues = [];

  function write(at, cells, value, kind, duration) {
    state = state.slice();
    for (const index of cells) state[index] = typeof value === 'number' ? value : value[index];
    snapshots.push({ at, state });
    if (kind) marks.push({ at, cells, kind, duration });
  }

  function wave(at, values) {
    for (let diagonal = 0; diagonal <= 2 * (TOOM_SIZE - 1); diagonal++) {
      const cells = CELLS.filter(index => Math.floor(index / TOOM_SIZE) + index % TOOM_SIZE === diagonal);
      write(at + diagonal * .084, cells, values, 'wave', .34);
    }
  }

  function noise(at, cells) {
    write(at, cells, 1, 'noise', .68);
  }

  // Keep the first teaching example isolated. The seed fixes the rest for editing.
  const firstCross = inputs(FOCAL_FAULT, 'cross');
  function isolatedFault(at) {
    const candidates = CELLS.filter(index => !firstCross.includes(index) &&
      inputs(index, 'cross').every(member => state[member] === 0));
    noise(at, [candidates[Math.floor(random() * candidates.length)]]);
  }

  function lecture(start, voteAt, end, target, rule, { changeAt = null, emphasis = 'tint' } = {}) {
    cues.push({ start, voteAt, end, target, rule, changeAt, emphasis, members: inputs(target, rule) });
  }

  function correct(at, target, rule, duration = .62) {
    const value = verdict(state, inputs(target, rule));
    write(at, [target], value, 'correction', duration);
  }

  wave(2.4, CELLS.map(() => Number(random() < .5)));
  wave(7, 0);

  for (const time of [11, 12.15, 13.35]) isolatedFault(time);
  noise(14.55, [FOCAL_FAULT]);
  for (const time of [15.75, 17.1, 18.15, 19.1]) isolatedFault(time);

  lecture(20, 23, 29.15, FOCAL_FAULT, 'cross', { changeAt: 26, emphasis: 'isolated' });
  correct(26, FOCAL_FAULT, 'cross');

  let nextStart = 29.7;
  for (const target of CELLS.filter(index => state[index] === 1)) {
    const duration = Math.max(.58, 1.05 - (nextStart - 29.7) * .075);
    const changeAt = nextStart + duration * .61;
    lecture(nextStart, nextStart + duration * .3, nextStart + duration, target, 'cross', { changeAt });
    correct(changeAt, target, 'cross', duration * .38);
    nextStart += duration;
  }

  for (const [i, index] of [28, 35, 36, 27].entries()) noise(39.2 + i * .58, [index]);
  for (const [i, index] of CLOCKWISE_SQUARE.entries()) {
    const start = 44 + i * 3.8;
    lecture(start, start + 1.25, start + 3.55, index, 'cross', { emphasis: 'outline' });
  }

  // Present the two cells on the second erosion front one after the other.
  // Both would change during the same synchronous step.
  for (const [start, voteAt, changeAt, end, target] of [
    [61, 63.1, 65.2, 67, 27],
    [67.2, 68.3, 69.55, 71.2, 28],
    [71.4, 72.5, 73.75, 75.4, 35],
    [75.6, 76.8, 78.1, 80.4, 36],
  ]) {
    lecture(start, voteAt, end, target, 'toom', { changeAt, emphasis: 'outline' });
    correct(changeAt, target, 'toom');
  }

  const blob = CELLS.filter(index => BLOB[index] === '1');
  const orderedBlob = blob.sort((a, b) => (Math.floor(a / TOOM_SIZE) + a % TOOM_SIZE) -
    (Math.floor(b / TOOM_SIZE) + b % TOOM_SIZE));
  for (let i = 0; i < orderedBlob.length; i += 5) noise(83.25 + i * .028, orderedBlob.slice(i, i + 5));

  let erosionAt = 89;
  let firstErosion, restoredAt;
  for (let step = 0; step < 2 * TOOM_SIZE && state.includes(1); step++) {
    const next = majorityStep(state, TOOM_SIZE, WEST);
    const spread = next.changed.filter(index => next.state[index] === 1);
    const repaired = next.changed.filter(index => next.state[index] === 0);
    if (spread.length) {
      lecture(erosionAt - 1.55, erosionAt - .83, erosionAt + 1.05, spread[0], 'toom', { changeAt: erosionAt });
      marks.push({ at: erosionAt, cells: spread, kind: 'spread', duration: 1.04 });
    } else {
      firstErosion ??= erosionAt - .42;
      if (repaired.length) {
        lecture(erosionAt - .42, erosionAt - .25, erosionAt + .39, repaired[0], 'toom', { changeAt: erosionAt });
      }
    }
    write(erosionAt, next.changed, next.state);
    marks.push({ at: erosionAt, cells: repaired, kind: 'correction', duration: .45 });
    restoredAt = erosionAt + .55;
    erosionAt += spread.length ? 2.85 : 1.1;
  }
  if (state.includes(1)) throw new Error('Le défaut de démonstration doit s’éroder entièrement.');

  const experiments = createToomExperiments();
  const comparison = createToomComparison(experiments.sample(EXPERIMENT_DURATION));
  const openingChapters = [
    [0, 'Grille vide'], [2.4, 'Remplissage'], [7, 'Initialisation à zéro'], [11, 'Perturbations'],
    [20, 'Voisinage en croix'], [29.7, 'Corrections en série'], [41.65, 'Carré stable'],
    [44, 'Les quatre votes du carré'], [61, 'Règle de Toom'], [83.25, 'Défaut irrégulier'],
    [87.45, 'Propagation par le vote majoritaire'], [firstErosion, 'Érosion du défaut'],
    [restoredAt, 'Grille restaurée'],
  ].map(([at, title]) => [at < WRAP_START ? at : at + WRAP_DURATION, title]);
  const chapters = [
    ...openingChapters,
    [WRAP_START, 'Les bords de la grille modulo'],
    [WRAP_START + WRAP_DURATION, 'Retour au vote en croix'],
    ...experiments.chapters.map(([at, title]) => [OPENING_DURATION + at, title]),
    ...comparison.chapters.map(([at, title]) => [COMPARISON_START + at, title]),
  ].sort(([left], [right]) => left - right);

  function openingFrame(time) {
    const cycle = snapshots.findLastIndex(snapshot => snapshot.at <= time);
    const cells = snapshots[cycle].state;
    const cue = cues.find(({ start, end }) => start <= time && time < end);
    const applied = cue && cue.changeAt !== null && time >= cue.changeAt;
    const vote = cue && !applied && time >= cue.voteAt ? verdict(cells, cue.members) : null;
    const highlights = cue && !applied ? cue.members : [];
    const flashes = marks.flatMap(({ at, cells, kind, duration }) => {
      const progress = (time - at) / duration;
      return progress >= 0 && progress < 1 ? [{ cells, kind, intensity: 1 - smooth(progress) }] : [];
    });
    return {
      cycle, state: cells, cue, vote, highlights, flashes,
      phase: applied ? 'correction' : cue ? (vote === null ? 'neighbors' : 'vote') : 'grid',
    };
  }

  const wrapFrame = openingFrame(WRAP_START);
  return film('toom-partie-1', 'Mémoire de Toom · Partie 1', COMPARISON_START + COMPARISON_DURATION, chapters, time => {
    if (time >= COMPARISON_START) return comparison.sample(time - COMPARISON_START);
    if (time >= OPENING_DURATION) return experiments.sample(time - OPENING_DURATION);
    if (time < WRAP_START) return openingFrame(time);
    if (time < WRAP_START + WRAP_DURATION) return { ...wrapFrame, wrap: time - WRAP_START };
    return openingFrame(time - WRAP_DURATION);
  });
}
