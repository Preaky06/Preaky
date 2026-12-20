/* Escale · API photos.
   Donne une photo à chaque destination, lieu, adresse et quartier de logement.
   Sources, dans l'ordre :
   1. photos embarquées (window.ESCALE_PHOTOS, produites par tools/photos.mjs) ;
   2. ton propre point d'accès si window.ESCALE_PHOTO_API est défini (voir api/photo.js) ;
   3. Wikipédia : image principale de l'article, retenue seulement si l'article est géolocalisé près du lieu ;
   4. Wikimedia Commons : photos géolocalisées autour du lieu, images labellisées « qualité » en priorité.
   Toutes les images sont sous licence libre ; l'auteur et la licence sont conservés pour les crédits.
   Sans réseau (artefact claude.ai, hors ligne), l'illustration vectorielle reste en place. */
(function (root) {
  'use strict';
  const WIKI = 'https://fr.wikipedia.org/w/api.php';
  const COMMONS = 'https://commons.wikimedia.org/w/api.php';
  const QUALITY = ['Category:Quality images', 'Category:Featured pictures on Wikimedia Commons'];
  const EN = { lisbonne: 'Lisbon', porto: 'Porto', barcelone: 'Barcelona', rome: 'Rome', amsterdam: 'Amsterdam', londres: 'London', prague: 'Prague', budapest: 'Budapest', istanbul: 'Istanbul', marrakech: 'Marrakesh', reykjavik: 'Reykjavik', santorin: 'Santorini', newyork: 'Manhattan', tokyo: 'Tokyo', bangkok: 'Bangkok', bali: 'Bali', mexico: 'Mexico City', lecap: 'Cape Town' };
  const BAD = /(^|[^a-z])(map|carte|plan|logo|blason|coat.of.arms|flag|drapeau|locator|location|diagram|icon|signature|seal|wappen|panneau|sign|menu|ticket|receipt)([^a-z]|$)/i;
  const STOP = new Set(['avec', 'dans', 'pour', 'sous', 'entre', 'night', 'cours', 'visite', 'balade', 'journee', 'soiree', 'diner', 'dejeuner', 'comptoir', 'quartier', 'centre', 'grand', 'grande', 'petit', 'petite']);
  const KEY = 'escale.photos.v1', TTL = 21 * 864e5, NEG_TTL = 2 * 864e5;

  const cfg = {
    fetch: typeof root.fetch === 'function' ? (u, o) => root.fetch(u, o) : null,
    endpoint: root.ESCALE_PHOTO_API || null,
    headers: {},
    concurrency: 3,
    wiki: true,
    store: null,
    onCredit: null
  };
  try { cfg.store = root.localStorage || null; } catch (e) { cfg.store = null; }

  const NET = new Error('net');
  const mem = new Map(), inflight = new Map(), used = new Map(), reg = new Map();
  let fails = 0, off = false, disk = null, saveT = 0, creditT = 0, io = null;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const tokens = s => fold(s).split(/[^a-z0-9]+/).filter(t => t.length > 3 && !STOP.has(t));
  const plain = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
  const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  /* ---------- Cache local (navigateur) ---------- */
  function store() {
    if (disk) return disk;
    disk = {};
    try { disk = JSON.parse((cfg.store && cfg.store.getItem(KEY)) || '{}') || {}; } catch (e) { disk = {}; }
    return disk;
  }
  function recall(k) {
    if (mem.has(k)) return mem.get(k);
    const e = store()[k];
    if (e && Date.now() - e[0] < (e[1] ? TTL : NEG_TTL)) { mem.set(k, e[1] || null); return e[1] || null; }
    return undefined;
  }
  function remember(k, v) {
    mem.set(k, v);
    if (!cfg.store) return;
    const c = store(); c[k] = [Date.now(), v || 0];
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      try {
        const ks = Object.keys(c);
        if (ks.length > 900) ks.sort((a, b) => c[a][0] - c[b][0]).slice(0, ks.length - 700).forEach(x => delete c[x]);
        cfg.store.setItem(KEY, JSON.stringify(c));
      } catch (e) { /* stockage plein : le cache mémoire suffit */ }
    }, 500);
  }

  /* ---------- File d'appels, politesse envers l'API ---------- */
  let active = 0; const queue = [];
  function run(fn) { return new Promise((res, rej) => { queue.push([fn, res, rej]); pump(); }); }
  function pump() {
    while (active < cfg.concurrency && queue.length) {
      const [fn, res, rej] = queue.shift(); active++;
      Promise.resolve().then(fn).then(res, rej).finally(() => { active--; pump(); });
    }
  }
  function get(base, params) {
    if (off || !cfg.fetch) return Promise.reject(NET);
    const u = base + '?' + new URLSearchParams(Object.assign({ format: 'json', formatversion: '2', origin: '*' }, params));
    return run(async () => {
      for (let n = 0; n < 4; n++) {
        let r;
        try { r = await cfg.fetch(u, { headers: cfg.headers }); }
        catch (e) { if (++fails >= 2) off = true; throw NET; }
        fails = 0;
        if (r.status === 429 || r.status === 503) { await sleep(Math.min(30, Number(r.headers.get('retry-after')) || 2 + n * 3) * 1000); continue; }
        if (!r.ok) throw NET;
        return r.json();
      }
      throw NET;
    });
  }

  /* ---------- Lecture des réponses Commons ---------- */
  function toPhoto(p) {
    const ii = p && p.imageinfo && p.imageinfo[0];
    if (!ii || (ii.mime && !/jpeg|webp/.test(ii.mime))) return null;
    const m = ii.extmetadata || {}, lic = plain(m.LicenseShortName && m.LicenseShortName.value);
    if (!lic || /fair use|non-free|copyrighted/i.test(lic)) return null;
    const w = ii.width, h = ii.height, src = ii.thumburl || ii.url;
    const big = w >= 1920 && ii.thumburl ? ii.thumburl.replace(/\/960px-/, '/1920px-') : ii.url;
    const author = plain(m.Artist && m.Artist.value).replace(/^(own work|travail personnel)\s*/i, '').slice(0, 70) || 'Auteur inconnu';
    return { src, big, w, h, credit: author + ' · ' + lic, page: ii.descriptionurl, file: String(p.title || '').replace(/^File:/, ''), q: !!(p.categories && p.categories.length) };
  }
  const iiParams = { prop: 'imageinfo|categories', iiprop: 'url|size|extmetadata|mime', iiurlwidth: '960', iiextmetadatafilter: 'Artist|LicenseShortName', clcategories: QUALITY.join('|'), cllimit: 'max' };

  // Métadonnées de fichiers regroupées par lots de 40.
  const infoWait = new Map(); let infoT = 0;
  function fileInfo(name) {
    name = String(name).replace(/^(File|Fichier):/i, '').replace(/_/g, ' ');
    if (infoWait.has(name)) return infoWait.get(name).p;
    const o = {}; o.p = new Promise((a, b) => { o.res = a; o.rej = b; });
    infoWait.set(name, o);
    clearTimeout(infoT); infoT = setTimeout(flushInfo, 40);
    return o.p;
  }
  function flushInfo() {
    const todo = [...infoWait.entries()].filter(([, o]) => !o.sent);
    for (let i = 0; i < todo.length; i += 40) {
      const chunk = todo.slice(i, i + 40); chunk.forEach(([, o]) => { o.sent = true; });
      get(COMMONS, Object.assign({ action: 'query', titles: chunk.map(([n]) => 'File:' + n).join('|') }, iiParams)).then(j => {
        const q = (j && j.query) || {}, alias = {};
        for (const n of q.normalized || []) alias[n.to.replace(/^File:/, '')] = n.from.replace(/^File:/, '');
        const by = {};
        for (const p of q.pages || []) { const t = String(p.title || '').replace(/^File:/, ''); by[t] = p; if (alias[t]) by[alias[t]] = p; }
        chunk.forEach(([n, o]) => o.res(toPhoto(by[n])));
      }, e => chunk.forEach(([n, o]) => { infoWait.delete(n); o.rej(e); }));
    }
  }

  /* ---------- Sources ---------- */
  async function fromEndpoint(s) {
    const u = cfg.endpoint + (cfg.endpoint.includes('?') ? '&' : '?') + new URLSearchParams({ q: s.name + ' ' + s.city, kind: s.kind, lat: s.lat ?? '', lon: s.lon ?? '' });
    let r;
    try { r = await cfg.fetch(u); } catch (e) { return null; }
    if (!r.ok) return null;
    const j = await r.json().catch(() => null);
    return j && /^https:\/\//.test(j.src || '') ? { src: j.src, big: j.big || j.src, credit: String(j.credit || '').slice(0, 90), page: /^https:\/\//.test(j.page || '') ? j.page : '' } : null;
  }

  async function fromWiki(s) {
    const q = s.wq || (s.kind === 'stay' ? s.area + ' ' + s.city : s.name + ' ' + s.city);
    const j = await get(WIKI, { action: 'query', generator: 'search', gsrsearch: q, gsrlimit: '6', gsrnamespace: '0', prop: 'pageimages|coordinates', piprop: 'name', pilicense: 'free', colimit: 'max' });
    const pages = ((j && j.query && j.query.pages) || []).sort((a, b) => a.index - b.index);
    for (const p of pages) {
      if (!p.pageimage || !/\.(jpe?g|webp)$/i.test(p.pageimage) || BAD.test(p.pageimage.replace(/_/g, ' '))) continue;
      const c = p.coordinates && p.coordinates[0];
      if (c && s.lat != null) { if (km(c.lat, c.lon, s.lat, s.lon) > s.radius) continue; }
      else if (!s.loose) continue;
      const ph = await fileInfo(p.pageimage);
      if (ph && ph.w >= 700 && ph.w / ph.h >= (s.minRatio || 0.7)) return Object.assign(ph, { via: 'Wikipédia · ' + p.title });
    }
    return null;
  }

  async function fromGeo(s) {
    if (s.lat == null) return null;
    const j = await get(COMMONS, Object.assign({ action: 'query', generator: 'geosearch', ggscoord: s.lat + '|' + s.lon, ggsradius: String(s.geoR || 300), ggsnamespace: '6', ggslimit: '40' }, iiParams));
    const toks = tokens(s.name + ' ' + (s.area || ''));
    let best = null, bs = -1;
    for (const p of (j && j.query && j.query.pages) || []) {
      if (BAD.test(String(p.title).replace(/_/g, ' '))) continue;
      const ph = toPhoto(p);
      if (!ph || ph.w < 1000 || ph.w / ph.h < 1.15) continue;
      const f = fold(ph.file);
      const sc = (ph.q ? 40 : 0) + Math.min(8, ph.w / 500) + toks.filter(t => f.includes(t)).length * 15;
      if (sc > bs) { bs = sc; best = ph; }
    }
    return best && Object.assign(best, { via: 'Commons' });
  }

  async function fromSearch(q, minW, minRatio) {
    const j = await get(COMMONS, Object.assign({ action: 'query', generator: 'search', gsrsearch: q, gsrnamespace: '6', gsrlimit: '15' }, iiParams));
    const pages = ((j && j.query && j.query.pages) || []).sort((a, b) => a.index - b.index);
    for (const p of pages) {
      if (BAD.test(String(p.title).replace(/_/g, ' '))) continue;
      const ph = toPhoto(p);
      if (ph && ph.w >= minW && ph.w / ph.h >= minRatio) return Object.assign(ph, { via: 'Commons' });
    }
    return null;
  }

  /* ---------- Recherche principale ---------- */
  function find(s) {
    const b = (root.ESCALE_PHOTOS || {})[s.key];
    if (b) return Promise.resolve(b);
    const k = s.key + '|' + fold(s.name);
    const r = recall(k);
    if (r !== undefined) return Promise.resolve(r);
    if (inflight.has(k)) return inflight.get(k);
    const job = (async () => {
      let ph = null, net = true;
      // Chaque source est essayée même si la précédente a échoué ; un échec réseau empêche seulement de mémoriser « aucune photo ».
      const tryIt = async f => { if (ph) return; try { ph = await f(); } catch (e) { net = false; } };
      if (cfg.endpoint) await tryIt(() => fromEndpoint(s));
      if (s.kind === 'city') {
        await tryIt(() => fromSearch(s.en + ' incategory:"Quality images" filetype:bitmap', 1800, 1.3));
        await tryIt(() => fromSearch(s.en + ' skyline filetype:bitmap', 1600, 1.3));
      } else if (cfg.wiki) await tryIt(() => fromWiki(s));
      await tryIt(() => fromGeo(s));
      if (ph) ph.alt = s.alt || s.name;
      if (ph || net) remember(k, ph);
      return ph;
    })();
    inflight.set(k, job);
    job.then(() => inflight.delete(k));
    return job;
  }

  /* ---------- Fiches de recherche ---------- */
  const RADIUS = { nat: 12, pla: 10, vue: 2, qua: 2.5, nui: 2.5, sho: 2, art: 1.5, mon: 1.5 };
  function city(d) { return { key: d.id + ':hero', kind: 'city', name: d.name, alt: d.name + ', ' + d.country, city: d.name, en: d.en || EN[d.id] || d.name, lat: d.lat, lon: d.lon }; }
  function item(d, it, kind) {
    const far = it.flag === 'd' || it.cat === 'nat' || it.cat === 'pla';
    return {
      key: d.id + ':' + it.id, kind, name: it.name, city: d.name, area: it.area,
      lat: it.lat ?? null, lon: it.lon ?? null,
      radius: it.flag === 'd' ? 40 : RADIUS[it.cat] || (kind === 'food' ? 1.2 : 2),
      geoR: far ? 2000 : kind === 'food' ? 150 : 350,
      loose: kind === 'food' || kind === 'xp'
    };
  }
  function stay(d, s) { return { key: d.id + ':stay' + s.tier, kind: 'stay', name: s.area, alt: 'Quartier ' + s.area + ', ' + d.name, area: s.area, city: d.name, lat: s.lat, lon: s.lon, radius: 2.5, geoR: 450 }; }

  /* ---------- Affichage ---------- */
  // Renvoie une <img> vide posée sur l'illustration ; elle se remplit quand la photo arrive.
  function slot(s, cls) {
    if (!s) return '';
    reg.set(s.key, s);
    return '<img class="lp' + (cls ? ' ' + cls : '') + '" data-pk="' + attr(s.key) + '" alt="" decoding="async">';
  }
  function hydrate(scope) {
    const els = (scope || root.document).querySelectorAll('img.lp[data-pk]:not([data-st])');
    if (!els.length) return;
    if (!io && 'IntersectionObserver' in root) io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); fill(e.target); } }, { rootMargin: '500px 500px' });
    els.forEach(el => { el.dataset.st = '1'; io ? io.observe(el) : fill(el); });
  }
  async function fill(el) {
    const s = reg.get(el.dataset.pk);
    if (!s) return;
    const ph = await find(s);
    if (!ph || !el.isConnected) return;
    el.onload = () => el.classList.add('ld');
    el.onerror = () => el.remove();
    el.alt = ph.alt || s.name;
    el.title = 'Photo : ' + ph.credit;
    el.src = el.classList.contains('big') ? ph.big || ph.src : ph.src;
    if (ph.page) { used.set(ph.page, ph); clearTimeout(creditT); creditT = setTimeout(() => cfg.onCredit && cfg.onCredit([...used.values()]), 300); }
  }

  const api = { find, city, item, stay, slot, hydrate, config: cfg, get online() { return !off; }, credits: () => [...used.values()] };
  root.PhotoAPI = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
