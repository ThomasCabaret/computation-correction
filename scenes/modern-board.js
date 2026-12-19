import { smooth } from './intro-scenes.js';
import { WIDTH, HEIGHT, box, lamp, pulse, radial, trace } from './intro-graphics.js';

const BOARD_W = 1602, BOARD_H = 899;
const PACKAGES = [
  { width: 51, height: 43, pins: 7, allSides: true },
  { width: 56, height: 29, pins: 8, allSides: false },
  { width: 53, height: 43, pins: 5, allSides: true },
  { width: 43, height: 36, pins: 3, allSides: false },
];

function aluminum(ctx, x, y, width, height, ridged = false) {
  box(ctx, x + 1.4, y + 2.4, width, height, 0, '#060a12');
  const sheen = ctx.createLinearGradient(x, y, x + width * .45, y + height);
  sheen.addColorStop(0, '#d7e5ed');
  sheen.addColorStop(.33, '#889aab');
  sheen.addColorStop(.58, '#b8c5ce');
  sheen.addColorStop(1, '#505c6c');
  box(ctx, x, y, width, height, 0, sheen, '#c6d9e3', .65);
  for (let offset = 1; offset < height - 1; offset += 1.1) {
    ctx.fillStyle = offset % 3 < 1 ? '#0c203735' : '#f4f9ff46';
    ctx.fillRect(x + 1, y + offset, width - 2, .24);
  }
  if (ridged) for (let offset = 4; offset < height - 2; offset += 3.8) {
    box(ctx, x + 2, y + offset, width - 4, 1.35, 0, '#122235c9');
    box(ctx, x + 2, y + offset - .43, width - 4, .45, 0, '#ebf8ff9c');
  }
}

function chip(ctx, { x, y, kind }) {
  const { width, height, pins, allSides } = PACKAGES[kind];
  const l = x - width / 2, t = y - height / 2;
  box(ctx, x - 34, y - 26, 68, 52, 0, null, '#4987c43d', .7);
  const pinsMetal = ctx.createLinearGradient(l, t, l + width, t + height);
  pinsMetal.addColorStop(0, '#82a5bf');
  pinsMetal.addColorStop(.5, '#dce8f1');
  pinsMetal.addColorStop(1, '#5681a7');
  for (const side of [-1, 1]) {
    for (let i = 0; i < pins; i++) {
      const z = i / (pins - 1) - .5;
      const pin = kind === 3 ? 5 : 2.5;
      box(ctx, x + z * (width - 10) - pin / 2, side < 0 ? t - 8 : t + height - 1, pin, 9, 0, pinsMetal);
      if (allSides) box(ctx, side < 0 ? l - 8 : l + width - 1,
        y + z * (height - 10) - pin / 2, 9, pin, 0, pinsMetal);
    }
    // Through vias link the horizontal and vertical traces to the package.
    lamp(ctx, x + side * 31, y + 7, '#69ace7', 2);
    lamp(ctx, x + side * 8, y + side * 24, '#6a97bf', 1.5);
  }
  box(ctx, l + 3, t + 4, width, height, 1, '#050711');
  const layer = ctx.createLinearGradient(l, t, l + width * .4, t + height);
  layer.addColorStop(0, '#303744');
  layer.addColorStop(.47, '#151922');
  layer.addColorStop(1, '#090d16');
  box(ctx, l, t, width, height, 0, layer, '#536580', .8);
  box(ctx, l + 2, t + 2, width - 4, 1.4, 0, '#b7ccf02b');
  if (kind === 0) {
    aluminum(ctx, x - 18, y - 14, 36, 28, true);
  } else if (kind === 1) {
    box(ctx, x - 19, y - 7, 38, 14, 0, '#0f1219', '#3b4658', .75);
    for (let i = 0; i < 5; i++) box(ctx, x - 14 + i * 6, y + 2, 2.8, 1.3, 0, '#6782a2');
    box(ctx, x - 14, y - 3, 15, 1.4, 0, '#8194ac');
  } else if (kind === 2) {
    aluminum(ctx, x - 19, y - 15, 38, 30);
    box(ctx, x - 12, y - 2, 24, 4, 0, '#354a6330');
    for (const u of [-15, 15]) for (const v of [-10, 10]) lamp(ctx, x + u, y + v, '#51647a', 1.15);
  } else {
    box(ctx, x - 13, y - 9, 26, 18, 0, '#0b111c', '#50576b', .85);
    box(ctx, x - 9, y - 5, 18, 1.5, 0, '#8699af');
    box(ctx, x - 9, y - 1, 10, 1.5, 0, '#566d91');
  }
  lamp(ctx, l + 5, t + 5, '#bfdbf6', 1.3);
}

function boardSurface(ctx, { chips }, paths) {
  const l = -BOARD_W / 2, t = -BOARD_H / 2;
  const ground = ctx.createLinearGradient(l, t, -l, -t);
  ground.addColorStop(0, '#10172a');
  ground.addColorStop(.54, '#172e4b');
  ground.addColorStop(1, '#0d192e');
  box(ctx, l + 7, t + 12, BOARD_W, BOARD_H, 5, '#070a14');
  box(ctx, l, t, BOARD_W, BOARD_H, 5, ground, '#46638b', 2.5);
  box(ctx, l + 12, t + 12, BOARD_W - 24, BOARD_H - 24, 2, null, '#659bc370');
  ctx.fillStyle = '#89b8f026';
  for (let y = -414; y <= 414; y += 18) for (let x = -768; x <= 768; x += 18) ctx.fillRect(x, y, 1.4, 1.4);
  for (const [i, { points }] of paths.entries()) {
    const horizontal = points[0][1] === points[1][1];
    const rail = offset => points.map(([x, y]) => horizontal ? [x, y + offset] : [x + offset, y]);
    trace(ctx, points, '#081629', 11);
    trace(ctx, points, '#145db8aa', 6.5);
    trace(ctx, points, i % 6 === 0 ? '#3dd6ff' : '#3089eb', 1.65);
    trace(ctx, rail(3.75), '#4a9ffa99', 1.15);
    trace(ctx, rail(-3.75), '#296bab', .95);
  }
  for (const c of chips) chip(ctx, c);
  for (const x of [-770, 770]) for (const y of [-420, 420]) {
    lamp(ctx, x, y, '#8099b6', 11);
    lamp(ctx, x, y, '#0d1624', 7);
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
  ctx.fillStyle = '#0c111d';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT / 2);
  ctx.scale(frame.zoom, frame.zoom);
  ctx.drawImage(cache.surface, -BOARD_W / 2 - 16, -BOARD_H / 2 - 16, BOARD_W + 32, BOARD_H + 32);
  for (const event of frame.pulses) {
    const path = (event.reverse ? cache.reverse : cache.paths)[event.index];
    const progress = (frame.time - event.start) / (event.end - event.start);
    pulse(ctx, path, progress, { color: event.tint === 'warm' ? '#7a8eff' : '#35caff', radius: 3.2, spacing: .25 });
  }
  for (const fault of frame.faults) {
    const { x, y, kind } = frame.layout.chips[fault.index];
    const { width, height } = PACKAGES[kind];
    const progress = (frame.time - fault.start) / (fault.end - fault.start);
    ctx.save();
    ctx.globalAlpha = smooth(progress / .07) * (1 - smooth((progress - .38) / .62));
    radial(ctx, x, y, 56, '#ff273ce0');
    box(ctx, x - width / 2, y - height / 2, width, height, 0, '#9b2335e0', '#ff5364', 2);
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
