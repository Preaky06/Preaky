// npm run sprites [-- noms,séparés,par,virgules [échantillons] [échelle]]  → ../../src/art/*.webp
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), [list, spp = 48, scale = 1, dest] = process.argv.slice(2);
const out = dest ?? join(here, '../../src/art'); mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = createServer((q, s) => { const f = join(here, q.url.split('?')[0]); if (!existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); s.end(readFileSync(f)); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 800))); p.on('pageerror', (e) => console.log(e.message));
await p.goto(`http://localhost:${srv.address().port}/sprites.html`); await p.waitForFunction(() => window.__ready, null, { timeout: 60000 });
for (const n of list && list !== 'tout' ? list.split(',') : await p.evaluate(() => window.names)) {
  const t = Date.now(), r = await p.evaluate(([n, s, k]) => window.renderSprite(n, s, k), [n, +spp, +scale]), buf = Buffer.from(r.data, 'base64');
  writeFileSync(join(out, `${n}.webp`), buf); console.log(n, (buf.length / 1024).toFixed(0) + ' Ko', ((Date.now() - t) / 1000).toFixed(1) + ' s', n.startsWith('pawn') ? 'tête ' + r.head.map((x) => x.toFixed(1)).join(' ') : '');
}
await b.close(); srv.close();
