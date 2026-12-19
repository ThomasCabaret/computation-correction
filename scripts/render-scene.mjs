import { chromium } from 'playwright';
import { parseArgs } from 'node:util';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { animations, defaultAnimationStyle } from '../catalog.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { values } = parseArgs({ options: {
  scene: { type: 'string', default: 'du-bit-au-volume' }, start: { type: 'string', default: '0' },
  style: { type: 'string' },
  end: { type: 'string' }, fps: { type: 'string', default: '60' }, output: { type: 'string' },
  'no-labels': { type: 'boolean', default: false }, overwrite: { type: 'boolean', default: false },
} });
const fps = Number(values.fps), start = Number(values.start);
if (!Number.isFinite(fps) || fps <= 0 || !Number.isFinite(start) || start < 0) throw new RangeError('Cadence et début invalides.');
const scene = animations.find(item => item.id === values.scene);
if (!scene) throw new RangeError(`Scène inconnue : ${values.scene}`);
const style = values.style ?? defaultAnimationStyle(scene);
if (style !== 'original' && !scene.styles?.some(option => option.id === style)) {
  throw new RangeError(`Style inconnu pour cette scène : ${values.style}`);
}
const name = style === 'original' ? scene.id : `${scene.id}-${style}`;
const destination = resolve(root, values.output || `output/scenes/${name}`);
let server, browser;
try {
  // An isolated server on an OS-assigned free port, leaving live simulators alone.
  server = spawn(process.execPath, ['scripts/serve.mjs'], { cwd: root, env: { ...process.env, PORT: '0' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const url = await new Promise((resolveUrl, reject) => {
    const timer = setTimeout(() => reject(new Error('Le serveur local ne démarre pas.')), 10000);
    let output = '';
    server.stdout.on('data', data => {
      output += data.toString(); const found = output.match(/http:\/\/127\.0\.0\.1:\d+/);
      if (found) { clearTimeout(timer); resolveUrl(found[0]); }
    });
    server.on('error', error => { clearTimeout(timer); reject(error); });
    server.on('exit', code => { clearTimeout(timer); reject(new Error(`Arrêt du serveur (${code}).`)); });
  });
  for (const channel of ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ channel, headless: true }); break; } catch { /* Try the other installed browser. */ }
  }
  if (!browser) throw new Error('Chrome ou Edge doit être installé pour le rendu.');
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const target = new URL('/scenes.html', url);
  target.searchParams.set('scene', values.scene); target.searchParams.set('paused', ''); target.searchParams.set('clean', '');
  if (values.style !== undefined) target.searchParams.set('style', values.style);
  if (values['no-labels']) target.searchParams.set('no-labels', '');
  await page.goto(target.href); await page.waitForFunction(() => window.scenePlayer);
  await page.evaluate(() => document.fonts.ready);
  const info = await page.evaluate(() => scenePlayer.inspect());
  if (info.id !== values.scene) throw new Error(`Scène inconnue : ${values.scene}`);
  if (info.style !== style) throw new Error(`Le style demandé n’a pas été chargé : ${style}`);
  const end = values.end === undefined ? info.duration : Number(values.end);
  if (!Number.isFinite(end) || end <= start || end > info.duration) throw new RangeError(`La fin doit être comprise entre le début et ${info.duration} secondes.`);
  const firstFrame = Math.ceil(start * fps), lastFrame = Math.ceil(end * fps);
  await mkdir(destination, { recursive: true });
  console.log(`Rendu ${info.id} · ${lastFrame - firstFrame} images · 1920 × 1080 · ${fps} images/s`);
  for (let frame = firstFrame; frame < lastFrame; frame++) {
    const png = await page.evaluate(({ frame, fps }) => { scenePlayer.renderFrame(frame, fps); return scenePlayer.png(); }, { frame, fps });
    await writeFile(resolve(destination, `frame_${String(frame).padStart(6, '0')}.png`), Buffer.from(png.split(',')[1], 'base64'), { flag: values.overwrite ? 'w' : 'wx' });
    if ((frame - firstFrame + 1) % 100 === 0) console.log(`${frame - firstFrame + 1} / ${lastFrame - firstFrame}`);
  }
  await writeFile(resolve(destination, 'render.json'), JSON.stringify({ scene: info.id, style: info.style, fps, start, end, firstFrame, lastFrameExclusive: lastFrame, width: 1920, height: 1080, annotations: !values['no-labels'] }, null, 2) + '\n', { flag: values.overwrite ? 'w' : 'wx' });
  console.log(`Images sauvegardées dans ${destination}`);
} finally {
  if (browser) await browser.close();
  if (server && !server.killed) server.kill();
}
