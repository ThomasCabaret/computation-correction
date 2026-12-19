import { smooth } from './intro-scenes.js';
import { WIDTH, HEIGHT, box, lamp, pulse, radial, trace } from './intro-graphics.js';

const BOARD_W = 1602, BOARD_H = 899;
const PACKAGES = [
  { width: 49, height: 43, pins: 7, allSides: true, top: '#273741', edge: '#718793' },
  { width: 56, height: 29, pins: 8, allSides: false, top: '#313a4a', edge: '#758399' },
  { width: 53, height: 43, pins: 5, allSides: true, top: '#30474b', edge: '#6f9394' },
  { width: 43, height: 36, pins: 3, allSides: false, top: '#383e48', edge: '#869099' },
];

function chip(ctx, { x, y, kind }) {
  const { width, height, pins, allSides, top, edge } = PACKAGES[kind];
  const l = x - width / 2, t = y - height / 2;
  box(ctx, x - 34, y - 26, 68, 52, 0, null, '#6d97914c', .7);
  for (const side of [-1, 1]) {
    for (let i = 0; i < pins; i++) {
      const z = i / (pins - 1) - .5;
      const pin = kind === 3 ? 5 : 2.5;
      box(ctx, x + z * (width - 10) - pin / 2, side < 0 ? t - 8 : t + height - 1, pin, 9, 0, '#9ca7a1');
      if (allSides) box(ctx, side < 0 ? l - 8 : l + width - 1,
        y + z * (height - 10) - pin / 2, 9, pin, 0, '#adad9f');
    }
    // Through vias link the horizontal and vertical traces to the package.
    lamp(ctx, x + side * 31, y + 7, '#899f99', 2.2);
    lamp(ctx, x + side * 8, y + side * 24, '#8a9e97', 1.7);
  }
  box(ctx, l + 2, t + 3, width, height, 1, '#080d12');
  box(ctx, l, t, width, height, 0, top, edge, .8);
  box(ctx, l + 2, t + 2, width - 4, 2, 0, '#918f892b');
  if (kind === 0) {
    box(ctx, x - 11, y - 10, 22, 20, 0, '#131e27', '#607480', .8);
    box(ctx, x - 7, y - 6, 14, 12, 0, '#405963');
  } else if (kind === 1) {
    for (let i = 0; i < 4; i++) {
      box(ctx, l + 11 + i * 9, y - 4, 6, 8, 0, '#202a37', '#84909966', .7);
    }
  } else if (kind === 2) {
    box(ctx, x - 17, y - 12, 34, 24, 0, '#1b292e', '#607982', .8);
    for (let i = -10; i <= 10; i += 5) box(ctx, x + i, y - 7, 1, 14, 0, '#698389');
  } else {
    box(ctx, x - 15, y - 11, 30, 10, 0, '#899188');
    box(ctx, x - 10, y + 2, 20, 8, 0, '#202731');
  }
  lamp(ctx, l + 5, t + 6, '#bac6c2', 1.35);
}

function boardSurface(ctx, { chips }, paths) {
  const l = -BOARD_W / 2, t = -BOARD_H / 2;
  box(ctx, l + 7, t + 12, BOARD_W, BOARD_H, 5, '#070f15');
  box(ctx, l, t, BOARD_W, BOARD_H, 5, '#132d30', '#58727a', 2.5);
  box(ctx, l + 12, t + 12, BOARD_W - 24, BOARD_H - 24, 2, null, '#5d989471');
  ctx.fillStyle = '#90d1c71a';
  for (let y = -414; y <= 414; y += 18) for (let x = -768; x <= 768; x += 18) ctx.fillRect(x, y, 1.4, 1.4);
  for (const { points } of paths) {
    trace(ctx, points, '#112326', 8);
    trace(ctx, points, '#588282', 2);
    trace(ctx, points.map(([x, y]) => [x + 3.8, y + 3.8]), '#33595c', 1.2);
  }
  for (const c of chips) chip(ctx, c);
  for (const x of [-770, 770]) for (const y of [-420, 420]) {
    lamp(ctx, x, y, '#5e7779', 11);
    lamp(ctx, x, y, '#0d1921', 7);
  }
}

export function modernBoard(ctx, frame, cache) {
  if (!cache.surface) {
    // Use the same board at all zoom levels, sampled above the maximum camera magnification.
    const scale = 3;
    const surface = document.createElement('canvas');
    surface.width = (BOARD_W + 32) * scale;
    surface.height = (BOARD_H + 32) * scale;
    const drawing = surface.getContext('2d');
    drawing.setTransform(scale, 0, 0, scale, surface.width / 2, surface.height / 2);
    boardSurface(drawing, frame.layout, cache.paths);
    cache.surface = surface;
  }
  ctx.fillStyle = '#111a23';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT / 2);
  ctx.scale(frame.zoom, frame.zoom);
  ctx.drawImage(cache.surface, -BOARD_W / 2 - 16, -BOARD_H / 2 - 16, BOARD_W + 32, BOARD_H + 32);
  for (const event of frame.pulses) {
    const path = (event.reverse ? cache.reverse : cache.paths)[event.index];
    const progress = (frame.time - event.start) / (event.end - event.start);
    pulse(ctx, path, progress, { color: event.tint === 'warm' ? '#ffd48c' : '#93e4fb', radius: 2.9, spacing: .25 });
  }
  for (const fault of frame.faults) {
    const { x, y, kind } = frame.layout.chips[fault.index];
    const { width, height } = PACKAGES[kind];
    const progress = (frame.time - fault.start) / (fault.end - fault.start);
    ctx.save();
    ctx.globalAlpha = smooth(progress / .07) * (1 - smooth((progress - .38) / .62));
    radial(ctx, x, y, 56, '#f83b36e0');
    box(ctx, x - width / 2, y - height / 2, width, height, 0, '#92362ee0', '#ff6b54', 2);
    trace(ctx, [[x - 11, y], [x - 4, y], [x + 1, y - 8], [x + 5, y + 5], [x + 12, y + 5]], '#ffd8cb', 1.8);
    ctx.restore();
  }
  if (frame.glow > 0) {
    const left = -BOARD_W / 2, top = -BOARD_H / 2;
    ctx.save();
    ctx.globalAlpha = frame.glow;
    box(ctx, left, top, BOARD_W, BOARD_H, 5, '#4cff7d17');
    ctx.shadowColor = '#2bff8e'; ctx.shadowBlur = 47;
    box(ctx, left, top, BOARD_W, BOARD_H, 5, null, '#46fc8c', 8);
    box(ctx, left, top, BOARD_W, BOARD_H, 5, null, '#97ffc0', 3);
    ctx.shadowBlur = 23; ctx.shadowColor = '#11f178';
    const check = [[-103, 1], [-32, 70], [111, -80]];
    trace(ctx, check, '#0c3729', 42);
    trace(ctx, check, '#50ff95', 25);
    trace(ctx, check, '#c2ffdb', 8);
    ctx.restore();
  }
  ctx.restore();
}
