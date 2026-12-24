// Rendu image par image dans Chromium.
//   node rendu.mjs photos <page> <w> <h> <dossier> <N> t1 t2 …      images fixes
//   node rendu.mjs film <page> <w> <h> <dossier> <N> <de> <à>       images numérotées (JPEG 4:4:4)
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import http from 'http';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url)), [mode, page, ws, hs, out, ns, ...rest] = process.argv.slice(2), W = +ws, H = +hs, N = +ns; fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.json': 'application/json', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, r) => { const f = path.join(HERE, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(HERE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((k) => srv.listen(0, k));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb'] });
const p = await b.newPage({ viewport: { width: W, height: H } }); let bad = 0;
p.on('pageerror', (e) => { bad = 1; console.error('ERREUR', e.message, e.stack?.split('\n').slice(0, 4).join(' | ')); }); p.on('console', (m) => { if (m.type() === 'error' || process.env.V) console.error('page:', m.text().slice(0, 900)); });
await p.goto(`http://localhost:${srv.address().port}/${page}`); let t0 = Date.now(); await p.evaluate(([w, h]) => window.pret(w, h), [W, H]); console.log('prêt', Date.now() - t0, 'ms');
const shoot = async (f, file) => { const s = Date.now(); const d = await p.evaluate(([f, N]) => window.image(f, N), [f, N]); fs.writeFileSync(file, Buffer.from(d, 'base64')); return Date.now() - s; };
if (mode === 'photos') for (const t of rest) console.log(t, await shoot(Math.round(+t * 30), path.join(out, `t${(+t).toFixed(2).padStart(5, '0')}.jpg`)), 'ms');
else { const [a, z] = rest.map(Number); let s = 0; for (let f = a; f < z; f++) { const file = path.join(out, `f${String(f).padStart(5, '0')}.jpg`); if (fs.existsSync(file) && fs.statSync(file).size > 1000) continue; s += await shoot(f, file); if ((f - a) % 20 === 19) console.log(f + 1, Math.round(s / (f - a + 1)), 'ms/image'); } console.log('fini', a, z); }
await b.close(); srv.close(); process.exit(bad);
