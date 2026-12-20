/* Escale — affiches générées : chaque destination a son ciel, son relief et sa silhouette.
   Lumière venant de la gauche ; chaque volume a une face d'ombre à droite. */

let ART_UID = 0;
function rng(seed) { let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const SH = 'rgba(0,0,0,.18)', LT = 'rgba(255,255,255,.18)';

/* Silhouettes. x = gauche, b = sol, w = largeur, h = hauteur, c = couleur, k = lumière des fenêtres. */
const EL = {
  house(x, b, w, h, c, k, r) {
    const roof = w * 0.42;
    let s = `<path d="M${x} ${b}V${b - h}L${x + w / 2} ${b - h - roof}L${x + w} ${b - h}V${b}Z" fill="${c}"/><rect x="${x + w * 0.62}" y="${b - h}" width="${w * 0.38}" height="${h}" fill="${SH}"/>`;
    for (let i = 0; i < 2; i++) for (let j = 0; j < Math.floor(h / 14); j++) if (r() > 0.35) s += `<rect x="${x + w * (0.18 + i * 0.4)}" y="${b - h + 6 + j * 14}" width="${w * 0.18}" height="6" fill="${k}" opacity=".55"/>`;
    return s;
  },
  gable(x, b, w, h, c, k, r) {
    const g = w * 0.5, st = w / 6;
    const d = `M${x} ${b}V${b - h}H${x + st}V${b - h - g * 0.35}H${x + st * 2}V${b - h - g * 0.7}H${x + st * 2.5}L${x + w / 2} ${b - h - g}L${x + st * 3.5} ${b - h - g * 0.7}H${x + st * 4}V${b - h - g * 0.35}H${x + st * 5}V${b - h}H${x + w}V${b}Z`;
    let s = `<path d="${d}" fill="${mix(c, '#ffffff', r() * 0.25)}"/><rect x="${x + w * 0.66}" y="${b - h}" width="${w * 0.34}" height="${h}" fill="${SH}"/>`;
    for (let j = 0; j < Math.floor(h / 13); j++) s += `<rect x="${x + w * 0.22}" y="${b - h + 5 + j * 13}" width="${w * 0.56}" height="6" fill="${k}" opacity=".5"/>`;
    return s;
  },
  tower(x, b, w, h, c, k) {
    const t = w * 0.7;
    return `<rect x="${x + w * 0.2}" y="${b - h}" width="${w * 0.6}" height="${h}" fill="${c}"/><path d="M${x + w * 0.12} ${b - h}L${x + w / 2} ${b - h - t}L${x + w * 0.88} ${b - h}Z" fill="${c}"/><rect x="${x + w * 0.52}" y="${b - h}" width="${w * 0.28}" height="${h}" fill="${SH}"/><rect x="${x + w * 0.38}" y="${b - h + 8}" width="${w * 0.12}" height="10" fill="${k}" opacity=".6"/>`;
  },
  dome(x, b, w, h, c) {
    const r = w * 0.38, cx = x + w / 2, top = b - h * 0.55;
    return `<rect x="${x}" y="${top}" width="${w}" height="${h * 0.55}" fill="${c}"/><rect x="${cx - r * 0.8}" y="${top - r * 0.5}" width="${r * 1.6}" height="${r * 0.5}" fill="${c}"/><path d="M${cx - r} ${top - r * 0.5}A${r} ${r} 0 0 1 ${cx + r} ${top - r * 0.5}Z" fill="${c}"/><rect x="${cx - 1.5}" y="${top - r * 1.5 - 10}" width="3" height="12" fill="${c}"/><path d="M${cx} ${top - r * 1.5}A${r} ${r} 0 0 1 ${cx + r} ${top - r * 0.5}H${cx}Z" fill="${SH}"/><rect x="${cx}" y="${top}" width="${w / 2}" height="${h * 0.55}" fill="${SH}"/>`;
  },
  spire(x, b, w, h, c, k) {
    const bw = w * 0.5, bx = x + w * 0.25;
    return `<rect x="${bx}" y="${b - h * 0.6}" width="${bw}" height="${h * 0.6}" fill="${c}"/><path d="M${bx - 2} ${b - h * 0.6}L${x + w / 2} ${b - h * 1.25}L${bx + bw + 2} ${b - h * 0.6}Z" fill="${c}"/><path d="M${x + w / 2} ${b - h * 1.25}L${bx + bw + 2} ${b - h * 0.6}H${x + w / 2}Z" fill="${SH}"/><rect x="${x + w / 2}" y="${b - h * 0.6}" width="${bw / 2}" height="${h * 0.6}" fill="${SH}"/><circle cx="${x + w / 2}" cy="${b - h * 0.45}" r="${bw * 0.22}" fill="${k}" opacity=".6"/>`;
  },
  minaret(x, b, w, h, c) {
    const cx = x + w / 2, mw = Math.max(4, w * 0.22);
    return `<rect x="${cx - mw / 2}" y="${b - h}" width="${mw}" height="${h}" fill="${c}"/><rect x="${cx - mw}" y="${b - h * 0.72}" width="${mw * 2}" height="3" fill="${c}"/><path d="M${cx - mw / 2} ${b - h}L${cx} ${b - h - mw * 3}L${cx + mw / 2} ${b - h}Z" fill="${c}"/><rect x="${cx}" y="${b - h}" width="${mw / 2}" height="${h}" fill="${SH}"/>`;
  },
  skyscraper(x, b, w, h, c, k, r) {
    const s1 = h * (0.7 + r() * 0.15);
    let s = `<rect x="${x}" y="${b - s1}" width="${w}" height="${s1}" fill="${c}"/><rect x="${x + w * 0.15}" y="${b - h}" width="${w * 0.7}" height="${h - s1 + 1}" fill="${c}"/><rect x="${x + w * 0.6}" y="${b - h}" width="${w * 0.4}" height="${h}" fill="${SH}"/>`;
    for (let j = 0; j < Math.floor(s1 / 9); j++) for (let i = 0; i < 3; i++) if (r() > 0.45) s += `<rect x="${x + 3 + i * (w - 6) / 3}" y="${b - s1 + 4 + j * 9}" width="${(w - 6) / 3 - 3}" height="3" fill="${k}" opacity=".55"/>`;
    return s;
  },
  empire(x, b, w, h, c, k, r) {
    let s = '';
    const steps = [[1, 0.55], [0.75, 0.75], [0.5, 0.88], [0.3, 0.95]];
    for (const [f, hh] of steps) s += `<rect x="${x + w * (1 - f) / 2}" y="${b - h * hh}" width="${w * f}" height="${h * hh}" fill="${c}"/>`;
    s += `<rect x="${x + w / 2 - 1}" y="${b - h * 1.15}" width="2" height="${h * 0.2}" fill="${c}"/><rect x="${x + w / 2}" y="${b - h * 0.95}" width="${w / 2}" height="${h * 0.95}" fill="${SH}"/>`;
    for (let j = 0; j < Math.floor(h * 0.5 / 8); j++) if (r() > 0.4) s += `<rect x="${x + w * 0.2}" y="${b - h * 0.5 + j * 8}" width="${w * 0.25}" height="3" fill="${k}" opacity=".5"/>`;
    return s;
  },
  skytree(x, b, w, h, c) {
    const cx = x + w / 2;
    return `<path d="M${cx - w * 0.4} ${b}L${cx - 2} ${b - h}H${cx + 2}L${cx + w * 0.4} ${b}Z" fill="${c}"/><rect x="${cx - 7}" y="${b - h * 0.62}" width="14" height="7" rx="3" fill="${c}"/><rect x="${cx - 5}" y="${b - h * 0.8}" width="10" height="5" rx="2" fill="${c}"/><rect x="${cx - 0.7}" y="${b - h * 1.12}" width="1.4" height="${h * 0.14}" fill="${c}"/><path d="M${cx} ${b - h}H${cx + 2}L${cx + w * 0.4} ${b}H${cx}Z" fill="${SH}"/>`;
  },
  pagoda(x, b, w, h, c) {
    let s = '', n = 5, cx = x + w / 2;
    for (let i = 0; i < n; i++) {
      const tw = w * (1 - i * 0.14), y = b - (h * 0.85) * (i / n), y2 = y - h * 0.85 / n;
      s += `<rect x="${cx - tw * 0.32}" y="${y2 + 3}" width="${tw * 0.64}" height="${y - y2 - 3}" fill="${c}"/><path d="M${cx - tw / 2} ${y2 + 4}Q${cx - tw * 0.3} ${y2 - 1} ${cx} ${y2 - 2}Q${cx + tw * 0.3} ${y2 - 1} ${cx + tw / 2} ${y2 + 4}Z" fill="${c}"/>`;
    }
    s += `<rect x="${cx - 1}" y="${b - h * 1.05}" width="2" height="${h * 0.22}" fill="${c}"/><rect x="${cx}" y="${b - h * 0.85}" width="${w * 0.32}" height="${h * 0.85}" fill="${SH}"/>`;
    return s;
  },
  prang(x, b, w, h, c) {
    const cx = x + w / 2;
    let s = `<path d="M${x} ${b}V${b - h * 0.25}H${x + w}V${b}Z" fill="${c}"/>`;
    for (let i = 0; i < 6; i++) { const f = 1 - i * 0.14, y = b - h * 0.25 - i * h * 0.1; s += `<path d="M${cx - w * 0.35 * f} ${y}Q${cx - w * 0.3 * f} ${y - h * 0.1} ${cx - w * 0.28 * f} ${y - h * 0.11}H${cx + w * 0.28 * f}Q${cx + w * 0.3 * f} ${y - h * 0.1} ${cx + w * 0.35 * f} ${y}Z" fill="${c}"/>`; }
    s += `<path d="M${cx - 3} ${b - h * 0.85}L${cx} ${b - h * 1.12}L${cx + 3} ${b - h * 0.85}Z" fill="${c}"/><rect x="${cx}" y="${b - h * 0.85}" width="${w * 0.35}" height="${h * 0.85}" fill="${SH}"/>`;
    return s;
  },
  meru(x, b, w, h, c) {
    const cx = x + w / 2; let s = `<rect x="${cx - w * 0.18}" y="${b - h * 0.3}" width="${w * 0.36}" height="${h * 0.3}" fill="${c}"/>`;
    for (let i = 0; i < 5; i++) { const f = 1 - i * 0.16, y = b - h * 0.3 - i * h * 0.13; s += `<path d="M${cx - w * 0.5 * f} ${y}L${cx - w * 0.36 * f} ${y - h * 0.1}H${cx + w * 0.36 * f}L${cx + w * 0.5 * f} ${y}Z" fill="${c}"/>`; }
    return s + `<rect x="${cx}" y="${b - h * 0.95}" width="${w * 0.5}" height="${h * 0.95}" fill="${SH}"/>`;
  },
  cube(x, b, w, h, c, k, r) {
    const wall = '#f8f4ec', blue = '#2a5fbf';
    let s = `<rect x="${x}" y="${b - h}" width="${w}" height="${h}" fill="${wall}"/><rect x="${x + w * 0.65}" y="${b - h}" width="${w * 0.35}" height="${h}" fill="rgba(60,80,120,.16)"/><rect x="${x + w * 0.2}" y="${b - h * 0.55}" width="${w * 0.22}" height="${h * 0.3}" fill="${blue}"/>`;
    if (r() > 0.55) { const rr = w * 0.32, cx = x + w / 2; s += `<path d="M${cx - rr} ${b - h}A${rr} ${rr} 0 0 1 ${cx + rr} ${b - h}Z" fill="${blue}"/><rect x="${cx - 1}" y="${b - h - rr - 8}" width="2" height="9" fill="${wall}"/>`; }
    return s;
  },
  windmill(x, b, w, h, c) {
    const cx = x + w / 2, top = b - h * 0.8;
    return `<path d="M${x + w * 0.2} ${b}L${x + w * 0.32} ${top}H${x + w * 0.68}L${x + w * 0.8} ${b}Z" fill="${c}"/><path d="M${x + w * 0.28} ${top}Q${cx} ${top - h * 0.18} ${x + w * 0.72} ${top}Z" fill="${c}"/><g stroke="${c}" stroke-width="3" stroke-linecap="round"><path d="M${cx - h * 0.5} ${top - h * 0.5}L${cx + h * 0.5} ${top + h * 0.5}"/><path d="M${cx + h * 0.5} ${top - h * 0.5}L${cx - h * 0.5} ${top + h * 0.5}"/></g><path d="M${cx} ${top}H${x + w * 0.68}L${x + w * 0.8} ${b}H${cx}Z" fill="${SH}"/>`;
  },
  clock(x, b, w, h, c, k) {
    const bx = x + w * 0.25, bw = w * 0.5, cx = x + w / 2;
    return `<rect x="${bx}" y="${b - h}" width="${bw}" height="${h}" fill="${c}"/><rect x="${bx - 2}" y="${b - h - 6}" width="${bw + 4}" height="8" fill="${c}"/><path d="M${bx} ${b - h - 6}L${cx} ${b - h - bw * 1.6}L${bx + bw} ${b - h - 6}Z" fill="${c}"/><circle cx="${cx}" cy="${b - h + bw * 0.6}" r="${bw * 0.3}" fill="${k}" opacity=".85"/><rect x="${cx}" y="${b - h}" width="${bw / 2}" height="${h}" fill="${SH}"/>`;
  },
  stepped(x, b, w, h, c) {
    const cx = x + w / 2; let s = '';
    for (let i = 0; i < 5; i++) { const hh = h * (0.35 + i * 0.12), off = w * 0.5 * (1 - i / 5); s += `<rect x="${cx - off}" y="${b - hh}" width="${off * 2}" height="${hh}" fill="${mix(c, '#ffffff', 0.08 * i)}"/>`; }
    return s + `<path d="M${cx - w * 0.08} ${b - h * 0.83}L${cx} ${b - h * 1.18}L${cx + w * 0.08} ${b - h * 0.83}Z" fill="${c}"/><rect x="${cx}" y="${b - h * 0.83}" width="${w / 2}" height="${h * 0.83}" fill="${SH}"/>`;
  },
  colosseum(x, b, w, h, c, k) {
    let s = `<path d="M${x} ${b}V${b - h * 0.55}Q${x + w * 0.5} ${b - h * 0.75} ${x + w} ${b - h * 0.45}V${b}Z" fill="${c}"/>`;
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { const ax = x + w * (0.06 + i * 0.1), ay = b - h * (0.12 + row * 0.15); s += `<path d="M${ax} ${ay}v-${h * 0.08}a${w * 0.025} ${w * 0.025} 0 0 1 ${w * 0.05} 0v${h * 0.08}Z" fill="${k}" opacity="${0.35 + row * 0.1}"/>`; }
    return s + `<path d="M${x + w * 0.6} ${b}V${b - h * 0.6}Q${x + w * 0.8} ${b - h * 0.56} ${x + w} ${b - h * 0.45}V${b}Z" fill="${SH}"/>`;
  },
  koutoubia(x, b, w, h, c, k) {
    const bx = x + w * 0.3, bw = w * 0.4, cx = x + w / 2;
    let s = `<rect x="${bx}" y="${b - h}" width="${bw}" height="${h}" fill="${c}"/><rect x="${cx - bw * 0.22}" y="${b - h - bw * 0.6}" width="${bw * 0.44}" height="${bw * 0.6}" fill="${c}"/><path d="M${cx - bw * 0.22} ${b - h - bw * 0.6}Q${cx} ${b - h - bw} ${cx + bw * 0.22} ${b - h - bw * 0.6}Z" fill="${c}"/>`;
    for (let i = 0; i < 4; i++) s += `<rect x="${bx + i * bw / 4 + 1}" y="${b - h - 4}" width="${bw / 8}" height="5" fill="${c}"/>`;
    return s + `<path d="M${bx + bw * 0.3} ${b - h * 0.55}v-10a${bw * 0.1} ${bw * 0.1} 0 0 1 ${bw * 0.2} 0v10Z" fill="${k}" opacity=".6"/><rect x="${cx}" y="${b - h}" width="${bw / 2}" height="${h}" fill="${SH}"/>`;
  },
  sagrada(x, b, w, h, c) {
    let s = `<rect x="${x}" y="${b - h * 0.35}" width="${w}" height="${h * 0.35}" fill="${c}"/>`;
    [[0.12, 0.8], [0.34, 1], [0.58, 1.04], [0.82, 0.85]].forEach(([f, hh]) => { const cx = x + w * f, sw = w * 0.09; s += `<path d="M${cx - sw} ${b - h * 0.3}L${cx - sw * 0.6} ${b - h * hh + sw}Q${cx} ${b - h * hh - sw * 0.8} ${cx + sw * 0.6} ${b - h * hh + sw}L${cx + sw} ${b - h * 0.3}Z" fill="${c}"/><circle cx="${cx}" cy="${b - h * hh - sw * 0.4}" r="${sw * 0.5}" fill="${c}"/>`; });
    return s + `<rect x="${x + w * 0.62}" y="${b - h}" width="${w * 0.38}" height="${h}" fill="${SH}"/>`;
  },
  parliament(x, b, w, h, c, k) {
    const cx = x + w / 2;
    let s = `<rect x="${x}" y="${b - h * 0.45}" width="${w}" height="${h * 0.45}" fill="${c}"/><rect x="${cx - w * 0.12}" y="${b - h * 0.7}" width="${w * 0.24}" height="${h * 0.3}" fill="${c}"/><path d="M${cx - w * 0.12} ${b - h * 0.7}Q${cx} ${b - h * 1.05} ${cx + w * 0.12} ${b - h * 0.7}Z" fill="${c}"/><rect x="${cx - 1}" y="${b - h * 1.12}" width="2" height="${h * 0.15}" fill="${c}"/>`;
    for (let i = 0; i < 9; i++) { const px = x + w * (0.04 + i * 0.115); if (Math.abs(px - cx) < w * 0.14) continue; s += `<path d="M${px - 2} ${b - h * 0.45}L${px} ${b - h * 0.62}L${px + 2} ${b - h * 0.45}Z" fill="${c}"/>`; }
    for (let i = 0; i < 12; i++) s += `<rect x="${x + w * (0.04 + i * 0.08)}" y="${b - h * 0.3}" width="${w * 0.03}" height="${h * 0.12}" fill="${k}" opacity=".45"/>`;
    return s + `<rect x="${cx}" y="${b - h * 0.7}" width="${w / 2}" height="${h * 0.7}" fill="${SH}"/>`;
  },
  castle(x, b, w, h, c) {
    let s = `<rect x="${x}" y="${b - h * 0.5}" width="${w}" height="${h * 0.5}" fill="${c}"/>`;
    [[0.1, 0.8], [0.5, 1], [0.85, 0.75]].forEach(([f, hh]) => { const tx = x + w * f - w * 0.07; s += `<rect x="${tx}" y="${b - h * hh}" width="${w * 0.14}" height="${h * hh}" fill="${c}"/><path d="M${tx - 2} ${b - h * hh}L${tx + w * 0.07} ${b - h * hh - w * 0.2}L${tx + w * 0.14 + 2} ${b - h * hh}Z" fill="${c}"/>`; });
    return s + `<rect x="${x + w * 0.6}" y="${b - h * 0.5}" width="${w * 0.4}" height="${h * 0.5}" fill="${SH}"/>`;
  },
  wall(x, b, w, h, c) {
    let s = `<rect x="${x}" y="${b - h * 0.4}" width="${w}" height="${h * 0.4}" fill="${c}"/>`;
    for (let i = 0; i < 6; i++) s += `<rect x="${x + i * w / 6 + 1}" y="${b - h * 0.4 - 5}" width="${w / 12}" height="6" fill="${c}"/>`;
    return s + `<path d="M${x + w * 0.4} ${b}v-${h * 0.22}a${w * 0.1} ${w * 0.12} 0 0 1 ${w * 0.2} 0v${h * 0.22}Z" fill="rgba(0,0,0,.28)"/>`;
  },
  pyramid(x, b, w, h, c) {
    let s = '';
    for (let i = 0; i < 5; i++) { const f = 1 - i * 0.18; s += `<rect x="${x + w * (1 - f) / 2}" y="${b - h * (i + 1) / 5}" width="${w * f}" height="${h / 5 + 1}" fill="${c}"/>`; }
    return s + `<rect x="${x + w / 2}" y="${b - h}" width="${w * 0.45}" height="${h}" fill="${SH}"/>`;
  },
  hagia(x, b, w, h, c) {
    const cx = x + w / 2, r = w * 0.28;
    let s = `<rect x="${x + w * 0.12}" y="${b - h * 0.45}" width="${w * 0.76}" height="${h * 0.45}" fill="${c}"/><path d="M${cx - r} ${b - h * 0.45}A${r} ${r * 0.85} 0 0 1 ${cx + r} ${b - h * 0.45}Z" fill="${c}"/><path d="M${x + w * 0.14} ${b - h * 0.45}A${r * 0.55} ${r * 0.45} 0 0 1 ${x + w * 0.38} ${b - h * 0.45}Z" fill="${c}"/><path d="M${x + w * 0.62} ${b - h * 0.45}A${r * 0.55} ${r * 0.45} 0 0 1 ${x + w * 0.86} ${b - h * 0.45}Z" fill="${c}"/>`;
    [0.02, 0.98].forEach(f => s += EL.minaret(x + w * f - 6, b, 12, h * 0.95, c));
    return s + `<path d="M${cx} ${b - h * 0.45 - r * 0.85}A${r} ${r * 0.85} 0 0 1 ${cx + r} ${b - h * 0.45}H${cx}Z" fill="${SH}"/>`;
  }
};

/* Reliefs et éléments de premier plan. */
function ridge(r, y0, amp, n, W) { let d = `M0 ${y0}`; const step = W / n; for (let i = 0; i <= n; i++) { const x = i * step, y = y0 - amp * (0.35 + r() * 0.65); d += ` Q${x - step / 2} ${y - amp * 0.3} ${x} ${y}`; } return d + ` V300 H0Z`; }
function palm(x, b, h, c) {
  let s = `<path d="M${x} ${b}Q${x + 6} ${b - h * 0.5} ${x + 3} ${b - h}" stroke="${c}" stroke-width="3.5" fill="none"/>`;
  for (const a of [-150, -115, -70, -30, 10]) { const rad = a * Math.PI / 180, l = h * 0.45; s += `<path d="M${x + 3} ${b - h}Q${x + 3 + Math.cos(rad) * l * 0.6} ${b - h + Math.sin(rad) * l * 0.6 - 8} ${x + 3 + Math.cos(rad) * l} ${b - h + Math.sin(rad) * l + 10}" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>`; }
  return s;
}
function pine(x, b, h, c) { return `<path d="M${x} ${b}V${b - h * 0.7}" stroke="${c}" stroke-width="3"/><path d="M${x - h * 0.45} ${b - h * 0.7}Q${x} ${b - h * 1.05} ${x + h * 0.45} ${b - h * 0.7}Q${x} ${b - h * 0.6} ${x - h * 0.45} ${b - h * 0.7}Z" fill="${c}"/>`; }

function poster(d, o = {}) {
  const a = d.art || ART_FALLBACK(d), r = rng((d.id || d.name) + (o.seed || '')), id = 'a' + (++ART_UID);
  const night = o.night, W = o.w || 400, H = 300, hz = o.focus ? 230 : 214, kx = W / 400;
  const sky = night ? ['#0d1640', mix(a.sky[0], '#1a1f5a', 0.65)] : a.sky;
  const feats = a.feat || [];
  const sea = a.sea && (feats.some(f => /bridge|arch|river|canal|caldera|sea/.test(f)) || ['pla'].includes(o.cat));
  const k = night ? '#ffd27a' : a.sun;
  let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>${sea ? `<linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? mix(a.sea, '#000000', 0.4) : mix(a.sea, sky[1], 0.25)}"/><stop offset="1" stop-color="${mix(a.sea, '#000000', night ? 0.6 : 0.3)}"/></linearGradient>` : ''}</defs><rect width="${W}" height="${H}" fill="url(#${id}s)"/>`;
  // Astre
  const sx = 70 + r() * (W - 140), sy = 70 + r() * 60;
  if (night) {
    for (let i = 0; i < 40; i++) s += `<circle cx="${r() * W}" cy="${r() * hz * 0.75}" r="${0.6 + r() * 1.1}" fill="#fff" opacity="${0.3 + r() * 0.6}"/>`;
    s += `<circle cx="${sx}" cy="${sy}" r="20" fill="#fff6dc"/><circle cx="${sx + 8}" cy="${sy - 5}" r="17" fill="${sky[0]}"/>`;
  } else {
    s += `<circle cx="${sx}" cy="${sy}" r="74" fill="${a.sun}" opacity=".18"/><circle cx="${sx}" cy="${sy}" r="52" fill="${a.sun}" opacity=".3"/><circle cx="${sx}" cy="${sy}" r="34" fill="${a.sun}"/>`;
  }
  if (feats.includes('aurora') && (night || r() > 0.2)) {
    for (let i = 0; i < 3; i++) { const y = 40 + i * 24 + r() * 10; s += `<path transform="scale(${kx} 1)" d="M-10 ${y + 30}C80 ${y - 20} 160 ${y + 40} 240 ${y}S360 ${y - 10} 410 ${y + 20}" stroke="${i % 2 ? '#7ff5c4' : '#5ad6ff'}" stroke-width="${10 + r() * 8}" fill="none" opacity="${0.22 + r() * 0.2}" stroke-linecap="round"/>`; }
  }
  // Reliefs lointains
  const far = night ? mix(a.far, '#141a48', 0.6) : a.far, mid = night ? mix(a.mid, '#0b0f2e', 0.45) : a.mid, near = night ? mix(a.near, '#05061a', 0.4) : a.near;
  if (feats.includes('fuji')) { const fx = W * 0.3 + r() * W * 0.4; s += `<path d="M${fx - 170} ${hz}L${fx - 22} ${hz - 120}Q${fx} ${hz - 128} ${fx + 22} ${hz - 120}L${fx + 170} ${hz}Z" fill="${far}"/><path d="M${fx - 46} ${hz - 87}L${fx - 22} ${hz - 120}Q${fx} ${hz - 128} ${fx + 22} ${hz - 120}L${fx + 46} ${hz - 87}L${fx + 26} ${hz - 95}L${fx + 10} ${hz - 84}L${fx - 8} ${hz - 96}L${fx - 26} ${hz - 86}Z" fill="#fff" opacity=".92"/><path d="M${fx} ${hz - 126}L${fx + 170} ${hz}H${fx}Z" fill="${SH}"/>`; }
  if (feats.includes('tablemtn')) s += `<g transform="scale(${kx} 1)"><path d="M-10 ${hz}L40 ${hz - 70}L90 ${hz - 104}H300L330 ${hz - 84}L360 ${hz - 96}L380 ${hz - 120}L400 ${hz - 90}V${hz}Z" fill="${far}"/><path d="M90 ${hz - 104}H300L330 ${hz - 84}V${hz}H90Z" fill="${SH}" opacity=".5"/><path d="M92 ${hz - 106}C140 ${hz - 116} 240 ${hz - 116} 298 ${hz - 106}" stroke="#fff" stroke-width="6" opacity=".55" fill="none"/></g>`;
  if (feats.includes('volcano')) { const vx = W * 0.22 + r() * W * 0.55; s += `<path d="M${vx - 160} ${hz}Q${vx - 60} ${hz - 70} ${vx - 20} ${hz - 104}H${vx + 20}Q${vx + 60} ${hz - 70} ${vx + 160} ${hz}Z" fill="${far}"/><path d="M${vx} ${hz - 104}H${vx + 20}Q${vx + 60} ${hz - 70} ${vx + 160} ${hz}H${vx}Z" fill="${SH}"/>`; }
  if (feats.includes('mountain') || feats.includes('atlas')) { s += `<path d="${ridge(r, hz - 40, 60, 5, W)}" fill="${far}"/>`; if (feats.includes('atlas')) s += `<path d="${ridge(r, hz - 70, 30, 6, W)}" fill="#fff" opacity=".35"/>`; }
  if (feats.includes('hills') || feats.includes('pines')) s += `<path d="${ridge(r, hz - 18, 40, 4, W)}" fill="${far}"/>`;
  if (feats.includes('caldera')) s += `<path transform="scale(${kx} 1)" d="M0 ${hz - 10}Q90 ${hz - 40} 180 ${hz - 22}T400 ${hz - 30}V${hz}H0Z" fill="${far}"/>`;
  // Ville lointaine
  const els = a.el || ['house'];
  if (!feats.includes('terraces')) { let x = -10; while (x < W) { const w = 14 + r() * 16, h = 20 + r() * 34; s += `<rect x="${x}" y="${hz - h}" width="${w}" height="${h}" fill="${far}" opacity=".85"/>`; x += w + 2 + r() * 8; } }
  // Eau
  if (sea) {
    s += `<rect y="${hz}" width="${W}" height="${H - hz}" fill="url(#${id}w)"/>`;
    for (let i = 0; i < 9; i++) { const y = hz + 8 + i * 9, l = 40 - i * 3; s += `<rect x="${sx - l / 2 + (r() - 0.5) * 20}" y="${y}" width="${l}" height="2" rx="1" fill="${k}" opacity="${0.55 - i * 0.05}"/>`; }
  } else s += `<rect y="${hz}" width="${W}" height="${H - hz}" fill="${near}"/>`;
  if (feats.includes('bridge')) { const bx = sea ? W * 0.52 + r() * W * 0.15 : W * 0.57, by = hz - 6, red = night ? '#c35a46' : '#c8432e'; s += `<rect x="${bx}" y="${by - 70}" width="7" height="${70 + 10}" fill="${red}"/><rect x="${bx + 150}" y="${by - 70}" width="7" height="80" fill="${red}"/><path d="M${bx - 120} ${by}Q${bx - 30} ${by - 10} ${bx + 3} ${by - 70}Q${bx + 78} ${by - 6} ${bx + 153} ${by - 70}Q${bx + 200} ${by - 16} ${bx + 290} ${by}" stroke="${red}" stroke-width="2" fill="none"/><rect x="${bx - 130}" y="${by}" width="430" height="5" fill="${red}"/>`; }
  if (feats.includes('arch')) { const bx = W * 0.42 + r() * W * 0.2, by = hz; s += `<path d="M${bx - 90} ${by}A90 64 0 0 1 ${bx + 90} ${by}" stroke="${night ? '#5a4d6a' : '#3a3440'}" stroke-width="6" fill="none"/><rect x="${bx - 110}" y="${by - 64}" width="220" height="5" fill="${night ? '#5a4d6a' : '#3a3440'}"/>`; }
  // Ville principale
  const baseY = sea ? hz + 2 : hz + 4, scale = o.focus ? 1.35 : 1;
  let x = -6 + r() * 10, i = 0;
  const cityW = feats.includes('caldera') ? 0.55 : 1;
  const x0 = feats.includes('caldera') ? W * 0.375 : -6;
  x = x0;
  while (x < W * cityW + x0 * 0.5 && x < W) {
    const t = els[i++ % els.length];
    const big = ['colosseum', 'parliament', 'hagia', 'sagrada', 'castle'].includes(t);
    const w = (big ? 80 + r() * 20 : t === 'skyscraper' || t === 'empire' ? 24 + r() * 10 : t === 'minaret' ? 16 : 22 + r() * 18) * scale;
    const h = (t === 'skyscraper' ? 70 + r() * 60 : t === 'empire' ? 120 : t === 'skytree' ? 130 : t === 'minaret' ? 70 : t === 'cube' ? 18 + r() * 16 : big ? 60 + r() * 10 : t === 'clock' ? 80 : t === 'stepped' ? 80 : t === 'koutoubia' ? 70 : 26 + r() * 30) * scale;
    const yb = feats.includes('caldera') ? baseY - 28 - (x - x0) * 0.1 : baseY;
    s += (EL[t] || EL.house)(x, yb, w, h, mid, k, r);
    x += w + (t === 'cube' ? 0 : 1 + r() * 6);
  }
  if (feats.includes('caldera')) s += `<path transform="scale(${kx} 1)" d="M120 ${hz + 6}Q260 ${hz - 34} 400 ${hz - 70}V${H}H120Z" fill="${near}" opacity=".9"/>`;
  // Premier plan
  if (feats.includes('canal')) { s += `<rect y="${H - 46}" width="${W}" height="46" fill="${night ? '#0b1b3a' : mix(a.sea || '#3e6b8f', '#000000', 0.15)}"/>`; for (let j = 0; j < 7; j++) s += `<rect x="${r() * W}" y="${H - 40 + j * 6}" width="${20 + r() * 30}" height="2" fill="${k}" opacity=".35"/>`; }
  if (feats.includes('river') && !sea) s += `<rect y="${hz + 20}" width="${W}" height="26" fill="${mix(a.sea || '#3e6b8f', '#000000', 0.1)}"/>`;
  if (feats.includes('terraces')) { for (let j = 0; j < 5; j++) { const y = hz - 10 + j * 18; s += `<path d="M-10 ${y + 10}Q100 ${y - 8} 200 ${y + 4}T410 ${y}V${H}H-10Z" fill="${mix(a.mid, '#c9e28a', 0.35 - j * 0.06)}"/>`; } }
  if (feats.includes('palms')) { s += palm(30 + r() * 30, H, 120, near); s += palm(W - 50 - r() * 30, H, 96, near); }
  if (feats.includes('pines')) { s += pine(40, H - 30, 90, near); s += pine(W - 60, H - 24, 70, near); }
  s += `<path d="M0 ${H}V${H - 16}Q${W / 2} ${H - 30} ${W} ${H - 12}V${H}Z" fill="${near}" opacity=".85"/>`;
  return s + '</svg>';
}

/* Destination générée par Claude : palette dérivée du nom. */
function ART_FALLBACK(d) {
  const pals = [
    { sky: ['#f39a6b', '#ffe3c2'], sun: '#fff3e0', far: '#d9a88c', mid: '#9c4a3a', near: '#4a2222', sea: '#2a6390' },
    { sky: ['#7fb2e5', '#f3e9d9'], sun: '#fff8ea', far: '#a9bdd0', mid: '#4d5c74', near: '#232a3a', sea: '#2d5c86' },
    { sky: ['#f2849a', '#ffe1d1'], sun: '#fff0ea', far: '#d2a9b8', mid: '#6b4a6b', near: '#2b1f33', sea: '#3b5f8a' },
    { sky: ['#f7b05b', '#fff0c4'], sun: '#fff8e2', far: '#c9b48c', mid: '#5f6b3a', near: '#28301a', sea: '#2a7a8c' }
  ];
  const r = rng(d.name), p = pals[Math.floor(r() * pals.length)];
  const scenes = { coast: ['bridge'], city: ['river'], mountain: ['mountain'], desert: ['atlas', 'palms'], tropic: ['volcano', 'palms'], island: ['caldera'], north: ['aurora', 'mountain'] };
  const els = { coast: ['house', 'dome', 'house', 'tower'], city: ['house', 'tower', 'skyscraper', 'dome'], mountain: ['house', 'spire', 'house'], desert: ['wall', 'koutoubia', 'wall'], tropic: ['meru', 'house'], island: ['cube'], north: ['house', 'stepped', 'house'] };
  const sc = scenes[d.scene] ? d.scene : 'city';
  return (d.art = { ...p, el: els[sc], feat: scenes[sc] });
}
