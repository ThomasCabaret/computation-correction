import { createRandom, neighborhood, planCycle, readMemory, paintPatch, majorityStep } from './simulation.js';

const canvas = document.querySelector('#scene');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const C = {
  bg: '#101722', panel: '#172231', line: '#2a394b', text: '#edf2f7', muted: '#94a6bb',
  zero: '#315f7c', one: '#e1eaf0', yellow: '#f1cc68', green: '#8fe0b0',
};
const SIZE = 8, GRID = { x: 168, y: 296, step: 74, cell: 64 };
const defaults = { seed: 20261209, initialBit: 0 };
let config = { ...defaults };
let manualNoise = 0.015, speed = 2, playing = true;
let cycle = 0, random, state, plan, lastStamp, accumulator = 0;
let focus = 35, hover = null, painting = false, brush = 1, samplePlan, sampleUntil = 0;
const FLASH_MS = 280;
const flashUntil = new Float64Array(64);
let lastTick = -Infinity;

const pct = value => (value * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' %';
function initialize() {
  random = createRandom(config.seed);
  state = new Uint8Array(SIZE * SIZE).fill(config.initialBit);
  cycle = 0; accumulator = 0; flashUntil.fill(0); sampleUntil = 0; lastTick = -Infinity;
  plan = { before: state.slice(), corrected: state.slice(), after: state.slice(), changed: [], flipped: [] };
  samplePlan = plan;
}

function tick(now = performance.now()) {
  plan = planCycle(state, SIZE, manualNoise, random);
  state = plan.after; cycle++; lastTick = now;
  for (const index of plan.changed) flashUntil[index] = now + FLASH_MS;
  // Hold a representative neighborhood for a wall-clock duration, even at 60 Hz.
  if (now >= sampleUntil && plan.changed.length) {
    focus = plan.changed[cycle % plan.changed.length];
    samplePlan = plan; sampleUntil = now + FLASH_MS;
  }
}

function presentation() {
  const now = performance.now();
  return { now, phase: now - lastTick < FLASH_MS ? 1 : 2, displayed: state, memory: readMemory(state, config.initialBit) };
}

function text(value, x, y, size = 24, color = C.text, weight = 400, align = 'left') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(String(value), x, y);
}

function rect(x, y, w, h, color, radius = 8) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
}

function outline(x, y, w, h, color, width = 3, radius = 8) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.stroke();
}

function line(x1, y1, x2, y2, color = C.line, width = 1) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function arrow(x1, y1, x2, y2, color = C.yellow) {
  line(x1, y1, x2, y2, color, 3);
  const a = Math.atan2(y2 - y1, x2 - x1);
  line(x2, y2, x2 - 11 * Math.cos(a - 0.5), y2 - 11 * Math.sin(a - 0.5), color, 3);
  line(x2, y2, x2 - 11 * Math.cos(a + 0.5), y2 - 11 * Math.sin(a + 0.5), color, 3);
}

function cellPosition(index) {
  return { x: GRID.x + (index % SIZE) * GRID.step, y: GRID.y + Math.floor(index / SIZE) * GRID.step };
}

