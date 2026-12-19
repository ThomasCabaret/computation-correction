import { clamp, mix, program, smooth, turingRules } from './intro-scenes.js';

const WIDTH = 1920, HEIGHT = 1080;
const INK = '#ecf2f1', DIM = '#a0b2c3', MINT = '#a5efcf', AMBER = '#efc887';
const MONO = 'ui-monospace, Consolas, monospace';
const SANS = '"Segoe UI", system-ui, sans-serif';

function box(ctx, x, y, width, height, radius, fill, stroke, weight = 1) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = weight; ctx.stroke(); }
}

function trace(ctx, points, color, weight = 2) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function label(ctx, value, x, y, { size = 25, color = INK, align = 'left', mono = false, weight = 550 } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${mono ? MONO : SANS}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function radial(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

function lamp(ctx, x, y, color, radius = 4) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function route(points) {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  return { points, lengths, total: lengths.reduce((sum, length) => sum + length, 0) };
}

function pointOn(path, progress) {
  let distance = path.total * clamp(progress);
  for (let i = 0; i < path.lengths.length; i++) {
    const length = path.lengths[i];
    if (distance <= length && length > 0) {
      return path.points[i].map((value, axis) => mix(value, path.points[i + 1][axis], distance / length));
    }
    distance -= length;
  }
  return path.points.at(-1);
}

function pulse(ctx, path, progress, { color = MINT, radius = 4, spacing = 0.075 } = {}) {
  for (let i = 2; i >= 0; i--) {
    const p = progress - i * spacing;
    if (p < 0 || p > 1) continue;
    const [x, y] = pointOn(path, p);
    ctx.save();
    ctx.globalAlpha *= (1 - 0.24 * i) * smooth(p / 0.075) * smooth((1 - p) / 0.11);
    radial(ctx, x, y, radius * (4.4 - i * 0.6), color);
    lamp(ctx, x, y, '#f7fff9', radius * (1 - 0.22 * i));
    ctx.restore();
  }
}

function background(ctx) {
  const gradient = ctx.createRadialGradient(960, 340, 70, 960, 560, 1130);
  gradient.addColorStop(0, '#213442');
  gradient.addColorStop(1, '#0b111c');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#93b0c41c';
  for (let y = 31; y < HEIGHT; y += 34) for (let x = 25; x < WIDTH; x += 34) ctx.fillRect(x, y, 1, 1);
}

function title(ctx, text) {
  label(ctx, text, 144, 121, { size: 50, weight: 650 });
}

function tapeSymbol(ctx, bit, x, y, pitch, flash) {
  const width = pitch - 7, height = pitch * 0.9;
  const tone = bit ? '#59472e' : '#1f3345';
  box(ctx, x - width / 2, y - height / 2 + 5, width, height, 9, '#0d1925');
  box(ctx, x - width / 2, y - height / 2, width, height, 9, tone, bit ? '#ab8d5b' : '#496078', 1.4);
  trace(ctx, [[x - width / 2 + 11, y - height / 2 + 5], [x + width / 2 - 11, y - height / 2 + 5]],
    bit ? '#b79861ad' : '#668aa273', 1);
  if (flash > 0) {
    ctx.save();
    ctx.globalAlpha = flash * 0.7;
    box(ctx, x - width / 2, y - height / 2, width, height, 9, bit ? AMBER : '#83cee8');
    ctx.restore();
  }
  label(ctx, String(bit), x, y + 1, { size: pitch * 0.44, color: bit ? '#fff1cb' : '#acbfd1', align: 'center', mono: true });
}

function turing(ctx, frame, annotations) {
  const { center, pitch } = frame.camera;
  const y = 375;
  const screenX = position => WIDTH / 2 + (position - center) * pitch;
  if (annotations) title(ctx, 'Machine de Turing');

  ctx.save();
  ctx.beginPath(); ctx.rect(120, 194, 1680, 310); ctx.clip();
  ctx.shadowColor = '#050a14ce'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 15;
  box(ctx, 95, y - pitch * 0.54, 1730, pitch * 1.08, 12, '#172838', '#4b5e70', 2);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  trace(ctx, [[95, y - pitch * 0.51], [1825, y - pitch * 0.51]], '#587283', 2);
  const first = Math.floor(center - 840 / pitch) - 1;
  const last = Math.ceil(center + 840 / pitch) + 1;
  for (let position = first; position <= last; position++) {
    const written = frame.write?.position === position;
    const bit = written ? frame.write.rule.write : frame.tape.get(position) ?? 0;
    tapeSymbol(ctx, bit, screenX(position), y, pitch, written ? frame.flash : 0);
  }
  for (const [from, to] of [[120, 249], [1800, 1671]]) {
    const fade = ctx.createLinearGradient(from, 0, to, 0);
    fade.addColorStop(0, '#14212e'); fade.addColorStop(1, '#14212e00');
    ctx.fillStyle = fade;
    ctx.fillRect(Math.min(from, to), y - pitch * 0.64, Math.abs(to - from), pitch * 1.31);
  }

  const head = screenX(frame.position);
  const halo = frame.state === 'H' ? AMBER : MINT;
  const half = pitch / 2 + 3;
  const top = y - pitch * 0.52, bottom = y + pitch * 0.52;
  ctx.shadowColor = '#070e18'; ctx.shadowBlur = 17; ctx.shadowOffsetY = 6;
  box(ctx, head - half, top, half * 2, bottom - top, 12, '#70dbca13', '#91e5ce', 2.8);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  for (const direction of [-1, 1]) {
    const x = head + direction * half;
    for (const edge of [top, bottom]) {
      const vertical = edge === top ? 1 : -1;
      trace(ctx, [[x - direction * 17, edge], [x, edge], [x, edge + vertical * 17]], halo, 5);
    }
  }
  trace(ctx, [[head, top - 28], [head, top - 6]], halo, 2.4);
  box(ctx, head - 38, top - 74, 76, 46, 8, '#10252e', halo, 1.5);
  label(ctx, frame.state === 'H' ? 'STOP' : frame.state, head, top - 51, {
    size: frame.state === 'H' ? 16 : 27, color: halo, align: 'center', mono: true,
  });
  ctx.restore();

  box(ctx, 144, 562, 1632, 365, 18, '#101e2be8', '#385164', 1.5);
  label(ctx, 'Règles de transition', 178, 615, { size: 31, weight: 630 });
  label(ctx, 'ÉTAT + LECTURE   →   ÉCRITURE · DÉPLACEMENT · NOUVEL ÉTAT', 1735, 616, {
    size: 19, color: DIM, mono: true, align: 'right',
  });
  for (const [index, rule] of turingRules.entries()) {
    const x = 178 + Math.floor(index / 2) * 396, y = 655 + (index % 2) * 115;
    const active = frame.ruleIndex === index;
    box(ctx, x, y, 374, 99, 10, active ? '#23473f' : '#1a2938', active ? MINT : '#344858', active ? 2.5 : 1);
    if (active) box(ctx, x + 1, y + 20, 4, 59, 2, MINT);
    const center = y + 50;
    label(ctx, rule.state, x + 34, center, { size: 30, mono: true, color: active ? MINT : DIM });
    label(ctx, rule.read, x + 91, center, { size: 31, mono: true, color: rule.read ? AMBER : INK });
    label(ctx, '→', x + 143, center, { size: 26, color: active ? MINT : DIM });
    label(ctx, rule.write, x + 192, center, { size: 31, mono: true, color: rule.write ? AMBER : INK });
    label(ctx, rule.direction < 0 ? '←' : '→', x + 244, center, { size: 32, color: INK });
    label(ctx, rule.next, x + 304, center, { size: 31, mono: true, color: rule.next === 'H' ? AMBER : active ? MINT : DIM });
  }
  if (annotations) label(ctx, `PAS ${String(frame.cycle).padStart(3, '0')}`, 1776, 971, {
    size: 22, color: DIM, align: 'right', mono: true,
  });
}

const dataIn = [[1117, 420], [774, 420], [774, 565], [724, 565]];
const busRoutes = {
  address: route([[724, 350], [1117, 350]]),
  fetch: route([[1117, 420], [724, 420]]),
  read: route(dataIn), store: route([...dataIn].reverse()),
  decode: route([[460, 466], [460, 508]]),
  calculate: route([[391, 639], [391, 687]]),
  result: route([[550, 687], [550, 639]]),
  jump: route([[211, 423], [182, 423], [182, 331], [211, 331]]),
};

function unit(ctx, x, y, width, height, name, on) {
  box(ctx, x, y, width, height, 12, on ? '#1e393c' : '#182b3a', on ? '#66b6a3' : '#3a5466', on ? 2 : 1);
  label(ctx, name, x + 22, y + 28, { size: 20, color: on ? MINT : DIM, weight: 650 });
}

function numeral(value) { return value === null ? '·' : String(value).padStart(2, '0'); }

function architecture(ctx, frame, annotations) {
  const { event, progress } = frame;
  if (annotations) title(ctx, 'Architecture de von Neumann');
  box(ctx, 144, 220, 673, 636, 21, '#101e2be8', '#486476', 2);
  box(ctx, 1117, 220, 659, 636, 21, '#101e2be8', '#486476', 2);
  label(ctx, 'Processeur', 181, 268, { size: 33, weight: 650 });
  label(ctx, 'Mémoire', 1154, 268, { size: 33, weight: 650 });
  label(ctx, 'Instructions et données', 1736, 268, { size: 23, color: DIM, align: 'right' });

  unit(ctx, 211, 305, 513, 161, 'UNITÉ DE COMMANDE', event.unit === 'control');
  label(ctx, 'PC', 236, 404, { size: 23, color: DIM, mono: true });
  label(ctx, numeral(event.pc), 284, 405, { size: 38, color: MINT, mono: true });
  label(ctx, event.instruction || '···', 404, 405, { size: 31, mono: true });
  unit(ctx, 211, 508, 513, 131, 'REGISTRES', event.unit === 'registers');
  label(ctx, 'ACC', 236, 594, { size: 22, color: DIM, mono: true });
  label(ctx, numeral(event.acc), 311, 593, { size: 36, color: AMBER, mono: true });
  label(ctx, 'OPÉRANDE', 410, 595, { size: 22, color: DIM, mono: true });
  label(ctx, numeral(event.operand), 578, 593, { size: 36, color: AMBER, mono: true });
  unit(ctx, 211, 687, 513, 126, 'UNITÉ DE CALCUL', event.unit === 'alu');
  const computing = event.route === 'calculate' || event.route === 'result';
  label(ctx, computing ? `${numeral(event.acc)} + ${numeral(event.operand)}${event.route === 'result' ? `  =  ${numeral(event.result)}` : ''}` : '+',
    236, 773, { size: 36, color: computing ? AMBER : DIM, mono: true });

  const cells = [...program.map(({ op, address }, i) => [i, `${op} ${numeral(address)}`]), ...Object.entries(event.data)];
  for (const [index, [address, word]] of cells.entries()) {
    const y = 316 + 66 * index + (index >= program.length ? 18 : 0);
    const active = event.address === Number(address);
    box(ctx, 1154, y, 585, 51, 7, active ? '#26453e' : '#182b3a', active ? '#87d5ba' : '#30485a', active ? 2 : 1);
    label(ctx, numeral(address), 1175, y + 26, { size: 26, color: active ? MINT : DIM, mono: true });
    label(ctx, index < program.length ? word : numeral(word), 1290, y + 26, {
      size: 27, color: index < program.length ? INK : AMBER, mono: true,
    });
    if (active) lamp(ctx, 1708, y + 26, MINT, 5);
  }

  for (const name of ['address', 'fetch', 'read', 'decode', 'calculate', 'result', 'jump']) {
    const points = name === 'read' ? busRoutes[name].points.slice(1) : busRoutes[name].points;
    trace(ctx, points, '#0a1521', 9);
    trace(ctx, points, '#5b7a89', 2.3);
  }
  for (const y of [350, 420]) for (const x of [724, 1117]) lamp(ctx, x, y, '#81a9af', 6);
  label(ctx, 'ADRESSES', 969, 326, { size: 18, color: DIM, align: 'center', mono: true });
  label(ctx, 'DONNÉES / INSTRUCTIONS', 969, 454, { size: 15, color: DIM, align: 'center', mono: true });
  if (event.route) {
    const path = busRoutes[event.route];
    trace(ctx, path.points, '#9de0c547', 4);
    pulse(ctx, path, progress * 1.22, { color: event.route === 'address' ? '#85d6ff' : MINT, radius: 5.3 });
  }
  if (annotations) {
    box(ctx, 144, 896, 1632, 76, 12, '#122233', '#31495d');
    lamp(ctx, 181, 934, MINT, 5);
    label(ctx, event.phase, 203, 934, { size: 30, color: INK });
  }
}

function chipRoute(a, b) {
  if (a.row === b.row) {
    const d = a.row % 2 ? -7 : 7;
    return route([[a.x + 29, a.y + d], [a.x + 43, a.y + d], [b.x - 41, b.y - d], [b.x - 29, b.y - d]]);
  }
  const d = a.col % 2 ? -9 : 9;
  return route([[a.x + d, a.y + 23], [a.x + d, a.y + 35], [b.x - d, b.y - 35], [b.x - d, b.y - 23]]);
}

function drawChip(ctx, chip) {
  const { x, y, kind } = chip;
  box(ctx, x - 31, y - 25, 65, 53, 6, '#050e15');
  for (const offset of [-15, 0, 15]) {
    for (const direction of [-1, 1]) {
      trace(ctx, [[x + direction * 25, y + offset * 0.72], [x + direction * 36, y + offset * 0.72]], '#87a69a', 2.6);
      trace(ctx, [[x + offset, y + direction * 19], [x + offset, y + direction * 30]], '#87a69a', 2.6);
    }
  }
  box(ctx, x - 28, y - 23, 56, 46, 6, ['#253d42', '#284248', '#303f4b', '#32473e'][kind], '#6d9691', 1.2);
  box(ctx, x - 19, y - 15, 38, 29, 4, '#192c34', '#476263', 1);
  for (let i = 0; i < 3; i++) {
    box(ctx, x - 12 + i * 9, y - 7, 4.5, 13 + (i === kind % 3 ? 5 : 0), 1.2,
      i === kind % 3 ? '#80ae99' : '#466967');
  }
  lamp(ctx, x + 21, y - 16, '#a3c6b3', 1.8);
}

function boardSurface(ctx, layout, paths) {
  box(ctx, -809, -460, 1618, 920, 30, '#101e27', '#395d61', 3);
  box(ctx, -795, -446, 1590, 892, 23, '#183033', '#274b4c', 2);
  ctx.fillStyle = '#688d871e';
  for (let y = -426; y < 430; y += 13) for (let x = -775; x < 780; x += 13) ctx.fillRect(x, y, 1.2, 1.2);
  for (const { points } of paths) {
    trace(ctx, points, '#112127', 5);
    trace(ctx, points, '#557b76', 1.8);
  }
  for (const chip of layout.chips) drawChip(ctx, chip);
  for (const x of [-770, 770]) for (const y of [-420, 420]) {
    lamp(ctx, x, y, '#112128', 10);
    lamp(ctx, x, y, '#678483', 6);
    trace(ctx, [[x - 3, y + 3], [x + 3, y - 3]], '#263f43', 1.8);
  }
}

function board(ctx, frame, cache) {
  if (!cache.board) {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH; canvas.height = HEIGHT;
    const surface = canvas.getContext('2d');
    surface.translate(WIDTH / 2, HEIGHT / 2);
    const paths = frame.layout.connections.map(([a, b]) => chipRoute(a, b));
    cache.board = { canvas, paths, reverse: paths.map(path => route([...path.points].reverse())) };
    boardSurface(surface, frame.layout, paths);
  }
  const { canvas, paths, reverse } = cache.board;
  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT / 2);
  ctx.scale(frame.zoom, frame.zoom);
  ctx.shadowColor = '#030c14dd'; ctx.shadowBlur = 35; ctx.shadowOffsetY = 14;
  ctx.drawImage(canvas, -WIDTH / 2, -HEIGHT / 2);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  for (const event of frame.pulses) {
    const path = (event.reverse ? reverse : paths)[event.index];
    const progress = (frame.time - event.start) / (event.end - event.start);
    pulse(ctx, path, progress, { color: event.tint === 'warm' ? AMBER : '#b4f4fa', radius: 3.1, spacing: 0.2 });
  }
  for (const fault of frame.faults) {
    const { x, y } = frame.layout.chips[fault.index];
    const progress = (frame.time - fault.start) / (fault.end - fault.start);
    ctx.save();
    ctx.globalAlpha = smooth(progress / 0.13) * (1 - smooth((progress - 0.22) / 0.78));
    radial(ctx, x, y, 63, '#ef554a');
    box(ctx, x - 28, y - 23, 56, 46, 6, '#963a3a', '#ff9281', 2);
    trace(ctx, [[x - 12, y + 8], [x - 4, y - 7], [x + 2, y + 3], [x + 10, y - 9]], '#ffd3c4', 2.4);
    ctx.restore();
  }
  if (frame.glow > 0) {
    ctx.save();
    ctx.globalAlpha = frame.glow * (0.92 + 0.08 * Math.sin(frame.time * 2.4));
    ctx.shadowColor = '#49ffa7'; ctx.shadowBlur = 30;
    box(ctx, -807, -458, 1614, 916, 29, null, '#43d795', 9);
    ctx.shadowBlur = 12;
    box(ctx, -807, -458, 1614, 916, 29, null, '#bbffdc', 2.5);
    ctx.restore();
  }
  ctx.restore();
}

export class IntroStage {
  constructor(canvas, annotationCanvas) {
    this.canvas = canvas;
    this.annotationCanvas = annotationCanvas;
    this.previousVisibility = canvas.style.visibility;
    canvas.style.visibility = 'hidden';
    annotationCanvas.width = WIDTH;
    annotationCanvas.height = HEIGHT;
    this.ctx = annotationCanvas.getContext('2d');
    this.backdrop = document.createElement('canvas');
    this.backdrop.width = WIDTH; this.backdrop.height = HEIGHT;
    background(this.backdrop.getContext('2d'));
    this.cache = {};
  }

  render(frame, annotations) {
    const ctx = this.ctx;
    ctx.drawImage(this.backdrop, 0, 0);
    if (frame.kind === 'machine-turing') turing(ctx, frame, annotations);
    else if (frame.kind === 'architecture-von-neumann') architecture(ctx, frame, annotations);
    else board(ctx, frame, this.cache);
    this.details = { width: WIDTH, height: HEIGHT, projection: '2d' };
    if (frame.kind === 'machine-turing') Object.assign(this.details, {
      headPosition: frame.position, headState: frame.state, activeRule: frame.ruleIndex,
    });
    else if (frame.kind === 'architecture-von-neumann') Object.assign(this.details, {
      activeBus: frame.event.route, address: frame.event.address, storedResult: frame.event.data[12],
    });
    else Object.assign(this.details, { components: frame.layout.chips.length, faults: frame.faults.length, zoom: frame.zoom, glow: frame.glow });
  }

  inspect() { return this.details; }
  png() { return this.annotationCanvas.toDataURL('image/png'); }
  dispose() {
    this.canvas.style.visibility = this.previousVisibility;
    this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
    this.cache = {};
  }
}
