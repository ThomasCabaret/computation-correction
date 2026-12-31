import test from 'node:test';
import assert from 'node:assert/strict';
import { createBitToVolumeScene } from '../scenes/bit-to-volume.js';
import { VolumeSimulation, ecaStep } from '../volume-simulation.js';
import { createRandom, majorityStep } from '../simulation.js';

const scene = createBitToVolumeScene();
test('le mur représente exactement les générations de la règle 54', () => {
  const { wall } = scene.scientific;
  for (let t = 1; t < wall.length; t++) assert.deepEqual(wall[t], ecaStep(wall[t - 1], 54));
  const start = scene.sample(0), complete = scene.sample(14), rewind = scene.sample(17);
  assert.equal(start.voxels.length, 32);
  assert.equal(complete.voxels.length, 32 * 25);
  assert.equal(rewind.voxels.length, 32);
});

test('la règle mise en évidence produit d’abord la seule cellule centrale de la génération 1', () => {
  const { selected } = scene.metadata;
  const { wall } = scene.scientific;
  const rule = scene.sample(3.5);
  const inputs = scene.sample(5);
  const example = scene.sample(6);
  assert.equal(scene.sample(0).rulePanel2d.rulesOpacity, 0);
  assert.equal(rule.rulePanel2d.activeCode, 1);
  assert.equal(rule.wallCue, undefined);
  assert.deepEqual(inputs.wallCue.inputs.map(cell => cell.bit), [...wall[0].slice(selected - 1, selected + 2)]);
  assert.equal(inputs.wallCue.result, null);
  assert.equal(example.voxels.length, 33);
  assert.deepEqual(example.voxels.at(-1), example.wallCue.result);
  assert.equal(example.wallCue.result.x, example.wallCue.inputs[1].x);
  assert.equal(example.wallCue.result.bit, wall[1][selected]);
  assert.equal(example.wallCue.lensOpacity, 1);
  assert.ok(scene.sample(7.1).wallCue.lensOpacity < .25);
  assert.equal(scene.sample(7.4).voxels.length, 64);
  assert.equal(scene.sample(7.4).wallCue, undefined);
});

test('le volume répète chaque bit dans 64 voxels jointifs', () => {
  const frame = scene.sample(25);
  assert.equal(frame.voxels.length, 32 * 64);
  assert.ok(frame.voxels.every(v => v.sx === 0.68 && v.sy === 0.68 && v.sz === 0.68));
  for (const voxel of frame.voxels) assert.equal(voxel.bit, scene.scientific.initialReference[voxel.plane]);
});

test('le début reste frontal et les transitions graphiques représentent la règle 54', () => {
  for (const time of [0, 5.6, 14, 16.8]) {
    const image = scene.sample(time), { camera } = image;
    assert.equal(camera.position[0], camera.target[0]);
    assert.equal(camera.position[1], camera.target[1]);
    assert.equal(camera.centerX, 1 / 3);
    assert.equal(image.highlights.length, 0);
    assert.equal(image.axis, null);
    for (const transition of image.rulePanel2d.transitions) {
      const code = transition.inputs[0] * 4 + transition.inputs[1] * 2 + transition.inputs[2];
      assert.equal(transition.output, (54 >> code) & 1);
    }
  }
  assert.equal(scene.sample(17).voxels.length, 32);
  assert.equal(scene.sample(17).rulePanel2d, undefined);
  assert.equal(scene.sample(18).camera.centerX, 0.5);
});

test('les mémoires grandissent depuis un coin fixe, dans les deux dimensions ensemble', () => {
  let previous = new Set();
  for (let side = 1; side <= 8; side++) {
    const image = scene.sample(18 + (side - 1) * 0.4 + 0.001);
    assert.equal(image.crossSection, side);
    assert.equal(image.voxels.length, 32 * side * side);
    assert.ok(Math.abs(Math.max(...image.voxels.map(v => v.y))) < 1e-12);
    assert.ok(Math.abs(Math.max(...image.voxels.map(v => v.z))) < 1e-12);
    const current = new Set(image.voxels.map(v => `${v.x},${v.y},${v.z}`));
    for (const position of previous) assert.ok(current.has(position), 'un ancien voxel ne bouge pas');
    previous = current;
  }
  assert.deepEqual(previous, new Set(scene.sample(24).voxels.map(v => `${v.x},${v.y},${v.z}`)));
});

