import { createRandom } from '../simulation.js';
import { film, mix, smooth } from './intro-scenes.js';
import { buildRecursiveHierarchy, EMULATOR_LEVELS, RECURSIVE_BLOCK, recursiveShade } from './recursive-colonies.js';

export const PROGRAMMABLE_DURATION = 166;
export const TARGET_RULE = 90;
export const BLOCK = 4;
export const ENCODING_GROUPS = 8;
export const MICRO_COLORS = ['#315b7e', '#49648f', '#227e81', '#5b5688',
  '#d5a649', '#f2d394', '#d98265', '#edb998'];
export const LOGICAL_COLORS = ['#365a78', '#efc77a'];
export const ROW_TOP = 126;
const VIEW_BOTTOM = 966;

// The rule table is stored in each cell. Signals cross the four-cell distance
// to the corresponding cells in neighbouring blocks in four nearest-neighbour ticks.
const pack = (slot, phase, bit, rule, texture, left, right) =>
  slot | (phase << 2) | (bit << 4) | (rule << 5) | (texture << 13) | (left << 15) | (right << 16);
const bitOf = state => (state >> 4) & 1;
const phaseOf = state => (state >> 2) & 3;
const ruleOf = state => (state >> 5) & 255;
const textureOf = state => (state >> 13) & 3;

export function colorOf(state) {
  const bit = bitOf(state), slot = state & 3;
  const controlSlot = slot === ((phaseOf(state) + bit) & 3);
  const chunk = (ruleOf(state) >> (2 * slot)) & 3;
  return 4 * (bit ^ Number(controlSlot)) + ((chunk + textureOf(state)) & 3);
}

function encodeLine(bits, rule, random) {
  return Uint32Array.from({ length: bits.length * BLOCK }, (_, i) => {
    const bit = bits[Math.floor(i / BLOCK)];
    return pack(i % BLOCK, 0, bit, rule, Math.floor(4 * random()), bit, bit);
  });
}

// The same radius-one rule handles both parts of the film.
export function programmableStep(row) {
  return row.map((state, x) => {
    const left = row[(x + row.length - 1) % row.length], right = row[(x + 1) % row.length];
    const slot = state & 3, phase = (phaseOf(state) + 1) & 3;
    const rule = ruleOf(state);
    let bit = bitOf(state), fromLeft = (left >> 15) & 1, fromRight = (right >> 16) & 1;
    if (phase === 0) {
      bit = (rule >> (4 * fromLeft + 2 * bit + fromRight)) & 1;
      fromLeft = fromRight = bit;
    }
    const texture = ((textureOf(left) ^ (2 * textureOf(state))) + 3 * textureOf(right) + phase + 1) & 3;
    return pack(slot, phase, bit, rule, texture, fromLeft, fromRight);
  });
}

export function buildProgramHistory(initial, rule, generations, seed = 8910) {
  const micro = [encodeLine(initial, rule, createRandom(seed))], logical = [];
  for (let tick = 1; tick < generations * BLOCK; tick++) micro.push(programmableStep(micro.at(-1)));
  for (let tick = 0; tick < micro.length; tick += BLOCK) {
    logical.push(Uint8Array.from({ length: initial.length }, (_, i) => bitOf(micro[tick][i * BLOCK])));
  }
  return { initial, rule, micro, logical };
}

const T = { rewind: 11, empty: 14, card: 15.4, route: 18.3, encode: 20.7,
  fade: 26.5, rise: 28.5, run: 32, pullBack: 40, grid: 55, read: 62, return: 70,
  selfCard: 72, selfSwap: 76, selfWrite: 78, selfFade: 82, selfLift: 83.5, selfRun: 87, comparison: 131, summary: 148 };
const ZOOM_PERIOD = 10;
const TERMINAL = T.selfRun + EMULATOR_LEVELS * ZOOM_PERIOD;
const ENCODING_ORDER = [0, 7, 2, 5, 1, 6, 3, 4];
const fanAt = (time, start) => Array.from({ length: ENCODING_GROUPS }, (_, index) =>
  smooth((time - start - ENCODING_ORDER.indexOf(index) * .37) / .86));

