// npm run sprites [-- noms,séparés,par,virgules [échantillons] [échelle]]  → ../../src/art/*.webp
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), [list, spp = 48, scale = 1, dest] = process.argv.slice(2);
const out = dest ?? join(here, '../../src/art'); mkdirSync(join(out, 'stage'), { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = createServer((q, s) => { const f = join(here, q.url.split('?')[0]); if (!existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); s.end(readFileSync(f)); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 800))); p.on('pageerror', (e) => console.log(e.message));
await p.goto(`http://localhost:${srv.address().port}/sprites.html`); await p.waitForFunction(() => window.__ready, null, { timeout: 60000 });
const all = await p.evaluate(() => window.names), names = list && list !== 'tout' ? all.filter((n) => list.split(',').some((q) => (q.endsWith('*') ? n.startsWith(q.slice(0, -1)) : n === q))) : all;
const boxes = {};
for (const n of names) {
  const t = Date.now(), r = await p.evaluate(([n, s, k]) => window.renderSprite(n, s, k), [n, +spp, +scale]), buf = Buffer.from(r.data, 'base64');
  writeFileSync(join(out, r.box ? 'stage' : '', `${n}.webp`), buf); if (r.box) boxes[n] = r.box; console.log(n, (buf.length / 1024).toFixed(0) + ' Ko', ((Date.now() - t) / 1000).toFixed(1) + ' s', n.startsWith('pawn') ? 'tête ' + r.head.map((x) => x.toFixed(1)).join(' ') : '');
}
if (Object.keys(boxes).length) { // positions des calques de l'accueil, lues par src/components/WhackStage.tsx
  const f = join(out, 'stage/stage.json'), old = existsSync(f) ? JSON.parse(readFileSync(f)) : {}, round = (k, v) => (typeof v === 'number' ? +v.toFixed(5) : v);
  writeFileSync(f, JSON.stringify({ anchors: await p.evaluate(() => window.stageAnchors()), layers: { ...old.layers, ...boxes } }, round, 1) + '\n');
}
await b.close(); srv.close();
