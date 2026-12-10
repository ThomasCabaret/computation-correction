import test from 'node:test';
import assert from 'node:assert/strict';
import { createBitToVolumeScene } from '../scenes/bit-to-volume.js';
import { VolumeSimulation, ecaStep } from '../volume-simulation.js';
import { createRandom, majorityStep } from '../simulation.js';

const scene = createBitToVolumeScene();
test('le mur représente exactement les générations de la règle 54', () => {
  const { wall } = scene.scientific;
  for (let t = 1; t < wall.length; t++) assert.deepEqual(wall[t], ecaStep(wall[t - 1], 54));
  const start = scene.sample(0), complete = scene.sample(14), rewind = scene.sample(18);
  assert.equal(start.voxels.length, 32);
  assert.equal(complete.voxels.length, 32 * 25);
  assert.equal(rewind.voxels.length, 32);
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
  const image = scene.sample(51);
  assert.equal(image.camera.centerX, 1 / 3);
  assert.deepEqual(image.rulePanel3d.inputs, [0, 0, 1]);
  assert.equal(image.rulePanel3d.output, 1);
  assert.equal(image.rulePanel3d.opacity, 1);
  assert.equal(scene.sample(59).rulePanel3d, undefined);
});

test('le mur et les mémoires apparaissent exclusivement par voxels entiers', () => {
  const sides = new Set();
  for (let frame = 0; frame < 24 * 60; frame++) {
    const time = frame / 60, image = scene.sample(time);
    assert.ok(image.voxels.every(v => v.sx === 0.68 && v.sy === 0.68 && v.sz === 0.68), `voxel partiel à ${time}s`);
    assert.equal(image.voxels.length % 32, 0, 'les lignes sont complètes');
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
  const start = scene.sample(46), established = scene.sample(46.5), middle = scene.sample(47.25), end = scene.sample(48);
  const inputs = new Set(scene.metadata.calculationInputs);
  assert.ok([...inputs].every(index => start.highlights.some(v => v.index === index && v.color === 'yellow')));
  assert.equal(established.voxels.filter(v => v.kind === 'near').length, 3);
  assert.equal(established.voxels.filter(v => v.kind === 'fade').length, 63);
  assert.ok(middle.fadeOpacity < established.fadeOpacity && middle.fadeOpacity > end.contextOpacity);
  assert.deepEqual(start.camera, middle.camera, 'la caméra attend la fin du fondu');
  assert.deepEqual(middle.camera, end.camera, 'le travelling commence seulement à 48s');
  assert.equal(scene.sample(43).nearOpacity, 0.975);
  assert.equal(scene.sample(59).nearOpacity, 0.975);
  assert.equal(scene.sample(79).voxels.some(v => v.kind === 'near' || v.kind === 'fade'), false, 'la lecture finale conserve son rendu');
});

test('le voisinage pédagogique est celui des règles réellement appliquées', () => {
  const { example } = scene.scientific;
  const { target, selected, toomInputs, calculationInputs } = scene.metadata;
  assert.deepEqual(toomInputs.map(i => example.before[i]), [1, 0, 0]);
  assert.deepEqual(calculationInputs.map(i => example.corrected[i]), [0, 0, 1]);
  assert.equal(example.corrected[target], 0);
  assert.equal(example.calculated[target], 1);
  assert.equal(example.after[target], 0);
  assert.ok(example.flipped.includes(target));
  assert.deepEqual(example.corrected.subarray(selected * 64, (selected + 1) * 64),
    majorityStep(example.before.subarray(selected * 64, (selected + 1) * 64), 8).state);
  assert.equal(scene.sample(42).state[target], 1);
  assert.equal(scene.sample(46).state[target], 0);
  assert.equal(scene.sample(54).state[target], 1);
  assert.equal(scene.sample(59).state[target], 0);
});

test('la lecture poursuit la même simulation et chaque frame peut être revisitée', () => {
  const a = scene.sample(84.23);
  scene.sample(20); scene.sample(93);
  const b = scene.sample(84.23);
  assert.deepEqual(a, b);
  assert.equal(scene.sample(100).cycle, 61);
  const replay = new VolumeSimulation({ length: 32, rule: 54 });
  replay.state = scene.scientific.injected.slice();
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
