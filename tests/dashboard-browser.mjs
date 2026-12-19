import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { animations, defaultAnimationStyle } from '../catalog.js';
import { illustrations } from '../illustrations/catalog.js';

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
  assert.equal(await page.locator('#illustration-cards .card').count(), illustrations.length);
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
  await page.locator('[data-id="bruit-stable"]').click();
  await page.getByRole('heading', { name: 'Le bruit au fil des cycles' }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('slide'), '1');
  await mkdir('tmp/dashboard/illustrations', { recursive: true });
  let corrected;
  const { slides } = illustrations.find(item => item.id === 'bruit-stable');
  for (const { number, title } of slides) {
    await page.getByRole('button', { name: title, exact: true }).click();
    assert.equal(new URL(page.url()).searchParams.get('slide'), String(number));
    const [svg] = await Promise.all([
      page.waitForEvent('download'), page.getByRole('link', { name: 'SVG éditable' }).click(),
    ]);
    const svgPath = `tmp/dashboard/illustrations/${svg.suggestedFilename()}`;
    await svg.saveAs(svgPath);
    const vector = await readFile(svgPath, 'utf8');
    const groups = await page.evaluate(source => {
      const svg = new DOMParser().parseFromString(source, 'image/svg+xml');
      const stable = svg.getElementById('avec-correction');
      const counts = group => [...group.querySelectorAll('g[aria-label^="État"]')].map(state => ({
        dots: state.querySelectorAll('[data-bit]').length,
        errors: state.querySelectorAll('[data-fault="true"]').length,
      }));
      const naive = svg.getElementById('sans-correction');
      return { stable: stable.outerHTML, corrected: counts(stable), naive: naive ? counts(naive) : null,
        gauges: [...svg.querySelectorAll('#taux-erreur [data-errors]')].map(bar => Number(bar.dataset.errors)),
        circuits: svg.querySelectorAll('[aria-label="Passage dans le circuit"]').length };
    }, vector);
    const recovering = [5, 4, 11, 9, 7, 6, 5, 4];
    assert.deepEqual(groups.corrected, (number === 3 ? recovering : [5, 4, 6, 5]).map(errors => ({ dots: 24, errors })));
    if (number === 1) {
      assert.equal(groups.naive, null);
      corrected = groups.stable;
    } else if (number === 2) {
      assert.equal(groups.stable, corrected);
      assert.deepEqual(groups.naive, [0, 4, 10, 14].map(errors => ({ dots: 24, errors })));
    } else {
      assert.deepEqual(groups.gauges, recovering);
      assert.equal(groups.circuits, 0);
    }

    const [png] = await Promise.all([
      page.waitForEvent('download'), page.getByRole('button', { name: 'PNG transparent' }).click(),
    ]);
    const pngPath = `tmp/dashboard/illustrations/${png.suggestedFilename()}`;
    await png.saveAs(pngPath);
    const alpha = await page.evaluate(async data => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const inRegion = (x, width) => ctx.getImageData(x, 0, width, canvas.height)
        .data.some((value, i) => i % 4 === 3 && value > 0);
      return { width: canvas.width, height: canvas.height, left: inRegion(0, 960),
        corrected: inRegion(960, 450), comparison: inRegion(1410, 510) };
    }, (await readFile(pngPath)).toString('base64'));
    assert.deepEqual(alpha, { width: 1920, height: 1080, left: false, corrected: true, comparison: number > 1 });
    await page.locator('.illustration-frame').screenshot({ path: `tmp/dashboard/illustration-${number}.png` });
  }
  await page.getByRole('link', { name: '← Tableau de bord', exact: true }).click();
  await page.locator('.card').last().waitFor();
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
  console.log('PASS : catalogue, mobile, planches SVG et PNG alpha, lecture, plein écran et ressources locales.');
} finally { await browser.close(); }
