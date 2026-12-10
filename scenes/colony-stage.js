import { MICRO_PALETTE } from './colonies-2d.js';

const WIDTH = 1920, HEIGHT = 1080, CELL = 9, BACKGROUND = '#101722';
function rgb(hex) { return [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16)); }

/** Native 2D canvas renderer. The existing WebGL canvas keeps its own context. */
export class ColonyStage {
  constructor(canvas, annotationCanvas) {
    this.canvas = canvas; this.annotationCanvas = annotationCanvas;
    this.previousVisibility = canvas.style.visibility;
    canvas.style.visibility = 'hidden';
    annotationCanvas.width = WIDTH; annotationCanvas.height = HEIGHT;
    this.ctx = annotationCanvas.getContext('2d');
    this.microCanvas = document.createElement('canvas');
  }

  prepare(history) {
    if (history === this.history) return;
    this.history = history;
    const canvas = this.microCanvas, rows = history.micro;
    canvas.width = rows[0].length; canvas.height = rows.length;
    const ctx = canvas.getContext('2d'), pixels = ctx.createImageData(canvas.width, canvas.height), palette = MICRO_PALETTE.map(rgb);
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
      const index = (y * canvas.width + x) * 4;
      pixels.data.set(palette[rows[y][x]], index); pixels.data[index + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
  }

  render(frame) {
    this.prepare(frame.history);
    const ctx = this.ctx, { history } = frame;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    ctx.fillStyle = BACKGROUND; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const side = CELL * frame.view.scale;
    const x = WIDTH / 2 - frame.view.center[0] * side, y = HEIGHT / 2 - frame.view.center[1] * side;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, history.microWidth * side, frame.visibleRows * side); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.microCanvas, x, y, history.microWidth * side, history.microHeight * side);
    const grid = (step, alpha, width, color) => {
      if (alpha <= 0.001) return;
      ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
      ctx.beginPath();
      for (let col = 0; col <= history.microWidth; col += step) {
        const px = x + col * side; ctx.moveTo(px, y); ctx.lineTo(px, y + history.microHeight * side);
      }
      for (let row = 0; row <= history.microHeight; row += step) {
        const py = y + row * side; ctx.moveTo(x, py); ctx.lineTo(x + history.microWidth * side, py);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    };
    grid(1, 0.13, 0.6, '#101722');
    grid(4, frame.blockGrid * 0.44, 1.15, '#a9bdcd');
    ctx.restore();
    this.lastCounts = { visibleRows: frame.visibleRows, cells: history.microWidth * frame.visibleRows,
      macroColumns: history.width, macroRows: history.generations, states: 6, blockSize: 4,
      blockGrid: frame.blockGrid, zoom: frame.view.scale,
      textLabels: 0, analogy: true };
  }

  inspect() { return { ...this.lastCounts, width: WIDTH, height: HEIGHT, projection: '2d' }; }
  png() { return this.annotationCanvas.toDataURL('image/png'); }
  dispose() {
    this.canvas.style.visibility = this.previousVisibility;
    this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
    this.microCanvas.width = 0;
  }
}
