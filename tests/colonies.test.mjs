import test from 'node:test';
import assert from 'node:assert/strict';
import { ecaStep } from '../volume-simulation.js';
import { buildColonyHistory, createColonyScene, encodeMicroLine, microStep, MICRO_PALETTE } from '../scenes/colonies-2d.js';

test('chaque tuile espace-temps 4 × 4 porte exactement un état de la règle 110', () => {
  const { micro, macro, microWidth } = buildColonyHistory();
  assert.equal(MICRO_PALETTE.length, 6);
  assert.deepEqual(new Set(micro.flatMap(row => [...row])), new Set([0, 1, 2, 3, 4, 5]));
  for (let tick = 0; tick < micro.length; tick++) for (let x = 0; x < microWidth; x++) {
    assert.equal(Math.floor(micro[tick][x] / 3), macro[Math.floor(tick / 4)][Math.floor(x / 4)]);
  }
  for (let t = 1; t < macro.length; t++) assert.deepEqual(macro[t], ecaStep(macro[t - 1], 110));
});

test('les micro-états ont leur propre évolution locale, avec le bon calcul au quatrième sous-pas', () => {
  for (let input = 0; input < 256; input++) {
    const bits = Uint8Array.from({ length: 8 }, (_, j) => (input >> j) & 1);
    let row = encodeMicroLine(bits, Uint8Array.from(bits, (_, j) => j % 2));
    for (let tick = 1; tick <= 4; tick++) {
      row = microStep(row);
      const expected = tick < 4 ? bits : ecaStep(bits, 110);
      for (let j = 0; j < bits.length; j++) for (let x = 0; x < 4; x++) assert.equal(Math.floor(row[j * 4 + x] / 3), expected[j]);
    }
  }
});

test('la règle microscopique est invariante par translation et ne lit pas au-delà du rayon sept', () => {
  const history = buildColonyHistory();
  const rotate = (row, shift) => Uint8Array.from(row, (_, i) => row[(i + shift) % row.length]);
  const row = history.micro[19];
  for (const shift of [1, 2, 3, 9]) assert.deepEqual(microStep(rotate(row, shift)), rotate(microStep(row), shift));
  const altered = row.slice();
  for (let x = 20; x < 50; x++) altered[x] = (altered[x] + 1) % 6;
  const a = microStep(row), b = microStep(altered);
  for (let x = 60; x < 150; x++) assert.equal(a[x], b[x]);
});

test('changer la texture microscopique conserve le même automate logique', () => {
  const a = buildColonyHistory({ seed: 1 }), b = buildColonyHistory({ seed: 2 });
  assert.deepEqual(a.macro, b.macro);
  assert.notDeepEqual(a.micro, b.micro);
  assert.deepEqual(a.micro, buildColonyHistory({ seed: 1 }).micro);
});

test('la scène révèle seulement des lignes entières et le retour arrière conserve exactement le même état', () => {
  const scene = createColonyScene();
  let rows = 0;
  for (let frame = 0; frame <= 42 * 60; frame++) {
    const image = scene.sample(frame / 60);
    assert.ok(Number.isInteger(image.visibleRows) && image.visibleRows >= rows);
    rows = image.visibleRows;
  }
  assert.equal(rows, 96);
  const image = scene.sample(41.25); scene.sample(55); scene.sample(3);
  assert.deepEqual(scene.sample(41.25), image);
  assert.equal(scene.sample(60).view.scale, 1);
  assert.equal(scene.metadata.analogy, true);
});

test('le spectateur découvre les métatuiles depuis les pas microscopiques, sans recoloration', () => {
  const scene = createColonyScene();
  let scale = Infinity;
  for (let frame = 0; frame <= 60 * 60; frame++) {
    const time = frame / 60, image = scene.sample(time);
    assert.ok(image.view.scale <= scale + 1e-12, 'la vue prend uniquement du recul');
    scale = image.view.scale;
    assert.equal('logicalBlend' in image, false, 'aucune substitution par un tableau binaire');
    assert.equal('focusOpacity' in image, false, 'aucune métatuile désignée à l’avance');
    if (time <= 42) assert.equal(image.blockGrid, 0, 'les métatuiles ne sont pas annoncées par une grille');
  }
  assert.ok(scene.sample(0).view.scale > 7);
  assert.ok(scene.sample(15).visibleRows < scene.sample(30).visibleRows, 'le calcul continue pendant le dézoom');
  assert.ok(scene.sample(30).view.scale > 1 && scene.sample(30).visibleRows < 96);
  assert.equal(scene.sample(49).blockGrid, 1);
  assert.equal(scene.sample(60).phase, 'macro-discovery');
});
