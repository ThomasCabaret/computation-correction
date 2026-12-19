import assert from 'node:assert/strict';
import test from 'node:test';
import { getScene } from '../scenes/registry.js';
import { architectureHistory, turingHistory } from '../scenes/intro-scenes.js';
import { additionHistory } from '../scenes/terminal-addition.js';
import { BOARD_H, BOARD_W, modernWiring } from '../scenes/modern-wiring.js';

test('la bande de la machine s’arrête sur le résultat de Brady', () => {
  const history = turingHistory();
  assert.equal(history.steps.length, 107);
  assert.equal(history.state, 'H');
  assert.equal([...history.tape.values()].filter(Boolean).length, 13);
  assert.deepEqual(history.steps.slice(0, 6).map(step => step.position), [0, 1, 0, -1, -2, -1]);
  const scene = getScene('machine-turing').create();
  const first = scene.sample(0.58), writing = scene.sample(0.86);
  assert.equal(first.ruleIndex, 0);
  assert.equal(first.tape.get(0) ?? 0, 0);
  assert.equal(writing.write.rule.write, 1);
  assert.ok(writing.flash > 0);
  assert.ok(scene.sample(18).camera.pitch < first.camera.pitch);
  assert.equal(scene.sample(scene.duration).state, 'H');
});

test('le processeur lit son programme, additionne et écrit dans la même mémoire', () => {
  const { events } = architectureHistory();
  assert.deepEqual(events.filter(event => event.route === 'fetch').map(event => event.address), [0, 1, 2, 3, 0, 1, 2, 3]);
  const operation = events.find(event => event.route === 'calculate');
  assert.equal(operation.acc, 7);
  assert.equal(operation.operand, 3);
  const store = events.findIndex(event => event.route === 'store');
  assert.equal(events[store].address, 12);
  assert.equal(events[store].acc, 10);
  assert.equal(events[store].data[12], 0);
  assert.equal(events[store + 1].data[12], 10);
});

test('le dézoom cadre la carte finie alors que des défauts restent visibles', () => {
  const scene = getScene('composants-faillibles').create();
  const opening = scene.sample(0), ending = scene.sample(21);
  assert.equal(opening.faults.length, 0);
  assert.equal(ending.layout.chips.length, 150);
  assert.ok(ending.layout.connections.every(([a, b]) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1));
  assert.ok(opening.zoom > 2);
  assert.equal(ending.zoom, 1);
  assert.equal(ending.glow, 1);
  assert.ok(ending.faults.length > 0);
  assert.ok(ending.pulses.length > 0);
  assert.deepEqual(scene.sample(21), ending);
});

test('les deux additions calculent localement un nouveau bit par cycle', () => {
  const history = additionHistory();
  for (const [cycle, blocks] of history.entries()) {
    for (const cells of blocks) {
      assert.equal(cells.filter(cell => cell.sum !== null).length, cycle);
    }
  }
  for (const cells of history.at(-1)) {
    const read = key => parseInt(cells.map(cell => cell[key]).join(''), 2);
    assert.equal(read('sum'), read('a') + read('b'));
  }
});

test('la tour de contrôle avance ses automates et conserve le détail lors d’un retour arrière', () => {
  const scene = getScene('automate-terminal').create({ style: 'monitoring' });
  const earlier = scene.sample(5);
  const later = scene.sample(scene.duration);
  assert.equal(earlier.tapes.length, 3);
  assert.ok(later.tapes.every((tape, i) => tape.step > earlier.tapes[i].step && tape.rows[tape.step]));
  assert.notDeepEqual(later.wave.grid, scene.sample(scene.duration - 1 / 9).wave.grid);
  assert.notDeepEqual(later.brain.grid, earlier.brain.grid);
  assert.notDeepEqual(later.ant.grid, earlier.ant.grid);
  assert.ok(later.detail.x + later.detail.width <= later.wave.width);
  assert.ok(later.detail.y + later.detail.height <= later.wave.height);
  assert.deepEqual(scene.sample(5), earlier);
});

