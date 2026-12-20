/* Escale — interface. */
{
const $ = id => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CODES = { paris:'PAR', lyon:'LYS', marseille:'MRS', bordeaux:'BOD', toulouse:'TLS', nantes:'NTE', lille:'LIL', nice:'NCE', strasbourg:'SXB', rennes:'RNS', montpellier:'MPL', bruxelles:'BRU', geneve:'GVA', luxembourg:'LUX', berlin:'BER', madrid:'MAD', milan:'MIL', montreal:'YMQ', quebec:'YQB', casablanca:'CAS', alger:'ALG', tunis:'TUN', dakar:'DKR', abidjan:'ABJ', lisbonne:'LIS', porto:'OPO', barcelone:'BCN', rome:'ROM', amsterdam:'AMS', londres:'LON', prague:'PRG', budapest:'BUD', istanbul:'IST', marrakech:'RAK', reykjavik:'REK', santorin:'JTR', newyork:'NYC', tokyo:'TYO', bangkok:'BKK', bali:'DPS', mexico:'MEX', lecap:'CPT' };
const code = (id, name) => CODES[id] || String(name).normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const WHEN = { b: 'Petit-déjeuner', l: 'Déjeuner', d: 'Dîner', ld: 'Déjeuner ou dîner' };
const LVL = { eco: 'Économe', equi: 'Équilibré', prem: 'Premium' };
const LKEY = 'escale.v1';
const PH = window.PhotoAPI || null;

let S, ctx, dest, plan, fl, globe, sample = null, lim = null, undoStack = [], planTimer = 0, filter = 'all';

function defaults() {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  let st = addDays(t, 110); while (st.getDay() !== 5) st = addDays(st, 1);
  return { from: 'paris', to: 'lisbonne', start: isoDay(st), nights: 5, pax: 2, budget: [1200, 2000], interests: ['mon', 'gou', 'vue'], pace: 'equilibre', sel: null, touched: false, live: {}, gen: [] };
}
function findDest(v) { const n = norm(v); return DESTS.find(d => d.id === v || norm(d.name) === n) || (n.length > 2 ? DESTS.find(d => norm(d.name).startsWith(n)) : null); }
function findOrig(v) {
  const n = norm(v);
  const o = ORIGINS.find(o => o[0] === v || norm(o[1]) === n);
  if (o) return o[0];
  const d = DESTS.find(d => d.id === v || norm(d.name) === n);
  return d ? d.id : null;
}
// Les destinations peuvent aussi servir de point de départ.
function syncOrigins() {
  for (const d of DESTS) if (!ORIGINS.some(o => o[0] === d.id)) ORIGINS.push([d.id, d.name, d.lat, d.lon, d.region]);
  for (const o of ORIGINS) if (Array.isArray(o)) Object.assign(o, { id: o[0], name: o[1], lat: o[2], lon: o[3], region: o[4] });
}

function save() { try { localStorage.setItem(LKEY, JSON.stringify(S)); } catch (e) { /* stockage indisponible */ } }
function loadLS() { try { return JSON.parse(localStorage.getItem(LKEY) || 'null') || {}; } catch (e) { return {}; } }
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.k); toast.k = setTimeout(() => el.hidden = true, 2400); }
function pushUndo() { undoStack.push(JSON.stringify({ ...S, gen: undefined })); if (undoStack.length > 60) undoStack.shift(); $('undo').disabled = false; }
function undo() {
  const prev = undoStack.pop(); if (!prev) return;
  S = { ...JSON.parse(prev), gen: S.gen };
  $('undo').disabled = !undoStack.length;
  fillForm(); recompute({ ctx: true });
  toast('Modification annulée');
}

/* Budget : curseur logarithmique 100 € → 30 000 €. */
const b2v = e => Math.round(Math.log10(Math.max(100, e) / 100) / Math.log10(300) * 1000);
const v2b = v => Math.round(100 * 10 ** (v / 1000 * Math.log10(300)) / 50) * 50;

function fillForm() {
  const o = ORIGINS.find(o => o.id === S.from), d = findDest(S.to);
  $('from').value = o ? o.name : S.from;
  $('to').value = d ? d.name : S.to;
  $('start').value = S.start;
  $('n-o').value = S.nights;
  $('p-o').value = S.pax;
  $('bmin').value = S.budget[0]; $('bmax').value = S.budget[1];
  $('r-min').value = b2v(S.budget[0]); $('r-max').value = b2v(S.budget[1]);
  for (const [k] of INTERESTS) $('i-' + k).checked = S.interests.includes(k);
  for (const p of ['calme', 'equilibre', 'intense']) $('pace-' + p).checked = S.pace === p;
  budgetFill();
}
function budgetFill() {
  const a = +$('r-min').value / 10, b = +$('r-max').value / 10;
  $('b-fill').style.left = a + '%'; $('b-fill').style.width = Math.max(0, b - a) + '%';
  const days = S.nights + 1;
  $('b-per').textContent = 'Soit ' + eur(S.budget[0] / S.pax / days) + ' à ' + eur(S.budget[1] / S.pax / days) + ' par personne et par jour, tout compris.';
}

/* ---------- Calcul ---------- */
function recompute(o = {}) {
  ctx = makeCtx(S);
  dest = findDest(S.to);
  hintTo();
  if (!dest) { renderEmpty(); save(); return; }
  if (!S.sel || S.sel.dest !== dest.id || (!S.touched && o.ctx)) { S.sel = { dest: dest.id, ...compose(dest, ctx, 'fit') }; }
  const trs = transportOptions(dest, ctx);
  if (!trs.some(t => t.id === S.sel.tr)) S.sel.tr = compose(dest, ctx, 'equi').tr;
  fl = floorCost(dest, ctx);
  plan = buildPlan(dest, S.sel, ctx);
  if (o.ctx || o.dest) { renderCaption(); renderMarquee(); renderComposer(); globe && globe.route(ctx.orig, dest, !!o.anim); }
  renderSelState(); renderDiag(); renderDock(); hydrate();
  clearTimeout(planTimer); planTimer = setTimeout(renderPlan, o.now ? 0 : 140);
  save();
}

/* ---------- Rendu : ouverture ---------- */
function renderCaption() {
  const tr = transportOptions(dest, ctx).find(t => t.id === S.sel.tr);
  const km = hav(ctx.orig.lat, ctx.orig.lon, dest.lat, dest.lon);
  $('gcap').innerHTML = `<span>${esc(ctx.orig.name)} ${ic('arrow-right')} ${esc(dest.name)}</span><span class="num">${R(km).toLocaleString('fr-FR')} km</span>` + (tr && tr.dur ? `<span>${ic(tr.icon)} ${fmtDur(tr.dur)}</span>` : '');
}
// Illustration vectorielle immédiate, photo réelle par-dessus dès que l'API photos répond.
function art(d, o = {}, spec) { return poster(d, o) + (PH && spec ? PH.slot(spec, o.big ? 'big' : '') : ''); }
const hydrate = el => { if (PH) PH.hydrate(el || document); };
function renderMarquee() {
  const cards = DESTS.map(d => {
    const f = floorCost(d, ctx);
    return `<button type="button" class="dc${d.id === dest.id ? ' on' : ''}" data-d="${esc(d.id)}">${art(d, { seed: 'm' }, PH && PH.city(d))}<span class="t"><b>${esc(d.name)}</b><small>${esc(d.country)} · dès ${eur(f.lo)}</small></span></button>`;
  }).join('');
  $('track').innerHTML = cards + (reduce ? '' : `<span style="display:contents" aria-hidden="true">${cards.replace(/<button /g, '<button tabindex="-1" ')}</span>`);
}

