import { route } from './intro-graphics.js';

export const BOARD_W = 1602;
export const BOARD_H = 899;

const SIDES = [
  { axis: 1, sign: -1 }, { axis: 0, sign: 1 }, { axis: 1, sign: 1 }, { axis: 0, sign: -1 },
];
const PACKAGES = {
  processor: { width: 52, height: 45 },
  logic: { width: 49, height: 31 },
  rectifier: { width: 35, height: 28 },
  driver: { width: 39, height: 25 },
  transistor: { width: 34, height: 24 },
  coupler: { width: 23, height: 23 },
  passive: { width: 30, height: 14 },
};

function packageFor(chip, ports) {
  const degree = ports.filter(Boolean).length;
  if (degree === 4) {
    const type = chip.kind === 1 ? 'logic' : chip.kind === 3 ? 'rectifier' : 'processor';
    return { type, turn: (chip.row + chip.col) % 2 };
  }
  if (degree === 3) {
    // Both three-sided bodies face north, east and south in their local coordinates.
    return { type: chip.kind === 2 ? 'driver' : 'transistor', turn: (ports.indexOf(0) + 1) % 4 };
  }
  if (ports[0] && ports[2]) return { type: 'passive', turn: 1 };
  if (ports[1] && ports[3]) return { type: 'passive', turn: 0 };
  const turn = ports.findIndex((port, side) => port && ports[(side + 1) % 4]);
  return { type: 'coupler', turn };
}

function onSide({ x, y }, side, distance, offset) {
  const { axis, sign } = SIDES[side];
  return axis === 0 ? [x + sign * distance, y + offset] : [x + offset, y + sign * distance];
}

function footprint(part, lanes) {
  const { width, height } = PACKAGES[part.type];
  const w = part.turn % 2 ? height : width, h = part.turn % 2 ? width : height;
  const pads = lanes.map((count, side) => {
    const depth = (side % 2 ? w : h) / 2;
    return Array.from({ length: count }, (_, i) => {
      const offset = (i - (count - 1) / 2) * 11;
      return {
        offset, depth: depth + 5.5,
        heel: onSide(part, side, depth - .6, offset),
        tip: onSide(part, side, depth + 5.5, offset),
      };
    });
  });
  return { ...part, width, height, pads };
}

function fanOut(part, side, lane, bias) {
  const pads = part.pads[side], pad = pads[lane];
  const offset = (lane - (pads.length - 1) / 2) * 3.2;
  const depth = SIDES[side].axis === 0 ? 39.5 : 33.5;
  const bend = onSide(part, side, pad.depth + 1.5, pad.offset);
  return [pad.tip, bend, onSide(part, side, depth, offset + bias)];
}

function acceptsBundle(part) {
  return part.type === 'processor' || part.type === 'logic';
}

export function modernWiring({ chips, connections, exits }) {
  const lanes = chips.map(() => [0, 0, 0, 0]);
  const edges = connections.map(([a, b]) => {
    const sideA = a.row === b.row ? 1 : 2, sideB = (sideA + 2) % 4;
    lanes[a.index][sideA] = lanes[b.index][sideB] = 1;
    return { a, b, sideA, sideB };
  });
  for (const { chip, side } of exits) lanes[chip.index][side] = 1;
  const parts = chips.map(chip => ({ ...chip, ...packageFor(chip, lanes[chip.index]) }));

  // Neighbors agree on the number of copper lanes before either package gets its pins.
  for (const { a, b, sideA, sideB } of edges) {
    if (acceptsBundle(parts[a.index]) && acceptsBundle(parts[b.index])) {
      lanes[a.index][sideA] = lanes[b.index][sideB] = 2 + (a.index + b.kind) % 2;
    }
  }
  for (const { chip, side } of exits) {
    if (acceptsBundle(parts[chip.index])) lanes[chip.index][side] = 3;
  }

  const footprints = parts.map(part => footprint(part, lanes[part.index]));
  const traces = [], paths = [], reverse = [];
  for (const { a, b, sideA, sideB } of edges) {
    const first = footprints[a.index], second = footprints[b.index];
    const laneCount = lanes[a.index][sideA], activeLane = Math.floor(laneCount / 2);
    const bias = (sideA === 1 ? a.row : a.col) % 2 ? -2.6 : 2.6;
    for (let lane = 0; lane < laneCount; lane++) {
      const start = fanOut(first, sideA, lane, bias);
      const end = fanOut(second, sideB, lane, -bias);
      const points = [...start, ...end.toReversed()];
      const active = lane === activeLane;
      traces.push({ points, active });
      if (active) {
        paths.push(route(points));
        reverse.push(route(points.toReversed()));
      }
    }
  }

  const edgeTraces = [];
  for (const { chip, side } of exits) {
    const part = footprints[chip.index], { axis, sign } = SIDES[side];
    const depth = axis === 0 ? BOARD_W / 2 - sign * chip.x : BOARD_H / 2 - sign * chip.y;
    const count = lanes[chip.index][side];
    for (let lane = 0; lane < count; lane++) {
      const offset = lane - (count - 1) / 2;
      const end = onSide(part, side, depth, offset * 2.25);
      edgeTraces.push({ points: [...fanOut(part, side, lane, 0), end], axis });
    }
  }
  return { footprints, traces, edgeTraces, paths, reverse };
}
