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
  assert.equal(row.raw[signal].filter(bit => bit !== correct).length, 2);
  assert.equal(row.restored[signal].filter(bit => bit !== correct).length, 1);
  const shuffled = scene.sample(41).wires.filter(wire => wire.role === 'shuffle');
  for (const wire of shuffled) assert.ok(wire.points.every(point => Math.abs(point[0] - wire.points[0][0]) < 0.4), 'aucune connexion vers un autre signal logique');
  assert.equal(scene.sample(0).copies, 1); assert.equal(scene.sample(24).copies, 6);
  assert.equal(scene.sample(0).slabs.length, 0); assert.equal(scene.sample(31).slabs.length, 8);
  assert.ok(scene.sample(100).wires.filter(wire => wire.role === 'restored-output').every(wire => wire.progress === 1));
});

test('la caméra se place avec une seule épaisseur avant les copies en profondeur', () => {
  const scene = createMultiplexingScene();
  for (const time of [16, 17, 18, 19, 20]) assert.equal(scene.sample(time).copies, 1);
  assert.notDeepEqual(scene.sample(16).camera, scene.sample(20).camera);
  for (const time of [20.1, 21, 22, 23, 24]) assert.deepEqual(scene.sample(time).camera, scene.sample(20).camera);
  assert.equal(scene.sample(24).copies, 6);
  assert.equal(scene.sample(24).inserted, 0);
  assert.equal(scene.sample(31).inserted, 1);
});

test('le gros plan isole un faisceau et conserve une erreur issue de deux entrées fautives', () => {
  const scene = createMultiplexingScene(), frame = scene.sample(46);
  assert.equal(frame.selectedBundles.length, 1);
  for (const bundle of frame.selectedBundles) {
    const expected = scene.scientific.demonstration.reference[bundle.layer + 1][bundle.signal];
    assert.equal(expected, 0);
    assert.equal(bundle.raw.filter(bit => bit !== expected).length, 2);
    assert.equal(bundle.restored.filter(bit => bit !== expected).length, 1);
    const row = scene.scientific.demonstration.layers[bundle.layer];
    const gate = CIRCUIT[bundle.layer][bundle.signal];
    assert.ok(gate.inputs.every(source => row.before[source].every(bit => bit === scene.scientific.demonstration.reference[bundle.layer][source])));
    assert.equal(row.computeFaults[bundle.signal].filter(Boolean).length, 2);
    assert.ok(row.restorationFaults[bundle.signal].every(fault => !fault));
    const badOutput = bundle.restored.findIndex(bit => bit !== expected);
    const sources = scene.scientific.wiring[bundle.layer][bundle.signal][badOutput];
    assert.equal(sources.filter(source => bundle.raw[source] !== expected).length, 2);
    const wires = frame.wires.filter(wire => wire.role === 'restored-output' && wire.layer === bundle.layer && wire.signal === bundle.signal);
    assert.equal(wires.length, COPIES);
    assert.deepEqual(wires.map(wire => wire.bit), bundle.restored);
    assert.ok(wires.every(wire => wire.progress === 1 && wire.opacity === 1));
    assert.ok(frame.wires.filter(wire => wire.opacity > 0).every(wire => wire.layer === bundle.layer && wire.signal === bundle.signal));
  }
  assert.equal(frame.gates.filter(gate => gate.type !== 'MAJ' && gate.opacity === 1).length, COPIES);
  assert.equal(new Set(frame.gates.filter(gate => gate.type !== 'MAJ' && gate.opacity === 1).map(gate => gate.type)).size, 1);
  assert.equal(scene.sample(35).wiringMix, 0);
  assert.equal(scene.sample(37.5).wiringMix, 0.5);
  assert.equal(scene.sample(39).wiringMix, 1);
  assert.ok(scene.sample(37.5).wires.filter(wire => wire.role === 'shuffle').every(wire => wire.progress === 0));
  for (const wire of scene.sample(43).wires.filter(wire => wire.role === 'shuffle')) {
    assert.ok(Math.abs(wire.points[0][2] + wire.sourceReplica * 1.08) < 1e-10);
  }
});

test('les enveloppes regroupent les copies d’un seul signal et affichent leur majorité réelle', () => {
  const scene = createMultiplexingScene();
  const unknown = scene.sample(32);
  assert.equal(unknown.bundles.length, 18);
  assert.ok(unknown.bundles.every(box => box.bit === null));
  const frame = scene.sample(100), run = scene.scientific.runs[frame.cycle];
  for (const box of frame.bundles) {
    const values = box.role === 'input' ? Array(COPIES).fill(run.input[box.signal]) : run.layers[3].restored[box.signal];
    const ones = values.reduce((sum, bit) => sum + bit, 0);
    assert.equal(box.bit, ones === COPIES / 2 ? null : Number(ones > COPIES / 2));
    assert.ok(box.sz > (COPIES - 1) * 1.08, 'les six copies sont contenues dans l’enveloppe');
    assert.equal(box.progress, 1);
  }
});
