import { clamp, mix, smooth } from './intro-scenes.js';

export const WIDTH = 1920, HEIGHT = 1080;
export const INK = '#ecf2f1', DIM = '#a0b2c3', MINT = '#a5efcf', AMBER = '#efc887';
const MONO = 'ui-monospace, Consolas, monospace';
const SANS = '"Segoe UI", system-ui, sans-serif';

export function box(ctx, x, y, width, height, radius, fill, stroke, weight = 1) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = weight; ctx.stroke(); }
}

export function trace(ctx, points, color, weight = 2) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

export function label(ctx, value, x, y, { size = 25, color = INK, align = 'left', mono = false, weight = 550 } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${mono ? MONO : SANS}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function radial(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

export function lamp(ctx, x, y, color, radius = 4) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export function route(points) {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  return { points, lengths, total: lengths.reduce((sum, length) => sum + length, 0) };
}

export function pointOn(path, progress) {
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

export function pulse(ctx, path, progress, { color = MINT, radius = 4, spacing = 0.075 } = {}) {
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
