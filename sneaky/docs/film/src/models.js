// Personnages et accessoires, modélisés en code (aucun fichier 3D).
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import LET from './letters.json';
import { rng } from './util.js';

const V = (x, y) => new THREE.Vector2(x, y);
const std = (color, roughness = 0.5, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
const mesh = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; };
const ell = (rx, ry, rz, mat, seg = 40) => { const m = mesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), mat); m.scale.set(rx, ry, rz); return m; };

/** Pelage : coques successives dont les brins s'amincissent. La géométrie porte ses couleurs par sommet. */
function fur(geo, { shells = 16, len = 0.12, density = [230, 110], droop = 0.35, seed = 1 } = {}) {
  const base = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); base.castShadow = base.receiveShadow = true;
  base.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.42;'); };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const u = { uLen: { value: len }, uDens: { value: new THREE.Vector2(...density) }, uDroop: { value: droop }, uN: { value: shells }, uSeed: { value: seed } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLen,uDroop,uN; varying float vS; varying vec2 vF;')
      .replace('#include <begin_vertex>', `vS=(float(gl_InstanceID)+1.)/uN; vF=uv; vec3 fd=normalize(normal+vec3(0.,-uDroop*vS,0.)); vec3 transformed=position+fd*uLen*vS;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec2 uDens; uniform float uSeed; varying float vS; varying vec2 vF;
      vec3 fh(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+uSeed*.13); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 g=vF*uDens; vec2 c=floor(g); vec3 h=fh(c); vec2 o=fract(g)-.5-(h.xy-.5)*.5; float L=.45+.55*h.z; float rad=.62*(1.-vS/L); if(vS>L||length(o)>rad) discard;
        diffuseColor.rgb*=(.45+.85*vS)*(.82+.36*h.x); }`);
  };
  const inst = new THREE.InstancedMesh(geo, mat, shells);
  const I = new THREE.Matrix4(); for (let i = 0; i < shells; i++) inst.setMatrixAt(i, I);
  inst.receiveShadow = true; inst.castShadow = false; inst.frustumCulled = false;
  const g = new THREE.Group(); g.add(base, inst); g.userData.u = u;
  return g;
}
/** Colore les sommets d'une géométrie avec f(x,y,z) → THREE.Color. */
function paint(geo, f) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i), col); c.set([col.r, col.g, col.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}

// ---------- pion ----------
const PAWN_PTS = [V(0, 0), V(0.6, 0), V(0.64, 0.03), V(0.65, 0.12), V(0.61, 0.2), V(0.56, 0.23), V(0.56, 0.28), V(0.5, 0.36), V(0.36, 0.52), V(0.27, 0.74), V(0.225, 1.0), V(0.215, 1.16), V(0.25, 1.22), V(0.37, 1.25), V(0.395, 1.29), V(0.37, 1.335), V(0.26, 1.36)];
let pawnGeo;
export function makePawn(color) {
  if (!pawnGeo) {
    const pts = new THREE.SplineCurve(PAWN_PTS.slice(1)).getPoints(90);
    const cy = 1.72, r = 0.42, a0 = Math.asin((1.38 - cy) / r);
    for (let i = 0; i <= 40; i++) { const a = a0 + (Math.PI / 2 - a0) * (i / 40); pts.push(V(Math.max(0, Math.cos(a) * r), cy + Math.sin(a) * r)); }
    pts.unshift(V(0, 0));
    pawnGeo = new THREE.LatheGeometry(pts, 72);
  }
  const g = new THREE.Group();
  const m = mesh(pawnGeo, std(color, 0.28, { envMapIntensity: 1.1 }));
  g.add(m); g.userData.mat = m.material;
  return g;
}

// ---------- téléphone ----------
function rr(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI);
  return s;
}
export const PHONE = { w: 1.9, h: 3.95, d: 0.2 };
export function makePhone(tex) {
  const g = new THREE.Group(), { w, h, d } = PHONE;
  const body = mesh(new THREE.ExtrudeGeometry(rr(w - 0.06, h - 0.06, 0.29), { depth: d - 0.08, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4, curveSegments: 18 }), std('#1a2130', 0.62, { metalness: 0.4, envMapIntensity: 1 }));
  body.geometry.translate(0, 0, 0.04); body.geometry.rotateX(-Math.PI / 2);
  const glass = mesh(new THREE.ShapeGeometry(rr(w - 0.07, h - 0.07, 0.285), 18), std('#05070b', 0.75, { envMapIntensity: 0.35 }), false);
  glass.geometry.rotateX(-Math.PI / 2); glass.position.y = d + 0.003;
  const sw = w - 0.17, sh = h - 0.17;
  const sg = new THREE.ShapeGeometry(rr(sw, sh, 0.22), 18); const p = sg.attributes.position, uv = sg.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / sw + 0.5, p.getY(i) / sh + 0.5);
  sg.rotateX(-Math.PI / 2);
  const screen = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: tex })); screen.position.y = d + 0.008;
  g.add(body, glass, screen); g.userData = { screen: screen.material };
  return g;
}

