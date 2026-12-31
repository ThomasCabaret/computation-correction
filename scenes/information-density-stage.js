import { toomPalette as C } from '../toom-palette.js';
import { WIDTH, HEIGHT, box, label, lamp, trace } from './intro-graphics.js';

const FAULT = '#df696d';
const BLUE = '#6e9bb8';
const STABLE_X = [245, 722, 1198, 1675];
const SIZE_X = [286, 636, 986, 1336];
// Illustrative margins shared by the four snapshots.
const NOISE_BAND = [3 / 24, 7 / 24];

function arrow(ctx, left, right, y, color = C.muted) {
  trace(ctx, [[left, y], [right, y], [right - 9, y - 6]], color, 2.2);
  trace(ctx, [[right, y], [right - 9, y + 6]], color, 2.2);
}

function vector(ctx, bits, bit, x, y, pitch, columns = bits.length / 2) {
  const rows = bits.length / columns;
  const width = (columns - 1) * pitch;
  const left = x - width / 2, halfHeight = (rows / 2 + .16) * pitch;
  const edge = width / 2 + pitch * .85;
  for (const dir of [-1, 1]) {
    const outer = x + dir * edge, inner = outer - dir * 9;
    trace(ctx, [[inner, y - halfHeight], [outer, y - halfHeight], [outer, y + halfHeight], [inner, y + halfHeight]], '#52718b', 2);
  }
  bits.forEach((value, i) => lamp(ctx, left + (i % columns) * pitch, y + (Math.floor(i / columns) - (rows - 1) / 2) * pitch,
    value !== bit ? FAULT : bit ? C.one : BLUE, pitch * .33));
}

function chip(ctx, x, y) {
  box(ctx, x - 33, y - 23, 66, 46, 5, C.panel, '#5e819b', 2);
  for (const dy of [-12, 0, 12]) {
    trace(ctx, [[x - 41, y + dy], [x - 33, y + dy]], '#5e819b', 2);
    trace(ctx, [[x + 33, y + dy], [x + 41, y + dy]], '#5e819b', 2);
  }
  trace(ctx, [[x - 17, y - 9], [x - 6, y - 9], [x + 2, y], [x + 18, y]], BLUE, 2);
  trace(ctx, [[x - 17, y + 9], [x - 6, y + 9], [x + 2, y]], BLUE, 2);
  for (const [dx, dy] of [[-17, -9], [-17, 9], [18, 0]]) lamp(ctx, x + dx, y + dy, BLUE, 2.8);
}

function noiseGauge(ctx, x, y, noise) {
  const halfWidth = 110;
  const left = x - halfWidth, right = x + halfWidth;
  const position = fraction => left + (right - left) * (fraction / .5);
  const [min, max] = NOISE_BAND.map(position);
  const level = position(noise);
  box(ctx, left, y - 4, right - left, 8, 4, '#304456');
  box(ctx, min, y - 11, max - min, 22, 3, '#284e4b');
  trace(ctx, [[left, y], [level, y]], BLUE, 2.5);
  for (const margin of [min, max]) trace(ctx, [[margin, y - 14], [margin, y + 14]], '#78ab99', 2);
  lamp(ctx, level, y, C.bg, 10.5);
  lamp(ctx, level, y, C.yellow, 7);
}

function stableCycles(ctx, frame) {
  const y = 476;
  for (const [index, state] of frame.stable.entries()) {
    if (!state.opacity) continue;
    ctx.globalAlpha = state.opacity * frame.stableOpacity;
    const x = STABLE_X[index];
    vector(ctx, state.bits, 0, x, y, 42, 2);
    noiseGauge(ctx, x, 818, state.noise);
    if (index > 0) {
      const previous = STABLE_X[index - 1], center = (previous + x) / 2;
      chip(ctx, center, y);
      arrow(ctx, previous + 72, center - 43, y);
      arrow(ctx, center + 43, x - 72, y);
    }
  }
}

function grid(ctx, size, state, x, y) {
  const pitch = 17, half = size * pitch / 2;
  box(ctx, x - half - 1, y - half - 1, half * 2 + 2, half * 2 + 2, 2, C.panel, '#52718b', 2);
  state.bits.forEach((bit, i) => {
    ctx.fillStyle = bit ? C.one : C.zero;
    ctx.fillRect(x - half + i % size * pitch + 1, y - half + Math.floor(i / size) * pitch + 1, pitch - 2, pitch - 2);
  });
}

function logicalBit(ctx, bit, x, y, annotations) {
  box(ctx, x - 25, y - 24, 50, 48, 7, bit ? C.one : C.zero, bit ? null : BLUE, 1.5);
  if (annotations) label(ctx, String(bit), x, y, { align: 'center', mono: true, weight: 700, size: 31, color: bit ? C.bg : C.text });
}

function compareSizes(ctx, frame, annotations) {
  ctx.globalAlpha = frame.comparisonOpacity;
  trace(ctx, [[148, 468], [1772, 468]], C.line, 1.4);
  if (annotations) {
    label(ctx, 'Faisceaux de von Neumann', 148, 147, { size: 33, weight: 650 });
    label(ctx, 'Mémoires de Toom', 148, 532, { size: 33, weight: 650 });
  }
  for (const [index, { bundle, grid: memory, side, opacity }] of frame.comparisons.entries()) {
    if (!opacity) continue;
    const x = SIZE_X[index];
    ctx.globalAlpha = opacity * frame.comparisonOpacity;
    logicalBit(ctx, bundle.bit, x, 232, annotations);
    vector(ctx, bundle.bits, bundle.bit, x, 317, 14.8);
    logicalBit(ctx, memory.bit, x, 596, annotations);
    grid(ctx, side, memory, x, 739);
    if (annotations) {
      const fraction = (total, y) => label(ctx, `1 / ${total}`, x, y, {
        align: 'center', mono: true, weight: 620, size: 28, color: C.muted,
      });
      fraction(bundle.bits.length, 402);
      fraction(memory.bits.length, 894);
    }
    if (index > 0) for (const y of [402, 894]) arrow(ctx, x - 212, x - 138, y, '#536d82');
  }

  if (frame.limit > 0) {
    ctx.globalAlpha = frame.limit;
    for (const y of [402, 894]) {
      arrow(ctx, 1480, 1595, y, C.yellow);
      if (annotations) {
        label(ctx, 'Densité d’information', 1663, y - 53, { size: 24, align: 'center', color: C.muted });
        label(ctx, '0', 1663, y, { size: 60, align: 'center', mono: true, weight: 700, color: C.yellow });
      }
    }
  }
}

export function drawInformationDensity(ctx, frame, annotations) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.save();
  if (frame.stableOpacity > 0) stableCycles(ctx, frame);
  if (frame.comparisonOpacity > 0) compareSizes(ctx, frame, annotations);
  ctx.restore();
}
