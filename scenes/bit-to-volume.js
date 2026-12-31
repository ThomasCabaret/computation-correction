import { createRandom, neighborhood } from '../simulation.js';
import { VolumeSimulation, calculateVolume, ecaStep } from '../volume-simulation.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const pose = (target, offset, height, centerX = 0.5) => ({ target, position: target.map((v, i) => v + offset[i]), height, centerX });
function blendPose(a, b, t) {
  return { target: lerp3(a.target, b.target, t), position: lerp3(a.position, b.position, t),
    height: mix(a.height, b.height, t), centerX: mix(a.centerX, b.centerX, t) };
}

const OPENING = {
  rules: 1.5, example: 3.2, match: 4.25, result: 5.65, firstRow: 7.3, fullWall: 13.5,
  rewind: 15, turn: 17, extrusion: 18, volume: 24, isolate: 27, zoom: 31, slice: 36,
};
const CLEAN_PASS = 37;
const FAULTY_PASS = 59.5;
const PASS = {
  reveal: .75, fade: 1.25, travel: 2.3, detail: 4.3, result: 7, turnBack: 9.2, showSlice: 11.2,
  slice: 13, defect: 13.55, vote: 14.6, repair: 17.25,
};
const NEIGHBOR_PASS = 82;
const WRONG_INPUT = 5.65;
const APPLIED_RULE = WRONG_INPUT + 1;
const NEIGHBOR_WRITE = 8.5;
const RETURN = 94;
const LIVE = 99;
const DECODE = 109;
const DECODE_PAUSE = DECODE + 1.08;
const PAUSE_DURATION = 1;
const LINE_PAUSE = 120;
const LINE_NEIGHBORS = LINE_PAUSE + 2.7;
const LINE_PAUSE_DURATION = 6;
const LINE_RESUME = LINE_PAUSE + LINE_PAUSE_DURATION;
const CONCLUSION = 128;
const LIVE_CYCLES = 88;
const HOLD = LIVE + LIVE_CYCLES / 2 + PAUSE_DURATION;
const END = HOLD + LINE_PAUSE_DURATION + 4;

