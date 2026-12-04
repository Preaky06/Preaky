// Rend le gabarit portfolio.html en PDF A4 avec Chromium (Playwright).
// Usage : node rendu.mjs <racine du site> <dossier des JPEG> <sortie.pdf> <signets.json>
// Les images WebP du site sont servies en JPEG : Chrome les intègre sans les réencoder.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const [root, jpgDir, out, bookmarksOut] = process.argv.slice(2);
const types = { '.html': 'text/html', '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

const browser = await chromium.launch();
const page = await (await browser.newContext({ colorScheme: 'light' })).newPage();
page.on('pageerror', (e) => console.log('erreur de page :', e.message));
await page.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname === 'portfolio.local') {
    let f = path.join(root, decodeURIComponent(u.pathname));
    if (u.pathname.startsWith('/assets/img/') && u.pathname.endsWith('.webp')) {
      const jpg = path.join(jpgDir, path.basename(u.pathname, '.webp') + '.jpg');
      if (fs.existsSync(jpg)) return route.fulfill({ body: fs.readFileSync(jpg), contentType: 'image/jpeg' });
    }
    return fs.existsSync(f)
      ? route.fulfill({ body: fs.readFileSync(f), contentType: types[path.extname(f)] ?? 'application/octet-stream' })
      : route.fulfill({ status: 404 });
  }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.continue();
  return route.abort();
});
await page.goto('http://portfolio.local/outils/pdf/portfolio.html', { waitUntil: 'networkidle' });
await page.emulateMedia({ media: 'print' });
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
});

const report = await page.evaluate(() => {
  const pages = [...document.querySelectorAll('section.page')];
  return {
    broken: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')),
    // une page dont le contenu dépasse serait coupée sans prévenir (overflow: hidden)
    overflow: pages.map((p, i) => ({ i: i + 1, extra: p.scrollHeight - p.clientHeight })).filter((p) => p.extra > 1),
    bookmarks: pages.map((p, i) => ({ page: i, title: p.dataset.bookmark, parent: p.dataset.parent ?? null, child: 'child' in p.dataset })),
  };
});
if (report.broken.length) console.log('images manquantes :', report.broken);
for (const o of report.overflow) console.log(`page ${o.i} : le contenu dépasse de ${o.extra} px`);
fs.writeFileSync(bookmarksOut, JSON.stringify(report.bookmarks, null, 1));

await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true, margin: { top: '0', right: '0', bottom: '0', left: '0' } });
await browser.close();
console.log('rendu :', out, report.bookmarks.length, 'pages prévues');
if (report.broken.length || report.overflow.length) process.exitCode = 1;
