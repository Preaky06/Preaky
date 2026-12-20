/* Escale — moteur : prix, faisabilité, composition automatique et itinéraire jour par jour.
   Toutes les sommes sont en euros. Chaque ligne a trois valeurs : lo (prix bas trouvable),
   est (prix probable), hi (prix haut). */

const MONTHS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const MON3 = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const DAYS = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
const PACE_H = { calme: 5, equilibre: 7, intense: 9 };

const R = n => Math.round(n);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const eur = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(R(n));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function hav(a, b, c, d) {
  const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
function parseDay(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
function addDays(dt, n) { const x = new Date(dt); x.setDate(x.getDate() + n); return x; }
function isoDay(dt) { return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); }
function fmtDay(dt) { return DAYS[dt.getDay()] + ' ' + dt.getDate() + ' ' + MONTHS[dt.getMonth()]; }
function fmtH(h) { const m = R(h * 60 / 5) * 5, hh = Math.floor(m / 60) % 24, mm = m % 60; return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); }
function fmtDur(h) { if (h < 1) return R(h * 60) + ' min'; const hh = Math.floor(h), mm = R((h - hh) * 60 / 5) * 5; return hh + ' h' + (mm ? ' ' + String(mm).padStart(2, '0') : ''); }
function line(est, loF = 0.85, hiF = 1.3) { return { lo: est * loF, est, hi: est * hiF }; }
function sum(lines) { return lines.reduce((a, l) => ({ lo: a.lo + l.lo, est: a.est + l.est, hi: a.hi + l.hi }), { lo: 0, est: 0, hi: 0 }); }

/* Contexte : tout ce qui dépend du formulaire. */
function makeCtx(s) {
  const orig = ORIGINS.find(o => o.id === s.from) || ORIGINS[0];
  const start = parseDay(s.start), today = new Date(); today.setHours(0, 0, 0, 0);
  return {
    orig, start, nights: clamp(s.nights | 0, 1, 21), pax: clamp(s.pax | 0, 1, 9), budget: s.budget.slice(),
    interests: new Set(s.interests), pace: s.pace, month: start.getMonth() + 1,
    lead: Math.round((start - today) / 864e5), live: s.live || {}
  };
}

function seasonStay(d, m) { return d.pk.includes(m) ? 1.25 : d.best.includes(m) ? 1 : 0.88; }
function seasonFly(d, m, lead, start) {
  let k = d.pk.includes(m) || m === 7 || m === 8 ? 1.25 : 1;
  const md = (start.getMonth() + 1) * 100 + start.getDate();
  if (md >= 1218 || md <= 103) k = Math.max(k, 1.35);
  if (lead < 14) k *= 1.4; else if (lead < 30) k *= 1.18; else if (lead > 150) k *= 0.95;
  return k;
}

