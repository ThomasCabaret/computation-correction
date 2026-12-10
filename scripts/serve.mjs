import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.pdf': 'application/pdf' };
const server = http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + sep) || !types[extname(file)]) { res.writeHead(404).end(); return; }
    const content = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-store' }).end(content);
  } catch { res.writeHead(404).end(); }
});

let port = Number(process.env.PORT || 8080);
server.on('error', error => {
  if (error.code === 'EADDRINUSE' && port < 8090) { port++; server.listen(port, '127.0.0.1'); }
  else { console.error(error.message); process.exitCode = 1; }
});
server.on('listening', () => {
  port = server.address().port;
  const url = `http://127.0.0.1:${port}`;
  console.log(`\nTableau de bord du calcul fiable : ${url}\nSimulations et animations. Ctrl+C pour arrêter le serveur.\n`);
  if (process.argv.includes('--open')) {
    const [command, args] = process.platform === 'win32'
      ? ['powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', `Start-Process '${url}'`]]
      : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    const opener = spawn(command, args, { stdio: 'ignore', windowsHide: true });
    opener.on('error', () => console.log(`Ouvrez ${url} dans votre navigateur.`));
  }
});
server.listen(port, '127.0.0.1');
