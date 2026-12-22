// Le film, scène par scène. Un seul plan-séquence : tout est fonction du temps.
import * as THREE from 'three';
import { HeightField, Print, U, NB, makeBeam, makeCloth, makeWeave } from './cloth.js';
import { Debris, PHONE, WORD_W, makeChip, makeFlaps, makeLetters, makeMole, makeOwl, makePawn, makePhone } from './models.js';
import { PhoneScreen, chipTex, printTex } from './screens.js';
import { clamp, inCubic, inOut, inOutQuint, inQuad, keys, lerp, outBack, outCubic, outExpo, outQuint, path, pulse, seg, smooth, spring, window01, wobble } from './util.js';

// ---------- repères temporels (108 BPM, temps = 0,5556 s) ----------
export const T = {
  paper: 2.78, swap: 3.86, phones: 4.444, reveal: 5.42, whip: 7.08, agentHit: 7.62, alarm: 8.889, who: 10.0, trial: 10.92, vote: 11.111, burst: 12.222, dive: 13.36, violet: 13.62,
  owlLand: 13.9, eyes: 14.06, beam: 14.38, caught: 14.98, ink: 15.556, letters: 15.72, peek: 16.667, tag: 16.8, cta: 17.95,
};
const COL = { ink: '#26365a', paper: '#efe3c8', night: '#1c2740', red: '#a3152c', violet: '#553795', black: '#1c202c' };
const PAWN_COL = ['#ffae2b', '#4c8dff', '#ff5fa8', '#2fbf8f', '#8b63ff', '#33c6de'];

// ---------- trajet de la taupe sous la nappe [t, x, z] ----------
const RUN = [
  [[-0.6, 1.6, -14], [0.0, -0.7, -5.2], [0.35, 0.95, -3.3], [0.7, -0.5, -0.9], [1.0, 0.5, 2.0], [1.22, 0.2, 4.3], [1.45, -1.9, 4.9], [1.68, -4.4, 2.6], [1.9, -3.2, 0.0], [2.12, -0.6, -1.0], [2.34, 1.9, -1.5], [2.54, 4.0, -0.2], [2.78, 6.6, 1.6], [3.0, 9, 2.4]],
  [[3.4, -7.5, 1.2], [3.62, -4.6, 1.15], [4.12, 4.4, 1.15], [4.4, 8.5, 0.8]],
  [[4.75, -7.5, -6.0], [5.1, -4.8, -4.6], [5.45, -2.9, -2.8], [8.8, -2.9, -2.8]],
  [[13.55, 0, 0], [13.9, 0.6, 1.2], [14.2, 1.7, 2.4], [14.5, 0.4, 2.7], [14.75, -1.6, 2.1], [15.0, -0.55, 1.6], [15.42, -0.5, 1.6], [15.6, -3.4, 1.3], [15.72, -4.9, 0.55], [16.5, 5.2, 0.55], [16.75, 8, 0.4]],
];
function moleAt(t) {
  for (const r of RUN) if (t >= r[0][0] - 0.001 && t <= r[r.length - 1][0]) return path(r, t);
  return null;
}
function moleAmp(t) {
  let a = keys([[-1, 1.15], [1.1, 1.1], [1.3, 0.95], [2.9, 0.95], [3.35, 0.9], [4.3, 0.9], [4.8, 0.85], [5.4, 0.8], [5.7, 0.42], [8.7, 0.42], [8.85, 0], [13.5, 0], [13.62, 0.95], [15.0, 0.95], [15.1, 0.8], [15.5, 0.85], [15.7, 0.8], [16.75, 0.7]], t)[0];
  a *= 1 + 0.12 * wobble(t, T.caught, 9, 4);
  return a;
}

// ---------- pions : [t, x, z] ; un déplacement = un saut ----------
const E = { L: 2.95, F: 2.9 };
const POS = {
  0: [[0, -E.L, -E.F], [8.9, -E.L, -E.F], [9.2, -2.9, -3.0], [10.86, -2.9, -3.0], [T.trial + 0.16, 0, 0]],
  1: [[0, E.L, -E.F], [8.9, E.L, -E.F], [9.2, 2.9, -3.0], [10.86, 2.9, -3.0], [11.12, 3.1, -2.4]],
  2: [[0, E.L, E.F], [4.36, E.L, E.F], [4.6, 3.6, 5.8], [8.9, 3.6, 5.8], [9.22, 2.9, 3.0], [10.9, 2.9, 3.0], [11.16, 3.0, 2.3]],
  3: [[0, -E.L, E.F], [4.36, -E.L, E.F], [4.6, -3.6, 5.8], [8.9, -3.6, 5.8], [9.22, -2.9, 3.0], [10.9, -2.9, 3.0], [11.16, -3.0, 2.3]],
  4: [[0, 0, -5.6], [8.9, 0, -5.6], [9.2, 0, -5.2], [10.9, 0, -5.2], [11.14, 0.2, -4.6]],
  5: [[0, 0, 13], [1.3, 0, 13], [1.62, 0, 5.8], [4.36, 0, 5.8], [4.6, 0, 9.4], [8.9, 0, 9.4], [9.24, 0, 5.2], [10.88, 0, 5.2], [11.1, -3.2, -2.5]],
};
// place finale des pions derrière le logo
const FINAL = { 0: [-3.1, -3.4], 1: [2.75, -3.6], 2: [4.5, -5.2], 3: [-4.7, -5.4], 4: [1.15, -5.9], 5: [-1.35, -5.6] };
function pawnPose(i, t) {
  const k = POS[i]; let x = k[0][1], z = k[0][2], hop = 0;
  for (let j = 0; j < k.length - 1; j++) {
    const a = k[j], b = k[j + 1]; if (t < a[0]) break;
    const u = seg(t, a[0], b[0]); x = lerp(a[1], b[1], inOut(u)); z = lerp(a[2], b[2], inOut(u));
    if (b[0] - a[0] < 0.6 && Math.hypot(b[1] - a[1], b[2] - a[2]) > 0.05) hop = Math.sin(Math.PI * u) * (0.7 + 0.14 * Math.hypot(b[1] - a[1], b[2] - a[2]));
  }
  return { x, z, hop };
}

