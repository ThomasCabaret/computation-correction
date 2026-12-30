import { SIGNALS } from './brain-filaments.js';
import { smooth } from './intro-scenes.js';
import { box, label, lamp, radial, trace } from './intro-graphics.js';

const { ice, iris, ember } = SIGNALS;
const healthy = { halo: '#428ab1', middle: '#87decb', core: '#d8fff3' };
const failure = { halo: '#df4359', middle: '#ff7073' };
const TWO_PI = Math.PI * 2;

function curve(points) {
  const path = new Path2D();
  path.moveTo(...points[0]);
  path.bezierCurveTo(...points[1], ...points[2], ...points[3]);
  return path;
}

function fibre(ctx, path, color, width = 2) {
  ctx.save();
  ctx.strokeStyle = color.middle;
  ctx.shadowColor = color.halo;
  ctx.shadowBlur = 10;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(path);
  ctx.restore();
}

function neuron(ctx, x, y, color, size = 5) {
  radial(ctx, x, y, 4.2 * size, color.halo + 'b0');
  lamp(ctx, x, y, size, color.middle);
  lamp(ctx, x - .8, y - .8, size * .53, color.core);
}

function travel(points, t) {
  const u = 1 - t;
  return points[0].map((value, i) => u ** 3 * value + 3 * u ** 2 * t * points[1][i]
    + 3 * u * t ** 2 * points[2][i] + t ** 3 * points[3][i]);
}

const node = { x: 1, y: 3, radius: 16 };
const contact = angle => [node.x + node.radius * Math.cos(angle), node.y + node.radius * Math.sin(angle)];
const terminals = [
  { path: curve([[-85, -24], [-53, -22], [-41, 0], contact(-Math.PI + .45)]), color: iris },
  { path: curve([[-71, 33], [-49, 13], [-36, 16], contact(Math.PI - .45)]), color: ice },
  { path: curve([contact(-.45), [39, -15], [58, -26], [90, -12]]), color: iris },
  { path: curve([contact(.45), [43, 14], [55, 33], [73, 34]]), color: ice },
];
const intrusion = [[53, -63], [42, -49], [24, -31], contact(-Math.PI / 3)];
const intrusionPath = curve(intrusion);
const rim = new Path2D();
rim.arc(node.x, node.y, node.radius, 0, TWO_PI);
const cross = new Path2D();
cross.moveTo(-4, -2); cross.lineTo(6, 8);
cross.moveTo(6, -2); cross.lineTo(-4, 8);

function conductor(ctx, path, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'butt';
  ctx.stroke(path);
}

function processingNode(ctx, fault, bloom = 1) {
  ctx.save();
  for (const { path, color } of terminals) conductor(ctx, path, color.middle + 'aa');
  lamp(ctx, node.x, node.y, node.radius, '#121d38');
  if (fault < 1) {
    ctx.save();
    ctx.globalAlpha *= 1 - fault;
    fibre(ctx, rim, ice, 2.2);
    lamp(ctx, 1, 3, 2.5, ice.core);
    ctx.restore();
  }
  if (fault > 0) {
    ctx.globalAlpha *= fault;
    radial(ctx, 1, 3, 43 * bloom, failure.halo + '58');
    lamp(ctx, 1, 3, 15, '#743a495b');
    fibre(ctx, rim, failure, 2.2);
    fibre(ctx, cross, failure, 2.5);
  }
  ctx.restore();
}

function noise(ctx, time, start) {
  const phase = (time - start) % 2.45;
  const arrival = 1.21;
  const fault = phase < arrival ? 0 : 1 - smooth((phase - arrival - .42) / .55);
  conductor(ctx, intrusionPath, fault > 0 ? ember.middle + 'ba' : ember.middle + '78');
  processingNode(ctx, fault);
  if (phase < arrival) {
    const [x, y] = travel(intrusion, phase / arrival);
    ctx.save();
    ctx.globalAlpha *= smooth(phase / .18);
    lamp(ctx, x, y, 3.4, ember.middle);
    lamp(ctx, x, y, 1.5, ember.core);
    ctx.restore();
  }
}

function component(ctx, time) {
  processingNode(ctx, 1, .84 + .16 * Math.sin(time * 4.2) ** 2);
}

function localClock(ctx, x, angle, color) {
  const y = -15, r = 28;
  const rim = new Path2D();
  rim.arc(x, y, r, 0, TWO_PI);
  radial(ctx, x, y, 46, color.halo + '43');
  fibre(ctx, rim, color, 1.7);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    lamp(ctx, x + Math.cos(a) * 22, y + Math.sin(a) * 22, 1.3, color.middle);
  }
  trace(ctx, [[x + 14 * Math.cos(angle / 3), y + 14 * Math.sin(angle / 3)], [x, y],
    [x + 21 * Math.cos(angle), y + 21 * Math.sin(angle)]], color.core, 2.1);
  lamp(ctx, x, y, 2.8, color.core);
}

function clocks(ctx, time) {
  localClock(ctx, -54, time * .83 - 1.5, iris);
  localClock(ctx, 54, time * 1.23 + 1, ice);
  trace(ctx, [[-19, -15], [-10, -15]], '#8075bf8b', 1.6);
  trace(ctx, [[10, -15], [19, -15]], '#6892c88b', 1.6);
  trace(ctx, [[-5, -8], [5, -22]], '#bcaff5', 1.9);
}

const constellation = [[-64, -21], [-42, -38], [-16, -32], [5, -15], [-1, 12], [-25, 28],
  [-52, 23], [-69, 3], [-48, -9], [-23, -10], [-28, 10]];
const mesh = new Path2D();
for (const [i, a] of constellation.entries()) {
  for (const b of constellation.slice(i + 1)) {
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 33) continue;
    mesh.moveTo(...a);
    mesh.quadraticCurveTo((a[0] + b[0]) / 2 + 5, (a[1] + b[1]) / 2 - 3, ...b);
  }
}

function reliable(ctx, time) {
  radial(ctx, -31, -6, 64, '#4d60d269');
  fibre(ctx, mesh, iris, 1.2);
  for (const [i, [x, y]] of constellation.entries()) neuron(ctx, x, y, i % 3 === 0 ? ice : iris, 2.9);
  const check = new Path2D();
  check.moveTo(26, 3);
  check.lineTo(44, 21);
  check.lineTo(76, -14);
  radial(ctx, 49, 3, 52 + 6 * Math.sin(time * 2.9), healthy.halo + '69');
  fibre(ctx, check, healthy, 4.6);
  fibre(ctx, check, { ...healthy, middle: healthy.core }, 1.35);
}

const drawings = { noise, component, clock: clocks, reliable };

export function neuralProperty(ctx, property, time, annotations) {
  const height = annotations ? 196 : 154, width = 344, top = -95;
  const glass = ctx.createLinearGradient(0, top, 0, top + height);
  glass.addColorStop(0, '#121d38b0');
  glass.addColorStop(1, '#080e1bb0');
  ctx.save();
  ctx.shadowColor = '#02050cd9';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  box(ctx, -width / 2, top, width, height, 17, glass);
  ctx.restore();
  box(ctx, -width / 2, top, width, height, 17, null, '#7081c24c', 1.15);
  ctx.save();
  ctx.translate(0, annotations ? -5 : -1);
  ctx.scale(1.12, 1.12);
  drawings[property.kind](ctx, time, property.start);
  ctx.restore();
  if (annotations) label(ctx, property.label, 0, 68,
    { align: 'center', size: 25, weight: 510, color: '#e1e9ff' });
}