export const chapters = [
  [0, 'Deux états'], [OPENING.rules, 'Règle 54'], [OPENING.example, 'Un exemple de transition'],
  [OPENING.result, 'Une cellule de la génération 1'], [OPENING.firstRow, 'Le mur du calcul'],
  [OPENING.rewind, 'Retour à la rangée'], [OPENING.turn, 'Des pixels aux voxels'],
  [OPENING.extrusion, 'Du bit à la mémoire'], [OPENING.isolate, 'Une tranche dans le volume'],
  [OPENING.slice, 'La mémoire de Toom'], [CLEAN_PASS, '1 · Calcul entre tranches'],
  [CLEAN_PASS + PASS.vote, '2 · Correction de Toom'], [FAULTY_PASS, '3 · Défaillance du calcul'],
  [FAULTY_PASS + PASS.vote, '4 · Défaillance de la correction'],
  [NEIGHBOR_PASS, '5 · Calcul à partir d’un voisin erroné'],
  [RETURN, 'Retour au volume'], [LIVE, 'Le volume en fonctionnement'],
  [DECODE, 'Les générations décodées'], [DECODE_PAUSE, 'Des tranches aux états décodés'],
  [DECODE_PAUSE + PAUSE_DURATION, 'Reprise du défilement'], [LINE_PAUSE, 'Une ligne de calcul'],
  [LINE_NEIGHBORS, 'Trois lignes reliées par Toom'], [LINE_RESUME, 'Reprise du calcul'],
  [CONCLUSION + LINE_PAUSE_DURATION, 'Seuil et durée de vie'], [HOLD + LINE_PAUSE_DURATION, 'Dernier état'],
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
  const area = L * L, localTarget = 3 * L + 3, target = selected * area + localTarget;
  const toomLocals = neighborhood(localTarget, L);
  const toomInputs = toomLocals.map(i => selected * area + i);
  const calculationInputs = [target - area, target, target + area];

  // Both takes start with the same triplet. The faulty write creates the same
  // isolated defect as the one introduced to demonstrate the successful vote.
  const { calculated, referenceAfter } = model.step(0);
  const defect = calculated.slice();
  defect[target] ^= 1;
  model.state = defect;
  const { corrected } = model.step(0, false);
  const wrongNeighbor = calculationInputs[2];
  const wrongInput = initial.slice();
  wrongInput[wrongNeighbor] ^= 1;
  const wrongCalculated = calculateVolume(wrongInput, K, area, rule);
  model.state = wrongCalculated;
  const noiseSeed = model.seed;
  model.random = createRandom(noiseSeed);
  const decoded = [model.decode()];
  const traces = Array.from({ length: LIVE_CYCLES }, () => {
    const trace = model.step(probability);
    decoded.push(model.history.at(-1).decoded);
    return trace;
  });
  const wall = [initialReference];
  for (let i = 0; i < 24; i++) wall.push(ecaStep(wall.at(-1), rule));

  // New rows and columns extend away from a fixed corner.
  const origin = [0, -(L - 1) * S / 2, -(L - 1) * S / 2];
  const cells = Array.from({ length: initial.length }, (_, index) => {
    const plane = Math.floor(index / area), local = index % area;
    return { index, plane, x: (plane - (K - 1) / 2) * S,
      y: -Math.floor(local / L) * S, z: (local % L - (L - 1)) * S };
  });
  const targetCell = cells[target];
  const selectedX = targetCell.x;
  const focusPoint = [selectedX, targetCell.y, targetCell.z];
  const pixelPose = pose([0, -7.45, 0], [0, 0, 40], 20.4, 1 / 3);
  const rowPose = pose([0, 0, 0], [8, 7, 36], 15.8);
  const wide = pose(origin, [22, 13, 26], 15.8);
  const memoryPose = pose([selectedX, origin[1], origin[2]], [15, 3.2, 4.5], 7.4);
  const computePose = pose(focusPoint, [4.5, 3.8, 11], 4.4, 1 / 3);
  const volumePose = pose([0, -2.35, -1.2], [20, 15, 29], 16.3);
  const carpetPose = pose([0, -3.1, 2.5], [19, 22, 28], 21.6);
  const conclusionPose = pose(carpetPose.target, [19, 22, 28], 27, .34);
  const transition = code => ({ code, inputs: [(code >> 2) & 1, (code >> 1) & 1, code & 1], output: (rule >> code) & 1 });
  const transitionExamples = [0, 1, 3, 4].map(transition);
  const exampleRule = transition(1);
  const ruleFrom = state => transition(calculationInputs.reduce((code, index) => 2 * code + state[index], 0));
  const expectedRule = ruleFrom(initial), appliedRule = ruleFrom(wrongInput);

  function box(cell, bit, kind = 'solid', error = false) { return { ...cell, bit, kind, error, sx: S, sy: S, sz: S }; }
  function marker(index, color = 'yellow') {
    return { ...cells[index], sx: S, sy: S, sz: S, color };
  }
  function getCamera(t, passTime) {
    if (t < OPENING.turn) return pixelPose;
    if (t < OPENING.extrusion) return blendPose(pixelPose, rowPose, ease(t - OPENING.turn));
    if (t < 21.2) return blendPose(rowPose, wide, ease((t - OPENING.extrusion) / 3.2));
    if (t < OPENING.zoom) return wide;
    if (t < OPENING.slice) return blendPose(wide, memoryPose, ease((t - OPENING.zoom) / 5));
    if (t < NEIGHBOR_PASS) {
      if (passTime < PASS.turnBack) return blendPose(memoryPose, computePose, ease((passTime - PASS.travel) / (PASS.detail - PASS.travel)));
      return blendPose(computePose, memoryPose, ease((passTime - PASS.turnBack) / (PASS.showSlice - PASS.turnBack)));
    }
    if (t < RETURN) return blendPose(memoryPose, computePose, ease((passTime - PASS.travel) / (PASS.detail - PASS.travel)));
    if (t < LIVE) return blendPose(computePose, volumePose, ease((t - RETURN) / (LIVE - RETURN)));
    if (t < CONCLUSION) return blendPose(volumePose, carpetPose, ease((t - (DECODE - 2)) / 3));
    return blendPose(carpetPose, conclusionPose, ease((t - CONCLUSION) / 3));
  }

  function pixel(row, x) {
    return box({ x: (x - (K - 1) / 2) * S, y: -row * S, z: 0 }, wall[row][x]);
  }

  function showWall(frame, t) {
    let rows = 0;
    if (t >= OPENING.firstRow) {
      rows = 1 + Math.floor(23 * ease((t - OPENING.firstRow) / (OPENING.fullWall - OPENING.firstRow)) + 1e-9);
    }
    if (t >= OPENING.rewind) rows = Math.floor(24 * (1 - ease((t - OPENING.rewind) / 2)) + 1e-9);
    for (let row = 0; row <= rows; row++) for (let x = 0; x < K; x++) frame.voxels.push(pixel(row, x));
    const singleResult = t >= OPENING.result && t < OPENING.firstRow;
    if (singleResult) frame.voxels.push(pixel(1, selected));
    if (t < OPENING.turn) {
      const active = t >= OPENING.example && t < OPENING.firstRow;
      frame.rulePanel2d = { rule, transitions: transitionExamples, activeCode: active ? exampleRule.code : null,
        opacity: 1 - ease((t - 16.15) / .85), rulesOpacity: ease((t - OPENING.rules) / .7) };
      if (active && t >= OPENING.match) {
        frame.wallCue = { inputs: [selected - 1, selected, selected + 1].map(x => pixel(0, x)),
          result: singleResult ? pixel(1, selected) : null,
          lensOpacity: ease((t - 5.05) / .55) * (1 - ease((t - 6.62) / .62)) };
      }
    }
    if (t >= OPENING.rewind) frame.phase = 'rewind';
    else if (singleResult) frame.phase = 'wall-example-result';
    else if (t >= OPENING.firstRow) frame.phase = 'wall';
    else frame.phase = t >= OPENING.example ? 'wall-example' : 'wall-initial';
    frame.axis = null;
    return frame;
  }

  function showPass(frame, clock, faulty) {
    if (clock < 0) return { state: initial, reference: initialReference };
    const inTriplet = clock < PASS.slice;
    const written = clock >= PASS.result;
    if (written) frame.cycle = 1;

    if (inTriplet) {
      frame.phase = written ? faulty ? 'calculation-failed' : 'calculated' : 'calculation-inputs';
      if (!written && clock >= PASS.reveal) {
        for (const index of calculationInputs) if (index !== target) frame.highlights.push(marker(index));
      }
      frame.highlights.push(marker(target, written && faulty ? 'orange' : 'green'));
      if (clock >= PASS.travel && clock < PASS.turnBack + .5) {
        frame.rulePanel3d = { ...exampleRule, opacity: ease((clock - PASS.detail) / .8) * (1 - ease((clock - PASS.turnBack) / .5)) };
      }
      if (faulty && written && clock < PASS.turnBack) frame.failedUpdate = focusPoint;
      return { state: !written ? initial : faulty ? defect : calculated, reference: written ? referenceAfter : initialReference };
    }

    if (clock < PASS.vote) {
      const disturbed = faulty || clock >= PASS.defect;
      frame.phase = disturbed ? 'correction-defect' : 'correction-ready';
      if (disturbed) frame.highlights.push(marker(target, 'orange'));
      return { state: disturbed ? defect : calculated, reference: referenceAfter };
    }
    const voted = clock >= PASS.repair;
    frame.phase = voted ? faulty ? 'correction-failed' : 'corrected' : 'correction-inputs';
    if (!voted) {
      for (const index of toomInputs) frame.highlights.push(marker(index));
      const faceX = selectedX + S * .67;
      for (const index of toomInputs.slice(1)) {
        const c = cells[index];
        frame.arrows.push({ from: [faceX, c.y, c.z], to: [faceX, targetCell.y, targetCell.z], color: 'yellow', trim: .18 });
      }
    }
    frame.highlights.push(marker(target, voted && faulty ? 'orange' : 'green'));
    if (voted && faulty) frame.failedUpdate = focusPoint;
    return { state: voted && !faulty ? corrected : defect, reference: referenceAfter };
  }

  function showWrongNeighbor(frame, clock) {
    const wrong = clock >= WRONG_INPUT;
    const written = clock >= NEIGHBOR_WRITE;
    frame.phase = written ? 'wrong-neighbor-result' : wrong ? 'wrong-neighbor-input' : 'neighbor-comparison';
    frame.cycle = Number(written);
    const visibleInputs = clock < PASS.reveal ? [target] : calculationInputs;
    for (const index of visibleInputs) {
      const error = (wrong && index === wrongNeighbor) || (written && index === target);
      frame.highlights.push(marker(index, error ? 'orange' : index === target ? 'green' : 'yellow'));
    }
    if (clock >= PASS.detail) {
      const fade = 1 - ease(clock - (RETURN - NEIGHBOR_PASS - 1));
      frame.rulePanel3d = {
        ...expectedRule, opacity: ease((clock - PASS.detail) / .55) * fade, comparison: true,
        applied: clock >= APPLIED_RULE ? { ...appliedRule, opacity: fade } : null,
      };
    }
    if (wrong && !written) frame.failedUpdate = [cells[wrongNeighbor].x, targetCell.y, targetCell.z];
    return { state: written ? wrongCalculated : wrong ? wrongInput : initial, reference: written ? referenceAfter : initialReference };
  }

  function showDecodedCarpet(t) {
    const progress = (t - LIVE) * 2 + .22;
    const last = Math.min(LIVE_CYCLES, Math.floor(progress));
    const slide = ease((progress - last) / .36);
    const first = Math.max((DECODE - LIVE) * 2, last - 14);
    const rows = decoded.slice(first, last + 1).map((bits, i) => {
      const age = last - (first + i);
      return { bits, generation: first + i + 1, z: 2.85 + S * (age + slide - 1),
        opacity: 1 - ease((age + slide - 11) / 4) };
    });
    return { rows, pitch: S, y: -(L - .5) * S, opacity: ease((t - DECODE) / .95) };
  }

  function showDecodingArrows(frame) {
    const { rows, y } = frame.decodedCarpet;
    const newest = rows.at(-1);
    for (const [plane, bit] of newest.bits.entries()) {
      if (bit !== 1) continue;
      const { x } = cells[plane * area];
      frame.arrows.push({ from: [x, y + .05, S / 2 + .12], to: [x, y + .05, newest.z - S / 2],
        color: 'one', decoding: true });
    }
  }

  function sample(seconds) {
    const time = clamp(seconds, 0, END);
    const t = time - clamp(time - LINE_PAUSE, 0, LINE_PAUSE_DURATION);
    const chapter = chapters.findLast(c => c.time <= time);
    const lineHold = time >= LINE_PAUSE && time < LINE_RESUME;
    const neighborsVisible = lineHold && time >= LINE_NEIGHBORS;
    const neighborPass = t >= NEIGHBOR_PASS;
    const faulty = t >= FAULTY_PASS;
    const clock = t - (neighborPass ? NEIGHBOR_PASS : faulty ? FAULTY_PASS : CLEAN_PASS);
    const frame = { time, chapter: chapter.title, camera: getCamera(t, clock), voxels: [],
      highlights: [], labels: [], arrows: [], bounds: [], contextOpacity: .028, edgeOpacity: .55,
      nearOpacity: .975, fadeOpacity: 0,
      title: '', subtitle: '', equation: '', errorStyle: 'outline', cycle: 0, phase: 'initial', selectedPlane: selected,
      errorEdgeScope: t >= OPENING.zoom && t < RETURN ? 'selected' : 'all',
      axis: { from: [-K * S / 2, origin[1] - 3.7, origin[2] + 3.15], to: [K * S / 2, origin[1] - 3.7, origin[2] + 3.15] } };
    if (t < OPENING.extrusion) return showWall(frame, t);
    if (t < OPENING.volume) {
      const cross = Math.min(L, 1 + Math.floor((t - OPENING.extrusion) / .4 + 1e-9));
      for (let x = 0; x < K; x++) for (let row = 0; row < cross; row++) for (let col = 0; col < cross; col++) {
        frame.voxels.push(box({ x: (x - (K - 1) / 2) * S, y: -row * S, z: -col * S }, initialReference[x]));
      }
      frame.crossSection = cross;
      frame.phase = 'extrusion';
      frame.axis.from[1] = -S * cross - .66; frame.axis.to[1] = -S * cross - .66;
      frame.axis.from[2] = .77; frame.axis.to[2] = .77;
      return frame;
    }

    let state = initial, reference = initialReference;
    if (t >= CLEAN_PASS && t < NEIGHBOR_PASS) ({ state, reference } = showPass(frame, clock, faulty));
    if (neighborPass && t < RETURN) ({ state, reference } = showWrongNeighbor(frame, clock));
    if (t >= RETURN && t < LIVE) {
      state = wrongCalculated;
      reference = referenceAfter;
      frame.phase = 'return';
      frame.cycle = 1;
    }
    const liveTime = t - clamp(t - DECODE_PAUSE, 0, PAUSE_DURATION);
    if (t >= LIVE && t < HOLD) {
      const progress = (liveTime - LIVE) * 2, index = Math.floor(progress), fraction = progress % 1;
      const trace = traces[index];
      state = fraction < .3 ? trace.before : fraction < .52 ? trace.corrected : fraction < .78 ? trace.calculated : trace.after;
      reference = fraction < .52 ? trace.referenceBefore : trace.referenceAfter;
      frame.phase = fraction < .3 ? 'live-before' : fraction < .52 ? 'live-correction' : fraction < .78 ? 'live-calculation' : 'live-noise';
      frame.cycle = 1 + index + Number(fraction >= .52); frame.errorStyle = 'fill';
    }
    if (t >= HOLD) {
      state = traces.at(-1).after; reference = traces.at(-1).referenceAfter;
      frame.cycle = LIVE_CYCLES + 1; frame.phase = 'final'; frame.errorStyle = 'fill';
    }
    if (t >= DECODE) frame.decodedCarpet = showDecodedCarpet(liveTime);
    if (t >= DECODE_PAUSE && t < DECODE_PAUSE + PAUSE_DURATION) {
      frame.phase = 'decoding-hold';
      showDecodingArrows(frame);
    }
    if (t >= CONCLUSION + 3) {
      const elapsed = t - (CONCLUSION + 3);
      frame.reliabilityPanel = {
        gauge: ease(elapsed / .8),
        point: ease((elapsed - 1.45) / .55),
        chart: ease((elapsed - 2.6) / .7),
        curve: ease((elapsed - 3.35) / 4.25),
      };
    }

    const closeSlice = t >= OPENING.zoom && t < RETURN;
    const preview = clock >= 0 && clock < PASS.fade;
    const fadeOut = clock >= PASS.fade && clock < PASS.travel;
    const fadeIn = !neighborPass && clock >= PASS.showSlice && clock < PASS.slice;
    const isolated = closeSlice && clock >= PASS.travel && (neighborPass || clock < PASS.showSlice);
    const sliceVisibility = fadeOut ? 1 - ease((clock - PASS.fade) / (PASS.travel - PASS.fade))
      : fadeIn ? ease((clock - PASS.showSlice) / (PASS.slice - PASS.showSlice)) : Number(!isolated);
    if (t >= OPENING.isolate && t < OPENING.zoom) frame.contextOpacity = mix(1, .028, ease((t - OPENING.isolate) / 4));
    if (closeSlice) frame.contextOpacity = mix(.028, .003, ease((t - OPENING.zoom) / 5));
    if (isolated) frame.contextOpacity = .0015;
    if (t >= RETURN) frame.contextOpacity = mix(.0015, .108, ease((t - RETURN) / (LIVE - RETURN)));
    if (t >= OPENING.zoom && t < OPENING.zoom + 1) frame.nearOpacity = mix(1, .975, ease(t - OPENING.zoom));
    frame.fadeOpacity = mix(.0015, frame.nearOpacity, sliceVisibility);
    if (t >= RETURN) frame.fadeOpacity = .975 * (1 - ease((t - RETURN) / (LIVE - RETURN)));
    if (lineHold) {
      frame.phase = neighborsVisible ? 'parallel-lines-hold' : 'single-line-hold';
      frame.contextOpacity = .028;
      if (neighborsVisible) frame.fadeOpacity = .68;
      frame.errorStyle = 'none';
    }
    // Both replays return to the same starting state through a short fade.
    const nextPass = faulty ? NEIGHBOR_PASS : FAULTY_PASS;
    const resetAt = nextPass - .85;
    if (t > nextPass - 1.7 && t < nextPass) {
      const opacity = ease(Math.abs(t - resetAt) / .85);
      if (t >= resetAt) { state = initial; reference = initialReference; frame.cycle = 0; }
      frame.nearOpacity *= opacity;
      frame.errorEdgeScope = 'none';
      frame.highlights = [];
      frame.failedUpdate = null;
      frame.phase = 'reset';
    }
    // Keep the side operands visible as read until the camera is back on the full slice.
    const holdInputs = neighborPass ? t < LIVE && clock >= NEIGHBOR_WRITE : clock >= PASS.result && clock < PASS.slice;
    for (const cell of cells) {
      let kind = t < OPENING.isolate || cell.plane === selected ? 'solid' : 'glass';
      const onBar = calculationInputs.includes(cell.index);
      if (closeSlice) {
        if (preview) {
          if (cell.index === target || onBar && clock >= PASS.reveal) kind = 'near';
          else if (cell.plane === selected) kind = 'fade';
        } else if (isolated || fadeIn || fadeOut) {
          kind = onBar ? 'near' : cell.plane === selected && !isolated ? 'fade' : 'glass';
        } else if (cell.plane === selected) kind = 'near';
      }
      if (t >= RETURN) kind = t < LIVE && onBar ? 'fade' : 'glass';
      if (lineHold) {
        const role = toomLocals.indexOf(cell.index % area);
        if (role === 0 || (neighborsVisible && role > 0)) {
          kind = role === 0 ? 'solid' : 'fade';
          frame.highlights.push(marker(cell.index, role === 0 ? 'green' : 'yellow'));
        }
      }
      const showOperand = holdInputs && onBar && cell.index !== target;
      const bit = showOperand ? (neighborPass ? wrongInput : initial)[cell.index] : state[cell.index];
      frame.voxels.push(box(cell, bit, kind, !showOperand && bit !== reference[cell.plane]));
    }
    if (!closeSlice) frame.bounds.push({ x: 0, y: origin[1], z: origin[2], sx: K * S, sy: L * S, sz: L * S, color: 'muted' });
    if (closeSlice) frame.axis = null;
    frame.state = state; frame.reference = reference;
    return frame;
  }

  return { id: 'du-bit-au-volume', title: 'Du bit au volume', duration: END, fps: 60, chapters, sample,
    metadata: { length: K, size: L, rule, probability, noiseSeed, selected, target, toomInputs, calculationInputs },
    scientific: { initial, initialReference, calculated, defect, corrected, referenceAfter, wrongInput, wrongCalculated, traces, wall, decoded } };
}