// ---------- caméra : plans { p, q, fov } reliés par des mouvements ----------
const SHOTS = [
  // 0 accroche : au ras de la nappe, la bosse fonce sur nous
  { at: 0, f: (t) => ({ p: [0.25 - 0.3 * t, 1.6 + 0.35 * t, 9.6 - 0.5 * t], q: [0, 0.35, 0.6], fov: 44, ap: 0.035 }) },
  // 1 grue : on découvre les pions, la bosse slalome
  { at: 0.98, end: 1.62, f: (t) => ({ p: [0.7 - 0.25 * (t - 1.6), 14.2, 9.6 - 0.9 * (t - 1.6)], q: [0, 0, 0.35], fov: 40, roll: -0.05 + 0.05 * (t - 1.6), ap: 0.03 }) },
  // 2 à la verticale : UN QUIZ. / UNE TAUPE.
  { at: 2.5, end: 2.92, f: (t) => ({ p: [0, 16.9 - 0.75 * (t - 2.9), 2.3], q: [0, 0, 0.1], fov: 35, roll: 0.03 - 0.03 * (t - 2.9), ap: 0.02 }) },
  // 3 téléphone de la taupe
  { at: 4.24, end: 4.78, f: (t) => ({ p: [-2.5 + 0.12 * (t - 5), 9.1 - 0.22 * (t - 5), 4.9], q: [-2.5, 0, 0.12], fov: 31.5, roll: 0.045 - 0.018 * (t - 5), ap: 0.018 }) },
  // 4 téléphone de l'agent
  { at: T.whip, end: T.whip + 0.42, ease: inOutQuint, f: (t) => ({ p: [2.5 + 0.1 * (t - 7.5), 9.0 - 0.25 * (t - 7.5), 4.9], q: [2.5, 0, 0.12], fov: 31.5, roll: -0.04 + 0.02 * (t - 7.5), ap: 0.018 }) },
  // 5 réunion d'urgence : vue du plafond, la caméra tourne
  { at: 8.62, end: 9.02, f: (t) => ({ p: [0, 20.2 - 0.9 * (t - 9), 2.2], q: [0, 0, 0], fov: 35, roll: -0.2 + 0.13 * (t - 9), ap: 0.02 }) },
  // 6 le procès : on plonge vers l'accusé
  { at: 10.78, end: 11.3, f: (t) => ({ p: [0.9 - 0.5 * (t - 11.2), 6.6 - 0.9 * (t - 11.2), 9.6 - 0.7 * (t - 11.2)], q: [0, 0.55, 0.55], fov: 38, roll: 0.03, ap: 0.05 }) },
  // 7 démasquée : contre-plongée douce sur la taupe
  { at: 12.16, end: 12.62, ease: outCubic, f: (t) => ({ p: [-0.55 + 0.55 * (t - 12.2), 5.4 - 0.25 * (t - 12.2), 12.4 - 0.9 * (t - 12.2)], q: [0, 1.45, 0.3], fov: 37, roll: -0.03 + 0.02 * (t - 12.2), ap: 0.06 }) },
  // 8 la chouette
  { at: 13.42, end: 13.95, f: (t) => ({ p: [0.15 * (t - 14), 6.9 + 0.1 * (t - 14), 11.6 - 0.45 * (t - 14)], q: [0, 1.25, 0.55], fov: 42, roll: 0.0, ap: 0.045 }) },
  // 9 le logo
  { at: 15.4, end: 16.05, f: (t) => ({ p: [0.5 - 0.13 * (t - 16), 11.9 - 0.12 * (t - 16), 19.2 - 0.2 * (t - 16)], q: [0, 0.0, 2.05], fov: 40, roll: 0.0, ap: 0.06 }) },
];

export class Story {
  constructor(renderer, { aspect, shadow }) {
    const s = (this.scene = new THREE.Scene()); this.camera = new THREE.PerspectiveCamera(40, aspect, 0.3, 160);
    s.background = new THREE.Color(); s.fog = new THREE.Fog(0, 14, 44);
    makeWeave(); this.heights = new HeightField(512); this.cloth = makeCloth(); s.add(this.cloth);
    this.env(renderer);

    // lumières
    const spot = (cast) => { const l = new THREE.SpotLight('#fff', 0, 0, 0.5, 1, 0); if (cast) { l.castShadow = true; l.shadow.mapSize.set(shadow, shadow); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.035; l.shadow.camera.near = 1; l.shadow.camera.far = 60; } s.add(l, l.target); return l; };
    this.key = spot(true); this.fx = spot(true); this.fx2 = spot(false);
    this.dome = new THREE.DirectionalLight('#fff', 1); this.dome.castShadow = true; this.dome.shadow.mapSize.set(shadow, shadow); const c = this.dome.shadow.camera; c.left = c.bottom = -10; c.right = c.top = 10; c.near = 1; c.far = 60; this.dome.shadow.bias = -0.0008; this.dome.shadow.normalBias = 0.05; s.add(this.dome, this.dome.target);
    this.amb = new THREE.AmbientLight('#fff', 0); s.add(this.amb);
    this.rim = new THREE.DirectionalLight('#fff', 0); s.add(this.rim, this.rim.target);
    this.glowA = new THREE.PointLight('#3dffa8', 0, 9, 1.6); this.glowB = new THREE.PointLight('#8fb4ff', 0, 9, 1.6); s.add(this.glowA, this.glowB);

    // pions
    this.pawns = PAWN_COL.map((col) => { const p = makePawn(col); s.add(p); return p; });
    // téléphones
    this.scrA = new PhoneScreen('mole'); this.scrB = new PhoneScreen('agent');
    this.phones = [
      { m: makePhone(this.scrA.tex), x: -2.5, z: 0.95, r: 0.05, d: 0 }, { m: makePhone(this.scrB.tex), x: 2.5, z: 0.95, r: -0.05, d: 0.07 },
    ]; this.trio = [[-2.35, 10.15, 0.13, 0, this.scrB], [0, 9.95, 0, 0.09, this.scrA], [2.35, 10.15, -0.13, 0.18, this.scrB]].map(([x, z, r, d, sc]) => { const m = makePhone(sc.tex); s.add(m); return { m, x, z, r, d }; }); this.phones.forEach((p) => s.add(p.m));
    // taupe, chouette, lettres…
    this.mole = makeMole(); s.add(this.mole); this.owl = makeOwl(); s.add(this.owl);
    this.letters = makeLetters(); this.word = new THREE.Group(); this.letters.forEach((l) => this.word.add(l)); s.add(this.word);
    this.flaps = makeFlaps(); s.add(this.flaps);
    this.pit = new THREE.Mesh(new THREE.CircleGeometry(1.75, 48), new THREE.MeshBasicMaterial({ color: '#050103' })); this.pit.rotation.x = -Math.PI / 2; this.pit.position.y = -0.55; s.add(this.pit);
    this.debris = new Debris(); s.add(this.debris.mesh); this.debris2 = new Debris(60, 23); s.add(this.debris2.mesh);
    const ct = chipTex(); this.chips = [[-1.15, 1.15, 0.3, -7, 5], [0.35, 1.55, 1.2, 7, 6], [1.3, 0.75, 2.2, 7, -5], [-0.5, 1.75, 0.7, -6, 7], [0.95, 1.45, 1.9, 6, 6]].map(([x, z, r, fx, fz], i) => { const m = makeChip(ct); s.add(m); return { m, x, z, r, fx, fz, t: T.vote + i * (0.5556 / 4), y: i === 4 ? 0.2 : i === 3 ? 0.07 : 0.07 }; });
    this.beams = [makeBeam('#ff4a5e'), makeBeam('#ff4a5e'), makeBeam('#ffd76a'), makeBeam('#ffd76a')]; this.beams.forEach((b) => s.add(b));

    // impressions
    const P = (tex, o) => new Print(s, tex, o); const cream = '#f6efdf', dark = '#14110c';
    this.pr = {
      signal: P(printTex([{ s: 'SIGNAL', px: 560, gap: 210 }, { s: 'DÉTECTÉ', px: 560 }], 2048, 80), { z: 3.15, w: 3.1, ink: '#3DFFA8', glow: 0.3 }),
      parmi: P(printTex([{ s: 'PARMI', px: 860, gap: 90 }, { s: 'VOUS', px: 860 }], 2048), { z: 0.1, w: 5.2, ink: cream }),
      un: P(printTex([{ s: 'UN', px: 900 }], 2048), { z: -1.12, w: 5.3, ink: dark, texB: printTex([{ s: 'UNE', px: 900 }], 2048), inkB: dark }),
      quiz: P(printTex([{ s: 'QUIZ.', px: 900 }], 2048), { z: 1.0, w: 5.3, ink: dark, texB: printTex([{ s: 'TAUPE.', px: 900 }], 2048), inkB: '#d6163a' }),
      sait: P(printTex([{ s: 'ELLE SAIT.', px: 620 }], 2048), { x: -2.5, z: -1.68, w: 3.2, ink: '#3DFFA8', glow: 0.55, rot: 0.0 }),
      non: P(printTex([{ s: 'TOI, NON.', px: 620 }], 2048), { x: 2.5, z: -1.68, w: 3.2, ink: '#ffb547', glow: 0.5, rot: 0.0 }),
      reunion: P(printTex([{ s: 'RÉUNION', px: 640, gap: 90 }, { s: 'D’URGENCE', px: 640 }], 2048, 110), { z: 0, w: 6.0, ink: cream, glow: 0.05 }),
      qui: P(printTex([{ s: 'QUI', px: 800, gap: 90 }, { s: 'MENT ?', px: 800 }], 2048), { z: 0, w: 5.4, ink: cream, glow: 0.05 }),
      demasq: P(printTex([{ s: 'DÉMASQUÉE !', px: 520 }], 2048, 90), { z: 2.95, w: 3.15, ink: cream, glow: 0.1 }),
      vote: P(printTex([{ s: 'VOTE.', px: 900 }], 2048), { z: 2.95, w: 3.5, ink: cream, glow: 0.05 }),
      owl: P(printTex([{ s: 'LA CHOUETTE', px: 500, gap: 205 }, { s: 'LA REPÈRE.', px: 560 }], 2048, 100), { z: 3.7, w: 3.3, ink: '#ffd76a', glow: 0.18 }),
      tag: P(printTex([{ s: 'QUIZ D’INFILTRATION', px: 150, font: 'Mono', weight: 700, track: 12, cap: 0.73 }], 2048, 24), { z: 1.5, w: 7.2, ink: '#ffb547', glow: 0.35 }),
      cta: P(printTex([{ s: 'CRÉE TON OPÉRATION', px: 270, pill: 78, track: 6, solid: true }], 2048, 90), { z: 4.05, w: 7.0, ink: '#c8163a', glow: 0.12 }),
      ctaT: P(printTex([{ s: 'CRÉE TON OPÉRATION', px: 270, track: 6 }], 2048, 90), { z: 4.05, w: 7.0, ink: '#fff6ea', glow: 0.25 }),
      info: P(printTex([{ s: '3 À 12 JOUEURS', px: 150, font: 'Space', weight: 700, gap: 70 }, { s: 'UN TÉLÉPHONE CHACUN', px: 150, font: 'Space', weight: 700 }], 2048, 30), { z: 6.6, w: 6.5, ink: '#f3f1ea', glow: 0.1 }),
    };
  }

