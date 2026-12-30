import { createRandom } from '../simulation.js';
import { mix, smooth } from './intro-scenes.js';
import { WIDTH, HEIGHT, lamp, radial } from './intro-graphics.js';

const TWO_PI = 2 * Math.PI;
const PALETTE = [
  { fibre: '#5265da', grain: '#8190ff' },
  { fibre: '#476ac8', grain: '#6395ed' },
  { fibre: '#9c79e9', grain: '#baabff' },
  { fibre: '#66bddf', grain: '#a6e4ff' },
];
const SURFACE_COLORS = ['#565acd', '#606ae6', '#6f8df5', '#8985fc', '#7cbafc', '#a8d7ff'];
const RIDGE_COLORS = [
  ['#636ee3', '#717df0', '#a7c7ff', '#d2f2ff'],
  ['#9e444d', '#de6370', '#ffa477', '#ffe6ad'],
];
const HOTSPOTS = [[-415, 31], [-234, -184], [56, -182], [276, -125], [424, 104], [352, 217]];
export const SIGNALS = {
  ice: { halo: '#417eec', middle: '#57c5fb', core: '#d9f6ff' },
  iris: { halo: '#8055ed', middle: '#9f8cf6', core: '#e8e3ff' },
  ember: { halo: '#df524f', middle: '#ff9468', core: '#fef1d4' },
};

function makeCanvas(width = WIDTH, height = HEIGHT) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return image;
}

function backdrop() {
  const image = makeCanvas();
  const ctx = image.getContext('2d');
  const gradient = ctx.createRadialGradient(949, 491, 0, 949, 491, 1130);
  gradient.addColorStop(0, '#182b50');
  gradient.addColorStop(.46, '#101e37');
  gradient.addColorStop(.76, '#0a1224');
  gradient.addColorStop(1, '#050812');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  return image;
}

