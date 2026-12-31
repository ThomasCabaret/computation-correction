import { box, label, lamp, trace } from './intro-graphics.js';
import { toomPalette as C } from '../toom-palette.js';

const DARK = {
  axis: '#69849c', grid: '#2c4055', red: '#ed5d59', track: '#263c50', alert: '#482a38',
  threshold: '#d5bdbe', progress: '#77adcf', edge: C.bg, accent: C.yellow, muted: C.muted,
};
const LIGHT = {
  axis: '#637282', grid: '#d7d2c7', red: '#b5454f', track: '#dddde0', alert: '#edd0cf',
  threshold: '#8a5354', progress: '#8097a8', edge: '#f5f3ed', accent: '#a07323', muted: '#4d6170', ink: '#273545',
};

export function drawVolumeReliability(ctx, panel, annotations) {
  drawReliability(ctx, panel, annotations, DARK, false);
}

export function drawCircuitReliability(ctx, panel, annotations) {
  drawReliability(ctx, panel, annotations, LIGHT, true);
}

function drawReliability(ctx, panel, annotations, colors, success) {
  const left = 1250, right = 1817, gaugeY = 325;
  const threshold = left + .71 * (right - left);
  const marker = left + (panel.marker ?? .33) * (right - left);
  const markerColor = marker > threshold ? colors.red : colors.accent;
  const plot = { left: left + 10, right: right - 5, top: 572, bottom: 874 };

  ctx.save();
  ctx.globalAlpha = panel.gauge;
  if (annotations) {
    label(ctx, success ? 'Probabilité de défaillance des composants' : 'Taux de défaillance', left, 228,
      { size: success ? 27 : 33, weight: 650, color: colors.ink });
    label(ctx, 'Seuil critique', threshold, 278, { size: 21, align: 'center', color: colors.muted });
  }
  box(ctx, left, gaugeY - 12, right - left, 24, 5, colors.track);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, gaugeY - 12, right - left, 24, 5);
  ctx.clip();
  box(ctx, threshold, gaugeY - 12, right - threshold, 24, 0, colors.alert);
  ctx.beginPath();
  ctx.rect(threshold, gaugeY - 12, right - threshold, 24);
  ctx.clip();
  for (let x = threshold - 24; x < right; x += 13) {
    trace(ctx, [[x, gaugeY + 12], [x + 25, gaugeY - 12]], colors.red, 2);
  }
  ctx.restore();
  ctx.setLineDash([5, 6]);
  trace(ctx, [[threshold, gaugeY - 28], [threshold, gaugeY + 33]], colors.threshold, 2);
  ctx.setLineDash([]);

  ctx.globalAlpha = panel.point;
  box(ctx, left, gaugeY - 4, Math.min(marker, threshold) - left, 8, 3, colors.progress);
  lamp(ctx, marker, gaugeY, colors.edge, 13);
  lamp(ctx, marker, gaugeY, markerColor, 9);

  ctx.globalAlpha = panel.chart;
  trace(ctx, [[marker, gaugeY + 34], [marker, 491]], colors.accent, 2.4);
  trace(ctx, [[marker - 8, 481], [marker, 491], [marker + 8, 481]], colors.accent, 2.4);
  if (annotations) {
    label(ctx, success ? 'Probabilité de réussite du calcul' : 'Durée de vie', plot.left, success ? 524 : 535,
      { size: 31, weight: 650, color: colors.ink });
    label(ctx, 'Redondance', plot.right, 920, { size: 29, align: 'right', weight: 650, color: colors.ink });
    if (success) {
      label(ctx, '100 %', plot.left + 12, plot.top - 13, { size: 20, color: colors.muted });
      label(ctx, '∞', plot.right + 20, plot.bottom, { size: 29, color: colors.muted });
    }
  }
  for (const fraction of [.25, .50, .75]) {
    const y = plot.bottom - fraction * (plot.bottom - plot.top);
    trace(ctx, [[plot.left, y], [plot.right, y]], colors.grid, 1.2);
  }
  if (success) ctx.setLineDash([6, 6]);
  trace(ctx, [[plot.left, plot.top], [plot.right, plot.top]], success ? colors.axis : colors.grid, 1.2);
  ctx.setLineDash([]);
  trace(ctx, [[plot.left, plot.top], [plot.left, plot.bottom], [plot.right, plot.bottom]], colors.axis, 1.8);
  trace(ctx, [[plot.left - 5, plot.top + 8], [plot.left, plot.top], [plot.left + 5, plot.top + 8]], colors.axis, 1.8);
  trace(ctx, [[plot.right - 8, plot.bottom - 5], [plot.right, plot.bottom], [plot.right - 8, plot.bottom + 5]], colors.axis, 1.8);

  if (panel.curve > 0) {
    const width = plot.right - plot.left - 28;
    const height = plot.bottom - plot.top - 22;
    const normalizer = Math.expm1(4.3);
    const points = Array.from({ length: 61 }, (_, i) => {
      const u = i * panel.curve / 60;
      const y = success ? plot.top + (plot.bottom - plot.top) * .9 * Math.exp(-4.30 * u)
        : plot.bottom - 12 - height * Math.expm1(4.3 * u) / normalizer;
      return [plot.left + 5 + width * u, y];
    });
    trace(ctx, points, colors.accent, 4);
  }
  ctx.restore();
}
