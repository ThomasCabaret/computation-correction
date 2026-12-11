import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.BASE_URL || 'http://127.0.0.1:8080';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${base}/scenes.html?scene=colonies-recursives&paused&clean`);
  await page.waitForFunction(() => window.scenePlayer);
  await mkdir('tmp/recursive', { recursive: true });
  let first;
  for (const time of [0, 4, 9, 13, 16, 19, 22, 23.9, 24, 37, 48, 72, 96]) {
    const info = await page.evaluate(t => scenePlayer.seek(t), time);
    assert.equal(info.id, 'colonies-recursives'); assert.equal(info.projection, '2d');
    assert.equal(info.width, 1920); assert.equal(info.height, 1080); assert.equal(info.looping, true);
    assert.equal(info.textLabels, 0);
    const png = await page.evaluate(() => scenePlayer.png());
    if (time === 0) first = png;
    if ([24, 48, 72, 96].includes(time)) assert.equal(png, first, 'le raccord de chaque niveau est identique au pixel près');
    await writeFile(`tmp/recursive/${time}.png`, Buffer.from(png.split(',')[1], 'base64'));
    console.log(JSON.stringify({ time, level: info.level, zoom: info.zoomFactor, blend: info.blend }));
  }
  await page.evaluate(() => scenePlayer.seek(13));
  const initial = await page.evaluate(() => scenePlayer.png());
  await page.evaluate(() => scenePlayer.seek(90)); await page.evaluate(() => scenePlayer.seek(13));
  assert.equal(await page.evaluate(() => scenePlayer.png()), initial);
  await page.evaluate(() => document.getElementById('player').classList.remove('clean'));
  for (const id of ['colonies-2d', 'von-neumann', 'asynchrone-2d', 'du-bit-au-volume', 'colonies-recursives']) {
    await page.locator('#scene-select').selectOption(id);
    await page.evaluate(() => scenePlayer.seek(13));
  }
  assert.equal(await page.evaluate(() => scenePlayer.png()), initial);
  await page.locator('#scene-select').selectOption('du-bit-au-volume');
  await page.evaluate(() => scenePlayer.seek(99.9));
  await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  await page.waitForFunction(() => scenePlayer.inspect().time === 100 && !scenePlayer.inspect().playing);
  await page.locator('#scene-select').selectOption('colonies-recursives');
  await page.evaluate(() => scenePlayer.seek(95.9));
  await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  await page.waitForFunction(() => scenePlayer.inspect().time < 1 && scenePlayer.inspect().playing);
  assert.deepEqual(errors, []);
  console.log('PASS : boucle récursive HD, raccords identiques, accélération temporelle, retour arrière, lecture continue et autres scènes conservées.');
} finally { await browser.close(); }
