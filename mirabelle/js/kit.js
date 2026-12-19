// Fabrication de géométrie low-poly : on empile des formes simples,
// chacune avec sa couleur, puis on fusionne tout en quelques gros maillages
// (un par case de 64 m) pour garder très peu d'appels de dessin.
import * as THREE from 'three';
import { mulberry32 } from './util.js';

const cache = new Map();
// Chaque forme est gardée avec ses normales : lissées pour les formes rondes
// (rendu doux), absentes pour les formes à facettes (calculées à l'ajout).
function entryOf(geo, radial) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position.array;
  let n = null;
  if (radial) {
    n = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) {
      const l = Math.hypot(p[i], p[i + 1], p[i + 2]) || 1;
      n[i] = p[i] / l; n[i + 1] = p[i + 1] / l; n[i + 2] = p[i + 2] / l;
    }
  } else if (g.attributes.normal) n = g.attributes.normal.array;
  return { p, n };
}
function unit(key, make, radial = false) {
  let e = cache.get(key);
  if (!e) {
    e = entryOf(make(), radial);
    cache.set(key, e);
  }
  return e;
}

function prismGeo() {
  // Toit à deux pans : section triangulaire largeur 1, hauteur 1, profondeur 1, base à y=0.
  const A = [-0.5, 0, 0.5], B = [0.5, 0, 0.5], C = [0, 1, 0.5];
  const a = [-0.5, 0, -0.5], b = [0.5, 0, -0.5], c = [0, 1, -0.5];
  const tri = [A, B, C, b, a, c, B, b, c, B, c, C, a, A, C, a, C, c, a, b, B, a, B, A];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3));
  return g;
}

