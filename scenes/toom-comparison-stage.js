import { toomPalette as C } from '../toom-palette.js';
import { box, label, trace } from './intro-graphics.js';
import { drawToomGrid } from './toom-grid.js';
import { drawToomBadge, drawToomChart, drawToomSlider } from './toom-monitor.js';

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

export function drawToomComparison(ctx, comparison) {
  const { left, right, leftAlpha, rightAlpha, arrows } = comparison;
  const leftX = 48, leftWidth = 824, rightX = 914, rightWidth = 954;
  ctx.save();
  ctx.globalAlpha = leftAlpha;
  label(ctx, 'Au-dessus du seuil', leftX + leftWidth / 2, 88, { size: 38, weight: 650, align: 'center' });
  box(ctx, leftX, 132, leftWidth, 902, 17, C.panel, C.line, 1.6);
  drawToomSlider(ctx, 147, 179, 626, left.monitor.probability, { compact: true, cap: RATE_CAP });
  drawToomGrid(ctx, { ...left, camera: { x: 460, y: 532, pitch: 60 } });
  drawToomChart(ctx, left.monitor, 144, 865, 654, 115, left.size ** 2, { compact: true, window: 10 });
  outwardArrow(ctx, 197, 116, 532, arrows);
  outwardArrow(ctx, 723, 804, 532, arrows);
  if (left.stopped) drawToomBadge(ctx, 460, 799, 126, 'Échec');
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = rightAlpha[0];
  label(ctx, 'En dessous du seuil', rightX + rightWidth / 2, 88, { size: 38, weight: 650, align: 'center' });
  ctx.restore();

  for (const [i, frame] of right.entries()) {
    const top = 132 + i * 454;
    ctx.save();
    ctx.globalAlpha = rightAlpha[i];
    box(ctx, rightX, top, rightWidth, 432, 17, C.panel, C.line, 1.6);
    label(ctx, `${frame.size} × ${frame.size}`, 1105, top + 39, {
      size: 30, color: C.text, align: 'center', mono: true, weight: 650,
    });
    drawToomGrid(ctx, { ...frame, camera: { x: 1105, y: top + 238, pitch: 45 } });
    drawToomSlider(ctx, 1358, top + 55, 454, frame.monitor.probability, { compact: true, cap: RATE_CAP });
    drawToomChart(ctx, frame.monitor, 1361, top + 196, 451, 154, frame.size ** 2, {
      compact: true, window: 24, title: 'Nombre de défauts',
    });
    if (frame.stopped) {
      drawToomBadge(ctx, 1705, top + 398, 214, `Bascule à ${timeLabel.format(frame.monitor.lossAt)} s`, C.yellow);
    }
    ctx.restore();
  }
}
