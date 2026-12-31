import test from 'node:test';
import assert from 'node:assert/strict';
import { COPIES, CIRCUIT, MAJORITY_LAYOUT, BUNDLE_READ_AT, BUNDLE_READ_DURATION, TOPOLOGY_AT, TOPOLOGY_DURATION, gateValue, evaluateCircuit, createRestorationWiring,
  simulateMultiplexed, createMultiplexingScene } from '../scenes/multiplexing.js';
import { neighborhood } from '../simulation.js';

const wiring = createRestorationWiring();
const extended = time => time + BUNDLE_READ_DURATION;
const restored = time => extended(time) + TOPOLOGY_DURATION;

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
    assert.ok(bundle.every((sources, replica) => sources[0] === replica));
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
  const image = scene.sample(extended(43.7)); scene.sample(restored(88)); scene.sample(0);
  assert.deepEqual(scene.sample(extended(43.7)), image);
  const { layer, signal } = scene.metadata.focus;
  const row = scene.scientific.demonstration.layers[layer];
  const correct = scene.scientific.demonstration.reference[layer + 1][signal];
  assert.equal(row.raw[signal].filter(bit => bit !== correct).length, 2);
  assert.equal(row.restored[signal].filter(bit => bit !== correct).length, 1);
  const shuffled = scene.sample(extended(41)).wires.filter(wire => wire.role === 'shuffle');
  for (const wire of shuffled) assert.ok(wire.points.every(point => Math.abs(point[0] - wire.points[0][0]) < 0.4), 'aucune connexion vers un autre signal logique');
  assert.equal(scene.sample(0).copies, 1); assert.equal(scene.sample(24).copies, 6);
  assert.equal(scene.sample(0).slabs.length, 0); assert.equal(scene.sample(extended(31)).slabs.length, 8);
  assert.ok(scene.sample(scene.duration).wires.filter(wire => wire.role === 'restored-output').every(wire => wire.progress === 1));
});

test('la caméra se place avec une seule épaisseur avant les copies en profondeur', () => {
  const scene = createMultiplexingScene();
  for (const time of [16, 17, 18, 19, 20]) assert.equal(scene.sample(time).copies, 1);
  assert.notDeepEqual(scene.sample(16).camera, scene.sample(20).camera);
  for (const time of [20.1, 21, 22, 23, 24]) assert.deepEqual(scene.sample(time).camera, scene.sample(20).camera);
  assert.equal(scene.sample(24).copies, 6);
  assert.equal(scene.sample(24).inserted, 0);
  assert.equal(scene.sample(extended(31)).inserted, 1);
});

test('les six copies calculent sans restauration avant le décodage d’un vrai faisceau de sortie', () => {
  const scene = createMultiplexingScene(), run = scene.scientific.uncorrected;
  const start = scene.sample(BUNDLE_READ_AT);
  assert.equal(start.inserted, 0);
  assert.equal(start.bundles.length, 18);
  assert.ok(start.bundles.every(box => box.bit === null));
  for (const [layer, row] of run.layers.entries()) {
    assert.deepEqual(row.restored, row.raw);
    if (layer > 0) assert.deepEqual(row.before, run.layers[layer - 1].raw);
  }
  const frame = scene.sample(BUNDLE_READ_AT + 10);
  const { signal, bits, result } = frame.readout;
  assert.deepEqual(bits, run.layers.at(-1).raw[signal]);
  assert.deepEqual(new Set(bits), new Set([0, 1]));
  assert.equal(result, Number(bits.filter(Boolean).length > COPIES / 2));
  assert.equal(frame.bundles.find(box => box.role === 'output' && box.signal === signal).bit, result);
  assert.deepEqual(frame.terminals.filter(point => point.x === frame.readout.origin[0][0]
    && point.y === frame.readout.origin[0][1]).map(point => point.bit), bits);
  const reset = scene.sample(BUNDLE_READ_AT + BUNDLE_READ_DURATION);
  assert.equal(reset.readout, undefined);
  assert.equal(reset.inserted, 0);
  assert.ok(reset.bundles.every(box => box.bit === null));
});