/* Options de transport aller-retour. */
function transportOptions(d, ctx) {
  const o = ctx.orig, km = hav(o.lat, o.lon, d.lat, d.lon), pax = ctx.pax, out = [];
  const ground = o.region === 'EU' && d.region === 'EU';
  const live = ctx.live[d.id] || {};
  if (km < 60) return [{ id: 'local', mode: 'Sur place', icon: 'footprints', label: 'Vous y êtes déjà', km, dur: 0, co2: 0, ...line(0, 1, 1), per: 0, note: 'Pas de trajet longue distance.' }];
  if (km >= 300) {
    const k = seasonFly(d, ctx.month, ctx.lead, ctx.start);
    let lo = (km <= 3000 ? 45 + 0.055 * km : 170 + 0.058 * km) * k;
    if (live.plane) lo = live.plane[0];
    const est = live.plane ? (live.plane[0] + live.plane[1]) / 2 : lo * 1.3, hi = live.plane ? live.plane[1] : lo * 1.9;
    const stop = km > 10500, dur = km / 750 + 0.6 + (stop ? 3 : 0);
    const co2 = 2 * km * (km < 1000 ? 0.23 : km < 3500 ? 0.18 : 0.15);
    out.push({ id: 'plane', mode: 'Avion', icon: 'plane', label: 'Tarif léger, bagage cabine', km, dur, stop, co2, lo: lo * pax, est: est * pax, hi: hi * pax, per: est, live: !!live.plane, note: stop ? 'Une escale' : 'Vol direct ou court' });
    out.push({ id: 'plane+', mode: 'Avion', icon: 'luggage', label: 'Tarif classique, bagage en soute', km, dur, stop, co2, lo: lo * 1.4 * pax, est: est * 1.45 * pax, hi: hi * 1.5 * pax, per: est * 1.45, live: !!live.plane, note: 'Modifiable, siège choisi' });
  }
  if (ground && km <= 1300) {
    const lo = live.train ? live.train[0] : 30 + 0.11 * km, est = live.train ? (live.train[0] + live.train[1]) / 2 : lo * 1.35, hi = live.train ? live.train[1] : lo * 2.2;
    const dur = km <= 600 ? km / 140 + 0.4 : km / 115 + 0.5;
    out.push({ id: 'train', mode: 'Train', icon: 'train-front', label: km > 800 ? 'Avec correspondance ou train de nuit' : 'Grande vitesse', km, dur, co2: 2 * km * 0.03, lo: lo * pax, est: est * pax, hi: hi * pax, per: est, live: !!live.train, note: 'Centre-ville à centre-ville' });
  }
  if (ground && km <= 1900) {
    const lo = 25 + 0.07 * km, dur = km / 65 + 1;
    out.push({ id: 'bus', mode: 'Bus', icon: 'bus', label: dur > 9 ? 'Trajet de nuit possible' : 'Car longue distance', km, dur, co2: 2 * km * 0.03, lo: lo * pax, est: lo * 1.25 * pax, hi: lo * 1.8 * pax, per: lo * 1.25, note: 'Le moins cher, le plus long' });
  }
  if (ground && km <= 1500 && d.id !== 'londres' && o.id !== 'londres') {
    const fuel = 2 * km * 0.14 + 18 * ctx.nights, dur = km / 85 + (km / 400) * 0.5;
    out.push({ id: 'car', mode: 'Voiture', icon: 'car', label: 'Carburant, péages, parking', km, dur, co2: 2 * km * 0.19 / pax, lo: fuel * 0.85, est: fuel, hi: fuel * 1.2, per: fuel / pax, note: 'Coût partagé entre ' + pax });
  }
  return out;
}

function rooms(pax) { return Math.ceil(pax / 2); }
function stayCost(d, s, ctx) {
  const live = (ctx.live[d.id] || {}).stay;
  const night = live && live[s.tier] ? live[s.tier] : s.price * seasonStay(d, ctx.month);
  const units = s.tier === 0 ? ctx.pax : rooms(ctx.pax);
  return { ...line(night * units * ctx.nights, 0.8, 1.35), night, units };
}
function freeMeal(d, tier) { const m = d.meal; return [m[0], (m[0] + m[1]) / 2, m[1], (m[1] + m[2]) / 2][tier]; }
function breakfast(d, tier) { return d.meal[0] * (tier >= 2 ? 0.9 : 0.6); }

/* Plancher : le voyage le moins cher possible (transport le moins cher, dortoir, repas simples, aucune visite payante). */
function floorCost(d, ctx) {
  const tr = transportOptions(d, ctx).sort((a, b) => a.lo - b.lo)[0];
  const st = stayCost(d, d.stay[0], ctx);
  const days = ctx.nights + 1, meals = ctx.nights * 2 + 1;
  const food = line(ctx.pax * (meals * d.meal[0] + ctx.nights * d.meal[0] * 0.5), 0.85, 1.2);
  const loc = line(d.local * ctx.pax * days, 0.8, 1.2);
  const t = sum([tr, st, food, loc]);
  return { tr, st, food, loc, ...t };
}

/* Score d'un lieu selon les envies. */
function score(p, i, n, ctx) {
  let s = (n - i) / n;
  if (ctx.interests.has(p.cat)) s += 3;
  if (p.cat === 'qua' || p.cat === 'vue') s += 0.6;
  return s;
}

/* Capacité en heures par jour (sert à la composition et à l'itinéraire). */
function dayFrame(d, tr, ctx) {
  const pace = PACE_H[ctx.pace] || 7, out = [];
  const long = tr && tr.dur > 7;
  let arr = 12;
  if (tr) {
    if (tr.id.startsWith('plane')) arr = long ? 21 : 8 + tr.dur + 1.4;
    else if (tr.id === 'train') arr = 8 + tr.dur + 0.4;
    else if (tr.id === 'bus') arr = tr.dur > 10 ? 8 + (tr.dur - 12) : 8 + tr.dur;
    else if (tr.id === 'car') arr = 7 + tr.dur;
    else arr = 9;
  }
  arr = clamp(arr, 8, 23);
  for (let i = 0; i <= ctx.nights; i++) {
    const kind = i === 0 ? 'arr' : i === ctx.nights ? 'dep' : 'full';
    let avail = pace, startH = ctx.pace === 'intense' ? 8.5 : ctx.pace === 'calme' ? 9.75 : 9.25;
    if (kind === 'arr') { startH = arr + 0.75; avail = clamp(19.25 - startH, 0, pace); }
    if (kind === 'dep') { avail = tr && (tr.id === 'bus' || tr.id === 'car') && tr.dur > 8 ? 0 : Math.min(pace, 3.25); }
    out.push({ i, kind, avail, startH, arr: kind === 'arr' ? arr : null });
  }
  return out;
}