function hintTo() {
  const v = $('to').value.trim(), h = $('to-hint');
  if (!v || findDest(v)) { h.hidden = true; return; }
  h.hidden = false;
  if (sample) h.innerHTML = `${ic('sparkles')} <span>« ${esc(v)} » n’est pas au catalogue.</span><button type="button" class="btn blue sm" id="gen">Préparer ${esc(v)} avec Claude</button><span id="gen-s" class="note"></span>`;
  else h.innerHTML = `${ic('info')} <span>« ${esc(v)} » n’est pas au catalogue. Choisis une des ${DESTS.length} villes de la liste, ou ouvre Escale dans Claude pour générer n’importe quelle destination.</span>`;
}
function renderEmpty() {
  $('vd').innerHTML = `<span class="pill">${ic('compass')} Destination à choisir</span><h2>Choisis une destination du catalogue</h2><p>${DESTS.length} villes sont chiffrées en détail. Tape le début d’un nom ou clique un point sur le globe.</p>`;
  for (const id of ['axis', 'scen', 'alts', 'live', 'g-tr', 'g-st', 'g-pl', 'g-fd', 'g-xp', 'plan', 'dpost']) $(id).innerHTML = '';
  $('d-tot').textContent = '—'; $('d-sub').textContent = ''; $('d-vd').textContent = ''; $('d-fl').style.width = '0';
}

/* ---------- Rendu : diagnostic ---------- */
function renderDiag() {
  const tot = plan.totals, v = verdict(tot, fl, ctx);
  const days = ctx.nights + 1, ppd = tot.est / ctx.pax / days;
  const title = v.k === 'no'
    ? `${esc(dest.name)} en ${ctx.nights} nuit${ctx.nights > 1 ? 's' : ''} coûte au moins ${eur(fl.lo)}`
    : `${ctx.nights} nuit${ctx.nights > 1 ? 's' : ''} à ${esc(dest.name)} pour ${ctx.pax} : environ ${eur(tot.est)}`;
  const icon = { ok: 'circle-check', under: 'circle-check', tight: 'triangle-alert', over: 'circle-x', no: 'circle-x' }[v.k];
  $('vd').innerHTML = `<span class="pill k-${v.k}">${ic(icon)} ${esc(v.label)}</span><h2>${title}</h2><p>${esc(v.msg)}</p><p class="note" style="margin-top:10px">Soit ${eur(ppd)} par personne et par jour. Fourchette réaliste de ta sélection : ${eur(tot.lo)} à ${eur(tot.hi)}.${dest.ai ? ' Fiche générée par Claude.' : ''}</p>`;
  const m = ctx.month, hi = dest.hi[m - 1];
  $('dpost').innerHTML = art(dest, { seed: 'diag', big: true }, PH && PH.city(dest)) + `<div class="cap"><span>${esc(dest.country)}</span><span>${MONTHS[m - 1]} : ≈ ${hi} °C</span>${dest.best.includes(m) ? '<span>Bonne saison</span>' : '<span>Hors saison idéale</span>'}</div>`;

  // Scénarios
  const sc = ['eco', 'equi', 'prem'].map(k => { const s = compose(dest, ctx, k), t = buildPlan(dest, s, ctx).totals; return { k, s, t, v: verdict(t, fl, ctx) }; });
  const same = s => s.tr === S.sel.tr && s.st === S.sel.st && s.pl.join() === S.sel.pl.join() && s.fd.join() === S.sel.fd.join() && s.xp.join() === S.sel.xp.join();
  $('scen').innerHTML = sc.map(({ k, s, t, v: vv }) => {
    const tr = t.tr;
    return `<article class="sc${same(s) ? ' cur' : ''}"><div class="tt"><h3>${LVL[k]}</h3><span class="pill k-${vv.k}">${esc(vv.short)}</span></div>
      <div><div class="big num">${eur(t.est)}</div><div class="note">${eur(t.est / ctx.pax)} par personne</div></div>
      <div class="stack" aria-hidden="true">${t.lines.map(l => `<span style="width:${l.est / t.est * 100}%;background:var(--c-${l.k === 'tr' ? 'tr' : l.k})"></span>`).join('')}</div>
      <ul><li>${ic(tr.icon)} ${esc(tr.mode)}, ${esc(tr.label.toLowerCase())}</li><li>${ic('bed-double')} ${esc(dest.stay[s.st].label)}, ${esc(dest.stay[s.st].area)}</li><li>${ic('ticket')} ${s.pl.length + s.xp.length} visites et expériences</li><li>${ic('utensils')} ${s.fd.length} adresses choisies</li></ul>
      <button type="button" class="btn ${same(s) ? 'ghost' : 'blue'} sm" data-sc="${k}">${same(s) ? 'Base actuelle' : 'Partir de cette base'}</button></article>`;
  }).join('');

  // Axe : ton budget contre le coût réel.
  const marks = [{ v: fl.lo, l: 'Plancher', c: '' }, ...sc.map(x => ({ v: x.t.est, l: LVL[x.k], c: '' }))];
  const max = Math.max(ctx.budget[1], tot.est, ...marks.map(m => m.v)) * 1.12;
  const pct = x => clamp(x / max * 100, 0, 100);
  const align = p => p < 10 ? 'translateX(0)' : p > 90 ? 'translateX(-100%)' : 'translateX(-50%)';
  const sp = innerWidth < 600 ? 24 : 13, rows = { up: [], dn: [], up2: [] };
  const sel = pct(tot.est); rows.dn.push(sel);
  const twin = marks.find(m => Math.abs(m.v - tot.est) <= Math.max(5, tot.est * 0.004));
  let mk = `<div class="mk sel dn" style="left:${sel}%;transform:${align(sel)}"><i></i><span>Ta sélection${twin ? ' · ' + twin.l : ''}</span><b class="num">${eur(tot.est)}</b></div>`;
  for (const x of marks.filter(m => m !== twin).sort((a, b) => a.v - b.v)) {
    const p = pct(x.v), gap = r => Math.min(99, ...rows[r].map(q => Math.abs(q - p)));
    const row = ['up', 'dn', 'up2'].find(r => gap(r) >= sp) || ['up', 'dn', 'up2'].sort((a, b) => gap(b) - gap(a))[0];
    rows[row].push(p);
    mk += `<div class="mk ${row}" style="left:${p}%;transform:${align(p)}">${row !== 'dn' ? `<span>${x.l}</span><b class="num">${eur(x.v)}</b><i></i>` : `<i></i><span>${x.l}</span><b class="num">${eur(x.v)}</b>`}</div>`;
  }
  $('axis').innerHTML = `<div class="base"><div class="ub" style="left:${pct(ctx.budget[0])}%;width:${Math.max(0.8, pct(ctx.budget[1]) - pct(ctx.budget[0]))}%"></div>${mk}</div><span class="lim" style="left:0">0 €</span><span class="lim" style="right:0">Ta fourchette : ${eur(ctx.budget[0])} – ${eur(ctx.budget[1])}</span>`;

  // Pistes si ça coince.
  let alts = '';
  if (['no', 'over', 'tight'].includes(v.k)) {
    const a = alternatives(dest, ctx), btns = [];
    if (v.k !== 'no') btns.push(`<button type="button" class="btn blue sm" data-alt="fit">${ic('wand-sparkles')} Recomposer dans ma fourchette</button>`);
    if (a.nights && a.nights < ctx.nights) btns.push(`<button type="button" class="btn ghost sm" data-alt="n" data-v="${a.nights}">Passer à ${a.nights} nuit${a.nights > 1 ? 's' : ''}</button>`);
    if (a.season) btns.push(`<button type="button" class="btn ghost sm" data-alt="m" data-v="${a.season.m}">Partir en ${MONTHS[a.season.m - 1]} : dès ${eur(a.season.est)}</button>`);
    const need = Math.ceil((v.k === 'no' ? fl.est : tot.est) / 50) * 50;
    btns.push(`<button type="button" class="btn ghost sm" data-alt="b" data-v="${need}">Monter mon maximum à ${eur(need)}</button>`);
    alts = `<div><h3>Ce qui marcherait</h3></div><div class="alt-row">${btns.join('')}</div>`;
    if (a.dests.length) alts += `<div><h3 style="font-size:19px;margin-bottom:12px">Même budget, ailleurs</h3><div class="alt-d">${a.dests.map(r => `<button type="button" class="ad" data-d="${esc(r.x.id)}"><span class="th">${art(r.x, { seed: 'alt' }, PH && PH.city(r.x))}</span><span><b>${esc(r.x.name)}</b><br><span class="note">Économe ${eur(r.eco)} · équilibré ${eur(r.equi)}</span></span></button>`).join('')}</div></div>`;
  }
  $('alts').innerHTML = alts;
  renderLive();
}

