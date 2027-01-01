import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.BASE_URL || 'http://127.0.0.1:8080';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${base}/scenes.html?scene=asynchrone-2d&paused&clean`);
  await page.waitForFunction(() => window.scenePlayer);
  await mkdir('tmp/asynchronous', { recursive: true });
  for (const time of [0, 7, 11.25, 13.5, 16, 20, 30, 39.5, 49.5, 53.5, 72, 88]) {
    const info = await page.evaluate(t => scenePlayer.seek(t), time);
    assert.equal(info.id, 'asynchrone-2d'); assert.equal(info.projection, '2d');
    assert.equal(info.width, 1920); assert.equal(info.height, 1080); assert.equal(info.states, 12);
    if (time === 7) assert.equal(info.phase, 'synchronous');
    if (time === 20) {
      assert.equal(info.phase, 'transformation');
      assert.equal(info.clock, 1);
    }
    if (time === 39.5) assert.equal(info.event.accepted, false);
    if (time === 49.5) assert.equal(info.event.previousReads, 1);
    const png = await page.evaluate(() => scenePlayer.png());
    await writeFile(`tmp/asynchronous/${time}.png`, Buffer.from(png.split(',')[1], 'base64'));
    console.log(JSON.stringify({ time, min: info.minAge, max: info.maxAge, cells: info.visibleCells }));
  }
  assert.equal(await page.evaluate(() => { scenePlayer.seek(20); return scenePlayer.png(); }),
    await page.evaluate(() => { scenePlayer.seek(22); return scenePlayer.png(); }), 'la planche complète reste fixe');
  const pixels = await page.evaluate(() => {
    scenePlayer.seek(29);
    return scenePlayer.png();
  });
  await page.evaluate(() => scenePlayer.seek(55));
  await page.evaluate(() => scenePlayer.seek(29));
  assert.equal(await page.evaluate(() => scenePlayer.png()), pixels, 'rendu exact après retour arrière');
  await page.evaluate(() => document.getElementById('player').classList.remove('clean'));
  for (const id of ['du-bit-au-volume', 'colonies-2d', 'von-neumann', 'asynchrone-2d']) {
    await page.locator('#scene-select').selectOption(id);
    await page.evaluate(() => scenePlayer.seek(29));
    assert.equal(await page.evaluate(() => scenePlayer.inspect().id), id);
  }
  assert.equal(await page.evaluate(() => scenePlayer.png()), pixels);
  assert.deepEqual(errors, []);
  console.log('PASS : front asynchrone, blocage et mémoire précédente, PNG HD, retours arrière et changements de moteur.');
} finally { await browser.close(); }