test('les vues s’alignent sur les axes, conservent les raccords et jouent chacune une seule passe', () => {
  const scene = createMultiplexingScene({ style: 'vues-orthographiques' });
  const at = time => scene.sample(restored(time));
  const side = at(101), above = at(110);
  const direction = frame => frame.camera.position.map((value, i) => value - frame.camera.target[i]);
  assert.equal(side.view, 'side');
  assert.deepEqual(direction(side), [0, 0, 35]);
  assert.equal(above.view, 'overhead');
  assert.deepEqual(direction(above), [0, 35, 0]);
  assert.deepEqual(above.camera.up, [0, 0, -1]);
  const visible = above.wires.filter(wire => wire.opacity > 0);
  const mixing = visible.filter(wire => wire.role === 'shuffle');
  const bridges = visible.filter(wire => wire.role === 'compute-input' || wire.role === 'restored-output');
  assert.equal(mixing.length, 2 * COPIES * CIRCUIT.flat().length);
  assert.ok(mixing.every(wire => wire.sourceReplica !== wire.replica));
  assert.equal(mixing.length + bridges.length, visible.length);
  assert.ok(bridges.some(wire => wire.role === 'compute-input') && bridges.some(wire => wire.role === 'restored-output'));
  assert.ok(bridges.every(wire => wire.thickness > 1 && wire.points.every(point => point[2] === wire.points[0][2])));

  const gray = frame => {
    assert.ok(frame.neutral && frame.wires.every(wire => wire.progress === 0));
    assert.ok(frame.gates.every(gate => gate.bit === null && gate.glow === null));
    assert.ok(frame.bundles.every(box => box.bit === null));
  };
  for (const arrival of [101, 110]) {
    gray(at(arrival + .4));
    const entering = at(arrival + 1.15);
    assert.ok(entering.bundles.some(box => box.role === 'input' && box.progress > 0));
    assert.ok(entering.bundles.filter(box => box.role === 'output').every(box => box.progress === 0));
    const completed = at(arrival + 3.8);
    assert.ok(completed.bundles.filter(box => box.role === 'output').every(box => box.progress === 1));
    gray(at(arrival + 4.25));
  }
  const raccord = at(97);
  for (const time of [97, 107.5, 117.5]) {
    const frame = at(time);
    gray(frame);
    assert.deepEqual(frame.camera, raccord.camera);
  }
});

test('la réussite est montrée après le retour sous le seuil', () => {
  const scene = createMultiplexingScene({ style: 'vues-orthographiques' });
  const aboveThreshold = scene.sample(restored(123)).reliabilityPanel;
  assert.ok(aboveThreshold.marker > .71 && aboveThreshold.chart === 0);
  const conclusion = scene.sample(scene.duration).reliabilityPanel;
  assert.ok(conclusion.marker < .71 && conclusion.chart === 1 && conclusion.curve === 1);
});

test('par défaut, le raccord gris passe directement à la conclusion du film complet', () => {
  const main = createMultiplexingScene();
  const full = createMultiplexingScene({ style: 'vues-orthographiques' });
  assert.deepEqual(main.sample(121.5), full.sample(121.5));
  assert.ok(main.chapters.every(chapter => !chapter.title.startsWith('Vue latérale') && chapter.title !== 'Vue de dessus'));
  const offset = full.duration - main.duration;
  for (const time of [123, 123.6, 126, 132, main.duration]) {
    assert.deepEqual(main.sample(time), { ...full.sample(time + offset), time });
    assert.equal(main.sample(time).view, 'oblique');
  }
});

