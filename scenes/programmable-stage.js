import { BLOCK, ENCODING_GROUPS, LOGICAL_COLORS, MICRO_COLORS, TARGET_RULE, colorOf } from './programmable-automaton.js';
import { EMULATOR_PALETTE } from './recursive-colonies.js';
import { DIM, HEIGHT, WIDTH, box, label, lamp, pulse, route, trace } from './intro-graphics.js';
import { smooth } from './intro-scenes.js';
import { drawHierarchy, drawReliability, drawSummary } from './programmable-finale-stage.js';

const BG = '#101722', PANEL = '#172231', EDGE = '#2c4055', TEXT = '#ecf1f7', WIRE = '#849db4';
const VIEW = [92, 100, 1736, 875];
const RASTER = 12;

function atlas(rows, palette, colorIndex, raster = 1) {
  const image = document.createElement('canvas');
  image.width = rows[0].length;
  image.height = rows.length;
  const ctx = image.getContext('2d');
  const pixels = ctx.createImageData(image.width, image.height);
  const colors = palette.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
  rows.forEach((row, y) => row.forEach((state, x) => {
    const index = (y * image.width + x) * 4;
    pixels.data.set(colors[colorIndex(state)], index);
    pixels.data[index + 3] = 255;
  }));
  ctx.putImageData(pixels, 0, 0);
  if (raster === 1) return image;
  const expanded = document.createElement('canvas');
  expanded.width = image.width * raster;
  expanded.height = image.height * raster;
  const expandedCtx = expanded.getContext('2d');
  expandedCtx.imageSmoothingEnabled = false;
  expandedCtx.drawImage(image, 0, 0, expanded.width, expanded.height);
  return expanded;
}

function arrow(ctx, x, y, end, color) {
  trace(ctx, [[x, y], [end, y]], color, 2);
  trace(ctx, [[end - 7, y - 5], [end, y], [end - 7, y + 5]], color, 2);
}

function ruleExample(ctx, left, top, size, inputs, output, palette, index, emphasize = false) {
  for (const [i, state] of inputs.entries()) {
    const center = emphasize && i === Math.floor(inputs.length / 2);
    box(ctx, left + i * (size + 3), top, size, size, 1, palette[index(state)], center ? TEXT : null, 1.7);
  }
  const edge = left + inputs.length * (size + 3);
  arrow(ctx, edge + 5, top + size / 2, edge + 29, WIRE);
  box(ctx, edge + 41, top, size, size, 1, palette[index(output)]);
}

function drawOpening(ctx, frame, image, annotations) {
  ctx.save();
  ctx.globalAlpha = frame.openingOpacity;
  const side = 16.25, left = 112, top = 149;
  ctx.drawImage(image, 0, 0, image.width, frame.rows, left, top, image.width * side, frame.rows * side);
  trace(ctx, [[1330, 162], [1330, 892]], EDGE, 1.4);
  const center = 1561;
  if (annotations) label(ctx, 'Transitions', center, 206, { size: 31, weight: 650, align: 'center' });
  let y = 282;
  for (const [i, example] of frame.examples.entries()) {
    const scale = .88 ** i, size = 39 * scale;
    ctx.save(); ctx.globalAlpha *= 1 - i * .052;
    ruleExample(ctx, center - (size * 4 + 50) / 2, y, size, example.inputs, example.output, MICRO_COLORS, colorOf, true);
    ctx.restore();
    y += 111 * scale;
  }
  for (const dx of [-19, 0, 19]) lamp(ctx, center + dx, y + 22, WIRE, 3);
  ctx.restore();
}

const PROGRAM_CENTERS = [568, 1352];
const encoderPaths = PROGRAM_CENTERS.map((x, i) => {
  const port = i === 0 ? 915 : 1005;
  return route([[x, 425], [x, 483], [port, 483], [port, 529]]);
});

