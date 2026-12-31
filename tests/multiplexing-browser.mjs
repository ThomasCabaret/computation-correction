import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { BUNDLE_READ_AT, BUNDLE_READ_DURATION, MULTIPLEXING_WITH_VIEWS_DURATION, TOPOLOGY_AT, TOPOLOGY_DURATION } from '../scenes/multiplexing.js';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const base = process.env.BASE_URL || 'http://127.0.0.1:8080';
const extended = time => time + BUNDLE_READ_DURATION;
const restored = time => extended(time) + TOPOLOGY_DURATION;
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(`${base}/scenes.html?scene=von-neumann&style=vues-orthographiques&paused&clean`);
  await page.waitForFunction(() => window.scenePlayer);
  await mkdir('tmp/multiplexing', { recursive: true });
  for (const [name, time] of [['circuit', 1], ['input-digits', 2.8], ['values', 11.4], ['positioning', 18], ['single-3d', 20],
    ['copies', BUNDLE_READ_AT], ['stack-pass', BUNDLE_READ_AT + 4], ['readout', BUNDLE_READ_AT + 10],
    ['stack-reset', BUNDLE_READ_AT + BUNDLE_READ_DURATION],
    ['restoration', extended(32)], ['detail-regular', extended(35.9)], ['detail-before', extended(37.5)],
    ['compute-faults', extended(40)], ['shuffle', extended(43.8)], ['majority', extended(46)],
    ['topology', TOPOLOGY_AT + 6], ['wide', restored(56)], ['compute-layers', restored(58)],
    ['restoration-layers', restored(60.5)], ['noisy', restored(78)], ['side-gray', restored(101.3)],
    ['side', restored(104.8)], ['overhead-gray', restored(110.3)], ['overhead', restored(113.8)],
    ['above-threshold', restored(123)], ['final', MULTIPLEXING_WITH_VIEWS_DURATION]]) {
    const info = await page.evaluate(t => scenePlayer.seek(t), time);
    assert.equal(info.id, 'von-neumann'); assert.equal(info.width, 1920); assert.equal(info.height, 1080);
    const labels = { 'input-digits': 8, values: 18, readout: 1, topology: 2, 'above-threshold': 2, final: 6 };
    assert.equal(info.textLabels, labels[name] ?? 0); assert.equal(info.playing, false);
    assert.ok(info.inputScreenX < info.outputScreenX, 'les entrées restent à gauche des sorties');
    if (time === 18 || time === 20) assert.equal(info.copies, 1);
    if (time >= 24) assert.equal(info.copies, 6);
    if (time >= extended(32)) assert.equal(info.majorityGates, 6 * 38);
    if (['copies', 'stack-reset', 'restoration'].includes(name)) {
      assert.equal(info.bundleBoxes, 18);
      assert.ok(info.bundleValues.every(box => box.bit === null), 'faisceaux gris avant la propagation');
    }
    if (name === 'readout') {
      assert.equal(info.majorityGates, 0);
      assert.deepEqual(new Set(info.readout.bits), new Set([0, 1]));
      assert.equal(info.bundleValues.find(box => box.role === 'output' && box.signal === info.readout.signal).bit, info.readout.result);
    }
    if (name === 'majority') {
      assert.equal(info.selectedBundles.length, 1);
      assert.equal(info.selectedBundle.raw.filter(Boolean).length, 2);
      assert.equal(info.selectedBundle.restored.filter(Boolean).length, 1);
      assert.equal(info.visibleComputeGates, 6);
      assert.equal(info.visibleComputeTypes.length, 1);
      assert.equal(info.wiringMix, 1);
      assert.equal(info.faultGlows, 2);
      assert.equal(info.repairGlows, 1);
    }
    if (name === 'noisy') assert.ok(info.faultGlows > 0);
    if (name.startsWith('side') || name.startsWith('overhead')) {
      assert.equal(info.view, name.split('-')[0]);
      assert.equal(info.projection, 'orthographic');
      if (name.endsWith('-gray')) assert.ok(info.bundleValues.every(box => box.bit === null));
      else assert.ok(info.bundleValues.some(box => box.role === 'output' && box.bit !== null));
    }
    if (name === 'topology') assert.equal(info.topologyWires, 6);
    if (name === 'final') {
      assert.ok(info.bundleValues.some(box => box.bit === 1));
      assert.ok(info.reliabilityChart);
    }
    const png = await page.evaluate(() => scenePlayer.png());
    await writeFile(`tmp/multiplexing/${name}.png`, Buffer.from(png.split(',')[1], 'base64'));
    console.log(JSON.stringify({ shot: name, time, wires: info.wires, gates: info.gates, decodedErrors: info.decodedErrors }));
  }
  await page.evaluate(t => scenePlayer.seek(t), TOPOLOGY_AT);
  const entryFrame = await page.evaluate(() => scenePlayer.png());
  await page.evaluate(t => scenePlayer.seek(t), TOPOLOGY_AT + TOPOLOGY_DURATION);
  assert.equal(await page.evaluate(() => scenePlayer.png()), entryFrame, 'le raccord revient exactement au même cadre');
  const raccords = [];
  for (const time of [97, 107.5, 117.5]) {
    const png = await page.evaluate(t => { scenePlayer.seek(t); return scenePlayer.png(); }, restored(time));
    raccords.push(png);
  }
  assert.ok(raccords.every(png => png === raccords[0]), 'les deux vues se montent sur le même cadre oblique gris');
  await page.evaluate(time => scenePlayer.seek(time), extended(41));
  const before = await page.evaluate(() => scenePlayer.png());
  await page.evaluate(time => scenePlayer.seek(time), restored(111));
  await page.evaluate(time => scenePlayer.seek(time), extended(41));
  assert.equal(await page.evaluate(() => scenePlayer.png()), before, 'capture identique après retour arrière');
  await page.evaluate(() => document.getElementById('player').classList.remove('clean'));
  await page.locator('#scene-select').selectOption('du-bit-au-volume');
  assert.equal(await page.evaluate(() => scenePlayer.inspect().id), 'du-bit-au-volume');
  await page.evaluate(() => scenePlayer.seek(53));
  assert.equal(await page.evaluate(() => scenePlayer.inspect().near), 64);
  await page.locator('#scene-select').selectOption('von-neumann');
  await page.evaluate(time => scenePlayer.seek(time), extended(41));
  assert.equal(await page.evaluate(() => scenePlayer.png()), before, 'le changement de renderer conserve le rendu exact');
  assert.equal(await page.evaluate(() => scenePlayer.inspect().style), 'original');
  const end = await page.evaluate(() => scenePlayer.seek(141));
  assert.equal(end.duration, 141);
  assert.equal(end.view, 'oblique');
  assert.equal(end.reliabilityChart, true);
  assert.deepEqual(errors, []);
  console.log('PASS : scène von Neumann HD, capture déterministe et aller-retour vers la scène Toom sans erreur.');
} finally { await browser.close(); }
