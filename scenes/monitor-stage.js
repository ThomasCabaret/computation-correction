import { WIDTH, HEIGHT, box, label, trace } from './intro-graphics.js';

const PANELS = {
  wave: { x: 68, y: 65, w: 1100, h: 574, name: 'MILIEU EXCITABLE', accent: '#9aeaff' },
  rule30: { x: 1188, y: 65, w: 664, h: 327, name: 'RÈGLE 30', accent: '#c5b4ff' },
  ant: { x: 1188, y: 412, w: 272, h: 345, name: 'FOURMI DE LANGTON', accent: '#dce4ff' },
  brain: { x: 1480, y: 412, w: 372, h: 345, name: 'BRIAN’S BRAIN', accent: '#f5aadc' },
  rule54: { x: 68, y: 661, w: 659, h: 354, name: 'RÈGLE 54', accent: '#a5b8ff' },
  detail: { x: 747, y: 661, w: 421, h: 354, name: 'MILIEU EXCITABLE / DÉTAIL', accent: '#9aeaff' },
  rule90: { x: 1188, y: 777, w: 664, h: 238, name: 'RÈGLE 90', accent: '#f0d7fa' },
};
const WAVE_COLORS = ['#171c29', '#b4f1ff', '#72c7f7', '#4d79b5', '#364879', '#252e50'];
const SHADOW = '#131620';
const MONITOR = '#1c202c';
const FRAME = '#383e52';

function panel(ctx, area, tick) {
  const { x, y, w, h, name, accent } = area;
  box(ctx, x + 3, y + 6, w, h, 0, SHADOW);
  box(ctx, x, y, w, h, 0, MONITOR, FRAME);
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, 44, 2);
  label(ctx, name, x + 16, y + 22, { size: 15, mono: true, color: accent });
  if (tick != null) label(ctx, String(tick).padStart(3, '0'), x + w - 16, y + 22, {
    size: 14, align: 'right', mono: true, color: '#91a0b8',
  });
  const viewport = { x: x + 15, y: y + 41, w: w - 30, h: h - 55 };
  box(ctx, viewport.x, viewport.y, viewport.w, viewport.h, 0, '#131722');
  return viewport;
}

function tapePanel(ctx, light, area, tape, pitch, shade) {
  const { rows, step, clock } = tape;
  const { x, y, w, h } = panel(ctx, area, step);
  const columns = Math.floor(w / pitch);
  const originX = x + (w - columns * pitch) / 2;
  const origin = Math.floor((rows[0].length - columns) / 2);
  const displayedRows = Math.ceil(h / pitch);
  const fraction = clock - step;
  ctx.save();
  light.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  light.beginPath();
  light.rect(x, y, w, h);
  light.clip();
  const first = Math.max(0, step - displayedRows);
  for (let row = first; row <= step; row++) {
    const rowY = y + h - (step - row + 1 + fraction) * pitch;
    light.fillStyle = ctx.fillStyle = row === step ? area.accent : shade;
    const cells = rows[row];
    for (let i = 0; i < columns; i++) {
      if (!cells[origin + i]) continue;
      const cellX = originX + i * pitch;
      ctx.fillRect(cellX, rowY, pitch - .45, pitch - .45);
      light.fillRect(cellX, rowY, pitch - .45, pitch - .45);
    }
  }
  light.restore();
  ctx.restore();
}

function gridPanel(ctx, light, area, { grid, width, step }, palette, cols, rows, left = 0, top = 0, reserve = 0) {
  const viewport = panel(ctx, area, step);
  const pitch = Math.min(viewport.w / cols, (viewport.h - reserve) / rows);
  const x = viewport.x + (viewport.w - cols * pitch) / 2;
  const y = viewport.y + (viewport.h - reserve - rows * pitch) / 2;
  for (let c = 0; c < palette.length; c++) {
    light.fillStyle = ctx.fillStyle = palette[c];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      if (grid[(top + row) * width + left + col] === c) {
        const px = x + col * pitch, py = y + row * pitch;
        ctx.fillRect(px, py, pitch - .65, pitch - .65);
        if (c > 0) light.fillRect(px, py, pitch - .65, pitch - .65);
      }
    }
  }
  return { x, y, pitch };
}

function squareOutline(ctx, x, y, w, h, color) {
  box(ctx, x, y, w, h, 0, null, '#0f1824', 4);
  box(ctx, x, y, w, h, 0, null, color, 1.7);
}

