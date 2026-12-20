import { box, label, lamp, trace } from './intro-graphics.js';
import { toomPalette as C } from '../toom-palette.js';

const AXIS = '#69849c';
const GRID = '#2c4055';
const RED = '#ed5d59';

export function drawVolumeReliability(ctx, panel, annotations) {
  const left = 1250, right = 1817, gaugeY = 325;
  const threshold = left + .71 * (right - left);
  const marker = left + .33 * (right - left);
  const plot = { left: left + 10, right: right - 5, top: 572, bottom: 874 };

  ctx.save();
  ctx.globalAlpha = panel.gauge;
  if (annotations) {
    label(ctx, 'Taux de défaillance', left, 228, { size: 33, weight: 650 });
    label(ctx, 'Seuil critique', threshold, 278, { size: 21, align: 'center', color: C.muted });
  }
  box(ctx, left, gaugeY - 12, right - left, 24, 5, '#263c50');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, gaugeY - 12, right - left, 24, 5);
  ctx.clip();
  box(ctx, threshold, gaugeY - 12, right - threshold, 24, 0, '#482a38');
  ctx.beginPath();
  ctx.rect(threshold, gaugeY - 12, right - threshold, 24);
  ctx.clip();
  for (let x = threshold - 24; x < right; x += 13) {
    trace(ctx, [[x, gaugeY + 12], [x + 25, gaugeY - 12]], RED, 2);
  }
  ctx.restore();
  ctx.setLineDash([5, 6]);
  trace(ctx, [[threshold, gaugeY - 28], [threshold, gaugeY + 33]], '#d5bdbe', 2);
  ctx.setLineDash([]);

  ctx.globalAlpha = panel.point;
  box(ctx, left, gaugeY - 4, marker - left, 8, 3, '#77adcf');
  lamp(ctx, marker, gaugeY, C.bg, 13);
  lamp(ctx, marker, gaugeY, C.yellow, 9);

  ctx.globalAlpha = panel.chart;
  trace(ctx, [[marker, gaugeY + 34], [marker, 491]], C.yellow, 2.4);
  trace(ctx, [[marker - 8, 481], [marker, 491], [marker + 8, 481]], C.yellow, 2.4);
  if (annotations) {
    label(ctx, 'Durée de vie', plot.left, 535, { size: 31, weight: 650 });
    label(ctx, 'Redondance', plot.right, 920, { size: 29, align: 'right', weight: 650 });
  }
  for (const fraction of [.25, .50, .75, 1]) {
    const y = plot.bottom - fraction * (plot.bottom - plot.top);
    trace(ctx, [[plot.left, y], [plot.right, y]], GRID, 1.2);
  }
  trace(ctx, [[plot.left, plot.top], [plot.left, plot.bottom], [plot.right, plot.bottom]], AXIS, 1.8);
  trace(ctx, [[plot.left - 5, plot.top + 8], [plot.left, plot.top], [plot.left + 5, plot.top + 8]], AXIS, 1.8);
  trace(ctx, [[plot.right - 8, plot.bottom - 5], [plot.right, plot.bottom], [plot.right - 8, plot.bottom + 5]], AXIS, 1.8);

  if (panel.curve > 0) {
    const width = plot.right - plot.left - 28;
    const height = plot.bottom - plot.top - 22;
    const normalizer = Math.expm1(4.3);
    const points = Array.from({ length: 61 }, (_, i) => {
      const u = i * panel.curve / 60;
      return [plot.left + 5 + width * u, plot.bottom - 12 - height * Math.expm1(4.3 * u) / normalizer];
    });
    trace(ctx, points, C.yellow, 4);
  }
  ctx.restore();
}
