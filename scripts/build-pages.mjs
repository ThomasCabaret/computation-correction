import { cp, lstat, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = await realpath(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const output = join(root, 'output');
const destination = join(output, 'pages');
const { values } = parseArgs({ options: { open: { type: 'boolean', default: false } } });

const pages = ['index.html', 'memoire-2d.html', 'calcul-3d.html', 'scenes.html', 'illustrations.html'];
const resources = [
  'app.js', 'async-simulation.js', 'catalog.js', 'dashboard.css', 'dashboard.js',
  'simulation.js', 'style.css', 'toom-palette.js', 'volume-simulation.js', 'volume.css', 'volume.js',
  'assets/previews', 'scenes', 'illustrations', 'README.md', 'user/plan_episode.txt', 'publications',
  'notice_calcul_fiable_toom_3d_topologies.pdf',
];
const threeFiles = [
  'LICENSE', 'build/three.module.js', 'build/three.core.js', 'examples/jsm/controls/OrbitControls.js',
];

function withEntrance(html) {
  const body = /<body>([\s\S]*?)\s*<script type="module" src="([^"]+)"><\/script>\s*<\/body>/;
  if (!body.test(html)) throw new Error('La page doit avoir un module principal en fin de body.');
  return html.replace('</head>', `  <meta name="robots" content="noindex, nofollow">
  <link rel="stylesheet" href="./entrance.css">
</head>`).replace(body, (_, content, entry) => `<body>
  <div class="lab-entrance">
    <form id="lab-entrance" aria-labelledby="lab-question" novalidate>
      <label id="lab-question" for="lab-answer">Quel est le nom du projet&nbsp;?</label>
      <input id="lab-answer" name="project" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="64">
      <p id="lab-feedback" role="status" aria-live="polite"></p>
      <button type="submit">Entrer dans le labo</button>
      <noscript>Activez JavaScript pour ouvrir le labo.</noscript>
    </form>
  </div>
  <template id="lab-content" data-entry="${entry}">${content}
  </template>
  <script type="module" src="./entrance.js"></script>
</body>`);
}

await mkdir(output, { recursive: true });
const existing = await lstat(destination).catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
if (await realpath(output) !== output || (existing && await realpath(destination) !== destination)) {
  throw new Error('Le dossier de publication doit se trouver dans output/pages sans redirection.');
}
await rm(destination, { recursive: true, force: true });
await mkdir(destination);

await Promise.all([
  ...resources.map(path => cp(join(root, path), join(destination, path), { recursive: true })),
  ...threeFiles.map(path => cp(join(root, 'node_modules/three', path), join(destination, 'vendor/three', path))),
  ...pages.map(async path => {
    let html = await readFile(join(root, path), 'utf8');
    html = html.replaceAll('./node_modules/three/', './vendor/three/');
    if (!values.open) html = withEntrance(html);
    await writeFile(join(destination, path), html);
  }),
  ...(values.open ? [] : ['entrance.css', 'entrance.js'].map(path =>
    cp(join(root, 'pages', path), join(destination, path)))),
]);

console.log(`Site statique prêt dans output/pages (${values.open ? 'entrée libre' : 'invitation active'}).`);