function flatCell(ctx, x, y, dx, dy, rise, colors) {
  if (rise) {
    ctx.fillStyle = colors[1];
    ctx.beginPath();
    ctx.moveTo(x - dx, y + dy - rise);
    ctx.lineTo(x, y + 2 * dy - rise);
    ctx.lineTo(x, y + 2 * dy);
    ctx.lineTo(x - dx, y + dy);
    ctx.fill();
    ctx.fillStyle = colors[2];
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy - rise);
    ctx.lineTo(x, y + 2 * dy - rise);
    ctx.lineTo(x, y + 2 * dy);
    ctx.lineTo(x + dx, y + dy);
    ctx.fill();
  }
  ctx.fillStyle = colors[0];
  ctx.beginPath();
  ctx.moveTo(x, y - rise);
  ctx.lineTo(x + dx, y + dy - rise);
  ctx.lineTo(x, y + 2 * dy - rise);
  ctx.lineTo(x - dx, y + dy - rise);
  ctx.fill();
}

function reliefPanel(ctx, light, wave, detail) {
  const area = PANELS.detail;
  const colors = [
    ['#212a3b'], ['#c5f6ff', '#4b8dbd', '#376195'], ['#7acaff', '#467ba5', '#355b89'],
    ['#598bd4', '#355a92', '#274271'], ['#3b5f9a', '#2d416c', '#243353'], ['#2d426a', '#223659', '#1d2b45'],
  ];
  panel(ctx, area, null);
  const { width, height } = detail;
  const dx = 10, dy = 6.4;
  const x = area.x + area.w / 2 - (width - height) * dx / 2;
  const y = area.y + 73;
  for (let row = 0; row < height; row++) for (let col = 0; col < width; col++) {
    const state = wave.grid[(detail.y + row) * wave.width + detail.x + col];
    const px = x + (col - row) * dx, py = y + (col + row) * dy;
    const rise = state === 0 ? 0 : (6 - state) * 2.8;
    flatCell(ctx, px, py, dx - .45, dy - .25, rise, colors[state]);
    if (state > 0) flatCell(light, px, py - rise, dx - .45, dy - .25, 0, colors[state]);
  }
  trace(ctx, [[area.x + 19, area.y + 56], [area.x + 19, area.y + 73]], '#9aeaff', 2);
}

function antCrop(cursor, size, side) {
  const lag = Math.max(-10, Math.min(10, (size / 2 - cursor) / 2));
  return Math.max(0, Math.min(size - side, Math.floor(cursor + lag - side / 2)));
}

export function automataMonitor(ctx, frame, cache) {
  if (!cache.monitorLight) {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    cache.monitorLight = canvas.getContext('2d');
  }
  const light = cache.monitorLight;
  light.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#171a24';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const { wave, brain, ant, detail, tapes } = frame;
  const main = gridPanel(ctx, light, PANELS.wave, wave, WAVE_COLORS, wave.width, wave.height);
  squareOutline(ctx, main.x + main.pitch * detail.x, main.y + main.pitch * detail.y,
    main.pitch * detail.width, main.pitch * detail.height, '#d4f6ff');

  tapePanel(ctx, light, PANELS.rule30, tapes[0], 5.3, '#9d8edc');
  tapePanel(ctx, light, PANELS.rule54, tapes[1], 5, '#829de1');
  tapePanel(ctx, light, PANELS.rule90, tapes[2], 3.8, '#b48fca');
  gridPanel(ctx, light, PANELS.brain, brain, ['#1a1b29', '#f2b1dd', '#845f96'], brain.width, brain.height);

  const antSide = 43;
  const left = antCrop(ant.x, ant.width, antSide), top = antCrop(ant.y, ant.height, antSide);
  const antView = gridPanel(ctx, light, PANELS.ant, ant, ['#191e2e', '#97b4e5'], antSide, antSide, left, top, 26);
  const antX = antView.x + (ant.x - left) * antView.pitch, antY = antView.y + (ant.y - top) * antView.pitch;
  light.fillStyle = ctx.fillStyle = '#fff3ff';
  ctx.fillRect(antX - 1, antY - 1, antView.pitch + 1.5, antView.pitch + 1.5);
  light.fillRect(antX - 1, antY - 1, antView.pitch + 1.5, antView.pitch + 1.5);
  label(ctx, `X ${ant.x}   Y ${ant.y}`, PANELS.ant.x + 16, PANELS.ant.y + PANELS.ant.h - 20,
    { size: 13, mono: true, color: '#9aaed2' });
  reliefPanel(ctx, light, wave, detail);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = .44;
  ctx.filter = 'blur(3px)';
  ctx.drawImage(light.canvas, 0, 0);
  ctx.restore();
}