  /** Studio virtuel (boîtes à lumière) pour les reflets du verre, de la laque et des lunettes. */
  env(renderer) {
    const e = new THREE.Scene(); e.background = new THREE.Color('#05070c');
    const box = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    box(7, 4, 0, 9, 3, '#fff1da', 7); box(2, 9, -9, 3, 3, '#9fc0ff', 3.2); box(2, 9, 9, 4, 1, '#ffb9a0', 2.6); box(10, 1.4, 0, 3.5, 10, '#ffffff', 1.6); box(9, 2.2, -2, 8, 9, '#bcd2ff', 2.4); box(12, 3, 0, 2, -10, '#8aa8ff', 1.4); box(30, 30, 0, -8, 0, '#0b0e16', 1);
    const g = new THREE.PMREMGenerator(renderer); this.scene.environment = g.fromScene(e, 0.02).texture; this.scene.environmentIntensity = 0.55;
  }

  /** Plus d'échantillons quand la caméra file, moins quand elle est posée. */
  sppFactor(t) {
    const a = this.cam(t - 0.012), b = this.cam(t + 0.012); const v = Math.hypot(...a.p.map((x, i) => x - b.p[i]), ...a.q.map((x, i) => x - b.q[i])) / Math.max(4, Math.hypot(...a.p.map((x, i) => x - a.q[i])));
    let k = 1 + Math.min(2.6, v * 18); if (t > T.burst - 0.02 && t < T.burst + 0.5) k = Math.max(k, 2); if (t > T.phones - 0.2 && t < T.phones + 0.1) k = Math.max(k, 1.4);
    return k;
  }

  cam(t) {
    let c = SHOTS[0].f(t); c.roll ||= 0;
    for (let i = 1; i < SHOTS.length; i++) {
      const s = SHOTS[i]; if (t < s.at) break; const k = (s.ease || inOut)(seg(t, s.at, s.end)), n = s.f(t);
      const pol = (a, b) => a.map((v, j) => lerp(v, b[j], k));
      c = { p: pol(c.p, n.p), q: pol(c.q, n.q), fov: lerp(c.fov, n.fov, k), roll: lerp(c.roll || 0, n.roll || 0, k), ap: lerp(c.ap, n.ap, k) };
    }
    // secousses : téléphones, alarme, explosion, lettres
    const sh = 0.10 * pulse(t, T.phones, 0.35) + 0.16 * pulse(t, T.alarm, 0.45) + 0.2 * pulse(t, T.burst, 0.55) + 0.05 * pulse(t, 1.0, 0.4) * (t > 1) + 0.03 * window01(t, 0, 0.3, 0.9, 1.1);
    c.p = c.p.map((v, j) => v + sh * Math.sin(t * (71 + j * 13) + j * 2) + 0.012 * Math.sin(t * (1.7 + j * 0.6) + j));
    c.q = c.q.map((v, j) => v + sh * 0.7 * Math.sin(t * (63 + j * 17) + j) + 0.01 * Math.sin(t * (1.3 + j * 0.5) + 2 * j));
    return c;
  }

