// node render.mjs stills 0.5,1.2 [scale] [spp]     → planche d'images fixes (build/stills.png)
// node render.mjs preview [scale] [spp] [fps]       → aperçu rapide (build/preview.mp4)
// node render.mjs film [--spp 16] [--iscale 1] [--from 0] [--to 600]  → build/frames/*.jpg, puis assemblage par mux.sh
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), [mode = 'stills', ...rest] = process.argv.slice(2);
const opt = (n, d) => { const i = rest.indexOf('--' + n); return i < 0 ? d : +rest[i + 1]; };
const out = join(here, 'build'); mkdirSync(join(out, 'frames'), { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = createServer((q, s) => { const u = q.url.split('?')[0], f = u.startsWith('/fonts/') ? join(here, '../teaser', u) : join(here, u); if (!existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); s.end(readFileSync(f)); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(scale, iscale = 1, shadow = 1024) {
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('console', (m) => { const s = m.text(); if (m.type() === 'error' || /THREE|ERROR/.test(s)) console.log(s.slice(0, 1500)); });
  await p.goto(`http://localhost:${srv.address().port}/film.html?scale=${scale}&iscale=${iscale}&shadow=${shadow}`);
  await p.waitForFunction(() => window.__ready || window.__error, null, { timeout: 60000 }); const e = await p.evaluate(() => window.__error); if (e) throw new Error(e); return p;
}
const shot = (p, t, spp, type = 'image/jpeg', q = 0.96) => p.evaluate(async ([t, spp, type, q]) => { window.renderFrame(t, spp); return window.grab(type, q); }, [t, spp, type, q]);
const t0 = Date.now();
if (mode === 'stills') {
  const ts = rest[0].split(',').map(Number), scale = +(rest[1] || 0.33), spp = +(rest[2] || 4), p = await open(scale, 1, 1024), files = [];
  for (const t of ts) { const f = join(out, `still-${files.length}.png`); writeFileSync(f, Buffer.from(await shot(p, t, spp, 'image/png'), 'base64')); files.push(f); }
  const cols = Math.min(files.length, +(rest[3] || 6)); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap((f) => ['-i', f]), ...(files.length > 1 ? ['-filter_complex', `${files.map((_, i) => `[${i}]`).join('')}concat=n=${files.length}:v=1,tile=${cols}x${Math.ceil(files.length / cols)}:padding=6`] : []), '-frames:v', '1', join(out, 'stills.png')]);
} else if (mode === 'preview') {
  const scale = +(rest[0] || 0.25), spp = +(rest[1] || 2), fps = +(rest[2] || 15), p = await open(scale, 1, 512), n = 20 * fps; mkdirSync(join(out, 'pv'), { recursive: true });
  const sh = opt('shard', 0), of = opt('of', 1);
  for (let i = sh; i < n; i += of) writeFileSync(join(out, 'pv', String(i).padStart(4, '0') + '.jpg'), Buffer.from(await shot(p, i / fps, spp), 'base64'));
  if (of === 1) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(out, 'pv/%04d.jpg'), '-pix_fmt', 'yuv420p', '-crf', '18', join(out, 'preview.mp4')]);
} else {
  const from = opt('from', 0), to = opt('to', 600), step = opt('step', 1), p = await open(1, opt('iscale', 1), 1024);
  for (let i = from; i < to; i += step) { const f = join(out, 'frames', String(i).padStart(4, '0') + '.jpg'); if (existsSync(f)) continue; writeFileSync(f, Buffer.from(await shot(p, i / 30, opt('spp', 16), 'image/jpeg', 0.97), 'base64')); if (i % 20 === from % 20) console.log(i, ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
}
console.log(mode, ((Date.now() - t0) / 1000).toFixed(1) + 's'); await b.close(); srv.close();