export const G = {
  box: () => unit('box', () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)),
  cboxc: () => unit('cbox', () => new THREE.BoxGeometry(1, 1, 1)),
  cyl: (rt = 1, rb = 1, seg = 8, open = false) =>
    unit(`cyl${rt}|${rb}|${seg}|${open}`, () => new THREE.CylinderGeometry(rt, rb, 1, seg, 1, open).translate(0, 0.5, 0)),
  cone: (seg = 8) => unit('cone' + seg, () => new THREE.ConeGeometry(1, 1, seg).translate(0, 0.5, 0)),
  ico: (d = 0) => unit('ico' + d, () => new THREE.IcosahedronGeometry(1, d), true),
  dode: () => unit('dode', () => { const g = new THREE.DodecahedronGeometry(1, 0); g.deleteAttribute('normal'); return g; }),
  sph: (w = 8, h = 6) => unit(`sph${w}|${h}`, () => new THREE.SphereGeometry(1, w, h)),
  hemi: (w = 10, h = 5) => unit(`hemi${w}|${h}`, () => new THREE.SphereGeometry(1, w, h, 0, Math.PI * 2, 0, Math.PI / 2)),
  torus: (r = 1, t = 0.3, rs = 6, ts = 12, arc = Math.PI * 2) =>
    unit(`tor${r}|${t}|${rs}|${ts}|${arc}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc)),
  prism: () => unit('prism', prismGeo),
  geo: (key, make, radial = false) => unit(key, make, radial),
};

const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _nm = new THREE.Matrix3();

export function compose(m, x, y, z, rx, ry, rz, sx, sy, sz) {
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(sx, sy, sz);
  return m.compose(_p, _q, _s);
}

export class Batch {
  constructor(cell = 64, seed = 7) {
    this.cell = cell;
    this.buckets = new Map();
    this.rnd = mulberry32(seed);
  }
  bucket(x, z) {
    const k = Math.floor(x / this.cell) + ',' + Math.floor(z / this.cell);
    let b = this.buckets.get(k);
    if (!b) {
      b = { p: [], c: [], n: [] };
      this.buckets.set(k, b);
    }
    return b;
  }
  // src : { p, n } (positions, normales ou null) ou un simple tableau de positions.
  add(src, m, color, jit = 0.04) {
    const pos = src.p || src, nrm = src.p ? src.n : null;
    const e = m.elements;
    const b = this.bucket(e[12], e[14]);
    _c.set(color);
    const r = _c.r, g = _c.g, bl = _c.b;
    const P = b.p, C = b.c, N = b.n;
    const ne = _nm.getNormalMatrix(m).elements;
    const t = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < pos.length; i += 9) {
      for (let k = 0; k < 9; k += 3) {
        const x = pos[i + k], y = pos[i + k + 1], z = pos[i + k + 2];
        t[k] = e[0] * x + e[4] * y + e[8] * z + e[12];
        t[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        t[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        P.push(t[k], t[k + 1], t[k + 2]);
      }
      // les formes à facettes gardent une très légère variation de teinte
      const f = nrm ? 1 : 1 + (this.rnd() - 0.5) * jit;
      for (let k = 0; k < 9; k += 3) C.push(r * f, g * f, bl * f);
      if (nrm) {
        for (let k = 0; k < 9; k += 3) {
          const x = nrm[i + k], y = nrm[i + k + 1], z = nrm[i + k + 2];
          let nx = ne[0] * x + ne[3] * y + ne[6] * z, ny = ne[1] * x + ne[4] * y + ne[7] * z, nz = ne[2] * x + ne[5] * y + ne[8] * z;
          const l = Math.hypot(nx, ny, nz) || 1;
          N.push(nx / l, ny / l, nz / l);
        }
      } else {
        const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2];
        const vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        N.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      }
    }
  }
  build(material, { cast = true, receive = true, name = 'batch' } = {}) {
    const group = new THREE.Group();
    group.name = name;
    for (const b of this.buckets.values()) {
      if (!b.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, material);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
    }
    this.buckets.clear();
    return group;
  }
}

// Kit : une pile de transformations + des primitives posées par leur base.
export class Kit {
  constructor(batch) {
    this.b = batch;
    this.stack = [new THREE.Matrix4()];
    this.jit = 0.04;
  }
  get m() {
    return this.stack[this.stack.length - 1];
  }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    compose(_m, x, y, z, rx, ry, rz, s, s, s);
    this.stack.push(this.m.clone().multiply(_m));
    return this;
  }
  pop() {
    this.stack.pop();
    return this;
  }
  part(pos, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    compose(_m, x, y, z, rx, ry, rz, sx, sy, sz);
    _m2.multiplyMatrices(this.m, _m);
    this.b.add(pos, _m2, color, this.jit);
    return this;
  }
  // Boîte posée sur sa base (y = bas).
  box(w, h, d, c, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    return this.part(G.box(), c, x, y, z, w, h, d, rx, ry, rz);
  }
  // Boîte centrée.
  cbox(w, h, d, c, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    return this.part(G.cboxc(), c, x, y, z, w, h, d, rx, ry, rz);
  }
  cyl(r, h, c, x = 0, y = 0, z = 0, seg = 8, rTop = null, rx = 0, ry = 0, rz = 0) {
    const ratio = rTop == null ? 1 : rTop / r;
    return this.part(G.cyl(+ratio.toFixed(3), 1, seg), c, x, y, z, r, h, r, rx, ry, rz);
  }
  cone(r, h, c, x = 0, y = 0, z = 0, seg = 8, ry = 0, rx = 0, rz = 0) {
    return this.part(G.cone(seg), c, x, y, z, r, h, r, rx, ry, rz);
  }
  ico(sx, sy, sz, c, x = 0, y = 0, z = 0, detail = 0, ry = 0, rx = 0, rz = 0) {
    return this.part(G.ico(detail), c, x, y, z, sx, sy, sz, rx, ry, rz);
  }
  sph(sx, sy, sz, c, x = 0, y = 0, z = 0, w = 8, h = 6, ry = 0, rx = 0, rz = 0) {
    return this.part(G.sph(w, h), c, x, y, z, sx, sy, sz, rx, ry, rz);
  }
  prism(w, h, d, c, x = 0, y = 0, z = 0, ry = 0) {
    return this.part(G.prism(), c, x, y, z, w, h, d, 0, ry, 0);
  }
  geo(pos, c, x = 0, y = 0, z = 0, s = 1, ry = 0, rx = 0, rz = 0) {
    return this.part(pos, c, x, y, z, s, s, s, rx, ry, rz);
  }
}

// Construit un petit maillage fusionné à part (personnages, objets à collecter).
export function buildMesh(fn, material) {
  const batch = new Batch(1e9, 3);
  const kit = new Kit(batch);
  fn(kit);
  const group = batch.build(material);
  const mesh = group.children[0];
  if (!mesh) return new THREE.Group();
  mesh.matrixAutoUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  return mesh;
}
