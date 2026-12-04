// Exporte carrousel.html en images brutes, rendues à <échelle> fois la taille (4 par défaut), à réduire ensuite.
// Usage : node carrousel.mjs <dossier de la charte (carrousel.html)> <dossier de sortie> [échelle]
// Sert aux carrousels CinéMood et Vomalia.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const [dir, out, echelle = '4'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 5400, height: 1350 }, deviceScaleFactor: Number(echelle) })).newPage();
page.on('pageerror', (e) => console.log('erreur de page :', e.message));
await page.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname === 'carrousel.local') {
    const f = path.join(dir, decodeURIComponent(u.pathname));
    return fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: types[path.extname(f)] }) : route.fulfill({ status: 404 });
  }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.continue();
  return route.abort();
});
await page.goto('http://carrousel.local/carrousel.html', { waitUntil: 'networkidle' });
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
});
// contenu qui sortirait de sa diapositive ou empiéterait sur le couloir du fil rouge (y > 1150)
const issues = await page.evaluate(() => [...document.querySelectorAll('.slide .in')].flatMap((inn, i) => {
  const s = inn.parentElement.getBoundingClientRect();
  return [...inn.querySelectorAll('*')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width && r.height && (r.bottom - s.top > 1150 || r.right - s.left > 1085);
  }).slice(0, 3).map((el) => `diapo ${i + 1} : ${el.tagName.toLowerCase()} « ${(el.textContent || el.getAttribute('src') || '').trim().slice(0, 40)} »`);
}));
for (const m of issues) console.log('déborde :', m);
const n = await page.evaluate(() => document.querySelectorAll('.slide').length);
for (let i = 0; i < n; i++) {
  await page.screenshot({ path: path.join(out, `brut-${String(i + 1).padStart(2, '0')}.png`), clip: { x: i * 1080, y: 0, width: 1080, height: 1350 } });
}
await browser.close();
console.log(n, 'diapositives exportées');