/* Composition automatique : eco, equi, prem, ou "fit" (la meilleure dans la fourchette). */
function compose(d, ctx, level) {
  if (level === 'fit') {
    let best = null;
    for (const lv of ['prem', 'equi', 'eco']) {
      const s = compose(d, ctx, lv), t = planTotals(d, s, ctx);
      best = best || { s, t };
      if (t.est <= ctx.budget[1]) { best = { s, t }; break; }
      best = t.est < best.t.est ? { s, t } : best;
    }
    // Sous la fourchette : on ajoute des expériences tant que ça rentre.
    const s = best.s;
    for (const x of d.xp.slice().sort((a, b) => (ctx.interests.has(b.cat) ? 1 : 0) - (ctx.interests.has(a.cat) ? 1 : 0))) {
      if (s.xp.includes(x.id)) continue;
      const t = planTotals(d, s, ctx);
      if (t.est >= ctx.budget[0]) break;
      s.xp.push(x.id);
      if (planTotals(d, s, ctx).est > ctx.budget[1]) s.xp.pop();
    }
    return s;
  }
  const trs = transportOptions(d, ctx);
  let tr;
  if (level === 'eco') tr = trs.filter(t => t.dur <= Math.max(9, ctx.nights * 2.5)).sort((a, b) => a.lo - b.lo)[0] || trs[0];
  else if (level === 'prem') tr = trs.find(t => t.id === 'train' && t.dur <= 6) || trs.find(t => t.id === 'plane+') || trs[0];
  else tr = trs.find(t => t.id === 'train' && t.dur <= 7) || trs.find(t => t.id === 'plane') || trs[0];
  const st = level === 'eco' ? 0 : level === 'prem' ? 3 : 1;
  const frame = dayFrame(d, tr, ctx);
  const full = frame.filter(f => f.kind === 'full').length;
  let cap = frame.reduce((a, f) => a + f.avail, 0) * (level === 'eco' ? 0.8 : 0.9);
  const n = d.pl.length;
  let cand = d.pl.map((p, i) => ({ p, s: score(p, i, n, ctx) / (level === 'eco' ? 1 + p.price / 12 : 1) })).sort((a, b) => b.s - a.s);
  const pl = [];
  let trips = 0, eves = 0;
  for (const { p } of cand) {
    if (p.flag === 'd') { if (trips < Math.max(0, full - 1) && ctx.nights >= 3 && (ctx.interests.has(p.cat) || level === 'prem') && trips < 2) { pl.push(p.id); trips++; cap -= 0; } continue; }
    if (p.flag === 'e') { if (eves < ctx.nights) { pl.push(p.id); eves++; } continue; }
    if (cap - p.h - 0.4 < 0) continue;
    pl.push(p.id); cap -= p.h + 0.4;
  }
  const meals = ctx.nights * 2 + 1;
  const byPrice = d.fd.slice().sort((a, b) => a.price - b.price);
  let fd;
  if (level === 'eco') fd = byPrice.filter(f => f.price <= d.meal[0] * 1.4).slice(0, 3).map(f => f.id);
  else if (level === 'prem') fd = d.fd.map(f => f.id).slice(0, meals);
  else fd = byPrice.filter(f => f.kind !== 'Gastronomique').slice(0, Math.min(4, meals)).map(f => f.id);
  const xps = d.xp.slice().sort((a, b) => (ctx.interests.has(b.cat) ? 1 : 0) - (ctx.interests.has(a.cat) ? 1 : 0));
  const xp = level === 'eco' ? [] : level === 'prem' ? xps.slice(0, 2).map(x => x.id) : xps.slice(0, 1).map(x => x.id);
  return { tr: tr.id, st, pl, fd, xp };
}

