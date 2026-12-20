import { toomPalette as C } from '../toom-palette.js';
import { box, label, trace } from './intro-graphics.js';
import { drawToomGrid } from './toom-grid.js';
import { drawToomChart, drawToomSlider } from './toom-monitor.js';

const STOP = '#ed5d59';
const RATE_CAP = .2;
const timeLabel = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

function outwardArrow(ctx, start, end, y, alpha) {
  const tail = end - Math.sign(end - start) * 15;
  ctx.save();
  ctx.globalAlpha *= alpha;
  trace(ctx, [[start, y], [end, y]], STOP, 5);
  trace(ctx, [[tail, y - 9], [end, y], [tail, y + 9]], STOP, 5);
  ctx.restore();
}

function stopBadge(ctx, center, y, width, text, fill) {
  box(ctx, center - width / 2, y - 18, width, 36, 7, fill);
  label(ctx, text, center, y, { size: 23, align: 'center', color: C.bg, weight: 700 });
}

export function drawToomComparison(ctx, comparison) {
  const { left, right, leftAlpha, rightAlpha, arrows } = comparison;
  ctx.save();
  ctx.globalAlpha = leftAlpha;
  label(ctx, 'Au-dessus du seuil', 50, 88, { size: 38, weight: 650 });
  label(ctx, '8 × 8', 870, 88, { size: 28, color: C.muted, align: 'right', mono: true });
  box(ctx, 48, 132, 824, 902, 17, C.panel, C.line, 1.6);
  ctx.save();
  if (left.stopped) ctx.globalAlpha *= .72;
  drawToomSlider(ctx, 147, 179, 626, left.monitor.probability, { compact: true, cap: RATE_CAP });
  drawToomGrid(ctx, { ...left, camera: { x: 460, y: 532, pitch: 60 } });
  drawToomChart(ctx, left.monitor, 144, 865, 654, 115, left.size ** 2, { compact: true, window: 10 });
  ctx.restore();
  outwardArrow(ctx, 197, 116, 532, arrows);
  outwardArrow(ctx, 723, 804, 532, arrows);
  if (left.stopped) stopBadge(ctx, 460, 799, 126, 'Échec', STOP);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = rightAlpha[0];
  label(ctx, 'En dessous du seuil', 914, 88, { size: 38, weight: 650 });
  ctx.restore();

  for (const [i, frame] of right.entries()) {
    const top = 132 + i * 454;
    ctx.save();
    ctx.globalAlpha = rightAlpha[i];
    box(ctx, 914, top, 954, 432, 17, C.panel, C.line, 1.6);
    ctx.save();
    if (frame.stopped) ctx.globalAlpha *= .72;
    label(ctx, `${frame.size} × ${frame.size}`, 1105, top + 39, {
      size: 30, color: C.text, align: 'center', mono: true, weight: 650,
    });
    drawToomGrid(ctx, { ...frame, camera: { x: 1105, y: top + 238, pitch: 45 } });
    drawToomSlider(ctx, 1358, top + 55, 454, frame.monitor.probability, { compact: true, cap: RATE_CAP });
    drawToomChart(ctx, frame.monitor, 1361, top + 196, 451, 154, frame.size ** 2, {
      compact: true, window: 24, title: 'Nombre de défauts',
    });
    ctx.restore();
    if (frame.stopped) {
      stopBadge(ctx, 1705, top + 398, 214, `Bascule à ${timeLabel.format(frame.monitor.lossAt)} s`, C.yellow);
    }
    ctx.restore();
  }
}
