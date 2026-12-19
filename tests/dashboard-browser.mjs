import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { animations, defaultAnimationStyle } from '../catalog.js';

const base = process.env.BASE_URL || 'http://127.0.0.1:8080';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.goto(base);
  await page.locator('.card').last().waitFor();
  assert.equal(await page.locator('#simulation-cards .card').count(), 2);
  assert.equal(await page.locator('#animation-cards .card').count(), animations.length);
  await page.waitForFunction(() => [...document.images].every(image => image.complete && image.naturalWidth === 800));
  assert.equal(await page.locator('canvas').count(), 0, 'aucune simulation ne tourne sur le tableau de bord');
  await mkdir('tmp/dashboard', { recursive: true });
  await page.screenshot({ path: 'tmp/dashboard/desktop.png', fullPage: true });
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `pas de débordement à ${width}px`);
  }
  await page.screenshot({ path: 'tmp/dashboard/mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('#export-scene').selectOption('colonies-2d');
  assert.match(await page.locator('#export-command').textContent(), /--scene colonies-2d --fps 30$/);
  await page.getByRole('button', { name: 'Copier la commande' }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'npm run render -- --scene colonies-2d --fps 30');
  for (const [id, api] of [['memoire-2d', 'toomDemo'], ['calcul-3d', 'volumeDemo']]) {
    await page.locator(`[data-id="${id}"]`).click();
    await page.waitForFunction(name => window[name], api);
    await page.getByRole('link', { name: '← Tableau de bord', exact: true }).click();
    await page.locator('.card').last().waitFor();
    assert.equal(new URL(page.url()).pathname, '/');
  }
  for (const scene of animations) {
    await page.locator(`[data-id="${scene.id}"]`).click();
    await page.waitForFunction(() => window.scenePlayer);
    const info = await page.evaluate(() => scenePlayer.inspect());
    assert.equal(info.id, scene.id); assert.equal(info.duration, scene.duration);
    assert.equal(info.playing, false);
    const defaultStyle = defaultAnimationStyle(scene);
    assert.equal(info.style, defaultStyle);
    if (scene.styles) {
      const alternate = scene.styles.find(style => style.id !== defaultStyle).id;
      const defaultFrame = await page.evaluate(() => { scenePlayer.seek(5); return scenePlayer.png(); });
      await page.getByRole('button', { name: 'Plein écran', exact: true }).click();
      const stylePicker = page.locator('#fullscreen-controls #style-select');
      await stylePicker.selectOption(alternate);
      const variant = await page.evaluate(() => scenePlayer.inspect());
      assert.equal(variant.style, alternate);
      assert.equal(variant.time, 5);
      assert.equal(variant.playing, false);
      assert.equal(await page.locator('#chapter option:checked').textContent(), variant.chapter);
      assert.equal(new URL(page.url()).searchParams.get('style'), alternate);
      assert.notEqual(await page.evaluate(() => scenePlayer.png()), defaultFrame);
      await page.locator('#fullscreen-controls #play').click();
      await page.waitForFunction(() => scenePlayer.inspect().time > 5);
      await page.evaluate(() => document.exitFullscreen());
      await page.reload();
      await page.waitForFunction(() => window.scenePlayer);
      assert.equal(await page.evaluate(() => scenePlayer.inspect().style), alternate);
      await page.locator('#transport #style-select').selectOption(defaultStyle);
      assert.equal(new URL(page.url()).searchParams.get('style'), null);
      assert.ok(await page.evaluate(target => { scenePlayer.seek(5); return scenePlayer.png() === target; }, defaultFrame));
    }
    await page.getByRole('button', { name: 'Lecture', exact: true }).click();
    await page.waitForFunction(() => scenePlayer.inspect().time > 0);
    await page.getByRole('button', { name: 'Plein écran', exact: true }).click();
    await page.waitForFunction(() => document.fullscreenElement?.id === 'film');
    await page.evaluate(() => document.exitFullscreen());
    await page.getByRole('link', { name: '← Tableau de bord', exact: true }).click();
    await page.locator('.card').last().waitFor();
  }
  for (const path of ['/user/plan_episode.txt', '/publications/README.md', '/README.md', '/publications/01-memoire-toom/Gacs_2021_A_new_version_of_Tooms_proof.pdf']) {
    const response = await page.request.get(`${base}${path}`);
    assert.equal(response.status(), 200, path);
  }
  assert.deepEqual(errors, []);
  console.log('PASS : catalogue, aperçus, mobile, liens aller-retour, lecture et plein écran de chaque scène, commande d’export et ressources locales.');
} finally { await browser.close(); }
