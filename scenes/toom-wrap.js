import { toomPalette as C } from '../toom-palette.js';
import { WIDTH, HEIGHT, box } from './intro-graphics.js';
import { smooth } from './intro-scenes.js';
import { TOOM_SIZE, WRAP_DURATION } from './toom-part-one.js';
import { drawToomGrid, toomGridGeometry } from './toom-grid.js';

const CYAN = '#8edcf0';
const GOLD = C.yellow;

function drawArrow(ctx, points, progress, color) {
  if (progress === 0) return;
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  let remaining = progress * lengths.reduce((sum, length) => sum + length, 0);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  let tip, angle;
  for (const [index, length] of lengths.entries()) {
    const [x, y] = points[index];
    const [nextX, nextY] = points[index + 1];
    const part = Math.min(1, remaining / length);
    tip = [x + (nextX - x) * part, y + (nextY - y) * part];
    angle = Math.atan2(nextY - y, nextX - x);
    ctx.lineTo(...tip);
    if (remaining <= length) break;
    remaining -= length;
  }
  ctx.stroke();
  const [x, y] = tip;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (const side of [-.47, .47]) {
    ctx.lineTo(x - 15 * Math.cos(angle + side), y - 15 * Math.sin(angle + side));
  }
  ctx.closePath();
  ctx.fill();
}

export function drawToomWrap(ctx, frame) {
  const elapsed = frame.wrap;
  const zoom = Math.min(smooth(elapsed / .65), smooth((WRAP_DURATION - elapsed) / .64));
  const pitch = 104 - 28 * zoom;
  const size = TOOM_SIZE;
  const last = size - 1;
  const camera = { x: WIDTH / 2, y: HEIGHT / 2, pitch };
  const { cell, left, top } = toomGridGeometry(size, camera);
  const half = cell / 2;
  const cx = col => left + col * pitch + half;
  const cy = row => top + row * pitch + half;

  drawToomGrid(ctx, { ...frame, camera, cue: null, vote: null, highlights: [] });
  if (zoom < 1) {
    ctx.save();
    ctx.globalAlpha *= 1 - zoom;
    drawToomGrid(ctx, { ...frame, camera });
    ctx.restore();
  }

  function ghost(col, row, activeColor, progress) {
    const x = cx(col) - half, y = cy(row) - half;
    if (progress > 0) {
      ctx.save();
      ctx.globalAlpha *= .13;
      box(ctx, x, y, cell, cell, 5, activeColor);
      ctx.restore();
    }
    box(ctx, x, y, cell, cell, 5, null, progress ? activeColor : C.muted, progress ? 2.4 : 1.6);
  }

  const north = smooth((elapsed - 2.82) / 1.2);
  const south = smooth((elapsed - 3.24) / 1.2);
  const west = smooth((elapsed - 6.55) / 1.1);
  const east = smooth((elapsed - 6.88) / 1.1);
  const vertical = smooth((elapsed - .55) / .6) * (1 - smooth((elapsed - 5.65) / .55));
  const horizontal = smooth((elapsed - 5.85) / .52) * (1 - smooth((elapsed - 8.67) / .3));

  const xLeft = cx(-1) - half - 76, xRight = cx(size) + half + 76;
  const yTop = cy(-1) - half - 45, yBottom = cy(size) + half + 45;
  const xNorth = cx(2) - pitch / 2, xSouth = cx(5) + pitch / 2;
  const yWest = cy(2) - pitch / 2, yEast = cy(5) + pitch / 2;

  ctx.save();
  const alpha = ctx.globalAlpha;
  if (vertical > 0) {
    ctx.globalAlpha = alpha * vertical;
    ctx.setLineDash([6, 6]);
    for (let col = 0; col < size; col++) {
      ghost(col, -1, CYAN, col === 2 ? north : 0);
      ghost(col, size, GOLD, col === 5 ? south : 0);
    }
    ctx.setLineDash([]);
    drawArrow(ctx, [
      [cx(2), cy(-1) - half], [cx(2), yTop], [xLeft, yTop], [xLeft, yBottom],
      [xNorth, yBottom], [xNorth, cy(last)], [cx(2) - half + 15, cy(last)],
    ], north, CYAN);
    drawArrow(ctx, [
      [cx(5), cy(size) + half], [cx(5), yBottom], [xRight, yBottom], [xRight, yTop],
      [xSouth, yTop], [xSouth, cy(0)], [cx(5) + half - 15, cy(0)],
    ], south, GOLD);
  }
  if (horizontal > 0) {
    ctx.globalAlpha = alpha * horizontal;
    ctx.setLineDash([6, 6]);
    for (let row = 0; row < size; row++) {
      ghost(-1, row, CYAN, row === 2 ? west : 0);
      ghost(size, row, GOLD, row === 5 ? east : 0);
    }
    ctx.setLineDash([]);
    drawArrow(ctx, [
      [cx(-1) - half, cy(2)], [xLeft, cy(2)], [xLeft, yTop], [xRight, yTop],
      [xRight, yWest], [cx(last), yWest], [cx(last), cy(2) - half + 15],
    ], west, CYAN);
    drawArrow(ctx, [
      [cx(size) + half, cy(5)], [xRight, cy(5)], [xRight, yBottom], [xLeft, yBottom],
      [xLeft, yEast], [cx(0), yEast], [cx(0), cy(5) + half - 15],
    ], east, GOLD);
  }
  ctx.restore();
}
