import assert from 'node:assert/strict';
import test from 'node:test';
import { getScene } from '../scenes/registry.js';
import { architectureHistory, turingHistory } from '../scenes/intro-scenes.js';
import { additionHistory } from '../scenes/terminal-addition.js';
import { BOARD_H, BOARD_W, modernWiring } from '../scenes/modern-wiring.js';
import { majorityStep } from '../simulation.js';
import { EXPERIMENT_TIMES } from '../scenes/toom-experiments.js';
import { COMPARISON_START, OPENING_DURATION, WRAP_DURATION, WRAP_START } from '../scenes/toom-part-one.js';

test('les indices du cerveau suivent la narration de haut en bas, puis de gauche à droite', () => {
  const scene = getScene('cerveau').create();
  const positions = [
    ['component', 290, 264], ['noise', 290, 765], ['clock', 1630, 264], ['reliable', 1630, 765],
  ];
  for (const [i, time] of [5.1, 9.7, 14.2, 18.9].entries()) {
    const visible = scene.sample(time).properties.filter(property => property.opacity > 0);
    assert.deepEqual(visible.map(({ kind, x, y }) => [kind, x, y]), positions.slice(0, i + 1));
  }
});

test('la redondance augmente le nombre de cellules et laisse un seul bit logique par groupe', () => {
  const scene = getScene('densite-information').create();
  const opening = scene.sample(8);
  assert.deepEqual(opening.stable.map(state => state.bits.filter(Boolean).length), [5, 4, 6, 5]);
  assert.deepEqual(opening.stable.map(state => state.noise), [5, 4, 6, 5].map(count => count / 24));
  assert.ok(opening.stable.every(state => state.opacity === 1 && state.bits.length === 24));
  assert.deepEqual([11.5, 14.5, 17.5, 20.5].map(time =>
    scene.sample(time).comparisons.filter(size => size.opacity === 1).length), [1, 2, 3, 4]);
  const end = scene.sample(scene.duration);
  assert.equal(end.limit, 1);
  for (const key of ['bundle', 'grid']) {
    const groups = end.comparisons.map(size => size[key]);
    for (const [index, group] of groups.entries()) {
      assert.equal(group.density, 1 / group.bits.length);
      assert.equal(group.bit, key === 'bundle' ? 1 : 0);
      assert.ok(group.bits.filter(bit => bit === group.bit).length > group.bits.length / 2);
      if (index > 0) assert.ok(group.density < groups[index - 1].density);
    }
  }
  assert.deepEqual(scene.sample(8), opening);
});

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

test('la scène de Toom déroule les perturbations et révèle la majorité en croix', () => {
  const scene = getScene('toom-partie-1').create();
  const ones = seconds => scene.sample(seconds).state.filter(bit => bit === 1).length;
  assert.ok(scene.sample(1).state.every(bit => bit === -1));
  assert.ok(scene.sample(3).state.includes(-1));
  assert.ok(ones(5) > 0 && ones(5) < 64);
  assert.ok(scene.sample(9).state.every(bit => bit === 0));
  assert.ok(scene.sample(11.25).flashes.some(flash => flash.kind === 'noise'));
  const firstVote = scene.sample(25 + WRAP_DURATION);
  assert.equal(firstVote.highlights.length, 5);
  assert.equal(firstVote.vote, 0);
  assert.equal(firstVote.cue.emphasis, 'isolated');
  assert.deepEqual(firstVote.state, scene.sample(20).state);
  assert.equal(firstVote.flashes.length, 0);
  assert.equal(scene.sample(26.4 + WRAP_DURATION).state[firstVote.cue.target], 0);
  assert.equal(scene.sample(30 + WRAP_DURATION).cue.emphasis, 'tint');
  assert.equal(ones(38.5 + WRAP_DURATION), 0);
});

test('la parenthèse modulo fige les cellules puis reprend la même démonstration', () => {
  const scene = getScene('toom-partie-1').create();
  const before = scene.sample(WRAP_START - .01);
  const after = scene.sample(WRAP_START + WRAP_DURATION);
  for (const elapsed of [0, 3.5, 7.5, 9.4]) {
    const frame = scene.sample(WRAP_START + elapsed);
    assert.ok(Math.abs(frame.wrap - elapsed) < 1e-8);
    assert.deepEqual(frame.state, before.state);
  }
  assert.equal(after.wrap, undefined);
  assert.deepEqual(after.state, before.state);
  assert.deepEqual(after.highlights, before.highlights);
  assert.deepEqual(after.cue, before.cue);
  assert.equal(after.vote, before.vote);
});