// ---------- lettres du logo ----------
export const WORD_W = 7.6;
export function makeLetters() {
  const k = WORD_W / LET.width, depth = 0.42, loader = new SVGLoader();
  return LET.glyphs.map((gl, i) => {
    const shapes = SVGLoader.createShapes(loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${gl.d}"/></svg>`).paths[0]);
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: depth / k, bevelEnabled: true, bevelSize: 3, bevelThickness: 5, bevelSegments: 4, curveSegments: 14 });
    const cx = (gl.x0 + gl.x1) / 2;
    geo.translate(-cx, 0, 0); geo.scale(k, -k, k);
    const idx = geo.index; const pos = geo.attributes.position;
    if (!idx) for (const name of ['position', 'normal', 'uv']) { // inversion de l'enroulement après le miroir
      const a = geo.attributes[name], s = a.itemSize, arr = a.array;
      for (let t = 0; t < pos.count; t += 3) for (let c = 0; c < s; c++) { const p1 = (t + 1) * s + c, p2 = (t + 2) * s + c, v = arr[p1]; arr[p1] = arr[p2]; arr[p2] = v; }
    }
    geo.computeVertexNormals();
    const red = i >= 4;
    const face = std(red ? '#ff2348' : '#f3f1ea', 0.38, { envMapIntensity: 0.8 });
    const side = std(red ? '#b3122f' : '#c9c4b6', 0.5, { envMapIntensity: 0.6 });
    const m = new THREE.Mesh(geo, [face, side]); m.castShadow = m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); g.position.x = cx * k - WORD_W / 2; g.userData = { x: cx * k - WORD_W / 2, h: LET.cap * k, depth };
    return g;
  });
}

