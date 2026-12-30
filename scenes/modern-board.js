import { smooth } from './intro-scenes.js';
import { WIDTH, HEIGHT, box, lamp, pulse, radial, trace } from './intro-graphics.js';
import { BOARD_W, BOARD_H, modernWiring } from './modern-wiring.js';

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

function contacts(ctx, { pads, type }) {
  const narrow = type === 'processor' || type === 'logic';
  const pin = narrow ? 3.2 : type === 'passive' ? 8 : 4.7;
  for (const group of pads) for (const { heel, tip } of group) {
    trace(ctx, [heel, tip], '#335987', pin + 3.3);
    trace(ctx, [heel, tip], '#90a9c2', pin);
    trace(ctx, [heel, tip], '#dce9f2', pin * .47);
    lamp(ctx, tip[0], tip[1], '#cee7fc', pin * .38);
  }
}

function packageBody(ctx, { x, y, width, height, turn, type }) {
  const l = -width / 2, t = -height / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn * Math.PI / 2);
  box(ctx, l + 1.5, t + 2.7, width, height, 2, '#050711');
  if (type === 'passive') {
    box(ctx, l, t, width, height, 1.8, '#b8c5cb', '#e4eff3', .8);
    box(ctx, l + 6, t + .5, width - 12, height - 1, .6, '#667e96', '#8ca5b9', .65);
    box(ctx, l + 7, t + 2, width - 14, 1.4, 0, '#b0c1cb89');
    ctx.restore();
    return;
  }
  const layer = ctx.createLinearGradient(l, t, l + width * .4, t + height);
  layer.addColorStop(0, '#343d4c');
  layer.addColorStop(.47, '#151922');
  layer.addColorStop(1, '#090d16');
  const corner = type === 'transistor' ? 3.5 : 1.1;
  box(ctx, l, t, width, height, corner, layer, '#586c85', .9);
  box(ctx, l + 4, t + 1.5, width - 8, 1.3, 0, '#b7ccf047');
  if (type === 'processor') {
    aluminum(ctx, -18, -14, 36, 28, true);
    lamp(ctx, l + 4.9, t + 5.2, '#bfdbf6', 1.3);
  } else if (type === 'logic') {
    box(ctx, -18, -7, 36, 14, 1, '#0f1420', '#3b4658', .75);
    for (let i = 0; i < 4; i++) box(ctx, -12 + i * 7, 2.5, 3.4, 1.2, 0, '#6a83a1');
    box(ctx, -12, -3.2, 18, 1.4, 0, '#8e9db5');
    lamp(ctx, l + 4, t + 4, '#a3b8cd', 1.2);
  } else if (type === 'rectifier') {
    box(ctx, -10.6, -7.5, 21.2, 15, 1.4, '#1b2635', '#637b98', .7);
    trace(ctx, [[-6, -4], [-6, 4]], '#9aafc4', 1.4);
    trace(ctx, [[2, -3.5], [2, 3.5]], '#728aa5', 1);
    trace(ctx, [[-1.5, 0], [5.5, 0]], '#728aa5', 1);
  } else if (type === 'driver') {
    trace(ctx, [[-10, -5], [-10, 5], [1, 0], [-10, -5]], '#98bce0', 1.3);
    trace(ctx, [[-15, 0], [-10, 0]], '#98bce0', 1);
    trace(ctx, [[1, 0], [10, 0]], '#98bce0', 1);
    lamp(ctx, 10, 0, '#7ab3df', 1.75);
  } else if (type === 'coupler') {
    box(ctx, -8, -8, 16, 16, 2, '#364b65', '#6885a4', .75);
    trace(ctx, [[0, -6.5], [0, -2], [2, 0], [6.5, 0]], '#c6d9e8', 2);
    lamp(ctx, 0, -6.5, '#acc7db', 1.25);
  } else {
    box(ctx, -6.5, -8.5, 13, 3.6, 1, '#8799b0', '#c4d6e4', .55);
    box(ctx, -8, .5, 16, 5.8, 1.6, '#151b25', '#526984', .6);
    box(ctx, -4, 2.5, 8, 1.3, 0, '#788da9');
  }
  ctx.restore();
}

function edgeFeed(ctx, { points, axis }, graphite = false) {
  const start = points[0][axis], end = points.at(-1)[axis];
  const gradient = (opaque, clear) => {
    const color = axis === 0 ? ctx.createLinearGradient(start, 0, end, 0) : ctx.createLinearGradient(0, start, 0, end);
    color.addColorStop(0, opaque);
    color.addColorStop(.46, opaque);
    color.addColorStop(1, clear);
    return color;
  };
  if (graphite) {
    trace(ctx, points, gradient('#11171d', '#11171d00'), 4.3);
    trace(ctx, points, gradient('#658497', '#65849700'), 1.65);
  } else {
    trace(ctx, points, gradient('#081629', '#08162900'), 5.8);
    trace(ctx, points, gradient('#18519aaf', '#18519a00'), 3.2);
    trace(ctx, points, gradient('#379df9', '#379df900'), 1.4);
  }
}

