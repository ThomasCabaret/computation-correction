import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRecursiveHierarchy, createRecursiveScene, emulatorChild, terminalCarrier,
  EMULATOR_LEVELS, EMULATOR_PALETTE, TERMINAL_PALETTE, RECURSIVE_DURATION } from '../scenes/recursive-colonies.js';
import { ecaStep } from '../volume-simulation.js';

test('le terminal suit la règle 110 et son code couleur est distinct de celui de l’émulateur', () => {
  const history = buildRecursiveHierarchy();
  for (let t = 1; t < history.rows; t++) assert.deepEqual(history.terminal[t], ecaStep(history.terminal[t - 1], 110));
  assert.equal(EMULATOR_PALETTE.length, 8); assert.equal(TERMINAL_PALETTE.length, 2);
  assert.ok(EMULATOR_PALETTE.every(color => !TERMINAL_PALETTE.includes(color)));
  for (let y = 0; y < 48; y++) for (let x = -24; x < 24; x++) {
    assert.equal(history.stateAt(4, x, y), history.terminal[y][((x % 96) + 96) % 96]);
  }
});

test('chaque couche émule la suivante ; seule la dernière porte un état terminal binaire', () => {
  const history = buildRecursiveHierarchy();
  for (let level = 0; level < EMULATOR_LEVELS; level++) for (let y = 0; y < 6; y++) for (let x = -6; x <= 6; x++) {
    const parent = history.stateAt(level + 1, x, y);
    const carrier = level + 1 === EMULATOR_LEVELS ? terminalCarrier(parent) : parent;
    const counts = [0, 0, 0, 0];
    for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) {
      const state = history.stateAt(level, 8 * x + u, 8 * y + v);
      assert.equal(state, emulatorChild(carrier, u, v)); counts[state]++;
    }
    assert.ok(counts[carrier] > 32, 'la famille dominante permet de retrouver la cellule parente');
    assert.ok(counts.every(count => count > 0), 'quatre familles dans chaque métatuile émuleur');
  }
});

test('les raccords passent à la couche suivante puis révèlent un terminal qui continue et s’arrête', () => {
  const scene = createRecursiveScene();
  assert.equal(scene.loop, false);
  for (const time of [24, 48, 72, 96]) {
    const previous = scene.sample(time - 1e-10), next = scene.sample(time);
    assert.ok(Math.abs(previous.parent.side - next.fine.side) < 1e-6);
    assert.ok(Math.abs(previous.parent.center[1] - next.fine.center[1]) < 1e-6);
    assert.equal(previous.parent.level, next.fine.level);
    assert.equal(previous.parent.role, next.fine.role);
    assert.ok(Math.abs(previous.microscopicClock - next.microscopicClock) < 1e-5);
  }
  for (const time of [0, 19, 24, 43, 48, 67, 72, 87]) {
    const frame = scene.sample(time); assert.equal(frame.terminalBlend, 0);
    assert.equal(frame.fine.role, 'emulator');
  }
  assert.ok(scene.sample(91).terminalBlend > 0 && scene.sample(91).terminalBlend < 1);
  assert.equal(scene.sample(96).fine.role, 'terminal');
  assert.ok(scene.sample(103).fine.rows > scene.sample(96).fine.rows);
  assert.deepEqual(scene.sample(104).fine, scene.sample(RECURSIVE_DURATION).fine);
  assert.equal(scene.sample(RECURSIVE_DURATION).phase, 'final');
  const before = scene.sample(91); scene.sample(108); assert.deepEqual(scene.sample(91), before);
});
