// Server locale senza dipendenze.
//   npm start            solo su questo computer
//   npm start -- --lan   anche dal telefono, sulla stessa rete Wi-Fi
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT) || 5173;
const LAN = process.argv.includes('--lan');
const PUBLIC = /^(index\.html|styles\.css|sw\.js|manifest\.webmanifest|(src|icons)\/[\w-]+\.\w+|audio\/index\.json|audio\/[a-z]{2}\/[\w-]+\.mp3)$/;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png',
  '.json': 'application/json', '.mp3': 'audio/mpeg',
};

createServer(async (req, res) => {
  const path = req.url.split('?')[0].slice(1) || 'index.html';
  try {
    if (!PUBLIC.test(path)) throw new Error('non pubblico');
    const body = await readFile(resolve(join(ROOT, path)));
    res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Non trovato');
  }
}).listen(PORT, LAN ? '0.0.0.0' : 'localhost', () => {
  console.log(`Linguini: http://localhost:${PORT}`);
  if (!LAN) return;
  const addresses = Object.values(networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal);
  for (const { address } of addresses) console.log(`Dal telefono: http://${address}:${PORT}`);
});
