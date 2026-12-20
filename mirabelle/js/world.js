// Assemble Mirabelle : sol, routes, chemins, bâtiments, végétation, eau, ciel.
import * as THREE from 'three';
import { Batch, Kit, G } from './kit.js';
import { Colliders } from './colliders.js';
import { Vegetation } from './trees.js';
import {
  buildTerrain, groundAt, forestDensity, isOpenGround, pondDp, streamDist, coreMask,
} from './terrain.js';
import { ROADS, ROAD_W, PATHS, PLAZA, CULDESAC, STREAM, BRIDGE, POND, WATER_Y, FOREST, LAKE, WORLD } from './layout.js';
import { Interiors, F } from './interiors.js';
import { buildDistricts, xyz } from './districts.js';
import { lakeDp, fieldAt } from './terrain.js';
import { mulberry32, resample, nextFrame, TAU } from './util.js';
import * as P from './props.js';
import * as L from './landmarks.js';
import { placeSign } from './signs.js';

const SOLID_MAT = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });

export async function buildWorld(scene, progress = () => {}) {
  const rnd = mulberry32(2024);
  const col = new Colliders();
  const veg = new Vegetation();
  const solid = new Batch(64, 11);
  const k = new Kit(solid);
  const decal = new Batch(64, 12);
  const kd = new Kit(decal);
  kd.jit = 0.03;
  const anims = [];
  const keep = []; // zones sans arbres [x, z, r]
  const interact = [];
  const W = {};
  const inter = new Interiors(scene, col);
  const spots = {}; // emplacements des morceaux de dessin
  progress(0.05, 'Le relief');
  await nextFrame();
  const terrain = buildTerrain();
  scene.add(terrain);

  // ---------- Routes ----------
  progress(0.1, 'Les rues');
  await nextFrame();
  const asphalt = '#64676d', walk = '#cfc8b9', curb = '#e6e0d3', paint = '#f1ede1';
  for (const r of ROADS) {
    const [ax, az] = r.a, [bx, bz] = r.b;
    const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az);
    const cx = (ax + bx) / 2, cz = (az + bz) / 2;
    const wide = r.name === 'La Grand-Rue';
    kd.push(cx, 0, cz, ry);
    kd.box(ROAD_W, 0.09, len, asphalt, 0, -0.05, 0);
    for (let d = -len / 2 + 2; d < len / 2 - 1; d += 4.5) kd.box(0.18, 0.1, 2.0, paint, 0, -0.05, d);
    // trottoirs, coupés aux carrefours
    const pieces = [];
    let from = -len / 2;
    for (const gx of r.gaps || []) {
      const at = (gx - cx) * Math.sin(ry) + 0;
      pieces.push([from, at - ROAD_W / 2 - 0.1]);
      from = at + ROAD_W / 2 + 0.1;
    }
    pieces.push([from, len / 2]);
    for (const s of [-1, 1]) {
      const sw = wide ? 11 : 2.6;
      for (const [p0, p1] of pieces) {
        kd.box(sw, 0.12, p1 - p0, walk, s * (ROAD_W / 2 + sw / 2), -0.05, (p0 + p1) / 2);
        kd.box(0.22, 0.17, p1 - p0, curb, s * (ROAD_W / 2 + 0.05), -0.05, (p0 + p1) / 2);
      }
    }
    for (const gx of r.gaps || []) {
      const at = (gx - cx) * Math.sin(ry);
      for (const s of [-1, 1]) kd.box(ROAD_W, 0.1, 2.9, asphalt, s * (ROAD_W / 2 + 1.45), -0.05, at, Math.PI / 2);
    }
    kd.pop();
    // passages piétons près de la place
    for (const end of [r.a, r.b]) {
      if (Math.hypot(end[0], end[1]) > 20) continue;
      const dir = [(bx - ax) / len, (bz - az) / len];
      const sgn = end === r.a ? 1 : -1;
      const px = end[0] + dir[0] * 4 * sgn, pz = end[1] + dir[1] * 4 * sgn;
      for (let i = -3; i <= 3; i++) {
        const ox = -dir[1] * i * 0.95, oz = dir[0] * i * 0.95;
        kd.box(0.55, 0.11, 2.6, paint, px + ox, -0.05, pz + oz, ry + Math.PI / 2 * 0 + 0);
      }
    }
  }
  // place pavée
  kd.cyl(PLAZA.r + 0.4, 0.15, '#bfb6a3', 0, -0.05, 0, 32);
  kd.cyl(PLAZA.r, 0.16, '#ddd3bf', 0, -0.05, 0, 32);
  kd.cyl(12, 0.165, '#d2c6ae', 0, -0.05, 0, 32);
  kd.cyl(10.8, 0.17, '#e3dac7', 0, -0.05, 0, 32);
  for (let i = 0; i < 16; i++) kd.box(0.2, 0.172, 10.6, '#cfc3ab', 0, -0.05, 0, (i / 16) * Math.PI);
  // cul-de-sac
  kd.cyl(CULDESAC.r + 2.6, 0.12, walk, CULDESAC.x, -0.05, CULDESAC.z, 28);
  kd.cyl(CULDESAC.r + 0.2, 0.17, curb, CULDESAC.x, -0.05, CULDESAC.z, 28);
  kd.cyl(CULDESAC.r, 0.175, asphalt, CULDESAC.x, -0.05, CULDESAC.z, 28);

  // ---------- Chemins de terre ----------
  const ribbon = (pts, w, color, lift = 0.07, step = 1.5) => {
    const s = resample(pts, step);
    const pos = [];
    const cols = [];
    const c = new THREE.Color(color);
    for (let i = 0; i < s.length - 1; i++) {
      const [ax, az] = s[i], [bx, bz] = s[i + 1];
      const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l, nz = dx / l;
      const row = (x, z, k2) => {
        const out = [];
        for (const t of [-1, -0.33, 0.33, 1]) {
          const px = x + nx * (w / 2) * t, pz = z + nz * (w / 2) * t;
          out.push([px, groundAt(px, pz) + lift - Math.abs(t) * 0.02, pz]);
        }
        return out;
      };
      const A = row(ax, az), B = row(bx, bz);
      for (let j = 0; j < 3; j++) {
        const f = 0.92 + rnd() * 0.16;
        for (const v of [A[j], A[j + 1], B[j], A[j + 1], B[j + 1], B[j]]) {
          pos.push(...v);
          cols.push(c.r * f, c.g * f, c.b * f);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.receiveShadow = true;
    scene.add(m);
  };
  for (const p of PATHS) ribbon(p.pts, p.w, '#b89366');
  // boucle de gravier autour de l'étang
  const loop = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU;
    loop.push([POND.x + Math.cos(a) * 22, POND.z + Math.sin(a) * 22]);
  }
  ribbon(loop, 2.6, '#d8c9a4');
  ribbon([[0, 53], [6, 58.6]], 2.8, '#d8c9a4');

  // ---------- Maison de Tibo ----------
  progress(0.15, 'Les maisons');
  await nextFrame();
  const home = inter.add(k, {
    id: 'maison', name: 'Chez Tibo', x: -160, z: 0, ry: Math.PI / 2, w: 11, d: 9, h: 6.2,
    wall: '#f2cf6b', trim: '#f5f2ea', inner: '#fbf1dc', floor: '#c9a77a',
    roof: { kind: 'gable', color: '#c8553d', h: 3.4 }, shutter: '#4f9a8a',
    door: { x: -1.98, w: 1.2, h: 2.2, kind: 'swing', color: '#3d7ab8' },
    facade: (ks) => {
      P.win(ks, 2.75, 1.2, 4.5, 1.5, 1.25, P.C.white, P.C.glass, '#4f9a8a');
      for (const x of [-2.75, 2.75]) P.win(ks, x, 4.1, 4.5, 1.3, 1.3, P.C.white, P.C.glass, '#4f9a8a');
      ks.box(1.9, 0.14, 1.1, '#c8553d', -1.98, 2.7, 5.0);
      ks.box(0.9, 4.4, 0.9, '#a65a43', 3.1, 6.2, -1.1);
      ks.box(1.1, 0.2, 1.1, P.C.stoneDark, 3.1, 10.6, -1.1);
    },
    furnish: (kk, bb) => {
      F.rug(kk, -2.2, -0.6, 3.2, 2.4, '#e76f51', '#f4a261');
      F.sofa(kk, bb, -2.2, 1.6, Math.PI, '#3f7d9a');
      W.tvScreen = F.tv(kk, bb, -2.2, -3.6, 0);
      F.table(kk, bb, 2.2, 1.4, 1.6, 1.0, '#b98a5e', 4, '#4f9a8a');
      F.counter(kk, bb, 3.4, -3.75, 0, 3, 0.7, '#f5f2ea', '#c8b79a', false);
      F.fridge(kk, bb, 5.0 - 0.1, -1.9, -Math.PI / 2, 0.9, 2);
      F.stairs(kk, bb, -4.85, 1.6, Math.PI, 7, 0.9);
      F.bookshelf(kk, bb, -0.2, -3.85, 0, 1.4, 1.8, 6);
      F.plant(kk, bb, 4.6, 3.6, 0.9);
      F.lamp(kk, -4.6, -3.6);
    },
  });
  scene.add(W.tvScreen);
  spots.maison = [...xyz(home, 2.2, 0.8, 1.4)];
  interact.push({ x: xyz(home, -2.2, 0, -2.6)[0], z: xyz(home, -2.2, 0, -2.6)[2], r: 1.6, label: 'Allumer la télé', kind: 'tv' });
  keep.push([-160, 0, 9]);
  P.fenceLine(k, col, [[-151.5, -8], [-151.5, 0.6]]);
  P.fenceLine(k, col, [[-151.5, 3.4], [-151.5, 8]]);
  P.fenceLine(k, col, [[-151.5, 8], [-171, 8], [-171, -8], [-151.5, -8]]);
  P.mailbox(k, col, -150.6, 4.4, Math.PI / 2, '#3d7ab8');
  P.dogHouse(k, col, -166.5, 5.2, Math.PI / 2);
  for (let i = 0; i < 6; i++) veg.stone(-155 + i * 0.6, groundAt(-155 + i * 0.6, 2) + 0.03, 2, 0.32, '#e8e1cf', 0.2);
  P.flowerBed(k, veg, -153.5, -4.5, 3, 1.2, Math.PI / 2, ['#ff6b6b', '#ffd166', '#ffffff']);
  P.flowerBed(k, veg, -153.5, 6.2, 2.4, 1.2, Math.PI / 2, ['#c77dff', '#ffd166', '#ffffff']);
  veg.round(-167, groundAt(-167, -4), -4, 0.9, 'green');
  W.home = { x: -160, z: 0 };

  // voisins du cul-de-sac
  P.house(k, col, -138, -21, 0, { w: 10, wall: '#cfe0e8', roof: '#5a7d9a', door: '#b5553d' });
  P.house(k, col, -138, 21, Math.PI, { w: 10, wall: '#f0d0c8', roof: '#7a5c48', door: '#2f6a5a', shutter: '#7a5c48' });
  keep.push([-138, -21, 9], [-138, 21, 9]);

  // ---------- Rue des Lilas ----------
  const walls = ['#f3e3c3', '#e8c9a0', '#cfe0e8', '#f0d0c8', '#dfe8c8', '#f5f0e6', '#e6d4f0', '#f7dfb0'];
  const roofs = ['#c8553d', '#b94a3a', '#5a7d9a', '#7a5c48', '#d0703f', '#566170'];
  const doors = ['#3d7ab8', '#b5553d', '#2f6a5a', '#7a3b2e', '#e0a030'];
  let hi = 0;
  for (const side of [-1, 1]) {
    for (const x of side < 0 ? [-114, -94, -74, -54, -34] : [-116, -96, -76, -56, -36]) {
      const z = side * 19.5, ry = side < 0 ? 0 : Math.PI;
      const w = 9 + (hi % 3) * 0.8;
      P.house(k, col, x, z, ry, { w, floors: hi % 4 === 2 ? 1 : 2, wall: walls[hi % walls.length], roof: roofs[(hi * 5) % roofs.length], door: doors[hi % doors.length], shutter: hi % 2 ? null : roofs[(hi * 5 + 2) % roofs.length], chimney: hi % 3 !== 1 });
      keep.push([x, z, 9]);
      const fz = side * 8.6;
      const fc = hi % 3 === 0 ? '#f5f2ea' : hi % 3 === 1 ? '#e7d7b4' : '#d2e3d8';
      // les clôtures s'arrêtent au carrefour (x de -50 à -40)
      for (const [a0, b0] of [[x - 9, x - 1.3], [x + 1.3, x + 9]]) {
        const parts = b0 <= -50 || a0 >= -40 ? [[a0, b0]] : [[a0, Math.min(b0, -50)], [Math.max(a0, -40), b0]];
        for (const [a1, b1] of parts) if (b1 - a1 > 0.8) P.fenceLine(k, col, [[a1, fz], [b1, fz]], { color: fc });
      }
      P.mailbox(k, col, x + 2.2, side * 7.9, side < 0 ? 0 : Math.PI, ['#d24b3e', '#3d7ab8', '#2f6a5a'][hi % 3]);
      for (let i = 0; i < 5; i++) veg.stone(x, 0.03, side * (9.5 + i * 0.9), 0.34, '#e8e1cf', 0.2);
      veg.bush(x - 4, 0, side * 14, 1.1);
      veg.bush(x + 4.5, 0, side * 14.2, 0.9);
      const nearCross = Math.abs(x + 8.2 + 45) < 7;
      if (nearCross) { /* carrefour de la route de la Gare et de la route du Lac */ }
      else if (hi % 2 === 0) P.garage(k, col, x + 8.2, side * 21, ry, walls[(hi + 3) % walls.length], roofs[(hi * 5) % roofs.length]);
      else veg.round(x + 8, 0, side * 22, 0.85, hi % 4 === 1 ? 'yellow' : 'green');
      if (hi % 3 === 0) P.flowerBed(k, veg, x - 5.5, side * 11, 3, 1.1, 0, ['#ff8fab', '#ffd166', '#ffffff', '#c77dff']);
      hi++;
    }
  }
  // arbres d'alignement
  for (let x = -124; x <= -26; x += 20) for (const s of [-1, 1]) if (Math.abs(x + 45) > 5) veg.round(x, 0, s * 7.2, 0.62, 'green');
  // panneaux du carrefour
  for (const [z, txt, ry] of [[-6.6, ['Gare', 'Station-service'], Math.PI], [6.6, ['Lac des Saules', 'Coquelicots'], 0]]) {
    k.box(0.12, 2.4, 0.12, '#4d5660', -40.6, 0, z);
    placeSign(scene, txt, -40.6, 2.25, z + (z < 0 ? -0.08 : 0.08), ry, 1.7, 0.62, { bg: '#2f5d8a', fg: '#fff', double: true, thick: 0.02, texH: 80 });
  }
  // abri de jardin du robot en carton
  P.shed(k, col, -74, -31.5, 0);
  P.fenceLine(k, col, [[-84, -34], [-64, -34]], { color: '#e7d7b4' });

  // ---------- Place des Tilleuls ----------
  progress(0.2, 'La place et la Grand-Rue');
  await nextFrame();
  anims.push(L.fountain(scene, k, col, 0, 0));
  col.circle(0, 0, 3.1, -1, 0.15);
  for (const [x, z] of [[8, 8], [-8, 8], [8, -8], [-8, -8]]) {
    veg.round(x, 0.16, z, 1.05, 'green');
    k.cyl(1.4, 0.35, '#bfb6a3', x, 0.05, z, 8);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    if (i % 2) P.bench(k, col, Math.sin(a) * 6.4, Math.cos(a) * 6.4, a + Math.PI);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    P.lamp(k, col, Math.sin(a) * 14.5, Math.cos(a) * 14.5);
  }
  const spY = P.signpost(k, col, 12.5, 6.5);
  const plank = (px, pz, y, ang, txt, bg) => {
    const cx = px + Math.cos(ang) * 0.85, cz = pz + Math.sin(ang) * 0.85;
    k.part(G.cboxc(), bg, cx, y, cz, 1.6, 0.34, 0.07, 0, -ang, 0);
    placeSign(scene, txt, cx - Math.sin(ang) * 0.045, y, cz + Math.cos(ang) * 0.045, -ang, 1.45, 0.3, { fg: '#fff', double: true, thick: 0.09, texH: 64 });
  };
  plank(12.5, 6.5, spY + 2.55, -Math.PI / 2, 'École', '#2f5d8a');
  plank(12.5, 6.5, spY + 2.15, Math.PI / 2, 'Étang', '#3f8e8a');
  plank(12.5, 6.5, spY + 1.75, 0, 'Grand-Rue', '#b5553d');
  plank(12.5, 6.5, spY + 1.35, Math.PI, 'Rue des Lilas', '#c9862a');
  interact.push({ x: 0, z: 0, r: 4.6, label: 'Faire un vœu', kind: 'wish' });

  // ---------- Grand-Rue ----------
  const shops = [
    { x: 31, s: -1, name: 'Boulangerie', wall: '#f3e6c8', aw: ['#f6f1e4', '#d7a64a'], sign: '#6b3f2a', fg: '#f9e7c2' },
    { x: 52, s: -1, name: 'Épicerie Rose', wall: '#ebbab2', aw: ['#ffffff', '#d9534a'], sign: '#2f5b45', fg: '#ffe9e4' },
    { x: 77, s: -1, name: 'Mairie', wall: '#efe9dc', aw: ['#3c5a8a', '#f4f1ea'], sign: '#3c5a8a', fg: '#ffffff', w: 18, h: 8.5, roof: '#56606d' },
    { x: 102, s: -1, name: 'Librairie', wall: '#cfe0d4', aw: ['#ffffff', '#3c86c6'], sign: '#1f3d5a', fg: '#e6f2ff' },
    { x: 31, s: 1, name: 'Pizzeria Paolo', wall: '#f2d7a8', aw: ['#d9534a', '#ffffff'], sign: '#2e6b3f', fg: '#ffffff' },
    { x: 52, s: 1, name: 'Glaces Givrées', wall: '#d6ecef', aw: ['#ffffff', '#ef8fb1'], sign: '#4aa3a8', fg: '#ffffff' },
    { x: 79, s: 1, name: 'Cinéma Le Lux', wall: '#9a4242', aw: ['#1d1d1d', '#ffd84a'], sign: '#1d1d1d', fg: '#ffd84a', w: 15, h: 8 },
    { x: 102, s: 1, name: 'Café des Amis', wall: '#e8d4b8', aw: ['#ffffff', '#3d7a6a'], sign: '#3d7a6a', fg: '#ffffff' },
  ];
  // façade de commerce (vitrine, auvent rayé, étage, enseigne) sur une coque visitable
  const shopFacade = (sh) => (ks, bb) => {
    const Wd = 13, fz = 5;
    ks.box(Wd - 0.2, 0.6, 0.3, '#6b4a3a', 0, 0.03, fz);
    ks.box(Wd * 0.62, 2.2, 0.14, P.C.white, -Wd * 0.12, 0.63, fz);
    ks.box(Wd * 0.62 - 0.3, 1.9, 0.2, P.C.glass, -Wd * 0.12, 0.78, fz + 0.01);
    for (let i = 1; i < 3; i++) ks.box(0.08, 1.9, 0.22, P.C.white, -Wd * 0.12 - Wd * 0.31 + (Wd * 0.62 * i) / 3, 0.78, fz + 0.02);
    const n = 10, aw = Wd * 0.9;
    for (let i = 0; i < n; i++) {
      ks.box(aw / n + 0.01, 0.1, 1.8, i % 2 ? sh.aw[0] : sh.aw[1], -aw / 2 + (aw / n) * (i + 0.5), 2.98, fz + 0.85, 0, 0.42, 0);
      ks.box(aw / n + 0.01, 0.35, 0.08, i % 2 ? sh.aw[0] : sh.aw[1], -aw / 2 + (aw / n) * (i + 0.5), 2.45, fz + 1.62);
    }
    for (let i = 0; i < 3; i++) P.win(ks, -Wd / 3 + (i * Wd) / 3, 4.13, fz, 1.3, 1.5, P.C.white, P.C.glass);
    ks.box(Wd * 0.7, 1.15, 0.12, sh.sign, 0, 5.13, fz + 0.02);
    bb.sign(sh.name, 0, 5.71, fz + 0.1, Wd * 0.66, 1.0, { bg: sh.sign, fg: sh.fg, texH: 96 });
  };
  const furnishShop = {
    Boulangerie: (kk, bb) => {
      F.counter(kk, bb, -1, 0.6, Math.PI, 5.2, 0.9, '#8a5a3b', '#f3e6c8', true);
      for (let i = 0; i < 7; i++) kk.ico(0.09, 0.07, 0.42, '#d9a25b', -3.2 + i * 0.5, 1.05, 0.6, 1, 0.3);
      for (const x of [-2.8, -1.6]) {
        kk.cyl(0.26, 0.16, '#f3e6c8', x, 0.99, 0.5, 12);
        kk.cyl(0.24, 0.06, '#ef8fb1', x, 1.15, 0.5, 12);
        kk.sph(0.04, 0.04, 0.04, '#d62828', x, 1.23, 0.5, 5, 4);
      }
      F.shelf(kk, bb, -1.5, -4.2, 0, 4.5, 0.6, 1.8, '#b98a5e', 4);
      for (let i = 0; i < 6; i++) F.basket(kk, -3.4 + i * 0.75, -3.9, 0.2, '#c9963f');
      kk.box(2.2, 2.2, 1.2, '#5c5f66', 4, 0, -3.9);
      kk.box(1.4, 0.8, 0.06, '#2b2f35', 4, 0.8, -3.28);
      kk.box(1.2, 0.5, 0.04, '#ff9f43', 4, 0.95, -3.25);
      bb.cbox(4, -3.9, 2.2, 1.2, 2.2);
      F.table(kk, bb, -4.2, 3, 0.9, 0.9, '#b98a5e', 2, '#d7a64a', true);
      F.plant(kk, bb, 5.6, 3.8, 0.9);
    },
    Librairie: (kk, bb) => {
      for (const [x, z, r] of [[-3.5, -4.25, 0], [0, -4.25, 0], [3.5, -4.25, 0]]) F.bookshelf(kk, bb, x, z, r, 3.2, 2.2, Math.round(x + 9));
      F.bookshelf(kk, bb, -6.05, -1, Math.PI / 2, 3.4, 2.2, 13);
      kk.box(2.4, 0.8, 1.4, '#8a5a3b', -1.6, 0, 0.6);
      for (let i = 0; i < 6; i++) kk.box(0.34, 0.06 + (i % 3) * 0.04, 0.46, ['#e63946', '#2a9d8f', '#e9c46a', '#457b9d', '#6a4c93', '#ff8c42'][i], -2.4 + (i % 3) * 0.8, 0.8, 0.3 + Math.floor(i / 3) * 0.6);
      bb.cbox(-1.6, 0.6, 2.4, 1.4, 0.85);
      F.sofa(kk, bb, -4.4, 3, Math.PI / 2, '#c9862a', 1.4);
      F.lamp(kk, -5.4, 1.6);
      F.counter(kk, bb, 3.4, 0.4, Math.PI, 2.6, 0.8, '#1f3d5a', '#e6f2ff', true);
      F.plant(kk, bb, 5.6, 3.8, 0.9);
    },
  };
  for (const sh of shops) {
    const z = sh.s * 19.5, ry = sh.s < 0 ? 0 : Math.PI;
    if (furnishShop[sh.name]) {
      const bb = inter.add(k, {
        id: sh.name.toLowerCase(), name: sh.name === 'Boulangerie' ? 'Boulangerie Dorée' : 'Librairie du Coin', x: sh.x, z, ry, w: 13, d: 10, h: 7,
        wall: sh.wall, trim: P.C.white, inner: sh.name === 'Boulangerie' ? '#fbf1dc' : '#eef5f0', floor: sh.name === 'Boulangerie' ? '#d9c3a0' : '#b98a5e',
        floorTiles: sh.name === 'Boulangerie' ? '#c9ad84' : null,
        roof: { kind: 'flat', color: '#9a9a94' }, door: { x: 13 * 0.33, w: 1.4, h: 2.4, kind: 'swing', color: '#7a3b2e' },
        facade: shopFacade(sh), furnish: furnishShop[sh.name],
      });
      if (sh.name === 'Boulangerie') spots.boulangerie = [...xyz(bb, 0.6, 1.05, 0.6)];
      keep.push([sh.x, z, 11]);
      P.trashBin(k, col, sh.x - 7.5, sh.s * 6.4);
      continue;
    }
    const r = P.shop(k, col, sh.x, z, ry, { wall: sh.wall, awning: sh.aw, signBg: sh.sign, w: sh.w, h: sh.h, roof: sh.roof, shutter: sh.name === 'Mairie' ? '#3c5a8a' : null });
    placeSign(scene, sh.name, r.signPos[0], r.signY, r.signPos[1], ry, r.signW, 1.0, { bg: sh.sign, fg: sh.fg, texH: 96 });
    keep.push([sh.x, z, 11]);
    P.trashBin(k, col, sh.x - 7.5, sh.s * 6.4);
  }
  // terrasse du café
  for (const tx of [97, 101, 105]) {
    const tz = 11.5;
    k.cyl(0.08, 0.75, P.C.iron, tx, 0, tz, 6);
    k.cyl(0.55, 0.06, '#f4f1ea', tx, 0.75, tz, 10);
    for (const s of [-1, 1]) { k.box(0.45, 0.45, 0.45, '#3d7a6a', tx + s * 0.8, 0, tz); }
    col.circle(tx, tz, 0.6, -1, 0.81);
  }
  // le cinéma a une marquise lumineuse
  k.box(10, 0.5, 2.4, '#ffd84a', 79, 3.35, 13.8 - 1.1);
  for (let i = 0; i < 14; i++) k.sph(0.09, 0.09, 0.09, '#fff6c8', 74.5 + i * 0.7, 3.3, 11.5, 4, 3);
  // abribus + caisses (accès au toit)
  W.shelterTop = L.busShelter(k, col, 64, 9.2, Math.PI);
  placeSign(scene, 'Ligne 3', 61.4, 2.0, 8.2, Math.PI, 0.9, 0.3, { bg: '#3c86c6', fg: '#fff', texH: 48 });
  P.crate(k, col, 67.7, 9.6, 0, 1, 0.1);
  P.crate(k, col, 68.8, 9.6, 0, 1, -0.05);
  P.crate(k, col, 67.7, 9.6, 0.8, 1, 0.05);
  // lampadaires
  for (let x = -120; x <= 120; x += 24) {
    if (Math.abs(x) < 20) continue;
    if (Math.abs(x + 45) > 5) P.lamp(k, col, x, x % 48 === 0 ? -5.4 : 5.4);
  }
  for (let z = -52; z <= 48; z += 22) if (Math.abs(z) > 20) P.lamp(k, col, z % 44 === 0 ? -5.4 : 5.4, z);
  // derrière la pizzeria
  P.trashBin(k, col, 35.2, 25.6, '#5a6470');
  P.trashBin(k, col, 36.4, 25.6, '#5a6470');
  P.crate(k, col, 27.5, 25.2, 0, 0.9, 0.3);

  // ---------- École ----------
  progress(0.25, "L'école");
  await nextFrame();
  const sc = L.school(k, col, 0, -86);
  placeSign(scene, 'École des Mirabelles', sc.signX, sc.signY, sc.signZ, 0, 4.6, 1.15, { bg: '#2f5d8a', fg: '#fff', texH: 96 });
  keep.push([0, -86, 22], [0, -66, 34]);
  const fc = '#3f6b4a';
  P.fenceLine(k, col, [[-38, -60], [-5, -60]], { color: fc, rail: true, h: 1.2 });
  P.fenceLine(k, col, [[5, -60], [38, -60], [38, -106], [-38, -106], [-38, -60]], { color: fc, rail: true, h: 1.2 });
  L.slide(k, col, 25, -68, 0);
  anims.push(L.swings(scene, k, col, 13, -66, 0));
  L.sandbox(k, col, 31.5, -64.5);
  L.seesaw(k, col, 19, -72.5, 0.3);
  kd.box(20, 0.1, 15, '#c78a5a', -22, -0.05, -70);
  kd.box(18.6, 0.11, 13.6, '#d39a69', -22, -0.05, -70);
  kd.box(0.15, 0.115, 13.6, '#f6f6ef', -22, -0.05, -70);
  kd.cyl(2, 0.112, '#f6f6ef', -22, -0.05, -70, 16);
  kd.cyl(1.85, 0.114, '#d39a69', -22, -0.05, -70, 16);
  L.hoop(k, col, -22, -77.6, 0);
  L.hoop(k, col, -22, -62.4, Math.PI);
  anims.push(L.flagpole(scene, k, col, -8, -66, ['#f08a24', '#fff3c4', '#2a9d8f']));
  for (const x of [-34, -26, 26, 34]) veg.round(x, 0, -102, 0.9, 'yellow');
  for (const x of [-6.5, 6.5]) P.flowerBed(k, veg, x, -71, 3.5, 1.2, 0, ['#ffd166', '#ff6b6b', '#ffffff']);
  P.bench(k, col, 8, -63, Math.PI);
  P.bench(k, col, -32, -64, Math.PI / 2);

  // ---------- Parc de l'Étang ----------
  progress(0.3, "Le parc de l'étang");
  await nextFrame();
  keep.push([POND.x, POND.z, 25]);
  for (const s of [-1, 1]) {
    k.box(1.1, 2.6, 1.1, '#d9cfbb', s * 4.8, 0, 55);
    k.cone(0.75, 0.6, '#bfb4a0', s * 4.8, 2.6, 55, 4, Math.PI / 4);
    col.box(s * 4.8, 55, 1.1, 1.1, 0, -1, 3.2);
  }
  k.box(9.2, 0.7, 0.18, P.C.woodDark, 0, 3.1, 55);
  placeSign(scene, "Parc de l'Étang", 0, 3.45, 55.1, 0, 3.8, 0.6, { bg: '#3f8e8a', fg: '#fff', texH: 64 });
  placeSign(scene, "Parc de l'Étang", 0, 3.45, 54.9, Math.PI, 3.8, 0.6, { bg: '#3f8e8a', fg: '#fff', texH: 64 });
  L.pier(k, col, 12, 60.5, 73);
  W.gazeboTop = L.gazebo(k, col, -17, 90);
  keep.push([-17, 90, 6]);
  L.iceCart(k, col, 31, 63.5, -0.6);
  {
    const [gx2, gz2] = P.toWorld(31, 63.5, -0.6, 0, 0.6);
    placeSign(scene, 'Glaces', gx2, 1.0, gz2, -0.6, 1.3, 0.38, { bg: '#ef8fb1', fg: '#fff', texH: 48 });
  }
  for (const [a, ry] of [[180, 0], [225, 0], [345, 0], [15, 0], [60, 0], [105, 0]]) {
    const r = a * (Math.PI / 180);
    const x = POND.x + Math.cos(r) * 25, z = POND.z + Math.sin(r) * 25;
    P.bench(k, col, x, z, Math.atan2(POND.x - x, POND.z - z));
    void ry;
  }
  P.bench(k, col, 34.5, 67, -Math.PI / 2 - 0.5);
  W.iceBench = [34.5, 67];
  P.picnicTable(k, col, -10, 66, 0.4);
  P.picnicTable(k, col, -8, 104, -0.3);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    P.lamp(k, col, POND.x + Math.cos(a) * 19.8, POND.z + Math.sin(a) * 19.8);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.1;
    if (Math.abs(a - Math.PI * 1.5) < 0.35) continue;
    const r = 31 + (i % 3) * 3;
    const x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r;
    if (Math.hypot(x + 17, z - 90) < 7) continue;
    if (i % 3 === 0) veg.tall(x, groundAt(x, z), z, 0.9, 'yellow');
    else veg.round(x, groundAt(x, z), z, 0.85 + (i % 2) * 0.2, i % 4 ? 'green' : 'autumn');
  }
  P.flowerBed(k, veg, -9, 58, 4, 1.4, 0, ['#ff8fab', '#ffd166', '#ffffff']);
  P.flowerBed(k, veg, 9, 58, 4, 1.4, 0, ['#c77dff', '#ffd166', '#ffffff']);
  // roseaux et nénuphars
  for (let i = 0; i < 40; i++) {
    const a = rnd() * TAU, r = POND.r * (0.95 + rnd() * 0.2);
    const x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r;
    if (Math.abs(x - 12) < 2.5 && z < 75) continue;
    k.cone(0.06, 1.2 + rnd() * 0.6, '#6a8f3a', x, WATER_Y - 0.1, z, 3);
    if (rnd() < 0.4) k.box(0.08, 0.3, 0.08, '#6b3f2a', x, WATER_Y + 1.0, z);
  }
  for (let i = 0; i < 14; i++) {
    const a = rnd() * TAU, r = POND.r * (0.3 + rnd() * 0.5);
    k.cyl(0.45, 0.03, '#4f9a45', POND.x + Math.cos(a) * r, WATER_Y + 0.03, POND.z + Math.sin(a) * r, 7);
    if (i % 3 === 0) k.ico(0.12, 0.08, 0.12, '#ffd1e0', POND.x + Math.cos(a) * r, WATER_Y + 0.12, POND.z + Math.sin(a) * r, 0);
  }

  // ---------- Chapelle du bois ----------
  progress(0.34, 'La chapelle du bois');
  await nextFrame();
  const ch = L.chapel(k, col, -100, -100, -0.25);
  keep.push([-100, -102, 12], [-104, -86, 6]);
  W.chapelDoor = ch.door;
  interact.push({ x: ch.door[0], z: ch.door[1], r: 2.2, label: 'Sonner la cloche', kind: 'bell' });
  const stonePts = resample([[-107, -78.5], [-103.5, -88], [-101.2, -95.6]], 0.62);
  for (const [x, z] of stonePts) for (const o of [-0.6, 0.6]) veg.stone(x + o * 0.9 + (rnd() - 0.5) * 0.2, groundAt(x, z) + 0.04, z + (rnd() - 0.5) * 0.25, 0.42 + rnd() * 0.12, '#efe9da', 0.22);
  veg.round(-114, groundAt(-114, -92), -92, 1.55, 'green');
  keep.push([-114, -92, 7]);
  P.picnicTable(k, col, -91, -88, 0.35);
  P.picnicTable(k, col, -113, -82, -0.25);
  P.bench(k, col, -94, -103, -Math.PI / 2 - 0.25);
  const cpY = P.signpost(k, col, -109.5, -80);
  plank(-109.5, -80, cpY + 2.4, -1.2, 'Chapelle', '#8a5a3b');
  plank(-109.5, -80, cpY + 1.95, 1.75, 'Mirabelle', '#8a5a3b');
  for (let i = 0; i < 10; i++) {
    const a = rnd() * TAU, r = 10 + rnd() * 8;
    veg.bush(-100 + Math.cos(a) * r, groundAt(-100 + Math.cos(a) * r, -98 + Math.sin(a) * r), -98 + Math.sin(a) * r, 1.0 + rnd() * 0.4);
  }

  // ---------- Bois des Murmures ----------
  progress(0.38, 'Le bois des Murmures');
  await nextFrame();
  const bry = Math.atan2(24, -12);
  W.bridgeDeck = L.bridge(k, col, BRIDGE.x, BRIDGE.z, bry);
  keep.push([BRIDGE.x, BRIDGE.z, 7]);
  W.treehouse = L.treehouse(k, col, veg, 106, -116);
  placeSign(scene, ['Club des', 'Explorateurs'], 106, W.treehouse.top + 1.4, -118.12, 0, 2.6, 1.0, { bg: '#5d7a4a', fg: '#fff3c4', texH: 128 });
  keep.push([106, -113, 10]);
  // le très vieil arbre
  const gx = 126, gz = -134, gy = groundAt(gx, gz);
  k.cyl(1.7, 9, '#6a4a33', gx, gy - 0.5, gz, 8, 1.1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    k.part(G.cyl(0.4, 1, 6), '#6a4a33', gx + Math.cos(a) * 1.1, gy + 1.1, gz + Math.sin(a) * 1.1, 0.6, 3.3, 0.6, Math.PI - 1.2, -a + Math.PI / 2, 0);
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU, r = 3 + (i % 3) * 1.4;
    veg.blob(gx + Math.cos(a) * r, gy + 10 + (i % 4) * 1.1, gz + Math.sin(a) * r, 2.6, i % 2 ? '#62a045' : '#9fbb4a');
  }
  veg.blob(gx, gy + 14, gz, 3.4, '#74b443');
  col.circle(gx, gz, 1.9, gy - 1, gy + 10);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    col.circle(gx + Math.cos(a) * 2.9, gz + Math.sin(a) * 2.9, 0.4, gy - 1, gy + 0.8);
  }
  keep.push([gx, gz, 9]);
  W.oldTree = [gx, gz];
  anims.push(L.campfire(scene, k, col, 90, -108));
  P.log(k, col, 90, -104.8, Math.PI / 2, 2.6);
  P.log(k, col, 86.8, -108, 0, 2.6);
  P.log(k, col, 93.2, -108.5, 0.3, 2.4);
  keep.push([90, -107, 6]);
  for (const [x, z, s] of [[70, -128, 2.2], [118, -96, 1.6], [134, -110, 2.6], [96, -132, 1.8], [62, -102, 1.4], [140, -88, 2.0]]) {
    P.boulder(k, col, x, z, s);
    keep.push([x, z, s + 1]);
  }
  for (let i = 0; i < 60; i++) {
    const a = rnd() * TAU, r = rnd() * 55;
    const x = 100 + Math.cos(a) * r, z = -108 + Math.sin(a) * r;
    if (streamDist(x, z) < 4) continue;
    P.mushroom(k, x, z, 0.8 + rnd() * 1.0);
  }

  // ---------- Colline du Moulin ----------
  progress(0.42, 'La colline du moulin');
  await nextFrame();
  const wry = Math.atan2(-3, -14);
  anims.push(L.windmill(scene, k, col, -100, 94, wry));
  keep.push([-100, 94, 8]);
  W.windmill = { x: -100, z: 94, ry: wry };
  L.veggieGarden(k, col, veg, -86, 101, 12, 9);
  P.fenceLine(k, col, [[-92.5, 97], [-92.5, 96], [-79.5, 96], [-79.5, 106], [-92.5, 106], [-92.5, 100]], { color: '#b98a5e', rail: true, h: 1.0 });
  L.scarecrow(k, col, -86, 101.4);
  keep.push([-86, 101, 9]);
  P.haybale(k, col, -108, 103, 0.3);
  P.haybale(k, col, -110.5, 100, 1.2);
  P.haybale(k, col, -106, 107, 2.0);
  k.part(G.cyl(1, 1, 10), '#e2bf5e', -109, groundAt(-109, 101.5) + 2.0, 101.5, 0.7, 1.2, 0.7, Math.PI / 2, 0.7, 0);
  keep.push([-108, 103, 5]);
  // champ de blé
  for (let i = 0; i < 260; i++) {
    const x = -132 + rnd() * 22, z = 82 + rnd() * 28;
    if (Math.hypot(x + 100, z - 94) < 9) continue;
    k.cone(0.12, 0.9 + rnd() * 0.3, rnd() < 0.5 ? '#e3c25e' : '#d8b44c', x, groundAt(x, z) - 0.05, z, 3);
  }
  keep.push([-121, 96, 15]);

  // ---------- Stade ----------
  progress(0.46, 'Le stade');
  await nextFrame();
  W.stadium = L.stadium(k, col, 102, 84);
  placeSign(scene, ['MIRABELLE  3', 'VISITEURS  2'], W.stadium.board.x, W.stadium.board.y, W.stadium.board.z, -Math.PI / 2, 4.3, 1.9, { bg: '#26313b', fg: '#ffd84a', texH: 128 });
  keep.push([102, 84, 30]);
  for (const x of [80, 124]) for (const z of [66, 102]) P.lamp(k, col, x, z);

  // ---------- Belvédère ----------
  W.belvedere = L.belvedere(k, col, 158, -10);
  keep.push([158, -10, 7], [153, -5, 9]); // dégagé pour la vue de l'accueil
  interact.push({ x: W.belvedere.telescope[0], z: W.belvedere.telescope[1], r: 1.8, label: 'Regarder', kind: 'telescope' });
  P.bench(k, col, 156, -7.2, 0);

  // ---------- Ruisseau ----------
  progress(0.5, "L'eau");
  await nextFrame();
  const sPts = resample(STREAM, 2.5);
  {
    const pos = [];
    for (let i = 0; i < sPts.length - 1; i++) {
      const [ax, az] = sPts[i], [bx, bz] = sPts[i + 1];
      const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
      const nx = (-dz / l) * 3.4, nz = (dx / l) * 3.4;
      const ya = groundAt(ax, az) + 0.75, yb = groundAt(bx, bz) + 0.75;
      pos.push(ax - nx, ya, az - nz, ax + nx, ya, az + nz, bx - nx, yb, bz - nz);
      pos.push(ax + nx, ya, az + nz, bx + nx, yb, bz + nz, bx - nx, yb, bz - nz);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#52c6d8', roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.78 }));
    m.receiveShadow = true;
    scene.add(m);
  }
  for (let i = 0; i < 70; i++) {
    const [x, z] = sPts[Math.floor(rnd() * sPts.length)];
    const o = (rnd() - 0.5) * 7;
    P.boulder(k, null, x + o, z + o * 0.3, 0.3 + rnd() * 0.4, '#a29d90');
  }
  // étang
  const pond = (() => {
    const rings = 9, segs = 48, R = 21;
    const verts = [POND.x, WATER_Y, POND.z];
    for (let r = 1; r <= rings; r++)
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * TAU, rr = (r / rings) * R;
        verts.push(POND.x + Math.cos(a) * rr, WATER_Y, POND.z + Math.sin(a) * rr);
      }
    const idx = [];
    for (let s = 0; s < segs; s++) idx.push(0, 1 + ((s + 1) % segs), 1 + s);
    for (let r = 1; r < rings; r++)
      for (let s = 0; s < segs; s++) {
        const a = 1 + (r - 1) * segs + s, b = 1 + (r - 1) * segs + ((s + 1) % segs);
        const c = 1 + r * segs + s, d = 1 + r * segs + ((s + 1) % segs);
        idx.push(a, b, c, b, d, c);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.setAttribute('normal', new THREE.Float32BufferAttribute(verts.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#3fbfd6', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.8 }));
    m.receiveShadow = true;
    scene.add(m);
    const base = verts.slice();
    return (t) => {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], z = base[i * 3 + 2];
        p.setY(i, WATER_Y + Math.sin(x * 0.7 + t * 1.3) * 0.04 + Math.cos(z * 0.6 + t * 1.1) * 0.04);
      }
      p.needsUpdate = true;
    };
  })();
  anims.push(pond);

  // ---------- Végétation ----------
  // les nouveaux quartiers
  await buildDistricts({ scene, k, kd, col, veg, keep, interact, anims, W, inter, rnd, spots }, progress, nextFrame);
  progress(0.82, 'Les arbres');
  await nextFrame();
  // grille des zones sans arbres
  const KC = 32, kgrid = new Map();
  for (const e of keep) {
    const [kx, kz, kr] = e;
    for (let gx = Math.floor((kx - kr) / KC); gx <= Math.floor((kx + kr) / KC); gx++)
      for (let gz = Math.floor((kz - kr) / KC); gz <= Math.floor((kz + kr) / KC); gz++) {
        const key = gx * 7919 + gz;
        if (!kgrid.has(key)) kgrid.set(key, []);
        kgrid.get(key).push(e);
      }
  }
  const blocked2 = (x, z) => {
    const a = kgrid.get(Math.floor(x / KC) * 7919 + Math.floor(z / KC));
    if (a) for (const [kx, kz, kr] of a) if (Math.hypot(x - kx, z - kz) < kr) return true;
    return false;
  };
  const R = WORLD.radius + 25;
  for (let x = -R; x < R; x += 4.3)
    for (let z = -R; z < R; z += 4.3) {
      const px = x + (rnd() - 0.5) * 3.8, pz = z + (rnd() - 0.5) * 3.8;
      const r = Math.hypot(px, pz);
      if (r > R) continue;
      const d = forestDensity(px, pz);
      const rim = r > 470;
      const inForest = Math.hypot(px - FOREST.x, pz - FOREST.z) < FOREST.r + 5;
      const prob = rim ? d * 0.5 : inForest ? d * 0.62 : d * 0.55;
      if (rnd() > prob) continue;
      if (!isOpenGround(px, pz) || blocked2(px, pz)) continue;
      if (pondDp(px, pz) < 1.5 || lakeDp(px, pz) < 1.25 || streamDist(px, pz) < 4.5) continue;
      const y = groundAt(px, pz);
      const inBois = Math.hypot(px - 100, pz + 108) < 66;
      const inChap = Math.hypot(px + 100, pz + 98) < 72;
      const q = rnd();
      if (rim) {
        if (q < 0.5) veg.pine(px, y, pz, 1.3 + rnd() * 0.7);
        else veg.tall(px, y, pz, 1.2 + rnd() * 0.5, rnd() < 0.5 ? 'yellow' : 'forest', true);
      } else if (inForest) {
        if (q < 0.4) veg.tall(px, y, pz, 1.0 + rnd() * 0.5, rnd() < 0.7 ? 'forest' : 'yellow');
        else if (q < 0.75) veg.pine(px, y, pz, 1.0 + rnd() * 0.6);
        else veg.round(px, y, pz, 0.9 + rnd() * 0.45, rnd() < 0.25 ? 'autumn' : 'green');
      } else if (inChap) {
        if (q < 0.8) veg.tall(px, y, pz, 0.9 + rnd() * 0.4, 'yellow');
        else veg.round(px, y, pz, 0.9 + rnd() * 0.3, 'green');
      } else if (inBois) {
        if (q < 0.55) veg.tall(px, y, pz, 0.9 + rnd() * 0.45, rnd() < 0.6 ? 'forest' : 'yellow');
        else if (q < 0.8) veg.pine(px, y, pz, 0.9 + rnd() * 0.5);
        else veg.round(px, y, pz, 0.8 + rnd() * 0.4, rnd() < 0.3 ? 'autumn' : 'green');
      } else {
        if (q < 0.5) veg.round(px, y, pz, 0.75 + rnd() * 0.5, rnd() < 0.5 ? 'yellow' : 'green');
        else if (q < 0.75) veg.tall(px, y, pz, 0.8 + rnd() * 0.4, 'yellow');
        else veg.bush(px, y, pz, 1 + rnd() * 0.6);
      }
      if (!rim && rnd() < (inForest ? 0.3 : 0.5)) veg.bush(px + (rnd() - 0.5) * 5, groundAt(px, pz), pz + (rnd() - 0.5) * 5, 0.8 + rnd() * 0.5);
    }
  // herbes et fleurs
  for (let i = 0; i < 26000; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 460;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!isOpenGround(x, z) || pondDp(x, z) < 1.1 || lakeDp(x, z) < 1.1 || fieldAt(x, z)) continue;
    if (coreMask(x, z) > 0.5 && Math.abs(z) < 9 && x > -150 && x < 130) continue;
    if (Math.hypot(x, z) < PLAZA.r + 1) continue;
    if (x > 78 && x < 126 && z > 68 && z < 100) continue;
    if (blocked2(x, z) && coreMask(x, z) > 0.5) continue;
    veg.tuft(x, groundAt(x, z), z);
  }
  const fcol = ['#ffffff', '#ffd166', '#ff8fab', '#c77dff', '#ffffff', '#8ecae6'];
  for (let p = 0; p < 240; p++) {
    const a = rnd() * TAU, r = 30 + rnd() * 430;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (coreMask(cx, cz) > 0.8) continue;
    // coquelicots rouges autour de leur quartier
    const poppy = Math.hypot(cx + 300, cz - 205) < 150;
    const c = poppy && p % 3 ? '#e63946' : fcol[p % fcol.length];
    for (let i = 0; i < 12; i++) {
      const x = cx + (rnd() - 0.5) * 6, z = cz + (rnd() - 0.5) * 6;
      if (!isOpenGround(x, z) || pondDp(x, z) < 1.2 || lakeDp(x, z) < 1.2 || streamDist(x, z) < 3 || fieldAt(x, z)) continue;
      veg.flower(x, groundAt(x, z), z, c);
    }
  }
  for (const [x, z, r] of veg.trunkColliders) {
    const y = groundAt(x, z);
    col.circle(x, z, r, y - 1, y + 6, { cam: true });
  }
  scene.add(veg.build());

  // ---------- Fusion ----------
  progress(0.9, 'Les dernières touches');
  await nextFrame();
  scene.add(solid.build(SOLID_MAT(), { name: 'solid' }));
  const dm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  scene.add(decal.build(dm, { cast: false, name: 'decal' }));

  W.lake = LAKE;
  return { col, anims, interact, W, veg, inter, spots };
}

