import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const base = process.env.BASE_URL || 'http://127.0.0.1:8080';
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(`${base}/scenes.html?scene=von-neumann&paused&clean`);
  await page.waitForFunction(() => window.scenePlayer);
  await mkdir('tmp/multiplexing', { recursive: true });
  for (const [name, time] of [['circuit', 1], ['values', 10.5], ['positioning', 18], ['single-3d', 20], ['copies', 24], ['restoration', 32],
    ['detail-before', 37.5], ['shuffle', 41], ['majority', 46], ['wide', 56], ['noisy', 71.5], ['final', 100]]) {
    const info = await page.evaluate(t => scenePlayer.seek(t), time);
    assert.equal(info.id, 'von-neumann'); assert.equal(info.width, 1920); assert.equal(info.height, 1080);
    assert.equal(info.textLabels, 0); assert.equal(info.playing, false);
    assert.ok(info.inputScreenX < info.outputScreenX, 'les entrées restent à gauche des sorties');
    if (time === 18 || time === 20) assert.equal(info.copies, 1);
    if (time >= 24) assert.equal(info.copies, 6);
    if (time >= 32) assert.equal(info.majorityGates, 6 * 38);
    if (time === 32) {
      assert.equal(info.bundleBoxes, 18);
      assert.ok(info.bundleValues.every(box => box.bit === null), 'faisceaux gris avant la propagation');
    }
    if (time === 46) {
      assert.deepEqual(info.selectedBundles.map(bundle => bundle.restored[0]).sort(), [0, 1]);
      assert.ok(info.selectedBundles.every(bundle => bundle.raw.includes(0) && bundle.raw.includes(1)));
    }
    if (time === 100) assert.ok(info.bundleValues.some(box => box.bit === 1));
    const png = await page.evaluate(() => scenePlayer.png());
    await writeFile(`tmp/multiplexing/${name}.png`, Buffer.from(png.split(',')[1], 'base64'));
    console.log(JSON.stringify({ shot: name, time, wires: info.wires, gates: info.gates, decodedErrors: info.decodedErrors }));
  }
  await page.evaluate(() => scenePlayer.seek(41));
  const before = await page.evaluate(() => scenePlayer.png());
  await page.evaluate(() => scenePlayer.seek(91));
  await page.evaluate(() => scenePlayer.seek(41));
  assert.equal(await page.evaluate(() => scenePlayer.png()), before, 'capture identique après retour arrière');
  await page.evaluate(() => document.getElementById('player').classList.remove('clean'));
  await page.locator('#scene-select').selectOption('du-bit-au-volume');
  assert.equal(await page.evaluate(() => scenePlayer.inspect().id), 'du-bit-au-volume');
  await page.evaluate(() => scenePlayer.seek(43));
  assert.equal(await page.evaluate(() => scenePlayer.inspect().near), 64);
  await page.locator('#scene-select').selectOption('von-neumann');
  await page.evaluate(() => scenePlayer.seek(41));
  assert.equal(await page.evaluate(() => scenePlayer.png()), before, 'le changement de renderer conserve le rendu exact');
  assert.deepEqual(errors, []);
  console.log('PASS : scène von Neumann HD, capture déterministe et aller-retour vers la scène Toom sans erreur.');
} finally { await browser.close(); }
