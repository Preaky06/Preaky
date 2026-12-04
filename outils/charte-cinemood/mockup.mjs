// Exporte la scène mockup.html : PNG 4K (16:9) à livrer, et JPEG A4 paysage pour la page mockup de la charte.
// Usage : node mockup.mjs <dossier charte-cinemood> <sortie-16x9.png>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const [dir, out169] = process.argv.slice(2);
const types = { '.html': 'text/html', '.jpg': 'image/jpeg' };
const browser = await chromium.launch();
async function shot(viewport, scale, hash, file) {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: scale })).newPage();
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'mockup.local') {
      const f = path.join(dir, decodeURIComponent(u.pathname));
      return fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: types[path.extname(f)] }) : route.fulfill({ status: 404 });
    }
    if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.continue();
    return route.abort();
  });
  await page.goto('http://mockup.local/mockup.html' + hash, { waitUntil: 'networkidle' });
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: file });
  await page.close();
}
await shot({ width: 1920, height: 1080 }, 2, '', out169);
await shot({ width: 1403, height: 992 }, 3, '#a4', path.join(dir, 'visuels', 'mockup-a4.png'));
await browser.close();
console.log('mockups exportés');
