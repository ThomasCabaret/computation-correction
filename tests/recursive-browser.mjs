import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { EMULATOR_PALETTE, TERMINAL_PALETTE } from '../scenes/recursive-colonies.js';

const base = process.env.BASE_URL || 'http://127.0.0.1:8080';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${base}/scenes.html?scene=colonies-recursives&paused&clean`);
  await page.waitForFunction(() => window.scenePlayer);
  await mkdir('tmp/recursive-terminal', { recursive: true });
  for (const time of [0, 13, 19, 24, 43, 48, 67, 72, 87, 91, 95, 96, 103, 108]) {
    const info = await page.evaluate(t => scenePlayer.seek(t), time);
    assert.equal(info.id, 'colonies-recursives'); assert.equal(info.projection, '2d');
    assert.equal(info.width, 1920); assert.equal(info.height, 1080); assert.equal(info.looping, false);
    assert.equal(info.textLabels, 0);
    if (time < 88) assert.equal(info.terminalBlend, 0);
    if (time >= 96) assert.equal(info.visibleRole, 'terminal');
    const png = await page.evaluate(() => scenePlayer.png());
    await writeFile(`tmp/recursive-terminal/${time}.png`, Buffer.from(png.split(',')[1], 'base64'));
    console.log(JSON.stringify({ time, level: info.level, role: info.visibleRole, terminal: info.terminalBlend }));
  }
  const readColors = time => page.evaluate(t => {
    scenePlayer.seek(t);
    const data = document.getElementById('film-annotations').getContext('2d').getImageData(200, 150, 1520, 650).data;
    const counts = new Map();
    for (let i = 0; i < data.length; i += 4) {
      const hex = '#' + [data[i], data[i + 1], data[i + 2]].map(n => n.toString(16).padStart(2, '0')).join('');
      counts.set(hex, (counts.get(hex) || 0) + 1);
    }
    return [...counts].filter(([, count]) => count > 500).map(([hex]) => hex);
  }, time);
  const hostColors = await readColors(0), targetColors = await readColors(108);
  assert.ok(hostColors.filter(color => EMULATOR_PALETTE.includes(color)).length >= 6);
  assert.ok(TERMINAL_PALETTE.every(color => targetColors.includes(color)));
  assert.ok(EMULATOR_PALETTE.every(color => !targetColors.includes(color)), 'aucune couleur de l’émulateur dans le terminal final');
  await page.evaluate(() => scenePlayer.seek(91));
  const initial = await page.evaluate(() => scenePlayer.png());
  await page.evaluate(() => scenePlayer.seek(108)); await page.evaluate(() => scenePlayer.seek(91));
  assert.equal(await page.evaluate(() => scenePlayer.png()), initial);
  await page.evaluate(() => document.getElementById('player').classList.remove('clean'));
  for (const id of ['colonies-2d', 'von-neumann', 'asynchrone-2d', 'du-bit-au-volume', 'colonies-recursives']) {
    await page.locator('#scene-select').selectOption(id);
    await page.evaluate(() => scenePlayer.seek(91));
  }
  assert.equal(await page.evaluate(() => scenePlayer.png()), initial);
  await page.evaluate(() => scenePlayer.seek(107.9));
  await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  await page.waitForFunction(() => scenePlayer.inspect().time === 108 && !scenePlayer.inspect().playing);
  assert.deepEqual(errors, []);
  console.log('PASS : émulateurs multicolores, terminal strictement bicolore, raccords de niveaux, arrêt final, PNG HD et autres scènes conservées.');
} finally { await browser.close(); }
