import { createRandom } from '../simulation.js';
import { boardTopology } from './board-topology.js';

export const TURING_DURATION = 21;
export const ARCHITECTURE_DURATION = 20;
export const COMPONENTS_DURATION = 23;
export const clamp = value => Math.max(0, Math.min(1, value));
export const mix = (from, to, amount) => from + (to - from) * amount;
export function smooth(value) {
  const u = clamp(value);
  return u * u * (3 - 2 * u);
}

export function film(id, title, duration, chapterList, renderState) {
  const chapters = chapterList.map(([time, title]) => ({ time, title }));
  return { id, title, duration, fps: 60, chapters, metadata: { rule: null },
    sample(seconds) {
      const time = Math.max(0, Math.min(duration, seconds));
      const chapter = chapters.findLast(chapter => chapter.time <= time);
      return { kind: id, time, chapter: chapter.title, highlights: [], ...renderState(time) };
    },
  };
}

// Brady's four-state busy beaver. Zero is the blank symbol, including at
// negative positions. H is the halt state and has no outgoing rule.
export const turingRules = [
  ['1RB', '1LB'], ['1LA', '0LC'], ['1RH', '1LD'], ['1RD', '0RA'],
].flatMap((row, i) => row.map(([symbol, direction, next], read) => ({
  state: 'ABCD'[i], read, write: Number(symbol), direction: direction === 'L' ? -1 : 1, next,
})));

export function turingHistory() {
  const tape = new Map(), steps = [];
  let state = 'A', position = 0, start = 0.55;
  while (state !== 'H') {
    const read = tape.get(position) ?? 0;
    const ruleIndex = 2 * 'ABCD'.indexOf(state) + read;
    const rule = turingRules[ruleIndex];
    const end = start + 0.095 + 0.66 * Math.exp(-steps.length / 13);
    steps.push({ start, end, position, state, ruleIndex, rule, before: new Map(tape) });
    tape.set(position, rule.write);
    state = rule.next;
    position += rule.direction;
    start = end;
  }
  return { steps, tape, state, position, end: start };
}

export function createTuringScene() {
  const history = turingHistory();
  return film('machine-turing', 'Machine de Turing', TURING_DURATION, [
    [0, 'Lire, écrire, se déplacer'], [6, 'Le calcul accélère'], [history.end, 'Arrêt de la machine'],
  ], time => {
    const step = history.steps.find(step => time < step.end);
    const progress = step ? clamp((time - step.start) / (step.end - step.start)) : 1;
    const moved = smooth((progress - 0.53) / 0.42);
    const position = step ? step.position + moved * step.rule.direction : history.position;
    const state = step ? progress < 0.55 ? step.state : step.rule.next : history.state;
    const tape = step ? step.before : history.tape;
    const writing = step && progress >= 0.34;
    return {
      phase: !step ? 'halt' : writing ? progress >= 0.53 ? 'move' : 'write' : 'read',
      cycle: step ? history.steps.indexOf(step) : history.steps.length,
      ruleIndex: step && time >= step.start ? step.ruleIndex : -1,
      position, state, tape, write: writing ? step : null,
      flash: writing && step.rule.write !== step.rule.read ? 1 - smooth((progress - 0.34) / 0.56) : 0,
      camera: { center: position * 0.54, pitch: mix(142, 84, smooth((time - 1.8) / 15.5)) },
    };
  });
}

export const program = [
  { op: 'CHARGE', address: 10 }, { op: 'AJOUTE', address: 11 },
  { op: 'STOCKE', address: 12 }, { op: 'SAUTE', address: 0 },
];

export function architectureHistory() {
  const events = [];
  let time = 0, pc = 0, acc = 0, instruction = '', operand = null, result = 0;
  const data = { 10: 7, 11: 3, 12: 0 };
  function beat(duration, phase, route, address = null, unit = null) {
    events.push({ start: time, end: time + duration, phase, route, address, unit,
      pc, acc, instruction, operand, result, data: { ...data } });
    time += duration;
  }
  beat(0.65, 'Mémoire du programme et des données', null);
  // The same program and data memory serve every fetch, load and store.
  for (let i = 0; i < 8; i++) {
    const address = pc;
    const word = program[address];
    instruction = '';
    beat(0.42, 'Adresse de l’instruction', 'address', address, 'control');
    beat(0.6, 'Lecture de l’instruction', 'fetch', address, 'control');
    instruction = `${word.op} ${String(word.address).padStart(2, '0')}`;
    pc++;
    operand = null;
    beat(0.43, 'Décodage de l’instruction', 'decode', address, 'control');
    if (word.op === 'CHARGE' || word.op === 'AJOUTE') {
      beat(0.38, 'Adresse de la donnée', 'address', word.address, 'control');
      beat(0.56, 'Lecture de la donnée', 'read', word.address, 'registers');
      operand = data[word.address];
      if (word.op === 'CHARGE') {
        acc = operand;
        beat(0.24, 'Valeur chargée dans l’accumulateur', null, word.address, 'registers');
      } else {
        beat(0.62, 'Addition dans l’unité de calcul', 'calculate', null, 'alu');
        result = acc + operand;
        beat(0.53, 'Résultat vers l’accumulateur', 'result', null, 'alu');
        acc = result;
      }
    } else if (word.op === 'STOCKE') {
      beat(0.38, 'Adresse de destination', 'address', word.address, 'control');
      beat(0.72, 'Écriture du résultat en mémoire', 'store', word.address, 'registers');
      data[word.address] = acc;
      beat(0.30, 'Résultat mémorisé', null, word.address, 'memory');
    } else {
      beat(0.59, 'Saut à la première instruction', 'jump', word.address, 'control');
      pc = word.address;
    }
  }
  beat(0.85, 'Le cycle lecture, calcul, écriture se répète', null);
  return { events, duration: time };
}

