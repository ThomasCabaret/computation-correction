import { mix, smooth } from './intro-scenes.js';
import { neuralFilaments } from './brain-filaments.js';
import { neuralProperty } from './brain-indices.js';

const WIDTH = 1920, HEIGHT = 1080;
const TWO_PI = Math.PI * 2;
const CYAN = '#8ed8de', AMBER = '#efc887', RED = '#fb9189', GREEN = '#a4f3c7';

function stroke(ctx, points, color, width = 2) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function circle(ctx, x, y, radius, fill, border = null, weight = 1) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TWO_PI);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (border) { ctx.strokeStyle = border; ctx.lineWidth = weight; ctx.stroke(); }
}

function halo(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function illuminate(cool, white, glow) {
  const channels = cool.map((value, i) => Math.round(mix(value, white[i], glow)));
  return `rgb(${channels.join(',')})`;
}

function panel(ctx, width, height) {
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, 17);
  ctx.fillStyle = '#111f2bd6';
  ctx.fill();
  ctx.strokeStyle = '#365264';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function text(ctx, value, x, y, size, color, weight = 580) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function conductor(ctx, x, y, color = CYAN, radius = 8) {
  halo(ctx, x, y, radius * 2.8, color + '42');
  circle(ctx, x, y, radius, '#233946', color, 2.4);
  circle(ctx, x, y, radius * 0.42, color);
}

function externalNoise(ctx, time) {
  stroke(ctx, [[-85, 7], [74, 7]], '#72a9b5', 2.4);
  stroke(ctx, [[49, 7], [85, -23]], '#72a9b5', 2);
  conductor(ctx, -85, 7); conductor(ctx, 74, 7); conductor(ctx, 85, -23, CYAN, 5);
  const t = (time * 0.85) % 1;
  const x = mix(-70, 57, t), y = x < 5 ? 7 : 7 + Math.sin(t * 17) * 10;
  halo(ctx, 1, 7, 42, AMBER + '5f');
  stroke(ctx, [[20, -58], [-3, -27], [13, -28], [-8, 2]], AMBER, 6);
  circle(ctx, x, y, 4.1, '#fff0d0');
}

function failingComponent(ctx, time) {
  stroke(ctx, [[-81, -20], [0, -6], [84, -27]], '#72a9b5', 2.4);
  stroke(ctx, [[0, -6], [57, 27]], '#72a9b5', 2.4);
  conductor(ctx, -81, -20); conductor(ctx, 84, -27); conductor(ctx, 57, 27, CYAN, 6);
  const flash = 0.54 + 0.42 * Math.sin(time * 4.2) ** 2;
  halo(ctx, 0, -6, 62, `rgba(255,111,105,${flash * 0.46})`);
  circle(ctx, 0, -6, 21, '#623b41', RED, 2.8);
  stroke(ctx, [[-7, -13], [7, 1]], '#ffe8df', 3.2);
  stroke(ctx, [[-7, 1], [7, -13]], '#ffe8df', 3.2);
}

function clockFace(ctx, x, y, phase) {
  circle(ctx, x, y, 29, '#1a3040', '#8aaeba', 2.5);
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    stroke(ctx, [[x + 22 * Math.cos(angle), y + 22 * Math.sin(angle)],
      [x + 25 * Math.cos(angle), y + 25 * Math.sin(angle)]], '#668897', 1.8);
  }
  stroke(ctx, [[x, y], [x + 19 * Math.cos(phase), y + 19 * Math.sin(phase)]], '#e0edee', 2.4);
  stroke(ctx, [[x, y], [x + 13 * Math.cos(phase / 3 + 0.8), y + 13 * Math.sin(phase / 3 + 0.8)]], AMBER, 2.4);
  circle(ctx, x, y, 3.2, '#f1f5f4');
  stroke(ctx, [[x, y + 29], [x, y + 45]], '#72a9b5', 2);
  conductor(ctx, x, y + 48, CYAN, 5.2);
}

