import { toomPalette as C } from '../toom-palette.js';
import { WIDTH, HEIGHT, box, label, trace } from './intro-graphics.js';

const CYAN = '#9bcee9';
const GRID_LINE = '#364b60';
const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 });
const seconds = value => String(Math.round(value)).concat(' s');

export function drawToomBadge(ctx, center, y, width, text, fill = '#ed5d59') {
  box(ctx, center - width / 2, y - 18, width, 36, 7, fill);
  label(ctx, text, center, y, { size: 23, align: 'center', color: C.bg, weight: 700 });
}

export function drawToomSlider(ctx, x, y, width, rate, { compact = false, cap = .15 } = {}) {
  label(ctx, 'Taux de perturbation', x, y, { size: compact ? 27 : 32 });
  label(ctx, 'par case et par cycle', x, y + 29, { size: compact ? 16 : 19, color: C.muted });
  label(ctx, percent.format(rate), x + width, y, { size: compact ? 32 : 40, color: CYAN, align: 'right', mono: true });

  const py = y + (compact ? 57 : 63);
  const length = width * Math.min(1, rate / cap);
  box(ctx, x, py - 4, width, 8, 4, GRID_LINE);
  if (length > 0) box(ctx, x, py - 4, length, 8, 4, '#73aacd');
  ctx.beginPath();
  ctx.arc(x + length, py, compact ? 10 : 13, 0, Math.PI * 2);
  ctx.fillStyle = '#d7effb';
  ctx.fill();
  const size = compact ? 15 : 18;
  label(ctx, '0 %', x, py + 28, { size, color: C.muted });
  label(ctx, percent.format(cap), x + width, py + 28, { size, color: C.muted, align: 'right' });
}

export function drawToomChart(ctx, monitor, x, y, w, h, total, {
  compact = false, window = compact ? 12 : 9, title = 'Évolution du nombre de défauts',
} = {}) {
  const end = Math.max(window, monitor.time);
  const start = end - window;
  const max = compact ? total : Math.max(12, Math.ceil(Math.max(...monitor.measurements.map(point => point.count)) / 4) * 4);
  const xOf = time => x + (time - start) / window * w;
  const yOf = count => y + h - Math.min(count / max, 1) * h;
  const axisSize = compact ? 14 : 18;
  const captionY = y - (compact ? 29 : 52);
  label(ctx, title, x, captionY, { size: compact ? 25 : 31 });
  label(ctx, `${monitor.count} / ${total}`, x + w, captionY, {
    size: compact ? 23 : 26, color: monitor.count > total / 2 ? C.yellow : CYAN, align: 'right', mono: true,
  });
  for (const count of [0, max / 2, max]) {
    const py = yOf(count);
    if (compact && count === max / 2) ctx.setLineDash([6, 6]);
    trace(ctx, [[x, py], [x + w, py]], compact && count === max / 2 ? '#9a7f51' : GRID_LINE, 1.15);
    ctx.setLineDash([]);
    label(ctx, count.toLocaleString('fr-FR'), x - 11, py, { size: axisSize, color: C.muted, align: 'right', mono: true });
  }
  trace(ctx, [[x, y], [x, y + h]], GRID_LINE, 1.1);
  label(ctx, seconds(start), x, y + h + 18, { size: axisSize, color: C.muted });
  label(ctx, seconds(end), x + w, y + h + 18, { size: axisSize, color: C.muted, align: 'right' });
  if (monitor.lossAt != null && monitor.lossAt >= start && monitor.lossAt <= monitor.time) {
    const marker = xOf(monitor.lossAt);
    ctx.setLineDash([4, 5]);
    trace(ctx, [[marker, y], [marker, y + h]], C.yellow, 1.4);
    ctx.setLineDash([]);
  }

  const first = monitor.measurements.findLastIndex(point => point.time <= start);
  const history = monitor.measurements.slice(Math.max(0, first))
    .filter(point => point.time <= monitor.time);
  const points = history.map(point => [xOf(Math.max(start, point.time)), yOf(point.count)]);
  points.push([xOf(monitor.time), yOf(monitor.count)]);
  trace(ctx, points, CYAN, compact ? 2 : 2.8);
  if (compact) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h / 2);
    ctx.clip();
    trace(ctx, points, C.yellow, 2.1);
    ctx.restore();
  }
  const [lastX, lastY] = points.at(-1);
  ctx.beginPath();
  ctx.arc(lastX, lastY, compact ? 3.7 : 5, 0, Math.PI * 2);
  ctx.fillStyle = monitor.count > total / 2 ? C.yellow : '#daf3ff';
  ctx.fill();
}

function drawLogicalState(ctx, logical, stopped) {
  const center = 759;
  box(ctx, 621, 870, 276, 185, 12, C.bg, C.line, 1.4);
  label(ctx, 'État logique global', center, 899, { size: 24, align: 'center' });
  label(ctx, logical ?? '–', center, 955, {
    size: 84, align: 'center', mono: true, weight: 700, color: stopped ? '#ffd4d6' : '#d7effb',
  });
  if (stopped) drawToomBadge(ctx, center, 1020, 115, 'Échec');
  else if (logical === null) label(ctx, 'Égalité', center, 1020, { size: 23, align: 'center', color: C.muted });
}

export function drawToomMonitor(ctx, monitor, size, stopped) {
  if (!monitor || monitor.alpha <= 0) return;
  const total = size ** 2;
  ctx.save();
  ctx.globalAlpha *= monitor.alpha;
  if (monitor.placement === 'side') {
    box(ctx, 997, 206, 780, 666, 15, C.panel, C.line, 1.4);
    drawToomSlider(ctx, 1050, 269, 668, monitor.probability);
    trace(ctx, [[1046, 403], [1718, 403]], C.line, 1.5);
    drawToomChart(ctx, monitor, 1087, 507, 631, 274, total);
  } else {
    box(ctx, 0, 846, WIDTH, HEIGHT - 846, 0, C.panel);
    trace(ctx, [[0, 846], [WIDTH, 846]], GRID_LINE, 2);
    drawToomSlider(ctx, 76, 929, 478, monitor.probability, { compact: true });
    drawLogicalState(ctx, monitor.logical, stopped);
    drawToomChart(ctx, monitor, 985, 933, 843, 100, total, { compact: true });
  }
  ctx.restore();
}
