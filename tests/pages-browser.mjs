import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { animations } from '../catalog.js';
import { illustrations } from '../illustrations/catalog.js';

const root = resolve('output/pages');
const prefix = '/computation-correction/';
const invited = !process.argv.includes('--open');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.webp': 'image/webp',
  '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf',
};
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (!path.startsWith(prefix)) return res.writeHead(404).end();
    const file = resolve(root, path.slice(prefix.length) || 'index.html');
    if (!file.startsWith(root + sep)) return res.writeHead(404).end();
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] }).end(data);
  } catch {
    res.writeHead(404).end();
  }
});

server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}${prefix}`;
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });

  const question = page.getByRole('textbox', { name: /Quel est le nom du projet/ });
  const submit = page.getByRole('button', { name: 'Entrer dans le labo' });
  const playerUrl = `${base}scenes.html?scene=von-neumann&paused`;
  const illustrationUrl = `${base}illustrations.html?id=bruit-stable&slide=2`;
  if (invited) {
    for (const url of [base, `${base}memoire-2d.html`, `${base}calcul-3d.html`, illustrationUrl, playerUrl]) {
      await page.goto(url);
      await question.waitFor();
      assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex, nofollow');
      assert.equal(await page.locator('canvas, .card').count(), 0);
      assert.equal(await page.evaluate(() => Boolean(window.toomDemo || window.volumeDemo || window.scenePlayer)), false);
    }
    await question.fill('autre projet');
    await submit.click();
    assert.equal(await question.getAttribute('aria-invalid'), 'true');
    assert.match(await page.getByRole('status').textContent(), /nom attendu/);
    await question.fill(' Passe-science ');
    await question.press('Enter');
  } else {
    await page.goto(playerUrl);
    assert.equal(await question.count(), 0);
    assert.equal(await page.locator('meta[name=robots]').count(), 0);
  }
  await page.waitForFunction(() => window.scenePlayer);
  assert.equal(page.url(), playerUrl);
  assert.equal(await page.evaluate(() => scenePlayer.inspect().id), 'von-neumann');
  await page.getByRole('link', { name: '← Tableau de bord', exact: true }).click();
  await page.locator('.card').last().waitFor();
  assert.equal(page.url(), base);
  assert.equal(await question.count(), 0);
  assert.equal(await page.locator('.card').count(), 2 + animations.length + illustrations.length);
  await page.waitForFunction(() => [...document.images].every(img => img.complete && img.naturalWidth > 0));
  for (const [id, api] of [['memoire-2d', 'toomDemo'], ['calcul-3d', 'volumeDemo']]) {
    await page.locator(`[data-id="${id}"]`).click();
    await page.waitForFunction(name => window[name], api);
    await page.getByRole('link', { name: '← Tableau de bord', exact: true }).click();
    await page.locator('.card').last().waitFor();
  }
  for (const { id } of animations) {
    await page.locator(`[data-id="${id}"]`).click();
    await page.waitForFunction(name => window.scenePlayer?.inspect().id === name, id);
    await page.getByRole('link', { name: '← Tableau de bord', exact: true }).click();
    await page.locator('.card').last().waitFor();
  }
  await page.goto(illustrationUrl);
  await page.getByRole('heading', { name: 'Le bruit au fil des cycles' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Comparaison' }).getAttribute('aria-pressed'), 'true');
  assert.ok(await page.evaluate(async () => {
    const image = document.getElementById('slide-image');
    await image.decode();
    return image.naturalWidth === 1920 && document.documentElement.scrollWidth <= innerWidth;
  }));
  await page.getByRole('link', { name: '← Tableau de bord', exact: true }).click();
  await page.locator('.card').last().waitFor();
  for (const path of ['README.md', 'user/plan_episode.txt', 'publications/README.md']) {
    assert.equal((await page.request.get(base + path)).status(), 200, path);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS : site sous ${prefix}, simulations, animations, liens et ${invited ? 'invitation de session' : 'entrée libre'}.`);
} finally {
  await browser?.close();
  server.close();
}
