// Rend le gabarit portfolio.html en PDF A4 avec Chromium (Playwright).
// Usage : node rendu.mjs <dossier du gabarit> <sortie.pdf> <signets.json> [gabarit.html, par défaut portfolio.html]
// Les visuels (visuels/*.jpg) sont intégrés tels quels : Chrome recopie les JPEG octet pour octet.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const [dir, out, bookmarksOut, template = 'portfolio.html'] = process.argv.slice(2);
const types = { '.html': 'text/html', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };

const browser = await chromium.launch();
const page = await (await browser.newContext({ colorScheme: 'light' })).newPage();
page.on('pageerror', (e) => console.log('erreur de page :', e.message));
await page.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname === 'portfolio.local') {
    const f = path.join(dir, decodeURIComponent(u.pathname));
    return fs.existsSync(f)
      ? route.fulfill({ body: fs.readFileSync(f), contentType: types[path.extname(f)] ?? 'application/octet-stream' })
      : route.fulfill({ status: 404 });
  }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.continue();
  return route.abort();
});
await page.goto('http://portfolio.local/' + template, { waitUntil: 'networkidle' });
await page.emulateMedia({ media: 'print' });
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
});

const report = await page.evaluate(() => {
  const pages = [...document.querySelectorAll('section.page')];
  const mm = 96 / 25.4;
  return {
    broken: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')),
    // une page dont le contenu dépasse serait coupée sans prévenir (overflow: hidden)
    overflow: pages.map((p, i) => ({ i: i + 1, extra: p.scrollHeight - p.clientHeight })).filter((p) => p.extra > 1),
    // définition effective de chaque image à sa plus grande taille affichée
    dpi: Object.values([...document.images].reduce((acc, img) => {
      // taille de l'image elle-même dans sa boîte : sans marges intérieures, selon object-fit
      const cs = getComputedStyle(img);
      const cw = img.offsetWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const ch = img.offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const sx = cw / img.naturalWidth, sy = ch / img.naturalHeight;
      const scale = cs.objectFit === 'cover' ? Math.max(sx, sy) : cs.objectFit === 'contain' ? Math.min(sx, sy) : sx;
      const d = Math.round(img.naturalWidth / (img.naturalWidth * scale / mm / 25.4));
      const k = img.getAttribute('src');
      if (!acc[k] || acc[k].dpi > d) acc[k] = { src: k, dpi: d };
      return acc;
    }, {})),
    bookmarks: pages.map((p, i) => ({ page: i, title: p.dataset.bookmark, parent: p.dataset.parent ?? null, child: 'child' in p.dataset })),
  };
});
if (report.broken.length) console.log('images manquantes :', report.broken);
for (const o of report.overflow) console.log(`page ${o.i} : le contenu dépasse de ${o.extra} px`);
const low = report.dpi.filter((d) => d.dpi < 300).sort((a, b) => a.dpi - b.dpi);
console.log('définition minimale :', Math.min(...report.dpi.map((d) => d.dpi)), 'dpi');
for (const d of low) console.log(`  sous 300 dpi : ${d.src} (${d.dpi} dpi)`);
fs.writeFileSync(bookmarksOut, JSON.stringify(report.bookmarks, null, 1));

await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true, margin: { top: '0', right: '0', bottom: '0', left: '0' } });
await browser.close();
console.log('rendu :', out, report.bookmarks.length, 'pages prévues');
if (report.broken.length || report.overflow.length) process.exitCode = 1;