// ---------- la taupe ----------
const FUR = new THREE.Color('#6b4f42'), FUR_L = new THREE.Color('#a78a78');
export function makeMole() {
  const g = new THREE.Group(), head = new THREE.Group(); g.add(head);
  // Corps : tête en ogive prolongée par un buste
  const prof = [];
  for (let i = 0; i <= 44; i++) { const y = -2.4 + (4.2 * i) / 44; const r = y < 0 ? 1.0 + 0.16 * Math.sin(Math.min(1, -y / 1.6) * Math.PI * 0.6) : Math.sqrt(Math.max(0, 1 - (y / 1.8) ** 2.35)); prof.push(V(Math.max(r, 0.001), y)); }
  const bodyGeo = new THREE.LatheGeometry(prof, 64, -Math.PI);
  bodyGeo.scale(1, 1, 0.9);
  paint(bodyGeo, (x, y, z, c) => { const k = Math.max(0, 1 - ((x / 0.62) ** 2 + ((y + 0.9) / 1.0) ** 2)) * (z > 0 ? 1 : 0); c.copy(FUR).lerp(FUR_L, Math.min(1, k * 1.4) * 0.7); });
  const body = fur(bodyGeo, { shells: 16, len: 0.15, density: [250, 120], droop: 0.5 });
  head.add(body);
  const muzGeo = new THREE.SphereGeometry(1, 48, 32); muzGeo.scale(0.54, 0.43, 0.6);
  paint(muzGeo, (x, y, z, c) => c.copy(FUR_L).lerp(FUR, Math.max(0, -z) * 0.8));
  const muz = fur(muzGeo, { shells: 12, len: 0.07, density: [190, 80], droop: 0.25, seed: 3 }); muz.position.set(0, 0.6, 0.72); muz.rotation.x = 0.08; head.add(muz);
  // Truffe
  const pink = std('#ff6f8d', 0.3, { envMapIntensity: 1 });
  const nose = new THREE.Group(); nose.add(ell(0.31, 0.225, 0.2, pink));
  for (const s of [-1, 1]) { const n = ell(0.055, 0.042, 0.03, std('#6d1f30', 0.6), 16); n.position.set(s * 0.115, -0.05, 0.175); nose.add(n); }
  nose.position.set(0, 0.76, 1.34); head.add(nose);
  // Sourire en coin
  const smile = new THREE.CatmullRomCurve3([[-0.2, 0.5, 1.3], [-0.08, 0.44, 1.37], [0.08, 0.435, 1.37], [0.2, 0.49, 1.32], [0.27, 0.56, 1.24]].map((p) => new THREE.Vector3(...p)));
  head.add(mesh(new THREE.TubeGeometry(smile, 24, 0.022, 8), std('#2a1512', 0.7), false));
  // Moustaches
  const wm = std('#d9c8bd', 0.6);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * 0.4, 0.62 - i * 0.07, 1.08), new THREE.Vector3(s * 0.75, 0.66 - i * 0.1, 1.16), new THREE.Vector3(s * 1.12, 0.6 - i * 0.17, 1.0));
    head.add(mesh(new THREE.TubeGeometry(c, 14, 0.009, 5), wm, false));
  }
  // Lunettes
  const gl = new THREE.Group(), lensMat = std('#2b3448', 0.1, { metalness: 1, envMapIntensity: 1.6 }), glints = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); // tracé du logo, coin intérieur côté nez
    const X = (x) => s * x;
    sh.moveTo(X(-0.35), 0.22); sh.lineTo(X(0.35), 0.22); sh.lineTo(X(0.35), 0.06); sh.quadraticCurveTo(X(0.34), -0.24, X(-0.03), -0.24); sh.quadraticCurveTo(X(-0.33), -0.24, X(-0.35), 0.06); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 5, curveSegments: 20 });
    const L = mesh(geo, lensMat); const lg = new THREE.Group(); lg.add(L);
    const gm = new THREE.MeshBasicMaterial({ color: s > 0 ? '#3DFFA8' : '#ffffff', transparent: true });
    const gs = new THREE.PlaneGeometry(0.055, 0.3); const gq = new THREE.Mesh(gs, gm); gq.rotation.z = -0.6; gq.position.set(-0.1, 0, 0.092); lg.add(gq);
    const gq2 = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 0.24), gm); gq2.rotation.z = -0.6; gq2.position.set(0.0, 0, 0.092); lg.add(gq2);
    glints.push(gm);
    lg.position.set(s * 0.42, 1.2, 0.84); lg.rotation.set(-0.12, s * 0.3, 0); gl.add(lg);
    const arm = mesh(new THREE.BoxGeometry(0.05, 0.08, 1.0), lensMat); arm.position.set(s * 0.86, 1.3, 0.3); arm.rotation.y = s * -0.12; gl.add(arm);
  }
  const br = mesh(new THREE.BoxGeometry(0.2, 0.08, 0.07), lensMat); br.position.set(0, 1.3, 0.94); gl.add(br);
  head.add(gl);
  // Chapeau : bord, calotte pincée, ruban ambre
  const hat = new THREE.Group(), felt = std('#2f3d5e', 0.9, { envMapIntensity: 0.5, side: THREE.DoubleSide });
  const brim = new THREE.LatheGeometry([V(0.5, 0), V(0.8, -0.02), V(1.02, 0.02), V(1.14, 0.09), V(1.16, 0.13), V(1.12, 0.14), V(1.0, 0.075), V(0.8, 0.04), V(0.5, 0.06)], 80);
  { const p = brim.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) + 0.1 * x * x - 0.13 * Math.max(0, z) ** 2); } brim.computeVertexNormals(); }
  hat.add(mesh(brim, felt));
  const cg = new THREE.LatheGeometry(new THREE.SplineCurve([V(0.76, 0), V(0.72, 0.25), V(0.67, 0.5), V(0.61, 0.66), V(0.5, 0.75), V(0.28, 0.79), V(0.001, 0.8)]).getPoints(40), 80);
  { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.max(0, (y - 0.35) / 0.45); const dent = 0.24 * Math.exp(-((x / 0.2) ** 2)) * k * k; const pinch = 1 - 0.28 * k * Math.exp(-(((z - 0.45) / 0.35) ** 2)); p.setXYZ(i, x * pinch, y - dent, z); } cg.computeVertexNormals(); }
  hat.add(mesh(cg, felt));
  const band = new THREE.LatheGeometry([V(0.77, 0.02), V(0.785, 0.05), V(0.765, 0.2), V(0.74, 0.235)], 80); hat.add(mesh(band, std('#ffb02e', 0.55, { side: THREE.DoubleSide })));
  hat.scale.set(1, 1, 0.95); hat.position.set(0, 1.5, -0.02); hat.rotation.set(-0.06, 0, 0.1);
  head.add(hat);
  // Pattes
  const paw = () => {
    const p = new THREE.Group(), skin = std('#f0a892', 0.5), claw = std('#fff1e4', 0.35);
    p.add(ell(0.34, 0.17, 0.26, skin, 28));
    for (let i = -1.5; i <= 1.5; i++) {
      const f = ell(0.085, 0.085, 0.19, skin, 18); f.position.set(i * 0.165, 0.0, 0.24 - Math.abs(i) * 0.03); p.add(f);
      const c = mesh(new THREE.ConeGeometry(0.05, 0.2, 12), claw); c.rotation.x = Math.PI / 2 + 0.5; c.position.set(i * 0.17, -0.04, 0.46 - Math.abs(i) * 0.03); p.add(c);
    }
    return p;
  };
  const pawL = paw(), pawR = paw(); g.add(pawL, pawR);
  g.userData = { head, hat, nose, pawL, pawR, glints, glasses: gl };
  return g;
}

