// Relief, sol coloré et hauteur exacte du sol sous n'importe quel point.
import * as THREE from 'three';
import {
  WORLD, POND, LAKE, WATER_Y, CORE_RECTS, CORE_CIRCLES, PADS, STREAM, ROADS, PATHS, PLAZA, CULDESAC, ROAD_W,
  HIGHWAYS, RAIL, ROUNDABOUTS, PAVED, FIELDS, HILLS, FOREST,
} from './layout.js';
import { smoothstep, lerp, fbm, gauss, polyDist, segDist, clamp } from './util.js';

function coreDist(x, z) {
  let d = Infinity;
  for (const [x0, z0, x1, z1] of CORE_RECTS) {
    const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
    if (dx > 40 || dz > 40) continue;
    d = Math.min(d, Math.hypot(dx, dz));
  }
  for (const [cx, cz, r] of CORE_CIRCLES) d = Math.min(d, Math.max(0, Math.hypot(x - cx, z - cz) - r));
  return d;
}
export const coreMask = (x, z) => 1 - smoothstep(0, 16, coreDist(x, z));

function blobDp(x, z, o, p) {
  const dx = x - o.x, dz = z - o.z;
  const a = Math.atan2(dz, dx);
  const rr = o.r * (1 + 0.13 * Math.sin(3 * a + p) + 0.07 * Math.sin(5 * a + 2 * p));
  return Math.hypot(dx, dz) / rr;
}
export const pondDp = (x, z) => blobDp(x, z, POND, 1);
export const lakeDp = (x, z) => blobDp(x, z, LAKE, 2.3);

// ---------- Routes de campagne : tracés arrondis et grille de recherche ----------
function roundPoly(pts, L = 24, closed = false, step = 4) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (!closed && (i === 0 || i === n - 1)) { out.push(p); continue; }
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ta = Math.min(L, la * 0.45), tb = Math.min(L, lb * 0.45);
    const s = [p[0] + ((a[0] - p[0]) * ta) / la, p[1] + ((a[1] - p[1]) * ta) / la];
    const e = [p[0] + ((b[0] - p[0]) * tb) / lb, p[1] + ((b[1] - p[1]) * tb) / lb];
    const m = Math.max(2, Math.ceil((ta + tb) / step));
    for (let j = 0; j <= m; j++) {
      const t = j / m, u = 1 - t;
      out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]);
    }
  }
  if (closed) out.push(out[0]);
  return out;
}
function nearestOn(pts, x, z) {
  let best = { d: Infinity, x: 0, z: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const r = segDist(x, z, ax, az, bx, bz);
    if (r.d < best.d) {
      const t = r.t ?? 0;
      best = { d: r.d, x: ax + (bx - ax) * t, z: az + (bz - az) * t };
    }
  }
  return best;
}

// Tracés finaux des routes de campagne : { name, w, pts }
export const ROUTES = (() => {
  const ring = HIGHWAYS.find((h) => h.closed);
  const ringPts = roundPoly(ring.pts, 34, true);
  const out = [{ name: ring.name, w: ring.w, pts: ringPts, ring: true }];
  for (const h of HIGHWAYS) {
    if (h === ring) continue;
    const pts = h.pts.map((p) => p.slice());
    for (const i of [0, pts.length - 1]) {
      const n = nearestOn(ringPts, pts[i][0], pts[i][1]);
      if (n.d < 15) pts[i] = [n.x, n.z];
    }
    out.push({ name: h.name, w: h.w, pts: roundPoly(pts, 18, false) });
  }
  return out;
})();

// Segments indexés sur une grille de 24 m : routes + voie ferrée.
const RCELL = 24;
const rgrid = new Map();
const SEGS = [];
function addSeg(ax, az, bx, bz, hw, kind) {
  const s = { ax, az, bx, bz, hw, kind };
  SEGS.push(s);
  const m = hw + 12;
  for (let gx = Math.floor((Math.min(ax, bx) - m) / RCELL); gx <= Math.floor((Math.max(ax, bx) + m) / RCELL); gx++)
    for (let gz = Math.floor((Math.min(az, bz) - m) / RCELL); gz <= Math.floor((Math.max(az, bz) + m) / RCELL); gz++) {
      const k = gx * 7919 + gz;
      let a = rgrid.get(k);
      if (!a) rgrid.set(k, (a = []));
      a.push(s);
    }
}
for (const r of ROUTES) for (let i = 0; i < r.pts.length - 1; i++) addSeg(r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1], r.w / 2, 'road');
addSeg(RAIL.x0 - 6, RAIL.z, RAIL.x1 + 6, RAIL.z, 2.6, 'rail');

