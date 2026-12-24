// Personnage stylisé : volumes lisses obtenus par fonctions de distance (surface extraite sur une grille), visage articulé.
import * as M from './moteur.js';
const { THREE, std, srgb, lerp, clamp, rnd, srnd } = M; const V = (x, y, z) => new THREE.Vector3(x, y, z);

// --- fonctions de distance ---
export const F = {
  ell: (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = Math.hypot(x, y, z), g = Math.hypot(x / r[0], y / r[1], z / r[2]); return k < 1e-5 ? -Math.min(...r) : k * (k - 1) / g; },
  sph: (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r,
  cap: (p, a, b, r0, r1 = r0) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(r0, r1, h); },
  box: (p, c, b, r) => { const x = Math.abs(p[0] - c[0]) - b[0] + r, y = Math.abs(p[1] - c[1]) - b[1] + r, z = Math.abs(p[2] - c[2]) - b[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; },
  u: (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; },
  s: (a, b, k) => -F.u(-a, b, k), // a moins b
};
// surface lisse d'un champ de distance (surface nets) ; col(p) facultatif → couleur par sommet
export function surface(f, mn, mx, pas, col) {
  const n = mn.map((a, i) => Math.ceil((mx[i] - a) / pas) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), at = (i, j, k) => [mn[0] + i * pas, mn[1] + j * pas, mn[2] + k * pas];
  // évaluation grossière puis fine près de la surface
  const B = 4; for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f([mn[0] + (i + B / 2) * pas, mn[1] + (j + B / 2) * pas, mn[2] + (k + B / 2) * pas]), loin = Math.abs(c) > pas * B * 1.5;
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) for (let ii = i; ii < Math.min(i + B, nx); ii++) D[id(ii, jj, kk)] = loin ? c : f(at(ii, jj, kk));
  }
  const P = [], I = [], cel = new Int32Array(nx * ny * nz).fill(-1), Eg = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const d = []; for (let q = 0; q < 8; q++) { d[q] = D[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (d[q] < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of Eg) if ((d[a] < 0) !== (d[b] < 0)) { const t = d[a] / (d[a] - d[b]); x += lerp(a & 1, b & 1, t); y += lerp((a >> 1) & 1, (b >> 1) & 1, t); z += lerp(a >> 2, b >> 2, t); c++; }
    cel[id(i, j, k)] = P.length / 3; P.push(mn[0] + (i + x / c) * pas, mn[1] + (j + y / c) * pas, mn[2] + (k + z / c) * pas);
  }
  const quad = (a, b, c, d, inv) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; inv ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = D[id(i, j, k)] < 0;
    if (a !== D[id(i + 1, j, k)] < 0) quad(cel[id(i, j - 1, k - 1)], cel[id(i, j, k - 1)], cel[id(i, j, k)], cel[id(i, j - 1, k)], !a);
    if (a !== D[id(i, j + 1, k)] < 0) quad(cel[id(i - 1, j, k - 1)], cel[id(i - 1, j, k)], cel[id(i, j, k)], cel[id(i, j, k - 1)], !a);
    if (a !== D[id(i, j, k + 1)] < 0) quad(cel[id(i - 1, j - 1, k)], cel[id(i, j - 1, k)], cel[id(i, j, k)], cel[id(i - 1, j, k)], !a);
  }
  const g = new THREE.BufferGeometry(), N = new Float32Array(P.length), e = pas * .6, C = col ? new Float32Array(P.length) : null;
  for (let i = 0; i < P.length; i += 3) { const p = [P[i], P[i + 1], P[i + 2]], x = f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), y = f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), z = f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e]), l = Math.hypot(x, y, z) || 1; N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l; if (C) { const c = col(p); C[i] = c.r; C[i + 1] = c.g; C[i + 2] = c.b; } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const maille = (g, m) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };

