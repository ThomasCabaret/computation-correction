import { recursiveShade, RECURSIVE_BLOCK, EMULATOR_LEVELS, EMULATOR_PALETTE, TERMINAL_PALETTE } from './recursive-colonies.js';

const WIDTH = 1920, HEIGHT = 1080, BACKGROUND = '#101722';
const VIEW = { left: 144, top: 84, right: 1776, bottom: 996 };

/** An illustrative hierarchy of colourful hosts ending in a binary guest. */
export class RecursiveStage {
  constructor(canvas, annotationCanvas) {
    this.canvas = canvas; this.annotationCanvas = annotationCanvas;
    this.previousVisibility = canvas.style.visibility; canvas.style.visibility = 'hidden';
    annotationCanvas.width = WIDTH; annotationCanvas.height = HEIGHT;
    this.ctx = annotationCanvas.getContext('2d');
    this.atlases = [];
    this.atlasLeft = -192;
  }

  prepare(history) {
    if (history === this.history) return;
    for (const canvas of this.atlases) canvas.width = 0;
    this.history = history;
    this.atlases = Array.from({ length: EMULATOR_LEVELS + 1 }, (_, level) => {
      const canvas = document.createElement('canvas'); canvas.width = 384; canvas.height = 256;
      const ctx = canvas.getContext('2d'), pixels = ctx.createImageData(384, 256);
      const terminal = level === EMULATOR_LEVELS;
      const rgb = (terminal ? TERMINAL_PALETTE : EMULATOR_PALETTE)
        .map(hex => [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16)));
      for (let y = 0; y < 256; y++) for (let x = 0; x < 384; x++) {
        const col = x + this.atlasLeft, index = (y * 384 + x) * 4;
        const state = history.stateAt(level, col, y);
        const color = terminal ? state : 2 * state + recursiveShade(col, y);
        pixels.data.set(rgb[color], index); pixels.data[index + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      return canvas;
    });
  }

  drawLayer(layer, alpha, grid = 0) {
    const ctx = this.ctx, { side, center, rows } = layer;
    const x0 = WIDTH / 2 - center[0] * side, y0 = HEIGHT / 2 - center[1] * side;
    const firstX = Math.floor((VIEW.left - x0) / side), lastX = Math.ceil((VIEW.right - x0) / side);
    const firstY = Math.max(0, Math.floor((VIEW.top - y0) / side));
    const lastY = Math.min(rows, Math.ceil((VIEW.bottom - y0) / side));
    ctx.globalAlpha = alpha;
    // The field is fixed: sample a one-pixel-per-cell atlas rather than repaint
    // tens of thousands of cells every video frame during the deepest zoom.
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.atlases[layer.level], firstX - this.atlasLeft, firstY, lastX - firstX, lastY - firstY,
      x0 + firstX * side, y0 + firstY * side, (lastX - firstX) * side, (lastY - firstY) * side);
    ctx.strokeStyle = BACKGROUND; ctx.lineWidth = Math.max(0.45, Math.min(0.95, side * 0.025));
    ctx.globalAlpha = alpha * 0.45; ctx.beginPath();
    for (let x = firstX; x <= lastX; x++) {
      const px = x0 + x * side; ctx.moveTo(px, y0 + firstY * side); ctx.lineTo(px, y0 + lastY * side);
    }
    for (let y = firstY; y <= lastY; y++) {
      const py = y0 + y * side; ctx.moveTo(x0 + firstX * side, py); ctx.lineTo(x0 + lastX * side, py);
    }
    ctx.stroke();
    if (grid > 0) {
      ctx.globalAlpha = grid; ctx.strokeStyle = '#b8ccce'; ctx.lineWidth = 1.15; ctx.beginPath();
      for (let x = Math.ceil(firstX / RECURSIVE_BLOCK) * RECURSIVE_BLOCK; x <= lastX; x += RECURSIVE_BLOCK) {
        ctx.moveTo(x0 + x * side, y0 + firstY * side); ctx.lineTo(x0 + x * side, y0 + lastY * side);
      }
      for (let y = Math.ceil(firstY / RECURSIVE_BLOCK) * RECURSIVE_BLOCK; y <= lastY; y += RECURSIVE_BLOCK) {
        ctx.moveTo(x0 + firstX * side, y0 + y * side); ctx.lineTo(x0 + lastX * side, y0 + y * side);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  render(frame) {
    this.prepare(frame.history);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    ctx.fillStyle = BACKGROUND; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.save(); ctx.beginPath(); ctx.rect(VIEW.left, VIEW.top, VIEW.right - VIEW.left, VIEW.bottom - VIEW.top); ctx.clip();
    // Opaque fine layer under the parent gives a true crossfade, not two
    // translucent layers darkening toward the background at the handover.
    if (frame.blend < 1) this.drawLayer(frame.fine, 1, frame.blockGrid);
    if (frame.blend > 0) this.drawLayer(frame.parent, frame.blend);
    ctx.restore();
    this.lastCounts = { width: WIDTH, height: HEIGHT, projection: '2d', textLabels: 0, analogy: true,
      level: frame.level, loopPhase: frame.loopPhase, blend: frame.blend,
      terminalBlend: frame.terminalBlend, terminalRule: frame.history.terminalRule,
      visibleRole: frame.terminalBlend === 1 ? 'terminal' : frame.terminalBlend > 0 ? 'handover-to-terminal' : 'emulator',
      emulatorColors: EMULATOR_PALETTE.length, terminalColors: TERMINAL_PALETTE.length,
      zoomFactor: frame.zoomFactor, timeAcceleration: frame.timeAcceleration,
      microscopicClock: frame.microscopicClock, microRows: frame.fine.rows,
      blockSize: RECURSIVE_BLOCK, loopPeriod: 24 };
  }
  inspect() { return this.lastCounts; }
  png() { return this.annotationCanvas.toDataURL('image/png'); }
  dispose() {
    this.canvas.style.visibility = this.previousVisibility;
    this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
    for (const canvas of this.atlases) canvas.width = 0;
    this.atlases = []; this.history = null;
  }
}
