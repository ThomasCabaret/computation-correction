import { createRandom, neighborhood } from '../simulation.js';

export const COPIES = 6;
export const DEFAULT_INPUT = [1, 0, 1, 1, 0, 1, 0, 1];
export const LANE_SPACING = 1.08;
export const COPY_SPACING = 1.08;
export const MAJORITY_LAYOUT = {
  halfBase: .29, base: -.25, tip: .31, input: -.205, output: .255, pins: [0, -.18, .18],
};
const COMPUTE_INPUT = -.20;
const COMPUTE_OUTPUT = .18;

export function gateValue(type, inputs) {
  if (type === 'PASS') return inputs[0];
  if (type === 'AND') return inputs[0] & inputs[1];
  if (type === 'NAND') return 1 - (inputs[0] & inputs[1]);
  if (type === 'MAJ') return Number(inputs[0] + inputs[1] + inputs[2] >= 2);
  throw new Error(`Unknown gate: ${type}`);
}

// Neighbouring source intervals meet only at shared vertices. This gives an
// planar circuit, with 8 inputs, then 9 / 10 / 9 / 10 logical signals.
// Local y is the computation axis; the stage turns it into screen left-to-right.
export const CIRCUIT = [8, 9, 10, 9].map((width, layer) => {
  const pairs = Array.from({ length: width - 1 }, (_, j) => [j, j + 1]);
  const sources = layer === 2 ? pairs : [[0], ...pairs, [width - 1]];
  return sources.map((inputs, index) => ({
    inputs, type: inputs.length === 1 ? 'PASS' : (index + layer) % 3 === 0 ? 'AND' : 'NAND',
  }));
});

export function evaluateCircuit(input = DEFAULT_INPUT) {
  const rows = [Array.from(input)];
  for (const layer of CIRCUIT) rows.push(layer.map(gate => gateValue(gate.type, gate.inputs.map(i => rows.at(-1)[i]))));
  return rows;
}

