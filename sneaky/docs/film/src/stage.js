// Scène d'accueil du jeu : la taupe, son trou dans une pile de jetons géants et le maillet, en calques séparés vus par la même caméra.
import * as THREE from 'three';
import { makeLetters, makeMole, makeOwl, makePawn } from './models.js';

const V = (x, y) => new THREE.Vector2(x, y);
const std = (color, roughness = 0.5, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };
const ell = (rx, ry, rz, mat, seg = 40) => { const m = mesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), mat); m.scale.set(rx, ry, rz); return m; };
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** Capsule entre deux points. */
const limb = (a, b, r, mat) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = mesh(new THREE.CapsuleGeometry(r, d.length(), 10, 24), mat); m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m; };

export const STAGE = { w: 1000, h: 920, tilt: 22, dist: 22.4, fov: 20, q: [0, 3.35, -1] };
/** Trou : centre, hauteur du rebord, rayon intérieur. Échelle de la taupe. */
export const HOLE = { x: -0.15, y: 2.3, z: -2.45, r: 1.62, R: 2.35 };
const MOLE = 1.24;

const chipStripes = (base, mark) => canvasTex(2048, 4, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); x.fillStyle = mark; for (let i = 0; i < 8; i++) x.fillRect(((i + 0.31) / 8) * w, 0, (0.38 / 8) * w, h); });
function ring(inner, base, mark, spin) {
  const o = HOLE.R, h = 0.56, b = 0.1, i = inner;
  const p = [V(i, 0), V(i, h - b), V(i + b * 0.35, h - b * 0.3), V(i + b, h), V(i + 0.22, h), V(i + 0.25, h - 0.035), V(i + 0.29, h - 0.035), V(i + 0.32, h), V(o - b, h), V(o - b * 0.3, h - b * 0.3), V(o, h - b), V(o, b), V(o - b * 0.3, b * 0.3), V(o - b, 0)];
  const g = new THREE.LatheGeometry(p, 128); g.computeVertexNormals();
  const m = mesh(g, std('#fff', 0.42, { map: chipStripes(base, mark), side: THREE.DoubleSide, envMapIntensity: 0.9 })); m.rotation.y = spin; return m;
}
/** Pile de jetons ; `front` ne garde que la moitié avant du jeton du dessus, celle qui passe devant la taupe. */
function stack(front) {
  const g = new THREE.Group(); g.position.set(HOLE.x, HOLE.y, HOLE.z);
  const top = ring(HOLE.r, '#f4ead2', '#d6163a', 0.24); top.position.y = -0.56; g.add(top);
  if (front) { top.material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, 1), -HOLE.z)]; return g; }
  [['#23376b', '#3a55a0', 0.7], ['#7d1230', '#a3203f', 0.1], ['#23376b', '#3a55a0', 0.45]].forEach(([a, c, s], k) => { const r = ring(HOLE.r, a, c, s); r.position.set([0.06, -0.05, 0.04][k], -0.56 * (k + 2) - 0.01 * k, 0); g.add(r); });
  const pit = new THREE.Mesh(new THREE.CylinderGeometry(HOLE.r - 0.07, HOLE.r - 0.07, 2.4, 96, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: canvasTex(4, 256, (x, w, h) => { const k = x.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#2a1a16'); k.addColorStop(0.35, '#0c0809'); k.addColorStop(1, '#040304'); x.fillStyle = k; x.fillRect(0, 0, w, h); }) }));
  pit.position.y = -1.26; g.add(pit);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(HOLE.r, 64), new THREE.MeshBasicMaterial({ color: '#040304' })); bottom.rotation.x = -Math.PI / 2; bottom.position.y = -2.2; g.add(bottom);
  return g;
}

/** Yeux globuleux, cachés d'habitude par les lunettes. look = direction de la pupille ; lid = paupière (0 ouverte, 1 fermée). */
function addEyes(head, { r = 0.31, look = [0, 0], lid = 0, pupil = 0.45 } = {}) {
  const white = std('#fffaf0', 0.14, { envMapIntensity: 1.1 }), black = std('#120b0c', 0.12), skin = std('#7d5d4e', 0.8);
  const list = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.33, 1.2, 0.62); e.rotation.y = s * 0.1; e.add(ell(r, r * 1.12, r, white, 48));
    if (pupil) { const p = new THREE.Group(); const d = ell(r * pupil, r * pupil * 1.1, r * 0.2, black, 30); d.position.z = r * 0.93; const hi = ell(r * 0.12, r * 0.12, r * 0.06, std('#fff', 0.2, { emissive: '#fff', emissiveIntensity: 0.8 }), 14); hi.position.set(-r * 0.14, r * 0.2, r * 1.1); p.add(d, hi); p.rotation.set(-look[1], look[0], 0); e.add(p); }
    if (lid) { const l = mesh(new THREE.SphereGeometry(r * 1.1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), skin); l.scale.y = 1.1; l.rotation.x = THREE.MathUtils.lerp(-1.1, 0.75, lid); e.add(l); }
    head.add(e); list.push(e);
  }
  return list;
}
const tongueMat = () => std('#ff5f82', 0.35, { envMapIntensity: 0.9 });
const mouthMat = () => std('#3a1016', 0.8);

