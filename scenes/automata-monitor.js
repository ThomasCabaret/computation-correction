import { createRandom } from '../simulation.js';
import { ecaStep } from '../volume-simulation.js';
import { film, mix, smooth } from './intro-scenes.js';

const DURATION = 20;
const TAPE_WIDTH = 257;
const WAVE = { width: 92, height: 44, states: 6 };
const BRAIN = { width: 48, height: 46 };
const ANT_SIZE = 120;

function history(initial, advance, count) {
  const states = [initial];
  for (let i = 0; i < count; i++) states.push(advance(states[i]));
  return states;
}

function tape(rule, speed, offset, seeds) {
  const initial = new Uint8Array(TAPE_WIDTH);
  for (const seed of seeds) initial[(TAPE_WIDTH >> 1) + seed] = 1;
  const rows = history(initial, row => ecaStep(row, rule), offset + Math.ceil(DURATION * speed));
  return seconds => {
    const clock = seconds * speed + offset;
    return { rows, clock, step: Math.floor(clock) };
  };
}

function waveSeed() {
  const { width, height, states } = WAVE;
  const grid = new Uint8Array(width * height);
  // Finite wave fronts curl at their open ends. Their initial orientations vary.
  for (const [x, y, angle] of [[12, 8, 0], [32, 13, 1], [51, 26, 0], [76, 35, 2], [82, 9, 3], [26, 32, 2]]) {
    for (let age = 1; age < states; age++) {
      for (let along = -5; along <= 5; along++) {
        const dx = [age, along, -age, -along][angle];
        const dy = [along, -age, -along, age][angle];
        grid[((y + dy + height) % height) * width + (x + dx + width) % width] = age;
      }
    }
  }
  return grid;
}

function wavesStep(grid) {
  const { width, height, states } = WAVE;
  const next = new Uint8Array(grid.length);
  for (let y = 0; y < height; y++) {
    const north = ((y + height - 1) % height) * width, south = ((y + 1) % height) * width;
    for (let x = 0; x < width; x++) {
      const row = y * width, i = row + x;
      next[i] = grid[i] ? (grid[i] + 1) % states : Number(
        grid[north + x] === 1 || grid[south + x] === 1 ||
        grid[row + (x + width - 1) % width] === 1 || grid[row + (x + 1) % width] === 1);
    }
  }
  return next;
}

function brainStep(grid) {
  const { width, height } = BRAIN;
  const next = new Uint8Array(grid.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (grid[i]) {
        next[i] = grid[i] === 1 ? 2 : 0;
        continue;
      }
      let active = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const row = ((y + dy + height) % height) * width;
        for (let dx = -1; dx <= 1; dx++) active += Number(grid[row + (x + dx + width) % width] === 1);
      }
      // The centre contributes zero because this cell is resting.
      next[i] = Number(active === 2);
    }
  }
  return next;
}

function antHistory() {
  const grid = new Uint8Array(ANT_SIZE * ANT_SIZE);
  let x = ANT_SIZE / 2, y = ANT_SIZE / 2, direction = 0;
  const stride = 8, warmup = 9560, frames = [];
  for (let step = 0; step <= warmup + DURATION * 11 * stride; step++) {
    if (step >= warmup && (step - warmup) % stride === 0) frames.push({ grid: grid.slice(), x, y, step });
    const cell = y * ANT_SIZE + x;
    direction = (direction + (grid[cell] ? 3 : 1)) % 4;
    grid[cell] ^= 1;
    x = (x + [0, 1, 0, -1][direction] + ANT_SIZE) % ANT_SIZE;
    y = (y + [-1, 0, 1, 0][direction] + ANT_SIZE) % ANT_SIZE;
  }
  return frames;
}

export function createAutomataMonitor() {
  const random = createRandom(34817);
  const brainSeed = Uint8Array.from({ length: BRAIN.width * BRAIN.height }, (_, i) => {
    const x = i % BRAIN.width, y = Math.floor(i / BRAIN.width);
    return x > 5 && x < 42 && y > 5 && y < 40 && random() < .24 ? 1 : 0;
  });
  const waveOffset = 8, waveSpeed = 9;
  const waves = history(waveSeed(), wavesStep, waveOffset + DURATION * waveSpeed);
  const brain = history(brainSeed, brainStep, 10 + DURATION * 8);
  const ant = antHistory();
  const rule30 = tape(30, 11, 33, [-26, 26]);
  const rule54 = tape(54, 9, 46, [-56, -27, 21, 51]);
  const rule90 = tape(90, 5, 23, [0]);
  return film('automate-terminal', 'Automates cellulaires', DURATION, [
    [0, 'Plusieurs règles en parallèle'], [8, 'Déplacement du détail'], [14, 'Trajectoire de la fourmi'],
  ], time => {
    const cycle = Math.floor(time * waveSpeed), waveStep = waveOffset + cycle, brainTick = 10 + Math.floor(time * 8);
    const pan = smooth((time - 6) / 8);
    return {
      cycle, phase: 'monitor',
      tapes: [rule30(time), rule54(time), rule90(time)],
      wave: { ...WAVE, grid: waves[waveStep], step: waveStep },
      brain: { ...BRAIN, grid: brain[brainTick], step: brainTick },
      ant: { ...ant[Math.floor(time * 11)], width: ANT_SIZE, height: ANT_SIZE },
      detail: { x: Math.round(mix(23, 55, pan)), y: Math.round(mix(11, 19, pan)), width: 19, height: 17 },
    };
  });
}
