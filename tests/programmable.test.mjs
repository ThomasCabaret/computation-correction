import test from 'node:test';
import assert from 'node:assert/strict';
import { ecaStep } from '../volume-simulation.js';
import { BLOCK, ENCODING_GROUPS, ROW_TOP, buildProgramHistory, colorOf, createProgrammableScene } from '../scenes/programmable-automaton.js';

test('la même règle microscopique lit la règle et l’état initial écrits sur la bande', () => {
  const first = Uint8Array.of(0, 0, 1, 0, 1, 0, 0, 0);
  const second = Uint8Array.of(1, 0, 0, 0, 0, 1, 0, 0);
  for (const [seed, rule] of [[first, 90], [first, 54], [second, 90]]) {
    const history = buildProgramHistory(seed, rule, 12);
    let expected = seed;
    for (const [generation, row] of history.logical.entries()) {
      assert.deepEqual(row, expected);
      for (let tick = generation * BLOCK; tick < (generation + 1) * BLOCK; tick++) {
        for (const [i, bit] of expected.entries()) {
          const block = history.micro[tick].subarray(i * BLOCK, (i + 1) * BLOCK);
          assert.equal(block.filter(state => (colorOf(state) >> 2) === bit).length, 3);
        }
      }
      expected = ecaStep(expected, rule);
    }
  }
});

test('le dézoom retrouve le programme après le remplissage et le déplacement de sa première rangée', () => {
  const scene = createProgrammableScene();
  const opening = scene.sample(8);
  assert.ok(opening.rows > 20);
  assert.ok(opening.examples.every(example => example.inputs.length === 3));
  assert.equal(scene.sample(13.9).rows, 1);
  assert.ok(scene.sample(16).fan.every(progress => progress === 0));
  assert.ok(scene.sample(24).fan.some(progress => progress === 1));
  const encoded = scene.sample(26);
  assert.equal(encoded.fan.filter(progress => progress === 1).length, ENCODING_GROUPS);
  const start = scene.sample(32);
  assert.equal(start.rows, 1);
  assert.equal(start.history.micro[0], encoded.codedRow);
  for (const time of [32, 40, 41, 47, 53, 59, 68]) {
    const frame = scene.sample(time);
    assert.equal(frame.conceptual, true);
    assert.equal(frame.tape.y, ROW_TOP);
    assert.ok(Number.isInteger(frame.rows));
    assert.ok(frame.rows * frame.tape.side <= 840);
  }
  const ending = scene.sample(68);
  assert.equal(ending.rows, ending.history.micro.length);
  assert.ok(ending.tape.side < start.tape.side);
  assert.ok(ending.logicalBlend > 0);
  assert.deepEqual(scene.sample(26), encoded);
});

test('la bande est reprogrammée, puis quatre changements d’échelle révèlent la règle 90', () => {
  const scene = createProgrammableScene();
  assert.equal(scene.sample(73).prefilled, true);
  assert.equal(scene.sample(73).host, false);
  assert.equal(scene.sample(81.5).host, true);
  assert.ok(scene.sample(81.5).fan.every(progress => progress === 1));
  for (const [level, time] of [87, 97, 107, 117, 127].entries()) {
    const frame = scene.sample(time);
    assert.equal(frame.conceptual, true);
    assert.equal(frame.level, level);
    assert.equal(frame.side, 24);
    assert.equal(frame.rows, level === 0 ? 1 : 32);
  }
  const { hierarchy } = scene.sample(129);
  assert.equal(hierarchy.terminalRule, 90);
  assert.equal(hierarchy.terminal[0].reduce((a, b) => a + b), 1);
  assert.deepEqual(hierarchy.terminal[4], ecaStep(hierarchy.terminal[3], 90));
});

test('la comparaison montre une baisse du bruit et le dernier écran encode la profondeur', () => {
  const scene = createProgrammableScene();
  assert.equal(scene.sample(132.23).rows, 0);
  assert.equal(scene.sample(133.6).rows, 1);
  assert.equal(scene.sample(134.4).rows, 1);
  assert.equal(scene.sample(135.2).rows, 2);
  assert.equal(scene.sample(142).rows, 5);
  assert.equal(scene.sample(142).correspondence, 0);
  assert.equal(scene.sample(143.3).pointer, 0);
  assert.equal(scene.sample(143.8).correspondence, 1);
  assert.equal(scene.sample(143.8).rateOpacity, 0);
  assert.equal(scene.sample(144.2).pointer, 1);
  assert.ok(scene.sample(144.2).rateOpacity > 0);
  const comparison = scene.sample(146);
  assert.equal(comparison.phase, 'reliability-comparison');
  const { cells, width, height, directRate, macroRate, focusColumn } = comparison.reliability;
  assert.equal(comparison.rows, height);
  assert.deepEqual([directRate, macroRate], [.04, .03]);
  assert.equal(cells.at(-1).length, width);
  assert.ok(cells.at(-1)[focusColumn]);
  for (const { tile, color } of cells.flat()) {
    const subcells = tile.flatMap(row => [...row]);
    assert.ok(subcells.filter(value => value === color).length > subcells.length / 2);
  }
  const summary = scene.sample(scene.duration);
  assert.equal(summary.phase, 'programming-summary');
  assert.equal(summary.layersShown, summary.depth);
  assert.equal(summary.load, 1);
  assert.equal(summary.result, 1);
});