/** Les quatre têtes de la taupe. Toutes sont posées au même endroit : on passe de l'une à l'autre sans saut. */
const POSES = {
  // tranquille, derrière ses lunettes
  cool(m) { m.head.rotation.set(0.02, 0.06, 0); },
  // elle voit le maillet arriver
  oops(m) { m.head.rotation.set(-0.12, 0.16, 0); m.glasses.position.set(0, -0.4, 0.3); m.glasses.rotation.x = 0.16; addEyes(m.head, { r: 0.35, look: [0.45, 0.62], pupil: 0.3 }); m.hat.position.y += 0.2; m.hat.rotation.set(-0.16, 0, 0.02);
    const o = ell(0.13, 0.16, 0.06, mouthMat(), 24); o.position.set(0.02, 0.36, 1.27); m.head.add(o); },
  // ratée : elle se moque
  smug(m) { m.head.rotation.set(0.04, 0.2, -0.1); m.glasses.position.set(0, -0.36, 0.26); m.glasses.rotation.x = 0.14; addEyes(m.head, { r: 0.33, look: [0.35, -0.05], lid: 0.5, pupil: 0.4 }); m.hat.rotation.set(-0.12, 0, 0.2); m.hat.position.y += 0.17;
    const t = ell(0.13, 0.2, 0.06, tongueMat(), 28); t.position.set(0.06, 0.3, 1.3); t.rotation.x = -0.25; m.head.add(t); const c = mesh(new THREE.CapsuleGeometry(0.008, 0.2, 4, 8), std('#c93a5c', 0.5)); c.position.set(0.06, 0.32, 1.362); c.rotation.x = -0.25; m.head.add(c); },
  // touchée : bosse, chapeau perché, lunettes envolées. Les spirales des yeux sont ajoutées et animées dans la page.
  dizzy(m) { m.head.rotation.set(0.05, 0.04, 0); m.glasses.visible = false;
    const e = addEyes(m.head, { r: 0.37, pupil: 0 }); m.eyes = e;
    const bump = ell(0.36, 0.5, 0.36, std('#ff8f9f', 0.28, { envMapIntensity: 1.1 })); bump.position.set(0.05, 1.93, 0.08); m.head.add(bump);
    for (const a of [0.7, -0.7]) { const p = mesh(new THREE.CapsuleGeometry(0.05, 0.24, 6, 12), std('#f6dcb4', 0.7)); p.position.set(0.02, 2.06, 0.42); p.rotation.set(-0.35, 0, a); p.scale.z = 0.4; m.head.add(p); }
    m.hat.position.set(0.12, 2.24, -0.02); m.hat.rotation.set(-0.14, 0.2, -0.3); m.hat.scale.set(0.96, 0.66, 0.92);
    const mo = ell(0.2, 0.09, 0.06, mouthMat(), 24); mo.position.set(0.05, 0.42, 1.28); m.head.add(mo);
    const t = ell(0.12, 0.27, 0.07, tongueMat(), 28); t.position.set(0.16, 0.22, 1.3); t.rotation.set(-0.2, 0, 0.16); m.head.add(t); },
};
function mole(pose) {
  const g = makeMole(), u = g.userData; g.scale.setScalar(MOLE); g.position.set(HOLE.x, HOLE.y - 0.02, HOLE.z); u.pawL.visible = u.pawR.visible = false; u.glints.forEach((x) => { x.opacity = 0.9; });
  POSES[pose](u); g.traverse((o) => { o.castShadow = o.castShadow && o.type !== 'Points'; }); return g;
}
function glasses() {
  const g = mole('cool'); g.userData.head.children.forEach((c) => { c.visible = c === g.userData.glasses; }); return g;
}
function paws() {
  const g = new THREE.Group(), src = makeMole().userData;
  for (const [s, p] of [[-1, src.pawL], [1, src.pawR]]) { p.scale.setScalar(MOLE * 0.98); p.position.set(HOLE.x + s * 0.92, HOLE.y + 0.12, HOLE.z + HOLE.r * 0.86); p.rotation.set(0.42, s * 0.24, 0); g.add(p); }
  return g;
}