const chapters = [
  [0, 'Un automate 1D à beaucoup d’états'], [T.rewind, 'Revenir à la première rangée'],
  [T.card, 'La règle et l’état initial'], [T.encode, 'Encoder le programme sur la bande'],
  [T.rise, 'La première rangée programmée'], [T.run, 'Le calcul microscopique'],
  [T.pullBack, 'Prendre du recul'], [T.read, 'Retrouver la règle 90'],
  [T.selfCard, 'Reprendre la bande encodée'], [T.selfSwap, 'Programmer l’auto-émulation'],
  ...Array.from({ length: EMULATOR_LEVELS }, (_, level) => [
    T.selfRun + level * ZOOM_PERIOD, `Émulation imbriquée · niveau ${level + 1}`,
  ]),
  [TERMINAL, 'La règle 90 au bout de la hiérarchie'],
  [T.comparison, 'La fiabilité à deux échelles'], [T.summary, 'Programmer la profondeur d’émulation'],
];

const COMPARISON_LEVEL = EMULATOR_LEVELS - 2;
const COMPARISON_PERIOD = 2.25;

function reliabilityExample(hierarchy) {
  const width = 8, height = 5, block = RECURSIVE_BLOCK;
  const cells = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const column = x - width / 2;
    const state = hierarchy.stateAt(COMPARISON_LEVEL + 1, column, y);
    const shade = recursiveShade(column, y);
    const tile = Array.from({ length: block }, (_, dy) => Uint8Array.from({ length: block }, (_, dx) => {
      const u = column * block + dx, v = y * block + dy;
      const child = hierarchy.stateAt(COMPARISON_LEVEL, u, v);
      return 2 * child + (child === state ? shade : recursiveShade(u, v));
    }));
    return { color: 2 * state + shade, tile };
  }));
  // These values label the illustration. They are not measurements of the tiles.
  return { cells, width, height, directRate: .04, macroRate: .03, focusColumn: 5 };
}

