import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { animations, defaultAnimationStyle } from '../catalog.js';
import { illustrations } from '../illustrations/catalog.js';
import { WRAP_DURATION } from '../scenes/toom-part-one.js';

const base = process.env.BASE_URL || 'http://127.0.0.1:8080';
async function downloadIllustration(page, format) {
  const control = format === 'svg'
    ? page.getByRole('link', { name: 'SVG éditable' })
    : page.getByRole('button', { name: 'PNG transparent' });
  const [download] = await Promise.all([page.waitForEvent('download'), control.click()]);
  const path = `tmp/dashboard/illustrations/${download.suggestedFilename()}`;
  await download.saveAs(path);
  return readFile(path);
}

async function pngInk(page, png, spans) {
  return page.evaluate(async ({ data, spans }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const ink = spans.map(([x, width]) => ctx.getImageData(x, 0, width, canvas.height)
      .data.some((value, i) => i % 4 === 3 && value > 0));
    return { width: canvas.width, height: canvas.height, ink };
  }, { data: png.toString('base64'), spans });
}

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
    const vector = (await downloadIllustration(page, 'svg')).toString('utf8');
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

    const alpha = await pngInk(page, await downloadIllustration(page, 'png'), [[0, 960], [960, 450], [1410, 510]]);
    assert.deepEqual(alpha, { width: 1920, height: 1080, ink: [false, true, number > 1] });
    await page.locator('.illustration-frame').screenshot({ path: `tmp/dashboard/illustration-${number}.png` });
  }
  await page.getByRole('link', { name: '← Tableau de bord', exact: true }).click();
  await page.locator('.card').last().waitFor();
  await page.locator('[data-id="duree-de-vie"]').click();
  await page.getByRole('heading', { name: 'Durée de vie du calcul' }).waitFor();
  assert.equal(await page.locator('.illustration-frame').getAttribute('data-framing'), 'close');
  const lifetime = (await downloadIllustration(page, 'svg')).toString('utf8');
  const counts = await page.evaluate(source => {
    const svg = new DOMParser().parseFromString(source, 'image/svg+xml');
    const gauges = [...svg.querySelectorAll('#fiabilite rect[fill]')].map(bar => Number(bar.getAttribute('width')));
    return { chips: svg.querySelectorAll('#redondance g[aria-label="Composant"]').length, ratio: gauges[0] / gauges[1] };
  }, lifetime);
  assert.deepEqual(counts, { chips: 6, ratio: 2 });
  const closeAlpha = await pngInk(page, await downloadIllustration(page, 'png'), [[0, 480], [480, 960], [1440, 480]]);
  assert.deepEqual(closeAlpha, { width: 1920, height: 1080, ink: [true, false, true] });
  await page.locator('.illustration-frame').screenshot({ path: 'tmp/dashboard/illustration-duree-de-vie.png' });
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
    if (scene.id === 'toom-partie-1') {
      const colors = await page.evaluate(offset => {
        const ctx = document.querySelector('#film-annotations').getContext('2d');
        const pixels = [[87, 565, 145], [88.5, 565, 145], [125.5, 167, 216], [154.4, 565, 145]];
        const colors = pixels.map(([time, x, y]) => {
          scenePlayer.seek(time + offset);
          return [...ctx.getImageData(x, y, 1, 1).data];
        });
        scenePlayer.seek(0);
        return colors;
      }, WRAP_DURATION);
      assert.deepEqual(colors, Array.from({ length: 4 }, () => [49, 95, 124, 255]),
        'Les cases hors du voisinage gardent leur luminosité pendant les corrections rapides.');
    }
    if (scene.styles) {
      const alternate = scene.styles.find(style => style.id !== defaultStyle).id;
      const styleTime = scene.id === 'von-neumann' ? 128 : 5;
      const defaultFrame = await page.evaluate(time => { scenePlayer.seek(time); return scenePlayer.png(); }, styleTime);
      await page.getByRole('button', { name: 'Plein écran', exact: true }).click();
      const stylePicker = page.locator('#fullscreen-controls #style-select');
      await stylePicker.selectOption(alternate);
      const variant = await page.evaluate(() => scenePlayer.inspect());
      assert.equal(variant.style, alternate);
      assert.equal(variant.time, styleTime);
      assert.equal(variant.playing, false);
      assert.equal(await page.locator('#chapter option:checked').textContent(), variant.chapter);
      assert.equal(new URL(page.url()).searchParams.get('style'), alternate);
      assert.notEqual(await page.evaluate(() => scenePlayer.png()), defaultFrame);
      await page.locator('#fullscreen-controls #play').click();
      await page.waitForFunction(time => scenePlayer.inspect().time > time, styleTime);
      await page.evaluate(() => document.exitFullscreen());
      await page.reload();
      await page.waitForFunction(() => window.scenePlayer);
      assert.equal(await page.evaluate(() => scenePlayer.inspect().style), alternate);
      await page.locator('#transport #style-select').selectOption(defaultStyle);
      assert.equal(new URL(page.url()).searchParams.get('style'), null);
      assert.ok(await page.evaluate(({ target, time }) => {
        scenePlayer.seek(time); return scenePlayer.png() === target;
      }, { target: defaultFrame, time: styleTime }));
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