function drawGrid(view) {
  const { now, displayed } = view;
  text('GRILLE TORIQUE', GRID.x, 250, 20, C.muted, 600);
  text('8 × 8', GRID.x + 582, 250, 22, C.text, 600, 'right');
  const selected = now < sampleUntil ? focus : (hover ?? focus);
  const neighbors = neighborhood(selected, SIZE);
  const showExample = now < sampleUntil || hover !== null;
  rect(GRID.x - 16, GRID.y - 16, 614, 614, '#0c121c', 14);
  for (let i = 0; i < SIZE; i++) {
    text(i, GRID.x + i * GRID.step + GRID.cell / 2, GRID.y - 30, 17, C.muted, 400, 'center');
    text(i, GRID.x - 32, GRID.y + i * GRID.step + 39, 17, C.muted, 400, 'center');
  }
  for (let i = 0; i < displayed.length; i++) {
    const { x, y } = cellPosition(i);
    rect(x, y, GRID.cell, GRID.cell, displayed[i] ? C.one : C.zero, 5);
    text(displayed[i], x + GRID.cell / 2, y + 40, 23, displayed[i] ? '#4c6071' : '#9ec0d6', 500, 'center');
    if (showExample && neighbors.includes(i)) outline(x - 3, y - 3, GRID.cell + 6, GRID.cell + 6, C.yellow, 3, 7);
    if (showExample && i === selected) outline(x + 5, y + 5, GRID.cell - 10, GRID.cell - 10, C.green, 3, 3);
    if (flashUntil[i] > now) {
      ctx.globalAlpha = 0.4 + 0.6 * Math.min(1, (flashUntil[i] - now) / 100);
      outline(x - 2, y - 2, GRID.cell + 4, GRID.cell + 4, C.green, 4, 6);
      ctx.globalAlpha = 1;
    }
  }
  if (hover !== null) {
    const r = Math.floor(hover / SIZE), c = hover % SIZE;
    ctx.setLineDash([6, 5]);
    for (let dr = -brush; dr <= brush; dr++) for (let dc = -brush; dc <= brush; dc++) {
      const { x, y } = cellPosition(((r + dr + SIZE) % SIZE) * SIZE + (c + dc + SIZE) % SIZE);
      outline(x - 1, y - 1, GRID.cell + 2, GRID.cell + 2, '#c5d6e5', 1.5, 6);
    }
    ctx.setLineDash([]);
  }
  if (showExample) {
    const target = cellPosition(selected);
    const col = selected % SIZE, row = Math.floor(selected / SIZE);
    // At a periodic boundary the arrows leave and re-enter the grid.
    if (row === 0) {
      arrow(target.x + 32, GRID.y + 574, target.x + 32, GRID.y + 597);
      arrow(target.x + 32, GRID.y - 25, target.x + 32, GRID.y - 7);
    }
    if (col === SIZE - 1) {
      arrow(GRID.x - 6, target.y + 32, GRID.x - 25, target.y + 32);
      arrow(GRID.x + 604, target.y + 32, GRID.x + 581, target.y + 32);
    }
  }
  text('Cliquer-glisser : peindre des défauts. Relâcher : observer.', GRID.x - 8, 940, 19, C.muted);
}

function drawPhases(view) {
  const x = 925;
  text('CYCLE', x, 262, 19, C.muted, 600);
  text(String(cycle).padStart(4, '0'), x + 85, 264, 28, C.text, 600);
  text(playing ? '●  SIMULATION EN COURS' : 'Ⅱ  EN PAUSE', 1760, 262, 17, playing ? C.green : C.muted, 600, 'right');
  const labels = ['1  Voisinage', '2  Majorité', '3  Bruit'];
  for (let i = 0; i < 3; i++) {
    const left = x + i * 282;
    rect(left, 294, 265, 55, i === view.phase ? '#294139' : C.panel);
    text(labels[i], left + 22, 330, 22, i === view.phase ? C.green : C.muted, 500);
    rect(left, 359, 265, 3, i === view.phase ? C.green : C.line, 1);
  }
}

function drawNoise() {
  const x = 925, p = manualNoise;
  text('PROBABILITÉ DE DÉFAILLANCE / CELLULE / CYCLE', x, 414, 18, C.muted, 600);
  text(pct(p), x, 477, 58, C.text, 600);
  text('RÉGLAGE MANUEL', 1760, 472, 17, C.muted, 500, 'right');
  rect(x, 500, 835, 6, C.line, 3);
  rect(x, 500, Math.max(3, 835 * p / 0.3), 6, '#a6cde2', 3);
  for (const tick of [0, 0.1, 0.2, 0.3]) text(`${Math.round(tick * 100)} %`, x + 835 * tick / 0.3, 535, 16, C.muted, 400, tick === 0 ? 'left' : tick === 0.3 ? 'right' : 'center');
}

function drawReadout(view) {
  const x = 925, { memory } = view;
  line(x, 565, 1760, 565);
  text('LECTURE MAJORITAIRE', x, 603, 18, C.muted, 600);
  text(memory.logical === null ? '—' : memory.logical, x, 674, 70, memory.logical === config.initialBit ? C.green : C.text, 600);
  const status = memory.logical === null ? 'Égalité : 32 / 32' : memory.logical === config.initialBit ? 'Bit initial conservé' : 'Bit opposé à cet instant';
  text(status, x + 78, 650, 22, C.text, 500);
  text(`Bit initial : ${config.initialBit}`, x + 78, 681, 18, C.muted);
  text('DÉFAUTS PHYSIQUES', x + 475, 603, 18, C.muted, 600);
  text(`${memory.errors}`, x + 475, 666, 54, C.text, 600);
  text('/ 64', x + 552, 666, 27, C.muted);
  text(`${Math.round(memory.errors / 64 * 100)} % des cellules`, x + 475, 699, 18, C.muted);
  const barY = 718;
  rect(x, barY, 835, 8, C.one, 4);
  const zeros = 64 - memory.ones;
  if (zeros) rect(x, barY, 835 * zeros / 64, 8, C.zero, 4);
  line(x + 417.5, barY - 5, x + 417.5, barY + 13, C.muted, 2);
}