test('les quatre croix maintiennent le carré et Toom l’érode depuis le coin nord-ouest', () => {
  const scene = getScene('toom-partie-1').create();
  const sample = t => scene.sample(t + WRAP_DURATION);
  const square = sample(42).state;
  assert.equal(square.filter(bit => bit === 1).length, 4);
  const targets = new Set();
  for (const seconds of [46, 50, 54, 58]) {
    const snapshot = sample(seconds);
    assert.deepEqual(snapshot.state, square);
    assert.equal(snapshot.highlights.length, 5);
    assert.equal(snapshot.vote, 1);
    assert.equal(snapshot.cue.emphasis, 'outline');
    assert.equal(snapshot.flashes.length, 0);
    targets.add(snapshot.cue.target);
  }
  assert.deepEqual(targets, new Set([27, 28, 35, 36]));
  const toom = sample(64);
  assert.deepEqual(toom.highlights, [27, 19, 26]);
  assert.equal(toom.vote, 0);
  assert.equal(toom.cue.emphasis, 'outline');
  for (const [seconds, count] of [[66, 3], [70, 2], [74, 1], [79, 0]]) {
    assert.equal(sample(seconds).state.filter(bit => bit === 1).length, count);
  }
});

test('le défaut irrégulier suit les pas toriques synchrones et la dernière image tient', () => {
  const scene = getScene('toom-partie-1').create();
  const sample = t => scene.sample(t + WRAP_DURATION);
  let state = sample(86).state;
  assert.equal(state.filter(bit => bit === 1).length, 22);
  let at = 89;
  for (let step = 0; state.includes(1); step++) {
    assert.ok(step < 16);
    const next = majorityStep(state, 8, -1);
    const spread = next.changed.filter(index => next.state[index] === 1);
    const shown = sample(at + .01);
    assert.deepEqual([...shown.state], [...next.state]);
    assert.deepEqual(shown.flashes.find(flash => flash.kind === 'spread')?.cells ?? [], spread);
    const vote = sample(at - (spread.length ? .45 : .15));
    assert.equal(vote.cue.emphasis, 'tint');
    if (spread.length) assert.equal(vote.vote, 1);
    state = next.state;
    at += spread.length ? 2.85 : 1.1;
  }
  const hold = scene.chapters.find(chapter => chapter.title === 'Grille restaurée').time;
  assert.ok(OPENING_DURATION - hold > 7);
  assert.ok(scene.sample(hold + 1).state.every(bit => bit === 0));
  assert.deepEqual(scene.sample(hold + 1).state, scene.sample(OPENING_DURATION - 1).state);
  assert.equal(scene.sample(hold + 1).flashes.length, 0);
});

test('le suivi compte les défauts affichés et se fige avant le retour au centre', () => {
  const scene = getScene('toom-partie-1').create();
  const sample = t => scene.sample(OPENING_DURATION + t);
  const T = EXPERIMENT_TIMES;
  const beforeArrival = sample(T.smallRun - .9);
  const afterArrival = sample(T.smallRun - .4);
  assert.ok(beforeArrival.camera.x > afterArrival.camera.x);
  assert.equal(beforeArrival.monitor.alpha, 0);
  assert.ok(afterArrival.monitor.alpha > 0);
  assert.equal(afterArrival.camera.x, sample(T.smallRun).camera.x);
  const counts = Array.from({ length: 60 }, (_, i) => {
    const frame = sample(T.smallRun + .05 + i * .32);
    assert.equal(frame.monitor.count, frame.state.filter(bit => bit === 1).length);
    return frame.monitor.count;
  });
  assert.ok(Math.max(...counts) > 3);
  const stopped = sample(T.smallStop + .2);
  const fading = sample(T.fade + .5);
  assert.deepEqual(fading.state, stopped.state);
  assert.equal(fading.monitor.time, stopped.monitor.time);
  assert.ok(fading.monitor.alpha < stopped.monitor.alpha);
  assert.equal(sample(T.shiftBack + 2.7).camera.x, 960);
});

