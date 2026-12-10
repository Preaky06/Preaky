// Exporte teaser.html en MP4 1080×1920 30 i/s.
//   node docs/teaser/export.mjs [sortie.mp4]                      → version muette
//   node docs/teaser/export.mjs sortie.mp4 --voix voix-off.mp3    → voix off mixée, animation calée sur la voix
// Chaque image est calculée par render(t) (fonction pure du temps) : export image-exact,
// indépendant de la vitesse de la machine.
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
let voice = null;
const positional = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--voix') voice = resolve(args[++i]);
  else positional.push(args[i]);
}
const out = resolve(positional[0] || join(here, voice ? 'sneaky-teaser-voix.mp4' : 'sneaky-teaser.mp4'));
const FPS = 30;
const TARGET_LUFS = -14; // sonie cible du fichier final (réseaux sociaux), crêtes limitées vers −1,5 dB

function integratedLufs(file, filters = 'anull') {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', `${filters},ebur128`, '-f', 'null', '-'], { encoding: 'utf8' });
  const m = /Summary:[\s\S]*?I:\s+(-?[\d.]+) LUFS/.exec(r.stderr);
  if (!m) throw new Error('mesure de sonie impossible : ' + r.stderr.slice(-400));
  return parseFloat(m[1]);
}

/** Voix : coupe-bas, compression douce, gain vers la cible, limiteur ; 48 kHz stéréo. */
function prepareVoice(src, dir) {
  const pre = 'highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=150:knee=6:detection=rms';
  // La voix mono est dupliquée sur 2 canaux : la mesure LUFS stéréo y gagne 3 dB.
  const gain = TARGET_LUFS - 3.01 - integratedLufs(src, pre);
  const wav = join(dir, 'voix.wav');
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-af',
    `${pre},volume=${gain.toFixed(2)}dB,alimiter=limit=0.80:attack=2:release=50:level=false,aresample=48000,pan=stereo|c0=c0|c1=c0`,
    '-c:a', 'pcm_s24le', wav], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  console.log(`voix : gain ${gain.toFixed(1)} dB → ${integratedLufs(wav).toFixed(1)} LUFS`);
  return wav;
}

const tmp = mkdtempSync(join(tmpdir(), 'sneaky-teaser-'));
const voiceWav = voice ? prepareVoice(voice, tmp) : null;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await page.goto('file://' + join(here, 'teaser.html') + '?export=1' + (voice ? '&voix=1' : ''));
await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 30000 });
const err = await page.evaluate(() => window.__error);
if (err) throw new Error(err);
const dur = await page.evaluate(() => window.DUR);
const frames = Math.round(dur * FPS);

const audioIn = voiceWav ? ['-i', voiceWav] : [];
const audioOut = voiceWav
  ? ['-map', '0:v', '-map', '1:a', '-af', `apad,atrim=0:${dur}`, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000']
  : [];
const ff = spawn('ffmpeg', [
  '-y', '-loglevel', 'error',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  ...audioIn,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
  ...audioOut,
  '-t', String(dur), '-movflags', '+faststart', out,
], { stdio: ['pipe', 'inherit', 'inherit'] });

for (let f = 0; f < frames; f++) {
  const b64 = await page.evaluate((t) => {
    window.render(t);
    return document.getElementById('c').toDataURL('image/png').split(',')[1];
  }, f / FPS);
  if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await once(ff.stdin, 'drain');
  if (f % 90 === 0) process.stdout.write(`image ${f}/${frames}\n`);
}
ff.stdin.end();
const [code] = await once(ff, 'close');
await browser.close();
rmSync(tmp, { recursive: true, force: true });
if (code !== 0) throw new Error('ffmpeg a échoué (' + code + ')');
console.log('OK →', out);