function localClocks(ctx, time) {
  clockFace(ctx, -59, -17, time * 0.83 - 1.5);
  clockFace(ctx, 59, -17, time * 1.23 + 1);
  stroke(ctx, [[-20, -17], [-10, -17]], '#688496', 2);
  stroke(ctx, [[10, -17], [20, -17]], '#688496', 2);
  stroke(ctx, [[-7, -9], [7, -25]], AMBER, 2.7);
}

const smallGraph = [
  [-36, -22], [-19, -36], [4, -41], [27, -30], [38, -9], [29, 13],
  [9, 25], [-16, 22], [-36, 7], [-8, -9], [15, -12], [2, 8],
];
function reliableNetwork(ctx, time) {
  ctx.save();
  ctx.translate(-23, -8);
  halo(ctx, 0, -7, 61, '#58e3a23d');
  for (let i = 0; i < smallGraph.length; i++) {
    for (let j = i + 1; j < smallGraph.length; j++) {
      if (Math.hypot(smallGraph[i][0] - smallGraph[j][0], smallGraph[i][1] - smallGraph[j][1]) < 36) {
        stroke(ctx, [smallGraph[i], smallGraph[j]], '#6eaa9b90', 1.4);
      }
    }
    circle(ctx, ...smallGraph[i], 3.3, GREEN);
  }
  ctx.restore();
  halo(ctx, 50, -2, 60, `rgba(102,253,176,${0.27 + 0.07 * Math.sin(time * 2.9)})`);
  circle(ctx, 50, -2, 26, '#214439', GREEN, 2.6);
  stroke(ctx, [[39, -2], [47, 6], [62, -10]], '#e6fff1', 4.1);
}

const icons = { noise: externalNoise, component: failingComponent, clock: localClocks, reliable: reliableNetwork };