/* L'itinéraire jour par jour. Retourne les jours, les éléments non placés et les totaux. */
function buildPlan(d, sel, ctx) {
  const trs = transportOptions(d, ctx);
  const tr = trs.find(t => t.id === sel.tr) || trs[0];
  const stay = d.stay[sel.st] || d.stay[1];
  const frame = dayFrame(d, tr, ctx);
  const days = frame.map(f => ({ ...f, date: addDays(ctx.start, f.i), items: [], ev: null, trip: null, used: 0, lunch: null, dinner: null, bfast: null }));
  const P = sel.pl.map(id => d.pl.find(p => p.id === id)).filter(Boolean);
  const X = sel.xp.map(id => d.xp.find(x => x.id === id)).filter(Boolean).map(x => ({ ...x, isXp: true, flag: x.when === 's' ? 'e' : '' }));
  const over = [];
  const H = { lat: stay.lat, lon: stay.lon };

  // 1. Excursions à la journée : une journée pleine chacune.
  const fulls = days.filter(x => x.kind === 'full');
  const order = fulls.slice(1).concat(fulls.slice(0, 1));
  for (const p of P.filter(p => p.flag === 'd')) {
    const day = order.find(x => !x.trip);
    if (day) { day.trip = p; day.used = day.avail; } else over.push(p);
  }
  // 2. Demi-journées : ce qui est proche du logement. Journées pleines : balayage angulaire autour du logement,
  //    pour que chaque jour couvre un secteur de la ville, avec des journées équilibrées.
  let U = P.filter(p => !p.flag).concat(X.filter(x => !x.flag));
  const dist = p => hav(H.lat, H.lon, p.lat, p.lon);
  const cent = day => { const it = day.trip ? [day.trip] : day.items; if (!it.length) return H; return { lat: it.reduce((a, b) => a + b.lat, 0) / it.length, lon: it.reduce((a, b) => a + b.lon, 0) / it.length }; };
  const free = fulls.filter(x => !x.trip);
  const capFull = free.reduce((a, x) => a + x.avail, 0);
  const need = () => U.reduce((a, p) => a + p.h + 0.3, 0);
  for (const day of days.filter(x => x.kind !== 'full' && x.avail >= 1)) {
    if (day.kind === 'dep' && need() <= capFull) continue;
    for (const p of U.filter(p => dist(p) < 4).sort((a, b) => U.indexOf(a) - U.indexOf(b))) {
      if (day.used + p.h + 0.3 > day.avail) continue;
      day.items.push(p); day.used += p.h + 0.3; U = U.filter(q => q !== p);
    }
  }
  if (free.length && U.length) {
    const k0 = Math.cos(H.lat * Math.PI / 180);
    let A = U.map(p => ({ p, a: Math.atan2((p.lon - H.lon) * k0, p.lat - H.lat) })).sort((x, y) => x.a - y.a);
    let gi = 0, gmax = -1;
    for (let i = 0; i < A.length; i++) { const nx = A[(i + 1) % A.length], g = A.length === 1 ? 7 : (nx.a - A[i].a + 2 * Math.PI) % (2 * Math.PI); if (g > gmax) { gmax = g; gi = (i + 1) % A.length; } }
    A = A.slice(gi).concat(A.slice(0, gi));
    const target = Math.max(need() / free.length, (PACE_H[ctx.pace] || 7) * 0.55);
    let k = 0;
    for (const { p } of A) {
      const c = p.h + 0.3;
      while (free[k] && (free[k].used + c > free[k].avail || (free[k].used >= target * 0.9 && k < free.length - 1))) k++;
      let day = free[k];
      if (!day) day = free.filter(x => x.used + c <= x.avail).sort((x, y) => { const cx = cent(x), cy = cent(y); return hav(cx.lat, cx.lon, p.lat, p.lon) - hav(cy.lat, cy.lon, p.lat, p.lon); })[0];
      if (!day) { over.push(p); continue; }
      day.items.push(p); day.used += c;
    }
    U = [];
  }
  for (const p of U) {
    const day = days.filter(x => !x.trip && x.used + p.h + 0.3 <= x.avail)[0];
    if (day) { day.items.push(p); day.used += p.h + 0.3; } else over.push(p);
  }

  // 3. Soirées.
  const eves = P.filter(p => p.flag === 'e').concat(X.filter(x => x.flag === 'e'));
  for (const e of eves) {
    const ok = days.filter(x => !x.ev && x.kind !== 'dep' && !(x.kind === 'arr' && x.arr >= 19));
    if (!ok.length) { over.push(e); continue; }
    ok.sort((a, b) => { const ca = cent(a), cb = cent(b); return hav(ca.lat, ca.lon, e.lat, e.lon) - hav(cb.lat, cb.lon, e.lat, e.lon); });
    ok[0].ev = e;
  }

  // 4. Ordre dans la journée : plus proche voisin depuis le logement.
  for (const day of days) {
    const rest = day.items.slice(), seq = []; let cur = H;
    while (rest.length) { rest.sort((a, b) => hav(cur.lat, cur.lon, a.lat, a.lon) - hav(cur.lat, cur.lon, b.lat, b.lon)); cur = rest.shift(); seq.push(cur); }
    day.items = seq;
  }

  // 5. Repas : chaque adresse choisie va au créneau le plus proche géographiquement.
  const F = sel.fd.map(id => d.fd.find(f => f.id === id)).filter(Boolean);
  const slots = [];
  for (const day of days) {
    const lunchOk = day.kind === 'full' || (day.kind === 'arr' && day.arr <= 12.5) || (day.kind === 'dep' && day.avail >= 2);
    if (lunchOk) slots.push({ day, k: 'lunch', trip: !!day.trip });
    if (day.kind !== 'dep' && !(day.kind === 'arr' && day.arr >= 20.5)) slots.push({ day, k: 'dinner' });
    if (day.kind !== 'arr') slots.push({ day, k: 'bfast' });
  }
  const unfed = [];
  for (const f of F.slice().sort((a, b) => b.price - a.price)) {
    const ok = slots.filter(s => !s.f && !s.trip && (f.when === 'b' ? s.k === 'bfast' : f.when === 'l' ? s.k === 'lunch' : f.when === 'd' ? s.k === 'dinner' : s.k !== 'bfast'));
    if (!ok.length) { unfed.push(f); continue; }
    ok.sort((a, b) => { const ca = cent(a.day), cb = cent(b.day); return hav(ca.lat, ca.lon, f.lat, f.lon) - hav(cb.lat, cb.lon, f.lat, f.lon) + (a.day.i - b.day.i) * 0.01; });
    ok[0].f = f;
  }
  for (const s of slots) s.day[s.k] = s.f ? { ...s.f } : { free: true, trip: s.trip };

  // 6. Horaires.
  const hop = (a, b) => {
    const km = hav(a.lat, a.lon, b.lat, b.lon);
    if (km < 0.25) return null;
    if (km <= 1.6) return { km, min: km * 13, how: 'à pied', icon: 'footprints' };
    if (km <= 12) return { km, min: 8 + km * 3.2, how: d.taxi ? 'en taxi' : 'en transports', icon: d.taxi ? 'car' : 'tram-front' };
    return { km, min: 15 + km * 1.5, how: d.taxi ? 'en taxi' : 'en train ou taxi', icon: d.taxi ? 'car' : 'train-front' };
  };
  const tier = stay.tier;
  let walkKm = 0;
  for (const day of days) {
    const ev = [];
    let t = day.startH, pos = H;
    const add = (o) => { ev.push(o); };
    if (day.kind === 'arr') {
      add({ t: tr.dur > 7 ? null : day.arr - (tr.dur || 0) - (tr.id.startsWith('plane') ? 1.4 : 0.4), type: 'go', icon: tr.icon, name: 'Départ de ' + ctx.orig.name, sub: tr.mode + ' · ' + fmtDur(tr.dur) + (tr.stop ? ' · une escale' : ''), cost: 0 });
      add({ t: day.arr, type: 'stay', icon: 'bed-double', name: 'Arrivée, ' + stay.label.toLowerCase() + ' à ' + stay.area, sub: tr.dur > 7 ? 'Heure locale ; selon le vol, arrivée possible le lendemain' : 'Dépôt des bagages', cost: 0 });
      t = day.arr + 0.75;
    }
    // Une adresse « petit-déjeuner » loin du logement devient une pause gourmande près de l'étape la plus proche.
    let pause = null, pauseAt = null;
    if (day.bfast && day.kind !== 'arr') {
      const b = day.bfast, its = day.trip ? [] : day.items;
      const near = !b.free && its.length ? its.slice().sort((x, y) => hav(x.lat, x.lon, b.lat, b.lon) - hav(y.lat, y.lon, b.lat, b.lon))[0] : null;
      if (!b.free && (dist(b) > 1.2 || /glac|dessert/i.test(b.kind)) && near && hav(near.lat, near.lon, b.lat, b.lon) < 2.5 && /p[aâ]tiss|douceur|glac|dessert|go[uû]ter|boulang/i.test(b.kind)) { pause = b; pauseAt = near; add({ t: t - 0.6, type: 'food', icon: 'coffee', name: 'Petit-déjeuner', sub: 'Café près du logement', cost: breakfast(d, tier) * ctx.pax }); }
      else {
        add({ t: t - 0.6, type: 'food', icon: 'coffee', name: b.free ? 'Petit-déjeuner' : b.name, sub: b.free ? 'Café du quartier' : b.kind + ' · ' + b.area, cost: (b.free ? breakfast(d, tier) : b.price) * ctx.pax, ref: b.free ? null : b });
        if (!b.free) pos = b;
      }
    }
    const lunch = () => {
      const l = day.lunch; if (!l || l.done) return;
      l.done = true;
      if (!l.free) { const h = hop(pos, l); if (h) { add({ type: 'hop', ...h }); t += h.min / 60; walkKm += h.how === 'à pied' ? h.km : 0; } pos = l; }
      add({ t: Math.max(t, 12.25), type: 'food', icon: 'utensils', name: l.free ? (l.trip ? 'Déjeuner sur place' : 'Déjeuner libre') : l.name, sub: l.free ? 'Budget ≈ ' + eur(freeMeal(d, tier)) + ' par personne' : l.kind + ' · ' + l.area, cost: (l.free ? freeMeal(d, tier) : l.price) * ctx.pax, ref: l.free ? null : l });
      t = Math.max(t, 12.25) + 1.1;
    };
    if (day.trip) {
      const p = day.trip;
      add({ t, type: 'trip', icon: CATS[p.cat][1], name: p.name, sub: 'Excursion à la journée · ' + fmtDur(p.h), cost: p.price * ctx.pax, ref: p });
      if (day.lunch) { day.lunch.done = true; add({ t: t + 3.25, type: 'food', icon: 'utensils', name: 'Déjeuner sur place', sub: 'Budget ≈ ' + eur(freeMeal(d, tier)) + ' par personne', cost: freeMeal(d, tier) * ctx.pax }); }
      t += p.h;
    } else {
      if (!day.items.length && day.kind === 'full') add({ t, type: 'free', icon: 'sunrise', name: 'Matinée libre', sub: 'Grasse matinée, marché ou balade sans but', cost: 0 });
      for (let n = 0; n < day.items.length; n++) {
        const p = day.items[n];
        if (t >= 12 || (t + p.h > 13.75 && t >= 11.25)) lunch();
        const h = hop(pos, p);
        if (h) { add({ type: 'hop', ...h }); t += h.min / 60; if (h.how === 'à pied') walkKm += h.km; }
        const spans = t < 12 && t + p.h > 13 && p.h >= 3 && day.lunch && day.lunch.free && !day.lunch.done;
        add({ t, type: 'see', icon: p.isXp ? 'ticket' : CATS[p.cat][1], name: p.name, sub: (p.area ? p.area + ' · ' : '') + fmtDur(p.h), cost: p.price * ctx.pax, ref: p });
        if (spans) { day.lunch.done = true; add({ t: 12.5, type: 'food', icon: 'utensils', name: 'Déjeuner sur place', sub: 'Budget ≈ ' + eur(freeMeal(d, tier)) + ' par personne', cost: freeMeal(d, tier) * ctx.pax }); }
        t += p.h; pos = p;
        if (p === pauseAt && day.lunch && !day.lunch.done && t >= 11 && t <= 14.5 && day.items[n + 1]) pauseAt = day.items[n + 1];
        else if (p === pauseAt) {
          const h2 = hop(pos, pause); if (h2) { add({ type: 'hop', ...h2 }); t += h2.min / 60; if (h2.how === 'à pied') walkKm += h2.km; }
          add({ t, type: 'food', icon: 'coffee', name: pause.name, sub: 'Pause gourmande · ' + pause.kind, cost: pause.price * ctx.pax, ref: pause });
          t += 0.4; pos = pause;
        }
      }
      if (day.kind !== 'dep') lunch();
    }
    if (day.kind === 'dep') {
      lunch();
      add({ t: Math.max(t + 0.5, 13), type: 'go', icon: tr.icon, name: 'Retour vers ' + ctx.orig.name, sub: tr.mode + ' · ' + fmtDur(tr.dur), cost: 0 });
    } else {
      const free = 18.5 - t;
      const ev0 = day.ev, sunset = ev0 && (ev0.cat === 'vue' || /coucher|crépuscule/i.test(ev0.name));
      if (free >= 1.5 && !day.trip && day.kind !== 'arr') add({ t, type: 'free', icon: 'sun', name: 'Temps libre', sub: 'Flâner ' + (day.items.length ? 'autour de ' + (day.items[day.items.length - 1].area || 'ton quartier') : 'dans le quartier') + ', pause en terrasse', cost: 0 });
      const placeEv = (tt) => { const e = ev0; add({ t: tt, type: 'night', icon: e.isXp ? 'ticket' : CATS[e.cat][1], name: e.name, sub: (e.area ? e.area + ' · ' : '') + fmtDur(e.h), cost: e.price * ctx.pax, ref: e }); };
      if (ev0 && sunset) placeEv(Math.max(18.25, t));
      const dn = day.dinner;
      const dt = ev0 && sunset ? Math.max(18.25, t) + ev0.h + 0.25 : Math.max(19.5, t + 0.25);
      if (dn) add({ t: dt, type: 'food', icon: 'wine', name: dn.free ? 'Dîner libre' : dn.name, sub: dn.free ? 'Budget ≈ ' + eur(freeMeal(d, tier)) + ' par personne' : dn.kind + ' · ' + dn.area, cost: (dn.free ? freeMeal(d, tier) : dn.price) * ctx.pax, ref: dn.free ? null : dn });
      if (ev0 && !sunset) placeEv(dt + 1.5);
    }
    day.ev_ = ev;
    const areas = {};
    for (const p of (day.trip ? [day.trip] : day.items.concat(day.ev ? [day.ev] : []))) if (p.area) areas[p.area] = (areas[p.area] || 0) + 1;
    day.title = Object.keys(areas).sort((a, b) => areas[b] - areas[a]).slice(0, 2).join(' et ') || (day.kind === 'arr' ? 'Arrivée' : day.kind === 'dep' ? 'Dernière matinée' : 'Journée libre');
    day.cost = ev.reduce((a, e) => a + (e.cost || 0), 0);
  }

  const totals = planTotals(d, sel, ctx, { days, tr, stay });
  return { d, tr, trs, stay, days, over, unfed, totals, walkKm };
}

