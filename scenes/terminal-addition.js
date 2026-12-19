import { film } from './intro-scenes.js';

const BIT_COUNT = 17;
const ADDITIONS = [[0xad7f, 0x442d], [0x774a, 0xf5b7]];

export function additionHistory() {
  // Each block ends at a fixed zero-carry cell, so both jobs can run on one tape.
  const initial = ADDITIONS.flatMap(([a, b]) => [
    ...Array.from({ length: BIT_COUNT }, (_, i) => ({
      a: (a >> (BIT_COUNT - 1 - i)) & 1,
      b: (b >> (BIT_COUNT - 1 - i)) & 1,
      sum: null, carry: null,
    })),
    { carry: 0 },
  ]);
  const history = [initial];
  for (let tick = 0; tick < BIT_COUNT; tick++) {
    const tape = history[tick];
    history.push(tape.map((cell, index) => {
      if (cell.carry !== null || tape[index + 1].carry === null) return cell;
      const total = cell.a + cell.b + tape[index + 1].carry;
      return { ...cell, sum: total & 1, carry: total >> 1 };
    }));
  }
  return history.map(tape => ADDITIONS.map((_, block) => {
    const start = block * (BIT_COUNT + 1);
    return tape.slice(start, start + BIT_COUNT);
  }));
}

export function createTerminalScene() {
  const history = additionHistory();
  return film('automate-terminal', 'Automate cellulaire · additions binaires', 20, [
    [0, 'Deux additions sur la même bande'], [1.7, 'Retenues de proche en proche'],
    [13.7, 'Les deux résultats sont calculés'],
  ], time => {
    const cycle = Math.max(0, Math.min(BIT_COUNT, Math.floor((time - 1) / 0.74)));
    return {
      cycle, phase: cycle === 0 ? 'input' : cycle < BIT_COUNT ? 'propagate' : 'complete',
      history: history.slice(0, cycle + 1),
    };
  });
}
