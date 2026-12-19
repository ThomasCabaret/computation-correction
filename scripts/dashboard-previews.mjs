import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

const base = process.env.BASE_URL || 'http://127.0.0.1:8080';
const { values } = parseArgs({ options: { scene: { type: 'string' } } });
const shots = [
  ['du-bit-au-volume', 32], ['von-neumann', 76], ['colonies-2d', 50], ['asynchrone-2d', 34], ['colonies-recursives', 13],
  ['machine-turing', 5.2], ['automate-terminal', 8, 'monitoring'],
  ['architecture-von-neumann', 5.6], ['composants-faillibles', 20.25],
  ['cerveau', 20],
];
if (values.scene && !shots.some(([id]) => id === values.scene)) throw new RangeError(`Scène inconnue : ${values.scene}`);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  await mkdir('assets/previews', { recursive: true });
  async function save(name, png) {
    const webp = await page.evaluate(async data => {
      const image = new Image(); image.src = data; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = 800; canvas.height = 450;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0, 800, 450);
      return canvas.toDataURL('image/webp', 0.88);
    }, png);
    await writeFile(`assets/previews/${name}.webp`, Buffer.from(webp.split(',')[1], 'base64'));
  }
  if (!values.scene) {
    await page.goto(`${base}/memoire-2d.html`);
    await page.waitForFunction(() => window.toomDemo);
    await page.evaluate(() => { toomDemo.reset(); toomDemo.step(5); });
    await save('memoire-2d', await page.locator('#scene').evaluate(canvas => canvas.toDataURL()));
    await page.goto(`${base}/calcul-3d.html`);
    await page.waitForFunction(() => window.volumeDemo);
    await page.evaluate(() => { volumeDemo.reset(); volumeDemo.step(8); });
    const volume = await page.locator('#volume').screenshot();
    await save('calcul-3d', `data:image/png;base64,${volume.toString('base64')}`);
  }
  for (const [id, time, style] of shots.filter(([id]) => !values.scene || id === values.scene)) {
    const url = new URL(`${base}/scenes.html?scene=${id}&paused&clean`);
    if (style) url.searchParams.set('style', style);
    await page.goto(url.href);
    await page.waitForFunction(() => window.scenePlayer);
    await save(id, await page.evaluate(t => { scenePlayer.seek(t); return scenePlayer.png(); }, time));
  }
  console.log('Aperçus créés dans assets/previews.');
} finally { await browser.close(); }
