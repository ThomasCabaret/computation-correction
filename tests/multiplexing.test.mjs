import test from 'node:test';
import assert from 'node:assert/strict';
import { COPIES, CIRCUIT, gateValue, evaluateCircuit, createRestorationWiring,
  simulateMultiplexed, createMultiplexingScene } from '../scenes/multiplexing.js';

const wiring = createRestorationWiring();

test('circuit planaire : 8 entrées, 10 sorties et connexions sans inversion', () => {
  assert.deepEqual(CIRCUIT.map(row => row.length), [9, 10, 9, 10]);
  for (const layer of CIRCUIT) for (let j = 1; j < layer.length; j++) {
    assert.ok(Math.max(...layer[j - 1].inputs) <= Math.min(...layer[j].inputs));
  }
});

test('brassage : six sorties, trois sources distinctes et fan-out exactement trois', () => {
  for (const layer of wiring) for (const bundle of layer) {
    assert.equal(bundle.length, COPIES);
    assert.ok(bundle.every(sources => sources.length === 3 && new Set(sources).size === 3));
    const uses = Array(COPIES).fill(0);
    for (const sources of bundle) for (const source of sources) uses[source]++;
    assert.deepEqual(uses, Array(COPIES).fill(3));
  }
  assert.deepEqual(wiring, createRestorationWiring());
  assert.notDeepEqual(wiring, createRestorationWiring(1922));
});

test('une faute isolée dans un faisceau est corrigée par les votes sans faute', () => {
  for (const layer of wiring) for (const bundle of layer) for (const correct of [0, 1]) {
    for (let faulty = 0; faulty < COPIES; faulty++) {
      const input = Array(COPIES).fill(correct); input[faulty] ^= 1;
      assert.deepEqual(bundle.map(sources => gateValue('MAJ', sources.map(source => input[source]))), Array(COPIES).fill(correct));
    }
  }
});

test('sans bruit, les 256 entrées sont calculées correctement dans toutes les copies', () => {
  for (let bits = 0; bits < 256; bits++) {
    const input = Array.from({ length: 8 }, (_, j) => (bits >> j) & 1);
    const ideal = evaluateCircuit(input);
    const run = simulateMultiplexed({ input, probability: 0, wiring });
    for (let layer = 0; layer < CIRCUIT.length; layer++) {
      assert.deepEqual(run.layers[layer].restored, ideal[layer + 1].map(bit => Array(COPIES).fill(bit)));
    }
  }
});

test('les résultats bruités sont calculés depuis les entrées réelles et les défauts, sans oracle', () => {
  const run = simulateMultiplexed({ probability: 0.12, wiring, seed: 351 });
  for (let layer = 0; layer < CIRCUIT.length; layer++) for (let signal = 0; signal < CIRCUIT[layer].length; signal++) {
    const gate = CIRCUIT[layer][signal], row = run.layers[layer];
    for (let replica = 0; replica < COPIES; replica++) {
      const expected = gateValue(gate.type, gate.inputs.map(source => row.before[source][replica]));
      assert.equal(row.raw[signal][replica], expected ^ Number(row.computeFaults[signal][replica]));
      const vote = gateValue('MAJ', wiring[layer][signal][replica].map(source => row.raw[signal][source]));
      assert.equal(row.restored[signal][replica], vote ^ Number(row.restorationFaults[signal][replica]));
    }
  }
  assert.ok(run.layers.some(layer => layer.restorationFaults.some(bundle => bundle.some(Boolean))), 'les portes de restauration sont aussi faillibles');
});

test('la scène conserve les données lors des retours arrière et brasse seulement les copies du même signal', () => {
  const scene = createMultiplexingScene();
  const image = scene.sample(43.7); scene.sample(88); scene.sample(0);
  assert.deepEqual(scene.sample(43.7), image);
  const { layer, signal } = scene.metadata.focus;
  const row = scene.scientific.demonstration.layers[layer];
  const correct = scene.scientific.demonstration.reference[layer + 1][signal];
  assert.equal(row.raw[signal].filter(bit => bit !== correct).length, 1);
  assert.ok(row.restored[signal].every(bit => bit === correct));
  const shuffled = scene.sample(41).wires.filter(wire => wire.role === 'shuffle');
  for (const wire of shuffled) assert.ok(wire.points.every(point => Math.abs(point[0] - wire.points[0][0]) < 0.4), 'aucune connexion vers un autre signal logique');
  assert.equal(scene.sample(0).copies, 1); assert.equal(scene.sample(24).copies, 6);
  assert.equal(scene.sample(0).slabs.length, 0); assert.equal(scene.sample(31).slabs.length, 8);
  assert.ok(scene.sample(100).wires.filter(wire => wire.role === 'restored-output').every(wire => wire.progress === 1));
});