function boardSurface(ctx, { footprints, traces, edgeTraces }) {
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
  for (const { points } of traces) trace(ctx, points, '#081629', 5.8);
  for (const { points, active } of traces) {
    trace(ctx, points, '#18519aaf', active ? 3.2 : 2.55);
    trace(ctx, points, active ? '#379df9' : '#548fc6', active ? 1.4 : 1);
  }
  for (const lead of edgeTraces) edgeFeed(ctx, lead);
  for (const part of footprints) {
    contacts(ctx, part);
    packageBody(ctx, part);
  }
  for (const x of [-770, 770]) for (const y of [-420, 420]) {
    lamp(ctx, x, y, '#8099b6', 11);
    lamp(ctx, x, y, '#0d1624', 7);
  }
}

function graphitePackage(ctx, { x, y, width, height, turn, type, pads }) {
  const pin = type === 'processor' || type === 'logic' ? 3.1 : type === 'passive' ? 6.4 : 4;
  for (const group of pads) for (const { heel, tip } of group) {
    trace(ctx, [heel, tip], '#11171d', pin + 1.9);
    trace(ctx, [heel, tip], '#a6b0b2', pin);
    trace(ctx, [heel, tip], '#d4d8d6a0', pin * .34);
  }
  const l = -width / 2, t = -height / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn * Math.PI / 2);
  box(ctx, l + 1, t + 2.8, width, height, 2, '#0f1419');
  if (type === 'passive') {
    box(ctx, l, t, width, height, 1.6, '#989a91', '#babdb4', .75);
    box(ctx, l + 5.5, t, width - 11, height, 1, '#464a47', '#3b3e39', .65);
    box(ctx, l + 7, t + 1, width - 14, 1, 0, '#e0dac34a');
  } else {
    const body = ctx.createLinearGradient(0, t, width * .13, -t);
    body.addColorStop(0, '#373f45');
    body.addColorStop(.38, '#272e34');
    body.addColorStop(1, '#191e23');
    box(ctx, l, t, width, height, 2, body, '#4d585d', .8);
    if (type === 'processor') {
      const cover = ctx.createLinearGradient(l + 3, t + 3, -l - 3, -t - 3);
      cover.addColorStop(0, '#abb1b0');
      cover.addColorStop(.48, '#808988');
      cover.addColorStop(1, '#505b5e');
      box(ctx, l + 4, t + 4, width - 8, height - 8, 2.3, cover, '#bac2be', .65);
      trace(ctx, [[l + 8, t + 5.5], [-l - 8, t + 5.5]], '#d7dfd8a6', .85);
      trace(ctx, [[-7, 0], [7, 0]], '#dfe9e34d', .75);
    } else {
      const mark = '#bac8c59d';
      lamp(ctx, l + 4.8, t + 4.8, mark, 1.15);
      if (type === 'logic' || type === 'driver') {
        trace(ctx, [[-width * .20, 1], [width * .20, 1]], '#a2b3b37d', 1.05);
        trace(ctx, [[-width * .20, 4], [width * .08, 4]], '#a2b3b345', .75);
      } else if (type === 'rectifier') {
        box(ctx, -width * .14, t + 2, width * .085, height - 4, .6, '#9ba6a567');
      } else if (type === 'coupler') {
        trace(ctx, [[0, -5.5], [0, 0], [5.5, 0]], '#b6c8c878', 1.25);
      } else {
        box(ctx, -5, -3, 10, 4, .6, '#98a7a74f');
      }
    }
  }
  ctx.restore();
}

function graphiteSurface(ctx, { footprints, traces, edgeTraces }) {
  const l = -BOARD_W / 2, t = -BOARD_H / 2;
  const finish = ctx.createLinearGradient(l, t, -l, -t);
  finish.addColorStop(0, '#272f37');
  finish.addColorStop(.47, '#21282e');
  finish.addColorStop(1, '#181e25');
  box(ctx, l + 5, t + 9, BOARD_W, BOARD_H, 5, '#080d12');
  box(ctx, l, t, BOARD_W, BOARD_H, 5, finish, '#556168', 1.5);
  for (const { points, active } of traces) {
    trace(ctx, points, '#10171d', 4.3);
    trace(ctx, points, active ? '#65879b' : '#506c7a', active ? 1.75 : 1.4);
  }
  for (const lead of edgeTraces) edgeFeed(ctx, lead, true);
  for (const part of footprints) graphitePackage(ctx, part);
  for (const x of [-770, 770]) for (const y of [-420, 420]) {
    lamp(ctx, x, y, '#626c70', 9);
    lamp(ctx, x, y, '#151c22', 7);
    trace(ctx, [[x - 3, y], [x + 3, y]], '#9ba5a681', 1.3);
  }
}

