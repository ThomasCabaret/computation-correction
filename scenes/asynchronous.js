import { AsyncAutomaton } from '../async-simulation.js';
import { createRandom } from '../simulation.js';
import { ecaStep } from '../volume-simulation.js';
import { film, mix, smooth } from './intro-scenes.js';

export const ASYNC_DURATION = 88;
export const ASYNC_WIDTH = 64;
export const ASYNC_RULE = 54;
const T = { transform: 10, modified: 11.7, previous: 14.7, clock: 17.4, board: 24, firstWake: 26.5, focus: 35.5, blocked: 39, shift: 44,
  read: 48, write: 52, pullback: 56.5, resume: 60, delay: 65, recover: 74, end: 84 };

// Absolute ages are recorded for the camera. AsyncAutomaton only uses its three local fields.
export function buildAsyncHistory({ width = ASYNC_WIDTH, seed = 12112, rule = ASYNC_RULE } = {}) {
  if (!Number.isInteger(width) || width < 3) throw new RangeError('Au moins trois colonnes sont requises.');
  const random = createRandom(seed);
  const initial = Uint8Array.from({ length: width }, () => Number(random() < 0.43));
  const automaton = new AsyncAutomaton({ initial, rule });
  const columns = Array.from(initial, bit => [{ time: 0, bit }]);
  const ages = new Uint16Array(width), events = [];
  const neighborsOf = index => [(index + width - 1) % width, (index + 1) % width];
  const center = Math.floor(width / 2);

  function attempt(time, index) {
    const row = ages[index], result = automaton.activate(index);
    const event = { time, row, ...result };
    if (result.accepted) {
      ages[index]++;
      columns[index].push({ time, bit: result.bit });
      event.reads = result.reads.map(read => ({ ...read, row }));
    }
    events.push(event);
    return event;
  }

  function wakeBetween(start, end, rate, slow = false) {
    let time = start;
    for (;;) {
      time += -Math.log(Math.max(1e-12, 1 - random())) / rate;
      if (time >= end) break;
      const index = Math.floor(random() * width);
      if (slow && index >= center - 2 && index <= center && random() < 0.92) continue;
      attempt(time, index);
    }
  }

  wakeBetween(T.firstWake, 29.5, 15);
  wakeBetween(29.5, T.focus, 66);
  if (ages.every(age => age === ages[center])) attempt(T.focus, center);

  // Use two adjacent cells already present on the uneven front. Prefer a memory
  // read whose value differs from the current value, so the distinction is visible.
  const candidates = Array.from(ages, (age, index) => {
    const neighbors = neighborsOf(index);
    const ahead = neighbors.filter(col => ages[col] > age);
    const reader = !neighbors.some(col => ages[col] < age) && ahead.length > 0;
    const different = ahead.find(col => automaton.cells[col].current !== automaton.cells[col].previous);
    return { index, ahead: different ?? ahead[0], reader, different: different !== undefined };
  }).filter(candidate => candidate.reader);
  const score = candidate => Math.abs(center - candidate.index) + (candidate.different ? 0 : width);
  const example = candidates.reduce((best, candidate) => score(candidate) < score(best) ? candidate : best);
  const blocked = attempt(T.blocked, example.ahead);
  const read = attempt(T.write, example.index);

  wakeBetween(T.resume, T.delay, 148);
  wakeBetween(T.delay, T.recover, 176, true);
  wakeBetween(T.recover, T.end, 198);
  return { initial, columns, events, blocked, read, width, rule };
}

function through(items, time) {
  let low = 0, high = items.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (items[mid].time <= time) low = mid + 1;
    else high = mid;
  }
  return low;
}

const chapters = [
  [0, 'La règle 54 en temps synchrone'], [T.transform, 'Ajouter une mémoire et une horloge'],
  [T.modified, 'La cellule modifiée'], [T.previous, 'Ajouter l’état précédent'], [T.clock, 'Ajouter la datation modulo 3'],
  [T.board, 'Des réveils indépendants'], [T.focus, 'Un réveil bloqué par un voisin en retard'],
  [T.shift, 'Lire la mémoire d’un voisin en avance'], [T.write, 'Avancer d’un pas logique'],
  [T.resume, 'Le front de mise à jour'], [T.delay, 'Un ralentissement local'], [T.recover, 'Le même calcul se poursuit'],
];

export function createAsynchronousScene() {
  const history = buildAsyncHistory(), synchronous = [history.initial];
  for (let i = 1; i < 32; i++) synchronous.push(ecaStep(synchronous.at(-1), ASYNC_RULE));
  const center = history.width / 2;
  const scene = film('asynchrone-2d', 'Un calcul sans horloge globale', ASYNC_DURATION, chapters, time => {
    if (time < T.transform) {
      const rows = Math.min(synchronous.length, 1 + Math.floor(time * 4.5));
      return { phase: 'synchronous', synchronous, rows, opacity: 1 - smooth((time - 9) / 1), cycle: rows - 1 };
    }
    if (time < T.board) {
      const local = time - T.transform;
      const age = 4;
      return { phase: 'transformation', current: synchronous[age][center], previous: synchronous[age - 1][center],
        clock: age % 3, modifiedOpacity: smooth((time - T.modified) / .85),
        previousOpacity: smooth((time - T.previous) / .55), clockOpacity: smooth((time - T.clock) / .65),
        opacity: smooth(local / .9) * (1 - smooth((time - 22.8) / 1.2)), cycle: age };
    }

    const columns = history.columns.map(column => column.slice(0, through(column, time)));
    const ages = columns.map(column => column.length - 1);
    const minAge = Math.min(...ages), maxAge = Math.max(...ages);
    const zoom = smooth((time - T.focus) / 2.7) * (1 - smooth((time - T.pullback) / 3.3));
    const move = smooth((time - T.shift) / 2.45);
    const focusColumn = mix(history.blocked.index, history.read.index, move);
    const focusRow = mix(history.blocked.row, history.read.row, move);
    const overviewSide = Math.min(24, 1536 / history.width, 760 / (maxAge + 1));
    const lastEvent = history.events[through(history.events, time) - 1];
    const wake = time < T.focus && lastEvent && time - lastEvent.time < .28
      ? { event: lastEvent, opacity: 1 - smooth((time - lastEvent.time) / .28) } : null;
    const blockedCue = smooth((time - 37.5) / .45) * (1 - smooth((time - T.shift) / .45));
    const readCue = smooth((time - 46.5) / .45) * (1 - smooth((time - T.pullback) / .8));
    const focus = blockedCue > 0 ? { event: history.blocked, opacity: blockedCue, explain: time >= T.blocked }
      : readCue > 0 ? { event: history.read, opacity: readCue, explain: time >= T.read } : null;
    return {
      phase: 'asynchronous', columns, ages, wake, focus, event: focus?.event ?? null, minAge, maxAge, cycle: minAge,
      opacity: smooth((time - T.board) / .85),
      view: { side: mix(overviewSide, 84, zoom), top: Math.max(0, focusRow - 3.15) * zoom,
        centerX: mix(center, focusColumn + .5, zoom) },
    };
  });
  return { ...scene, metadata: { rule: ASYNC_RULE, states: 12, clockModulus: 3 }, scientific: history };
}