const _near = { d: 0, x: 0, z: 0, hw: 0, kind: '' };
// Segment le plus proche (dans la grille), ou null.
function roadNear(x, z) {
  const a = rgrid.get(Math.floor(x / RCELL) * 7919 + Math.floor(z / RCELL));
  if (!a) return null;
  let best = Infinity, bs = null, bt = 0;
  for (const s of a) {
    const r = segDist(x, z, s.ax, s.az, s.bx, s.bz);
    const d = r.d - s.hw;
    if (d < best) { best = d; bs = s; bt = r.t ?? 0; }
  }
  if (!bs) return null;
  _near.d = best;
  _near.x = bs.ax + (bs.bx - bs.ax) * bt;
  _near.z = bs.az + (bs.bz - bs.az) * bt;
  _near.hw = bs.hw;
  _near.kind = bs.kind;
  return _near;
}
// Distance au bord de la route de campagne la plus proche (négatif = dessus).
export function routeEdgeDist(x, z) {
  const r = roadNear(x, z);
  return r && r.kind === 'road' ? r.d : Infinity;
}

function rawHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = (fbm(x * 0.018 + 3.1, z * 0.018 - 7.3, 3) - 0.5) * 3.2;
  h += (fbm(x * 0.006 - 11, z * 0.006 + 5, 2) - 0.45) * 7 * smoothstep(170, 260, r);
  h += smoothstep(455, 540, r) * (8 + 16 * fbm(x * 0.012 + 9, z * 0.012, 2));
  h += 6.5 * gauss(x + 100, z - 94, 30);
  h += 11 * gauss(x - 158, z + 10, 15);
  h += 1.8 * gauss(x - 120, z + 130, 30);
  for (const [hx, hz, hr, hh] of HILLS) {
    const dx = x - hx, dz = z - hz;
    if (dx * dx + dz * dz < 9 * hr * hr) h += hh * gauss(dx, dz, hr);
  }
  return h;
}

for (const p of PADS) if (p.h == null) p.h = lerp(rawHeight(p.x, p.z), 0, coreMask(p.x, p.z));

function baseHeight(x, z) {
  let h = lerp(rawHeight(x, z), 0, coreMask(x, z));
  for (const p of PADS) {
    const dx = x - p.x, dz = z - p.z, R = p.r + p.f;
    if (dx * dx + dz * dz > R * R) continue;
    const w = 1 - smoothstep(p.r, R, Math.hypot(dx, dz));
    if (w > 0) h = lerp(h, p.h, w);
  }
  return h;
}

export function streamDist(x, z) {
  if (x < 30 || x > 215 || z < -215 || z > -35) return 99;
  return polyDist(x, z, STREAM);
}

export function heightAt(x, z) {
  let h = baseHeight(x, z);
  const rn = roadNear(x, z);
  if (rn && rn.d < 9) {
    const w = 1 - smoothstep(1, 9, rn.d);
    if (w > 0) h = lerp(h, baseHeight(rn.x, rn.z), w);
  }
  const dp = pondDp(x, z);
  if (dp < 1.3) h -= 3.2 * (1 - smoothstep(0.5, 1.25, dp));
  const dl = lakeDp(x, z);
  if (dl < 1.3) h -= 3.4 * (1 - smoothstep(0.55, 1.22, dl));
  const ds = streamDist(x, z);
  if (ds < 6) h -= 1.6 * (1 - smoothstep(1.0, 4.5, ds));
  return h;
}

export function fieldAt(x, z) {
  for (const f of FIELDS) if (x >= f[0] && x <= f[2] && z >= f[1] && z <= f[3]) return f[4];
  return null;
}
export function isPaved(x, z) {
  for (const [x0, z0, x1, z1] of PAVED) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return true;
  return false;
}

export function forestDensity(x, z) {
  const r = Math.hypot(x, z);
  let d = 0.05 + 0.08 * fbm(x * 0.05, z * 0.05, 2);
  d = Math.max(d, 1 - smoothstep(36, 66, Math.hypot(x - 100, z + 108)));
  const dc = Math.hypot(x + 100, z + 98);
  d = Math.max(d, smoothstep(22, 28, dc) * (1 - smoothstep(46, 70, dc)));
  // la Grande Forêt
  const df = Math.hypot(x - FOREST.x, z - FOREST.z);
  d = Math.max(d, 1 - smoothstep(FOREST.r - 40, FOREST.r + 12, df));
  // bosquets dans la campagne
  if (r > 190) {
    const g = fbm(x * 0.011 + 40, z * 0.011 - 17, 2);
    d = Math.max(d, smoothstep(0.58, 0.7, g) * 0.8 * smoothstep(190, 250, r));
  }
  // lisière au bout du monde
  d = Math.max(d, smoothstep(440, 490, r));
  if (fieldAt(x, z)) return 0;
  if (lakeDp(x, z) < 1.45) d *= smoothstep(1.2, 1.45, lakeDp(x, z));
  return d * (1 - coreMask(x, z));
}