// ---------- Ciel, nuages, rayons de soleil ----------
export function buildSky(scene, sunDir) {
  const geo = new THREE.SphereGeometry(440, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color('#1592e6') },
      mid: { value: new THREE.Color('#5cc2f2') },
      hor: { value: new THREE.Color('#bfe6f2') },
      sun: { value: sunDir.clone().normalize() },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 sun; varying vec3 vP;
      void main(){ float h = vP.y; vec3 c = mix(hor, mid, smoothstep(-0.01, 0.22, h)); c = mix(c, top, smoothstep(0.22, 0.8, h));
      float s = max(dot(vP, sun), 0.0); c += vec3(1.0,0.93,0.75) * (pow(s, 400.0) * 1.6 + pow(s, 12.0) * 0.18);
      gl_FragColor = vec4(c, 1.0); }`,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.name = 'sky';
  scene.add(sky);

  const clouds = new THREE.Group();
  // gros nuages ronds et lumineux, à base aplatie
  const cm = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#d9ecf8', emissiveIntensity: 0.55, fog: false });
  const cg = new THREE.IcosahedronGeometry(1, 2);
  const rnd = mulberry32(5);
  for (let i = 0; i < 18; i++) {
    const c = new THREE.Group();
    const n = 5 + Math.floor(rnd() * 5);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(cg, cm);
      const mid = 1 - Math.abs(j - (n - 1) / 2) / n;
      const s = (5 + rnd() * 5) * (0.7 + mid * 0.7);
      m.scale.set(s * 1.25, s * 0.85, s);
      m.position.set((j - n / 2) * 6.5 + rnd() * 3, s * 0.25 + rnd() * 2, (rnd() - 0.5) * 7);
      c.add(m);
    }
    const a = rnd() * TAU, r = 110 + rnd() * 250;
    c.position.set(Math.cos(a) * r, 80 + rnd() * 45, Math.sin(a) * r);
    c.rotation.y = rnd() * TAU;
    clouds.add(c);
  }
  scene.add(clouds);

  // rayons de lumière (plans additifs croisés)
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 256;
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, 'rgba(255,248,220,0)');
  grd.addColorStop(0.25, 'rgba(255,248,220,0.9)');
  grd.addColorStop(1, 'rgba(255,248,220,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 256);
  const hg = g.createLinearGradient(0, 0, 64, 0);
  hg.addColorStop(0, 'rgba(0,0,0,1)'); hg.addColorStop(0.5, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = hg;
  g.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(cv);
  const rmat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const rays = new THREE.Group();
  const spots = [[-100, -96, 5], [-90, -110, 4], [-112, -100, 3], [100, -100, 4], [116, -120, 3], [86, -94, 3], [12, 76, 2], [-160, 0, 1], [-345, -290, 6], [-300, -250, 4], [-380, -330, 4], [-260, -300, 3]];
  const tilt = Math.atan2(Math.hypot(sunDir.x, sunDir.z), sunDir.y);
  const yaw = Math.atan2(sunDir.x, sunDir.z);
  for (const [x, z, n] of spots) {
    for (let i = 0; i < n; i++) {
      const w = 3 + rnd() * 4, h = 34;
      const grp = new THREE.Group();
      for (let j = 0; j < 2; j++) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), rmat);
        m.rotation.y = (j * Math.PI) / 2;
        grp.add(m);
      }
      const ox = x + (rnd() - 0.5) * 22, oz = z + (rnd() - 0.5) * 22;
      grp.position.set(ox, groundAt(ox, oz) + h * 0.42, oz);
      grp.rotation.set(0, yaw, 0);
      grp.rotateX(-tilt * 0.9);
      rays.add(grp);
    }
  }
  scene.add(rays);
  return (t, dt, camPos) => {
    sky.position.copy(camPos);
    // les nuages entourent toujours Tibo et dérivent doucement
    clouds.position.set(camPos.x, 0, camPos.z);
    for (const c of clouds.children) {
      c.position.x += dt * 1.6;
      if (c.position.x > 380) c.position.x = -380;
    }
  };
}
