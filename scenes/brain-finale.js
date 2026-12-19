import { createRandom } from '../simulation.js';
import { mix, smooth } from './intro-scenes.js';

export const BRAIN_DURATION = 44;
const TWO_PI = 2 * Math.PI;
const ORIGIN = [0, -20];

// Lateral outline, with the cerebellum and brainstem below the right half.
const contour = [
  [-525, 65], [-543, -12], [-521, -104], [-470, -195], [-390, -255], [-310, -294],
  [-213, -323], [-109, -334], [-13, -349], [79, -343], [182, -330],
  [280, -297], [381, -248], [466, -180], [528, -105], [554, -25],
  [544, 55], [507, 113], [482, 137], [526, 167], [542, 215], [517, 263],
  [462, 302], [401, 312], [331, 299], [274, 270], [244, 241],
  [233, 270], [238, 321], [220, 369], [183, 367], [158, 335],
  [153, 267], [116, 211], [53, 219], [-28, 203], [-100, 162],
  [-162, 125], [-232, 134], [-310, 125], [-393, 121], [-474, 104],
];
const folds = [
  [[-440, -55], [-353, -83], [-269, -88], [-196, -67], [-143, -13], [-90, 5], [-7, -18], [63, -61], [156, -67], [249, -57]],
  [[-396, -155], [-330, -189], [-260, -183], [-206, -151], [-151, -147], [-93, -195], [-84, -262], [-47, -303]],
  [[-248, -264], [-195, -278], [-141, -259], [-110, -230]],
  [[40, -305], [77, -263], [76, -214], [37, -163], [44, -126], [82, -102]],
  [[166, -259], [223, -226], [252, -171], [296, -141], [375, -131], [437, -97], [466, -57]],
  [[-392, 43], [-311, 31], [-240, 1], [-192, 29], [-156, 66], [-92, 82], [-23, 57], [36, 27], [110, 29], [194, 54], [277, 47], [364, 9], [440, 16]],
  [[-66, 131], [4, 153], [81, 148], [144, 113], [208, 122]],
  [[270, 147], [319, 104], [387, 91], [447, 97], [485, 118]],
  [[275, 189], [338, 162], [407, 167], [471, 199]],
  [[279, 225], [337, 198], [422, 213], [492, 242]],
  [[307, 254], [365, 237], [429, 254], [467, 267]],
];

function spline(points, closed) {
  const at = i => closed ? points[(i + points.length) % points.length] : points[Math.max(0, Math.min(points.length - 1, i))];
  const result = [];
  for (let i = 0; i < (closed ? points.length : points.length - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      result.push(b.map((v, j) => 0.5 * (2 * v + (-a[j] + c[j]) * t +
        (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t ** 2 +
        (-a[j] + 3 * v - 3 * c[j] + d[j]) * t ** 3)));
    }
  }
  result.push(closed ? result[0] : points.at(-1));
  return result;
}

function spaced(points, spacing, closed) {
  const nodes = [points[0]];
  let distanceToNext = spacing;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    const length = Math.hypot(x1 - x0, y1 - y0);
    while (distanceToNext < length) {
      const f = distanceToNext / length;
      nodes.push([mix(x0, x1, f), mix(y0, y1, f)]);
      distanceToNext += spacing;
    }
    distanceToNext -= length;
  }
  if (closed && Math.hypot(nodes.at(-1)[0] - nodes[0][0], nodes.at(-1)[1] - nodes[0][1]) < spacing / 2) nodes.pop();
  return nodes;
}

const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
function radialBoundary(direction, outline) {
  let boundary = 0;
  for (let i = 1; i < outline.length; i++) {
    const from = outline[i - 1].map((v, axis) => v - ORIGIN[axis]);
    const delta = outline[i].map((v, axis) => v - outline[i - 1][axis]);
    const denominator = cross(direction, delta);
    if (Math.abs(denominator) < 1e-8) continue;
    const segment = cross(from, direction) / denominator;
    if (segment >= 0 && segment <= 1) boundary = Math.max(boundary, cross(from, delta) / denominator);
  }
  return boundary;
}

function inside([x, y], outline) {
  let result = false;
  for (let i = 1; i < outline.length; i++) {
    const [x0, y0] = outline[i - 1], [x1, y1] = outline[i];
    if ((y0 > y) !== (y1 > y) && x < x0 + (x1 - x0) * (y - y0) / (y1 - y0)) result = !result;
  }
  return result;
}