test('les bits encadrent la propagation 2D et les deux types de couches s’allument à tour de rôle', () => {
  const scene = createMultiplexingScene();
  const ideal = evaluateCircuit();
  assert.deepEqual(scene.sample(2.8).bitLabels.map(label => label.bit), ideal[0]);
  assert.deepEqual(scene.sample(11.4).bitLabels.map(label => label.bit), [...ideal[0], ...ideal.at(-1)]);
  assert.equal(scene.sample(16).bitLabels.length, 0);
  assert.equal(scene.sample(11.4).wireRadius, .021);
  assert.equal(scene.sample(20).wireRadius, .0115);
  assert.deepEqual(scene.sample(20).slabs.map(slab => slab.kind), Array(4).fill('compute'));
  for (const [time, kind] of [[58, 'compute'], [60.5, 'restore']]) {
    const frame = scene.sample(restored(time));
    assert.equal(frame.slabs.filter(slab => slab.emphasis === 1).length, 4);
    assert.ok(frame.slabs.every(slab => slab.emphasis === Number(slab.kind === kind)));
    assert.ok(frame.gates.every(gate => gate.bit === null));
    const computeOpacity = kind === 'compute' ? 1 : .39;
    const restoreOpacity = kind === 'restore' ? 1 : .39;
    assert.ok(frame.gates.every(gate => gate.opacity === (gate.type === 'MAJ' ? restoreOpacity : computeOpacity)));
    assert.ok(frame.wires.filter(wire => wire.role?.startsWith('compute')).every(wire => wire.opacity === computeOpacity));
    assert.ok(frame.wires.filter(wire => wire.role === 'shuffle' || wire.role === 'restored-output')
      .every(wire => wire.opacity === restoreOpacity));
  }
  assert.ok(scene.sample(restored(65)).slabs.every(slab => slab.emphasis === 0));
});

test('la parenthèse Toom fige le faisceau et reprend sur le même cadre', () => {
  const scene = createMultiplexingScene();
  const entry = scene.sample(TOPOLOGY_AT);
  const side = scene.sample(TOPOLOGY_AT + 6);
  const exit = scene.sample(TOPOLOGY_AT + TOPOLOGY_DURATION);
  assert.equal(entry.topology.opacity, 0);
  assert.equal(side.topology.opacity, 1);
  assert.deepEqual(side.topology.wiring, [1, 1, 1]);
  assert.deepEqual(side.topology.sources, neighborhood(side.topology.target, side.topology.size, -1));
  const { layer, signal } = scene.metadata.focus;
  const { bundle } = side.topology;
  assert.equal(bundle.size, COPIES);
  assert.equal(side.topology.size, bundle.size);
  assert.equal(Math.floor(side.topology.target / side.topology.size), bundle.target);
  assert.deepEqual(bundle.sources, scene.scientific.wiring[layer][signal][bundle.target]);
  assert.equal(bundle.sources[0], bundle.target);
  assert.ok(bundle.sources.slice(1).every(source => Math.abs(source - bundle.target) > 1));
  assert.ok(side.camera.height > entry.camera.height);
  assert.ok(side.camera.centerX < .5);
  assert.deepEqual(side.wires, entry.wires);
  assert.deepEqual(side.gates, entry.gates);
  assert.deepEqual(exit.camera, entry.camera);
  assert.deepEqual(exit.wires, entry.wires);
  assert.deepEqual(exit.gates, entry.gates);
  assert.equal(exit.topology, undefined);
});

test('les fils du gros plan pénètrent dans le corps des portes aux trois entrées et à la sortie', () => {
  const { wires, gates, wireRadius } = createMultiplexingScene().sample(extended(46));
  const visible = wires.filter(wire => wire.opacity === 1);
  const majority = gates.filter(gate => gate.opacity === 1 && gate.type === 'MAJ');
  const ports = visible.filter(wire => wire.role === 'shuffle');
  assert.equal(ports.length, 3 * COPIES);
  for (const wire of ports) {
    const [x, y, z] = wire.points.at(-1);
    const gate = majority.find(gate => gate.z === z && Math.abs(y - gate.y - MAJORITY_LAYOUT.input) < 1e-10);
    assert.ok(gate);
    const widthAtJoint = MAJORITY_LAYOUT.halfBase * (MAJORITY_LAYOUT.tip - (y - gate.y)) /
      (MAJORITY_LAYOUT.tip - MAJORITY_LAYOUT.base);
    assert.ok(y > gate.y + MAJORITY_LAYOUT.base);
    assert.ok(Math.abs(x - gate.x) + wireRadius < widthAtJoint);
  }
  for (const wire of visible.filter(wire => wire.role === 'compute-output' || wire.role === 'restored-output')) {
    const [x, y, z] = wire.points[0];
    const gate = gates.find(gate => gate.opacity === 1 && gate.x === x && gate.z === z && Math.abs(y - gate.y) < .31);
    assert.ok(gate);
    assert.ok(y > gate.y && y < gate.y + (gate.type === 'MAJ' ? MAJORITY_LAYOUT.tip : .22));
  }
});