  look(t) {
    const flash = 0.5 * pulse(t, T.alarm, 0.1) + 0.7 * pulse(t, T.burst - 0.02, 0.09) + 0.35 * pulse(t, T.reveal, 0.0);
    return { exposure: keys([[0, 0.85], [0.1, 1], [13.45, 1], [13.8, 0.85], [15.5, 0.95], [16, 1.02], [19.75, 1.02], [20, 1.02]], t)[0], vig: 0.85, bloom: 1, flash: clamp(flash), flashC: t < 10 ? '#ff5468' : '#ffe9c9' };
  }

  update(t, j) {
    const S = this, H = S.heights.u;
    // ---------- caméra ----------
    const c = S.cam(t), cam = S.camera; cam.fov = c.fov; cam.updateProjectionMatrix();
    const P = new THREE.Vector3(...c.p), Q = new THREE.Vector3(...c.q), d = Q.clone().sub(P).normalize(), R = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize(), Up = new THREE.Vector3().crossVectors(R, d);
    cam.position.copy(P).addScaledVector(R, j.lens[0] * c.ap).addScaledVector(Up, j.lens[1] * c.ap); cam.up.set(0, 1, 0); cam.lookAt(Q); cam.rotateZ(c.roll);
    cam.projectionMatrix.elements[8] -= 2 * j.px[0]; cam.projectionMatrix.elements[9] -= 2 * j.px[1]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

    // ---------- couleur de la nappe : une onde de choc par décor ----------
    const W = [[-9, COL.ink, COL.ink, 0, 0], [T.paper, COL.ink, COL.paper, 0, 0.1], [T.phones, COL.paper, COL.night, 0, 0.95], [T.alarm, COL.night, COL.red, 0, 0], [T.violet, COL.red, COL.violet, 0, 0], [T.ink, COL.violet, COL.black, -0.5, 2.3]];
    let wi = 0; for (let i = 0; i < W.length; i++) if (t >= W[i][0]) wi = i;
    const w = W[wi], wt = t - w[0], rad = wi ? 24 * outCubic(clamp(wt / 0.95)) + 2.5 * wt + 70 * inQuad(seg(wt, 0.2, 0.9)) : 99;
    U.uC0.value.set(w[1]); U.uC1.value.set(w[2]); U.uWC.value.set(w[3], w[4], rad, wi ? 0.9 * (1 - seg(wt, 0.1, 0.7)) : 0);
    const cc = U.uC1.value, blend = clamp(wt / 0.45);
    H.uWv.value.forEach((v) => v.set(0, 0, -99, 0));
    if (wi) H.uWv.value[0].set(w[3], w[4], rad, 0.6 * (1 - seg(wt, 0, 0.75)));
    if (t > T.burst) H.uWv.value[1].set(0, 0, 16 * outCubic(seg(t, T.burst, T.burst + 1)), 0.55 * (1 - seg(t, T.burst, T.burst + 0.8)));
    if (t > T.reveal) H.uWv.value[2].set(-2.5, 0.95, 9 * outCubic(seg(t, T.reveal, T.reveal + 0.9)), 0.16 * (1 - seg(t, T.reveal, T.reveal + 0.7)));

    // ---------- signaux radar ----------
    const m = moleAt(t); U.uPing.value.forEach((v) => v.set(0, 0, -99, 0));
    const ping = (i, t0, x, z, I = 1.5, sp = 9, len = 0.95) => { if (t >= t0 && t < t0 + len) U.uPing.value[i].set(x, z, (t - t0) * sp, I * (1 - (t - t0) / len) ** 1.3); };
    U.uPingC.value.set(t < 13 ? '#3DFFA8' : t < 15.5 ? '#ffd76a' : '#3DFFA8');
    [[0, 0.02], [1, 0.42], [2, 0.8]].forEach(([i, t0]) => { const q = moleAt(t0); ping(i, t0, q[0], q[1], 1.7, 10, 0.8); });
    { const q = moleAt(1.35); ping(0, 1.35, q[0], q[1], 0.9, 8); const q2 = moleAt(2.05); if (t > 1.9) ping(1, 2.05, q2[0], q2[1], 0.9, 8, 0.7); }
    ping(0, T.caught, -0.55, 1.6, 2.2, 6, 0.6); if (t > T.caught) ping(1, T.caught + 0.14, -0.55, 1.6, 1.6, 6, 0.6);

    // ---------- bosse et traîne ----------
    const amp = m ? moleAmp(t) : 0, B = H.uB.value;
    for (let i = 0; i < NB; i++) { const q = moleAt(t - i * 0.05) || m || [0, 0]; const s = seg(i, 0, NB); B[i].set(q[0], q[1], i ? amp * 0.5 * (1 - s) ** 1.1 : amp, i ? 0.62 * (1 - 0.45 * s) : 0.92); }
    if (m) { const a = moleAt(t - 0.02) || m, b = moleAt(t + 0.02) || m, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 1e-3) H.uDir.value.set((b[0] - a[0]) / l, (b[1] - a[1]) / l); }

    // ---------- trou d'où surgit la taupe ----------
    const op = t < T.burst ? 0 : t < T.dive ? outBack(seg(t, T.burst, T.burst + 0.28), 1.4) : 1 - inQuad(seg(t, T.dive + 0.12, T.dive + 0.3)), hole = t >= T.burst && t < T.dive + 0.3;
    U.uHole.value.set(0, 0, hole ? 1.24 : 0, 0); S.flaps.visible = S.pit.visible = hole; S.flaps.userData.open(op); S.flaps.userData.mat.color.set(COL.red); S.flaps.position.y = 0.02 + 0.1 * op;
    const pre = t < T.burst ? inCubic(seg(t, 11.55, T.burst)) : 0; H.uLip.value.set(0, 0, 1.3, hole ? 0.22 * op : 0);
    if (pre > 0) B[0].set(0, 0, 0.75 * pre + 0.1 * pre * Math.sin(t * 60), 1.15); // la nappe gonfle avant l'explosion

