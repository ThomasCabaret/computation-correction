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
  assert.equal(scene.sample(0).view.side, 24, 'l’état initial entier est visible avant le gros plan');
  assert.ok(scene.sample(4.6).event && !scene.sample(4.6).event.accepted);
  assert.ok(scene.sample(6.6).event.reads.some(read => read.previous));
  for (const time of [0, 3, 5, 7, 12, 20, 29, 34, 45, 55, 60]) {
    const frame = scene.sample(time);
    for (const column of frame.columns) assert.ok(column.every(cell => cell.time <= time));
    for (let i = 0; i < history.width; i++) assert.ok(Math.abs(frame.ages[i] - frame.ages[(i + 1) % history.width]) <= 1);
  }
  const before = scene.sample(29); scene.sample(55); assert.deepEqual(scene.sample(29), before);
  assert.deepEqual(buildAsyncHistory(), history);
  assert.ok(scene.sample(29).maxAge - scene.sample(29).minAge >= 3, 'un front nettement irrégulier');
});