function drawExample(view) {
  const selected = view.now < sampleUntil ? focus : (hover ?? focus);
  const [center, north, east] = neighborhood(selected, SIZE);
  const example = view.now < sampleUntil ? samplePlan : { before: state, corrected: majorityStep(state, SIZE).state };
  const sample = example.before;
  text('LA RÈGLE LOCALE', 925, 786, 18, C.muted, 600);
  const cells = [north, center, east], labels = ['Nord', 'Cellule', 'Est'];
  for (let i = 0; i < 3; i++) {
    const x = 925 + i * 103;
    rect(x, 809, 68, 64, sample[cells[i]] ? C.one : C.zero, 5);
    outline(x - 3, 806, 74, 70, C.yellow, 2, 7);
    text(sample[cells[i]], x + 34, 852, 29, sample[cells[i]] ? '#263c4b' : C.text, 600, 'center');
    text(labels[i], x + 34, 905, 17, C.muted, 400, 'center');
  }
  text('→', 1231, 852, 35, C.muted);
  rect(1292, 809, 68, 64, example.corrected[selected] ? C.one : C.zero, 5);
  outline(1289, 806, 74, 70, C.green, 3, 7);
  text(example.corrected[selected], 1326, 852, 29, example.corrected[selected] ? '#263c4b' : C.text, 600, 'center');
  text('Majorité', 1326, 905, 17, C.muted, 400, 'center');
  const changed = plan.changed.length;
  text(`${changed} cellule${changed > 1 ? 's' : ''} mise${changed > 1 ? 's' : ''} à jour`, 1410, 839, 22, C.text, 500);
  text('Toutes en même temps.', 1410, 871, 19, C.muted);
  const details = `Dernier cycle : ${plan.flipped.length} inversion${plan.flipped.length > 1 ? 's' : ''} due${plan.flipped.length > 1 ? 's' : ''} au bruit. Flash maintenu ${FLASH_MS} ms.`;
  text(details, 925, 947, 19, C.muted);
}

function drawLegend() {
  line(120, 991, 1800, 991);
  const items = [
    { x: 128, label: 'État 0', color: C.zero }, { x: 316, label: 'État 1', color: C.one },
    { x: 510, label: 'Trois cellules consultées', color: C.yellow, stroke: true },
    { x: 1000, label: 'Cellule mise à jour', color: C.green, stroke: true },
  ];
  for (const item of items) {
    if (item.stroke) outline(item.x, 1020, 20, 20, item.color, 3, 3);
    else rect(item.x, 1020, 20, 20, item.color, 3);
    text(item.label, item.x + 34, 1037, 20, C.muted);
  }
  text('NORD · CENTRE · EST', 1790, 1037, 17, C.muted, 500, 'right');
}

function render() {
  const view = presentation();
  ctx.clearRect(0, 0, 1920, 1080);
  rect(0, 0, 1920, 1080, C.bg, 0);
  text('CALCUL FIABLE / COMPOSANTS FAILLIBLES', 128, 83, 19, C.muted, 600);
  text('Mémoire de Toom', 124, 163, 66, C.text, 600);
  text('Une règle locale. Un bit distribué. Des perturbations à chaque cycle.', 128, 208, 25, C.muted);
  text('01 / LABORATOIRE 2D', 1790, 83, 19, C.muted, 600, 'right');
  drawGrid(view); drawPhases(view); drawNoise(); drawReadout(view); drawExample(view); drawLegend();
  $('noise-value').textContent = pct(manualNoise);
  $('play').textContent = playing ? 'Pause' : 'Lecture';
}

