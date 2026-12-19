// Végétation instanciée : arbres à boules de feuillage facettées, sapins,
// buissons, herbes et fleurs. Rangée par cases pour que la caméra n'affiche
// que ce qui est visible.
import * as THREE from 'three';
import { hash3, mulberry32 } from './util.js';

const CELL = 70;

// Boule de feuillage bosselée, aux normales arrondies pour un rendu doux.
function jitteredBlob(detail, seed, amt) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = hash3(Math.round(x * 1000) + seed, Math.round(y * 1000), Math.round(z * 1000));
    const s = 1 + (h - 0.5) * amt;
    p.setXYZ(i, x * s, y * s * 0.92, z * s);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, (y / l) * 0.85 + 0.15, z / l);
  }
  return g;
}

function tuftGeo() {
  const pts = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + 0.3;
    const cx = Math.cos(a) * 0.12, cz = Math.sin(a) * 0.12;
    const tx = Math.cos(a + 1.2) * 0.06, tz = Math.sin(a + 1.2) * 0.06;
    pts.push(-cx, 0, -cz, cx, 0, cz, tx, 0.5 + i * 0.08, tz);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  // normales vers le ciel : les touffes prennent la même lumière que le sol
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pts.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

class Inst {
  // opts.lo : géométrie simplifiée affichée pour les cases lointaines.
  constructor(geo, mat, opts = {}) {
    this.geo = geo;
    this.mat = mat;
    this.opts = opts;
    this.cells = new Map();
  }
  add(m, color) {
    const e = m.elements;
    const k = Math.floor(e[12] / CELL) + ',' + Math.floor(e[14] / CELL);
    let c = this.cells.get(k);
    if (!c) this.cells.set(k, (c = []));
    c.push([m.clone(), color]);
  }
  make(geo, list) {
    const im = new THREE.InstancedMesh(geo, this.mat, list.length);
    list.forEach(([m, col], i) => {
      im.setMatrixAt(i, m);
      im.setColorAt(i, col);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    im.castShadow = !!this.opts.cast;
    im.receiveShadow = this.opts.receive !== false;
    return im;
  }
  build(group, lods) {
    for (const list of this.cells.values()) {
      const hi = this.make(this.geo, list);
      group.add(hi);
      if (!this.opts.lo) continue;
      const lo = this.make(this.opts.lo, list);
      lo.receiveShadow = false;
      lo.visible = false;
      group.add(lo);
      lods.push({ hi, lo, c: hi.boundingSphere.center, r: hi.boundingSphere.radius });
    }
  }
}

const PAL = {
  yellow: ['#b9d84a', '#a8cf45', '#c6df5a', '#9fca42', '#b2d64f'],
  green: ['#6cc04a', '#5bb243', '#7bcb52', '#52a83d', '#66bb47'],
  forest: ['#4f9a45', '#46903f', '#58a54b', '#62a845', '#93c24c'],
  autumn: ['#e8b03f', '#efc24d', '#d99a36'],
  pine: ['#2f8a5a', '#3a9663', '#287c50'],
  bush: ['#5fb944', '#52a83e', '#73c650'],
};
const TRUNK = ['#7a5238', '#86603f', '#9a8b78', '#81684f'];

export class Vegetation {
  constructor() {
    this.rnd = mulberry32(99);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
    this.blobs = [0, 1, 2].map((i) => new Inst(jitteredBlob(1, i * 7919, 0.38), mat, { cast: true, lo: jitteredBlob(0, i * 7919, 0.3) }));
    this.loBlobs = new Inst(jitteredBlob(0, 31, 0.3), mat, { cast: false });
    this.trunks = new Inst(new THREE.CylinderGeometry(0.62, 1, 1, 6).translate(0, 0.5, 0), mat, { cast: true });
    this.cones = new Inst(new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0), mat, { cast: true });
    this.tufts = new Inst(tuftGeo(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), { cast: false });
    this.flowers = new Inst(new THREE.IcosahedronGeometry(0.11, 0), mat, { cast: false });
    this.stones = new Inst(jitteredBlob(0, 3, 0.3), mat, { cast: false });
    this.trunkColliders = [];
    this.lods = [];
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._c = new THREE.Color();
  }
  mat(x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    this._e.set(rx, ry, rz, 'YXZ');
    this._q.setFromEuler(this._e);
    return this._m.compose(new THREE.Vector3(x, y, z), this._q, new THREE.Vector3(sx, sy, sz));
  }
  pick(arr) {
    return arr[Math.floor(this.rnd() * arr.length)];
  }
  color(hex, v = 0.08) {
    return new THREE.Color(hex).multiplyScalar(1 + (this.rnd() - 0.5) * v);
  }
  blob(x, y, z, s, hex, sy = 1, lo = false) {
    const b = lo ? this.loBlobs : this.blobs[Math.floor(this.rnd() * 3)];
    b.add(this.mat(x, y, z, s, s * sy, s, 0, this.rnd() * 6.28, 0), this.color(hex));
  }
  trunk(x, y, z, r, h, hex, rx = 0, rz = 0) {
    this.trunks.add(this.mat(x, y, z, r, h, r, rx, this.rnd() * 6.28, rz), this.color(hex, 0.1));
  }

  // Arbre "boule" : tronc + branches + couronne de grosses facettes.
  round(x, y, z, s = 1, pal = 'green') {
    const R = this.rnd;
    const th = (2.6 + R() * 1.2) * s;
    this.trunk(x, y - 0.3, z, 0.34 * s, th + 0.6, '#6a4a33');
    for (let i = 0; i < 3; i++) {
      const a = R() * 6.28;
      this.trunk(x, y + th * 0.75, z, 0.14 * s, 2.0 * s, '#6a4a33', Math.cos(a) * 0.9, Math.sin(a) * 0.9);
    }
    const cy = y + th + 1.6 * s;
    const n = 9 + Math.floor(R() * 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + R(), rr = (1.2 + R() * 1.4) * s;
      const yy = cy + (R() - 0.35) * 2.2 * s;
      this.blob(x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr, (1.1 + R() * 0.6) * s, this.pick(PAL[pal]));
    }
    this.blob(x, cy + 1.4 * s, z, 1.5 * s, this.pick(PAL[pal]));
    this.trunkColliders.push([x, z, 0.45 * s]);
  }
  // Grand arbre de forêt : long tronc gris, couronne haute.
  tall(x, y, z, s = 1, pal = 'yellow', lo = false) {
    const R = this.rnd;
    const th = (5 + R() * 4) * s;
    this.trunk(x, y - 0.3, z, 0.3 * s, th + 0.3, this.pick(TRUNK));
    const n = lo ? 3 : 4 + Math.floor(R() * 4);
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, rr = R() * 1.6 * s;
      this.blob(x + Math.cos(a) * rr, y + th + (R() - 0.2) * 2.5 * s, z + Math.sin(a) * rr, (1.2 + R() * 0.8) * s * (lo ? 1.25 : 1), this.pick(PAL[pal]), 1, lo);
    }
    this.trunkColliders.push([x, z, 0.4 * s]);
  }
  pine(x, y, z, s = 1) {
    const R = this.rnd;
    this.trunk(x, y - 0.2, z, 0.22 * s, 1.6 * s, '#5e4330');
    const c = this.pick(PAL.pine);
    for (let i = 0; i < 3; i++) {
      const r = (2.0 - i * 0.5) * s, h = (2.6 - i * 0.3) * s;
      this.cones.add(this.mat(x, y + (1.2 + i * 1.5) * s, z, r, h, r, 0, R() * 6, 0), this.color(c));
    }
    this.trunkColliders.push([x, z, 0.35 * s]);
  }
  bush(x, y, z, s = 1, pal = 'bush') {
    const R = this.rnd;
    const n = 2 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, rr = R() * 0.6 * s;
      this.blob(x + Math.cos(a) * rr, y + 0.35 * s, z + Math.sin(a) * rr, (0.55 + R() * 0.35) * s, this.pick(PAL[pal]), 0.85);
    }
  }
  tuft(x, y, z) {
    const s = 0.6 + this.rnd() * 0.9;
    this.tufts.add(this.mat(x, y - 0.02, z, s, s * (0.8 + this.rnd() * 0.6), s, 0, this.rnd() * 6, 0), this.color(this.rnd() < 0.5 ? '#7fae45' : '#9cc657', 0.2));
  }
  flower(x, y, z, hex) {
    this.flowers.add(this.mat(x, y + 0.22, z, 1, 0.8, 1, 0, this.rnd() * 6, 0), this.color(hex, 0.1));
    this.tufts.add(this.mat(x, y - 0.02, z, 0.45, 0.45, 0.45, 0, this.rnd() * 6, 0), this.color('#6f9f3f', 0.1));
  }
  stone(x, y, z, s, hex = '#e9e3d3', flat = 0.25) {
    this.stones.add(this.mat(x, y, z, s, s * flat, s * 0.85, 0, this.rnd() * 6, 0), this.color(hex, 0.12));
  }
  build() {
    const g = new THREE.Group();
    g.name = 'vegetation';
    for (const it of [...this.blobs, this.loBlobs, this.trunks, this.cones, this.tufts, this.flowers, this.stones]) it.build(g, this.lods);
    return g;
  }
  // Feuillage détaillé près de la caméra, version 4x plus légère au loin.
  updateLod(cam, near = 42) {
    for (const l of this.lods) {
      const far = l.c.distanceTo(cam) - l.r > near;
      l.hi.visible = !far;
      l.lo.visible = far;
    }
  }
}
