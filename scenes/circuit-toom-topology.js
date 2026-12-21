import { box, label, lamp, route, trace } from './intro-graphics.js';

const INK = '#273545';
const INPUT = '#456f91';
const LOOP = '#178460';
const HALF = 29;
const PITCH = 87;
const TITLE_Y = 285;
const rowY = i => 374 + i * PITCH;

function cable(ctx, points, progress, color) {
  if (progress === 0) return;
  const { total } = route(points);
  ctx.setLineDash(progress < 1 ? [progress * total, total] : []);
  trace(ctx, points, color, 3.5);
  ctx.setLineDash([]);
  lamp(ctx, ...points[0], color, 3.7);
  if (progress < 1) return;

  const [x, y] = points.at(-1), [px, py] = points.at(-2);
  const angle = Math.atan2(y - py, x - px);
  const wing = offset => [x - 11 * Math.cos(angle + offset), y - 11 * Math.sin(angle + offset)];
  trace(ctx, [wing(-.52), [x, y], wing(.52)], color, 3.5);
}

function cell(ctx, x, y, focus, input) {
  const tone = focus ? '#cceadc' : input ? '#dae7f0' : '#eeede7';
  const outline = focus ? LOOP : input ? INPUT : '#cdd2d5';
  box(ctx, x - HALF, y - HALF, 2 * HALF, 2 * HALF, 5, tone, outline, focus || input ? 2 : 1.4);
  if (input) box(ctx, x - 8, y - 8, 16, 16, 2, INPUT);
  if (!focus) return;

  ctx.beginPath();
  ctx.moveTo(x - 9, y - 10);
  ctx.lineTo(x + 11, y);
  ctx.lineTo(x - 9, y + 10);
  ctx.closePath();
  ctx.fillStyle = LOOP;
  ctx.fill();
}

function feedback(ctx, x, y, progress) {
  cable(ctx, [[x + HALF, y], [x + 46, y], [x + 50, y + 5], [x + 50, y + 45],
    [x + 45, y + 50], [x + 5, y + 50], [x, y + 45], [x, y + HALF]], progress, LOOP);
}

function drawBundle(ctx, bundle, wiring, annotations) {
  const { size, target, sources } = bundle;
  const x = 1130;
  if (annotations) label(ctx, 'Von Neumann', x, TITLE_Y, { size: 33, color: INK, align: 'center', weight: 650 });
  for (let i = 0; i < size; i++) cell(ctx, x, rowY(i), i === target, i !== target && sources.includes(i));

  const y = rowY(target), edge = x - HALF;
  for (const [i, source] of sources.slice(1).entries()) {
    const from = rowY(source);
    const outer = Math.abs(source - target) > 2;
    const margin = outer ? 57 : 28;
    const at = y + (outer ? 11 : -11);
    const rail = edge - margin;
    cable(ctx, [[edge, from], [rail + 6, from], [rail, from + 6], [rail, at - 6], [rail + 6, at], [edge, at]],
      wiring[i + 1], INPUT);
  }
  feedback(ctx, x, y, wiring[0]);
}

export function drawCircuitTopologies(ctx, topology, annotations) {
  if (topology.opacity === 0) return;
  const { size, target, sources, bundle, wiring } = topology;
  const centerX = 1540;
  const mid = (size - 1) / 2;
  const cellCenter = index => [
    centerX + (index % size - mid) * PITCH,
    rowY(Math.floor(index / size)),
  ];

  ctx.save();
  ctx.globalAlpha = topology.opacity;
  drawBundle(ctx, bundle, wiring, annotations);
  if (annotations) label(ctx, 'Mémoire de Toom', centerX, TITLE_Y, { size: 33, color: INK, align: 'center', weight: 650 });
  for (let i = 0; i < size * size; i++) {
    const [x, y] = cellCenter(i);
    cell(ctx, x, y, i === target, i !== target && sources.includes(i));
  }
  const [x, y] = cellCenter(target);
  const [, north, west] = sources;
  const [nx, ny] = cellCenter(north), [wx, wy] = cellCenter(west);
  cable(ctx, [[nx, ny + HALF], [x, y - HALF]], wiring[1], INPUT);
  cable(ctx, [[wx + HALF, wy], [x - HALF, y]], wiring[2], INPUT);
  feedback(ctx, x, y, wiring[0]);
  ctx.restore();
}
