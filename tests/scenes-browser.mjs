import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_ROOT || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const base = process.env.BASE_URL || 'http://127.0.0.1:8080';
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(`${base}/scenes.html?paused&clean`);
  await page.waitForFunction(() => window.scenePlayer);
  await page.evaluate(() => document.fonts.ready);
  await mkdir('tmp/scenes', { recursive: true });
  for (const [name, time] of [['row', 0], ['rule-example', 5], ['single-result', 6], ['wall', 14],
    ['turn-to-3d', 17.5], ['growth-four', 19.25], ['extrusion', 21], ['opaque', 25], ['slice', 36],
    ['center-only', 37.3], ['slice-fade', 38.75], ['calculation-inputs', 43], ['calculated', 46.8], ['correction-inputs', 53],
    ['corrected', 55], ['second-center-only', 59.8], ['calculation-failed', 67], ['correction-failed', 77],
    ['neighbor-only', 88.15], ['neighbor-rules', 89], ['neighbor-result', 92], ['live', 104],
    ['decoding-hold', 110.55], ['decoded-carpet', 118], ['single-line', 121], ['neighbor-lines', 124],
    ['final-gauge', 138], ['end-graph', 146], ['end', 154]]) {
    const info = await page.evaluate(t => scenePlayer.seek(t), time);
    assert.equal(info.width, 1920); assert.equal(info.height, 1080);
    assert.equal(info.playing, false);
    const labels = { 'neighbor-only': 1, 'neighbor-rules': 2, 'neighbor-result': 2 };
    assert.equal(info.textLabels, labels[name] ?? 0);
    if (time < 17) { assert.equal(info.centerX, 1 / 3); assert.equal(info.rule2d, true); }
    if (name === 'calculation-inputs') { assert.equal(info.centerX, 1 / 3); assert.equal(info.rule3d, true); }
    if (name === 'single-result') assert.equal(info.solid, 33);
    if (name === 'center-only' || name === 'second-center-only') {
      assert.equal(info.near, 1); assert.equal(info.fade, 63); assert.equal(info.fadeOpacity, 0.975);
    }
    if (name === 'live' || name === 'decoded-carpet') assert.equal(info.near + info.solid, 0);
    if (name === 'decoded-carpet') assert.ok(info.carpetRows > 10);
    if (name === 'single-line' || name === 'neighbor-lines') {
      assert.equal(info.solid, 32);
      assert.equal(info.fade, name === 'single-line' ? 0 : 64);
      assert.equal(info.faults, 0);
    }
    if (name === 'decoding-hold') { assert.equal(info.carpetRows, 3); assert.ok(info.decodingArrows > 0); }
    if (name === 'end-graph') { assert.ok(info.reliabilityChart); assert.ok(info.carpetRows > 10); }
    if (name === 'correction-inputs' || name === 'correction-failed') { assert.equal(info.nearOpacity, 0.975); assert.equal(info.near, 64); }
    if (name === 'slice-fade') { assert.equal(info.near, 3); assert.equal(info.fade, 63); assert.ok(info.fadeOpacity > 0.0015 && info.fadeOpacity < 0.975); }
    const png = await page.evaluate(() => scenePlayer.png());
    await writeFile(`tmp/scenes/${name}.png`, Buffer.from(png.split(',')[1], 'base64'));
    console.log(JSON.stringify({ shot: name, time: info.time, phase: info.phase, targetBit: info.targetBit, solid: info.solid, glass: info.glass, faults: info.faults }));
  }
  await page.evaluate(() => scenePlayer.renderFrame(2580));
  const first = await page.evaluate(() => scenePlayer.png());
  await page.evaluate(() => scenePlayer.seek(82.5));
  await page.evaluate(() => scenePlayer.renderFrame(2580));
  const repeated = await page.evaluate(() => scenePlayer.png());
  assert.equal(first, repeated, 'capture identique après un retour arrière');
  await page.goto(`${base}/scenes.html?paused`);
  await page.waitForFunction(() => window.scenePlayer);
  await page.locator('#chapter').selectOption('37');
  assert.equal(await page.evaluate(() => scenePlayer.inspect().time), 37);
  await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  await page.waitForFunction(() => scenePlayer.inspect().time > 37.15);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const downloadWait = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Image HD', exact: true }).click();
  const download = await downloadWait;
  assert.match(download.suggestedFilename(), /^du-bit-au-volume-\d{6}\.png$/);
  await page.locator('#annotations').uncheck();
  assert.equal(await page.evaluate(() => scenePlayer.inspect().annotations), false);
  await page.getByRole('button', { name: 'Masquer', exact: true }).click();
  assert.equal(await page.locator('#transport').isVisible(), false);
  await page.mouse.move(50, 50);
  assert.equal(await page.locator('#transport').isVisible(), true);
  await page.evaluate(() => scenePlayer.seek(scenePlayer.inspect().duration));
  assert.equal(await page.evaluate(() => scenePlayer.inspect().playing), false);
  assert.deepEqual(errors, []);
  console.log('PASS : scènes HD, chapitres, lecture, capture PNG, retour arrière exact, contrôles masquables, aucune erreur navigateur.');
} finally { await browser.close(); }