// --- tube à rayon variable le long de points ---
export function tube(n = 22, m = 16) {
  const g = new THREE.BufferGeometry(), P = new Float32Array((n + 1) * (m + 1) * 3), N = P.slice(), I = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I);
  g.userData.maj = (pts, ray) => { const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); let u = null; const T = V(), q = V(), w = V();
    for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPoint(t); c.getTangent(t, T); if (!u) u = V(0, 0, 1).cross(T).normalize(); u.addScaledVector(T, -u.dot(T)).normalize(); w.crossVectors(T, u); const r = ray(t); for (let j = 0; j <= m; j++) { const a = j / m * 6.28319, k = 3 * (i * (m + 1) + j); q.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); P[k] = p.x + q.x * r; P[k + 1] = p.y + q.y * r; P[k + 2] = p.z + q.z * r; N[k] = q.x; N[k + 1] = q.y; N[k + 2] = q.z; } }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; }; return g;
}

const PEAU = srgb(0xe0a07c), JOUE = srgb(0xe07a66), PULL = 0xe9ddd0;
// tête : origine au centre du crâne, regard vers +z
const fTete = (p) => { const ax = Math.abs(p[0]), q = [ax, p[1], p[2]]; let d = F.ell(p, [0, .05, -.02], [.375, .4, .38]); d = F.u(d, F.ell(p, [0, -.17, .05], [.295, .24, .29]), .14); d = F.u(d, F.sph(q, [.19, -.13, .2], .13), .12); d = F.s(d, F.sph(q, [.148, .035, .45], .1), .1); d = F.u(d, F.ell(p, [0, -.075, .385], [.058, .05, .06]), .05); d = F.u(d, F.ell(q, [.375, -.03, -.03], [.05, .095, .075]), .035); d = F.s(d, F.ell(q, [.425, -.025, .0], [.022, .05, .04]), .03); return F.u(d, F.cap(p, [0, -.3, -.04], [0, -.75, -.08], .125, .14), .09); };
const surf = (x, y) => { let z = .62; for (let i = 0; i < 26; i++) { const d = fTete([x, y, z]); if (d < .0008) break; z -= d * .8; } return z; };
function boucles() {
  const L = [], n = 150; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = [Math.cos(a) * r, y, Math.sin(a) * r], face = d[1] * -.34 + d[2] * .94; if (face > .5 || y < -.42 || (y < -.05 && d[2] > .12)) continue; const j = 1 + .05 * srnd(i, 2); L.push([d[0] * .385 * j, .06 + d[1] * .42 * j, -.02 + d[2] * .385 * j, .085 + .04 * rnd(i, 1)]); }
  for (const [x, y, z, r] of [[-.2, .4, .26, .1], [-.06, .44, .29, .1], [.09, .43, .3, .095], [.23, .37, .24, .09], [-.3, .25, .2, .08], [.02, .5, .1, .13], [-.17, .5, .06, .12], [.2, .48, .05, .12], [.15, .4, .34, .055]]) L.push([x, y, z, r]); return L;
}

