import test from 'node:test';
import assert from 'node:assert/strict';
import { AsyncAutomaton } from '../async-simulation.js';
import { buildAsyncHistory, createAsynchronousScene } from '../scenes/asynchronous.js';
import { createRandom } from '../simulation.js';
import { ecaStep } from '../volume-simulation.js';

test('la cellule trop avancée attend, puis ses voisines lisent sa mémoire précédente', () => {
  const initial = Uint8Array.of(0, 1, 0, 1, 1), model = new AsyncAutomaton({ initial });
  assert.equal(model.activate(2).accepted, true);
  const before = structuredClone(model.cells);
  assert.equal(model.activate(2).accepted, false);
  assert.deepEqual(model.cells, before, 'une tentative refusée ne modifie aucun champ');
  const result = model.activate(1);
  assert.equal(result.accepted, true);
  assert.deepEqual(result.reads[2], { col: 2, previous: true, bit: initial[2] });
  assert.equal(result.bit, ecaStep(initial, 54)[1]);
  assert.deepEqual(Object.keys(model.cells[2]).sort(), ['current', 'phase', 'previous']);
});

test('les histoires locales suivent exactement cinq règles synchrones malgré les ordres et retards', () => {
  for (const rule of [30, 54, 90, 110, 150]) for (const seed of [1, 7, 42]) {
    const random = createRandom(seed), width = 17;
    const initial = Uint8Array.from({ length: width }, () => Number(random() < 0.5));
    const reference = [initial], model = new AsyncAutomaton({ initial, rule }), ages = new Uint16Array(width);
    for (let attempt = 0; attempt < 4000; attempt++) {
      const index = Math.floor(random() * width);
      if (attempt < 500 && index === 8) continue; // temporarily starve one site
      const result = model.activate(index);
      if (result.accepted) {
        const row = ++ages[index];
        while (reference.length <= row) reference.push(ecaStep(reference.at(-1), rule));
        assert.equal(result.bit, reference[row][index]);
        assert.equal(model.cells[index].previous, reference[row - 1][index]);
        assert.equal(model.cells[index].phase, row % 3, 'le passage 2 → 0 ne perd pas le temps logique');
      }
      for (let i = 0; i < width; i++) assert.ok(Math.abs(ages[i] - ages[(i + 1) % width]) <= 1);
    }
    assert.ok(Math.min(...ages) > 10, 'le calcul reprend après le retard local');
  }
});

test('deux mises à jour voisines permutent sans changer le résultat', () => {
  const initial = [1, 0, 1, 1, 0];
  const a = new AsyncAutomaton({ initial }), b = new AsyncAutomaton({ initial });
  a.activate(1); a.activate(2); b.activate(2); b.activate(1);
  assert.deepEqual(a.cells, b.cells);
});

test('la scène ne dévoile que des carrés calculés et son front reste causal', () => {
  const history = buildAsyncHistory(), reference = [history.initial];
  const maxRow = Math.max(...history.columns.map(column => column.length));
  while (reference.length < maxRow) reference.push(ecaStep(reference.at(-1), history.rule));
  for (let col = 0; col < history.width; col++) for (let row = 0; row < history.columns[col].length; row++) {
    assert.equal(history.columns[col][row].bit, reference[row][col]);
  }
  const scene = createAsynchronousScene();
  const synchronous = scene.sample(5);
  assert.equal(synchronous.phase, 'synchronous');
  assert.deepEqual(synchronous.synchronous.slice(0, reference.length), reference.slice(0, synchronous.synchronous.length));
  assert.equal(scene.sample(11.25).modifiedOpacity, 0);
  const diagram = scene.sample(13.5);
  assert.equal(diagram.modifiedOpacity, 1);
  assert.equal(diagram.previousOpacity, 0);
  assert.equal(diagram.clockOpacity, 0);
  assert.equal(diagram.clock, 1);
  assert.notEqual(diagram.current, diagram.previous);
  assert.equal(scene.sample(16).previousOpacity, 1);
  assert.equal(scene.sample(16).clockOpacity, 0);
  assert.equal(scene.sample(19).clockOpacity, 1);
  assert.equal(scene.sample(20).clock, diagram.clock);
  assert.equal(scene.sample(24).view.side, 24, 'l’état initial entier est visible avant le gros plan');
  const waiting = scene.sample(39.1);
  assert.equal(waiting.event.accepted, false);
  assert.deepEqual(scene.sample(38.9).ages, waiting.ages);
  assert.ok(waiting.maxAge - waiting.minAge >= 3, 'le front se forme avant les deux cas commentés');
  const reading = scene.sample(49);
  const previous = reading.event.reads.find(read => read.previous);
  assert.equal(previous.row, reading.ages[previous.col] - 1);
  assert.notEqual(reading.columns[previous.col].at(-1).bit, previous.bit, 'la différence est visible');
  const updated = scene.sample(52.1);
  assert.equal(updated.ages[updated.event.index], reading.ages[updated.event.index] + 1);
  for (const time of [24, 28, 33, 39, 49, 52, 60, 65, 74, 84, 88]) {
    const frame = scene.sample(time);
    for (const column of frame.columns) assert.ok(column.every(cell => cell.time <= time));
    for (let i = 0; i < history.width; i++) assert.ok(Math.abs(frame.ages[i] - frame.ages[(i + 1) % history.width]) <= 1);
  }
  const before = scene.sample(49); scene.sample(83); assert.deepEqual(scene.sample(49), before);
  assert.deepEqual(buildAsyncHistory(), history);
});
