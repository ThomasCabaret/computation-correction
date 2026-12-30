import { ecaStep } from '../volume-simulation.js';

export const RECURSIVE_BLOCK = 8;
export const RECURSIVE_PERIOD = 24;
export const EMULATOR_LEVELS = 4;
export const TERMINAL_START = EMULATOR_LEVELS * RECURSIVE_PERIOD;
export const RECURSIVE_DURATION = 108;
export const TERMINAL_RULE = 110;
export const EMULATOR_PALETTE = ['#296a70', '#3e9b9b', '#7654a0', '#a386cc', '#b65e79', '#df8ea3', '#69925c', '#a6bf79'];
export const TERMINAL_PALETTE = ['#335a73', '#e3bf84'];
const mod = (x, n = RECURSIVE_BLOCK) => ((x % n) + n) % n;

// Repeated service tracks and local registers distinguish the four-state host
// from its binary guest. A strict majority of each tile carries its parent.
// This is an illustrative substitution, not an actual universal CA program.
export function emulatorStencil(u, v) {
  if (u === 1) return 1 + v % 3;
  if (v === 2) return 1 + Math.floor(u / 3) % 3;
  if (u === (v + 3) % 8) return 1 + (u + v) % 3;
  if ((u === 5 || u === 6) && (v === 5 || v === 6)) return 1 + (u + v) % 3;
  return 0;
}
export function emulatorChild(parent, u, v) { return (parent + emulatorStencil(u, v)) % 4; }
export function terminalCarrier(bit) { return bit === 0 ? 0 : 2; }
export function recursiveShade(x, y) {
  return ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) % 2;
}

export function buildRecursiveHierarchy({ width = 96, rows = 256, terminalRule = TERMINAL_RULE,
  active = [-11, -2, 9, 24, 41, 57] } = {}) {
  if (!Number.isInteger(width) || width < 64 || !Number.isInteger(rows) || rows < 256) throw new RangeError('Dimensions de l’histoire terminale insuffisantes.');
  const initial = new Uint8Array(width);
  for (const x of active) initial[mod(x, width)] = 1;
  const terminal = [initial];
  while (terminal.length < rows) terminal.push(ecaStep(terminal.at(-1), terminalRule));
  function at(level, x, y) {
    if (level === EMULATOR_LEVELS) return terminal[Math.min(y, rows - 1)][mod(x, width)];
    const parent = at(level + 1, Math.floor(x / 8), Math.floor(y / 8));
    const carrier = level + 1 === EMULATOR_LEVELS ? terminalCarrier(parent) : parent;
    return emulatorChild(carrier, mod(x), mod(y));
  }
  function stateAt(level, x, y) {
    if (!Number.isInteger(level) || level < 0 || level > EMULATOR_LEVELS || !Number.isSafeInteger(x)
      || !Number.isSafeInteger(y) || y < 0) throw new RangeError('Niveau ou coordonnées invalides.');
    return at(level, x, y);
  }
  return { terminal, width, rows, stateAt, terminalRule };
}
const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };

export const recursiveChapters = [
  ...Array.from({ length: 3 }, (_, level) => [
    [24 * level, `Émulateur · niveau ${level + 1}`],
    [24 * level + 9, `Niveau ${level + 1} · recul dans l’espace et le temps`],
    [24 * level + 16, 'Un émulateur dans un émulateur'],
  ]).flat(),
  [72, 'La dernière couche d’émulation'], [88, 'L’automate terminal se révèle'],
  [96, 'Le calcul bicolore émulé'], [104, 'État final'],
].map(([time, title]) => ({ time, title }));

export function createRecursiveScene() {
  const history = buildRecursiveHierarchy();
  function sample(seconds) {
    if (!Number.isFinite(seconds)) throw new RangeError('Temps invalide.');
    const time = Math.max(0, Math.min(RECURSIVE_DURATION, seconds));
    const finishedZoom = time >= TERMINAL_START;
    const level = finishedZoom ? EMULATOR_LEVELS : Math.floor(time / RECURSIVE_PERIOD);
    const phase = finishedZoom ? 0 : (time - level * RECURSIVE_PERIOD) / RECURSIVE_PERIOD;
    const zoomFactor = RECURSIVE_BLOCK ** phase;
    const side = 48 / zoomFactor;
    const rawClock = finishedZoom ? 24 + Math.min(8, time - TERMINAL_START) * 1.5 : 24 * zoomFactor;
    const fineClock = finishedZoom || phase < 2 / 3 ? Math.floor(rawClock + 1e-9)
      : RECURSIVE_BLOCK * Math.floor((rawClock + 1e-9) / RECURSIVE_BLOCK);
    const blend = finishedZoom ? 0 : ease((phase - 2 / 3) / 0.27);
    const center = [0, rawClock - 360 / side];
    const parentLevel = Math.min(EMULATOR_LEVELS, level + 1);
    const lastHost = level === EMULATOR_LEVELS - 1;
    return { time, phase: finishedZoom ? time >= 104 ? 'final' : 'terminal-computation'
      : lastHost && blend > 0 ? 'terminal-reveal' : blend > 0 ? 'emulator-handover' : 'emulator-evolution',
      chapter: recursiveChapters.filter(chapter => chapter.time <= time).at(-1).title,
      history, level, cycle: level, loopPhase: phase, zoomFactor,
      timeAcceleration: RECURSIVE_BLOCK ** level * zoomFactor,
      microscopicClock: RECURSIVE_BLOCK ** level * rawClock,
      fine: { side, center, rows: fineClock, level, role: finishedZoom ? 'terminal' : 'emulator' },
      parent: { side: side * RECURSIVE_BLOCK, center: center.map(value => value / RECURSIVE_BLOCK),
        rows: Math.floor(fineClock / RECURSIVE_BLOCK), level: parentLevel,
        role: parentLevel === EMULATOR_LEVELS ? 'terminal' : 'emulator' },
      terminalBlend: finishedZoom ? 1 : lastHost ? blend : 0,
      blend, blockGrid: finishedZoom ? 0 : 0.38 * ease((phase - 0.38) / 0.15) * (1 - blend), highlights: [],
    };
  }
  return { id: 'colonies-recursives', title: 'Une émulation dans l’émulation', duration: RECURSIVE_DURATION,
    fps: 60, loop: false, chapters: recursiveChapters, sample,
    metadata: { rule: null, terminalRule: TERMINAL_RULE, analogy: true, blockSize: RECURSIVE_BLOCK,
      period: RECURSIVE_PERIOD, emulatorLevels: EMULATOR_LEVELS }, scientific: history };
}