function renderLive() {
  if (!dest) return;
  const L = S.live[dest.id];
  let h = '';
  if (L) {
    h += `<span class="pill k-ok">${ic('circle-check')} Prix vérifiés en ligne le ${esc(L.at)}</span>`;
    if (L.note) h += `<span class="note">${esc(L.note)}</span>`;
    if (L.src && L.src.length) h += `<div class="src">${L.src.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a>`).join('')}</div>`;
  }
  if (sample) h += `<button type="button" class="btn ghost sm" id="live-b">${ic('search')} ${L ? 'Revérifier' : 'Vérifier les prix en ligne avec Claude'}</button><span class="note" id="live-s"></span>`;
  if (dest.src && dest.src.length) h += `<div class="src">Sources de la fiche : ${dest.src.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a>`).join('')}</div>`;
  $('live').innerHTML = h;
}

/* ---------- Rendu : composer ---------- */
function pickBtn(on, name) { return `<button type="button" class="pick" aria-pressed="${on}" aria-label="${on ? 'Retirer' : 'Ajouter'} ${esc(name)}">${ic(on ? 'check' : 'plus')}</button>`; }
function renderComposer() {
  const L = links(dest, plan, ctx);
  const trs = transportOptions(dest, ctx), maxCo2 = Math.max(...trs.map(t => t.co2 / (t.id === 'car' ? 1 : 1)), 1);
  $('g-tr').innerHTML = trs.map(t => `<article class="tc" data-g="tr" data-id="${t.id}">${pickBtn(false, t.mode + ' ' + t.label)}<div class="ic">${ic(t.icon)}</div>
    <h4>${esc(t.mode)}</h4><p class="meta">${esc(t.label)}<br>${t.dur ? fmtDur(t.dur) + ' de trajet · ' : ''}${R(t.km).toLocaleString('fr-FR')} km${t.stop ? ' · une escale' : ''}</p>
    <div class="row"><b class="num">${eur(t.est)}</b><span class="mut">${t.id === 'car' ? 'pour la voiture' : 'pour ' + ctx.pax + ', aller-retour'}</span></div>
    <p class="note">Fourchette ${eur(t.lo)} – ${eur(t.hi)}${t.live ? ' · <span class="live-b">' + ic('circle-check') + ' vérifié en ligne</span>' : ''}</p>
    <div class="co2"><span>${R(t.co2)} kg CO₂e par personne</span><span class="bar"><span style="width:${t.co2 / maxCo2 * 100}%"></span></span></div>
    <div class="row" style="padding-top:0"><a href="${esc(L[t.id.replace('+', '')] || L.plane)}" target="_blank" rel="noopener">Voir les offres ${ic('external-link')}</a></div></article>`).join('');
  $('g-st').innerHTML = dest.stay.map(s => { const c = stayCost(dest, s, ctx); return `<article class="card" data-g="st" data-id="${s.tier}">${pickBtn(false, s.label)}<div class="ph">${art(dest, { seed: 'stay' + s.tier, night: s.tier === 3 }, PH && PH.stay(dest, s))}<span class="tag">${ic('bed-double')} ${TIERS[s.tier]}</span></div>
    <div class="cb"><h4>${esc(s.label)}</h4><p class="meta">${esc(s.area)} · ${s.tier === 0 ? 'lit par personne' : c.units + ' chambre' + (c.units > 1 ? 's' : '')}</p>
    <div class="row"><b class="num">${eur(c.night)}</b><span class="mut">/ nuit</span><span class="sp"></span><span class="num">${eur(c.est)} au total</span></div>
    <div class="row" style="padding-top:0"><a href="${esc(L.stay.replace(encodeURIComponent(plan.stay.area), encodeURIComponent(s.area)))}" target="_blank" rel="noopener">Voir les offres ${ic('external-link')}</a></div></div></article>`; }).join('');
  const sorted = dest.pl.map((p, i) => ({ p, s: score(p, i, dest.pl.length, ctx) })).sort((a, b) => b.s - a.s).map(x => x.p);
  $('g-pl').innerHTML = sorted.map(p => `<article class="card" data-g="pl" data-id="${esc(p.id)}" data-cat="${p.cat}">${pickBtn(false, p.name)}<div class="ph">${art(dest, { seed: p.name, night: p.flag === 'e', cat: p.cat, focus: p.cat === 'mon' }, PH && PH.item(dest, p, 'place'))}<span class="tag">${ic(CATS[p.cat][1])} ${CATS[p.cat][0]}</span>${p.flag ? `<span class="flag">${p.flag === 'd' ? 'Journée entière' : 'En soirée'}</span>` : ''}</div>
    <div class="cb"><h4>${esc(p.name)}</h4><p class="meta">${esc(p.area)} · ${fmtDur(p.h)}</p><p class="txt">${esc(p.txt)}</p>
    <div class="row"><b class="num">${p.price ? eur(p.price) : 'Gratuit'}</b>${p.price ? '<span class="mut">/ pers.</span>' : ''}<span class="sp"></span><a href="${esc(L.place(p))}" target="_blank" rel="noopener">${ic('map-pin')} Carte</a></div></div></article>`).join('');
  const cats = [...new Set(dest.pl.map(p => p.cat))];
  $('flt').innerHTML = [['all', 'Tous', 'globe'], ['mine', 'Mes envies', 'heart'], ...cats.map(c => [c, CATS[c][0], CATS[c][1]])].map(([k, l, i]) => `<button type="button" data-f="${k}" aria-pressed="${filter === k}">${ic(i)} ${l}</button>`).join('');
  $('g-fd').innerHTML = dest.fd.map(f => `<article class="card" data-g="fd" data-id="${esc(f.id)}">${pickBtn(false, f.name)}<div class="ph">${art(dest, { seed: f.name, night: f.when === 'd' }, PH && PH.item(dest, f, 'food'))}<span class="tag">${ic(f.when === 'b' ? 'coffee' : f.when === 'd' ? 'wine' : 'utensils')} ${esc(f.kind)}</span></div>
    <div class="cb"><h4>${esc(f.name)}</h4><p class="meta">${esc(f.area)} · ${WHEN[f.when] || ''}</p><p class="txt">${esc(f.txt)}</p>
    <div class="row"><b class="num">${eur(f.price)}</b><span class="mut">/ pers.</span><span class="sp"></span><a href="${esc(L.place(f))}" target="_blank" rel="noopener">${ic('map-pin')} Carte</a></div></div></article>`).join('');
  $('g-xp').innerHTML = dest.xp.map(x => `<article class="card" data-g="xp" data-id="${esc(x.id)}">${pickBtn(false, x.name)}<div class="ph">${art(dest, { seed: x.name, night: x.when === 's', cat: x.cat }, PH && PH.item(dest, x, 'xp'))}<span class="tag">${ic(CATS[x.cat] ? CATS[x.cat][1] : 'ticket')} ${x.when === 's' ? 'En soirée' : 'En journée'}</span></div>
    <div class="cb"><h4>${esc(x.name)}</h4><p class="meta">${fmtDur(x.h)}${x.area ? ' · ' + esc(x.area) : ''}</p><p class="txt">${esc(x.txt)}</p>
    <div class="row"><b class="num">${eur(x.price)}</b><span class="mut">/ pers.</span></div></div></article>`).join('');
  applyFilter();
}
function applyFilter() {
  for (const c of $('g-pl').children) c.hidden = !(filter === 'all' || (filter === 'mine' ? ctx.interests.has(c.dataset.cat) : c.dataset.cat === filter));
  for (const b of $('flt').children) b.setAttribute('aria-pressed', b.dataset.f === filter);
}
function isOn(g, id) { return g === 'tr' ? S.sel.tr === id : g === 'st' ? String(S.sel.st) === String(id) : S.sel[g].includes(id); }
function renderSelState() {
  for (const g of ['tr', 'st', 'pl', 'fd', 'xp']) for (const c of $('g-' + g).children) {
    const on = isOn(g, c.dataset.id), b = c.querySelector('.pick');
    c.classList.toggle('on', on);
    if (b && b.getAttribute('aria-pressed') !== String(on)) { b.setAttribute('aria-pressed', on); b.innerHTML = ic(on ? 'check' : 'plus'); b.setAttribute('aria-label', (on ? 'Retirer ' : 'Ajouter ') + c.querySelector('h4').textContent); }
  }
  const tr = plan.tr, cap = plan.days.reduce((a, d) => a + (d.trip ? 0 : d.avail), 0);
  const hours = S.sel.pl.map(id => dest.pl.find(p => p.id === id)).filter(p => p && !p.flag).reduce((a, p) => a + p.h, 0) + S.sel.xp.map(id => dest.xp.find(x => x.id === id)).filter(x => x && x.when !== 's').reduce((a, x) => a + x.h, 0);
  $('n-tr').textContent = ctx.orig.name + ' → ' + dest.name + ' · ' + R(tr.km).toLocaleString('fr-FR') + ' km';
  $('n-st').textContent = ctx.nights + ' nuit' + (ctx.nights > 1 ? 's' : '') + ', ' + MONTHS[ctx.month - 1] + (dest.pk.includes(ctx.month) ? ' (haute saison, +25 %)' : '');
  $('n-pl').innerHTML = `${S.sel.pl.length} choisis · ${fmtDur(hours)} de visites pour ${fmtDur(cap)} disponibles` + (hours > cap ? ` <b class="k-over">· trop chargé</b>` : '');
  const meals = plan.days.reduce((a, d) => a + (d.lunch ? 1 : 0) + (d.dinner ? 1 : 0), 0);
  $('n-fd').textContent = S.sel.fd.length + ' adresse' + (S.sel.fd.length > 1 ? 's' : '') + ' pour ' + meals + ' repas ; les autres sont comptés au prix moyen local';
  $('n-xp').textContent = S.sel.xp.length ? S.sel.xp.length + ' choisie' + (S.sel.xp.length > 1 ? 's' : '') : 'Optionnel';
}