// ---------- la chouette ----------
export function makeOwl() {
  const g = new THREE.Group(), C = new THREE.Color('#7a5cf0'), CL = new THREE.Color('#d9c9ff'), CD = new THREE.Color('#4a32b0');
  const prof = []; for (let i = 0; i <= 44; i++) { const k = i / 44, y = 2.35 * k; const r = 0.92 * Math.sin(Math.PI * Math.min(1, k * 0.93 + 0.07)) ** 0.62 * (1 - 0.1 * k); prof.push(V(Math.max(0.001, r), y)); }
  const bg = new THREE.LatheGeometry(prof, 64, -Math.PI); bg.scale(1, 1, 0.88);
  paint(bg, (x, y, z, c) => {
    c.copy(C); const e = (x / 0.56) ** 2 + ((y - 0.72) / 0.62) ** 2;
    if (z > 0 && e < 1) { const row = Math.sin(y * 17 + Math.cos(x * 15) * 1.1); c.copy(CL).lerp(C, row > 0.35 ? 0.55 : 0.05); }
    if (y > 1.0) for (const s of [-1, 1]) { const d = Math.hypot(x - s * 0.38, y - 1.55); if (z > 0 && d < 0.56) c.lerp(CL, 0.75); }
  });
  g.add(fur(bg, { shells: 12, len: 0.11, density: [120, 62], droop: 0.8, seed: 5 }));
  // Yeux : sphère peinte par bandes (pupille, iris, cornée)
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 512; const x = cv.getContext('2d');
  const grd = x.createLinearGradient(0, 0, 0, 512);
  [[0, '#050308'], [0.135, '#050308'], [0.145, '#ff9a1f'], [0.2, '#ffc64a'], [0.262, '#ffdf7a'], [0.272, '#fff9ea'], [1, '#fff9ea']].forEach(([o, c]) => grd.addColorStop(o, c));
  x.fillStyle = grd; x.fillRect(0, 0, 4, 512);
  const et = new THREE.CanvasTexture(cv); et.colorSpace = THREE.SRGBColorSpace;
  const eyes = [], lidMat = std('#5b3fd0', 0.75);
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    const bg2 = new THREE.SphereGeometry(0.4, 48, 48); bg2.rotateX(Math.PI / 2);
    const bm = new THREE.MeshStandardMaterial({ map: et, roughness: 0.08, emissive: '#ffffff', emissiveMap: et, emissiveIntensity: 0, envMapIntensity: 1.4 });
    const ball = mesh(bg2, bm);
    const lidG = new THREE.SphereGeometry(0.44, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    const up = mesh(lidG, lidMat), lo = mesh(lidG, lidMat);
    const ring = mesh(new THREE.TorusGeometry(0.44, 0.055, 14, 48), std('#4a32b0', 0.8));
    ring.position.z = 0.02;
    e.add(ball, up, lo, ring); e.position.set(s * 0.41, 1.55, 0.62); e.rotation.y = s * 0.16; g.add(e);
    eyes.push({ ball, up, lo, mat: bm, group: e });
  }
  const beakM = std('#ffab2e', 0.35); const beak = mesh(new THREE.ConeGeometry(0.15, 0.42, 20), beakM); beak.rotation.x = Math.PI - 0.35; beak.scale.z = 0.8; beak.position.set(0, 1.26, 0.98); g.add(beak);
  for (const s of [-1, 1]) {
    const t = mesh(new THREE.ConeGeometry(0.2, 0.62, 18), std('#4a32b0', 0.85)); t.position.set(s * 0.55, 2.28, 0.12); t.rotation.set(-0.1, 0, s * -0.42); t.scale.z = 0.6; g.add(t);
    for (let i = -1; i <= 1; i++) { const f = ell(0.075, 0.07, 0.17, beakM, 14); f.position.set(s * 0.32 + i * 0.13, 0.03, 0.62); g.add(f); }
  }
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(), wg = new THREE.SphereGeometry(1, 48, 32); wg.scale(0.17, 0.82, 0.5); wg.translate(0, -0.62, 0);
    paint(wg, (px, py, pz, c) => c.copy(CD).lerp(C, 0.5 + 0.5 * Math.sin(py * 14 + Math.cos(pz * 10))));
    w.add(fur(wg, { shells: 8, len: 0.07, density: [90, 60], droop: 0.8, seed: 8 })); w.position.set(s * 0.8, 1.42, -0.02); w.rotation.z = s * 0.14; g.add(w); return w;
  });
  g.userData = { eyes, wings, beak };
  return g;
}

