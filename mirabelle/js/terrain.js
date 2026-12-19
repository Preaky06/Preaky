// Relief, sol à facettes et hauteur exacte du sol sous n'importe quel point.
import * as THREE from 'three';
import { WORLD, POND, WATER_Y, CORE_RECTS, CORE_CIRCLES, PADS, STREAM, ROADS, PATHS, PLAZA, CULDESAC, ROAD_W } from './layout.js';
import { smoothstep, lerp, fbm, gauss, polyDist, segDist, mulberry32, clamp } from './util.js';

function coreDist(x, z) {
  let d = Infinity;
  for (const [x0, z0, x1, z1] of CORE_RECTS) {
    const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
    d = Math.min(d, Math.hypot(dx, dz));
  }
  for (const [cx, cz, r] of CORE_CIRCLES) d = Math.min(d, Math.max(0, Math.hypot(x - cx, z - cz) - r));
  return d;
}
export const coreMask = (x, z) => 1 - smoothstep(0, 16, coreDist(x, z));

export function pondDp(x, z) {
  const dx = x - POND.x, dz = z - POND.z;
  const a = Math.atan2(dz, dx);
  const rr = POND.r * (1 + 0.13 * Math.sin(3 * a + 1) + 0.07 * Math.sin(5 * a + 2));
  return Math.hypot(dx, dz) / rr;
}

function rawHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = (fbm(x * 0.018 + 3.1, z * 0.018 - 7.3, 3) - 0.5) * 3.2;
  h += smoothstep(150, 215, r) * (5 + 12 * fbm(x * 0.012 + 9, z * 0.012, 2));
  h += 6.5 * gauss(x + 100, z - 94, 30);
  h += 5.5 * gauss(x - 158, z + 10, 20);
  h += 1.8 * gauss(x - 120, z + 130, 30);
  return h;
}

for (const p of PADS) if (p.h == null) p.h = lerp(rawHeight(p.x, p.z), 0, coreMask(p.x, p.z));

export function streamDist(x, z) {
  return polyDist(x, z, STREAM);
}

export function heightAt(x, z) {
  let h = rawHeight(x, z);
  h = lerp(h, 0, coreMask(x, z));
  for (const p of PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    const w = 1 - smoothstep(p.r, p.r + p.f, d);
    if (w > 0) h = lerp(h, p.h, w);
  }
  const dp = pondDp(x, z);
  if (dp < 1.3) h -= 3.2 * (1 - smoothstep(0.5, 1.25, dp));
  const ds = streamDist(x, z);
  if (ds < 6) h -= 1.6 * (1 - smoothstep(1.0, 4.5, ds));
  return h;
}

export function forestDensity(x, z) {
  const r = Math.hypot(x, z);
  let d = 0.05 + 0.08 * fbm(x * 0.05, z * 0.05, 2);
  d = Math.max(d, 1 - smoothstep(36, 66, Math.hypot(x - 100, z + 108)));
  const dc = Math.hypot(x + 100, z + 98);
  d = Math.max(d, smoothstep(22, 28, dc) * (1 - smoothstep(46, 70, dc)));
  d = Math.max(d, smoothstep(146, 166, r));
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

export const isDeepWater = (x, z) => pondDp(x, z) < 1.05 && groundAt(x, z) < WATER_Y - 0.45;
export const inStream = (x, z) => streamDist(x, z) < 2.8;

function onRoad(x, z) {
  for (const r of ROADS) if (segDist(x, z, r.a[0], r.a[1], r.b[0], r.b[1]).d < ROAD_W / 2 + 2.2) return true;
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 1) return true;
  if (Math.hypot(x - CULDESAC.x, z - CULDESAC.z) < CULDESAC.r + 1) return true;
  return false;
}
function onPath(x, z) {
  for (const p of PATHS) if (polyDist(x, z, p.pts) < p.w / 2 + 0.6) return true;
  return false;
}
export const isOpenGround = (x, z) => !onRoad(x, z) && !onPath(x, z);

const GRASS = ['#8fbb4f', '#9cc457', '#a9c95c', '#86b04a', '#94bd52', '#b2cc60'].map((c) => new THREE.Color(c));
const FOREST = ['#6e9a40', '#7aa545', '#668f3b', '#82a94a'].map((c) => new THREE.Color(c));
const DRY = new THREE.Color('#bdc465');
const SAND = new THREE.Color('#d9c991');
const MUD = new THREE.Color('#7f8c63');
const BED = new THREE.Color('#8f8a6c');

export function buildTerrain() {
  const rnd = mulberry32(42);
  const pos = new Float32Array(N * N * 18);
  const col = new Float32Array(N * N * 18);
  const c = new THREE.Color(), tmp = new THREE.Color();
  let o = 0;
  const vtx = (ix, iz) => [H0 + ix * S, H[iz * (N + 1) + ix], H0 + iz * S];
  const face = (a, b, d) => {
    const cx = (a[0] + b[0] + d[0]) / 3, cz = (a[2] + b[2] + d[2]) / 3, cy = (a[1] + b[1] + d[1]) / 3;
    const n = fbm(cx * 0.035 + 11, cz * 0.035 - 4, 2);
    const gi = Math.floor(clamp(n * 1.25 - 0.1, 0, 0.999) * GRASS.length);
    c.copy(GRASS[gi]);
    const fd = forestDensity(cx, cz);
    if (fd > 0.35) c.lerp(FOREST[Math.floor(rnd() * FOREST.length)], smoothstep(0.35, 0.8, fd));
    const r = Math.hypot(cx, cz);
    if (r > 140) c.lerp(DRY, 0.25 * smoothstep(140, 200, r) * fbm(cx * 0.05, cz * 0.05, 1));
    const dp = pondDp(cx, cz);
    if (dp < 1.25) {
      if (cy < WATER_Y - 0.1) c.copy(MUD);
      else if (cy < WATER_Y + 0.7) c.lerp(SAND, 0.85);
    }
    if (streamDist(cx, cz) < 4) c.lerp(BED, 1 - smoothstep(2, 4, streamDist(cx, cz)));
    const f = 0.9 + rnd() * 0.2;
    tmp.copy(c).multiplyScalar(f);
    for (const p of [a, b, d]) {
      pos[o] = p[0]; pos[o + 1] = p[1]; pos[o + 2] = p[2];
      col[o] = tmp.r; col[o + 1] = tmp.g; col[o + 2] = tmp.b;
      o += 3;
    }
  };
  for (let iz = 0; iz < N; iz++)
    for (let ix = 0; ix < N; ix++) {
      const a = vtx(ix, iz), d = vtx(ix + 1, iz), b = vtx(ix, iz + 1), cc = vtx(ix + 1, iz + 1);
      face(a, b, d);
      face(b, cc, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 });
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}