/* ---------- Rendu : dock ---------- */
function ticker(el, to) {
  const from = el._v ?? to; el._v = to;
  if (reduce || from === to) { el.textContent = eur(to); return; }
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / 450), e = 1 - (1 - k) ** 3; el.textContent = eur(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function renderDock() {
  const tot = plan.totals, v = verdict(tot, fl, ctx);
  ticker($('d-tot'), tot.est);
  $('d-sub').innerHTML = 'pour ' + ctx.pax + ' · ' + ctx.nights + ' nuit' + (ctx.nights > 1 ? 's' : '') + '<span class="ppd"> · ' + eur(tot.est / ctx.pax / (ctx.nights + 1)) + ' /pers./jour</span>';
  const max = Math.max(ctx.budget[1] * 1.2, tot.est * 1.05);
  $('d-rng').style.left = ctx.budget[0] / max * 100 + '%'; $('d-rng').style.width = Math.max(1, (ctx.budget[1] - ctx.budget[0]) / max * 100) + '%';
  $('d-fl').style.width = Math.min(100, tot.est / max * 100) + '%';
  $('d-fl').className = 'fl k-' + v.k;
  $('d-vd').innerHTML = `<b>${esc(v.label)}</b>`;
  $('d-rl').textContent = 'Fourchette ' + eur(ctx.budget[0]) + ' – ' + eur(ctx.budget[1]);
}

/* ---------- Rendu : le voyage construit, en board ---------- */
let planView = 'board';
const LANES = [['Matin', 'sunrise', 0, 12], ['Après-midi', 'sun', 12, 18], ['Soir', 'moon', 18, 99]];
const evSpec = e => PH && e.ref && e.ref.id ? PH.item(dest, e.ref, e.type === 'food' ? 'food' : e.ref.isXp ? 'xp' : 'place') : null;
function boardCard(e) {
  const sp = evSpec(e), tm = e.t != null ? fmtH(e.t) : '';
  return `<li class="bc t-${e.type}${e.ref ? '' : ' mini'}"><span class="bi">${ic(e.icon)}${sp ? PH.slot(sp) : ''}</span><span class="bt"><b>${esc(e.name)}</b><small>${tm}${tm && e.sub ? ' · ' : ''}${esc(e.sub || '')}</small></span>${e.cost ? `<span class="bp num">${eur(e.cost)}</span>` : ''}</li>`;
}
function boardCol(d, i, L) {
  // Le board garde l'essentiel : sans trajets ni petit-déjeuner générique (ils restent dans « Horaires » et dans le total du jour).
  const evs = d.ev_.filter(e => e.type !== 'hop' && !(e.type === 'food' && !e.ref && e.icon === 'coffee'));
  const lead = evs.find(e => e.ref && e.type !== 'food') || evs.find(e => e.ref);
  const sp = lead ? evSpec(lead) : null;
  let h = `<section class="col" style="--i:${i}" aria-label="Jour ${i + 1}"><header class="ch"><div class="bg">${poster(dest, { seed: 'day' + i, night: !!d.ev && i % 2 === 1, w: 800 })}${sp ? PH.slot(sp) : ''}</div><div class="ov"><span class="n">Jour ${i + 1} · ${fmtDay(d.date)}</span><h4>${esc(d.title)}</h4></div><span class="c num">${eur(d.cost)}</span></header>`;
  for (const [nm, icn, a, b] of LANES) {
    const xs = evs.filter(e => { const t = e.t ?? (e.type === 'go' && i === 0 ? 8 : 14); return t >= a && t < b; });
    h += `<div class="ln"><h5>${ic(icn)} ${nm}</h5>${xs.length ? `<ol>${xs.map(boardCard).join('')}</ol>` : '<p class="free">Temps libre</p>'}</div>`;
  }
  const pts = d.trip ? 1 : d.items.length;
  h += `<footer>${pts ? `<a href="${esc(L.day(d))}" target="_blank" rel="noopener">${ic('map')} Itinéraire du jour</a>` : `<span>${d.kind === 'dep' ? 'Bagages à la réception' : 'Journée pour ralentir'}</span>`}</footer></section>`;
  return h;
}
function detailDay(d, i, L) {
  let h = `<article class="day" style="--i:${i}"><div class="dh"><div class="bg">${poster(dest, { seed: 'day' + i, night: !!d.ev && i % 2 === 1, w: 1300 })}</div><div class="ov"><div><div class="n">Jour ${i + 1} · ${fmtDay(d.date)}</div><h3>${esc(d.title)}</h3></div><div class="c num">${eur(d.cost)}</div></div></div><ol class="its">`;
  for (const e of d.ev_) {
    if (e.type === 'hop') { h += `<li class="hop"><span></span><span></span><span>${ic(e.icon)} ${R(e.min)} min ${esc(e.how)} · ${e.km.toFixed(1).replace('.', ',')} km</span></li>`; continue; }
    const name = e.ref && e.ref.lat != null ? `<a href="${esc(L.place(e.ref))}" target="_blank" rel="noopener"><h4>${esc(e.name)}</h4></a>` : `<h4>${esc(e.name)}</h4>`;
    h += `<li class="it ${e.type}"><time>${e.t != null ? fmtH(e.t) : ''}</time><span class="dt">${ic(e.icon)}</span><div>${name}<p class="s">${esc(e.sub)}</p></div><span class="p num">${e.cost ? eur(e.cost) : ''}</span></li>`;
  }
  const pts = d.trip ? 1 : d.items.length;
  h += `</ol><div class="df"><span class="mut">${d.kind === 'dep' ? 'Garde tes bagages à la réception jusqu’au départ.' : d.trip ? 'Départ tôt, retour en fin d’après-midi.' : pts ? pts + ' étape' + (pts > 1 ? 's' : '') + ' groupée' + (pts > 1 ? 's' : '') + ' par quartier' : 'Journée sans programme : idéale pour ralentir.'}</span>${pts ? `<a href="${esc(L.day(d))}" target="_blank" rel="noopener">${ic('map')} Itinéraire du jour</a>` : ''}</div></article>`;
  return h;
}
function renderPlan() {
  if (!dest) return;
  const P = plan, tot = P.totals, v = verdict(tot, fl, ctx), L = links(dest, P, ctx);
  const end = addDays(ctx.start, ctx.nights), days = ctx.nights + 1;
  const ln = k => tot.lines.find(l => l.k === k) || { est: 0 };
  const tr = P.tr, stay = P.stay, sc = stayCost(dest, stay, ctx), linkTr = L[tr.id.replace('+', '')] || L.plane;
  const nPl = S.sel.pl.length, nXp = S.sel.xp.length, nFd = S.sel.fd.length, walk = R(P.walkKm + P.days.length * 2);
  const pl = (n, a, b) => n + ' ' + (n > 1 ? b : a);
  const d2 = dt => dt.getDate() + ' ' + MON3[dt.getMonth()];

  let h = `<div class="ph-hero"><div class="bg">${art(dest, { seed: 'hero', w: 1000, big: true }, PH && PH.city(dest))}</div><div class="ov">
    <div class="chips"><span>${ic('calendar')} Du ${fmtDay(ctx.start)} au ${fmtDay(end)} ${end.getFullYear()}</span><span>${ic('users')} ${pl(ctx.pax, 'voyageur', 'voyageurs')}</span><span>${ic('footprints')} ≈ ${walk} km à pied</span></div>
    <h2>${esc(dest.name)} en ${days} jours</h2>
    <div class="hv"><span class="pill k-${v.k}">${esc(v.label)}</span><span class="num" style="font-size:20px;font-weight:800">${eur(tot.est)}</span><span style="opacity:.8">fourchette ${eur(tot.lo)} – ${eur(tot.hi)}</span></div>
  </div></div>`;

  // L'essentiel : cinq tuiles, une décision par tuile.
  h += `<div class="ess">
    <article class="es tr"><small>${ic(tr.icon)} Transport</small><div class="rt"><b>${code(ctx.orig.id, ctx.orig.name)}</b><span class="dl"></span><b>${code(dest.id, dest.name)}</b></div><p>${esc(tr.mode)}, ${esc(tr.label.toLowerCase())}</p><p class="m">${d2(ctx.start)} → ${d2(end)}${tr.dur ? ' · ' + fmtDur(tr.dur) : ''}</p><div class="ft"><b class="num">${eur(tr.est)}</b><a href="${esc(linkTr)}" target="_blank" rel="noopener">Offres ${ic('external-link')}</a></div></article>
    <article class="es st"><div class="eph">${art(dest, { seed: 'stay' + stay.tier, w: 520 }, PH && PH.stay(dest, stay))}</div><small>${ic('bed-double')} Logement</small><h4>${esc(stay.label)}</h4><p class="m">${esc(stay.area)} · ${pl(ctx.nights, 'nuit', 'nuits')}${sc.units > 1 && stay.tier ? ' · ' + sc.units + ' chambres' : ''}</p><div class="ft"><b class="num">${eur(sc.est)}</b><a href="${esc(L.stay)}" target="_blank" rel="noopener">Dispos ${ic('external-link')}</a></div></article>
    <article class="es act"><small>${ic('ticket')} Au programme</small><h4>${pl(nPl, 'visite', 'visites')}${nXp ? ' et ' + pl(nXp, 'expérience', 'expériences') : ''}</h4><p class="m">≈ ${walk} km à pied, étapes regroupées par quartier</p><div class="ft"><b class="num">${eur(ln('act').est)}</b></div></article>
    <article class="es food"><small>${ic('utensils')} À table</small><h4>${nFd ? pl(nFd, 'adresse choisie', 'adresses choisies') : 'Repas libres'}</h4><p class="m">Autres repas ≈ ${eur(dest.meal[1])} par personne</p><div class="ft"><b class="num">${eur(ln('food').est)}</b></div></article>
    <article class="es tot k-${v.k}"><small>${ic('wallet')} Total pour ${ctx.pax}</small><b class="big num">${eur(tot.est)}</b><span class="pill k-${v.k}">${esc(v.short || v.label)}</span><p class="m">${eur(tot.est / ctx.pax / days)} par personne et par jour, dont ${eur(ln('loc').est + ln('buf').est)} de transports sur place et d’imprévus</p></article>
  </div>`;

  if (P.over.length) h += `<div class="warn">${ic('triangle-alert')}<div><b>${pl(P.over.length, 'élément ne rentre', 'éléments ne rentrent')} pas dans ${days} jours :</b> ${P.over.map(p => esc(p.name)).join(', ')}. Ajoute une nuit, passe au rythme intense ou retire-les. Leur prix reste compté.</div></div>`;
  if (P.unfed.length) h += `<div class="warn">${ic('info')}<div>Pas de créneau pour ${P.unfed.map(f => esc(f.name)).join(', ')} : trop d’adresses pour le nombre de repas. Elles ne sont pas comptées.</div></div>`;

  const isB = planView === 'board';
  h += `<div class="bh"><div><h3>Jour par jour</h3><p class="note">Chaque journée tient dans un ou deux quartiers. Matin, après-midi, soir.</p></div><div class="pv" role="group" aria-label="Affichage du programme"><button type="button" data-pv="board" aria-pressed="${isB}">${ic('columns-3')} Board</button><button type="button" data-pv="detail" aria-pressed="${!isB}">${ic('list')} Horaires</button></div></div>`;
  h += `<div class="board" id="pv-board"${isB ? '' : ' hidden'}>${P.days.map((d, i) => boardCol(d, i, L)).join('')}</div>`;
  h += `<div class="days" id="pv-detail"${isB ? ' hidden' : ''}>${P.days.map((d, i) => detailDay(d, i, L)).join('')}</div>`;

  // Budget, infos pratiques, export.
  const m = ctx.month - 1, mx = Math.max(...dest.hi), mn = Math.min(...dest.hi, 0);
  h += `<div class="trio"><div class="box"><h3>Budget</h3><div class="brk">${tot.lines.map(l => `<div class="r">${ic(l.icon)}<span>${esc(l.label)}</span><b class="num">${eur(l.est)}</b><div class="bar"><span style="width:${l.est / tot.est * 100}%;background:var(--c-${l.k})"></span></div></div>`).join('')}<div class="t"><span>Total</span><span class="num">${eur(tot.est)}</span></div><p class="note">Prix bas trouvables ${eur(tot.lo)} · prix hauts ${eur(tot.hi)} · ta fourchette ${eur(ctx.budget[0])} – ${eur(ctx.budget[1])}</p></div></div>
    <div class="box"><h3>Sur place</h3><div class="facts"><div><small>${ic('banknote')} Monnaie</small>${esc(dest.cur)}</div><div><small>${ic('languages')} Langue</small>${esc(dest.lang)}</div><div><small>${ic('plug')} Prises</small>${esc(dest.plug)}</div><div><small>${ic('clock')} Fuseau</small>${esc(dest.utc)}</div><div style="grid-column:1/-1"><small>${ic('wallet')} Pourboire</small>${esc(dest.tip)}</div></div>
      <div><small class="note">Températures maximales moyennes ; en couleur, les meilleurs mois ; en corail, ton mois (${dest.hi[m]} °C).</small><div class="clim" style="margin-top:10px">${dest.hi.map((t, i) => `<span class="${i === m ? 'm' : dest.best.includes(i + 1) ? 'b' : ''}" style="height:${12 + (t - mn) / (mx - mn || 1) * 84}%" title="${MONTHS[i]} : ${t} °C"></span>`).join('')}</div><div class="clm">${MONTHS.map(x => `<span>${x[0].toUpperCase()}</span>`).join('')}</div></div></div>
    <div class="box"><h3>Emporter le plan</h3><p class="note">Copie le programme complet avec horaires, prix et liens de réservation.</p><div class="acts"><button type="button" class="btn blue sm" id="copy">${ic('copy')} Copier le plan</button><a class="btn ghost sm" href="#composer">Modifier mes choix</a></div></div></div>`;
  $('plan').innerHTML = h;
  hydrate($('plan'));
}
function setPlanView(v) {
  planView = v;
  for (const b of document.querySelectorAll('[data-pv]')) b.setAttribute('aria-pressed', String(b.dataset.pv === v));
  $('pv-board').hidden = v !== 'board'; $('pv-detail').hidden = v === 'board';
}

function planText() {
  const P = plan, tot = P.totals, v = verdict(tot, fl, ctx), L = links(dest, P, ctx), end = addDays(ctx.start, ctx.nights);
  let t = `Escale : ${dest.name} en ${ctx.nights + 1} jours, ${ctx.pax} voyageur${ctx.pax > 1 ? 's' : ''}\nDu ${fmtDay(ctx.start)} au ${fmtDay(end)} ${end.getFullYear()}\nBudget estimé : ${eur(tot.est)} (de ${eur(tot.lo)} à ${eur(tot.hi)}). ${v.label}.\n\n`;
  for (const l of tot.lines) t += `- ${l.label} : ${eur(l.est)}\n`;
  t += `\nTransport : ${P.tr.mode}, ${P.tr.label}\nLogement : ${P.stay.label}, ${P.stay.area}\n`;
  P.days.forEach((d, i) => {
    t += `\nJour ${i + 1}, ${fmtDay(d.date)} : ${d.title}\n`;
    for (const e of d.ev_) if (e.type !== 'hop') t += `  ${e.t != null ? fmtH(e.t) : '     '}  ${e.name}${e.cost ? ' (' + eur(e.cost) + ')' : ''}\n`;
  });
  t += `\nRéserver le transport : ${L[P.tr.id.replace('+', '')] || L.plane}\nRéserver le logement : ${L.stay}\nPrix estimés, à vérifier avant réservation.`;
  return t;
}

/* ---------- Construction animée ---------- */
function build() {
  if (!dest) return;
  clearTimeout(planTimer); renderPlan();
  const go = () => { const p = $('plan'); p.classList.remove('reveal'); void p.offsetWidth; p.classList.add('reveal'); $('itineraire').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
  if (reduce) return go();
  const steps = ['Lecture de tes envies et de ton rythme', 'Regroupement des lieux par quartier', 'Calcul des trajets à pied et en transports', 'Placement des repas et des soirées', 'Vérification du budget ligne par ligne'];
  $('build-bg').innerHTML = poster(dest, { seed: 'build', w: Math.round(400 * innerWidth / innerHeight * 1.33) });
  $('build-t').textContent = (ctx.nights + 1) + ' jours à ' + dest.name;
  $('build-l').innerHTML = steps.map(s => `<li><span class="ck">${ic('check')}</span>${s}</li>`).join('');
  $('build-p').style.width = '0';
  $('build').hidden = false;
  const li = $('build-l').children;
  steps.forEach((_, i) => setTimeout(() => { li[i].classList.add('done'); $('build-p').style.width = (i + 1) / steps.length * 100 + '%'; }, 260 + i * 330));
  setTimeout(() => { $('build').hidden = true; go(); }, 260 + steps.length * 330 + 300);
}

/* ---------- Claude : destination libre et prix en ligne ---------- */
function parseJSON(t) { const s = String(t || ''), a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b < a) throw new Error('json'); return JSON.parse(s.slice(a, b + 1)); }
const num = (v, a, b, d = 0) => { const n = Number(v); return Number.isFinite(n) ? clamp(n, a, b) : d; };
const str = (v, n = 120) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const months = v => Array.isArray(v) ? v.map(Number).filter(m => m >= 1 && m <= 12) : [];
function makeDest(j) {
  const name = str(j.name, 60); if (!name) throw new Error('name');
  const id = 'g-' + norm(name).replace(/ /g, '-').slice(0, 30);
  const old = DESTS.findIndex(d => d.id === id); if (old >= 0) DESTS.splice(old, 1);
  const lat = num(j.lat, -90, 90), lon = num(j.lon, -180, 180);
  const cats = Object.keys(CATS);
  const st = (Array.isArray(j.stay) ? j.stay : []).slice(0, 4);
  while (st.length < 4) st.push(['Hôtel', 'Centre', 80 * (st.length + 1), lat, lon]);
  const d = D(id, name, str(j.country, 60), lat, lon, ['EU', 'ISL', 'NA', 'SA', 'AF', 'AS', 'OC'].includes(j.region) ? j.region : 'AS', {
    cur: str(j.cur, 60), lang: str(j.lang, 60), plug: str(j.plug, 60), utc: str(j.utc, 40), tip: str(j.tip, 160),
    best: months(j.best).length ? months(j.best) : [4, 5, 6, 9, 10], pk: months(j.pk), hi: Array.isArray(j.hi) && j.hi.length === 12 ? j.hi.map(t => num(t, -30, 50, 20)) : Array(12).fill(20),
    meal: [0, 1, 2].map(i => num((j.meal || [])[i], 1, 500, [10, 25, 70][i])), local: num(j.local, 0, 200, 8), scene: str(j.scene, 12),
    stay: st.map((s, i) => [str(s[0], 50) || TIERS[i], str(s[1], 50) || 'Centre', num(s[2], 5, 5000, 50 * (i + 1)), num(s[3], -90, 90, lat), num(s[4], -180, 180, lon)]),
    pl: (Array.isArray(j.pl) ? j.pl : []).slice(0, 12).map(p => [str(p[0], 70), cats.includes(p[1]) ? p[1] : 'qua', str(p[2], 40), num(p[3], 0.25, 12, 1.5), num(p[4], 0, 2000), num(p[5], -90, 90, lat), num(p[6], -180, 180, lon), str(p[7], 120), ['e', 'd'].includes(p[8]) ? p[8] : '']).filter(p => p[0]),
    fd: (Array.isArray(j.fd) ? j.fd : []).slice(0, 8).map(f => [str(f[0], 70), str(f[1], 30) || 'Restaurant', str(f[2], 40), num(f[3], 1, 1000, 20), num(f[4], -90, 90, lat), num(f[5], -180, 180, lon), str(f[6], 120), ['b', 'l', 'd', 'ld'].includes(f[7]) ? f[7] : 'ld']).filter(f => f[0]),
    xp: (Array.isArray(j.xp) ? j.xp : []).slice(0, 5).map(x => [str(x[0], 70), cats.includes(x[1]) ? x[1] : 'ave', num(x[2], 0.5, 12, 2), num(x[3], 0, 3000, 40), str(x[4], 120), x[5] === 's' ? 's' : 'j']).filter(x => x[0])
  });
  d.ai = true;
  d.src = (Array.isArray(j.src) ? j.src : []).filter(s => s && /^https:\/\//.test(s.url)).slice(0, 6).map(s => ({ title: str(s.title, 80), url: str(s.url, 300) }));
  if (!d.pl.length) throw new Error('places');
  return d;
}
async function genDest() {
  const name = $('to').value.trim(); if (!name || !sample) return;
  const st = $('gen-s'), btn = $('gen'); btn.disabled = true;
  st.innerHTML = '<span class="spin"></span> Claude prépare la fiche…';
  const prompt = `Tu prépares la fiche d'une destination pour un planificateur de voyage. Destination : « ${name} ». Ville de départ : ${ctx.orig.name}. Voyage en ${MONTHS[ctx.month - 1]} ${ctx.start.getFullYear()}.
Réponds uniquement avec un objet JSON valide, sans texte autour, de cette forme :
{"name": nom en français, "country": pays, "lat": nombre, "lon": nombre, "region": "EU" si Europe continentale ou Royaume-Uni (atteignable en train ou en voiture depuis la France), "ISL" si île sans liaison terrestre, sinon "NA", "SA", "AF", "AS" ou "OC", "scene": un de "coast","city","mountain","desert","tropic","island","north", "cur": monnaie avec code, "lang": langues, "plug": types de prises et tension, "utc": fuseau horaire, "tip": usage du pourboire en une phrase, "best": mois idéaux (nombres 1 à 12), "pk": mois de haute saison, "hi": 12 températures maximales moyennes en °C de janvier à décembre, "meal": [repas bon marché, repas moyen, repas haut de gamme] en euros par personne, "local": transports locaux en euros par personne et par jour,
"stay": 4 tableaux [libellé, quartier réel, prix par nuit en euros, lat, lon] dans cet ordre : lit en dortoir (prix par personne), hôtel 3 étoiles (chambre double), boutique-hôtel (chambre double), hôtel de luxe (chambre double),
"pl": 9 lieux réels [nom, catégorie parmi "mon","art","vue","nat","pla","qua","nui","sho","gou","ave", quartier, durée de visite en heures, prix d'entrée en euros par personne (0 si gratuit), lat, lon, description de 90 caractères maximum, "" ou "e" si c'est à faire le soir ou "d" si c'est une excursion d'une journée],
"fd": 5 adresses ou types de repas typiques [nom, type, quartier, prix par personne en euros, lat, lon, description courte, "b" petit-déjeuner, "l" déjeuner, "d" dîner ou "ld"],
"xp": 3 expériences [nom, catégorie, durée en heures, prix par personne en euros, description courte, "j" en journée ou "s" en soirée],
"src": sources consultées [{"title": titre, "url": adresse https}]}
Lieux qui existent vraiment, coordonnées exactes, prix réalistes pour ${ctx.start.getFullYear()}. Au plus 2 lieux "d" et 2 lieux "e". Écris en français.`;
  try {
    const opts = { modelTier: 'default', onText: ({ text }) => { st.innerHTML = '<span class="spin"></span> Claude écrit la fiche… ' + text.length + ' caractères'; } };
    if (lim && lim.webSearch) opts.webSearch = true;
    const res = await sample(prompt, opts);
    const j = parseJSON(res.text);
    if (res.sources && res.sources.length) j.src = res.sources;
    const d = makeDest(j);
    S.gen = S.gen.filter(g => norm(g.name) !== norm(d.name)).concat([j]);
    syncOrigins(); fillDatalists(); globe.pins(DESTS);
    pushUndo(); S.to = d.id; S.sel = null; S.touched = false; fillForm();
    recompute({ ctx: true, dest: true, anim: true });
    toast(d.name + ' ajoutée au catalogue');
  } catch (e) {
    btn.disabled = false;
    st.textContent = e && e.code === 'not_granted' ? 'Accès à Claude refusé.' : e && e.code === 'rate_limited' ? 'Limite atteinte, réessaie dans quelques minutes.' : 'La fiche n’a pas pu être préparée. Réessaie ou choisis une ville du catalogue.';
    if (e && e.code === 'not_granted') { sample = null; $('ai-chip').hidden = true; }
  }
}
async function checkPrices() {
  if (!sample || !dest) return;
  const st = $('live-s'), b = $('live-b'); b.disabled = true; st.innerHTML = '<span class="spin"></span> Recherche des prix…';
  const end = addDays(ctx.start, ctx.nights);
  const prompt = `Recherche les prix actuels pour ce voyage et réponds uniquement avec un objet JSON valide, sans texte autour.
Trajet : ${ctx.orig.name} → ${dest.name} (${dest.country}). Aller le ${isoDay(ctx.start)}, retour le ${isoDay(end)}. ${ctx.pax} voyageur(s).
Forme : {"plane": [prix bas, prix haut] d'un aller-retour en classe économique par personne en euros, ou null si l'avion n'a pas de sens, "train": [bas, haut] aller-retour par personne en euros si un train existe, sinon null, "stay": [lit en dortoir par personne, chambre double 3 étoiles, chambre double boutique-hôtel, chambre double hôtel de luxe] prix par nuit en euros à ces dates vers ${dest.stay.map(s => s.area).join(', ')}, "note": une phrase sur ce qui fait varier les prix à ces dates}`;
  try {
    const opts = { modelTier: 'default' };
    if (lim && lim.webSearch) opts.webSearch = true;
    const res = await sample(prompt, opts), j = parseJSON(res.text);
    const pair = a => Array.isArray(a) && a.length === 2 ? [num(a[0], 1, 20000), num(a[1], 1, 30000)].sort((x, y) => x - y) : null;
    const today = new Date();
    S.live[dest.id] = { plane: pair(j.plane), train: pair(j.train), stay: Array.isArray(j.stay) && j.stay.length === 4 ? j.stay.map(n => num(n, 1, 10000)) : null, note: str(j.note, 200), src: (res.sources || []).filter(s => /^https:\/\//.test(s.url)).slice(0, 6).map(s => ({ title: str(s.title, 80), url: str(s.url, 300) })), at: today.getDate() + ' ' + MONTHS[today.getMonth()] };
    pushUndo(); recompute({ ctx: true, now: true });
    toast(lim && lim.webSearch ? 'Prix mis à jour depuis le web' : 'Prix mis à jour (sans recherche web)');
  } catch (e) {
    b.disabled = false;
    st.textContent = e && e.code === 'rate_limited' ? 'Limite atteinte, réessaie plus tard.' : 'Vérification impossible pour le moment.';
  }
}

/* ---------- Évènements ---------- */
function fillDatalists() {
  $('dl-from').innerHTML = ORIGINS.map(o => `<option value="${esc(o.name)}"></option>`).join('');
  $('dl-to').innerHTML = DESTS.map(d => `<option value="${esc(d.name)}">${esc(d.country)}</option>`).join('');
}
function setCtx(fn, o = {}) { pushUndo(); fn(); fillForm(); recompute({ ctx: true, ...o }); }
function toggle(g, id) {
  pushUndo();
  if (g === 'tr') S.sel.tr = id;
  else if (g === 'st') S.sel.st = +id;
  else { const a = S.sel[g], i = a.indexOf(id); i >= 0 ? a.splice(i, 1) : a.push(id); }
  S.touched = true;
  recompute();
}
function bind() {
  $('ints').innerHTML = INTERESTS.map(([k, l]) => `<label class="chip"><input type="checkbox" id="i-${k}" value="${k}"><span>${ic(CATS[k][1])} ${l}</span></label>`).join('');
  $('f').addEventListener('submit', e => { e.preventDefault(); recompute({ ctx: true, dest: true, anim: true, now: true }); $('diagnostic').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
  $('from').addEventListener('change', () => { const id = findOrig($('from').value); if (id) setCtx(() => S.from = id, { anim: true }); else { toast('Ville de départ inconnue : choisis dans la liste'); fillForm(); } });
  const toChange = () => { const d = findDest($('to').value); if (d) { if (d.id !== S.to) setCtx(() => { S.to = d.id; S.sel = null; S.touched = false; }, { dest: true, anim: true }); } else hintTo(); };
  $('to').addEventListener('change', toChange);
  $('to').addEventListener('input', () => { if (findDest($('to').value) && norm(findDest($('to').value).name) === norm($('to').value)) toChange(); else hintTo(); });
  $('to-hint').addEventListener('click', e => { if (e.target.closest('#gen')) genDest(); });
  $('start').addEventListener('change', () => { if ($('start').value) setCtx(() => S.start = $('start').value); });
  $('n-m').onclick = () => S.nights > 1 && setCtx(() => S.nights--);
  $('n-p').onclick = () => S.nights < 21 && setCtx(() => S.nights++);
  $('p-m').onclick = () => S.pax > 1 && setCtx(() => S.pax--);
  $('p-p').onclick = () => S.pax < 9 && setCtx(() => S.pax++);
  const bnum = () => { let a = Math.max(0, +$('bmin').value || 0), b = Math.max(0, +$('bmax').value || 0); if (b < a) [a, b] = [b, a]; setCtx(() => S.budget = [a, b]); };
  $('bmin').addEventListener('change', bnum); $('bmax').addEventListener('change', bnum);
  let rt = 0, pushed = false;
  const brange = e => {
    let a = +$('r-min').value, b = +$('r-max').value;
    if (a > b - 20) { if (e.target.id === 'r-min') a = b - 20; else b = a + 20; $('r-min').value = a; $('r-max').value = b; }
    if (!pushed) { pushUndo(); pushed = true; }
    S.budget = [v2b(a), v2b(b)]; $('bmin').value = S.budget[0]; $('bmax').value = S.budget[1]; budgetFill();
    clearTimeout(rt); rt = setTimeout(() => recompute({ ctx: true }), 60);
  };
  for (const id of ['r-min', 'r-max']) { $(id).addEventListener('input', brange); $(id).addEventListener('change', () => { pushed = false; }); }
  $('ints').addEventListener('change', e => { const k = e.target.value; setCtx(() => { S.interests = e.target.checked ? [...new Set([...S.interests, k])] : S.interests.filter(x => x !== k); }); });
  for (const p of ['calme', 'equilibre', 'intense']) $('pace-' + p).addEventListener('change', () => setCtx(() => S.pace = p));

  $('track').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) pickDest(b.dataset.d); });
  $('alts').addEventListener('click', e => {
    const d = e.target.closest('[data-d]'); if (d) return pickDest(d.dataset.d, true);
    const b = e.target.closest('[data-alt]'); if (!b) return;
    const k = b.dataset.alt, v = b.dataset.v;
    if (k === 'fit') { pushUndo(); S.sel = { dest: dest.id, ...compose(dest, ctx, 'fit') }; S.touched = true; recompute(); toast('Recomposé dans ta fourchette'); }
    if (k === 'n') setCtx(() => S.nights = +v);
    if (k === 'b') setCtx(() => S.budget[1] = +v);
    if (k === 'm') setCtx(() => { const st = parseDay(S.start); let y = st.getFullYear(); if (+v - 1 < st.getMonth()) y++; S.start = isoDay(new Date(y, +v - 1, Math.min(st.getDate(), 28))); });
  });
  $('scen').addEventListener('click', e => { const b = e.target.closest('[data-sc]'); if (!b) return; pushUndo(); S.sel = { dest: dest.id, ...compose(dest, ctx, b.dataset.sc) }; S.touched = true; recompute(); toast('Base ' + LVL[b.dataset.sc].toLowerCase() + ' appliquée'); });
  $('live').addEventListener('click', e => { if (e.target.closest('#live-b')) checkPrices(); });
  $('composer').addEventListener('click', e => {
    if (e.target.closest('a')) return;
    const f = e.target.closest('[data-f]'); if (f) { filter = f.dataset.f; applyFilter(); return; }
    const c = e.target.closest('[data-g]'); if (c) toggle(c.dataset.g, c.dataset.id);
  });
  $('auto').onclick = () => { pushUndo(); S.sel = { dest: dest.id, ...compose(dest, ctx, 'fit') }; S.touched = true; recompute(); toast('Composé dans ta fourchette'); };
  $('clear').onclick = () => { pushUndo(); S.sel.pl = []; S.sel.fd = []; S.sel.xp = []; S.touched = true; recompute(); };
  $('undo').onclick = undo;
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); undo(); } });
  $('build-b').onclick = build;
  $('plan').addEventListener('click', async e => {
    const pv = e.target.closest('[data-pv]'); if (pv) return setPlanView(pv.dataset.pv);
    if (!e.target.closest('#copy')) return;
    try { await navigator.clipboard.writeText(planText()); toast('Plan copié'); } catch (err) { toast('Copie refusée par le navigateur'); }
  });
  // Projecteur et inclinaison des cartes.
  const tilt = matchMedia('(hover: hover)').matches && !reduce;
  let lastCard = null;
  $('composer').addEventListener('pointermove', e => {
    const c = e.target.closest('.card,.tc');
    if (lastCard && lastCard !== c) lastCard.style.transform = '';
    lastCard = c; if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
    if (tilt) c.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 5}deg) rotateY(${(x - 0.5) * 6}deg) translateY(-3px)`;
  });
  $('composer').addEventListener('pointerleave', () => { if (lastCard) lastCard.style.transform = ''; lastCard = null; });
  // Étape visible dans la navigation.
  const links_ = [...document.querySelectorAll('.steps a')];
  const io = new IntersectionObserver(es => { for (const en of es) if (en.isIntersecting) links_.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id)); }, { rootMargin: '-45% 0px -50% 0px' });
  for (const id of ['projet', 'diagnostic', 'composer', 'itineraire']) io.observe($(id));
  addEventListener('claude:export', e => {
    if (!dest) return;
    e.detail.setRows('#g-pl', dest.pl.map(p => ({ 'Lieu': p.name, 'Quartier': p.area, 'Durée': fmtDur(p.h), 'Prix par personne': p.price ? eur(p.price) : 'Gratuit', 'Choisi': S.sel.pl.includes(p.id) ? 'oui' : 'non', 'Carte': links(dest, plan, ctx).place(p) })));
  });
}
function pickDest(id, scroll) {
  const d = DESTS.find(x => x.id === id); if (!d) return;
  if (d.id !== S.to) setCtx(() => { S.to = d.id; S.sel = null; S.touched = false; }, { dest: true, anim: true });
  if (scroll) $('diagnostic').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
}

/* ---------- Démarrage ---------- */
let booted = false;
function start(data) {
  if (booted) return; booted = true;
  const saved = data && data.S ? data.S : loadLS();
  S = Object.assign(defaults(), saved);
  if (!Array.isArray(S.budget) || S.budget.length !== 2) S.budget = defaults().budget;
  for (const g of S.gen || []) { try { makeDest(g); } catch (e) { /* fiche illisible ignorée */ } }
  syncOrigins();
  if (!ORIGINS.some(o => o.id === S.from)) S.from = 'paris';
  fillDatalists(); bind(); fillForm();
  globe = makeGlobe($('globe'), { onPick: id => pickDest(id, false) });
  globe.pins(DESTS);
  recompute({ ctx: true, dest: true, anim: true, now: true });
  window.claude?.hot?.snapshot?.(() => ({ S }));
  if (PH) { PH.config.onCredit = credits; credits(PH.credits()); }
  (async () => {
    try { sample = await window.claude?.use?.('sample'); } catch (e) { sample = null; }
    if (!sample) return;
    try { lim = await sample.limits(); } catch (e) { lim = null; }
    $('ai-chip').hidden = false; $('ai-chip').innerHTML = ic('sparkles') + ' Claude connecté';
    $('f-live').textContent = 'Claude est connecté : tu peux générer une destination hors catalogue et vérifier les prix en ligne.';
    hintTo(); renderLive();
  })();
}
// Crédits des photos affichées (auteur et licence, lien vers la page du fichier).
function credits(list) {
  const c = (list || []).filter(p => p && p.credit && /^https:\/\//.test(p.page || ''));
  $('credits').innerHTML = c.length ? 'Photos sous licence libre : ' + c.map(p => `<a href="${esc(p.page)}" target="_blank" rel="noopener">${esc(p.credit)}</a>`).join(' · ') + '.' : '';
}
const hot = window.claude?.hot;
if (hot && hot.ready) { hot.ready(d => start(d || {})); setTimeout(() => start({}), 2500); }
else start(hot?.data ?? {});
}