/* Totaux. Si le plan est fourni, les repas sont comptés créneau par créneau. */
function planTotals(d, sel, ctx, plan) {
  const trs = transportOptions(d, ctx);
  const tr = (plan && plan.tr) || trs.find(t => t.id === sel.tr) || trs[0];
  const stay = d.stay[sel.st] || d.stay[1];
  const st = stayCost(d, stay, ctx);
  const daysN = ctx.nights + 1;
  const loc = line(d.local * ctx.pax * daysN * (tr.id === 'car' ? 0.5 : 1), 0.8, 1.2);
  const acts = sel.pl.map(id => d.pl.find(p => p.id === id)).filter(Boolean).concat(sel.xp.map(id => d.xp.find(x => x.id === id)).filter(Boolean));
  const act = line(acts.reduce((a, p) => a + p.price, 0) * ctx.pax, 1, 1.05);
  let foodEst;
  if (plan) {
    foodEst = 0;
    for (const day of plan.days) for (const e of day.ev_ || []) if (e.type === 'food') foodEst += e.cost;
  } else {
    const meals = ctx.nights * 2 + 1, bf = ctx.nights;
    const F = sel.fd.map(id => d.fd.find(f => f.id === id)).filter(Boolean);
    const fb = F.filter(f => f.when === 'b').slice(0, bf), fm = F.filter(f => f.when !== 'b').slice(0, meals);
    foodEst = ctx.pax * (fb.reduce((a, f) => a + f.price, 0) + (bf - fb.length) * breakfast(d, stay.tier) + fm.reduce((a, f) => a + f.price, 0) + (meals - fm.length) * freeMeal(d, stay.tier));
  }
  const food = line(foodEst, 0.85, 1.25);
  const base = sum([tr, st, loc, act, food]);
  const buf = { lo: base.lo * 0.03, est: base.est * 0.07, hi: base.hi * 0.1 };
  const lines = [
    { ...tr, k: 'tr', label: 'Transport', icon: tr.icon },
    { ...st, k: 'st', label: 'Logement', icon: 'bed-double' },
    { ...act, k: 'act', label: 'Visites et expériences', icon: 'ticket' },
    { ...food, k: 'food', label: 'Repas', icon: 'utensils' },
    { ...loc, k: 'loc', label: 'Transports sur place', icon: 'tram-front' },
    { ...buf, k: 'buf', label: 'Imprévus, pourboires, taxes', icon: 'wallet' }
  ];
  const t = sum(lines);
  return { lines, ...t, tr, stay };
}

