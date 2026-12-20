#!/usr/bin/env node
/* Escale · récupère toutes les photos du catalogue par l'API (Wikipédia + Wikimedia Commons)
   et les embarque dans le site : img/<destination>/<élément>.jpg + js/photos-data.js.
   Utile là où le navigateur ne peut pas appeler l'API lui-même (artefact claude.ai, hors ligne).

   Usage :
     node tools/photos.mjs                       toutes les destinations
     node tools/photos.mjs --only=lisbonne,rome  quelques destinations
     node tools/photos.mjs --dry                 affiche les choix sans rien télécharger
     node tools/photos.mjs --commons-only        sans Wikipédia, Commons seulement
   Variables :
     WIKIMEDIA_TOKEN   jeton OAuth 2 (facultatif) : quota de l'API bien plus large
     PHOTO_CONTACT     adresse ou URL de contact ajoutée au User-Agent (règle Wikimedia)
   Corrections manuelles : tools/photo-overrides.json, { "lisbonne:hero": "File:Nom.jpg", "rome:p3": null } */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const only = args.only ? String(args.only).split(',') : null;
const dry = !!args.dry;

// Données du catalogue, chargées comme dans le navigateur.
const c = { console, Math, Date, JSON, Set, Map, Object, Array, String, Number, isFinite, Intl };
vm.createContext(c);
vm.runInContext(['js/data.js', 'js/engine.js'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n') + '\n;this.DESTS = DESTS;', c);

// Même module que le site.
const require = createRequire(import.meta.url);
const PhotoAPI = require(path.join(ROOT, 'js/photos.js'));
const UA = 'EscaleTravelPlanner/1.0 (' + (process.env.PHOTO_CONTACT || 'static travel planner') + ') node-fetch';
PhotoAPI.config.fetch = (u, o = {}) => fetch(u, { ...o, headers: { ...(o.headers || {}), 'User-Agent': UA, ...(process.env.WIKIMEDIA_TOKEN ? { Authorization: 'Bearer ' + process.env.WIKIMEDIA_TOKEN } : {}) } });
PhotoAPI.config.concurrency = 2;
PhotoAPI.config.store = null;
if (args['commons-only']) PhotoAPI.config.wiki = false; // n'interroge que Commons (utile si seul ce domaine a un jeton)

const ovPath = path.join(ROOT, 'tools/photo-overrides.json');
const overrides = fs.existsSync(ovPath) ? JSON.parse(fs.readFileSync(ovPath, 'utf8')) : {};
const outJs = path.join(ROOT, 'js/photos-data.js');
const manifest = {};
if (fs.existsSync(outJs)) { try { Object.assign(manifest, JSON.parse(fs.readFileSync(outJs, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, ''))); } catch (e) { /* manifeste illisible : on repart de zéro */ } }

const slug = s => s.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
async function download(url, file) {
  for (let n = 0; n < 4; n++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (r.status === 429) { await new Promise(res => setTimeout(res, (Number(r.headers.get('retry-after')) || 5) * 1000)); continue; }
    if (!r.ok) throw new Error(r.status + ' ' + url);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    return;
  }
  throw new Error('429 ' + url);
}
async function resolve(spec) {
  if (spec.key in overrides) {
    if (overrides[spec.key] === null) return null;
    const j = await fetch('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: '2', action: 'query', titles: overrides[spec.key], prop: 'imageinfo', iiprop: 'url|size|extmetadata|mime', iiurlwidth: '960', iiextmetadatafilter: 'Artist|LicenseShortName' }), { headers: { 'User-Agent': UA } }).then(r => r.json());
    const p = j.query.pages[0], ii = p.imageinfo[0], m = ii.extmetadata || {};
    const plain = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    return { src: ii.thumburl || ii.url, big: ii.width >= 1920 ? ii.thumburl.replace('/960px-', '/1920px-') : ii.url, w: ii.width, h: ii.height, credit: plain(m.Artist && m.Artist.value).slice(0, 70) + ' · ' + plain(m.LicenseShortName && m.LicenseShortName.value), page: ii.descriptionurl, alt: spec.alt || spec.name };
  }
  delete (globalThis.ESCALE_PHOTOS || {})[spec.key];
  return PhotoAPI.find(spec);
}

let ok = 0, miss = 0, fail = 0;
for (const d of c.DESTS) {
  if (only && !only.includes(d.id)) continue;
  const specs = [PhotoAPI.city(d), ...d.stay.map(s => PhotoAPI.stay(d, s)), ...d.pl.map(p => PhotoAPI.item(d, p, 'place')), ...d.fd.map(f => PhotoAPI.item(d, f, 'food')), ...d.xp.map(x => PhotoAPI.item(d, x, 'xp'))];
  for (const s of specs) {
    try {
      const ph = await resolve(s);
      if (!ph) { miss++; console.log('  —  ', s.key.padEnd(22), s.name); continue; }
      const file = 'img/' + d.id + '/' + slug(s.key.split(':')[1]) + '.jpg';
      const wide = s.kind === 'city';
      if (!dry) await download(wide ? ph.big || ph.src : ph.src, path.join(ROOT, file));
      manifest[s.key] = { src: file, big: file, credit: ph.credit, page: ph.page, alt: ph.alt || s.name };
      ok++; console.log('  ok ', s.key.padEnd(22), s.name, '←', decodeURIComponent((ph.page || '').split('/').pop()));
    } catch (e) { fail++; console.log('  !! ', s.key.padEnd(22), e.message); }
  }
}
if (!PhotoAPI.online) { console.error("\nL'API Wikimedia est injoignable depuis cette machine (réseau, proxy ou quota). Rien n'a été écrit.\nDerrière un proxy : NODE_USE_ENV_PROXY=1 node tools/photos.mjs"); process.exit(1); }
if (!dry) fs.writeFileSync(outJs, '/* Photos embarquées : générées par tools/photos.mjs. Licences libres, crédits ci-dessous. */\nwindow.ESCALE_PHOTOS = ' + JSON.stringify(manifest, null, 1) + ';\n');
console.log(`\n${ok} photos, ${miss} sans résultat, ${fail} erreurs.${dry ? ' (simulation)' : ' Manifeste : js/photos-data.js'}`);