test('une colonne complète tient, le segment issu de l’agrandissement s’érode', () => {
  const scene = getScene('toom-partie-1').create();
  const sample = t => scene.sample(OPENING_DURATION + t);
  const T = EXPERIMENT_TIMES;
  const column = sample(T.enlarge - .1).state;
  assert.deepEqual(majorityStep(column, 8, -1).state, column);
  const extended = sample(T.segment - .1).state;
  for (let row = 0; row < 10; row++) for (let col = 0; col < 10; col++) {
    assert.equal(extended[row * 10 + col], row > 0 && row < 9 && col > 0 && col < 9 ? column[(row - 1) * 8 + col - 1] : 0);
  }
  const halfway = sample(T.segment + .59 * 4 + .05);
  assert.equal(halfway.state.filter(bit => bit === 1).length, 4);
  assert.ok(sample(T.field - .1).state.every(bit => bit === 0));
});

test('la grille étendue se fige à sa première majorité de 1', () => {
  const scene = getScene('toom-partie-1').create();
  const ramp = OPENING_DURATION + EXPERIMENT_TIMES.ramp;
  const early = scene.sample(ramp + 6);
  const { time } = scene.chapters.find(chapter => chapter.title === 'Bascule vers 1');
  const before = scene.sample(time - .001);
  const failed = scene.sample(time);
  const held = scene.sample(COMPARISON_START - .1);
  assert.equal(early.size, 36);
  assert.ok(early.camera.crop < 1080);
  assert.ok(early.monitor.probability < failed.monitor.probability);
  assert.equal(early.monitor.logical, 0);
  assert.equal(before.monitor.logical, 0);
  assert.equal(before.stopped, false);
  assert.equal(failed.monitor.logical, 1);
  assert.equal(failed.monitor.count, failed.state.filter(bit => bit === 1).length);
  assert.equal(failed.monitor.time, failed.monitor.lossAt);
  assert.equal(failed.phase, 'wide-failure');
  assert.equal(failed.stopped, true);
  assert.equal(failed.flashes.length, 0);
  assert.deepEqual(held.state, failed.state);
  assert.deepEqual(held.monitor, failed.monitor);
});

test('la comparaison lance les tailles ensemble et fige chaque grille à sa propre bascule', () => {
  const scene = getScene('toom-partie-1').create();
  const sample = t => scene.sample(COMPARISON_START + t).comparison;
  const setup = sample(10);
  assert.equal(setup.left.size, 8);
  assert.ok(setup.left.monitor.probability > setup.right[0].monitor.probability);
  assert.equal(setup.arrows, 1);
  assert.ok(setup.rightAlpha.every(alpha => alpha === 0));
  assert.equal(setup.left.stopped, true);
  const running = sample(16).right;
  assert.deepEqual(running.map(frame => frame.monitor.time), [2, 2]);
  assert.ok(running.every(frame => !frame.stopped));
  const middle = sample(28);
  const [smaller, larger] = middle.right;
  assert.deepEqual([smaller.size, larger.size], [7, 8]);
  assert.equal(smaller.stopped, true);
  assert.equal(larger.stopped, false);
  assert.ok(larger.monitor.time > smaller.monitor.time);
  assert.equal(smaller.monitor.probability, larger.monitor.probability);
  assert.ok(smaller.monitor.count * 2 > smaller.state.length);
  assert.ok(larger.monitor.count * 2 < larger.state.length);
  assert.ok(larger.monitor.lossAt - smaller.monitor.lossAt > 10);
  const end = sample(scene.duration - COMPARISON_START);
  for (const frame of [end.left, ...end.right]) {
    assert.equal(frame.stopped, true);
    assert.equal(frame.monitor.time, frame.monitor.lossAt);
    assert.ok(frame.monitor.count * 2 > frame.state.length);
    assert.equal(frame.monitor.count, frame.state.filter(bit => bit === 1).length);
    assert.equal(frame.flashes.length, 0);
  }
  for (const [index, frame] of end.right.entries()) {
    const chapter = scene.chapters.find(({ title }) => title === `Bascule de la grille ${frame.size} × ${frame.size}`);
    assert.equal(scene.sample(chapter.time - .01).comparison.right[index].stopped, false);
    assert.deepEqual(scene.sample(chapter.time).comparison.right[index], frame);
  }
  assert.deepEqual(end.left, setup.left);
  assert.deepEqual(end.right[0], smaller);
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
  const graphite = create({ style: 'circuit-graphite' });
  assert.deepEqual(graphite.sample(5.55), modern.sample(5.55));
  assert.deepEqual(graphite.sample(20.25), ending);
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