/* Verdict d'une sélection par rapport à la fourchette. */
function verdict(tot, fl, ctx) {
  const [mn, mx] = ctx.budget;
  if (fl.lo > mx) return { k: 'no', label: 'Impossible à ce budget', short: 'Impossible', msg: 'Même au plus juste (dortoir, transport le moins cher, repas simples, aucune visite payante), ce voyage coûte au moins ' + eur(fl.lo) + '. Il manque ' + eur(fl.lo - mx) + '.' };
  if (tot.lo > mx) return { k: 'over', label: 'Hors budget', short: 'Hors budget', msg: 'Ta sélection dépasse ta fourchette de ' + eur(tot.est - mx) + ', même aux meilleurs prix. Retire des éléments ou baisse la gamme de logement.' };
  if (tot.est > mx) return { k: 'tight', label: 'Serré', short: 'Serré', msg: 'Faisable seulement en trouvant les prix bas (réserver tôt, dates flexibles). Prix probable : ' + eur(tot.est) + ', soit ' + eur(tot.est - mx) + ' au-dessus.' };
  if (tot.est < mn) return { k: 'under', label: 'Sous ta fourchette', short: 'Marge', msg: 'Il te reste ' + eur(mx - tot.est) + ' avant ton maximum : de quoi monter en gamme ou ajouter une expérience.' };
  return { k: 'ok', label: 'Dans ta fourchette', short: 'Faisable', msg: 'Prix probable ' + eur(tot.est) + ', marge de ' + eur(mx - tot.est) + ' avant ton maximum.' };
}

