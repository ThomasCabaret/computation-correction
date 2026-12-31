import { STABLE_VECTOR_ERRORS } from '../illustrations/bruit-stable.js';
import { createRandom } from '../simulation.js';
import { film, smooth } from './intro-scenes.js';

const ID = 'densite-information';
const STABLE = STABLE_VECTOR_ERRORS.map(errors => {
  const bits = Array.from({ length: 24 }, (_, i) => Number(errors.includes(i)));
  return { bits, noise: errors.length / bits.length };
});
const SIZES = [
  { copies: 8, side: 4, at: 10.6 },
  { copies: 16, side: 6, at: 13.5 },
  { copies: 24, side: 9, at: 16.4 },
  { copies: 40, side: 12, at: 19.3 },
];

export function createInformationDensityScene() {
  const random = createRandom(1969);
  function representation(count, bit) {
    const cells = Array.from({ length: count }, (_, index) => ({ index, order: random() }));
    cells.sort((a, b) => a.order - b.order);
    const bits = Array(count).fill(bit);
    for (const cell of cells.slice(0, Math.round(count * .15))) bits[cell.index] ^= 1;
    return { bits, bit, density: 1 / count };
  }
  const sizes = SIZES.map(({ copies, side, at }) => ({
    at, side, bundle: representation(copies, 1), grid: representation(side ** 2, 0),
  }));
  return film(ID, 'Redondance et densité d’information', 29, [
    [0, 'Un bit bruité au fil des cycles'], [10.6, 'Un bit par faisceau ou mémoire'], [22, 'La densité tend vers zéro'],
  ], time => ({
    stable: STABLE.map((state, index) => ({ ...state, opacity: smooth((time - index * 2.3 + .8) / .55) })),
    stableOpacity: 1 - smooth((time - 9.1) / 1.05),
    comparisons: sizes.map(size => ({ ...size, opacity: smooth((time - size.at) / .65) })),
    comparisonOpacity: smooth((time - 10.3) / .7),
    limit: smooth((time - 22) / 1.2),
  }));
}
