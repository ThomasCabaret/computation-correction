import { createRandom } from '../simulation.js';

export const COPIES = 6;
export const DEFAULT_INPUT = [1, 0, 1, 1, 0, 1, 0, 1];
export const LANE_SPACING = 1.08;
export const COPY_SPACING = 1.08;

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

// Three independently shuffled copies of a bundle, with duplicate inputs to a
// majority gate rejected. Each input fans out exactly three times, each output
// has three different inputs, and the bundle keeps N outputs, not N/3 outputs.
// These are fixed connections drawn once when the circuit is built.
export function createRestorationWiring(seed = 1921, count = COPIES) {
  if (!Number.isInteger(count) || count < 3) throw new RangeError('At least three copies are required');
  const random = createRandom(seed);
  return CIRCUIT.map(layer => layer.map(() => {
    const columns = [permutation(random, count)];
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
    const restored = raw.map((bundle, j) => {
      restorationFaults[j] = [];
      return wiring[layer][j].map((sources, replica) => {
        const intended = gateValue('MAJ', sources.map(source => bundle[source]));
        const faulty = random() < probability;
        restorationFaults[j][replica] = faulty;
        return intended ^ Number(faulty);
      });
    });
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

export const multiplexingChapters = [
  [0, 'Le circuit : 8 entrées, 10 sorties'], [3, 'Propagation des valeurs'], [14, 'Retour au circuit'],
  [16, 'Un circuit se place en 3D'], [20, 'Six copies en profondeur'], [25, 'Insertion de la restauration'],
  [32, 'Des faisceaux de copies'], [33, 'Un seul faisceau logique'], [36, 'Brassage des copies'],
  [39, 'Deux portes se trompent'],
  [44, 'Vote majoritaire à trois entrées'], [51, 'Retour au circuit complet'],
  [57, 'Calcul avec des portes faillibles'], [77, 'Autres réalisations du bruit'], [97, 'Dernier état'],
].map(([time, title]) => ({ time, title }));

function chooseDemonstration(wiring) {
  for (let seed = 1; seed < 1000; seed++) {
    const trace = simulateMultiplexed({ seed, wiring });
    if (trace.decodedErrors || trace.rawErrors < trace.restoredErrors + 5) continue;
    for (let layer = 1; layer < 3; layer++) for (let signal = 1; signal < CIRCUIT[layer].length - 1; signal++) {
      const row = trace.layers[layer], gate = CIRCUIT[layer][signal];
      // A genuine realization: correct gate inputs, two faulty compute gates,
      // and one wrong majority caused by those two faults meeting. Restoration
      // reduces the errors without turning the bundle into a pristine signal.
      if (trace.reference[layer + 1][signal] !== 0 || gate.type === 'PASS'
        || !gate.inputs.every(source => row.before[source].every(bit => bit === trace.reference[layer][source]))
        || row.computeFaults[signal].filter(Boolean).length !== 2
        || row.raw[signal].filter(Boolean).length !== 2
        || row.restorationFaults[signal].some(Boolean)
        || row.restored[signal].filter(Boolean).length !== 1) continue;
      return { trace, focus: { layer, signal, signals: [signal] } };
    }
  }
  throw new Error('No readable deterministic noise realization found');
}

export function createMultiplexingScene() {
  const wiring = createRestorationWiring();
  // Select a readable genuine Bernoulli realization, not a forced correction.
  // All faults, including failures of restoring gates, remain part of the trace.
  const { trace, focus } = chooseDemonstration(wiring);
  const runs = [trace, ...Array.from({ length: 5 }, (_, i) => simulateMultiplexed({ seed: 201 + i, wiring }))];
  const ideal = trace.reference;
  const rowY = (layer, inserted) => 0.6 + layer * (2.45 + 3.0 * inserted);
  const pose = (target, offset, height) => ({ target, position: target.map((value, i) => value + offset[i]), height });
  const originalPose = pose([0, 4.1, 0], [0, 0, 32], 12.4);
  // After the clockwise layout rotation, local -x is world up and local -y
  // faces the inputs. View from that upper/input side so gates expose their
  // top edges rather than reading as plates seen from underneath.
  const copiesPose = pose([0, 4.1, -2.7], [-13, -9, 32], 14.4);
  const widePose = pose([0, 10.1, -2.7], [-13, -9, 32], 16.8);
  const focusedY = rowY(focus.layer, 1);
  const focusX = positionX(focus.signal, CIRCUIT[focus.layer].length);
  const detailPose = pose([focusX, focusedY + 1.15, -2.7], [-9, -4, 12], 6.8);
  const cameraBlend = (a, b, t) => ({ target: blend(a.target, b.target, t), position: blend(a.position, b.position, t), height: mix(a.height, b.height, t) });
  const horizontal = camera => ({ ...camera, target: [camera.target[1], -camera.target[0], camera.target[2]],
    position: [camera.position[1], -camera.position[0], camera.position[2]] });
  const majority = bits => {
    const ones = bits.reduce((sum, bit) => sum + bit, 0);
    return ones * 2 === bits.length ? null : Number(ones * 2 > bits.length);
  };

  function sample(seconds) {
    const t = Math.max(0, Math.min(100, seconds));
    const chapter = multiplexingChapters.filter(item => item.time <= t).at(-1);
    const inserted = ease((t - 25) / 6);
    const focused = t >= 36 && t < 57;
    const focusWeight = ease((t - 33) / 3) * (1 - ease((t - 50.5) / 5.5));
    // Grey strands are laid out first. Their endpoints spread into the fixed
    // permutations during construction, before any values traverse them.
    const wiringMix = ease((t - 36) / 3);
    const copies = t < 20 ? 1 : Math.min(COPIES, 1 + Math.floor((t - 20) / 0.75));
    let camera = t < 16 ? originalPose : t < 20 ? cameraBlend(originalPose, copiesPose, ease((t - 16) / 4))
      : cameraBlend(copiesPose, widePose, inserted);
    if (t >= 33 && t < 57) camera = cameraBlend(widePose, detailPose, focusWeight);
    if (t >= 57) {
      camera = cameraBlend(widePose, pose([0, 10.1, -2.7], [-10, -6, 35], 16.4), 0.42 * Math.sin((t - 57) / 43 * Math.PI));
    }
    const waveIndex = t < 77 ? 0 : Math.min(runs.length - 1, 1 + Math.floor((t - 77) / 4));
    const run = runs[waveIndex];
    const cleanFront = (t - 3) / 2;
    const liveFront = t >= 97 ? 4.7 : t < 77 ? (t - 57) / 4.4 : ((t - 77) % 4) / 0.82;
    const frame = { time: t, chapter: chapter.title, phase: t < 14 ? 'circuit' : t < 16 ? 'reset'
      : t < 20 ? 'positioning' : t < 25 ? 'duplication' : t < 33 ? 'insertion' : t < 44 ? 'shuffle' : t < 51 ? 'majority'
        : t < 57 ? 'wide' : 'noisy-computation', camera: horizontal(camera), wires: [], gates: [], terminals: [], slabs: [], bundles: [],
      inputPort: [0, -1.35, -2.7], outputPort: [0, rowY(3, inserted) + 1.48 + 3 * inserted, -2.7],
      highlights: [], cycle: waveIndex, copies, inserted, focusWeight, wiringMix, probability: run.probability,
      rawErrors: run.rawErrors, restoredErrors: run.restoredErrors, decodedErrors: run.decodedErrors,
      selectedBundle: { ...focus, raw: trace.layers[focus.layer].raw[focus.signal], restored: trace.layers[focus.layer].restored[focus.signal] },
      selectedBundles: focus.signals.map(signal => ({ layer: focus.layer, signal,
        raw: trace.layers[focus.layer].raw[signal], restored: trace.layers[focus.layer].restored[signal] })),
    };
    const scope = (layer, signal) => mix(1, layer === focus.layer && signal === focus.signal ? 1 : 0, focusWeight);
    const addWire = (points, bit, progress, opacity = 1, detail = {}) => frame.wires.push({ points, bit, progress: clamp(progress), opacity, ...detail });
    const gateSpec = (type, x, y, z, opacity, bit = null, flash = 0) => frame.gates.push({ type, x, y, z, opacity, bit, flash });
    const bitAt = (layer, signal, replica) => t >= 57 ? (layer < 0 ? run.input[signal] : run.layers[layer].restored[signal][replica]) : ideal[layer + 1][signal];

    for (let replica = 0; replica < copies; replica++) {
      const z = positionZ(replica);
      for (let signal = 0; signal < DEFAULT_INPUT.length; signal++) {
        const lit = t >= 3 && t < 14 ? cleanFront + 0.7 : t >= 57 ? liveFront + 0.7 : 0;
        const x = positionX(signal, 8);
        frame.terminals.push({ x, y: -1.35, z, bit: lit > 0 ? (t >= 57 ? run.input[signal] : DEFAULT_INPUT[signal]) : null, opacity: scope(-1, signal) });
        addWire([[x, -1.35, z], [x, -0.75, z]], t >= 57 ? run.input[signal] : DEFAULT_INPUT[signal], lit, scope(-1, signal));
      }
      for (let layer = 0; layer < CIRCUIT.length; layer++) {
        const y = rowY(layer, inserted), previousY = layer ? rowY(layer - 1, inserted) + 0.53 + 3 * inserted : -0.75;
        const previousWidth = layer ? CIRCUIT[layer - 1].length : 8;
        const front = t >= 57 ? liveFront : cleanFront;
        const isPlaying = (t >= 3 && t < 14) || t >= 57;
        const routeProgress = isPlaying ? front - layer : 0;
        const rawProgress = isPlaying ? front - layer - 0.34 : 0;
        CIRCUIT[layer].forEach((gate, signal) => {
          const x = positionX(signal, CIRCUIT[layer].length), opacity = scope(layer, signal);
          const demonstration = focused && layer === focus.layer && signal === focus.signal;
          const demoRoute = (t - 39) / 1.8;
          const computeProgress = demonstration ? demoRoute : routeProgress;
          const raw = demonstration ? trace.layers[layer].raw[signal][replica]
            : t >= 57 ? run.layers[layer].raw[signal][replica] : ideal[layer + 1][signal];
          for (let pin = 0; pin < gate.inputs.length; pin++) {
            const source = gate.inputs[pin], sx = positionX(source, previousWidth), px = x + (gate.inputs.length === 1 ? 0 : (pin - 0.5) * 0.22);
            addWire([[sx, previousY, z], [sx, previousY + (y - previousY) * 0.3, z], [px, y - 0.72, z], [px, y - 0.24, z]],
              demonstration ? trace.layers[layer].before[source][replica] : bitAt(layer - 1, source, replica),
              computeProgress / 0.35, opacity, { layer, signal, replica, role: 'compute-input' });
          }
          const faultyGate = demonstration ? trace.layers[layer].computeFaults[signal][replica]
            : t >= 57 && run.layers[layer].computeFaults[signal][replica];
          if (gate.type !== 'PASS') gateSpec(gate.type, x, y, z, opacity, computeProgress > 0.35 ? raw : null,
            faultyGate ? Math.max(0, 1 - Math.abs(computeProgress - 0.39) / 0.11) : 0);
          else addWire([[x, y - 0.24, z], [x, y + 0.26, z]], raw, computeProgress / 0.36, opacity);
          addWire([[x, y + 0.27, z], [x, y + 0.53, z]], raw,
            demonstration ? (demoRoute - 0.34) / 0.16 : rawProgress / 0.16, opacity,
            { layer, signal, replica, role: 'compute-output' });
          if (inserted > 0.001) {
            const correctionRaw = demonstration ? trace.layers[layer].raw[signal] : t >= 57 ? run.layers[layer].raw[signal] : null;
            const shuffled = demonstration ? clamp((t - 41) / 2.7) : isPlaying ? clamp((front - layer - 0.5) / 0.25) : 0;
            const voted = demonstration ? t >= 44 : isPlaying && front - layer > 0.78;
            const output = demonstration ? trace.layers[layer].restored[signal][replica] : run.layers[layer].restored[signal][replica];
            const majorityY = y + 0.53 + 2.45 * inserted;
            for (let pin = 0; pin < 3; pin++) {
              const source = wiring[layer][signal][replica][pin], sz = mix(z, positionZ(source), wiringMix), px = x + (pin - 1) * 0.16;
              const points = Array.from({ length: 11 }, (_, i) => {
                const u = i / 10, v = ease((u - 0.12) / 0.76);
                return [mix(x, px, ease(u)) + Math.sin(Math.PI * u) * (source - replica) * 0.025 * wiringMix,
                  mix(y + 0.53, majorityY - 0.27, u), mix(sz, z, v)];
              });
              addWire(points, correctionRaw?.[source] ?? null, shuffled, opacity * inserted,
                { layer, signal, replica, sourceReplica: source, role: 'shuffle' });
            }
            gateSpec('MAJ', x, majorityY, z, opacity * inserted, voted ? output : null);
            addWire([[x, majorityY + 0.26, z], [x, y + 0.53 + 3 * inserted, z]], output,
              voted ? demonstration ? (t - 44) / 0.8 : (front - layer - 0.78) / 0.14 : 0, opacity * inserted,
              { layer, signal, replica, role: 'restored-output' });
            if (demonstration) frame.terminals.push({ x, y: y + 0.53, z, bit: demoRoute >= 0.5 ? correctionRaw[replica] : null, opacity: 1 });
          }
        });
      }
      for (let signal = 0; signal < 10; signal++) {
        const x = positionX(signal, 10), start = rowY(3, inserted) + 0.53 + 3 * inserted, end = start + 0.95;
        const progress = t >= 57 ? (liveFront - 3.9) / 0.3 : t >= 3 && t < 14 ? (cleanFront - 3.5) / 0.4 : 0;
        const bit = t >= 57 ? run.layers[3].restored[signal][replica] : ideal[4][signal];
        addWire([[x, start, z], [x, end, z]], bit, progress, scope(3, signal));
        frame.terminals.push({ x, y: end, z, bit: progress >= 1 ? bit : null, opacity: scope(3, signal) });
      }
    }
    if (inserted > 0.01) for (let layer = 0; layer < 4; layer++) {
      const y = rowY(layer, inserted);
      frame.slabs.push({ x: 0, y, z: -2.7, sx: 11.6, sy: 0.8, sz: 6.15, kind: 'compute', opacity: inserted * (1 - focusWeight) });
      frame.slabs.push({ x: 0, y: y + 0.53 + 1.72 * inserted, z: -2.7, sx: 11.6, sy: 2.55 * inserted, sz: 6.15,
        kind: 'restore', opacity: inserted * (1 - focusWeight) });
    }
    // Each sleeve spans only the six physical copies of one logical signal.
    // Its colour is a display of the actual bundle majority, never feedback.
    const bundleOpacity = ease((t - 29) / 3) * (1 - focusWeight);
    if (bundleOpacity > 0) {
      const inputProgress = t >= 57 ? clamp(liveFront + 0.7) : 0;
      const outputProgress = t >= 57 ? clamp((liveFront - 3.9) / 0.3) : 0;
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
      });
    }
    frame.highlightedGates = frame.gates.filter(gate => gate.flash > 0.01).length;
    return frame;
  }
  return { id: 'von-neumann', title: 'Von Neumann · multiplexage', duration: 100, fps: 60,
    chapters: multiplexingChapters, sample, metadata: { rule: null, copies: COPIES, probability: trace.probability, seed: trace.seed, focus },
    scientific: { circuit: CIRCUIT, wiring, demonstration: trace, runs } };
}