export function createArchitectureScene() {
  const history = architectureHistory();
  return film('architecture-von-neumann', 'Architecture de von Neumann', ARCHITECTURE_DURATION, [
    [0, 'Instructions et données dans la même mémoire'], [3.4, 'Lire les opérandes et calculer'],
    [7.4, 'Renvoyer le résultat en mémoire'], [10, 'Le programme recommence'],
  ], time => {
    const clock = time / ARCHITECTURE_DURATION * history.duration;
    const cycle = history.events.findIndex(event => clock < event.end);
    const event = history.events[cycle === -1 ? history.events.length - 1 : cycle];
    return { cycle, phase: event.phase, event, progress: clamp((clock - event.start) / (event.end - event.start)) };
  });
}

export const CARD_COLUMNS = 15;
export const CARD_ROWS = 10;

export function componentHistory({ modern = false } = {}) {
  const random = createRandom(91637);
  const chips = Array.from({ length: CARD_COLUMNS * CARD_ROWS }, (_, index) => {
    const col = index % CARD_COLUMNS, row = Math.floor(index / CARD_COLUMNS);
    return { index, col, row, x: (col - (CARD_COLUMNS - 1) / 2) * 99,
      y: (row - (CARD_ROWS - 1) / 2) * 83, kind: Math.floor(random() * 4) };
  });
  const gridConnections = [];
  for (const chip of chips) {
    if (chip.col + 1 < CARD_COLUMNS) gridConnections.push([chip, chips[chip.index + 1]]);
    if (chip.row + 1 < CARD_ROWS) gridConnections.push([chip, chips[chip.index + CARD_COLUMNS]]);
  }
  const { connections, exits } = modern ? boardTopology(chips, gridConnections) : { connections: gridConnections, exits: [] };
  const faultDensity = modern ? 3 : 1;
  const pulses = [], faults = [];
  for (let start = -0.5; start < COMPONENTS_DURATION; start += 0.007 + 0.016 * random()) {
    const index = Math.floor(random() * connections.length);
    pulses.push({ index, start, end: start + mix(0.21, 0.63, random()), reverse: random() < 0.5,
      tint: random() < 0.22 ? 'warm' : 'cool' });
  }
  for (let start = 4.35; start < COMPONENTS_DURATION; start += mix(0.07, 0.29, random()) / faultDensity) {
    faults.push({ index: Math.floor(random() * chips.length), start, end: start + mix(0.28, 0.64, random()) });
  }
  // The first flashes are inside the close-up. Later faults span the card.
  faults.push({ index: 6 + 4 * CARD_COLUMNS, start: 4.52, end: 5.18 },
    { index: 8 + 5 * CARD_COLUMNS, start: 5.21, end: 5.87 });
  return { chips, connections, exits, pulses, faults };
}

export function createComponentsScene({ style } = {}) {
  const modern = style === 'circuit-moderne' || style === 'circuit-graphite';
  const history = componentHistory({ modern });
  return film('composants-faillibles', 'Des composants faillibles', COMPONENTS_DURATION, [
    [0, 'Des composants échangent des signaux'], [4.35, 'Des erreurs locales apparaissent'],
    [7, 'Dézoom sur la carte'], [17, 'L’ensemble continue de fonctionner'],
  ], time => {
    const zoom = mix(2.42, 1, smooth((time - 6.4) / 11));
    const glow = modern ? smooth((time - 17.45) / 0.13) : smooth((time - 16.4) / 2.8);
    return { phase: time < 4.35 ? 'signals' : time < 7 ? 'faults' : time < 17 ? 'pullback' : 'whole-board',
      cycle: Math.floor(time * 10), zoom, glow, layout: history, modern,
      pulses: history.pulses.filter(event => event.start <= time && time < event.end),
      faults: history.faults.filter(event => event.start <= time && time < event.end) };
  });
}