test('le gros plan isole un faisceau et conserve une erreur issue de deux entrées fautives', () => {
  const scene = createMultiplexingScene(), frame = scene.sample(extended(46));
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
  assert.equal(scene.sample(extended(35)).wiringMix, 0);
  const direct = scene.sample(extended(35.9)).wires.filter(wire => wire.role === 'shuffle');
  assert.equal(direct.length, 38 * COPIES);
  assert.ok(direct.every(wire => wire.points.length === 2 && wire.sourceReplica === wire.replica));
  assert.equal(scene.sample(extended(37.5)).wiringMix, 0.5);
  const growing = scene.sample(extended(37.5)).wires.filter(wire => wire.role === 'shuffle');
  const complete = scene.sample(extended(39));
  assert.equal(complete.wiringMix, 1);
  assert.ok(growing.every(wire => wire.progress === 0));
  const completedWires = complete.wires.filter(wire => wire.role === 'shuffle');
  for (const [i, wire] of growing.entries()) {
    assert.deepEqual(wire.points.at(-1), completedWires[i].points.at(-1));
    if (wire.pin > 0) {
      assert.notDeepEqual(wire.points[0], completedWires[i].points[0]);
      assert.equal(completedWires[i].points.length, 29);
    }
  }
  for (const wire of scene.sample(extended(43)).wires.filter(wire => wire.role === 'shuffle')) {
    assert.ok(Math.abs(wire.points[0][2] + wire.sourceReplica * 1.08) < 1e-10);
  }
});

test('les halos suivent l’arrivée et l’effacement des valeurs, y compris sur les portes majoritaires', () => {
  const scene = createMultiplexingScene();
  const glows = (time, kind) => scene.sample(time).gates.filter(gate => gate.glow === kind && gate.opacity > .015);
  assert.equal(glows(extended(39.2), 'fault').length, 0);
  assert.equal(glows(extended(40), 'fault').length, 2);
  assert.equal(glows(restored(55), 'fault').length, 2);
  const [repair] = glows(extended(46), 'repair');
  assert.equal(glows(extended(46), 'repair').length, 1);
  assert.equal(repair.type, 'MAJ');
  const { layer, signal, repairReplica } = scene.metadata.focus;
  const row = scene.scientific.demonstration.layers[layer];
  assert.equal(row.raw[signal][repairReplica], 1);
  assert.equal(row.restored[signal][repairReplica], repair.bit);
  assert.equal(repair.bit, 0);
  assert.equal(glows(restored(57), 'fault').length + glows(restored(57), 'repair').length, 0);
  assert.ok(glows(restored(78), 'fault').some(gate => gate.type === 'MAJ'));
  assert.equal(glows(restored(83), 'fault').length, 0);
});

test('les enveloppes regroupent les copies d’un seul signal et affichent leur majorité réelle', () => {
  const scene = createMultiplexingScene();
  const unknown = scene.sample(BUNDLE_READ_AT);
  assert.equal(unknown.bundles.length, 18);
  assert.ok(unknown.bundles.every(box => box.bit === null));
  const frame = scene.sample(scene.duration), run = scene.scientific.runs[frame.cycle];
  for (const box of frame.bundles) {
    const values = box.role === 'input' ? Array(COPIES).fill(run.input[box.signal]) : run.layers[3].restored[box.signal];
    const ones = values.reduce((sum, bit) => sum + bit, 0);
    assert.equal(box.bit, ones === COPIES / 2 ? null : Number(ones > COPIES / 2));
    assert.ok(box.sz > (COPIES - 1) * 1.08, 'les six copies sont contenues dans l’enveloppe');
    assert.equal(box.progress, 1);
  }
});