// --- Grille et interpolation exacte (mêmes triangles que le maillage affiché) ---
const N = WORLD.cells;
const S = WORLD.size / N;
const H0 = -WORLD.size / 2;
const H = new Float32Array((N + 1) * (N + 1));
for (let iz = 0; iz <= N; iz++)
  for (let ix = 0; ix <= N; ix++) H[iz * (N + 1) + ix] = heightAt(H0 + ix * S, H0 + iz * S);

export function groundAt(x, z) {
  const fx = (x - H0) / S, fz = (z - H0) / S;
  const ix = clamp(Math.floor(fx), 0, N - 1), iz = clamp(Math.floor(fz), 0, N - 1);
  const u = clamp(fx - ix, 0, 1), v = clamp(fz - iz, 0, 1);
  const ha = H[iz * (N + 1) + ix], hd = H[iz * (N + 1) + ix + 1];
  const hb = H[(iz + 1) * (N + 1) + ix], hc = H[(iz + 1) * (N + 1) + ix + 1];
  if (u + v <= 1) return ha + (hd - ha) * u + (hb - ha) * v;
  return hc + (hb - hc) * (1 - u) + (hd - hc) * (1 - v);
}

// Grille de hauteurs partagée avec le shader de l'herbe.
export const GRID = { N, S, H0, H };
export const isDeepWater = (x, z) => (pondDp(x, z) < 1.05 || lakeDp(x, z) < 1.05) && groundAt(x, z) < WATER_Y - 0.45;
export const inStream = (x, z) => streamDist(x, z) < 2.8;
export const inLakeWater = (x, z) => lakeDp(x, z) < 1.1 && groundAt(x, z) < WATER_Y - 0.05;

const PATH_BOX = PATHS.map((p) => {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of p.pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return [x0 - 4, z0 - 4, x1 + 4, z1 + 4];
});
function onRoad(x, z) {
  if (Math.abs(x) < 170 && Math.abs(z) < 75) {
    for (const r of ROADS) if (segDist(x, z, r.a[0], r.a[1], r.b[0], r.b[1]).d < ROAD_W / 2 + 2.2) return true;
    if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 1) return true;
    if (Math.hypot(x - CULDESAC.x, z - CULDESAC.z) < CULDESAC.r + 1) return true;
  }
  const rn = roadNear(x, z);
  if (rn && rn.d < 1.2) return true;
  for (const r of ROUNDABOUTS) if (Math.hypot(x - r.x, z - r.z) < r.r + 1.5) return true;
  return false;
}
function onPath(x, z) {
  for (let i = 0; i < PATHS.length; i++) {
    const b = PATH_BOX[i];
    if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
    if (polyDist(x, z, PATHS[i].pts) < PATHS[i].w / 2 + 0.6) return true;
  }
  return false;
}
export const isOpenGround = (x, z) => !onRoad(x, z) && !onPath(x, z) && !isPaved(x, z);

const GRASS = ['#86c443', '#93cc48', '#a0d34f', '#8bc845', '#a9d653', '#b8da5a'].map((c) => new THREE.Color(c));
const FOREST_C = ['#6aa83e', '#76b243', '#629f3a', '#80b847'].map((c) => new THREE.Color(c));
const DRY = new THREE.Color('#d8c463');
const WHEAT = new THREE.Color('#e2c35a');
const SOIL = new THREE.Color('#9a6e47');
const SAND = new THREE.Color('#ead7a0');
const MUD = new THREE.Color('#7f8c63');
const BED = new THREE.Color('#8f8a6c');
const GRAVEL = new THREE.Color('#b9ae95');

