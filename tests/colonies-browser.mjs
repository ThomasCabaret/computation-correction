import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { BUNDLE_READ_DURATION } from '../scenes/multiplexing.js';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const base = process.env.BASE_URL || 'http://127.0.0.1:8080';
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(`${base}/scenes.html?scene=colonies-2d&paused&clean`);
  await page.waitForFunction(() => window.scenePlayer);
  await mkdir('tmp/colonies', { recursive: true });
  for (const [name, time] of [['state', 0], ['micro-ticks', 5], ['micro-history', 15], ['pullback', 25],
    ['emergence', 33], ['full-before-grid', 42], ['tiles', 50], ['end', 60]]) {
    const info = await page.evaluate(t => scenePlayer.seek(t), time);
    assert.equal(info.id, 'colonies-2d'); assert.equal(info.width, 1920); assert.equal(info.height, 1080);
    assert.equal(info.projection, '2d'); assert.equal(info.textLabels, 0);
    assert.equal(info.states, 6); assert.equal(info.blockSize, 4);
    if (time >= 42) assert.equal(info.visibleRows, 96);
    if (time <= 42) assert.equal(info.blockGrid, 0);
    const png = await page.evaluate(() => scenePlayer.png());
    await writeFile(`tmp/colonies/${name}.png`, Buffer.from(png.split(',')[1], 'base64'));
    console.log(JSON.stringify({ shot: name, time, rows: info.visibleRows, zoom: info.zoom, blockGrid: info.blockGrid }));
  }
  const pixels = await page.evaluate(() => {
    const ctx = document.getElementById('film-annotations').getContext('2d');
    const sample = time => {
      scenePlayer.seek(time);
      const { data } = ctx.getImageData(0, 0, 1920, 1080), colors = [];
      for (let row = 0; row < 96; row++) for (let col = 0; col < 160; col++) {
        const x = Math.floor(240 + (col + 0.5) * 9), y = Math.floor(108 + (row + 0.5) * 9);
        const offset = (y * 1920 + x) * 4;
        colors.push(data[offset] * 65536 + data[offset + 1] * 256 + data[offset + 2]);
      }
      return colors;
    };
    const before = sample(42), after = sample(60);
    return { unchanged: before.every((color, i) => color === after[i]), colors: [...new Set(after)].sort() };
  });
  assert.equal(pixels.unchanged, true, 'la découverte ne repeint aucune cellule');
  assert.deepEqual(pixels.colors, ['335a73', '476179', '2d6c78', 'e3bf84', 'f0d7aa', 'd9c99f'].map(hex => parseInt(hex, 16)).sort());
  await page.evaluate(() => scenePlayer.renderFrame(1680));
  const initial = await page.evaluate(() => scenePlayer.png());
  await page.evaluate(() => scenePlayer.seek(54));
  await page.evaluate(() => scenePlayer.seek(28));
  assert.equal(await page.evaluate(() => scenePlayer.png()), initial);
  await page.evaluate(() => document.getElementById('player').classList.remove('clean'));
  await page.locator('#scene-select').selectOption('von-neumann');
  await page.evaluate(time => scenePlayer.seek(time), 41 + BUNDLE_READ_DURATION);
  assert.equal(await page.locator('#film-3d').evaluate(canvas => canvas.style.visibility), '');
  assert.equal(await page.evaluate(() => scenePlayer.inspect().majorityGates), 228);
  await page.locator('#scene-select').selectOption('du-bit-au-volume');
  await page.evaluate(() => scenePlayer.seek(43));
  assert.equal(await page.evaluate(() => scenePlayer.inspect().near), 3, 'le gros plan isole le triplet de calcul');
  await page.locator('#scene-select').selectOption('colonies-2d');
  await page.evaluate(() => scenePlayer.seek(28));
  assert.equal(await page.evaluate(() => scenePlayer.png()), initial);
  assert.equal(await page.locator('#film-3d').evaluate(canvas => canvas.style.visibility), 'hidden');
  assert.deepEqual(errors, []);
  console.log('PASS : métacellules 2D, PNG HD déterministe, aller-retour vers les deux scènes 3D sans erreur.');
} finally { await browser.close(); }