export function buildBrainNetwork() {
  const random = createRandom(218902);
  const outline = spline(contour, true);
  const nodes = [], edges = [], keys = new Set();
  function addNode(point, type) {
    const polar = point.map((v, axis) => v - ORIGIN[axis]);
    const angle = Math.atan2(polar[1], polar[0]), direction = [Math.cos(angle), Math.sin(angle)];
    const radius = type === 'outline' ? 1 : Math.min(1, Math.hypot(...polar) / radialBoundary(direction, outline));
    nodes.push({
      disk: direction.map(v => v * radius), brain: point, type,
      size: mix(1.7, 4.2, random()), weight: mix(0.35, 1, random()), twinkle: random() * TWO_PI,
    });
    return nodes.length - 1;
  }
  function addEdge(a, b, type) {
    const key = Math.min(a, b) * nodes.length + Math.max(a, b);
    if (keys.has(key)) return;
    keys.add(key);
    edges.push({ a, b, type });
  }

  const chains = [
    { type: 'outline', ids: spaced(outline, 24, true).map(point => addNode(point, 'outline')) },
    ...folds.map(line => ({
      type: 'fold', ids: spaced(spline(line, false), 23, false).map(point => addNode(point, 'fold')),
    })),
  ];
  for (let y = -335; y < 369; y += 38) for (let x = -529; x < 547; x += 38) {
    const point = [x + mix(-16, 16, random()), y + mix(-16, 16, random())];
    if (inside(point, outline) && nodes.every(({ brain }) => Math.hypot(point[0] - brain[0], point[1] - brain[1]) > 17)) {
      addNode(point, 'interior');
    }
  }
  for (const { type, ids } of chains) {
    for (let i = 1; i < ids.length; i++) addEdge(ids[i - 1], ids[i], type);
    if (type === 'outline') addEdge(ids.at(-1), ids[0], type);
  }
  for (const [a, node] of nodes.entries()) {
    const neighbors = [];
    for (const [b, candidate] of nodes.entries()) {
      if (a === b) continue;
      const d = Math.hypot(node.brain[0] - candidate.brain[0], node.brain[1] - candidate.brain[1]);
      if (d < 77) neighbors.push({ b, d });
    }
    neighbors.sort((a, b) => a.d - b.d);
    for (const { b } of neighbors.slice(0, node.type === 'interior' ? 3 : 2)) addEdge(a, b, 'link');
  }
  const pulses = [];
  for (let start = -0.5; start < BRAIN_DURATION; start += mix(0.034, 0.086, random())) {
    const index = Math.floor(random() * edges.length);
    pulses.push({ index, start, end: start + mix(0.37, 0.84, random()), reversed: random() < 0.5 });
  }
  return { nodes, edges, pulses };
}

export const brainProperties = [
  { kind: 'component', label: 'Composants faillibles', x: 290, y: 765, start: 4.1 },
  { kind: 'noise', label: 'Perturbations extérieures', x: 290, y: 264, start: 8.7 },
  { kind: 'clock', label: 'Sans horloge globale', x: 1630, y: 264, start: 13.2 },
  { kind: 'reliable', label: 'Calcul fiable', x: 1630, y: 765, start: 17.9 },
];

export function createBrainScene() {
  const network = buildBrainNetwork();
  const chapters = [
    [0, 'Un réseau à identifier'], ...brainProperties.map(({ start, label }) => [start, label]),
    [26, 'Le cerveau se révèle'], [35, 'Le réseau s’illumine'],
  ].map(([time, title]) => ({ time, title }));
  return { id: 'cerveau', title: 'Quel est ce réseau ?', duration: BRAIN_DURATION, fps: 60,
    chapters, metadata: { rule: null, illustrative: true }, sample(seconds) {
      const time = Math.max(0, Math.min(BRAIN_DURATION, seconds));
      const morph = smooth((time - 25.6) / 8.2);
      return {
        time, morph, network, highlights: [], cycle: Math.floor(time),
        phase: time < 25.6 ? 'mystère' : morph < 1 ? 'révélation' : 'cerveau',
        chapter: chapters.findLast(chapter => chapter.time <= time).title,
        radius: mix(158, 355, smooth((time - 0.6) / 24.7)),
        question: 1 - smooth((time - 22.7) / 4.5),
        glow: smooth((time - 34.8) / 4.2),
        properties: brainProperties.map(property => ({ ...property,
          opacity: smooth((time - property.start) / 0.9) * (1 - smooth((time - 23.2) / 3.6)),
        })),
        pulses: network.pulses.filter(event => event.start <= time && time < event.end),
      };
    } };
}