test('les gros plans ne portent aucun texte et le calcul retrouve sa règle en cubes', () => {
  for (let time = 18; time <= 100; time += 0.5) {
    const image = scene.sample(time);
    assert.equal(image.title + image.subtitle + image.equation, '');
    assert.equal(image.labels.length, 0);
  }
  const image = scene.sample(43);
  assert.equal(image.camera.centerX, 1 / 3);
  assert.deepEqual(image.rulePanel3d.inputs, [0, 0, 1]);
  assert.equal(image.rulePanel3d.output, 1);
  assert.equal(image.rulePanel3d.opacity, 1);
  assert.equal(scene.sample(53).rulePanel3d, undefined);
});

test('le mur et les mémoires apparaissent exclusivement par voxels entiers', () => {
  const sides = new Set();
  for (let frame = 0; frame < 24 * 60; frame++) {
    const time = frame / 60, image = scene.sample(time);
    assert.ok(image.voxels.every(v => v.sx === 0.68 && v.sy === 0.68 && v.sz === 0.68), `voxel partiel à ${time}s`);
    assert.equal(image.voxels.length % 32, image.wallCue?.result ? 1 : 0);
    if (time < 18) {
      assert.ok(image.voxels.every(v => Math.abs(v.y / 0.68 - Math.round(v.y / 0.68)) < 1e-10));
    } else {
      sides.add(image.crossSection);
      assert.equal(image.voxels.length, 32 * image.crossSection ** 2);
    }
  }
  assert.deepEqual([...sides], [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('la barre de calcul apparaît avant le fondu de la tranche et le travelling', () => {
  const { calculationInputs, target } = scene.metadata;
  for (const t of [37, 59.5, 82]) {
    const opening = scene.sample(t + .3);
    const triplet = scene.sample(t + .85);
    assert.deepEqual(opening.highlights.map(v => v.index), [target]);
    assert.equal(opening.voxels[target].kind, 'near');
    assert.equal(opening.voxels.filter(v => v.kind === 'near').length, 1);
    assert.equal(opening.voxels.filter(v => v.kind === 'fade').length, 63);
    assert.equal(opening.fadeOpacity, .975);
    assert.equal(triplet.fadeOpacity, opening.fadeOpacity);
    assert.equal(triplet.voxels.filter(v => v.kind === 'near').length, 3);
    assert.deepEqual(triplet.camera, opening.camera);
  }
  const established = scene.sample(38.3), middle = scene.sample(38.75), end = scene.sample(39.3);
  assert.ok(calculationInputs.every(index => established.highlights.some(v => v.index === index)));
  assert.ok(middle.highlights.every(v => v.sx === .68 && v.sy === .68 && v.sz === .68));
  assert.equal(established.voxels.filter(v => v.kind === 'near').length, 3);
  assert.equal(established.voxels.filter(v => v.kind === 'fade').length, 63);
  assert.ok(middle.fadeOpacity < established.fadeOpacity && middle.fadeOpacity > end.contextOpacity);
  assert.deepEqual(established.camera, middle.camera, 'la caméra attend la fin du fondu');
  assert.deepEqual(middle.camera, end.camera, 'le travelling commence après le fondu');
  assert.equal(scene.sample(53).nearOpacity, 0.975);
  assert.equal(scene.sample(75).nearOpacity, 0.975);
  assert.ok(scene.sample(31).bounds.every(v => v.color !== 'green'));
  assert.equal(scene.sample(42.5).arrows.length, 0);
  const live = scene.sample(104);
  assert.ok(live.voxels.every(v => v.kind === 'glass'));
  assert.ok(live.contextOpacity > .028);
  assert.ok(live.bounds.every(v => v.color !== 'green'));
});

test('un voisin erroné sélectionne une autre transition dont le résultat est différent', () => {
  const { target, calculationInputs } = scene.metadata;
  const { initial, wrongInput, wrongCalculated, calculated } = scene.scientific;
  const expected = scene.sample(87);
  const exposed = scene.sample(88.15);
  const applied = scene.sample(89);
  assert.equal(expected.rulePanel3d.applied, null);
  assert.equal(exposed.state, wrongInput);
  assert.equal(exposed.rulePanel3d.applied, null);
  assert.equal(exposed.arrows.length, 0);
  assert.equal(applied.rulePanel3d.applied.opacity, 1);
  assert.deepEqual(applied.rulePanel3d.inputs, calculationInputs.map(i => initial[i]));
  assert.deepEqual(applied.rulePanel3d.applied.inputs, calculationInputs.map(i => wrongInput[i]));
  assert.equal(applied.rulePanel3d.output, calculated[target]);
  assert.equal(applied.rulePanel3d.applied.output, wrongCalculated[target]);
  assert.notEqual(wrongCalculated[target], calculated[target]);
  assert.equal(scene.sample(92).state, wrongCalculated);
});

test('le tapis ajoute les majorités du volume et pousse les générations précédentes vers la gauche', () => {
  assert.equal(scene.sample(108.9).decodedCarpet, undefined);
  const start = scene.sample(112).decodedCarpet;
  const later = scene.sample(112.5).decodedCarpet;
  const mostRecent = start.rows.at(-1), next = later.rows.at(-1);
  assert.equal(next.generation, mostRecent.generation + 1);
  assert.equal(next.z, mostRecent.z);
  assert.ok(later.rows.at(-2).z > mostRecent.z);
  const snapshot = scene.scientific.traces[next.generation - 2].after;
  const area = scene.metadata.size ** 2;
  const replay = new VolumeSimulation({ length: scene.metadata.length, size: scene.metadata.size });
  assert.equal(snapshot.length, next.bits.length * area);
  replay.state = snapshot;
  assert.deepEqual(next.bits, replay.decode());
});

test('la troisième rangée et le volume se figent une seconde pour montrer leurs correspondances', () => {
  const early = scene.sample(110.05);
  const start = scene.sample(110.1);
  const end = scene.sample(111.05);
  assert.equal(early.arrows.length, 0);
  assert.equal(start.decodedCarpet.rows.length, 3);
  assert.equal(start.state, end.state);
  assert.deepEqual(start.camera, end.camera);
  assert.deepEqual(start.decodedCarpet, end.decodedCarpet);
  assert.deepEqual(start.arrows, end.arrows);
  const whiteColumns = [...start.decodedCarpet.rows.at(-1).bits].filter(bit => bit === 1).length;
  assert.equal(start.arrows.length, whiteColumns);
  assert.ok(start.arrows.every(arrow => arrow.from[0] === arrow.to[0] && arrow.from[1] === arrow.to[1]));
  assert.equal(scene.sample(111.1).arrows.length, 0);
  assert.equal(scene.sample(111.6).decodedCarpet.rows.length, 4);
});

test('la pause montre une ligne complète, puis ses deux voisins de Toom sur le même état', () => {
  const { length, size, target } = scene.metadata;
  const area = size ** 2, local = target % area;
  const first = scene.sample(120);
  const neighbors = scene.sample(123);
  const last = scene.sample(125.9);
  const solids = frame => frame.voxels.filter(voxel => voxel.kind === 'solid');
  assert.equal(first.phase, 'single-line-hold');
  assert.equal(neighbors.phase, 'parallel-lines-hold');
  assert.equal(solids(first).length, length);
  assert.ok(solids(first).every(voxel => voxel.index % area === local));
  assert.deepEqual(solids(neighbors), solids(first));
  for (const [i, offset] of [0, -size, 1].entries()) {
    const kind = i === 0 ? 'solid' : 'fade';
    const line = neighbors.voxels.filter(voxel => voxel.kind === kind && voxel.index % area === local + offset);
    assert.deepEqual(line.map(voxel => voxel.plane), Array.from({ length }, (_, plane) => plane));
    assert.equal(neighbors.highlights.filter(voxel => voxel.index % area === local + offset &&
      voxel.color === (i === 0 ? 'green' : 'yellow')).length, length);
  }
  for (const frame of [first, neighbors, last]) {
    assert.equal(frame.state, first.state);
    assert.equal(frame.reference, first.reference);
    assert.deepEqual(frame.decodedCarpet, first.decodedCarpet);
    assert.deepEqual(frame.camera, first.camera);
    assert.equal(frame.labels.length, 0);
    assert.equal(frame.errorStyle, 'none');
  }
  assert.equal(scene.sample(126).highlights.length, 0);
  assert.ok(scene.sample(127).cycle > first.cycle);
});

test('la jauge précède la courbe de durée de vie pendant que le tapis continue', () => {
  const { time } = scene.chapters.find(chapter => chapter.title === 'Seuil et durée de vie');
  const before = scene.sample(time - .1);
  const moving = scene.sample(time + 2);
  const gauge = scene.sample(time + 4);
  const conclusion = scene.sample(time + 12);
  assert.equal(moving.reliabilityPanel, undefined);
  assert.ok(moving.camera.centerX < before.camera.centerX);
  assert.ok(moving.camera.height > before.camera.height);
  assert.equal(gauge.reliabilityPanel.gauge, 1);
  assert.equal(gauge.reliabilityPanel.chart, 0);
  assert.equal(conclusion.reliabilityPanel.curve, 1);
  assert.ok(conclusion.cycle > gauge.cycle);
  assert.ok(conclusion.decodedCarpet.rows.at(-1).generation > gauge.decodedCarpet.rows.at(-1).generation);
});

test('le calcul précède le vote dans les deux prises et seuls les résultats défaillants restent erronés', () => {
  const { initial, defect, calculated, corrected } = scene.scientific;
  const { target, selected, toomInputs, calculationInputs } = scene.metadata;
  assert.deepEqual(calculationInputs.map(i => initial[i]), [0, 0, 1]);
  assert.deepEqual(toomInputs.map(i => defect[i]), [0, 1, 1]);
  assert.deepEqual(corrected.subarray(selected * 64, (selected + 1) * 64),
    majorityStep(defect.subarray(selected * 64, (selected + 1) * 64), 8).state);
  assert.equal(scene.sample(43).state, initial);
  assert.equal(scene.sample(45).state, calculated);
  assert.deepEqual(calculationInputs.map(i => scene.sample(46.8).voxels[i].bit), [0, 1, 1]);
  assert.equal(scene.sample(53).state, defect);
  assert.equal(scene.sample(55).state, corrected);
  assert.equal(scene.sample(65).state, initial);
  assert.equal(scene.sample(67).phase, 'calculation-failed');
  assert.equal(scene.sample(67).state, defect);
  assert.deepEqual(calculationInputs.map(i => scene.sample(67).voxels[i].bit), [0, 0, 1]);
  assert.equal(scene.sample(75).phase, 'correction-inputs');
  assert.equal(scene.sample(77).phase, 'correction-failed');
  assert.equal(scene.sample(77).state, defect);
  assert.equal(scene.sample(77).state[target], 0);
  assert.equal(scene.sample(77).reference[selected], 1);
});

test('la lecture poursuit la même simulation et chaque frame peut être revisitée', () => {
  const a = scene.sample(104.23);
  scene.sample(20); scene.sample(113);
  const b = scene.sample(104.23);
  assert.deepEqual(a, b);
  assert.equal(scene.sample(scene.duration).cycle, scene.scientific.traces.length + 1);
  const replay = new VolumeSimulation({ length: 32, rule: 54 });
  replay.state = scene.scientific.wrongCalculated.slice();
  replay.reference = scene.scientific.referenceAfter.slice();
  replay.random = createRandom(scene.metadata.noiseSeed);
  for (let i = 0; i < scene.scientific.traces.length; i++) {
    replay.step(scene.metadata.probability);
    assert.deepEqual(replay.state, scene.scientific.traces[i].after);
    if (i) assert.deepEqual(scene.scientific.traces[i].before, scene.scientific.traces[i - 1].after);
  }
});

test('le moteur expose les phases sans modifier le résultat du cycle', () => {
  const a = new VolumeSimulation(), b = new VolumeSimulation();
  const before = a.state.slice();
  const phases = a.step(0.01); b.step(0.01);
  assert.deepEqual(phases.before, before);
  assert.deepEqual(phases.after, a.state);
  assert.deepEqual(a.state, b.state);
  assert.deepEqual(phases.referenceAfter, a.reference);
});