    // ---------- pions ----------
    const boom = t - T.burst;
    S.pawns.forEach((g, i) => {
      const a = pawnPose(i, t); let { x, z } = a, y = a.hop, rx = 0, rz = 0, sc = 1; const hs = S.heights.sample(x, z); y += Math.max(0, hs.h) * 0.92; rx += clamp(hs.dz * 0.55, -0.7, 0.7); rz -= clamp(hs.dx * 0.55, -0.7, 0.7);
      if (i === 1 && t > 7.6 && t < 8.6) rz += 0.3 * wobble(t, 7.68, 2.6, 2.2);
      // qui ment ? les pions se penchent les uns vers les autres
      if (t > T.who - 0.02 && t < 10.86) { const ph = [[1, -1], [-1, 1], [1, 1], [-1, -1], [1, -1], [-1, 1]][i], ang = Math.atan2(x, z); const s0 = spring(t, T.who, 3.4, 9) - spring(t, T.who + 0.4166, 3.4, 9) * 2 * (ph[1] === ph[0] ? 0 : 1); const k = 0.36 * s0 * ph[0]; rz += -k * Math.cos(ang); rx += -k * Math.sin(ang) * -1; }
      if (i === 0) {
        if (t > 11.5 && t < T.burst) { rz += 0.12 * pre * Math.sin(t * 74); rx += 0.1 * pre * Math.sin(t * 61 + 1); }
        if (boom > 0) { y = 27 * boom - 9 * boom * boom + 1.3; x = 4.2 * boom; z = -1.5 * boom; rx = boom * 9; rz = boom * 5; }
      } else if (boom > 0 && t < 13.6) { const l = Math.hypot(x, z), k = wobble(t, T.burst + l * 0.03, 2.6, 4) * 0.5; rx += (z / l) * k; rz -= (x / l) * k; y += Math.max(0, Math.sin(Math.PI * seg(t, T.burst + l * 0.02, T.burst + 0.3 + l * 0.02))) * 0.6; }
      if (i === 4 && boom > 0) x += 2.35 * outCubic(seg(t, T.burst, T.burst + 0.32)); // le souffle écarte le pion violet, sinon il dépasse du crâne de la taupe
      g.visible = !(i === 0 && boom > 1.2 && t < 15.6);
      if (t > 13.45 && t < 15.6) { // la chouette se pose sur le pion violet ; les autres s'effacent
        if (i === 4) { const k = inOut(seg(t, 13.45, 13.75)); x = lerp(x, 0, k); z = lerp(z, -1.6, k); y = Math.max(0, S.heights.sample(x, z).h) - 0.09 * wobble(t, T.owlLand, 5, 9); } else { const k = inOut(seg(t, 13.45, 13.85)); x *= 1 + 0.35 * k; z = lerp(z, z - 1.4, k); }
      }
      if (t >= 15.6) { const [fx, fz] = FINAL[i], t0 = 15.72 + i * 0.06; x = fx; z = fz; const k = outBack(seg(t, t0, t0 + 0.4), 1.6); y = (1 - Math.min(1, seg(t, t0, t0 + 0.25))) * 5; rx = 0.0; rz = 0.12 * wobble(t, t0 + 0.25, 4, 6); sc = Math.max(0.001, Math.min(1, k)); }
      g.position.set(x, y, z); g.rotation.set(rx, 0, rz); g.scale.setScalar(sc);
    });

    // ---------- téléphones ----------
    S.phones.forEach((p, i) => {
      const t0 = T.phones + p.d, v = t > t0 - 0.24 && t < T.alarm + 0.8; p.m.visible = v; if (!v) return;
      const k = seg(t, t0 - 0.24, t0); let y = (1 - inQuad(k)) * 6 + (k >= 1 ? 0.22 * Math.abs(wobble(t, t0, 3.2, 9)) : 0), rx = (1 - k) * 0.6, rz = (1 - k) * (i ? -0.5 : 0.5), x = p.x, z = p.z, ry = p.r;
      const u = t - T.alarm - 0.06; if (u > 0) { const s = i ? 1 : -1; x += s * 15 * u; z += 7 * u * u; y += 7 * u - 6 * u * u; rz -= s * 9 * u; ry += s * 3 * u; }
      p.m.position.set(x, y + 0.03, z); p.m.rotation.set(rx, ry, rz);
    });
    const al = t > T.alarm - 0.3 ? (Math.sin((t - T.alarm + 0.3) * 40) > 0 ? 1 : 0.5) : 0;
    if (t > 4 && t < 10) { const tf = Math.round(t * 30) / 30; S.scrA.draw(tf - 4.5, tf - T.reveal, al); S.scrB.draw(tf - 4.62, tf - T.agentHit, al); }
    S.phones.forEach((p, i) => p.m.userData.screen.color.setScalar(1.7 + 0.1 * al + (i ? 0 : 0.35 * pulse(t, T.reveal, 0.5))));

    S.trio.forEach((p) => { const t0 = 18.333 + p.d, k = seg(t, t0 - 0.3, t0); p.m.visible = k > 0; if (!p.m.visible) return; const e = 1 - outBack(k, 1.1); p.m.position.set(p.x * (1 + 0.4 * e), 0.03 + 1.2 * Math.max(0, e), p.z + 7 * e); p.m.rotation.set(0.25 * e, p.r + e * 0.6 * Math.sign(p.x), 0); p.m.userData.screen.color.setScalar(1.35); });
    if (t > 17.9) { const tf = Math.round(t * 30) / 30; S.scrA.draw(tf - 18.25, tf - 18.9, 0); S.scrB.draw(tf - 18.35, tf - 18.95, 0); }

    // ---------- jetons de vote ----------
    S.chips.forEach((ch) => {
      const k = seg(t, ch.t - 0.26, ch.t), m2 = ch.m; m2.visible = k > 0 && t < T.burst + 0.9; if (!m2.visible) return;
      let x = lerp(ch.fx, ch.x, k), z = lerp(ch.fz, ch.z, k), y = ch.y + 4.2 * 4 * k * (1 - k) * 0.6 + (1 - k) * 2, rx = (1 - k) * 9, rz = (1 - k) * 4; if (k >= 1) y += 0.16 * Math.abs(wobble(t, ch.t, 4, 11));
      if (pre) { y += Math.max(0, S.heights.sample(x, z).h) * 0.9; } if (boom > 0) { const a = Math.atan2(x, z), s = 7 + ch.r; x += Math.sin(a) * s * boom; z += Math.cos(a) * s * 0.7 * boom; y += 9 * boom - 9 * boom * boom; rx = boom * 12; rz = boom * 9; }
      m2.position.set(x, y, z); m2.rotation.set(rx, ch.r, rz);
    });

    // ---------- débris ----------
    S.debris.update(boom, 0, 0, 1.45); S.debris2.update(t - T.dive - 0.24, 0, 0, 0.6);

    // ---------- la taupe ----------
    S.poseMole(t);
    // ---------- la chouette ----------
    S.poseOwl(t, amp);
    // ---------- lettres ----------
    const wordOn = t > T.ink; S.word.visible = wordOn;
    if (wordOn) S.letters.forEach((g, i) => {
      const x = g.userData.x, tt = T.letters + ((x + 4.9) / 10.1) * 0.78, s = spring(t, tt, 2.5, 6.5);
      g.rotation.x = lerp(-Math.PI / 2, -0.1, s); g.position.y = lerp(0.03, 0.0, s) + 0.35 * Math.sin(Math.PI * seg(t, tt, tt + 0.3)) + Math.max(0, S.heights.sample(x, 0.6).h) * (1 - clamp(s)); g.position.z = lerp(1.0, 0, clamp(s)); g.scale.setScalar(Math.hypot(x + 0.5, 1.5) < rad ? 1 : 0.001);
    });