function drawProgram(ctx, frame, annotations) {
  ctx.save();
  ctx.globalAlpha = frame.cardOpacity;
  box(ctx, 176, 138, 1568, 287, 14, PANEL, EDGE, 1.8);
  trace(ctx, [[960, 163], [960, 399]], EDGE, 1.4);
  if (annotations) {
    label(ctx, frame.host ? 'Automate de Gács' : `Règle ${TARGET_RULE}`, PROGRAM_CENTERS[0], 190,
      { size: 31, weight: 650, align: 'center' });
    label(ctx, 'État initial', PROGRAM_CENTERS[1], 190, { size: 31, weight: 650, align: 'center' });
  }
  if (frame.host) {
    frame.examples.slice(0, 7).forEach((example, i) => ruleExample(ctx, 236 + (i % 4) * 172,
      251 + Math.floor(i / 4) * 79, 24, example.inputs, example.output, MICRO_COLORS, colorOf, true));
    for (const x of [797, 815, 833]) lamp(ctx, x, 342, WIRE, 3);
  } else {
    for (let code = 7; code >= 0; code--) {
      const i = 7 - code;
      ruleExample(ctx, 236 + (i % 4) * 172, 251 + Math.floor(i / 4) * 79, 24,
        [(code >> 2) & 1, (code >> 1) & 1, code & 1], (TARGET_RULE >> code) & 1, LOGICAL_COLORS, bit => bit);
    }
  }
  const initial = frame.host ? frame.hostInitial : frame.initial;
  const pitch = frame.host ? 9.3 : 14;
  const left = PROGRAM_CENTERS[1] - (initial.length * pitch - 1) / 2;
  initial.forEach((bit, i) => box(ctx, left + i * pitch, 275, pitch - 1, pitch - 1, 1,
    frame.host ? MICRO_COLORS[colorOf(bit)] : LOGICAL_COLORS[bit]));

  if (frame.routeProgress > 0) {
    ctx.globalAlpha *= frame.routeProgress;
    for (const path of encoderPaths) {
      trace(ctx, path.points, WIRE, 2);
      pulse(ctx, path, frame.routeProgress, { color: LOGICAL_COLORS[1], radius: 5 });
    }
    box(ctx, 855, 525, 210, 56, 9, '#21364a', '#536d84', 1.6);
    if (annotations) label(ctx, 'Encodage', 960, 553, { size: 28, align: 'center', color: TEXT });
    const span = frame.codedRow.length * frame.tape.side;
    const xs = frame.fan.map((_, i) => 960 - span / 2 + span * (i + .5) / ENCODING_GROUPS);
    const stemY = 645, endY = frame.tape.y - 7;
    trace(ctx, [[960, 581], [960, stemY]], WIRE, 2);
    trace(ctx, [[xs[0], stemY], [xs.at(-1), stemY]], WIRE, 2);
    for (const [i, x] of xs.entries()) {
      const progress = frame.fan[i];
      const path = route([[x, stemY], [x, endY]]);
      trace(ctx, path.points, progress >= 1 ? '#b29362' : '#546d83', 1.8);
      trace(ctx, [[x - 5, endY - 7], [x, endY], [x + 5, endY - 7]], WIRE, 1.8);
      pulse(ctx, path, progress, { color: LOGICAL_COLORS[1], radius: 4.5 });
    }
  }
  ctx.restore();
}

function drawTape(ctx, frame) {
  const { y, side } = frame.tape, row = frame.codedRow, perGroup = row.length / ENCODING_GROUPS;
  const left = WIDTH / 2 - row.length * side / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(...VIEW); ctx.clip();
  ctx.globalAlpha = frame.tapeOpacity;
  for (let x = 0; x < row.length; x++) {
    const progress = frame.fan[Math.floor(x / perGroup)];
    const alpha = smooth((progress - .43 - .25 * (x % perGroup) / perGroup) / .31);
    const px = left + side * x;
    ctx.fillStyle = frame.prefilled ? MICRO_COLORS[colorOf(row[x])] : '#1b2938';
    ctx.fillRect(px, y, side, side);
    if (alpha > 0) {
      ctx.globalAlpha = frame.tapeOpacity * alpha;
      ctx.fillStyle = frame.selfTape ? EMULATOR_PALETTE[frame.selfTape[x]] : MICRO_COLORS[colorOf(row[x])];
      ctx.fillRect(px, y, side, side);
      ctx.globalAlpha = frame.tapeOpacity;
    }
    if (alpha < 1 && !frame.prefilled) {
      ctx.strokeStyle = '#52697d'; ctx.lineWidth = .65;
      ctx.strokeRect(px, y, side, side);
    }
  }
  ctx.restore();
}