export function groundColor(x, z, y, out) {
  const n = fbm(x * 0.035 + 11, z * 0.035 - 4, 2);
  const t = clamp(n * 1.25 - 0.1, 0, 0.999) * (GRASS.length - 1);
  const i = Math.floor(t);
  out.copy(GRASS[i]).lerp(GRASS[Math.min(i + 1, GRASS.length - 1)], t - i);
  const fd = forestDensity(x, z);
  if (fd > 0.35) out.lerp(FOREST_C[Math.floor(fbm(x * 0.2, z * 0.2, 1) * FOREST_C.length * 0.999)], smoothstep(0.35, 0.8, fd));
  const r = Math.hypot(x, z);
  out.lerp(DRY, dryness(x, z) * 0.55);
  if (r > 250) out.lerp(DRY, 0.22 * smoothstep(250, 420, r) * fbm(x * 0.03, z * 0.03, 1));
  const f = fieldAt(x, z);
  if (f === 'wheat') out.copy(WHEAT);
  else if (f) out.copy(SOIL).multiplyScalar(0.92 + 0.16 * ((Math.floor(x / 3) & 1) ? 1 : 0));
  if (isPaved(x, z)) out.copy(GRAVEL);
  const dp = pondDp(x, z);
  if (dp < 1.25) {
    if (y < WATER_Y - 0.1) out.copy(MUD);
    else if (y < WATER_Y + 0.7) out.lerp(SAND, 0.85);
  }
  const dl = lakeDp(x, z);
  if (dl < 1.6) {
    if (y < WATER_Y - 0.1) out.copy(MUD).lerp(SAND, 0.3);
    else {
      // plage au nord du lac, berges herbeuses ailleurs
      const beach = smoothstep(0.2, 0.6, -(z - LAKE.z) / Math.hypot(x - LAKE.x, z - LAKE.z));
      out.lerp(SAND, (1 - smoothstep(1.08, 1.4 + beach * 0.15, dl)) * (0.5 + beach * 0.5));
    }
  }
  const sd = streamDist(x, z);
  if (sd < 4) out.lerp(BED, 1 - smoothstep(2, 4, sd));
  out.multiplyScalar(0.96 + fbm(x * 0.3, z * 0.3, 1) * 0.08);
  return out;
}
// Herbes sèches et dorées sur les hauteurs (belvédère, colline du moulin) et dans le blé.
export function dryness(x, z) {
  if (fieldAt(x, z) === 'wheat') return 1;
  const a = 1 - smoothstep(10, 30, Math.hypot(x - 158, z + 10));
  const b = 1 - smoothstep(14, 36, Math.hypot(x + 100, z - 94));
  return Math.max(a, b * 0.7) * (1 - coreMask(x, z));
}

// Sol découpé en morceaux de 150 m (seuls les morceaux visibles sont dessinés).
export function buildTerrain() {
  const V = N + 1;
  const CH = 50;
  const col = new Float32Array(V * V * 3);
  const nrm = new Float32Array(V * V * 3);
  const c = new THREE.Color();
  for (let iz = 0; iz < V; iz++)
    for (let ix = 0; ix < V; ix++) {
      const i = iz * V + ix, x = H0 + ix * S, z = H0 + iz * S, y = H[i];
      groundColor(x, z, y, c);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      const hl = H[iz * V + Math.max(0, ix - 1)], hr = H[iz * V + Math.min(N, ix + 1)];
      const hu = H[Math.max(0, iz - 1) * V + ix], hd = H[Math.min(N, iz + 1) * V + ix];
      const nx = -(hr - hl) / (2 * S), nz = -(hd - hu) / (2 * S);
      const l = Math.hypot(nx, 1, nz);
      nrm[i * 3] = nx / l; nrm[i * 3 + 1] = 1 / l; nrm[i * 3 + 2] = nz / l;
    }
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const group = new THREE.Group();
  group.name = 'terrain';
  for (let cz = 0; cz < N; cz += CH)
    for (let cx = 0; cx < N; cx += CH) {
      const w = Math.min(CH, N - cx), d = Math.min(CH, N - cz);
      const cv = w + 1;
      const pos = new Float32Array(cv * (d + 1) * 3), cc = new Float32Array(cv * (d + 1) * 3), nn = new Float32Array(cv * (d + 1) * 3);
      for (let j = 0; j <= d; j++)
        for (let i = 0; i <= w; i++) {
          const gi = (cz + j) * V + cx + i, li = j * cv + i;
          pos[li * 3] = H0 + (cx + i) * S; pos[li * 3 + 1] = H[gi]; pos[li * 3 + 2] = H0 + (cz + j) * S;
          for (let k = 0; k < 3; k++) { cc[li * 3 + k] = col[gi * 3 + k]; nn[li * 3 + k] = nrm[gi * 3 + k]; }
        }
      const idx = new Uint16Array(w * d * 6);
      let o = 0;
      for (let j = 0; j < d; j++)
        for (let i = 0; i < w; i++) {
          const a = j * cv + i, b = a + cv;
          idx[o++] = a; idx[o++] = b; idx[o++] = a + 1;
          idx[o++] = b; idx[o++] = b + 1; idx[o++] = a + 1;
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, m);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  return group;
}