test('la carte moderne envoie ses impulsions sur ses connexions et révèle le résultat en un flash', () => {
  const { create } = getScene('composants-faillibles');
  const original = create().sample(20.25);
  const modern = create({ style: 'circuit-moderne' });
  const ending = modern.sample(20.25);
  assert.deepEqual(ending.layout.chips, original.layout.chips);
  assert.ok(ending.pulses.length > 0);
  assert.ok(ending.layout.pulses.every(pulse => ending.layout.connections[pulse.index]));
  assert.ok(ending.layout.faults.length > original.layout.faults.length * 2);
  assert.equal(modern.sample(17.44).glow, 0);
  assert.equal(modern.sample(17.6).glow, 1);
  assert.ok(ending.faults.length > 0);
});

test('les boîtiers sont orientés par un graphe connecté de degré deux à quatre', () => {
  const { layout } = getScene('composants-faillibles').create({ style: 'circuit-moderne' }).sample(0);
  const { footprints, paths, reverse } = modernWiring(layout);
  const neighbors = layout.chips.map(() => []);
  const directions = layout.chips.map(() => new Set());
  assert.equal(paths.length, layout.connections.length);
  for (const [i, [a, b]] of layout.connections.entries()) {
    const sideA = a.row === b.row ? 1 : 2, sideB = (sideA + 2) % 4;
    neighbors[a.index].push(b.index);
    neighbors[b.index].push(a.index);
    directions[a.index].add(sideA);
    directions[b.index].add(sideB);
    const first = footprints[a.index].pads[sideA], second = footprints[b.index].pads[sideB];
    assert.ok(first.length > 0);
    assert.equal(first.length, second.length);
    assert.deepEqual(paths[i].points[0], first[Math.floor(first.length / 2)].tip);
    assert.deepEqual(paths[i].points.at(-1), second[Math.floor(second.length / 2)].tip);
    assert.deepEqual(reverse[i].points, paths[i].points.toReversed());
  }
  assert.deepEqual(new Set(neighbors.map(adjacent => adjacent.length)), new Set([2, 3, 4]));
  const reached = new Set([0]);
  for (const index of reached) for (const neighbor of neighbors[index]) reached.add(neighbor);
  assert.equal(reached.size, layout.chips.length);
  for (const { chip, side } of layout.exits) directions[chip.index].add(side);
  const patterns = directions.map(sides => [...sides].sort().join(''));
  for (const pattern of ['01', '02', '13', '012', '013', '023', '123', '0123']) assert.ok(patterns.includes(pattern));
  for (const [i, part] of footprints.entries()) {
    const sides = part.pads.flatMap((pads, side) => pads.length ? [side] : []);
    assert.deepEqual(sides.join(''), patterns[i]);
  }
});

test('les pistes relient des broches et seuls les départs du pourtour finissent au bord', () => {
  const { layout } = getScene('composants-faillibles').create({ style: 'circuit-moderne' }).sample(0);
  const { footprints, traces, edgeTraces } = modernWiring(layout);
  const padTips = new Set(footprints.flatMap(footprint => footprint.pads.flat().map(pad => String(pad.tip))));
  const endpoints = new Set();
  for (const { points } of traces) {
    const start = String(points[0]), end = String(points.at(-1));
    assert.ok(padTips.has(start) && padTips.has(end));
    endpoints.add(start).add(end);
  }
  assert.ok(edgeTraces.length > 0);
  for (const { points, axis } of edgeTraces) {
    const start = String(points[0]);
    assert.ok(padTips.has(start) && !endpoints.has(start));
    assert.equal(Math.abs(points.at(-1)[axis]), (axis === 0 ? BOARD_W : BOARD_H) / 2);
    endpoints.add(start);
  }
  assert.deepEqual(endpoints, padTips);
});
