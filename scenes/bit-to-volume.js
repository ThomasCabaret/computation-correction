import { createRandom, neighborhood } from '../simulation.js';
import { VolumeSimulation, ecaStep } from '../volume-simulation.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const pose = (target, offset, height) => ({ target, position: target.map((v, i) => v + offset[i]), height });
function blendPose(a, b, t) { return { target: lerp3(a.target, b.target, t), position: lerp3(a.position, b.position, t), height: mix(a.height, b.height, t) }; }

export const chapters = [
  [0, 'La rangée'], [2, 'Le mur du calcul'], [15, 'Retour à la rangée'],
  [18, 'Du bit à la mémoire'], [27, 'Une tranche dans le volume'], [36, 'La mémoire de Toom'],
  [41, '1 · Correction locale'], [48, '2 · Calcul entre tranches'], [56, '3 · Perturbation'],
  [61, 'Retour au volume'], [66, 'Le calcul protégé'], [96, 'Dernier état'],
].map(([time, title]) => ({ time, title }));

export function createBitToVolumeScene() {
  const K = 32, L = 8, S = 0.68, rule = 54, probability = 0.015;
  const model = new VolumeSimulation({ length: K, size: L, rule });
  const initial = model.state.slice(), initialReference = model.reference.slice();
  const candidates = Array.from({ length: K }, (_, i) => i)
    .filter(x => x > 4 && x < K - 4 && initialReference[x - 1] === 0 && initialReference[x] === 0 && initialReference[x + 1] === 1)
    .sort((a, b) => Math.abs(a - K / 2) - Math.abs(b - K / 2));
  const selected = candidates[0];
  if (selected === undefined) throw new Error('Le départ doit contenir un exemple 001.');
  const localTarget = 3 * L + 3, target = selected * L * L + localTarget;
  const toomInputs = neighborhood(localTarget, L).map(i => selected * L * L + i);
  const calculationInputs = [target - L * L, target, target + L * L];
  const injected = initial.slice(); injected[target] = 1;

  // Choose a fixed random seed that visibly perturbs the demonstration voxel.
  // This is a genuine Bernoulli noise realization, reused unchanged on every replay.
  let noiseSeed = 1;
  for (; noiseSeed < 10000; noiseSeed++) {
    const random = createRandom(noiseSeed);
    let value;
    for (let i = 0; i <= target; i++) value = random();
    if (value < probability) break;
  }
  model.state = injected.slice(); model.random = createRandom(noiseSeed);
  const traces = [model.step(probability)];
  for (let i = 0; i < 60; i++) traces.push(model.step(probability));
  const example = traces[0];
  const wall = [initialReference];
  for (let i = 0; i < 24; i++) wall.push(ecaStep(wall.at(-1), rule));

  const cells = Array.from({ length: initial.length }, (_, index) => {
    const plane = Math.floor(index / (L * L)), local = index % (L * L);
    return { index, plane, x: (plane - (K - 1) / 2) * S,
      y: ((L - 1) / 2 - Math.floor(local / L)) * S, z: (local % L - (L - 1) / 2) * S };
  });
  const targetCell = cells[target];
  const selectedX = targetCell.x;
  const focusPoint = [selectedX, targetCell.y, targetCell.z];
  const wide = pose([0, 0, 0], [22, 13, 26], 15.8);
  const memoryPose = pose([selectedX, 0, 0], [15, 3.2, 4.5], 7.4);
  const computePose = pose(focusPoint, [4.5, 3.8, 11], 4.4);
  const noisePose = pose([selectedX, 0, 0], [15, 3.2, 4.5], 7.4);

  function box(cell, bit, kind = 'solid', error = false) { return { ...cell, bit, kind, error, sx: S, sy: S, sz: S }; }
  function marker(index, color = 'yellow', scale = 1.055) {
    const cell = cells[index]; return { ...cell, sx: S * scale, sy: S * scale, sz: S * scale, color };
  }
  function getCamera(t, depth) {
    const wallPose = pose([0, -depth * S / 2, 0], [8, 7, 36], Math.max(15.8, depth * S + 5.2));
    if (t < 18) return wallPose;
    if (t < 24) return blendPose(pose([0, 0, 0], [8, 7, 36], 15.8), wide, ease((t - 18) / 6));
    if (t < 31) return wide;
    if (t < 36) return blendPose(wide, memoryPose, ease((t - 31) / 5));
    if (t < 48) return memoryPose;
    if (t < 50) return blendPose(memoryPose, computePose, ease((t - 48) / 2));
    if (t < 56) return computePose;
    if (t < 58) return blendPose(computePose, noisePose, ease((t - 56) / 2));
    if (t < 61) return noisePose;
    if (t < 66) return blendPose(noisePose, wide, ease((t - 61) / 5));
    const orbit = [
      [66, wide], [76, pose([0, 0, 0], [18, 15, 29], 14.8)],
      [86, pose([0, 0, 0], [23, 10, 25], 15.5)], [96, wide], [100, wide],
    ];
    const next = orbit.findIndex(([when]) => when > t);
    if (next < 1) return wide;
    const [ta, a] = orbit[next - 1], [tb, b] = orbit[next];
    return blendPose(a, b, ease((t - ta) / (tb - ta)));
  }

  function sample(seconds) {
    const t = clamp(seconds, 0, 100);
    const chapter = chapters.filter(c => c.time <= t).at(-1);
    const depth = t < 2 ? 0 : t < 13 ? 24 * ease((t - 2) / 11) : t < 15 ? 24 : t < 18 ? 24 * (1 - ease((t - 15) / 3)) : 0;
    const frame = { time: t, chapter: chapter.title, camera: getCamera(t, depth), voxels: [],
      highlights: [], labels: [], arrows: [], bounds: [], contextOpacity: 0.028, edgeOpacity: 0.55,
      nearOpacity: 0.975, fadeOpacity: 0, boundaryOpacity: 0.55,
      title: '', subtitle: '', equation: '', errorStyle: 'outline', cycle: 0, phase: 'initial', selectedPlane: selected,
      errorEdgeScope: t >= 31 && t < 66 ? 'selected' : 'all',
      axis: { from: [-K * S / 2, -3.7, 3.15], to: [K * S / 2, -3.7, 3.15] } };
    if (t < 18) {
      const wholeRows = Math.floor(depth + 1e-9);
      for (let row = 0; row <= wholeRows; row++) {
        for (let x = 0; x < K; x++) frame.voxels.push({ x: (x - (K - 1) / 2) * S,
          y: -row * S, z: 0, sx: S, sy: S, sz: S,
          bit: wall[row][x], kind: 'solid', error: false });
      }
      frame.phase = t < 15 ? 'wall' : 'rewind';
      frame.axis.from = [-K * S / 2, 1.25, 0]; frame.axis.to = [K * S / 2, 1.25, 0];
      if (depth > 2) frame.arrows.push({ from: [-K * S / 2 - 1, 0.4, 0], to: [-K * S / 2 - 1, -depth * S - 0.3, 0], color: 'muted' });
      return frame;
    }
    if (t < 24) {
      const cross = Math.min(L, 1 + Math.floor((t - 18) / 0.75));
      const first = Math.floor((L - cross) / 2);
      // The nested square grows by whole rows and columns. A small translation
      // centers the completed volume without ever stretching an individual voxel.
      const alignment = S / 2 * (1 - ease((t - 18) / 6));
      for (let x = 0; x < K; x++) for (let row = first; row < first + cross; row++) for (let col = first; col < first + cross; col++) {
        frame.voxels.push({ x: (x - (K - 1) / 2) * S,
          y: ((L - 1) / 2 - row) * S - alignment, z: (col - (L - 1) / 2) * S + alignment,
          sx: S, sy: S, sz: S, bit: initialReference[x], kind: 'solid', error: false });
      }
      frame.crossSection = cross;
      frame.phase = 'extrusion';
      frame.axis.from[1] = -S * cross / 2 - 1; frame.axis.to[1] = -S * cross / 2 - 1;
      frame.axis.from[2] = S * cross / 2 + 0.4; frame.axis.to[2] = S * cross / 2 + 0.4;
      return frame;
    }

    let state = initial, reference = initialReference;
    if (t >= 39 && t < 45) { state = injected; frame.phase = 'correction-inputs'; }
    if (t >= 45 && t < 53) { state = example.corrected; frame.phase = 'corrected'; }
    if (t >= 53 && t < 58.5) { state = example.calculated; reference = example.referenceAfter; frame.phase = 'calculated'; frame.cycle = 1; }
    if (t >= 58.5 && t < 66) { state = example.after; reference = example.referenceAfter; frame.phase = 'perturbed'; frame.cycle = 1; }
    if (t >= 66 && t < 96) {
      const progress = (t - 66) * 2, index = Math.floor(progress) + 1, fraction = progress % 1;
      const trace = traces[index];
      state = fraction < 0.3 ? trace.before : fraction < 0.52 ? trace.corrected : fraction < 0.78 ? trace.calculated : trace.after;
      reference = fraction < 0.52 ? trace.referenceBefore : trace.referenceAfter;
      frame.phase = fraction < 0.3 ? 'live-before' : fraction < 0.52 ? 'live-correction' : fraction < 0.78 ? 'live-calculation' : 'live-noise';
      frame.cycle = index + Number(fraction >= 0.52); frame.errorStyle = 'fill';
      if (fraction >= 0.3 && fraction < 0.68) {
        for (let i = selected * L * L; i < (selected + 1) * L * L; i++) {
          if (trace.before[i] !== trace.corrected[i]) frame.highlights.push(marker(i, 'green', 1.02));
        }
      }
    }
    if (t >= 96) { state = traces[60].after; reference = traces[60].referenceAfter; frame.cycle = 61; frame.phase = 'final'; frame.errorStyle = 'fill'; }
    const detailCalculation = t >= 48 && t < 56;
    const prepareCalculation = t >= 46 && t < 48;
    const fadeSlice = ease((t - 46.5) / 1.5);
    const closeSlice = t >= 31 && t < 66;
    if (t >= 31 && t < 32) frame.nearOpacity = mix(1, 0.975, ease(t - 31));
    if (t >= 61 && t < 66) frame.nearOpacity = mix(0.975, 1, ease((t - 61) / 5));
    if (prepareCalculation) {
      frame.fadeOpacity = t < 46.5
        ? mix(0.003, frame.nearOpacity, ease((t - 46) / 0.5))
        : mix(frame.nearOpacity, 0.0015, fadeSlice);
      frame.boundaryOpacity *= 1 - fadeSlice;
    }
    for (const cell of cells) {
      let kind = t < 27 || cell.plane === selected ? 'solid' : 'glass';
      if (closeSlice) kind = cell.plane === selected ? 'near' : 'glass';
      if (detailCalculation) kind = calculationInputs.includes(cell.index) ? 'near' : 'glass';
      if (prepareCalculation) {
        if (calculationInputs.includes(cell.index)) kind = cell.plane === selected || t >= 46.5 ? 'near' : 'fade';
        else if (cell.plane === selected && t >= 46.5) kind = 'fade';
      }
      frame.voxels.push(box(cell, state[cell.index], kind, state[cell.index] !== reference[cell.plane]));
    }
    if (t >= 27 && t < 31) frame.contextOpacity = mix(1, 0.028, ease((t - 27) / 4));
    if (t >= 31 && t < 36) frame.contextOpacity = mix(0.028, 0.003, ease((t - 31) / 5));
    if (t >= 36 && t < 61) frame.contextOpacity = detailCalculation ? 0.0015 : 0.003;
    if (t >= 61 && t < 66) frame.contextOpacity = mix(0.003, 0.028, ease((t - 61) / 5));
    if (t < 31 || t >= 66) frame.bounds.push({ x: 0, y: 0, z: 0, sx: K * S, sy: L * S, sz: L * S, color: 'muted' });
    if (t >= 31 && t < 66) frame.axis = null;
    if (t >= 27 && !detailCalculation) frame.bounds.push({ x: selectedX, y: 0, z: 0, sx: S * 1.008, sy: L * S * 1.008, sz: L * S * 1.008, color: 'green' });
    if (prepareCalculation) {
      // The three-cell bar is established while the original slice is still visible.
      for (const index of calculationInputs) frame.highlights.push(marker(index));
    }
    if (t >= 36 && t < 41) {
      frame.title = 'Une mémoire de Toom';
      if (t >= 39) { frame.subtitle = 'Un défaut isolé dans la tranche'; frame.highlights.push(marker(target, 'orange')); }
    }
    if (t >= 41 && t < 48) {
      frame.title = '1 · Correction locale'; frame.subtitle = 'Cellule, nord et est : une majorité à trois';
      frame.equation = 'maj(1, 0, 0) = 0';
      if (t < 45) {
        for (const index of toomInputs) frame.highlights.push(marker(index));
        const faceX = selectedX + S * 0.67;
        for (const index of toomInputs.slice(1)) {
          const c = cells[index]; frame.arrows.push({ from: [faceX, c.y, c.z], to: [faceX, targetCell.y, targetCell.z], color: 'yellow', trim: 0.18 });
        }
        frame.labels.push({ at: [faceX, cells[toomInputs[1]].y, cells[toomInputs[1]].z], text: 'N : 0', offset: [-55, -65], color: 'yellow' },
          { at: [faceX, cells[toomInputs[2]].y, cells[toomInputs[2]].z], text: 'E : 0', offset: [105, -15], color: 'yellow' });
      }
      frame.highlights.push(marker(target, 'green', 1.015));
      frame.labels.push({ at: [selectedX + S * 0.67, targetCell.y, targetCell.z], text: t < 45 ? 'Cellule : 1' : 'Cellule : 0', offset: [0, 110], color: 'green' });
    }
    if (t >= 48 && t < 56) {
      frame.title = '2 · Calcul entre les tranches'; frame.subtitle = 'Même position dans les tranches gauche, centrale et droite';
      frame.equation = 'Règle 54 : 001 → 1';
      if (t < 53) {
        for (const index of calculationInputs) frame.highlights.push(marker(index));
        const faceZ = targetCell.z + S * 0.7;
        for (const index of [calculationInputs[0], calculationInputs[2]]) {
          const c = cells[index]; frame.arrows.push({ from: [c.x, c.y, faceZ], to: [selectedX, targetCell.y, faceZ], color: 'yellow', trim: 0.18 });
        }
        frame.labels.push({ at: [cells[calculationInputs[0]].x, targetCell.y, faceZ], text: 'G : 0', offset: [-120, -100], color: 'yellow' },
          { at: [cells[calculationInputs[2]].x, targetCell.y, faceZ], text: 'D : 1', offset: [120, -90], color: 'yellow' });
      }
      frame.highlights.push(marker(target, 'green', 1.015));
      frame.labels.push({ at: [selectedX, targetCell.y, targetCell.z + S * 0.7], text: t < 53 ? 'C : 0' : 'Résultat : 1', offset: [0, 115], color: 'green' });
    }
    if (t >= 56 && t < 61) {
      frame.title = '3 · Perturbation'; frame.subtitle = 'Chaque voxel s’inverse indépendamment avec p = 1,5 %';
      frame.equation = t < 58.5 ? 'Après le calcul, le bruit.' : 'Un événement de bruit : 1 → 0';
      frame.highlights.push(marker(target, t < 58.5 ? 'green' : 'orange', 1.03));
      if (t >= 58.5) frame.labels.push({ at: [selectedX + S * 0.67, targetCell.y, targetCell.z], text: '1 → 0', offset: [0, 110], color: 'orange' });
    }
    frame.state = state; frame.reference = reference;
    return frame;
  }

  return { id: 'du-bit-au-volume', title: 'Du bit au volume', duration: 100, fps: 60, chapters, sample,
    metadata: { length: K, size: L, rule, probability, noiseSeed, selected, target, toomInputs, calculationInputs },
    scientific: { initial, initialReference, injected, example, traces, wall } };
}
