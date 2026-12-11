import { AsyncAutomaton } from '../async-simulation.js';
import { createRandom } from '../simulation.js';

export const ASYNC_DURATION = 60;
export const ASYNC_WIDTH = 64;
export const ASYNC_RULE = 54;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };

// Rendering records observations only. The transition rule reads no history.
export function buildAsyncHistory({ width = ASYNC_WIDTH, seed = 12112, rule = ASYNC_RULE } = {}) {
  if (!Number.isInteger(width) || width < 3) throw new RangeError('Au moins trois colonnes sont requises.');
  const random = createRandom(seed);
  const initial = Uint8Array.from({ length: width }, () => Number(random() < 0.43));
  const automaton = new AsyncAutomaton({ initial, rule });
  const columns = Array.from(initial, bit => [{ time: 0, bit }]);
  const ages = new Uint16Array(width), events = [];
  function attempt(time, index) {
    const row = ages[index], result = automaton.activate(index);
    const event = { time, row, ...result };
    if (result.accepted) {
      ages[index]++;
      columns[index].push({ time, bit: result.bit });
      event.reads = result.reads.map(read => ({ ...read, row }));
    }
    events.push(event);
  }
  const center = Math.floor(width / 2);
  // First show an advance, a blocked attempt, the previous-state reads of its
  // neighbours, then a second advance. These are ordinary local activations.
  for (const [time, index] of [[2.5, center], [4.5, center], [6.5, center - 1], [8.5, center + 1], [10.5, center]]) attempt(time, index);
  let time = 12;
  while (time < 55) {
    const rate = time < 18 ? 22 : 190;
    time += -Math.log(Math.max(1e-12, 1 - random())) / rate;
    if (time >= 55) break;
    const index = Math.floor(random() * width);
    // A temporary slow region makes the local waiting wave visible. No global
    // barrier or row completion is used, and it resumes before the film ends.
    if (time > 24 && time < 34 && index >= center - 2 && index <= center && random() < 0.92) continue;
    attempt(time, index);
  }
  return { initial, columns, events, width, rule };
}

function through(items, time) {
  let low = 0, high = items.length;
  while (low < high) { const mid = (low + high) >>> 1; if (items[mid].time <= time) low = mid + 1; else high = mid; }
  return low;
}
export const asynchronousChapters = [
  [0, 'Un même état initial'], [2.5, 'Une cellule avance'], [4.5, 'Attendre les voisins'],
  [6.5, 'Lire leur mémoire précédente'], [12, 'Des activations indépendantes'],
  [24, 'Un ralentissement local'], [34, 'Le calcul continue'], [48, 'Le même calcul, sans horloge globale'],
].map(([time, title]) => ({ time, title }));

export function createAsynchronousScene() {
  const history = buildAsyncHistory();
  function sample(seconds) {
    const time = clamp(seconds, 0, ASYNC_DURATION);
    const columns = history.columns.map(column => column.slice(0, through(column, time)));
    const ages = columns.map(column => column.length - 1);
    const eventIndex = through(history.events, time) - 1;
    const lastEvent = history.events[eventIndex];
    // Large, slow neighbourhood demonstration, then the whole 64-column line.
    const pullback = ease((time - 11.5) / 8.5);
    const zoom = ease((time - 0.8) / 1.4) * (1 - pullback);
    const side = 24 + 60 * zoom;
    const maxAge = Math.max(...ages), minAge = Math.min(...ages);
    const endView = ease((time - 47) / 10);
    const fitSide = Math.min(24, 1536 / history.width, 864 / (maxAge + 1));
    const size = side + (fitSide - side) * endView;
    const followingTop = Math.max(0, maxAge + 2 - 864 / size);
    const top = followingTop * (1 - endView);
    // Keep individual input/output cues during the slow explanation only.
    const event = time < 12 && lastEvent && time - lastEvent.time < 1.8 ? lastEvent : null;
    return { time, phase: time < 12 ? 'local-mechanism' : time < 34 ? 'asynchronous-front' : 'same-computation',
      chapter: asynchronousChapters.filter(chapter => chapter.time <= time).at(-1).title,
      history, columns, ages, event, cycle: minAge, highlights: [],
      view: { side: size, top, centerX: history.width / 2 + 0.5 * zoom },
      minAge, maxAge,
    };
  }
  return { id: 'asynchrone-2d', title: 'Un calcul sans horloge globale', duration: ASYNC_DURATION, fps: 60,
    chapters: asynchronousChapters, sample, metadata: { rule: ASYNC_RULE, states: 12, clockModulus: 3 }, scientific: history };
}