/** Maillet et main gantée, dessinés au moment de l'impact : tête à gauche, manche horizontal, bras vers la droite. */
export const HIT = { x: HOLE.x, y: HOLE.y + 3.3, z: HOLE.z + 0.5, L: 3.05 };
function hammer() {
  const g = new THREE.Group(); g.position.set(HIT.x, HIT.y, HIT.z);
  const red = std('#e0203f', 0.3, { envMapIntensity: 1.1 }), cream = std('#f6ecd6', 0.4), wood = std('#f0a13a', 0.45), glove = std('#fffdf6', 0.55, { envMapIntensity: 0.7 }), sleeve = std('#3f7df0', 0.7);
  const prof = [V(0, -0.86), V(0.62, -0.86), V(0.7, -0.8), V(0.72, -0.7), V(0.72, -0.52), V(0.66, -0.46), V(0.62, -0.42), V(0.6, 0), V(0.62, 0.42), V(0.66, 0.46), V(0.72, 0.52), V(0.72, 0.7), V(0.7, 0.8), V(0.62, 0.86), V(0, 0.86)];
  const part = (a, b, m) => mesh(new THREE.LatheGeometry(prof.slice(a, b), 72), m);
  g.add(part(0, 6, cream), part(5, 10, red), part(9, 15, cream));
  const h = mesh(new THREE.CylinderGeometry(0.15, 0.17, HIT.L + 0.75, 28), wood); h.rotation.z = Math.PI / 2; h.position.x = (HIT.L + 0.75) / 2; g.add(h);
  const knob = ell(0.23, 0.23, 0.23, wood); knob.position.x = HIT.L + 0.78; g.add(knob);
  // poing : la paume derrière le manche, quatre doigts enroulés, le pouce par-dessus
  const f = new THREE.Group(); f.position.x = HIT.L; g.add(f);
  const palm = ell(0.56, 0.44, 0.36, glove); palm.position.set(0.04, 0.02, -0.2); f.add(palm);
  for (let i = 0; i < 4; i++) { const r = [0.17, 0.18, 0.175, 0.155][i], t = mesh(new THREE.TorusGeometry(0.25, r, 18, 40, 4.1), glove); t.rotation.set(0, Math.PI / 2, 0); const o = new THREE.Group(); o.add(t); o.rotation.x = -0.75; o.position.x = -0.42 + i * 0.285; f.add(o);
    for (const a of [0, 4.1]) { const c = ell(r, r, r, glove, 24); c.position.set(0, Math.sin(a) * 0.25, -Math.cos(a) * 0.25); o.add(c); } }
  f.add(limb([-0.5, 0.42, 0.05], [0.02, 0.36, 0.36], 0.165, glove));
  const arm = new THREE.Group(); arm.position.set(0.32, 0.08, -0.22); arm.rotation.z = 0.3; f.add(arm);
  const wrist = mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.7, 40), glove); wrist.rotation.z = Math.PI / 2; wrist.position.x = 0.42; arm.add(wrist);
  const roll = mesh(new THREE.TorusGeometry(0.36, 0.13, 20, 48), glove); roll.rotation.y = Math.PI / 2; roll.position.x = 0.74; arm.add(roll);
  const cuff = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 48), std('#f6ecd6', 0.6)); cuff.rotation.z = Math.PI / 2; cuff.position.x = 0.94; arm.add(cuff);
  const sl = mesh(new THREE.CylinderGeometry(0.62, 0.52, 5, 48), sleeve); sl.rotation.z = Math.PI / 2; sl.position.x = 3.5; arm.add(sl);
  const btn = ell(0.09, 0.09, 0.05, std('#ffb02e', 0.3)); btn.position.set(1.35, -0.1, 0.54); arm.add(btn);
  return g;
}
function star() {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.46 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -Math.sin(a) * r); } s.closePath();
  const g = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 6 }), std('#ffc02e', 0.25, { envMapIntensity: 1.3, emissive: '#ff9a00', emissiveIntensity: 0.18 })); g.rotation.set(-0.1, -0.35, 0.12); return g;
}
function bird() {
  const g = new THREE.Group(), y = std('#ffd84a', 0.6), o = std('#ff8a2a', 0.4), k = std('#17110c', 0.15);
  g.add(ell(0.72, 0.66, 0.66, y)); const hd = ell(0.52, 0.5, 0.5, y); hd.position.set(-0.52, 0.5, 0); g.add(hd);
  const bk = mesh(new THREE.ConeGeometry(0.15, 0.36, 20), o); bk.rotation.z = Math.PI / 2; bk.position.set(-1.12, 0.46, 0.08); g.add(bk);
  const e = ell(0.085, 0.11, 0.05, k, 20); e.position.set(-0.76, 0.6, 0.44); g.add(e);
  const w = ell(0.42, 0.26, 0.12, std('#ffb52e', 0.6)); w.position.set(0.16, 0.12, 0.62); w.rotation.z = -0.5; g.add(w);
  const t = ell(0.36, 0.13, 0.26, std('#ffb52e', 0.6)); t.position.set(0.82, 0.18, 0); t.rotation.z = 0.5; g.add(t);
  for (let i = 0; i < 3; i++) { const c = ell(0.07, 0.17, 0.06, std('#ffb52e', 0.6), 16); c.position.set(-0.46 + i * 0.1, 1.04 - i * 0.03, 0); c.rotation.z = 0.35 - i * 0.4; g.add(c); }
  return g;
}