function playFrame(stamp) {
  if (lastStamp !== undefined && playing && !document.hidden) {
    accumulator += Math.min((stamp - lastStamp) / 1000, 0.25) * speed;
    while (accumulator >= 1) { tick(stamp); accumulator--; }
  }
  lastStamp = stamp;
  if (painting && hover !== null) paint(hover);
  render();
  requestAnimationFrame(playFrame);
}

$('play').addEventListener('click', () => { playing = !playing; });
$('step').addEventListener('click', () => {
  playing = false; accumulator = 0; tick();
  render();
});
$('reset').addEventListener('click', () => { initialize(); playing = true; lastStamp = undefined; render(); });
$('speed').addEventListener('input', event => {
  speed = Number(event.target.value);
  $('speed-value').textContent = `${speed.toLocaleString('fr-FR')} cycle${speed > 1 ? 's' : ''}/s`;
});

$('noise').addEventListener('input', event => {
  manualNoise = Number(event.target.value); render();
});
$('brush').addEventListener('input', event => {
  brush = Number(event.target.value); $('brush-value').textContent = `${2 * brush + 1} × ${2 * brush + 1}`;
});
$('fullscreen').addEventListener('click', () => {
  const action = document.fullscreenElement ? document.exitFullscreen() : document.querySelector('.stage').requestFullscreen();
  action.catch(() => {});
});
document.addEventListener('keydown', event => {
  if (event.code === 'Space' && !['INPUT', 'BUTTON'].includes(document.activeElement.tagName)) {
    event.preventDefault(); playing = !playing;
  }
  if (event.key.toLowerCase() === 'r' && document.activeElement.tagName !== 'INPUT') { initialize(); playing = true; }
});
document.addEventListener('visibilitychange', () => { lastStamp = undefined; });
function pointAt(event) {
  const bounds = canvas.getBoundingClientRect();
  const scale = Math.min(bounds.width / 1920, bounds.height / 1080);
  const x = (event.clientX - bounds.left - (bounds.width - 1920 * scale) / 2) / scale - GRID.x;
  const y = (event.clientY - bounds.top - (bounds.height - 1080 * scale) / 2) / scale - GRID.y;
  const col = Math.floor(x / GRID.step), row = Math.floor(y / GRID.step);
  return col >= 0 && col < SIZE && row >= 0 && row < SIZE && x % GRID.step < GRID.cell && y % GRID.step < GRID.cell ? row * SIZE + col : null;
}
function paint(index) {
  paintPatch(state, SIZE, index, brush, 1 - config.initialBit);
}
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  hover = pointAt(event); painting = hover !== null;
  if (painting) { canvas.setPointerCapture(event.pointerId); paint(hover); render(); }
});
canvas.addEventListener('pointermove', event => {
  const previous = hover; hover = pointAt(event);
  if (painting && hover !== null) {
    // Interpolate a fast drag so a stroke does not skip cells between events.
    const start = previous ?? hover;
    const r0 = Math.floor(start / SIZE), c0 = start % SIZE;
    const r1 = Math.floor(hover / SIZE), c1 = hover % SIZE;
    const steps = Math.max(Math.abs(r1 - r0), Math.abs(c1 - c0), 1);
    for (let i = 0; i <= steps; i++) paint(Math.round(r0 + (r1 - r0) * i / steps) * SIZE + Math.round(c0 + (c1 - c0) * i / steps));
  }
});
canvas.addEventListener('pointerup', () => { painting = false; });
canvas.addEventListener('pointercancel', () => { painting = false; });
canvas.addEventListener('lostpointercapture', () => { painting = false; });
canvas.addEventListener('pointerleave', () => { if (!painting) hover = null; });

window.toomDemo = {
  reset(options = {}) {
    config = { ...defaults, ...options };
    hover = null; painting = false; playing = false;
    initialize(); render();
  },
  step(count = 1) { playing = false; for (let i = 0; i < count; i++) tick(); render(); return this.inspect(); },
  paint(index, radius = brush) { paintPatch(state, SIZE, index, radius, 1 - config.initialBit); render(); },
  inspect() {
    const view = presentation();
    return { cycle, probability: manualNoise, playing, speed, state: Array.from(state),
      changed: [...plan.changed], flipped: [...plan.flipped], focus, flashMs: FLASH_MS,
      activeFlashes: Array.from(flashUntil).filter(until => until > view.now).length, ...view.memory };
  },
  png() { return canvas.toDataURL('image/png'); },
};

initialize(); render(); requestAnimationFrame(playFrame);