/* Pistes quand le budget ne suffit pas. */
function alternatives(d, ctx) {
  const out = { nights: null, season: null, dests: [] };
  const mx = ctx.budget[1];
  for (let n = ctx.nights - 1; n >= 1; n--) { if (floorCost(d, { ...ctx, nights: n }).est <= mx) { out.nights = n; break; } }
  if (d.pk.includes(ctx.month)) {
    const m = d.best.find(m => !d.pk.includes(m)) || [11, 1, 2, 3].find(m => !d.pk.includes(m));
    if (m) { const st = new Date(ctx.start); st.setMonth(m - 1); if (st < ctx.start) st.setFullYear(st.getFullYear() + 1); const f = floorCost(d, { ...ctx, month: m, start: st, lead: ctx.lead + 60 }); out.season = { m, est: f.lo }; }
  }
  const rows = DESTS.filter(x => x.id !== d.id).map(x => {
    const eco = buildPlan(x, compose(x, ctx, 'eco'), ctx).totals.est, equi = buildPlan(x, compose(x, ctx, 'equi'), ctx).totals.est;
    const match = x.pl.filter(p => ctx.interests.has(p.cat)).length;
    return { x, eco, equi, match };
  }).filter(r => r.eco <= mx);
  rows.sort((a, b) => (b.match - a.match) * 120 + Math.abs(a.equi - (ctx.budget[0] + mx) / 2) - Math.abs(b.equi - (ctx.budget[0] + mx) / 2));
  out.dests = rows.slice(0, 4);
  return out;
}