function signalSprite({ halo, middle, core }) {
  const size = 96, center = size / 2, image = makeCanvas(size, size);
  const ctx = image.getContext('2d');
  const glow = ctx.createRadialGradient(center, center, 0, center, center, center);
  glow.addColorStop(0, core);
  glow.addColorStop(.08, middle + 'fc');
  glow.addColorStop(.21, middle + '8e');
  glow.addColorStop(.48, halo + '45');
  glow.addColorStop(1, halo + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  return image;
}

function surfaceGroups(nodes, random) {
  const outline = nodes.filter(node => node.type === 'outline').map(node => node.brain);
  const folds = nodes.filter(node => node.type === 'fold').map(node => node.brain);
  const outlinePath = new Path2D();
  outlinePath.moveTo(...outline[0]);
  for (const point of outline.slice(1)) outlinePath.lineTo(...point);
  outlinePath.closePath();
  const mask = makeCanvas(1, 1).getContext('2d');
  const groups = SURFACE_COLORS.map(() => []);
  function closestSquared(x, y, points) {
    let nearest = Infinity;
    for (const [px, py] of points) nearest = Math.min(nearest, (x - px) ** 2 + (y - py) ** 2);
    return nearest;
  }
  for (let row = -349; row < 372; row += 10.1) {
    for (let col = -548; col <= 554; col += 10.1) {
      const x = col + 3.8 * Math.sin(row * .037 + col * .019) + mix(-1.9, 1.9, random());
      const y = row + 4.5 * Math.sin(col * .021 - row * .025) + mix(-1.9, 1.9, random());
      if (!mask.isPointInPath(outlinePath, x, y)) continue;
      const boundary = Math.sqrt(closestSquared(x, y, outline));
      const shoulder = Math.sqrt(Math.min(1, boundary / 185));
      const ridge = Math.exp(-closestSquared(x, y, folds) / 650);
      const relief = 29 * Math.sin(x * .029 + y * .026) + 35 * Math.cos(x * .018 - y * .024);
      const z = shoulder * (204 + relief - 37 * ridge);
      const dx = x / 535, dy = (y + 22) / 366, length = Math.max(1, Math.hypot(dx, dy));
      const light = .40 * (1 - shoulder) + .29 * ridge + .16 * Math.cos(relief / 35 - .5) + random() * .32;
      const tone = Math.max(0, Math.min(groups.length - 1, Math.floor(light * groups.length)));
      groups[tone].push({ brain: [x, y], disk: [dx / length, dy / length],
        brainDepth: z, diskDepth: shoulder * 92, size: mix(.58, 1.34, random()) + ridge * .33 });
    }
  }
  return groups;
}

function prepare(network) {
  const random = createRandom(68217);
  const nodes = network.nodes.map(node => {
    const radialDistance = Math.min(1, Math.hypot(...node.disk));
    const depth = Math.sqrt(1 - radialDistance ** 2);
    const diskDepth = (random() * 2 - 1) * depth * 155;
    const bowl = 37 * Math.sin(node.brain[0] / 97) * Math.cos(node.brain[1] / 112);
    const brainDepth = node.type === 'fold' ? depth * (118 + random() * 71) + bowl
      : depth * mix(-198, 155, random());
    return { ...node, diskDepth, brainDepth, tone: Math.floor(random() * PALETTE.length) };
  });
  const fibres = network.edges.map(edge => {
    const ridge = edge.type !== 'link';
    const bend = mix(-.31, .31, random());
    const tone = ridge && random() < .38 ? 3 : Math.floor(random() * 3);
    const shine = ridge && random() < (edge.type === 'fold' ? .64 : .43);
    const grain = Array.from({ length: ridge ? 6 : 3 }, (_, i) => ({
      position: (i + mix(.12, .88, random())) / (ridge ? 6 : 3),
      drift: mix(-5, 5, random()), size: mix(.45, 1.65, random()),
    }));
    return { ...edge, ridge, bend, tone, shine, grain };
  });
  const groups = PALETTE.map((_, tone) => ({
    fibres: fibres.flatMap((fibre, index) => fibre.tone === tone && fibre.type !== 'outline' ? [index] : []),
    nodes: nodes.flatMap((node, index) => node.tone === tone && node.type !== 'outline' ? [index] : []),
  }));
  const hotspots = HOTSPOTS.map(target => {
    const distance = node => Math.hypot(node.brain[0] - target[0], node.brain[1] - target[1]);
    return nodes.reduce((best, node, i) => distance(node) < distance(nodes[best]) ? i : best, 0);
  });
  const sprites = Object.fromEntries(Object.entries(SIGNALS).map(([name, colors]) => [name, signalSprite(colors)]));
  return { background: backdrop(), nodes, fibres, groups, hotspots, sprites,
    outline: nodes.filter(node => node.type === 'outline'), surface: surfaceGroups(nodes, random) };
}

function projector({ radius, morph, time }, tilt = 1) {
  const yaw = (.06 + .13 * Math.sin(time * .135 - .35)) * tilt;
  const pitch = (-.085 + .042 * Math.sin(time * .19)) * tilt;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return node => {
    const x = mix(node.disk[0] * radius, node.brain[0] * .92, morph);
    const y = mix(node.disk[1] * radius, node.brain[1] * .92, morph);
    const z = mix(node.diskDepth * radius / 355, node.brainDepth, morph);
    const depth = (z * cy - x * sy) * cp + y * sp;
    const perspective = 1370 / (1370 - depth);
    return {
      x: 960 + (x * cy + z * sy) * perspective,
      y: mix(540, 514, morph) + (y * cp - (z * cy - x * sy) * sp) * perspective,
      front: smooth((depth + 175) / 390),
      perspective,
    };
  };
}

function outlinePath(outline, frame) {
  const path = new Path2D();
  if (frame.morph === 0) {
    path.arc(960, 540, frame.radius, 0, TWO_PI);
  } else {
    const points = outline.map(projector(frame, frame.morph));
    const start = points[0], end = points.at(-1);
    path.moveTo((start.x + end.x) / 2, (start.y + end.y) / 2);
    for (const [i, point] of points.entries()) {
      const next = points[(i + 1) % points.length];
      path.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
    }
  }
  path.closePath();
  return path;
}

function curve(fibre, points) {
  const a = points[fibre.a], b = points[fibre.b];
  return { a, b, x: (a.x + b.x) / 2 - (b.y - a.y) * fibre.bend,
    y: (a.y + b.y) / 2 + (b.x - a.x) * fibre.bend };
}

function along({ a, b, x, y }, t) {
  const u = 1 - t;
  return [u * u * a.x + 2 * u * t * x + t * t * b.x, u * u * a.y + 2 * u * t * y + t * t * b.y];
}

function strokeFibres(ctx, curves, fibres, indices, color, width, ridge) {
  ctx.beginPath();
  for (const index of indices) {
    if (fibres[index].ridge !== ridge) continue;
    const { a, b, x, y } = curves[index];
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(x, y, b.x, b.y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawFibres(ctx, art, curves, points, frame) {
  const { morph, radius, glow, time } = frame;
  const scale = mix(.55 + .45 * radius / 355, 1, morph);
  ctx.save();
  ctx.lineCap = 'round';
  for (const [tone, { fibres, nodes }] of art.groups.entries()) {
    const palette = PALETTE[tone];
    ctx.globalAlpha = .19 + .10 * morph + .11 * glow;
    strokeFibres(ctx, curves, art.fibres, fibres, palette.fibre, .95 * scale, false);
    ctx.globalAlpha = .20 + .19 * morph + .11 * glow;
    ctx.shadowColor = palette.fibre;
    ctx.shadowBlur = 12 * scale;
    strokeFibres(ctx, curves, art.fibres, fibres, palette.fibre, (1.4 + morph * .8) * scale, true);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = .31 + .15 * glow;
    ctx.fillStyle = palette.grain;
    ctx.beginPath();
    for (const index of fibres) {
      const current = curves[index], fibre = art.fibres[index];
      for (const bead of fibre.grain) {
        const [x, y] = along(current, bead.position);
        const size = bead.size * scale * (fibre.shine ? 1 : .68);
        const py = y + bead.drift * scale;
        ctx.moveTo(x + size, py);
        ctx.arc(x, py, size, 0, TWO_PI);
      }
    }
    ctx.fill();
    for (const index of nodes) {
      const node = art.nodes[index], point = points[index];
      const twinkle = .09 * Math.sin(node.twinkle + time * 1.8);
      const size = node.size * point.perspective * scale * mix(.49, .85, point.front);
      ctx.globalAlpha = (.36 + .42 * point.front + twinkle) * node.weight;
      lamp(ctx, point.x, point.y, size, palette.grain);
    }
  }
  ctx.restore();
}

function drawSurface(ctx, surface, project, { morph, glow }) {
  if (morph === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const [tone, dots] of surface.entries()) {
    ctx.globalAlpha = morph * (.31 + tone * .05 + .10 * glow);
    ctx.fillStyle = SURFACE_COLORS[tone];
    ctx.beginPath();
    for (const dot of dots) {
      const { x, y, perspective } = project(dot);
      const size = dot.size * perspective;
      ctx.moveTo(x + size, y);
      ctx.arc(x, y, size, 0, TWO_PI);
    }
    ctx.fill();
  }
  ctx.restore();
}

function litRidges(ctx, fibres, curves, { morph, time, glow }) {
  const groups = RIDGE_COLORS.map(tones => tones.map(color => ({ color, path: new Path2D() })));
  for (const [i, fibre] of fibres.entries()) {
    if (fibre.type !== 'fold') continue;
    const { a, b, x, y } = curves[i];
    const movement = .5 + .5 * Math.sin(.012 * x + .008 * y - time * .76);
    const local = .5 + .5 * Math.sin(.014 * y - .005 * x + time * .91);
    const intensity = Math.min(1, movement ** 3 * (.56 + .5 * local));
    const band = Math.floor(intensity * 4);
    if (band === 0) continue;
    const heat = Math.sin(.007 * x - .012 * y - time * .52) > .67;
    const { path } = groups[Number(heat)][Math.min(3, band)];
    path.moveTo(a.x, a.y);
    path.quadraticCurveTo(x, y, b.x, b.y);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  for (const [i, palette] of groups.entries()) {
    for (const [band, { path, color }] of palette.entries()) {
      if (band === 0) continue;
      ctx.strokeStyle = color;
      ctx.globalAlpha = (.12 + .145 * band) * (.28 + .68 * morph + .24 * glow);
      ctx.lineWidth = (1.45 + band * .85) * (.63 + .37 * morph);
      ctx.shadowColor = i === 0 ? '#637dff' : '#f16045';
      ctx.shadowBlur = (8 + 5.2 * band) * (1 + glow * .32);
      ctx.stroke(path);
    }
  }
  ctx.restore();
}

function spark(ctx, sprite, x, y, radius, opacity) {
  ctx.globalAlpha = opacity;
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
}

function drawSignals(ctx, art, curves, points, { time, morph, glow, pulses }) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const [i, index] of art.hotspots.entries()) {
    const { x, y } = points[index];
    const swell = .38 + .62 * Math.sin(time * .69 + i * 1.7) ** 2;
    const color = i % 3 === 2 ? 'ember' : 'ice';
    spark(ctx, art.sprites[color], x, y, mix(39, 86, morph), swell * (.17 + .33 * morph + .37 * glow));
  }
  for (const event of pulses) {
    if (art.fibres[event.index].type === 'outline') continue;
    const progress = (time - event.start) / (event.end - event.start);
    const forward = event.reversed ? 1 - progress : progress;
    const fibre = curves[event.index];
    const [x, y] = along(fibre, forward);
    const shimmer = smooth(progress / .18) * smooth((1 - progress) / .23);
    const flavor = Math.abs(Math.sin(event.start * 137.72));
    const color = flavor > .94 ? 'ember' : flavor > .65 ? 'iris' : 'ice';
    const depth = mix(fibre.a.front, fibre.b.front, forward);
    const light = (.36 + .44 * depth + .25 * glow) * shimmer;
    const r = (17 + 17 * depth + 11 * morph + 9 * glow) * (color === 'ember' ? 1.25 : 1);
    spark(ctx, art.sprites[color], x, y, r, light);
    const [tx, ty] = along(fibre, Math.max(0, Math.min(1, forward + (event.reversed ? .18 : -.18))));
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(x, y);
    ctx.strokeStyle = SIGNALS[color].middle;
    ctx.lineWidth = 1.3 + depth;
    ctx.stroke();
    lamp(ctx, x, y, 1.35 + depth * 1.7 + glow, SIGNALS[color].core);
  }
  ctx.restore();
}

export function neuralFilaments(ctx, frame, cache) {
  const art = cache.filaments ??= prepare(frame.network);
  const project = projector(frame);
  const points = art.nodes.map(project);
  const curves = art.fibres.map(fibre => curve(fibre, points));
  const rim = outlinePath(art.outline, frame);
  ctx.drawImage(art.background, 0, 0);
  ctx.save();
  ctx.clip(rim);
  radial(ctx, 956, 518, mix(frame.radius * 1.55, 667, frame.morph), '#2c4fa548');
  drawSurface(ctx, art.surface, project, frame);
  drawFibres(ctx, art, curves, points, frame);
  litRidges(ctx, art.fibres, curves, frame);
  drawSignals(ctx, art, curves, points, frame);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = '#98abed';
  ctx.globalAlpha = .64 + .14 * frame.glow;
  ctx.shadowColor = '#697be8';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 1.7 + .25 * frame.morph;
  ctx.stroke(rim);
  ctx.restore();
}