function drawHistory(ctx, frame, micro, logical, annotations) {
  const { side, y } = frame.tape, columns = micro.width / RASTER, left = WIDTH / 2 - side * columns / 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(...VIEW); ctx.clip();
  ctx.globalAlpha = frame.opacity;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(micro, 0, 0, micro.width, frame.rows * RASTER, left, y, columns * side, frame.rows * side);
  ctx.imageSmoothingEnabled = false;
  if (frame.blockGrid > 0) {
    const pitch = BLOCK * side;
    if (frame.logicalBlend > 0) {
      const rows = Math.floor(frame.rows / BLOCK);
      ctx.globalAlpha = frame.logicalBlend * frame.opacity;
      ctx.drawImage(logical, 0, 0, logical.width, rows, left, y, logical.width * pitch, rows * pitch);
    }
    ctx.globalAlpha = .29 * frame.blockGrid * frame.opacity;
    ctx.strokeStyle = '#b7c8dc'; ctx.lineWidth = .85;
    ctx.beginPath();
    for (let x = 0; x <= logical.width; x++) {
      ctx.moveTo(left + x * pitch, y); ctx.lineTo(left + x * pitch, y + frame.rows * side);
    }
    for (let r = 0; r <= Math.floor(frame.rows / BLOCK); r++) {
      ctx.moveTo(left, y + r * pitch); ctx.lineTo(left + columns * side, y + r * pitch);
    }
    ctx.stroke();
  }
  ctx.restore();
  if (annotations && frame.logicalBlend > 0) {
    ctx.save(); ctx.globalAlpha = frame.logicalBlend * frame.opacity;
    label(ctx, `Règle ${frame.history.rule}`, WIDTH / 2, 92,
      { size: 28, color: TEXT, weight: 650, align: 'center' });
    ctx.restore();
  }
}

export class ProgrammableStage {
  constructor(canvas, annotationCanvas) {
    this.canvas = canvas; this.annotationCanvas = annotationCanvas;
    this.previousVisibility = canvas.style.visibility; canvas.style.visibility = 'hidden';
    annotationCanvas.width = WIDTH; annotationCanvas.height = HEIGHT;
    this.ctx = annotationCanvas.getContext('2d');
    this.finale = {};
  }

  render(frame, annotations = true) {
    const ctx = this.ctx;
    ctx.fillStyle = BG; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.imageSmoothingEnabled = false;
    if (frame.phase === 'hierarchy') drawHierarchy(ctx, frame, this.finale, annotations, atlas);
    else if (frame.phase === 'reliability-comparison') drawReliability(ctx, frame, this.finale, annotations, atlas);
    else if (frame.phase === 'programming-summary') drawSummary(ctx, frame, this.finale, annotations, atlas, ruleExample);
    else if (frame.opening) {
      this.opening ??= atlas(frame.opening, MICRO_COLORS, colorOf);
      drawOpening(ctx, frame, this.opening, annotations);
    } else if (frame.codedRow) {
      if (frame.cardOpacity > 0) drawProgram(ctx, frame, annotations);
      drawTape(ctx, frame);
    } else {
      this.micro ??= atlas(frame.history.micro, MICRO_COLORS, colorOf, RASTER);
      this.logical ??= atlas(frame.history.logical, LOGICAL_COLORS, bit => bit);
      drawHistory(ctx, frame, this.micro, this.logical, annotations);
    }
    if (annotations && frame.conceptual) {
      ctx.save();
      ctx.globalAlpha = frame.opacity;
      label(ctx, '* Illustration conceptuelle, pas une simulation de l’automate de Gács',
        WIDTH / 2, HEIGHT - 60, { size: 28, weight: 600, color: DIM, align: 'center' });
      ctx.restore();
    }
    this.details = { width: WIDTH, height: HEIGHT, projection: '2d', analogy: true,
      visibleRows: frame.rows, programmedGroups: frame.fan?.filter(progress => progress === 1).length ?? 0,
      logicalBlend: frame.logicalBlend ?? 0, level: frame.level ?? null, layersShown: frame.layersShown ?? null };
  }

  inspect() { return this.details; }
  png() { return this.annotationCanvas.toDataURL('image/png'); }
  dispose() {
    this.canvas.style.visibility = this.previousVisibility;
    this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
    for (const image of [this.opening, this.micro, this.logical]) if (image) image.width = 0;
    this.finale = {};
  }
}