    // ---------- impressions : apparaissent et disparaissent avec les ondes ----------
    const p = S.pr, inW = (q, t0, x, z, sp = 16) => q.u.uIn.value.set(x, z, t < t0 ? -9 : (t - t0) * sp, 0), out = (q, t0, x, z, sp = 20) => q.u.uOut.value.set(x, z, t < t0 ? -99 : (t - t0) * sp, 0);
    if (p.signal.show(t < 1.75)) { inW(p.signal, 0.16, 0, 1.2, 14); out(p.signal, 1.4, 0, 2.6, 16); }
    if (p.parmi.show(t > 1.4 && t < 3.3)) { inW(p.parmi, 1.52, 0, 0, 13); out(p.parmi, T.paper, 0, 0, 25); }
    for (const q of [p.un, p.quiz]) if (q.show(t > T.paper && t < 5.3)) { inW(q, T.paper + 0.05, 0, 0, 20); out(q, T.phones, 0, 0.95, 25); const mx = m && t > 3.3 && t < 4.42 ? m[0] : t < 3.5 ? -20 : 20; q.u.uWipe.value.x = mx - 0.35; }
    if (p.sait.show(t > 5.9 && t < 9.4)) { inW(p.sait, 6.18, -4.4, -1.7, 9); out(p.sait, T.alarm, 0, 0, 25); p.sait.u.uGlow.value = 0.5 + 0.5 * pulse(t, 6.3, 0.6); }
    if (p.non.show(t > 7.3 && t < 9.4)) { inW(p.non, T.agentHit, 0.7, -1.7, 14); out(p.non, T.alarm, 0, 0, 25); }
    if (p.reunion.show(t > T.alarm && t < 10.4)) { inW(p.reunion, T.alarm + 0.04, 0, 0, 20); out(p.reunion, T.who - 0.1, 0, 0, 22); p.reunion.u.uPlace.value.w = 1 + 0.35 * (1 - outExpo(seg(t, T.alarm, T.alarm + 0.5))); }
    if (p.qui.show(t > T.who - 0.05 && t < 11.4)) { inW(p.qui, T.who, 0, 0, 22); out(p.qui, T.trial, 0, 0, 14); }
    if (p.vote.show(t > 11 && t < 12.7)) { inW(p.vote, T.vote, 0, 3.4, 14); out(p.vote, T.burst, 0, 0, 16); }
    if (p.demasq.show(t > T.burst && t < 14)) { inW(p.demasq, T.burst + 0.1, 0, 0, 14); out(p.demasq, T.violet - 0.12, 0, 0, 20); }
    if (p.owl.show(t > 14.1 && t < 16)) { inW(p.owl, 14.3, 0, 3.6, 7); out(p.owl, T.ink, -0.5, 2.3, 18); }
    if (p.tag.show(t > 16.7)) inW(p.tag, T.tag, -4.2, 1.35, 16);
    p.ctaT.show(t > 17.5); if (p.cta.show(t > 17.5)) { inW(p.cta, T.cta, 0, 4.0, 14); inW(p.ctaT, T.cta + 0.06, 0, 4.0, 14); p.cta.u.uPlace.value.w = (0.8 + 0.2 * spring(t, T.cta, 2.6, 7)) * (1 + 0.018 * Math.max(0, Math.sin((t - T.cta) * Math.PI * 1.8)) * seg(t, 18.4, 18.6)); p.ctaT.u.uPlace.value.w = p.cta.u.uPlace.value.w; p.cta.u.uGlow.value = 0.12 + 0.6 * pulse(t, T.cta, 0.4); }
    if (p.info.show(t > 18)) inW(p.info, 18.35, 0, 6.2, 10);

