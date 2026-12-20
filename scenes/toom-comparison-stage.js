import { toomPalette as C } from '../toom-palette.js';
import { box, label, trace } from './intro-graphics.js';
import { drawToomGrid } from './toom-grid.js';
import { drawToomChart, drawToomSlider } from './toom-monitor.js';

const STOP = '#ed5d59';
const RATE_CAP = .2;
const timeLabel = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

function blockedArrow(ctx, start, end, alpha, strike) {
  const [x, y] = end;
  const angle = Math.atan2(y - start[1], x - start[0]);
  const head = offset => [x - 17 * Math.cos(angle + offset), y - 17 * Math.sin(angle + offset)];
  ctx.save();
  ctx.globalAlpha *= alpha;
  trace(ctx, [start, end], C.muted, 4);
  trace(ctx, [head(-.48), end, head(.48)], C.muted, 4);
  const mx = (start[0] + x) / 2, my = (start[1] + y) / 2;
  const nx = Math.cos(angle + 1.15) * 23, ny = Math.sin(angle + 1.15) * 23;
  ctx.globalAlpha *= strike;
  trace(ctx, [[mx - nx, my - ny], [mx + nx, my + ny]], C.panel, 8);
  trace(ctx, [[mx - nx, my - ny], [mx + nx, my + ny]], STOP, 4.8);
  ctx.restore();
}

export function drawToomComparison(ctx, comparison) {
  const { left, right, leftAlpha, rightAlpha, arrows, barred } = comparison;
  ctx.save();
  ctx.globalAlpha = leftAlpha;
  box(ctx, 48, 41, 824, 993, 17, C.panel, C.line, 1.6);
  label(ctx, 'Au-dessus du seuil', 95, 92, { size: 37, weight: 650 });
  label(ctx, '8 × 8', 818, 92, { size: 28, color: C.muted, align: 'right', mono: true });
  drawToomSlider(ctx, 147, 147, 626, left.monitor.probability, { compact: true, cap: RATE_CAP });
  drawToomGrid(ctx, { ...left, camera: { x: 460, y: 481, pitch: 60 } });
  for (const [start, end] of [
    [[197, 308], [130, 254]], [[723, 308], [790, 254]],
    [[197, 655], [130, 709]], [[723, 655], [790, 709]],
  ]) blockedArrow(ctx, start, end, arrows, barred);
  drawToomChart(ctx, left.monitor, 144, 818, 654, 137, left.size ** 2, { compact: true, window: 10 });
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = rightAlpha[0];
  label(ctx, 'Même taux, deux tailles', 920, 88, { size: 38, weight: 650 });
  ctx.restore();

  for (const [i, frame] of right.entries()) {
    const top = 132 + i * 454;
    ctx.save();
    ctx.globalAlpha = rightAlpha[i];
    box(ctx, 914, top, 954, 432, 17, C.panel, C.line, 1.6);
    label(ctx, `${frame.size} × ${frame.size}`, 1105, top + 39, {
      size: 30, color: C.text, align: 'center', mono: true, weight: 650,
    });
    drawToomGrid(ctx, { ...frame, camera: { x: 1105, y: top + 238, pitch: 45 } });
    drawToomSlider(ctx, 1358, top + 55, 454, frame.monitor.probability, { compact: true, cap: RATE_CAP });
    drawToomChart(ctx, frame.monitor, 1361, top + 196, 451, 154, frame.size ** 2, {
      compact: true, window: 24, title: 'Nombre de défauts',
    });
    if (frame.monitor.lossAt !== null && frame.monitor.time >= frame.monitor.lossAt) {
      label(ctx, `Bascule à ${timeLabel.format(frame.monitor.lossAt)} s`, 1812, top + 398, {
        size: 23, color: C.yellow, align: 'right', weight: 650,
      });
    }
    ctx.restore();
  }
}
