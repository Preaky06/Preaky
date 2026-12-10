// Exporte teaser.html en MP4 1080×1920 30 i/s : node docs/teaser/export.mjs [sortie.mp4]
// Chaque image est calculée par render(t) (fonction pure du temps), donc l'export est
// image-exact, indépendant de la vitesse de la machine.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.argv[2] || join(here, 'sneaky-teaser.mp4'));
const FPS = 30;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await page.goto('file://' + join(here, 'teaser.html') + '?export=1');
await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 30000 });
const err = await page.evaluate(() => window.__error);
if (err) throw new Error(err);
const dur = await page.evaluate(() => window.DUR);
const frames = Math.round(dur * FPS);

const ff = spawn('ffmpeg', [
  '-y', '-loglevel', 'error',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-profile:v', 'high',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out,
], { stdio: ['pipe', 'inherit', 'inherit'] });

for (let f = 0; f < frames; f++) {
  const b64 = await page.evaluate((t) => {
    window.render(t);
    return document.getElementById('c').toDataURL('image/png').split(',')[1];
  }, f / FPS);
  if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await once(ff.stdin, 'drain');
  if (f % 60 === 0) process.stdout.write(`image ${f}/${frames}\n`);
}
ff.stdin.end();
const [code] = await once(ff, 'close');
await browser.close();
if (code !== 0) throw new Error('ffmpeg a échoué (' + code + ')');
console.log('OK →', out);