    S.lights(t, j, { m, amp, blend, cc });
  }

  poseMole(t) {
    const g = this.mole, u = g.userData, A = t >= T.burst && t < T.dive + 0.32, B = t >= T.peek - 0.02; g.visible = A || B; if (!g.visible) return;
    u.head.rotation.set(0, 0, 0); u.hat.position.y = 1.5; u.hat.position.x = 0; u.hat.rotation.set(-0.06, 0, 0.1);
    if (A) {
      const x = t - T.burst, dv = inCubic(seg(t, T.dive, T.dive + 0.26)); g.scale.setScalar(1.32);
      const rise = outBack(seg(t, T.burst, T.burst + 0.42), 2.2); const y = lerp(-3.1, 0.55, rise) - 3.8 * dv; g.position.set(0, y, 0);
      const sq = 0.16 * wobble(t, T.burst + 0.1, 3.2, 5) + 0.1 * smooth(seg(t, T.dive - 0.14, T.dive)) * (1 - dv); u.head.scale.set(1 - sq * 0.5 + 0.0, 1 + (t < T.dive - 0.14 ? sq : -sq * 1.6), 1 - sq * 0.5);
      u.head.rotation.y = -0.55 * (1 - outCubic(seg(x, 0.1, 0.55))) + 0.32 * window01(t, 12.75, 12.92, 13.05, 13.2) - 0.3 * window01(t, 13.05, 13.2, 13.3, 13.36); u.head.rotation.z = 0.05 * Math.sin(t * 5); u.head.rotation.x = 0.02;
      const fl = clamp(x / 0.62); u.hat.position.y = 1.5 + 2.6 * 4 * fl * (1 - fl) * 0.62 + 1.6 * dv; u.hat.rotation.y = fl < 1 ? fl * Math.PI * 4 : 0; u.hat.rotation.z = 0.1 + 0.5 * Math.sin(Math.PI * fl); u.hat.position.y += 0.05 * Math.abs(wobble(t, T.burst + 0.62, 4, 8));
      const up = outBack(seg(x, 0.02, 0.3)) * (1 - seg(x, 0.36, 0.6)); // bras en l'air puis pattes au bord du trou
      for (const [s, p] of [[-1, u.pawL], [1, u.pawR]]) { p.visible = true; const k = smooth(seg(x, 0.36, 0.6)); p.position.set(s * lerp(1.25, 0.98, k), lerp(1.3 * up + 0.4, -0.3, k) + ((0.55 - y) / 1.32) * k * (1 - dv) , lerp(0.55, 1.05, k)); p.rotation.set(lerp(-1.3, 0.12, k), s * 0.15, s * lerp(-0.35, 0, k)); }
      u.glints.forEach((m) => { m.opacity = 0.75 + 0.25 * pulse(t, 12.9, 0.4); });
    } else {
      const k = WORD_W * 0.264 / 2, r = spring(t, T.peek, 2.4, 6), look = 0.42 * window01(t, 17.25, 17.45, 17.7, 17.95) - 0.34 * window01(t, 18.75, 18.95, 19.2, 19.4); g.scale.setScalar(k);
      const cx = (470.5 / 948.4 - 0.5) * WORD_W, top = this.letters[2].userData.h; g.position.set(cx, lerp(top - 2.6 * k, top - 0.1 * k, r), -0.98 * k - 0.16);
      u.head.rotation.y = look; u.head.rotation.x = 0.1; u.head.scale.set(1, 1 + 0.06 * wobble(t, T.peek + 0.1, 3, 5), 1); u.hat.position.y += 0.35 * window01(t, 18.12, 18.24, 18.3, 18.46);
      for (const [s, p] of [[-1, u.pawL], [1, u.pawR]]) { const pr = spring(t, T.peek - 0.02 + (s > 0 ? 0.06 : 0), 3, 8); p.visible = true; p.position.set(s * 0.62 + 0.0, 0.1 + 0.14 + lerp(-1.6, 0, pr) - (lerp(top - 2.6 * k, top - 0.1 * k, r) - (top - 0.1 * k)) / k, 1.02 + 0.1); p.rotation.set(0.55, 0, 0); }
      const gl = 0.55 + 1.6 * pulse(t, 19.05, 0.5) + 1.2 * pulse(t, T.peek + 0.3, 0.5); u.glints[0].opacity = clamp(gl); u.glints[1].opacity = clamp(gl + 0.35); u.glints[1].color.set('#3DFFA8').multiplyScalar(1 + 3 * pulse(t, 19.05, 0.5) + 2 * pulse(t, T.peek + 0.3, 0.5));
    }
  }

  poseOwl(t) {
    const o = this.owl, u = o.userData, A = t > T.owlLand - 0.34 && t < T.ink + 0.5, B = t > 17.2; o.visible = A || B; if (!o.visible) { this.beams[2].visible = this.beams[3].visible = false; return; }
    let tx, tz;
    if (A) {
      const k = outCubic(seg(t, T.owlLand - 0.34, T.owlLand)), off = inCubic(seg(t, T.ink, T.ink + 0.45)); o.scale.setScalar(1.18);
      o.position.set(lerp(2.6, 0, k), 2.02 + (1 - k) * 5.5 - 0.09 * wobble(t, T.owlLand, 5, 9) + off * 9, -1.6 + off * -4);
      const fl = (1 - seg(t, T.owlLand - 0.05, T.owlLand + 0.16)) + off * 2; u.wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = s * (0.14 + Math.min(1, fl) * (1.35 + 0.6 * Math.sin(t * 46))); });
      const sw = moleAt(t) || [0, 0]; tx = sw[0]; tz = sw[1]; o.rotation.set(0.12 * smooth(seg(t, 14.2, 14.45)), clamp(tx * 0.16, -0.5, 0.5) * smooth(seg(t, 14.2, 14.45)), (1 - k) * -0.3);
    } else {
      const k = outCubic(seg(t, 17.2, 17.56)), x = 2.78, top = this.letters[5].userData.h; o.scale.setScalar(0.62); o.position.set(x + (1 - k) * 2, top - 0.05 + (1 - k) * 6 - 0.05 * wobble(t, 17.56, 5, 9), -0.18); o.rotation.set(0.05, -0.35 * smooth(seg(t, 17.8, 18.1)), 0);
      const fl = 1 - seg(t, 17.5, 17.72); u.wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = s * (0.14 + fl * (1.35 + 0.6 * Math.sin(t * 46))); });
    }
    const open = A ? outBack(seg(t, T.eyes, T.eyes + 0.16), 1.2) - 0.3 * window01(t, T.caught, T.caught + 0.08, 15.4, 15.5) : outBack(seg(t, 17.66, 17.82), 1.2) * (1 - window01(t, 18.62, 18.67, 18.7, 18.78));
    u.eyes.forEach((e) => { e.up.rotation.x = lerp(1.32, -0.95, open); e.lo.rotation.x = lerp(Math.PI - 1.3, Math.PI + 0.95, open); e.mat.emissiveIntensity = (A ? 0.42 : 0.25) * clamp(open) + (A ? 1.6 * pulse(t, T.eyes, 0.5) : 0); });
    // faisceaux
    const on = A ? smooth(seg(t, T.beam, T.beam + 0.1)) * (1 - seg(t, T.ink, T.ink + 0.12)) : 0; this.owlOn = on;
    const lag = 1 - outCubic(seg(t, T.beam, T.caught)), ax = Math.sin(t * 9) * 2.6 * lag, az = Math.cos(t * 7) * 1.4 * lag;
    for (const i of [0, 1]) {
      const b = this.beams[2 + i]; b.visible = on > 0; if (!on) continue; const s = i ? 1 : -1, from = new THREE.Vector3(s * 0.48, 1.55, 0.72).multiplyScalar(1.18).applyEuler(o.rotation).add(o.position), to = new THREE.Vector3(tx + (i ? ax : -ax) + s * 0.22 * (1 + 3 * lag), 0, tz + (i ? az : -az)); const L = from.distanceTo(to);
      b.position.copy(from); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize()); b.scale.set(1.35, L, 1.35); b.material.uniforms.uI.value = 0.55 * on; const l = i ? this.fx2 : this.fx; l.userData = { from, to };
    }
  }

  lights(t, j, { blend }) {
    const S = this, mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
    // [t, key, dôme, rim, fond r, g, b, brouillard proche, loin]
    const K = [
      { t: -1, key: 2.1, kc: '#ffd9a8', pos: [3.5, 13, -9], tgt: [0, 0, -1], ang: 0.62, dome: 0.55, dc: '#a9c0ff', rim: 2.2, rc: '#5f9dff', rp: [-4, 5, -12], bg: '#070c18' },
      { t: 1.0, key: 2.1, kc: '#ffd9a8', pos: [3.5, 13, -9], tgt: [0, 0, -1], ang: 0.62, dome: 0.55, dc: '#a9c0ff', rim: 2.2, rc: '#5f9dff', rp: [-4, 5, -12], bg: '#070c18' },
      { t: 1.7, key: 3.6, kc: '#ffdcae', pos: [-6, 12, -5], tgt: [0, 0, 0.4], ang: 0.55, dome: 0.75, dc: '#b0c4ff', rim: 0.8, rc: '#5f9dff', rp: [-4, 5, -12], bg: '#070c18' },
      { t: 2.8, key: 3.6, kc: '#ffdcae', pos: [-6, 12, -5], tgt: [0, 0, 0.4], ang: 0.55, dome: 0.75, dc: '#b0c4ff', rim: 0.8, rc: '#5f9dff', rp: [-4, 5, -12], bg: '#070c18' },
      { t: 3.1, key: 1.25, kc: '#ffe8c8', pos: [-7, 11, -5], tgt: [0, 0, 0], ang: 0.8, dome: 0.42, dc: '#dfe6ff', rim: 0.2, rc: '#ffffff', rp: [-4, 5, -12], bg: '#cdbf9e' },
      { t: 4.4, key: 1.25, kc: '#ffe8c8', pos: [-7, 11, -5], tgt: [0, 0, 0], ang: 0.8, dome: 0.42, dc: '#dfe6ff', rim: 0.2, rc: '#ffffff', rp: [-4, 5, -12], bg: '#cdbf9e' },
      { t: 4.8, key: 1.5, kc: '#ffd2a0', pos: [-5, 12, -7], tgt: [0, 0, -0.5], ang: 0.55, dome: 0.55, dc: '#aabfff', rim: 0.6, rc: '#7da7ff', rp: [0, 5, -12], bg: '#060a14' },
      { t: 8.8, key: 1.5, kc: '#ffd2a0', pos: [-5, 12, -7], tgt: [0, 0, -0.5], ang: 0.55, dome: 0.55, dc: '#aabfff', rim: 0.6, rc: '#7da7ff', rp: [0, 5, -12], bg: '#060a14' },
      { t: 9.0, key: 1.9, kc: '#ffd0b8', pos: [-6, 13, -5], tgt: [0, 0, 0], ang: 0.62, dome: 0.6, dc: '#ff9aa6', rim: 0.4, rc: '#ff8a96', rp: [0, 5, -12], bg: '#2a040a' },
      { t: 10.9, key: 1.9, kc: '#ffd0b8', pos: [-6, 13, -5], tgt: [0, 0, 0], ang: 0.62, dome: 0.6, dc: '#ff9aa6', rim: 0.4, rc: '#ff8a96', rp: [0, 5, -12], bg: '#2a040a' },
      { t: 11.2, key: 2.0, kc: '#ffe9d2', pos: [-5, 12, 4.5], tgt: [0, 0, 0], ang: 0.45, dome: 0.5, dc: '#ff9fae', rim: 1.6, rc: '#ff8f7a', rp: [5, 5, -9], bg: '#2a040a' },
      { t: 13.45, key: 2.0, kc: '#ffe9d2', pos: [-5, 12, 4.5], tgt: [0, 0, 0], ang: 0.45, dome: 0.5, dc: '#ff9fae', rim: 1.6, rc: '#ff8f7a', rp: [5, 5, -9], bg: '#2a040a' },
      { t: 13.85, key: 1.5, kc: '#f3eaff', pos: [-6, 12, 6], tgt: [0, 0, 0.5], ang: 0.55, dome: 0.5, dc: '#dccdff', rim: 2.4, rc: '#c9b8ff', rp: [4, 7, -9], bg: '#0d0820' },
      { t: 15.5, key: 1.5, kc: '#f3eaff', pos: [-6, 12, 6], tgt: [0, 0, 0.5], ang: 0.55, dome: 0.5, dc: '#dccdff', rim: 2.4, rc: '#c9b8ff', rp: [4, 7, -9], bg: '#0d0820' },
      { t: 16.0, key: 3.4, kc: '#ffe2bd', pos: [-5.5, 14, 9], tgt: [0, 0, 0.6], ang: 0.5, dome: 0.7, dc: '#b6c8ff', rim: 2.0, rc: '#8fb2ff', rp: [5, 6, -9], bg: '#04060c' },
      { t: 21, key: 3.4, kc: '#ffe2bd', pos: [-5.5, 14, 9], tgt: [0, 0, 0.6], ang: 0.5, dome: 0.7, dc: '#b6c8ff', rim: 2.0, rc: '#8fb2ff', rp: [5, 6, -9], bg: '#04060c' },
    ];
    let i = 0; while (i < K.length - 2 && t >= K[i + 1].t) i++; const a = K[i], b = K[i + 1], k = smooth(seg(t, a.t, b.t)), n = (q) => lerp(a[q], b[q], k), v = (q) => a[q].map((x, h) => lerp(x, b[q][h], k));
    const kp = v('pos'), kt = v('tgt'), ja = 2 * Math.PI * j.lamp[1], jr = 1.1 * Math.sqrt(j.lamp[0]);
    S.key.color.copy(mix(a.kc, b.kc, k)); S.key.intensity = n('key') * 1.35; S.key.position.set(kp[0] + jr * Math.cos(ja), kp[1] + 0.2 * jr, kp[2] + jr * Math.sin(ja)); S.key.target.position.set(...kt); S.key.angle = n('ang');
    // ciel : une direction par échantillon → occlusion ambiante
    const el = 0.28 + 0.72 * j.dome[0], az = 2 * Math.PI * j.dome[1], cr = Math.sqrt(1 - el * el), c = S.cam(t).q; S.dome.target.position.set(c[0], 0, c[2]); S.dome.position.set(c[0] + 26 * cr * Math.cos(az), 26 * el, c[2] + 26 * cr * Math.sin(az)); S.dome.color.copy(mix(a.dc, b.dc, k)); S.dome.intensity = n('dome') * 1.9; S.amb.color.copy(S.dome.color).lerp(new THREE.Color('#ffffff'), 0.45); S.amb.intensity = n('dome') * (1.15 - 0.75 * window01(t, 2.8, 3.1, 4.4, 4.7));
    S.rim.color.copy(mix(a.rc, b.rc, k)); S.rim.intensity = n('rim'); S.rim.position.set(...v('rp')); const bg = mix(a.bg, b.bg, k); S.scene.background.copy(bg); S.scene.fog.color.copy(bg);
    const far = t < 1.4 || t > 15.6; S.scene.fog.near = far ? (t > 15.6 ? 24 : 9) : 18; S.scene.fog.far = far ? (t > 15.6 ? 46 : 26) : 50;

    // lampes d'effet : gyrophare, puis yeux de la chouette
    for (const l of [S.fx, S.fx2]) l.intensity = 0; S.beams[0].visible = S.beams[1].visible = false;
    if (t > T.alarm && t < 11.0) {
      const on = seg(t, T.alarm, T.alarm + 0.1) * (1 - seg(t, 10.8, 11.0)), an = (t - T.alarm) * 5.4;
      [S.fx, S.fx2].forEach((l, i2) => { const q = an + i2 * Math.PI; l.color.set('#ffb3a6'); l.intensity = 9 * on; l.angle = 0.36; l.position.set(0, 5.5, 0); l.target.position.set(Math.sin(q) * 7, 0, Math.cos(q) * 7); });
    }
    if (S.owlOn > 0 && S.fx.userData.from) [S.fx, S.fx2].forEach((l) => { const u = l.userData; l.color.set('#ffdb85'); l.intensity = 13 * S.owlOn; l.angle = 0.2; l.position.copy(u.from); l.target.position.copy(u.to); });
    // lueur des écrans
    const ph = window01(t, T.phones + 0.05, T.phones + 0.3, T.alarm + 0.1, T.alarm + 0.4); S.glowA.position.set(-2.5, 1.15, 0.6); S.glowA.color.set(t > T.reveal ? '#3dffa8' : '#9fc0ff'); S.glowA.intensity = ph * (2.2 + (t > T.reveal ? 4.5 + 7 * pulse(t, T.reveal, 0.5) : 0)); S.glowB.position.set(2.5, 1.15, 0.6); S.glowB.color.set('#9fc0ff'); S.glowB.intensity = ph * 3.2;
    if (t > T.alarm - 0.3 && t < T.alarm + 0.4) { S.glowA.color.set('#ff2348'); S.glowB.color.set('#ff2348'); }
    for (const l of [S.fx, S.fx2, S.rim, S.glowA, S.glowB]) l.visible = l.intensity > 0.001;
    void blend; void outQuint; void PHONE;
  }
}