export function modernBoard(ctx, frame, cache, style) {
  const graphite = style === 'circuit-graphite';
  if (!cache[style]) {
    // Use the same board at all zoom levels, sampled above the maximum camera magnification.
    const wiring = modernWiring(frame.layout);
    const scale = 3;
    const surface = document.createElement('canvas');
    surface.width = (BOARD_W + 32) * scale;
    surface.height = (BOARD_H + 32) * scale;
    const drawing = surface.getContext('2d');
    drawing.setTransform(scale, 0, 0, scale, surface.width / 2, surface.height / 2);
    const drawSurface = graphite ? graphiteSurface : boardSurface;
    drawSurface(drawing, wiring);
    cache[style] = { surface, paths: wiring.paths, reverse: wiring.reverse, footprints: wiring.footprints };
  }
  const { surface, paths, reverse, footprints } = cache[style];
  ctx.fillStyle = graphite ? '#101317' : '#0c111d';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT / 2);
  ctx.scale(frame.zoom, frame.zoom);
  ctx.drawImage(surface, -BOARD_W / 2 - 16, -BOARD_H / 2 - 16, BOARD_W + 32, BOARD_H + 32);
  const [warm, cool] = graphite ? ['#d3bd96', '#8dc5db'] : ['#7a8eff', '#35caff'];
  for (const event of frame.pulses) {
    const path = (event.reverse ? reverse : paths)[event.index];
    const progress = (frame.time - event.start) / (event.end - event.start);
    pulse(ctx, path, progress, { color: event.tint === 'warm' ? warm : cool, radius: graphite ? 2.7 : 3.2, spacing: .25 });
  }
  for (const fault of frame.faults) {
    const { x, y, width, height, turn } = footprints[fault.index];
    const w = turn % 2 ? height : width, h = turn % 2 ? width : height;
    const progress = (frame.time - fault.start) / (fault.end - fault.start);
    ctx.save();
    ctx.globalAlpha = smooth(progress / .07) * (1 - smooth((progress - .38) / .62));
    if (graphite) {
      radial(ctx, x, y, 46, '#f44943a0');
      box(ctx, x - w / 2, y - h / 2, w, h, 2, '#c8443b8c', '#f48980', 1.6);
      lamp(ctx, x, y, '#ffe1d1', 2);
    } else {
      radial(ctx, x, y, 56, '#ff273ce0');
      box(ctx, x - w / 2, y - h / 2, w, h, 1, '#9b2335e0', '#ff5364', 1.9);
      const s = Math.min(1, w / 31, h / 25);
      const signal = [[-11, 0], [-4, 0], [1, -8], [5, 5], [12, 5]];
      trace(ctx, signal.map(([dx, dy]) => [x + s * dx, y + s * dy]), '#ffd8cb', 1.8);
    }
    ctx.restore();
  }
  if (frame.glow > 0) {
    const left = -BOARD_W / 2, top = -BOARD_H / 2;
    ctx.save();
    ctx.globalAlpha = frame.glow;
    box(ctx, left, top, BOARD_W, BOARD_H, 5, graphite ? '#68dfa51a' : '#4cff7d17');
    ctx.shadowColor = graphite ? '#35e9a1' : '#2bff8e';
    ctx.shadowBlur = graphite ? 32 : 47;
    box(ctx, left, top, BOARD_W, BOARD_H, 5, null, graphite ? '#5bf1b2' : '#46fc8c', graphite ? 5 : 8);
    box(ctx, left, top, BOARD_W, BOARD_H, 5, null, graphite ? '#befbdd' : '#97ffc0', graphite ? 1.8 : 3);
    const check = [[-103, 1], [-32, 70], [111, -80]];
    ctx.shadowBlur = graphite ? 17 : 23;
    ctx.shadowColor = graphite ? '#34ce92' : '#11f178';
    trace(ctx, check, '#0c3729', graphite ? 28 : 42);
    trace(ctx, check, graphite ? '#9aebc4' : '#50ff95', graphite ? 16 : 25);
    if (!graphite) trace(ctx, check, '#c2ffdb', 8);
    ctx.restore();
  }
  ctx.restore();
}