export function createProgrammableScene() {
  const random = createRandom(56401);
  const opening = [Uint32Array.from({ length: 72 }, () => Math.floor(random() * 2 ** 17))];
  for (let i = 1; i < 46; i++) opening.push(programmableStep(opening.at(-1)));
  const examples = [7, 18, 30, 52, 61, 23, 66, 42, 12].map(x => ({
    inputs: opening[0].slice(x - 1, x + 2), output: opening[1][x],
  }));
  const initial = new Uint8Array(48);
  initial[initial.length / 2] = 1;
  const history = buildProgramHistory(initial, TARGET_RULE, 24);
  const codedRow = history.micro[0];
  const hierarchy = buildRecursiveHierarchy({ terminalRule: TARGET_RULE, active: [0] });
  const midpoint = codedRow.length / 2;
  const selfTape = Uint8Array.from(codedRow, (_, x) => {
    const column = x - midpoint;
    return 2 * hierarchy.stateAt(0, column, 0) + recursiveShade(column, 0);
  });
  const reliability = reliabilityExample(hierarchy);
  const scene = film('automate-programmable', 'Programmer un automate', PROGRAMMABLE_DURATION, chapters, time => {
    if (time < T.empty) {
      const rewind = smooth((time - T.rewind) / 2.75);
      return { phase: time < T.rewind ? 'free-evolution' : 'rewind', opening, examples,
        rows: Math.max(1, Math.floor(Math.min(46, 1 + time * 4.2) * (1 - rewind))),
        openingOpacity: 1 - smooth((time - 13.55) / .45), cycle: 0 };
    }
    if (time < T.run) {
      const lift = smooth((time - T.rise) / (T.run - T.rise));
      return { phase: time < T.encode ? 'empty-tape' : time < T.rise ? 'encoding' : 'raising-tape',
        initial, codedRow, rows: 1, tapeOpacity: smooth((time - T.empty) / .45),
        cardOpacity: smooth((time - T.card) / .65) * (1 - smooth((time - T.fade) / 1.65)),
        routeProgress: smooth((time - T.route) / 1.65), lift,
        tape: { y: mix(755, ROW_TOP, lift), side: mix(8.5, 24, lift) }, cycle: 0,
        fan: fanAt(time, T.encode),
      };
    }
    if (time < T.selfCard) {
      const pullBack = smooth((time - T.pullBack) / 19);
      const side = 24 * Math.pow(8.5 / 24, pullBack);
      const rows = Math.min(history.micro.length, 1 + Math.floor((time - T.run) * 3.14 + 1e-9),
        Math.floor((VIEW_BOTTOM - ROW_TOP) / side));
      return { phase: time < T.pullBack ? 'micro-evolution' : time < T.read ? 'reveal' : 'logical-reading',
        conceptual: true, history, rows, tape: { y: ROW_TOP, side }, blockGrid: smooth((time - T.grid) / 6),
        opacity: 1 - smooth((time - T.return) / 1.65),
        logicalBlend: .83 * smooth((time - T.read) / 5), cycle: Math.floor((rows - 1) / BLOCK) };
    }
    if (time < T.selfRun) {
      const host = time >= T.selfSwap;
      const lift = smooth((time - T.selfLift) / (T.selfRun - T.selfLift));
      const cardOpacity = host ? smooth((time - T.selfSwap) / .7) * (1 - smooth((time - T.selfFade) / 1.1))
        : smooth((time - T.selfCard) / .7) * (1 - smooth((time - (T.selfSwap - .8)) / .8));
      return { phase: 'self-encoding', initial, codedRow, rows: 1, prefilled: true,
        tapeOpacity: smooth((time - T.selfCard) / .55), cardOpacity, host, examples, hostInitial: opening[0],
        routeProgress: host ? smooth((time - T.selfSwap - .45) / 1.2) : 1,
        tape: { y: mix(755, ROW_TOP, lift), side: mix(8.5, 24, lift) }, cycle: 0,
        selfTape, fan: fanAt(time, T.selfWrite),
      };
    }
    if (time < T.comparison) {
      const elapsed = time - T.selfRun;
      const level = Math.min(EMULATOR_LEVELS, Math.floor(elapsed / ZOOM_PERIOD));
      const local = elapsed - level * ZOOM_PERIOD;
      const side = 24 / RECURSIVE_BLOCK ** smooth(local / ZOOM_PERIOD);
      const front = mix(24, 768, smooth(elapsed / ZOOM_PERIOD));
      const rows = level === EMULATOR_LEVELS ? Math.min(35, 32 + Math.floor(local * .9)) : Math.floor(front / side + 1e-9);
      return { phase: 'hierarchy', conceptual: true, hierarchy, level, rows, side: level === EMULATOR_LEVELS ? 24 : side,
        blend: level === EMULATOR_LEVELS ? 0 : smooth((local / ZOOM_PERIOD - .68) / .27),
        opacity: 1 - smooth((time - (T.comparison - .65)) / .65), cycle: level };
    }
    if (time < T.summary) {
      const local = time - T.comparison;
      const reveal = local - 12;
      const generation = 1 + Math.floor((local - 1.62) / COMPARISON_PERIOD);
      return { phase: 'reliability-comparison', reliability,
        rows: Math.min(reliability.height, generation),
        correspondence: smooth(reveal / .6),
        pointer: smooth((reveal - .6) / .4),
        rateOpacity: smooth((reveal - 1) / .4),
        opacity: smooth(local / .6) * (1 - smooth((local - (T.summary - T.comparison - .65)) / .65)), cycle: 0 };
    }
    const local = time - T.summary;
    return { phase: 'programming-summary', initial, codedRow, history, rows: history.logical.length, cycle: 0,
      opacity: smooth(local / .7), load: smooth((local - 2) / 2.4), result: smooth((local - 9.7) / 1.05),
      depth: EMULATOR_LEVELS, layersShown: Math.min(EMULATOR_LEVELS, Math.max(0, Math.floor((local - 4.1) / 1.22))) };
  });
  return { ...scene, metadata: { rule: TARGET_RULE, analogy: true }, scientific: history };
}
