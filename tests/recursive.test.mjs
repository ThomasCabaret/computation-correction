import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecursiveMotif, recursiveBit, createRecursiveScene, RECURSIVE_BLOCK } from '../scenes/recursive-colonies.js';
import { ecaStep } from '../volume-simulation.js';

test('le motif illustratif vient de huit pas de la règle 54', () => {
  const motif = createRecursiveMotif();
  for (let row = 1; row < 8; row++) assert.deepEqual(motif[row], ecaStep(motif[row - 1], 54));
  for (const x of [0, 7]) for (const y of [0, 7]) assert.equal(motif[y][x], 0);
});

test('chaque tuile se retrouve exactement au niveau suivant, sur les deux côtés de l’origine', () => {
  const motif = createRecursiveMotif();
  for (let x = -12; x <= 12; x++) for (let y = -12; y <= 12; y++) {
    let ones = 0;
    for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) {
      const bit = recursiveBit(8 * x + u, 8 * y + v);
      assert.equal(bit, recursiveBit(x, y) ^ motif[v][u]); ones += bit;
    }
    assert.equal(Number(ones > 32), recursiveBit(x, y), 'la couleur majoritaire révèle la cellule parente');
  }
});

test('le raccord conserve cadrage, données et horloge lors du changement de niveau', () => {
  const scene = createRecursiveScene(), start = scene.sample(0);
  assert.equal(scene.loop, true); assert.equal(scene.metadata.analogy, true);
  for (const time of [24, 48, 72, 96]) {
    const frame = scene.sample(time);
    assert.deepEqual(frame.fine, start.fine); assert.deepEqual(frame.parent, start.parent);
    assert.equal(frame.blend, start.blend); assert.equal(frame.blockGrid, start.blockGrid);
    assert.equal(frame.level, time / 24);
  }
  const previous = scene.sample(24 - 1e-8), next = scene.sample(24);
  assert.ok(Math.abs(previous.parent.side - next.fine.side) < 1e-6);
  assert.ok(Math.abs(previous.parent.center[1] - next.fine.center[1]) < 1e-6);
  assert.ok(Math.abs(previous.microscopicClock - next.microscopicClock) < 1e-5);
  for (let i = 0; i <= 1440; i++) {
    const frame = scene.sample(i / 60);
    assert.ok(frame.fine.rows <= 24 * frame.zoomFactor + 1e-7);
    if (frame.blend > 0) assert.equal(frame.fine.rows % RECURSIVE_BLOCK, 0);
    assert.ok(frame.timeAcceleration >= 1);
  }
  const before = scene.sample(18); scene.sample(91); assert.deepEqual(scene.sample(18), before);
});
