import { toomPalette as C } from '../toom-palette.js';
import { WIDTH, HEIGHT } from './intro-graphics.js';
import { drawToomComparison } from './toom-comparison-stage.js';
import { drawToomGrid } from './toom-grid.js';
import { drawToomMonitor } from './toom-monitor.js';
import { drawToomWrap } from './toom-wrap.js';

function drawExperiment(ctx, frame) {
  drawToomGrid(ctx, frame);
  drawToomMonitor(ctx, frame.monitor, Math.sqrt(frame.state.length), frame.stopped);
}

export function drawToomPartOne(ctx, frame) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (frame.wrap !== undefined) {
    drawToomWrap(ctx, frame);
    return;
  }
  const { comparison } = frame;
  if (!comparison) {
    drawExperiment(ctx, frame);
    return;
  }
  if (comparison.previousAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = comparison.previousAlpha;
    drawExperiment(ctx, comparison.previous);
    ctx.restore();
  }
  drawToomComparison(ctx, comparison);
}
