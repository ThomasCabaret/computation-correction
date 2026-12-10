import { createRandom } from '../simulation.js';
import { ecaStep } from '../volume-simulation.js';

export const BLOCK_SIZE = 4;
export const MACRO_RULE = 110;
export const MICRO_RADIUS = 7;
export const MICRO_PALETTE = ['#335a73', '#476179', '#2d6c78', '#e3bf84', '#f0d7aa', '#d9c99f'];

// A deliberately small illustrative CA, not Gács's error-correcting automaton.
// Six states = two logical families of three shades. In every 4-cell word the
// first shade is an address marker; the other three shades encode a 2-bit clock
// and a hidden bit. This distributes the control information spatially instead
// of secretly adding states to the advertised six-state alphabet.
const CLOCK_CODES = [0, 5, 3, 6, 7, 2, 4, 1];
const DECODE_CODES = Array.from({ length: 8 }, (_, code) => CLOCK_CODES.indexOf(code));

export function encodeMicroBlock(bit, phase, hidden) {
  const code = CLOCK_CODES[phase + 4 * hidden];
  return Uint8Array.from([0, ...[0, 1, 2].map(shift => 1 + ((code >> shift) & 1))], shade => bit * 3 + shade);
}

function readBlock(at, start) {
  const first = at(start), bit = Math.floor(first / 3);
  if (first % 3 !== 0) return null;
  let code = 0;
  for (let j = 1; j < 4; j++) {
    const state = at(start + j), shade = state % 3;
    if (shade === 0 || Math.floor(state / 3) !== bit) return null;
    code |= (shade - 1) << (j - 1);
  }
  const decoded = DECODE_CODES[code];
  return { bit, phase: decoded % 4, hidden: Math.floor(decoded / 4) };
}

export function encodeMicroLine(bits, hidden, phase = 0) {
  const row = new Uint8Array(bits.length * 4);
  for (let i = 0; i < bits.length; i++) row.set(encodeMicroBlock(bits[i], phase, hidden[i]), i * 4);
  return row;
}

// A synchronous, translation-invariant rule of radius 7. The rule only reads
// the current six-state row. Every fourth tick applies rule 110 to the payload;
// hidden rule 30 evolves every tick to make the visible small-scale texture busy.
export function microStep(row) {
  if (row.length < 12 || row.length % 4 !== 0) throw new RangeError('The periodic line must contain at least three 4-cell blocks');
  const next = new Uint8Array(row.length);
  for (let x = 0; x < row.length; x++) {
    const at = dx => row[(x + dx + row.length) % row.length];
    let offset = 0;
    while (offset < 4 && at(-offset) % 3 !== 0) offset++;
    if (offset === 4) { next[x] = row[x]; continue; }
    const center = readBlock(at, -offset);
    const left = readBlock(at, -offset - 4), right = readBlock(at, -offset + 4);
    if (!center || !left || !right || center.phase !== left.phase || center.phase !== right.phase) {
      // Extend the local rule to malformed neighbourhoods. No recovery claim is
      // made for them: this film illustrates encoding, not fault tolerance.
      next[x] = row[x]; continue;
    }
    const phase = (center.phase + 1) % 4;
    const bit = phase === 0 ? (MACRO_RULE >> (left.bit * 4 + center.bit * 2 + right.bit)) & 1 : center.bit;
    const hidden = (30 >> (left.hidden * 4 + center.hidden * 2 + right.hidden)) & 1;
    next[x] = encodeMicroBlock(bit, phase, hidden)[offset];
  }
  return next;
}

export function buildColonyHistory({ width = 40, generations = 24, seed = 12010 } = {}) {
  if (!Number.isInteger(width) || width < 3 || !Number.isInteger(generations) || generations < 1) throw new RangeError('Invalid colony dimensions');
  const initial = new Uint8Array(width);
  for (const fraction of [0.225, 0.6, 0.9]) initial[Math.min(width - 1, Math.floor(fraction * width))] = 1;
  const macro = [initial];
  for (let generation = 1; generation < generations; generation++) macro.push(ecaStep(macro.at(-1), MACRO_RULE));
  const random = createRandom(seed), hidden = Uint8Array.from(initial, () => Number(random() < 0.5));
  const micro = [encodeMicroLine(initial, hidden)];
  for (let tick = 1; tick < generations * BLOCK_SIZE; tick++) micro.push(microStep(micro.at(-1)));
  return { macro, micro, width, generations, seed, microWidth: width * BLOCK_SIZE, microHeight: micro.length };
}

const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;

export const colonyChapters = [
  [0, 'Un état microscopique'], [1, 'Les pas microscopiques'], [16, 'Prendre du recul'],
  [30, 'Un motif apparaît'], [42, 'Deux échelles d’espace et de temps'],
  [49, 'Les métatuiles de 4 × 4'], [56, 'Le calcul à grande échelle'],
].map(([time, title]) => ({ time, title }));

export function createColonyScene() {
  const history = buildColonyHistory();
  const center = [history.microWidth / 2, history.microHeight / 2];
  function sample(seconds) {
    const time = clamp(seconds, 0, 60);
    const chapter = colonyChapters.filter(item => item.time <= time).at(-1);
    // The viewer follows the microscopic clock, never an assembly of macrotiles.
    // Keep the new row in the lower part of the view as its history scrolls up,
    // then pull back while ticks continue. The six-state colours never change.
    const clock = clamp(1 + Math.max(0, time - 1) * 2.4, 1, history.microHeight);
    const visibleRows = Math.floor(clock + 1e-9);
    const reveal = ease((time - 16) / 26);
    const scale = Math.exp(Math.log(7.5) * (1 - reveal));
    const followingY = clock - 20 / scale;
    return { time, chapter: chapter.title, phase: time < 16 ? 'micro-evolution'
      : time < 42 ? 'emergence' : 'macro-discovery',
      history, visibleRows, blockGrid: ease((time - 42) / 7),
      view: { scale, center: [mix(94.6, center[0], reveal), mix(followingY, center[1], reveal)] },
      highlights: [], cycle: Math.floor((visibleRows - 1) / 4),
    };
  }
  return { id: 'colonies-2d', title: 'Métacellules · analogie 2D', duration: 60, fps: 60,
    chapters: colonyChapters, sample, metadata: { rule: MACRO_RULE, states: 6, blockSize: 4, radius: MICRO_RADIUS, analogy: true },
    scientific: history };
}