export function personnage() {
  const g = new THREE.Group(), tronc = new THREE.Group(), cou = new THREE.Group(), tete = new THREE.Group(); g.add(tronc); tronc.add(cou); cou.add(tete);
  const mPeau = std({ vertexColors: true, roughness: .55, emissive: 0xff5a3c, emissiveIntensity: .035, envMapIntensity: .7 }), mPeau2 = std({ color: PEAU, roughness: .55, emissive: 0xff5a3c, emissiveIntensity: .035, envMapIntensity: .7 }), mPull = std({ color: PULL, roughness: .92, envMapIntensity: .5 }), mChev = std({ color: 0x4a251b, roughness: .5, envMapIntensity: .9 });
  const cPeau = (p) => { const ax = Math.abs(p[0]), k = Math.exp(-(((ax - .235) / .085) ** 2 + ((p[1] + .125) / .06) ** 2)) * (p[2] > .1 ? .75 : 0), nez = Math.exp(-(((p[0]) / .06) ** 2 + ((p[1] + .08) / .05) ** 2)) * (p[2] > .36 ? .3 : 0), o = ax > .36 && p[1] > -.15 && p[1] < .1 ? .35 : 0; return PEAU.clone().lerp(JOUE, Math.max(k, nez, o)); };
  tete.add(maille(surface(fTete, [-.48, -.62, -.48], [.48, .5, .52], .0125, cPeau), mPeau));
  const B = boucles(), fCh = (p) => { let d = F.s(F.ell(p, [0, .065, -.03], [.4, .425, .395]), F.ell([Math.abs(p[0]), p[1], p[2]], [0, -.105, .43], [.385, .425, .43]), .05); for (const b of B) { const e = Math.hypot(p[0] - b[0], p[1] - b[1], p[2] - b[2]) - b[3]; if (e < d + .07) d = F.u(d, e, .035); } return d; };
  tete.add(maille(surface(fCh, [-.62, -.42, -.6], [.62, .74, .52], .014), mChev));
  // yeux
  const R0 = .094, iris = M.canvasTex(64, 128, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#1b0d08'); l.addColorStop(.45, '#1b0d08'); l.addColorStop(.5, '#6b3a1c'); l.addColorStop(.85, '#a5642f'); l.addColorStop(1, '#3a1c0e'); c.fillStyle = l; c.fillRect(0, 0, w, h); });
  iris.flipY = true; const oeil = [], cap = (r, a, m) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 12, 0, 6.28319, 0, a), m); x.rotation.x = Math.PI / 2; return x; };
  for (const s of [-1, 1]) {
    const o = new THREE.Group(), b = new THREE.Group(), h = new THREE.Group(), lo = new THREE.Group(); o.position.set(s * .148, .03, .282); o.rotation.y = s * .1;
    b.add(new THREE.Mesh(new THREE.SphereGeometry(R0, 36, 24), std({ color: 0xfdf6f2, roughness: .25, envMapIntensity: .9, emissive: 0xffffff, emissiveIntensity: .05 })), cap(R0 * 1.006, .56, std({ map: iris, roughness: .12, envMapIntensity: 1.2 })));
    const ec = cap(R0 * 1.012, .13, new THREE.MeshBasicMaterial({ color: 0xffffff })), e2 = cap(R0 * 1.012, .06, new THREE.MeshBasicMaterial({ color: 0xffd9d9 })), ge = new THREE.Group(), g2 = new THREE.Group(); ge.add(ec); g2.add(e2); ge.rotation.set(-.3, .27, 0); g2.rotation.set(.27, -.24, 0); b.userData.ec = [ge, g2];
    const pg = new THREE.SphereGeometry(R0 * 1.1, 36, 14, 0, 6.28319, 0, Math.PI / 2), pau = new THREE.Mesh(pg, mPeau2), cil = new THREE.Mesh(new THREE.TorusGeometry(R0 * 1.1, .0085, 8, 30, Math.PI), std({ color: 0x24100c, roughness: .6 })); cil.rotation.x = Math.PI / 2; h.add(pau, cil);
    const pb = new THREE.Mesh(new THREE.SphereGeometry(R0 * 1.09, 36, 14, 0, 6.28319, Math.PI / 2, Math.PI / 2), mPeau2); lo.add(pb); o.add(b, h, lo, ge, g2); [pau, pb].forEach((m) => { m.castShadow = false; m.receiveShadow = true; }); tete.add(o); oeil.push({ o, b, h, lo, ge, g2, s });
  }
  // sourcils, bouche
  const mPoil = std({ color: 0x2a120d, roughness: .7 }), sou = [-1, 1].map((s) => { const t = tube(12, 10), m = new THREE.Mesh(t, mPoil); m.castShadow = true; tete.add(m); return { t, s }; });
  const lev = tube(26, 10), mLev = new THREE.Mesh(lev, std({ color: 0x571613, roughness: .7, envMapIntensity: .3 })); tete.add(mLev);
  const NG = 40, NR = 7, bg = new THREE.BufferGeometry(), bp = new Float32Array((NG * NR + 1) * 3), bu = new Float32Array((NG * NR + 1) * 2), bi = []; for (let i = 0; i < NG; i++) { const j = (i + 1) % NG; bi.push(0, 1 + i, 1 + j); for (let r = 0; r < NR - 1; r++) { const a = 1 + r * NG + i, b = 1 + r * NG + j; bi.push(a, a + NG, b, b, a + NG, b + NG); } } bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('uv', new THREE.BufferAttribute(bu, 2)); bg.setIndex(bi);
  const tB = M.canvasTex(256, 256, (c) => { c.fillStyle = '#4a1014'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff4ee'; c.beginPath(); c.roundRect(18, -30, 220, 92, 26); c.fill(); c.fillStyle = '#e0626a'; c.beginPath(); c.ellipse(128, 262, 96, 84, 0, 0, 7); c.fill(); }), bou = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ map: tB, roughness: .5, side: THREE.DoubleSide, envMapIntensity: .4 })); bg.boundingSphere = new THREE.Sphere(V(0, 0, 0), 2); tete.add(bou);
  const Zs = {}; const zs = (x, y) => { const a = (x + .3) / .01, b = (y + .45) / .01, i = Math.floor(a), j = Math.floor(b), k = (i, j) => (Zs[i + ',' + j] ??= surf(i * .01 - .3, j * .01 - .45)), u = a - i, v = b - j; return lerp(lerp(k(i, j), k(i + 1, j), u), lerp(k(i, j + 1), k(i + 1, j + 1), u), v); };
  // buste, col, bras, mains
  const fB = (p) => { const q = [Math.abs(p[0]), p[1], p[2]]; let d = F.ell(p, [0, .2, 0], [.4, .42, .3]); d = F.u(d, F.ell(p, [0, .52, -.02], [.36, .24, .23]), .16); d = F.u(d, F.sph(q, [.34, .6, -.02], .135), .12); const c = Math.hypot(Math.hypot(p[0], p[2] + .05) - .165, p[1] - .765 + p[2] * .18) - .052; return F.u(d, c, .04); };
  tronc.add(maille(surface(fB, [-.58, -.3, -.42], [.58, .9, .42], .018), mPull)); cou.position.set(0, 1.0, -.03); tete.position.set(0, .22, .05);
  const doigt = (x, a, l) => (p) => F.u(F.cap(p, [x, -.12, .0], [x * 1.12, -.12 - l * .55 * Math.cos(a), l * .55 * Math.sin(a)], .031, .029), F.cap(p, [x * 1.12, -.12 - l * .55 * Math.cos(a), l * .55 * Math.sin(a)], [x * 1.1, -.12 - l * .55 * Math.cos(a) - l * .5 * Math.cos(a * 2.1), l * .55 * Math.sin(a) + l * .5 * Math.sin(a * 2.1)], .029, .025), .01);
  const fMain = (cour) => { const D = [-.062, -.021, .021, .062].map((x, i) => doigt(x, cour, [.13, .155, .15, .12][i])); return (p) => { let d = F.box(p, [0, -.065, 0], [.082, .075, .036], .034); for (const f of D) d = F.u(d, f(p), .014); d = F.u(d, F.cap(p, [.07, -.03, .01], [.125, -.085, .045 + cour * .02], .034, .029), .03); return F.u(d, F.cap(p, [0, .06, 0], [0, -.03, 0], .05, .058), .03); }; };
  const gM = [.55, 1.05].map((c) => surface(fMain(c), [-.2, -.34, -.1], [.2, .13, .24], .0085)), bras = [-1, 1].map((s) => { const t = tube(26, 18), m = new THREE.Mesh(t, mPull); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const po = maille(new THREE.TorusGeometry(.066, .03, 12, 26), mPull), ma = new THREE.Group(), a = maille(gM[0], mPeau2), b = maille(gM[1], mPeau2); a.scale.x = b.scale.x = -s; ma.add(a, b); g.add(m, po, ma); return { s, t, m, po, ma, a, b }; });
  mPeau2.side = THREE.DoubleSide;

  const NEUTRE = { rx: 0, ry: 0, pau: .12, bas: 0, sou: 0, tri: 0, sour: .2, ouv: 0, larg: 1, yaw: 0, pit: 0, rol: 0, pen: 0, lat: 0, aff: 0, clin: 0 };
  // mains : {p:[x,y,z] poignet, r:[x,y,z] rotation, c: serrée}
  g.userData.pose = (o, mains) => {
    const e = { ...NEUTRE, ...o }; tronc.position.set(0, -e.aff * .1, 0); tronc.rotation.set(e.pen, 0, e.lat); tronc.scale.set(1 + e.aff * .05, 1 - e.aff * .09, 1 + e.aff * .05); cou.rotation.set(e.pit, e.yaw, e.rol, 'YXZ'); cou.position.z = -.03 + e.aff * .06;
    for (const y of oeil) { const yw = e.ry, px = e.rx; y.b.rotation.set(px, yw, 0); y.ge.rotation.set(-.3 + px * .7, .27 + yw * .7, 0); y.g2.rotation.set(.27 + px * .7, -.24 + yw * .7, 0); const f = clamp(Math.max(e.pau, e.clin) + clamp(px, 0, .6) * .35); y.h.rotation.set(lerp(-.95, .62, f), 0, y.s * e.tri * -.16); y.lo.rotation.x = lerp(.95, .35, clamp(e.bas + e.clin * .5)); }
    for (const { t, s } of sou) { const P = []; for (let i = 0; i <= 4; i++) { const u = i / 4, x = s * lerp(.066, .245, u), y = .182 + e.sou * .038 + Math.sin(u * 2.7) * .03 - u * .018 + e.tri * lerp(.04, -.022, u); P.push(V(x, y, zs(x, Math.min(y, .27)) + .012)); } t.userData.maj(P, (u) => .021 * Math.sqrt(Math.max(.02, Math.sin(Math.PI * Math.min(.985, .06 + u * .925)))) * (1.12 - .45 * u)); }
    const w = .1 * e.larg, y0 = -.225, P = [], cour = e.sour * .05; for (let i = 0; i <= 10; i++) { const u = i / 5 - 1, x = u * w * (.9 + .15 * Math.min(1, e.ouv)), y = y0 + cour * (u * u - .45) + .019 * e.ouv * (1 - u * u); P.push(V(x, y, zs(x, y) + .0085)); } mLev.visible = true; lev.userData.maj(P, (t) =>   .0125 * (.4 + .75 * Math.sin(Math.PI * clamp(t, .06, .94))));
    bou.visible = e.ouv >= .06; const ha = .105 * e.ouv; const pt = (a, r) => { const x = Math.cos(a) * w * (.75 + .3 * e.ouv) * r, u = x / w, s = Math.sin(a), y = y0 + cour * (u * u - .45) + (s > 0 ? s * ha * .18 : s * ha) * r; return [x, y]; };
    if (bou.visible) { const c = pt(0, 0); bp.set([c[0], c[1], zs(c[0], c[1]) + .004], 0); bu.set([.5, .82], 0); for (let r = 0; r < NR; r++) for (let i = 0; i < NG; i++) { const a = i / NG * 6.28319, q = pt(a, (r + 1) / NR), k = 1 + r * NG + i, sn = Math.sin(a) * (r + 1) / NR; bp.set([q[0], q[1], zs(q[0], q[1]) + .004], 3 * k); bu.set([.5 + .5 * Math.cos(a) * (r + 1) / NR, sn > 0 ? .82 + .18 * sn : .82 + .82 * sn], 2 * k); } bg.attributes.position.needsUpdate = bg.attributes.uv.needsUpdate = true; bg.computeVertexNormals(); }
    tronc.updateMatrix(); for (const b of bras) { const m = mains[b.s < 0 ? 0 : 1], sh = V(b.s * .35, .6, -.02).applyMatrix4(tronc.matrix), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...m.r, 'YXZ')), wr = V(...m.p), L1 = .4, L2 = .4, d = V().subVectors(wr, sh), L = Math.min(d.length(), (L1 + L2) * .985), dir = d.clone().normalize(), pole = V(b.s * .75, -.7, m.pz ?? -.15); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const ca = (L1 * L1 + L * L - L2 * L2) / (2 * L1 * L), el = sh.clone().addScaledVector(dir, L1 * ca).addScaledVector(pole, L1 * Math.sqrt(Math.max(0, 1 - ca * ca)));
      const up = V(0, 1, 0).applyQuaternion(q); b.t.userData.maj([sh.clone().lerp(V(0, .5, 0).applyMatrix4(tronc.matrix), .45), sh, sh.clone().lerp(el, .55), el, el.clone().lerp(wr, .5), wr.clone()], (u) => lerp(.142, .078, Math.min(1, u * 1.15)) * (u < .16 ? .72 + 1.75 * u : 1) + (u > .9 ? .006 : 0)); b.po.position.copy(wr).addScaledVector(up, -.01); b.po.quaternion.setFromUnitVectors(V(0, 0, 1), up); b.ma.position.copy(wr).addScaledVector(up, -.03); b.ma.quaternion.copy(q); b.a.visible = !m.c; b.b.visible = !!m.c; }
  };
  g.userData.tete = tete; g.userData.cou = cou; return g;
}