/** Pions : position au sol et couleur (indice de PAWNS dans sprites.js). */
const CROWD = [[-3.45, -2.4, 0], [-2.75, -4.9, 5], [-4.7, -4.7, 1], [3.35, -2.6, 3], [2.55, -5.0, 2], [4.55, -4.9, 6]];

export function stageSprites(COLORS, eyesOpen) {
  const S = {}, add = (n, make, o = {}) => { S[n] = { stage: true, make, ...o }; };
  add('stack', (g) => g.add(stack(false)));
  add('rim', (g) => g.add(stack(true)), { floor: false });
  for (const p of Object.keys(POSES)) add(`mole-${p}`, (g) => g.add(mole(p)), { floor: false });
  add('glasses', (g) => g.add(glasses()), { floor: false });
  add('paws', (g) => g.add(paws()), { floor: false });
  add('hammer', (g) => g.add(hammer()), { floor: false, bleed: 1.7 });
  CROWD.forEach(([x, z, c], i) => add(`crowd-${i}`, (g) => { const p = makePawn(COLORS[c]); p.scale.setScalar(1.62); p.position.set(x, 0, z); g.add(p); }, { bleed: 1.4 }));
  makeLetters().forEach((_, i) => add(`letter-${i}`, (g) => { const l = makeLetters()[i]; l.rotation.x = -0.1; g.add(l); }));
  add('owl', (g) => { const o = makeOwl(); eyesOpen(o, 1); o.scale.setScalar(0.6); o.position.set(2.82, makeLetters()[5].userData.h - 0.05, -0.2); o.rotation.set(0.05, -0.42, 0); g.add(o); }, { floor: false });
  S.star = { w: 160, h: 160, cam: { p: [0, 0, 12], q: [0, 0, 0], fov: 11.6 }, floor: false, make: (g) => g.add(star()) };
  S.bird = { w: 200, h: 170, cam: { p: [0, 0.6, 12], q: [-0.08, 0.18, 0], fov: 11.4 }, floor: false, make: (g) => g.add(bird()) };
  return S;
}
/** Points utiles à l'animation, projetés dans l'image (en fraction de la largeur et de la hauteur). */
export function anchors(project) {
  const m = mole('dizzy'); m.updateMatrixWorld(true); const at = (v) => project(v), eye = m.userData.eyes.map((e) => { const p = new THREE.Vector3(0, 0, 0.37).applyMatrix4(e.matrixWorld); return at(p); });
  return { eyes: eye, hole: at(new THREE.Vector3(HOLE.x, HOLE.y, HOLE.z)), rimFront: at(new THREE.Vector3(HOLE.x, HOLE.y, HOLE.z + (HOLE.r + HOLE.R) / 2)), hit: at(new THREE.Vector3(HIT.x, HIT.y, HIT.z)), fist: at(new THREE.Vector3(HIT.x + HIT.L, HIT.y, HIT.z)), crown: at(new THREE.Vector3(HOLE.x, HOLE.y + 2.7, HOLE.z)) };
}