/* Liens de réservation réels, préremplis. */
function links(d, plan, ctx) {
  const a = ctx.orig.name, b = d.name, s = isoDay(ctx.start), e = isoDay(addDays(ctx.start, ctx.nights)), u = encodeURIComponent;
  return {
    plane: 'https://www.google.com/travel/flights?q=' + u('Vols de ' + a + ' à ' + b + ' le ' + s + ' retour ' + e + ' ' + ctx.pax + ' adultes') + '&hl=fr',
    train: 'https://www.thetrainline.com/fr',
    bus: 'https://www.flixbus.fr/',
    car: 'https://www.google.com/maps/dir/?api=1&origin=' + u(a) + '&destination=' + u(b) + '&travelmode=driving',
    stay: 'https://www.booking.com/searchresults.fr.html?ss=' + u(plan.stay.area + ', ' + b) + '&checkin=' + s + '&checkout=' + e + '&group_adults=' + ctx.pax + '&no_rooms=' + (plan.stay.tier ? rooms(ctx.pax) : 1),
    place: p => 'https://www.google.com/maps/search/?api=1&query=' + u(p.name + ', ' + b),
    day: day => {
      const pts = [plan.stay].concat(day.trip ? [day.trip] : day.items).map(p => p.lat.toFixed(5) + ',' + p.lon.toFixed(5));
      return 'https://www.google.com/maps/dir/' + pts.join('/') + '/data=!4m2!4m1!3e2';
    }
  };
}