function drawProperty(ctx, property, time, annotations, filaments) {
  if (property.opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha = property.opacity;
  ctx.translate(property.x, property.y + (1 - property.opacity) * 12);
  if (filaments) {
    neuralProperty(ctx, property, time, annotations);
  } else {
    panel(ctx, 322, annotations ? 178 : 130);
    if (!annotations) ctx.translate(0, 9);
    icons[property.kind](ctx, time);
    if (annotations) text(ctx, property.label, 0, 55, 24, '#d7e8eb');
  }
  ctx.restore();
}

function drawNetwork(ctx, frame) {
  const { network, radius, morph, time, glow } = frame;
  const centerY = mix(540, 520, morph);
  const coords = network.nodes.map(node => [
    960 + mix(node.disk[0] * radius, node.brain[0], morph),
    centerY + mix(node.disk[1] * radius, node.brain[1], morph),
  ]);
  if (morph < 1) halo(ctx, 960, centerY, radius * 1.4, `rgba(71,130,141,${(1 - morph) * 0.15})`);
  if (morph > 0) halo(ctx, 898, 482, 625, `rgba(169,220,239,${morph * 0.035 + glow * 0.105})`);
  if (glow > 0) halo(ctx, 1245, 624, 345, `rgba(206,239,250,${glow * 0.1})`);

  const paths = [
    ['link', illuminate([105, 170, 183], [193, 227, 238], glow), 0.24 + 0.07 * glow, 1.25],
    ['fold', illuminate([145, 215, 222], [240, 249, 252], glow), 0.25 + 0.3 * morph + 0.14 * glow, 1.3 + morph],
    ['outline', illuminate([153, 215, 220], [241, 250, 252], glow), 0.48 + 0.16 * glow, 1.6 + 0.65 * morph],
  ];
  for (const [type, color, alpha, width] of paths) {
    ctx.beginPath();
    for (const edge of network.edges) {
      if (edge.type !== type) continue;
      const a = coords[edge.a], b = coords[edge.b];
      ctx.moveTo(...a); ctx.lineTo(...b);
    }
    ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = width; ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (glow > 0) {
    ctx.save();
    ctx.globalAlpha = glow * 0.72;
    ctx.fillStyle = '#b1dfea';
    ctx.shadowColor = '#d7f7ff'; ctx.shadowBlur = 21;
    ctx.beginPath();
    for (const [i, [x, y]] of coords.entries()) {
      const node = network.nodes[i];
      const size = node.size * 1.25;
      ctx.moveTo(x + size, y);
      ctx.arc(x, y, size, 0, TWO_PI);
    }
    ctx.fill();
    ctx.restore();
  }
  const dotColor = illuminate([184, 236, 236], [243, 254, 255], glow);
  for (const [i, node] of network.nodes.entries()) {
    const [x, y] = coords[i];
    ctx.globalAlpha = (0.25 + 0.63 * node.weight + 0.1 * Math.sin(node.twinkle + time * 2.1)) * (0.8 + 0.2 * glow);
    const size = node.size * mix(0.65 + 0.35 * radius / 355, node.type === 'outline' ? 1.16 : 1, morph);
    circle(ctx, x, y, size, dotColor);
  }
  ctx.globalAlpha = 1;
  for (const event of frame.pulses) {
    const edge = network.edges[event.index];
    const a = coords[event.reversed ? edge.b : edge.a], b = coords[event.reversed ? edge.a : edge.b];
    const t = (time - event.start) / (event.end - event.start);
    const x = mix(a[0], b[0], t), y = mix(a[1], b[1], t);
    ctx.globalAlpha = smooth(t / 0.16) * smooth((1 - t) / 0.2) * mix(0.72, 0.98, glow);
    halo(ctx, x, y, 15, '#c2faff75');
    circle(ctx, x, y, mix(2.5, 3.8, glow), '#f3feff');
  }
  ctx.globalAlpha = 1;

  drawQuestion(ctx, frame, centerY, false);
}

function drawQuestion(ctx, { question, radius }, centerY, filaments) {
  if (question <= 0) return;
  ctx.save();
  ctx.globalAlpha = question;
  const size = mix(101, 151, (radius - 158) / (355 - 158));
  halo(ctx, 960, centerY, size * .86, filaments ? '#070b1acc' : '#101e2be8');
  ctx.shadowColor = filaments ? '#627af7d4' : '#03111b';
  ctx.shadowBlur = filaments ? 21 : 10;
  text(ctx, '?', 960, centerY - 5, size, filaments ? '#eff1ff' : '#eafafa', filaments ? 480 : 630);
  ctx.restore();
}

export class BrainStage {
  constructor(canvas, annotationCanvas) {
    this.canvas = canvas;
    this.annotationCanvas = annotationCanvas;
    this.previousVisibility = canvas.style.visibility;
    canvas.style.visibility = 'hidden';
    annotationCanvas.width = WIDTH; annotationCanvas.height = HEIGHT;
    this.ctx = annotationCanvas.getContext('2d');
    this.cache = {};
    this.background = this.ctx.createRadialGradient(960, 519, 0, 960, 519, 1130);
    this.background.addColorStop(0, '#223947');
    this.background.addColorStop(0.52, '#111e2c');
    this.background.addColorStop(1, '#090f19');
  }

  render(frame, annotations, style) {
    const { ctx } = this;
    const filaments = style === 'filaments-neuronaux';
    ctx.globalAlpha = 1;
    if (filaments) {
      neuralFilaments(ctx, frame, this.cache);
      drawQuestion(ctx, frame, mix(540, 514, frame.morph), true);
    } else {
      ctx.fillStyle = this.background;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      drawNetwork(ctx, frame);
    }
    for (const property of frame.properties) drawProperty(ctx, property, frame.time, annotations, filaments);
    this.details = { width: WIDTH, height: HEIGHT, projection: '2d', morph: frame.morph,
      question: frame.question, glow: frame.glow,
      nodes: frame.network.nodes.length, connections: frame.network.edges.length,
      visibleProperties: frame.properties.filter(item => item.opacity > 0).length };
  }

  inspect() { return this.details; }
  png() { return this.annotationCanvas.toDataURL('image/png'); }
  dispose() {
    this.canvas.style.visibility = this.previousVisibility;
    this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
    this.cache = {};
  }
}
