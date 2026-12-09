import test from 'node:test';
import assert from 'node:assert/strict';
import { createRandom, neighborhood, majorityStep, noiseStep, planCycle, readMemory } from '../simulation.js';

test('nord et est traversent les bords périodiques', () => {
  assert.deepEqual(neighborhood(0, 8), [0, 56, 1]);
  assert.deepEqual(neighborhood(7, 8), [7, 63, 0]);
});

test('les deux états uniformes sont fixes sans bruit', () => {
  for (const bit of [0, 1]) {
    const state = new Uint8Array(64).fill(bit);
    const result = planCycle(state, 8, 0, createRandom());
    assert.deepEqual(result.after, state);
    assert.deepEqual(result.changed, []);
  }
});

test('un défaut isolé est érodé en un cycle', () => {
  const state = new Uint8Array(64); state[27] = 1;
  const result = majorityStep(state, 8);
  assert.equal(result.state.reduce((a, b) => a + b), 0);
  assert.deepEqual(result.changed, [27]);
  assert.equal(state[27], 1, 'l’état source reste intact');
});

test('la majorité utilise toujours le même instant, sans mise à jour en place', () => {
  const state = new Uint8Array(64); state[0] = 1; state[1] = 1;
  const result = majorityStep(state, 8);
  assert.equal(result.state[0], 1);
  assert.equal(result.state[1], 0);
  assert.equal(result.state[56], 0);
  // Cross-check every possible 3×3 input against a separately indexed reference.
  for (let bits = 0; bits < 512; bits++) {
    const before = Uint8Array.from({ length: 9 }, (_, i) => (bits >> i) & 1);
    const expected = Uint8Array.from({ length: 9 }, (_, i) => {
      const row = Math.floor(i / 3), col = i % 3;
      return Number(before[i] + before[((row + 2) % 3) * 3 + col] + before[row * 3 + (col + 1) % 3] >= 2);
    });
    assert.deepEqual(majorityStep(before, 3).state, expected);
  }
});

test('le bruit inverse chaque bit choisi après la majorité', () => {
  const state = Uint8Array.from([0, 1, 1, 0]);
  assert.deepEqual(noiseStep(state, 0, () => 0).state, state);
  assert.deepEqual(noiseStep(state, 1, () => 0.5).state, Uint8Array.from([1, 0, 0, 1]));
  const source = new Uint8Array(64); source[27] = 1;
  const result = planCycle(source, 8, 1, () => 0.5);
  assert.ok(result.after.every(bit => bit === 1));
});

test('mêmes graines et paramètres : mêmes trajectoires', () => {
  const a = createRandom(123), b = createRandom(123);
  let stateA = new Uint8Array(64), stateB = new Uint8Array(64);
  for (let i = 0; i < 200; i++) {
    stateA = planCycle(stateA, 8, i / 1000, a).after;
    stateB = planCycle(stateB, 8, i / 1000, b).after;
    assert.deepEqual(stateA, stateB);
  }
});

test('lecture logique distincte du nombre de défauts ; égalité explicite', () => {
  const state = new Uint8Array(64); state.fill(1, 0, 31);
  assert.deepEqual(readMemory(state), { ones: 31, logical: 0, errors: 31 });
  state[31] = 1;
  assert.equal(readMemory(state).logical, null);
  state[32] = 1;
  assert.equal(readMemory(state).logical, 1);
});
