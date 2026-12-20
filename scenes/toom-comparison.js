import { smooth } from './intro-scenes.js';
import { cycleRun, sampledCycle, sustainedSwitch } from './toom-runs.js';

const TICK = .28;
const LEFT_START = 2.55;
const RIGHT_START = 14;
const LOW_RATE = .057;

export const COMPARISON_DURATION = 47;

function sampleUntilLoss(run, elapsed, lossAt) {
  const stopped = lossAt !== null && elapsed + 1e-9 >= lossAt;
  const frame = sampledCycle(run, stopped ? lossAt : elapsed, 'comparison');
  frame.monitor.lossAt = lossAt;
  return { ...frame, stopped, flashes: stopped ? [] : frame.flashes };
}

export function createToomComparison(previous) {
  // Select whole reproducible runs. The grids on the right start at zero and use the same rate and cadence.
  const high = cycleRun(8, 40, TICK, 523, () => .17);
  const runs = [
    cycleRun(7, 100, TICK, 8488, () => LOW_RATE),
    cycleRun(8, 100, TICK, 21235, () => LOW_RATE),
  ];
  const losses = [high, ...runs].map(run => sustainedSwitch(run));
  const chapters = [
    [0, 'Comparaison des deux régimes'],
    [LEFT_START, 'Fort taux de défaillance'],
    [RIGHT_START, 'Même taux, deux tailles'],
  ];
  for (const [i, run] of runs.entries()) {
    const loss = losses[i + 1];
    if (loss !== null) chapters.push([RIGHT_START + loss, `Bascule de la grille ${run.size} × ${run.size}`]);
  }
  chapters.sort(([a], [b]) => a - b);

  function sample(time) {
    const left = sampleUntilLoss(high, time - LEFT_START, losses[0]);
    const right = runs.map((run, i) => sampleUntilLoss(run, time - RIGHT_START, losses[i + 1]));
    return {
      ...left,
      phase: 'threshold-comparison',
      comparison: {
        left, right, previous,
        previousAlpha: 1 - smooth(time / 1.27),
        leftAlpha: smooth((time - .8) / 1.45),
        arrows: smooth((time - 1.7) / .85),
        rightAlpha: [smooth((time - 10.85) / 1.16), smooth((time - 11.55) / 1.16)],
      },
    };
  }
  return { chapters, sample };
}