function permutation(random, count) {
  const values = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

// One straight connection and two permutations feed each majority gate.
// Distinct inputs and permutations give exactly three uses of every source.
export function createRestorationWiring(seed = 1921, count = COPIES) {
  if (!Number.isInteger(count) || count < 3) throw new RangeError('At least three copies are required');
  const random = createRandom(seed);
  return CIRCUIT.map(layer => layer.map(() => {
    const columns = [Array.from({ length: count }, (_, replica) => replica)];
    while (columns.length < 3) {
      const candidate = permutation(random, count);
      if (candidate.every((source, output) => columns.every(column => column[output] !== source))) columns.push(candidate);
    }
    return Array.from({ length: count }, (_, output) => columns.map(column => column[output]));
  }));
}

export function simulateMultiplexed({ input = DEFAULT_INPUT, probability = 0.045, seed = 41,
  wiring = createRestorationWiring(), copies = COPIES } = {}) {
  if (probability < 0 || probability > 1 || !Number.isFinite(probability)) throw new RangeError('Invalid fault probability');
  const random = createRandom(seed), reference = evaluateCircuit(input);
  let previous = input.map(bit => Array(copies).fill(bit));
  const layers = [];
  for (let layer = 0; layer < CIRCUIT.length; layer++) {
    const computeFaults = [], restorationFaults = [];
    const before = previous.map(bundle => bundle.slice());
    const raw = CIRCUIT[layer].map((gate, j) => {
      computeFaults[j] = [];
      return Array.from({ length: copies }, (_, replica) => {
        const intended = gateValue(gate.type, gate.inputs.map(i => previous[i][replica]));
        const faulty = gate.type !== 'PASS' && random() < probability;
        computeFaults[j][replica] = faulty;
        return intended ^ Number(faulty);
      });
    });
    const restored = wiring ? raw.map((bundle, j) => {
      restorationFaults[j] = [];
      return wiring[layer][j].map((sources, replica) => {
        const intended = gateValue('MAJ', sources.map(source => bundle[source]));
        const faulty = random() < probability;
        restorationFaults[j][replica] = faulty;
        return intended ^ Number(faulty);
      });
    }) : raw;
    const errors = values => values.reduce((total, bundle, j) => total + bundle.filter(bit => bit !== reference[layer + 1][j]).length, 0);
    layers.push({ before, raw, restored, computeFaults, restorationFaults,
      rawErrors: errors(raw), restoredErrors: errors(restored) });
    previous = restored;
  }
  return { input: Array.from(input), seed, probability, reference, layers,
    rawErrors: layers.reduce((sum, layer) => sum + layer.rawErrors, 0),
    restoredErrors: layers.reduce((sum, layer) => sum + layer.restoredErrors, 0),
    decodedErrors: previous.filter((bundle, j) => {
      const ones = bundle.reduce((sum, bit) => sum + bit, 0);
      return ones === copies / 2 || Number(ones > copies / 2) !== reference.at(-1)[j];
    }).length };
}

const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const blend = (a, b, t) => a.map((value, i) => mix(value, b[i], t));
const positionX = (index, count) => (index - (count - 1) / 2) * LANE_SPACING;
const positionZ = replica => -replica * COPY_SPACING;
const LIVE_START = 63;
const REPLAYS = LIVE_START + 20;
const VIEW_CUT = 95;
const SIDE = { start: 98, arrive: 101, depart: 105.45, end: 107.2 };
const OVERHEAD = { start: 107.8, arrive: 110, depart: 115, end: 117.25 };
const CONCLUSION = 118;
const HOLD = 132;
const END = HOLD + 4;
export const BUNDLE_READ_AT = 24;
export const BUNDLE_READ_DURATION = 14;
const BUNDLE_READ_END = BUNDLE_READ_AT + BUNDLE_READ_DURATION;
const TOPOLOGY_SOURCE = 49;
export const TOPOLOGY_AT = TOPOLOGY_SOURCE + BUNDLE_READ_DURATION;
export const TOPOLOGY_DURATION = 12;
const TOPOLOGY_END = TOPOLOGY_AT + TOPOLOGY_DURATION;
const INSERTIONS = BUNDLE_READ_DURATION + TOPOLOGY_DURATION;
const SKIP_FROM = 97 + INSERTIONS;
const SKIP_TO = CONCLUSION + INSERTIONS;
const SKIP_DURATION = SKIP_TO - SKIP_FROM;
export const MULTIPLEXING_WITH_VIEWS_DURATION = END + INSERTIONS;
const TOPOLOGY_REPLICA = 4;
const TOOM_SIZE = COPIES;
const TOOM_TARGET = TOPOLOGY_REPLICA * TOOM_SIZE + Math.floor(TOOM_SIZE / 2);
const TOOM_SOURCES = neighborhood(TOOM_TARGET, TOOM_SIZE, -1);

export const multiplexingChapters = [
  [0, 'Le circuit : 8 entrées, 10 sorties'], [3, 'Propagation des valeurs'], [14, 'Retour au circuit'],
  [16, 'Un circuit se place en 3D'], [20, 'Six copies en profondeur'], [25, 'Insertion de la restauration'],
  [33, 'Un seul faisceau logique'], [36, 'Brassage des copies'],
  [39, 'Deux portes se trompent'],
  [44, 'Vote majoritaire à trois entrées'], [51, 'Retour au circuit complet'],
  [57, 'Les couches de calcul'], [59.7, 'Les couches de brassage et de correction'],
  [LIVE_START, 'Calcul avec des portes faillibles'], [REPLAYS, 'Autres réalisations du bruit'],
  [VIEW_CUT, 'Raccord gris avant les vues'], [SIDE.arrive, 'Vue latérale'], [SIDE.end, 'Raccord gris entre les vues'],
  [OVERHEAD.arrive, 'Vue de dessus'], [OVERHEAD.end, 'Raccord gris après les vues'],
  [CONCLUSION, 'Seuil et probabilité de réussite'], [HOLD, 'Dernier état'],
].map(([time, title]) => ({ time: time + (time > BUNDLE_READ_AT ? BUNDLE_READ_DURATION : 0)
  + (time > TOPOLOGY_SOURCE ? TOPOLOGY_DURATION : 0), title }));
multiplexingChapters.push(
  { time: BUNDLE_READ_AT, title: 'Les faisceaux d’entrée et de sortie' },
  { time: BUNDLE_READ_AT + 7, title: 'Lire la majorité d’un faisceau' },
  { time: TOPOLOGY_AT, title: 'Topologie · mémoire de Toom' },
  { time: TOPOLOGY_END, title: 'Retour au faisceau' },
);
multiplexingChapters.sort((a, b) => a.time - b.time);

function chooseDemonstration(wiring) {
  for (let seed = 1; seed < 1000; seed++) {
    const trace = simulateMultiplexed({ seed, wiring });
    if (trace.decodedErrors || trace.rawErrors < trace.restoredErrors + 5) continue;
    for (let layer = 1; layer < 3; layer++) for (let signal = 1; signal < CIRCUIT[layer].length - 1; signal++) {
      const row = trace.layers[layer], gate = CIRCUIT[layer][signal];
      // A genuine realization: correct gate inputs, two faulty compute gates,
      // and one wrong majority caused by those two faults meeting. Restoration
      // reduces the errors without turning the bundle into a pristine signal.
      if (trace.reference[layer + 1][signal] !== 0 || gate.type !== 'NAND'
        || !gate.inputs.every(source => row.before[source].every(bit => bit === trace.reference[layer][source]))
        || row.computeFaults[signal].filter(Boolean).length !== 2
        || row.raw[signal].filter(Boolean).length !== 2
        || row.restorationFaults[signal].some(Boolean)
        || row.restored[signal].filter(Boolean).length !== 1) continue;
      const candidates = row.restored[signal].flatMap((bit, replica) =>
        bit === 0 && row.raw[signal][replica] === 1 ? [replica] : []);
      const repairReplica = candidates.sort((a, b) => Math.abs(a - (COPIES - 1) / 2) - Math.abs(b - (COPIES - 1) / 2))[0];
      return { trace, focus: { layer, signal, signals: [signal], repairReplica } };
    }
  }
  throw new Error('No readable deterministic noise realization found');
}

function wireFromEnd(points, fraction) {
  if (fraction === 1) return points;
  const start = (1 - fraction) * (points.length - 1), index = Math.min(points.length - 2, Math.floor(start));
  return [blend(points[index], points[index + 1], start - index), ...points.slice(index + 1)];
}

function majority(bits) {
  const ones = bits.reduce((sum, bit) => sum + bit, 0);
  return ones * 2 === bits.length ? null : Number(ones * 2 > bits.length);
}

function viewWeight(t, { start, arrive, depart, end }) {
  return ease((t - start) / (arrive - start)) * (1 - ease((t - depart) / (end - depart)));
}

export function createMultiplexingScene({ style } = {}) {
  const withViews = style === 'vues-orthographiques';
  const duration = MULTIPLEXING_WITH_VIEWS_DURATION - (withViews ? 0 : SKIP_DURATION);
  const chapters = withViews ? multiplexingChapters : multiplexingChapters
    .filter(({ time }) => time < SKIP_FROM || time >= SKIP_TO)
    .map(chapter => chapter.time < SKIP_TO ? chapter : { ...chapter, time: chapter.time - SKIP_DURATION });
  const wiring = createRestorationWiring();
  // Select a readable genuine Bernoulli realization, not a forced correction.
  // All faults, including failures of restoring gates, remain part of the trace.
  const { trace, focus } = chooseDemonstration(wiring);
  const runs = [trace, ...Array.from({ length: 5 }, (_, i) => simulateMultiplexed({ seed: 201 + i, wiring }))];
  const uncorrected = simulateMultiplexed({ seed: 73, wiring: null });
  const uncorrectedOutputs = uncorrected.layers.at(-1).raw;
  const readoutSignal = uncorrectedOutputs.findIndex((bits, signal) =>
    bits.includes(0) && bits.includes(1) && majority(bits) === uncorrected.reference.at(-1)[signal]);
  if (readoutSignal < 0) throw new Error('No mixed output with a correct majority');
  const readoutBits = uncorrectedOutputs[readoutSignal];
  const ideal = trace.reference;
  const rowY = (layer, inserted) => 0.6 + layer * (2.45 + 3.0 * inserted);
  const mixedWires = wiring.map((layer, level) => layer.map((bundle, signal) =>
    bundle.map((sources, replica) => sources.slice(1).map((source, i) => {
      const x = positionX(signal, layer.length), y = rowY(level, 1) + .53;
      const z = positionZ(replica), sourceZ = positionZ(source);
      const pin = x + MAJORITY_LAYOUT.pins[i + 1];
      return Array.from({ length: 29 }, (_, j) => {
        const u = j / 28;
        return [mix(x, pin, ease(u)) + Math.sin(Math.PI * u) * (source - replica) * .025,
          y + (2.45 + MAJORITY_LAYOUT.input) * u, mix(sourceZ, z, ease((u - .12) / .76))];
      });
    }))));
  const pose = (target, offset, height) => ({ target, position: target.map((value, i) => value + offset[i]), height });
  const originalPose = pose([0, 4.1, 0], [0, 0, 32], 12.4);
  // After the clockwise layout rotation, local -x is world up and local -y
  // faces the inputs. View from that upper/input side so gates expose their
  // top edges rather than reading as plates seen from underneath.
  const copiesPose = pose([0, 4.1, -2.7], [-13, -9, 32], 14.4);
  const widePose = pose([0, 10.1, -2.7], [-13, -9, 32], 16.8);
  const travellingPose = pose([0, 10.1, -2.7], [-10, -6, 35], 16.4);
  const sidePose = pose([0, 10.1, -2.7], [0, 0, 35], 16.4);
  const overheadPose = pose([0, 10.1, -2.7], [-35, 0, 0], 16.4);
  const focusedY = rowY(focus.layer, 1);
  const focusX = positionX(focus.signal, CIRCUIT[focus.layer].length);
  const detailPose = pose([focusX, focusedY + 1.15, -2.7], [-9, -4, 12], 6.8);
  const cameraBlend = (a, b, t) => t === 1 ? b
    : ({ target: blend(a.target, b.target, t), position: blend(a.position, b.position, t), height: mix(a.height, b.height, t) });
  const horizontal = camera => ({ ...camera, target: [camera.target[1], -camera.target[0], camera.target[2]],
    position: [camera.position[1], -camera.position[0], camera.position[2]] });
  function sampleCircuit(t, readTime = 0) {
    const inserted = ease((t - 25) / 6);
    const focused = t >= 36 && t < 57;
    const focusWeight = ease((t - 33) / 3) * (1 - ease((t - 50.5) / 5.5));
    // The two missing wires grow from the voter toward their fixed sources.
    const wiringMix = ease((t - 36) / 3);
    const copies = t < 20 ? 1 : Math.min(COPIES, 1 + Math.floor((t - 20) / 0.75));
    let camera = t < 16 ? originalPose : t < 20 ? cameraBlend(originalPose, copiesPose, ease((t - 16) / 4))
      : cameraBlend(copiesPose, widePose, inserted);
    if (t >= 33 && t < 57) camera = cameraBlend(widePose, detailPose, focusWeight);
    if (t >= 57) camera = cameraBlend(widePose, travellingPose, .42 * Math.sin(clamp((t - 57) / 49) * Math.PI));
    if (t >= VIEW_CUT - 2.5) camera = cameraBlend(camera, travellingPose, ease((t - (VIEW_CUT - 2.5)) / 2.5));
    const side = viewWeight(t, SIDE), overhead = viewWeight(t, OVERHEAD);
    if (side > 0) camera = cameraBlend(camera, sidePose, side);
    if (overhead > 0) camera = cameraBlend(camera, overheadPose, overhead);
    const graphSlide = ease((t - CONCLUSION) / 1.8);
    const readoutSlide = ease((readTime - 6.3) / 1.05) * (1 - ease((readTime - 12) / 1.85));
    const height = camera.height * mix(1, 1.10, readoutSlide) * mix(1, 1.40, graphSlide);
    const angleSequence = t >= VIEW_CUT && t < CONCLUSION;
    const angleTime = t - (side === 1 ? SIDE.arrive : overhead === 1 ? OVERHEAD.arrive : Infinity);
    const anglePass = angleTime >= .65 && angleTime < 4.1;
    const live = t >= LIVE_START && (!angleSequence || anglePass);
    const bundlePass = readTime >= 1 && readTime < 12.25;
    const replayTime = t >= CONCLUSION ? t - CONCLUSION : t - REPLAYS;
    const waveIndex = t >= HOLD ? runs.length - 1 : t < REPLAYS ? 0
      : angleSequence ? 1 : 1 + Math.floor(replayTime / 4) % (runs.length - 1);
    const run = bundlePass ? uncorrected : runs[waveIndex];
    const noisy = live || bundlePass;
    const cleanFront = (t - 3) / 2;
    const liveFront = anglePass ? Math.min(4.7, (angleTime - .65) / .58 - .7)
      : t >= HOLD ? 4.7 : t < REPLAYS ? (t - LIVE_START) / 4.4 : (replayTime % 4) / .82;
    const front = bundlePass ? (readTime - 1.55) / 1.12 : live ? liveFront : cleanFront;
    const isPlaying = noisy || (t >= 3 && t < 14);
    const computeEmphasis = ease((t - 57) / .5) * (1 - ease((t - 59.15) / .45));
    const restoreEmphasis = ease((t - 59.7) / .45) * (1 - ease((t - 62.15) / .6));
    const computeVisibility = mix(1, .39, restoreEmphasis);
    const restoreVisibility = mix(1, .39, computeEmphasis);
    const frame = { phase: readTime >= 7 && bundlePass ? 'bundle-majority' : bundlePass ? 'bundle-propagation'
      : t < 14 ? 'circuit' : t < 16 ? 'reset'
      : t < 20 ? 'positioning' : t < 25 ? 'duplication' : t < 33 ? 'insertion' : t < 44 ? 'shuffle' : t < 51 ? 'majority'
        : t < 57 ? 'wide' : angleSequence ? (anglePass ? 'projection-pass' : 'projection-gray')
          : live ? 'noisy-computation' : 'layer-overview',
      camera: { ...horizontal(camera), height, centerX: .5 - .115 * readoutSlide - .19 * graphSlide },
      view: overhead === 1 ? 'overhead' : side === 1 ? 'side' : 'oblique',
      neutral: angleSequence,
      wires: [], gates: [], terminals: [], slabs: [], bundles: [], bitLabels: [],
      wireRadius: mix(.021, .0115, ease((t - 16) / 4)),
      inputPort: [0, -1.35, -2.7], outputPort: [0, rowY(3, inserted) + 1.48 + 3 * inserted, -2.7],
      highlights: [], cycle: waveIndex, copies, inserted, focusWeight, wiringMix, probability: run.probability,
      rawErrors: run.rawErrors, restoredErrors: run.restoredErrors, decodedErrors: run.decodedErrors,
      selectedBundle: { ...focus, raw: trace.layers[focus.layer].raw[focus.signal], restored: trace.layers[focus.layer].restored[focus.signal] },
      selectedBundles: focus.signals.map(signal => ({ layer: focus.layer, signal,
        raw: trace.layers[focus.layer].raw[signal], restored: trace.layers[focus.layer].restored[signal] })),
    };
    if (overhead > 0) frame.camera.up = blend([0, 1, 0], [0, 0, -1], overhead);
    if (readTime > 7 && readTime < 12.25) {
      frame.readout = {
        signal: readoutSignal, bits: readoutBits, result: majority(readoutBits),
        origin: readoutBits.map((_, replica) => [positionX(readoutSignal, 10), rowY(3, 0) + 1.48, positionZ(replica)]),
        opacity: ease((readTime - 7) / .4) * (1 - ease((readTime - 11.6) / .65)),
        copy: ease((readTime - 7.15) / 1.45), vote: ease((readTime - 9.15) / .55),
      };
    }
    if (graphSlide > 0) {
      const local = t - CONCLUSION;
      frame.reliabilityPanel = {
        gauge: ease((local - .9) / .7), point: ease((local - 1.65) / .4),
        marker: mix(.08, .85, ease((local - 1.8) / 2.45)) - .52 * ease((local - 5.3) / 1.45),
        chart: ease((local - 6.85) / .75), curve: ease((local - 7.8) / 3.65),
      };
    }
    const scope = (layer, signal) => mix(1, layer === focus.layer && signal === focus.signal ? 1 : 0, focusWeight);
    const addWire = (points, bit, progress, opacity = 1, detail = {}) => {
      const transverse = detail.role === 'shuffle' && detail.pin > 0;
      const bridge = detail.role === 'restored-output' || detail.role === 'compute-input';
      const visibility = transverse ? mix(1, .22, side) : mix(1, bridge ? .86 : 0, overhead);
      frame.wires.push({ points, bit, progress: clamp(progress), opacity: opacity * visibility,
        thickness: bridge ? mix(1, 1.85, overhead) : 1, ...detail });
    };
    const gateSpec = (type, x, y, z, opacity, bit = null, glow = null) => frame.gates.push({ type, x, y, z, opacity, bit, glow });
    const bitAt = (layer, signal, replica) => noisy ? (layer < 0 ? run.input[signal] : run.layers[layer].restored[signal][replica]) : ideal[layer + 1][signal];

    const labelFade = 1 - ease((t - 13.3) / .7);
    if (t >= 2.15 && t < 14) {
      ideal[0].forEach((bit, signal) => frame.bitLabels.push({
        at: [positionX(signal, 8), -1.71, 0], bit, opacity: ease((t - 2.15) / .48) * labelFade,
      }));
      if (t >= 10.85) ideal.at(-1).forEach((bit, signal) => frame.bitLabels.push({
        at: [positionX(signal, 10), rowY(3, 0) + 1.84, 0], bit, opacity: ease((t - 10.85) / .44) * labelFade,
      }));
    }

    for (let replica = 0; replica < copies; replica++) {
      const z = positionZ(replica);
      for (let signal = 0; signal < DEFAULT_INPUT.length; signal++) {
        const lit = isPlaying ? front + 0.7 : 0;
        const x = positionX(signal, 8);
        frame.terminals.push({ x, y: -1.35, z, bit: lit > 0 ? (live ? run.input[signal] : DEFAULT_INPUT[signal]) : null, opacity: scope(-1, signal) });
        addWire([[x, -1.35, z], [x, -0.75, z]], live ? run.input[signal] : DEFAULT_INPUT[signal], lit, scope(-1, signal) * computeVisibility);
      }
      for (let layer = 0; layer < CIRCUIT.length; layer++) {
        const y = rowY(layer, inserted), previousY = layer ? rowY(layer - 1, inserted) + 0.53 + 3 * inserted : -0.75;
        const previousWidth = layer ? CIRCUIT[layer - 1].length : 8;
        const routeProgress = isPlaying ? front - layer : 0;
        const rawProgress = isPlaying ? front - layer - 0.34 : 0;
        CIRCUIT[layer].forEach((gate, signal) => {
          const x = positionX(signal, CIRCUIT[layer].length), opacity = scope(layer, signal);
          const computeOpacity = opacity * computeVisibility;
          const restoreOpacity = opacity * inserted * restoreVisibility;
          const demonstration = focused && layer === focus.layer && signal === focus.signal;
          const demoRoute = (t - 39) / 1.8;
          const computeProgress = demonstration ? demoRoute : routeProgress;
          const raw = demonstration ? trace.layers[layer].raw[signal][replica]
            : noisy ? run.layers[layer].raw[signal][replica] : ideal[layer + 1][signal];
          for (let pin = 0; pin < gate.inputs.length; pin++) {
            const source = gate.inputs[pin], sx = positionX(source, previousWidth), px = x + (gate.inputs.length === 1 ? 0 : (pin - 0.5) * 0.22);
            addWire([[sx, previousY, z], [sx, previousY + (y - previousY) * 0.3, z], [px, y - 0.72, z], [px, y + COMPUTE_INPUT, z]],
              demonstration ? trace.layers[layer].before[source][replica] : bitAt(layer - 1, source, replica),
              computeProgress / 0.35, computeOpacity, { layer, signal, replica, role: 'compute-input' });
          }
          const faultyGate = demonstration ? trace.layers[layer].computeFaults[signal][replica]
            : noisy && run.layers[layer].computeFaults[signal][replica];
          const computed = computeProgress > .35;
          if (gate.type !== 'PASS') gateSpec(gate.type, x, y, z, computeOpacity, computed ? raw : null,
            computed && faultyGate ? 'fault' : null);
          else addWire([[x, y + COMPUTE_INPUT, z], [x, y + COMPUTE_OUTPUT, z]], raw, computeProgress / 0.36, computeOpacity);
          addWire([[x, y + COMPUTE_OUTPUT, z], [x, y + 0.53, z]], raw,
            demonstration ? (demoRoute - 0.34) / 0.16 : rawProgress / 0.16, computeOpacity,
            { layer, signal, replica, role: 'compute-output' });
          if (inserted > 0.001) {
            const correctionRaw = demonstration ? trace.layers[layer].raw[signal] : live ? run.layers[layer].raw[signal] : null;
            const shuffled = demonstration ? clamp((t - 41) / 2.7) : isPlaying ? clamp((front - layer - 0.5) / 0.25) : 0;
            const voted = demonstration ? t >= 44 : isPlaying && front - layer > 0.78;
            const output = demonstration ? trace.layers[layer].restored[signal][replica] : run.layers[layer].restored[signal][replica];
            const majorityY = y + 0.53 + 2.45 * inserted;
            addWire([[x, y + .53, z], [x, majorityY + MAJORITY_LAYOUT.input, z]], correctionRaw?.[replica] ?? null, shuffled, restoreOpacity,
              { layer, signal, replica, sourceReplica: replica, role: 'shuffle', pin: 0 });
            if (wiringMix > 0) for (const [i, points] of mixedWires[layer][signal][replica].entries()) {
              const pin = i + 1, source = wiring[layer][signal][replica][pin];
              addWire(wireFromEnd(points, wiringMix), correctionRaw?.[source] ?? null, shuffled, restoreOpacity,
                { layer, signal, replica, sourceReplica: source, role: 'shuffle', pin });
            }
            const faultyVote = live && run.layers[layer].restorationFaults[signal][replica];
            const repairsStraightWire = demonstration && replica === focus.repairReplica;
            gateSpec('MAJ', x, majorityY, z, restoreOpacity, voted ? output : null,
              voted && faultyVote ? 'fault' : voted && repairsStraightWire ? 'repair' : null);
            addWire([[x, majorityY + MAJORITY_LAYOUT.output, z], [x, y + 0.53 + 3 * inserted, z]], output,
              voted ? demonstration ? (t - 44) / 0.8 : (front - layer - 0.78) / 0.14 : 0, restoreOpacity,
              { layer, signal, replica, role: 'restored-output' });
            if (demonstration) frame.terminals.push({ x, y: y + 0.53, z, bit: demoRoute >= 0.5 ? correctionRaw[replica] : null, opacity: 1 });
          }
        });
      }
      for (let signal = 0; signal < 10; signal++) {
        const x = positionX(signal, 10), start = rowY(3, inserted) + 0.53 + 3 * inserted, end = start + 0.95;
        const progress = noisy ? (front - 3.9) / 0.3 : isPlaying ? (cleanFront - 3.5) / 0.4 : 0;
        const bit = noisy ? run.layers[3].restored[signal][replica] : ideal[4][signal];
        addWire([[x, start, z], [x, end, z]], bit, progress, scope(3, signal) * restoreVisibility);
        frame.terminals.push({ x, y: end, z, bit: progress >= 1 ? bit : null, opacity: scope(3, signal) });
      }
    }
    const stageOpacity = ease((t - 16) / 1.75) * (1 - focusWeight) * mix(1, .22, Math.max(side, overhead));
    const furthestCopy = positionZ(copies - 1);
    if (stageOpacity > 0) for (let layer = 0; layer < 4; layer++) {
      const y = rowY(layer, inserted);
      frame.slabs.push({ x: 0, y: y + .05, z: furthestCopy / 2, sx: 11.1, sy: .92, sz: .75 - furthestCopy,
        kind: 'compute', opacity: stageOpacity, emphasis: computeEmphasis });
      if (inserted > .01) frame.slabs.push({ x: 0, y: y + .53 + 1.5 * inserted, z: furthestCopy / 2, sx: 11.1,
        sy: 3 * inserted, sz: .75 - furthestCopy, kind: 'restore', opacity: stageOpacity * inserted, emphasis: restoreEmphasis });
    }
    // Each sleeve spans only the six physical copies of one logical signal.
    // Its colour is a display of the actual bundle majority, never feedback.
    const bundleOpacity = ease((t - 23.75) / .25) * (1 - focusWeight) * mix(1, .27, overhead);
    if (bundleOpacity > 0) {
      const inputProgress = noisy ? clamp(front + 0.7) : 0;
      const outputProgress = noisy ? clamp((front - 3.9) / 0.3) : 0;
      for (let signal = 0; signal < 8; signal++) frame.bundles.push({
        x: positionX(signal, 8), y: -1.05, z: -2.7, sx: 0.66, sy: 0.82, sz: 6.05,
        role: 'input', signal, bit: inputProgress > 0 ? run.input[signal] : null,
        progress: inputProgress, opacity: bundleOpacity,
      });
      for (let signal = 0; signal < 10; signal++) frame.bundles.push({
        x: positionX(signal, 10), y: rowY(3, inserted) + 1.03 + 3 * inserted,
        z: -2.7, sx: 0.66, sy: 1.12, sz: 6.05, role: 'output', signal,
        bit: outputProgress > 0 ? majority(run.layers[3].restored[signal]) : null,
        progress: outputProgress, opacity: bundleOpacity,
        emphasis: signal === readoutSignal ? frame.readout?.opacity : undefined,
      });
    }
    frame.highlightedGates = frame.gates.filter(gate => gate.glow && gate.opacity >= .015).length;
    return frame;
  }
  const topologyAnchor = sampleCircuit(TOPOLOGY_SOURCE);
  function sample(seconds) {
    const time = Math.max(0, Math.min(duration, seconds));
    const fullTime = !withViews && time >= SKIP_FROM ? time + SKIP_DURATION : time;
    const chapter = chapters.findLast(item => item.time <= time).title;
    if (fullTime >= BUNDLE_READ_AT && fullTime < BUNDLE_READ_END) {
      return { ...sampleCircuit(BUNDLE_READ_AT, fullTime - BUNDLE_READ_AT), time, chapter };
    }
    if (fullTime < TOPOLOGY_AT || fullTime >= TOPOLOGY_END) {
      const localTime = fullTime - (fullTime >= BUNDLE_READ_END ? BUNDLE_READ_DURATION : 0)
        - (fullTime >= TOPOLOGY_END ? TOPOLOGY_DURATION : 0);
      return { ...sampleCircuit(localTime), time, chapter };
    }

    const local = fullTime - TOPOLOGY_AT;
    const slide = ease(local / 1.5) * (1 - ease((local - (TOPOLOGY_DURATION - 1.6)) / 1.6));
    const camera = slide === 0 ? topologyAnchor.camera : { ...topologyAnchor.camera,
      height: topologyAnchor.camera.height * mix(1, 1.27, slide), centerX: mix(.5, .315, slide) };
    return {
      ...topologyAnchor, time, chapter, camera, phase: 'topology',
      topology: {
        size: TOOM_SIZE, target: TOOM_TARGET, sources: TOOM_SOURCES,
        bundle: { size: COPIES, target: TOPOLOGY_REPLICA, sources: wiring[focus.layer][focus.signal][TOPOLOGY_REPLICA] },
        opacity: ease((local - 1.45) / .7) * (1 - ease((local - 9.35) / .85)),
        wiring: [ease((local - 4.15) / 1.25), ease((local - 2.5) / .8), ease((local - 3.32) / .8)],
      },
    };
  }

  return { id: 'von-neumann', title: 'Von Neumann · multiplexage', duration, fps: 60,
    chapters, sample, metadata: { rule: null, copies: COPIES, probability: trace.probability, seed: trace.seed, focus },
    scientific: { circuit: CIRCUIT, wiring, demonstration: trace, runs, uncorrected } };
}
