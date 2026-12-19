import { route } from './intro-graphics.js';

const SIDES = [
  { axis: 1, sign: -1 }, { axis: 0, sign: 1 }, { axis: 1, sign: 1 }, { axis: 0, sign: -1 },
];
const PACKAGES = {
  processor: { width: 52, height: 45, leads: [[-14, 0, 14], [-12, 0, 12], [-14, 0, 14], [-12, 0, 12]] },
  logic: { width: 51, height: 29, leads: [[-16, -5, 5, 16], [], [-16, -5, 5, 16], []] },
  rectifier: { width: 35, height: 25, leads: [[], [-7, 7], [], [-7, 7]] },
  driver: { width: 39, height: 21, leads: [[-12, 0, 12], [], [-8, 8], []] },
  transistor: { width: 33, height: 21, leads: [[0], [], [-9, 9], []] },
  passive: { width: 30, height: 14, leads: [[], [0], [], [0]] },
};

function packageKind({ kind, index }) {
  if (kind === 0) return 'processor';
  if (kind === 1) return 'logic';
  if (kind === 2) return index % 3 === 0 ? 'driver' : 'rectifier';
  return index % 4 === 0 ? 'passive' : 'transistor';
}

function onSide({ x, y }, side, distance, offset) {
  const { axis, sign } = SIDES[side];
  return axis === 0 ? [x + sign * distance, y + offset] : [x + offset, y + sign * distance];
}

function footprint(chip) {
  const type = packageKind(chip);
  const { width, height, leads } = PACKAGES[type];
  const turn = type !== 'processor' && (chip.col + 3 * chip.row) % 4 < 2;
  const pads = SIDES.map(() => []);
  for (const [side, offsets] of leads.entries()) {
    const worldSide = (side + Number(turn)) % SIDES.length;
    const depth = (side % 2 ? width : height) / 2;
    for (const offset of offsets) {
      const tangent = turn && side % 2 ? -offset : offset;
      pads[worldSide].push({
        offset: tangent, depth: depth + 5.5,
        heel: onSide(chip, worldSide, depth - .6, tangent),
        tip: onSide(chip, worldSide, depth + 5.5, tangent),
      });
    }
    pads[worldSide].sort((a, b) => a.offset - b.offset);
  }
  return { ...chip, type, width, height, turn, pads };
}

function fanOut(chip, side, laneCount, bias) {
  const pads = chip.pads[side];
  const laneForPad = new Map(pads.map((pad, i) => [
    Math.round((i + 1) * (laneCount + 1) / (pads.length + 1) - 1), pad,
  ]));
  const depth = SIDES[side].axis === 0 ? 39.5 : 33.5;
  return Array.from({ length: laneCount }, (_, i) => {
    const offset = (i - (laneCount - 1) / 2) * 3.2 + bias;
    const junction = onSide(chip, side, depth, offset);
    const pad = laneForPad.get(i);
    if (pad) {
      const bend = onSide(chip, side, pad.depth + 1.5, pad.offset);
      return { points: [pad.tip, bend, junction], pad };
    }
    const via = onSide(chip, side, depth - 3.5, offset);
    return { points: [via, junction], via };
  });
}

export function modernWiring({ chips, connections }) {
  const footprints = chips.map(footprint);
  const used = footprints.map(() => new Set());
  const traces = [], vias = [], paths = [], reverse = [];
  for (const [a, b] of connections) {
    const horizontal = a.row === b.row;
    const sideA = horizontal ? 1 : 2, sideB = (sideA + 2) % SIDES.length;
    const first = footprints[a.index], second = footprints[b.index];
    const laneCount = Math.max(first.pads[sideA].length, second.pads[sideB].length);
    if (laneCount === 0) {
      paths.push(null);
      reverse.push(null);
      continue;
    }
    const bias = (horizontal ? a.row : a.col) % 2 ? -2.6 : 2.6;
    const start = fanOut(first, sideA, laneCount, bias);
    const end = fanOut(second, sideB, laneCount, -bias);
    used[a.index].add(sideA);
    used[b.index].add(sideB);
    let active = Math.floor(laneCount / 2);
    const connected = start.findIndex((lane, i) => lane.pad && end[i].pad);
    if (connected !== -1) active = connected;
    for (const [i, lane] of start.entries()) {
      const destination = end[i];
      const points = [...lane.points, ...destination.points.toReversed()];
      traces.push({ points, active: i === active });
      if (lane.via) vias.push(lane.via);
      if (destination.via) vias.push(destination.via);
      if (i === active) {
        paths.push(route(points));
        reverse.push(route(points.toReversed()));
      }
    }
  }
  // Edge pins also leave the package on copper, then drop to an inner layer.
  for (const chip of footprints) {
    for (const [side, pads] of chip.pads.entries()) {
      if (used[chip.index].has(side) || !pads.length) continue;
      for (const pad of pads) {
        const via = onSide(chip, side, pad.depth + 6, pad.offset * .73);
        vias.push(via);
        traces.push({ points: [pad.tip, via], active: false });
      }
    }
  }
  return { footprints, traces, vias, paths, reverse };
}