// ---------- jetons de vote ----------
export function makeChip(topTex) {
  const g = new THREE.Group(), c = std('#f4ead2', 0.45), r = std('#15120e', 0.5);
  const top = std('#ffffff', 0.45, { map: topTex });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 48), [c, top, top]); m.castShadow = m.receiveShadow = true; g.add(m);
  for (let i = 0; i < 8; i++) { const b = mesh(new THREE.BoxGeometry(0.03, 0.124, 0.16), r); const a = (i / 8) * Math.PI * 2; b.position.set(Math.cos(a) * 0.49, 0, Math.sin(a) * 0.49); b.rotation.y = -a; g.add(b); }
  return g;
}

// ---------- éclats et lambeaux de nappe ----------
export class Debris {
  constructor(n = 150, seed = 11) {
    const R = rng(seed); this.n = n;
    const geo = new THREE.IcosahedronGeometry(1, 0); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 1.1, p.getY(i) * 0.75, p.getZ(i));
    this.mesh = new THREE.InstancedMesh(geo, std('#ffffff', 0.95, { flatShading: true }), n);
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    const cols = ['#5a3b28', '#7a5236', '#3a2518', '#8a6242'].map((c) => new THREE.Color(c));
    this.d = Array.from({ length: n }, (_, i) => { this.mesh.setColorAt(i, cols[(R() * 4) | 0]); const a = R() * Math.PI * 2, sp = 1.2 + R() ** 1.5 * 5.2; return { a, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 4 + R() * 8.5, s: 0.03 + R() ** 2.4 * 0.17, r0: R() * 0.7, ax: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), w: (R() - 0.5) * 26 }; });
  }
  update(tau, x, z, life = 2.2) {
    this.mesh.visible = tau > 0 && tau < life; if (!this.mesh.visible) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), G = 19, s0 = 1 - Math.max(0, (tau - life + 0.3) / 0.3);
    this.d.forEach((o, i) => {
      const drag = (1 - Math.exp(-1.1 * tau)) / 1.1; let y = o.vy * tau - 0.5 * G * tau * tau; const land = (2 * o.vy) / G; let tt = drag;
      if (tau > land) { y = 0.03 + Math.abs(Math.sin((tau - land) * 9)) * 0.25 * Math.exp(-6 * (tau - land)); tt = (1 - Math.exp(-1.1 * land)) / 1.1 + 0.12 * (1 - Math.exp(-5 * (tau - land))); }
      q.setFromAxisAngle(o.ax, o.w * Math.min(tau, land + 0.1));
      m.compose(new THREE.Vector3(x + Math.cos(o.a) * o.r0 + o.vx * tt, y + o.s * 0.5, z + Math.sin(o.a) * o.r0 + o.vz * tt), q, new THREE.Vector3(o.s, o.s, o.s).multiplyScalar(s0)); this.mesh.setMatrixAt(i, m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** Lambeaux triangulaires autour du trou : angle 0 = fermé, 1 = grand ouvert. */
export function makeFlaps(n = 11, r = 1.25) {
  const g = new THREE.Group(), mat = std('#ff3b5c', 0.95, { side: THREE.DoubleSide, envMapIntensity: 0.35 }), R = rng(4), piv = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, da = ((Math.PI * 2) / n) * 0.52, L = r * (0.8 + 0.25 * R()), rows = 8, pos = [], idx = [];
    for (let j = 0; j <= rows; j++) { const k = j / rows, half = Math.tan(da) * r * (1 - k) ** 0.8; const curl = 0.35 * k * k; for (const s of [-1, 0, 1]) pos.push(s * half + (R() - 0.5) * 0.03, curl * L * 0.6, -k * L); }
    for (let j = 0; j < rows; j++) for (let s = 0; s < 2; s++) { const a = j * 3 + s; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = mesh(geo, mat), h = new THREE.Group(), o = new THREE.Group(); h.add(m); h.position.z = r; o.add(h); o.rotation.y = a0; g.add(o); piv.push({ h, k: 0.85 + 0.3 * R() });
  }
  g.userData = { mat, open: (k) => piv.forEach((p) => { p.h.rotation.x = k * 2.25 * p.k; }) };
  return g;
}
