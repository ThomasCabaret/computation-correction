import test from 'node:test';
import assert from 'node:assert/strict';
import { ecaStep, VolumeSimulation } from '../volume-simulation.js';
import { majorityStep, paintPatch } from '../simulation.js';

test('règles 90 et 150 : XOR, avec bords périodiques', () => {
  const line = Uint8Array.from([1, 0, 0, 0, 0]);
  assert.deepEqual(ecaStep(line, 90), Uint8Array.from([0, 1, 0, 0, 1]));
  assert.deepEqual(ecaStep(line, 150), Uint8Array.from([1, 1, 0, 0, 1]));
});

test('sans bruit, le volume calcule exactement la référence pour chaque règle', () => {
  for (const rule of [54, 90, 150, 110, 30]) {
    const model = new VolumeSimulation({ length: 17, size: 4, rule });
    for (let t = 0; t < 80; t++) {
      model.step(0);
      assert.equal(model.measure().physicalErrors, 0);
      assert.equal(model.measure().logicalErrors, 0);
    }
  }
});

test('le pinceau pose un amas stable sous le pointeur, y compris au raccord du tore', () => {
  const state = new Uint8Array(64);
  paintPatch(state, 8, 0, 1, 1);
  assert.equal(state.reduce((a, b) => a + b), 9);
  assert.equal(state[63], 1);
  paintPatch(state, 8, 0, 1, 1);
  assert.equal(state.reduce((a, b) => a + b), 9, 'un passage répété ne rebascule pas les bits');
  let recovering = state;
  for (let t = 0; t < 12; t++) recovering = majorityStep(recovering, 8).state;
  assert.equal(recovering.reduce((a, b) => a + b), 0);
});

test('mémoire seule : un amas local se répare sans faire avancer le calcul', () => {
  const model = new VolumeSimulation();
  const ideal = model.reference.slice();
  model.paint(24, 35, 1);
  assert.equal(model.measure().physicalErrors, 9);
  for (let t = 0; t < 12; t++) model.step(0, false);
  assert.equal(model.measure().physicalErrors, 0);
  assert.deepEqual(model.reference, ideal);
  assert.equal(model.generation, 0);
  assert.equal(model.cycle, 12);
});

test('un plan entièrement inversé reste une erreur logique en mémoire seule', () => {
  const model = new VolumeSimulation();
  model.flipPlane(24);
  for (let t = 0; t < 10; t++) model.step(0, false);
  assert.equal(model.measure().physicalErrors, 64);
  assert.equal(model.measure().logicalErrors, 1);
});

test('une majorité temporairement incorrecte peut se restaurer par sa géométrie', () => {
  let state = new Uint8Array(64);
  for (let row = 0; row < 6; row++) for (let col = 0; col < 6; col++) state[row * 8 + col] = 1;
  assert.equal(state.reduce((sum, bit) => sum + bit), 36);
  for (let t = 0; t < 3; t++) state = majorityStep(state, 8).state;
  assert.ok(state.reduce((sum, bit) => sum + bit) < 32);
  for (let t = 0; t < 8; t++) state = majorityStep(state, 8).state;
  assert.ok(state.every(bit => bit === 0));
});

test('la règle 54 peut effacer une erreur logique sans retrouver le passé par correction', () => {
  const model = new VolumeSimulation({ seed: 1 });
  model.flipPlane(12);
  assert.equal(model.measure().logicalErrors, 1);
  for (let t = 0; t < 8; t++) model.step(0, true);
  assert.equal(model.measure().physicalErrors, 0);
  assert.equal(model.measure().logicalErrors, 0);
});

test('le calcul physique ne consulte pas la référence idéale', () => {
  const a = new VolumeSimulation(), b = new VolumeSimulation();
  b.reference.fill(1);
  a.step(0.02); b.step(0.02);
  assert.deepEqual(a.state, b.state);
});

test('majorité : une égalité est explicite et compte comme un écart logique', () => {
  const model = new VolumeSimulation();
  model.state.fill(0, 0, 64); model.state.fill(1, 0, 32);
  assert.equal(model.decode()[0], -1);
  assert.ok(model.measure().logicalErrors >= 1);
});
