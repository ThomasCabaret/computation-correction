import { ecaStep } from '../volume-simulation.js';

export const RECURSIVE_BLOCK = 8;
export const RECURSIVE_PERIOD = 24;
export const RECURSIVE_DURATION = 96;
export const RECURSIVE_RULE = 54;
export const RECURSIVE_PALETTE = ['#335a73', '#476179', '#2d6c78', '#e3bf84', '#f0d7aa', '#d9c99f'];

// A genuine 8-tick CA patch supplies a visual substitution motif. The recursive
// field below is a designed illustration, not a local self-simulating CA rule.
export function createRecursiveMotif() {
  const rows = [Uint8Array.of(0, 0, 1, 1, 0, 0, 0, 0)];
  for (let t = 1; t < RECURSIVE_BLOCK; t++) rows.push(ecaStep(rows.at(-1), RECURSIVE_RULE));
  return rows;
}
const MOTIF = createRecursiveMotif();
const mod = x => ((x % RECURSIVE_BLOCK) + RECURSIVE_BLOCK) % RECURSIVE_BLOCK;

// C(8x+u,8y+v) = C(x,y) XOR motif[v][u]. The four motif corners
// vanish, allowing the same construction at negative integer coordinates.
export function recursiveBit(x, y) {
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) throw new RangeError('Coordonnées entières requises.');
  let bit = 0;
  while (x < -1 || x > 0 || y < -1 || y > 0) {
    bit ^= MOTIF[mod(y)][mod(x)];
    x = Math.floor(x / RECURSIVE_BLOCK); y = Math.floor(y / RECURSIVE_BLOCK);
  }
  return bit;
}
export function recursiveShade(x, y) {
  return ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) % 3;
}
const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };

export const recursiveChapters = Array.from({ length: 4 }, (_, level) => [
  [24 * level, `Niveau ${level + 1} · le calcul local`],
  [24 * level + 9, `Niveau ${level + 1} · recul dans l’espace et le temps`],
  [24 * level + 16, `Niveau ${level + 1} · les métacellules deviennent cellules`],
]).flat().map(([time, title]) => ({ time, title }));

export function createRecursiveScene() {
  function sample(seconds) {
    if (!Number.isFinite(seconds)) throw new RangeError('Temps invalide.');
    const time = Math.max(0, seconds), level = Math.floor(time / RECURSIVE_PERIOD);
    const phase = (time - level * RECURSIVE_PERIOD) / RECURSIVE_PERIOD;
    const zoomFactor = RECURSIVE_BLOCK ** phase;
    const side = 48 / zoomFactor;
    const rawClock = 24 * zoomFactor;
    // At the handover, advance by whole macro-ticks so no half cell is shown.
    const fineClock = phase < 2 / 3 ? Math.floor(rawClock + 1e-9)
      : RECURSIVE_BLOCK * Math.floor((rawClock + 1e-9) / RECURSIVE_BLOCK);
    const blend = ease((phase - 2 / 3) / 0.27);
    const center = [0, rawClock - 360 / side];
    return { time, phase: blend > 0 ? 'scale-handover' : 'recursive-evolution',
      chapter: recursiveChapters.filter(chapter => chapter.time <= time).at(-1).title,
      level, cycle: level, loopPhase: phase, zoomFactor, timeAcceleration: RECURSIVE_BLOCK ** level * zoomFactor,
      microscopicClock: RECURSIVE_BLOCK ** level * rawClock,
      fine: { side, center, rows: fineClock },
      parent: { side: side * RECURSIVE_BLOCK, center: center.map(value => value / RECURSIVE_BLOCK),
        rows: fineClock / RECURSIVE_BLOCK | 0 },
      blend, blockGrid: 0.38 * ease((phase - 0.38) / 0.15) * (1 - blend),
      highlights: [],
    };
  }
  return { id: 'colonies-recursives', title: 'Une émulation dans l’émulation', duration: RECURSIVE_DURATION,
    fps: 60, loop: true, chapters: recursiveChapters, sample,
    metadata: { rule: RECURSIVE_RULE, analogy: true, blockSize: RECURSIVE_BLOCK, period: RECURSIVE_PERIOD },
    scientific: { motif: MOTIF, density: MOTIF.reduce((sum, row) => sum + row.reduce((a, b) => a + b, 0), 0) / 64 } };
}
