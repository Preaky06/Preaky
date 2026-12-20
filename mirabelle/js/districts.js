// Les nouveaux quartiers de Mirabelle, autour du vieux village :
// la gare, la station-service, les Arcades, la Résidence des Tours, les
// Coquelicots, la ferme, le lac des Saules et la Grande Forêt.
import * as THREE from 'three';
import { G } from './kit.js';
import { groundAt, ROUTES } from './terrain.js';
import { RAIL, ROUNDABOUTS, PAVED, FIELDS, LAKE, WATER_Y, BUS_STOPS, OLD_OAK } from './layout.js';
import { resample, TAU } from './util.js';
import * as P from './props.js';
import * as P2 from './props2.js';
import * as L from './landmarks.js';
import { F } from './interiors.js';
import { placeSign } from './signs.js';

// ---------- Rubans qui épousent le relief (routes, marquages, ballast) ----------
function strip(pts, o0, o1, lift, out, { step = 2, dash = 0 } = {}) {
  const s = resample(pts, step);
  const n = s.map((p, i) => {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l];
  });
  let dist = 0;
  for (let i = 0; i < s.length - 1; i++) {
    const seg = Math.hypot(s[i + 1][0] - s[i][0], s[i + 1][1] - s[i][1]);
    const mid = dist + seg / 2;
    dist += seg;
    if (dash && Math.floor(mid / dash) % 2 === 1) continue;
    const P0 = [], P1 = [];
    for (const [j, arr] of [[i, P0], [i + 1, P1]]) {
      for (const o of [o0, o1]) {
        const x = s[j][0] + n[j][0] * o, z = s[j][1] + n[j][1] * o;
        arr.push([x, groundAt(x, z) + lift, z]);
      }
    }
    out.push(...P0[0], ...P1[0], ...P0[1], ...P0[1], ...P1[0], ...P1[1]);
  }
}
function stripMesh(scene, tris, color, offset = -2, rough = 0.95) {
  // tous les triangles tournés vers le ciel : on remet chaque face à l'endroit
  for (let i = 0; i < tris.length; i += 9) {
    const ux = tris[i + 3] - tris[i], uz = tris[i + 5] - tris[i + 2];
    const vx = tris[i + 6] - tris[i], vz = tris[i + 8] - tris[i + 2];
    if (uz * vx - ux * vz < 0) {
      for (let k = 0; k < 3; k++) { const t = tris[i + 3 + k]; tris[i + 3 + k] = tris[i + 6 + k]; tris[i + 6 + k] = t; }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: rough, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset }));
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

export function buildRoads(ctx) {
  const { scene, k, kd } = ctx;
  const asphalt = [], paint = [], shoulder = [];
  for (const r of ROUTES) {
    const hw = r.w / 2;
    strip(r.pts, -hw, hw, 0.08, asphalt);
    strip(r.pts, -hw - 0.9, -hw, 0.065, shoulder);
    strip(r.pts, hw, hw + 0.9, 0.065, shoulder);
    if (r.pts.length > 2 || r.w >= 7) {
      const inner = r.pts.length > 3 ? r.pts.slice(1, -1) : r.pts;
      strip(inner, -0.09, 0.09, 0.1, paint, { step: 1.5, dash: 3 });
      strip(r.pts, -hw + 0.25, -hw + 0.4, 0.1, paint);
      strip(r.pts, hw - 0.4, hw - 0.25, 0.1, paint);
    }
  }
  stripMesh(scene, asphalt, '#64676d', -3);
  stripMesh(scene, shoulder, '#c9bd9d', -2);
  stripMesh(scene, paint, '#f1ede1', -5);
  // ronds-points
  for (const rb of ROUNDABOUTS) {
    const y = groundAt(rb.x, rb.z);
    kd.cyl(rb.r + 1.2, 0.12, '#c9bd9d', rb.x, y - 0.04, rb.z, 28);
    kd.cyl(rb.r, 0.14, '#64676d', rb.x, y - 0.04, rb.z, 28);
    k.cyl(3.4, 0.35, '#e6e0d3', rb.x, y, rb.z, 20);
    k.cyl(3.1, 0.38, '#7cc443', rb.x, y, rb.z, 20);
    ctx.veg.round(rb.x, y + 0.35, rb.z, 0.9, 'green');
    ctx.col.circle(rb.x, rb.z, 3.4, y - 1, y + 0.35);
  }
  // parkings et parvis
  for (const [x0, z0, x1, z1] of PAVED) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const y = groundAt(cx, cz);
    kd.box(x1 - x0 + 0.6, 0.12, z1 - z0 + 0.6, '#d8d1c1', cx, y - 0.05, cz);
    kd.box(x1 - x0, 0.13, z1 - z0, '#6e7177', cx, y - 0.05, cz);
  }
  // voie ferrée
  const ballast = [], line = [RAIL.x0 - 4, RAIL.x1 + 4];
  strip([[line[0], RAIL.z], [line[1], RAIL.z]], -2.1, 2.1, 0.1, ballast, { step: 3 });
  stripMesh(scene, ballast, '#9a9084', -2);
  for (let x = line[0]; x <= line[1]; x += 0.9) k.box(0.32, 0.14, 2.5, '#6b4a33', x, groundAt(x, RAIL.z) + 0.1, RAIL.z);
  for (let x = line[0]; x < line[1]; x += 12) {
    for (const s of [-0.75, 0.75]) {
      const y0 = groundAt(x, RAIL.z + s), y1 = groundAt(x + 12, RAIL.z + s);
      k.box(12, 0.14, 0.12, '#8d99ae', x + 6, (y0 + y1) / 2 + 0.24, RAIL.z + s);
    }
  }
  for (const x of [line[0] + 1, line[1] - 1]) {
    const y = groundAt(x, RAIL.z);
    k.box(0.6, 1.1, 2.8, '#c1121f', x, y + 0.2, RAIL.z);
    k.box(0.62, 0.2, 2.82, '#f4f1ea', x, y + 0.9, RAIL.z);
    ctx.col.box(x, RAIL.z, 0.8, 3, 0, y - 1, y + 1.3);
  }
}

// ---------- Arrêts de bus ----------
export function buildBusStops(ctx) {
  const { scene, k, col, interact } = ctx;
  for (const b of BUS_STOPS) {
    if (b.id !== 'grandrue') {
      L.busShelter(k, col, b.x, b.z, b.ry);
      const p = P.toWorld(b.x, b.z, b.ry, -1.6, 1.1);
      const y = groundAt(p[0], p[1]);
      k.box(0.1, 2.6, 0.1, '#4d5660', p[0], y, p[1]);
      placeSign(scene, 'BUS', p[0], y + 2.75, p[1], b.ry, 0.8, 0.5, { bg: '#3c86c6', fg: '#fff', double: true, thick: 0.02, texH: 48 });
    }
    interact.push({ x: b.out[0], z: b.out[1], r: 2.4, label: 'Prendre le bus', kind: 'bus', stop: b.id });
  }
}

// ---------- La Gare ----------
function gare(ctx) {
  const { scene, k, col, veg, keep, inter, spots, interact } = ctx;
  const b = inter.add(k, {
    id: 'gare', name: 'Gare de Mirabelle', x: 15, z: -294, ry: 0, w: 22, d: 11, h: 4.6,
    wall: '#f3e3c3', trim: '#ffffff', inner: '#f6efe0', floor: '#d6cdb9', floorTiles: '#c4b9a3',
    roof: { kind: 'gable', color: '#5b6673', h: 3 },
    door: { x: 0, w: 2.6, h: 2.6, kind: 'slide', color: '#3d5a80' },
    facade: (ks, bb) => {
      for (const x of [-8, -4.4, 4.4, 8]) P.win(ks, x, 1.0, 5.5, 1.6, 2.2, '#ffffff', P.C.glass);
      bb.sign('Gare de Mirabelle', 0, 3.55, 5.68, 7, 0.95, { bg: '#3d5a80', fg: '#ffffff', texH: 96 });
      F.clock(ks, 0, 4.25, 5.62, 0);
      ks.box(9, 0.14, 2.2, '#3d5a80', 0, 2.95, 6.6, 0);
    },
    furnish: (kk, bb) => {
      for (const z of [-1.5, 1.2]) for (const x of [-6.5, -2.5]) F.bench(kk, bb, x, z, z < 0 ? 0 : Math.PI, 3);
      F.counter(kk, bb, 6.5, -3.2, 0, 4.5, 0.9, '#3d5a80', '#efe6d2', true);
      kk.box(4.8, 1.3, 0.08, '#e9edf0', 6.5, 1.0, -5.1);
      F.bench(kk, bb, 7.2, 3.2, Math.PI, 2.4);
      F.plant(kk, bb, -9.8, -4.2, 1);
      F.plant(kk, bb, 9.8, 4.2, 1);
      kk.box(0.9, 1.9, 0.7, '#e63946', -9.6, 0, 3.6);
      kk.box(0.6, 0.6, 0.05, '#9fc7dc', -9.6, 0.9, 3.96);
      F.clock(kk, -3, 2.6, -5.15, 0);
    },
  });
  placeSign(scene, ['Départs', '10:12  Lac des Saules', '10:47  Grand-Bourg'], ...xyz(b, -2, 2.2, -5.12), 0, 3.2, 1.2, { bg: '#1d2b3a', fg: '#ffd84a', texH: 160 });
  placeSign(scene, 'Guichet', ...xyz(b, 6.5, 2.35, -5.0), 0, 2, 0.5, { bg: '#3d5a80', fg: '#fff', texH: 64 });
  spots.gare = [...xyz(b, -6.5, 0.6, 1.2)];
  keep.push([15, -294, 18]);
  // quai et abri
  const pz0 = -300, pz1 = -316.6, px0 = -32, px1 = 70;
  const py = groundAt(15, -308);
  k.box(px1 - px0, 0.4, pz0 - pz1, '#cfc8b9', (px0 + px1) / 2, py, (pz0 + pz1) / 2);
  k.box(px1 - px0, 0.06, 0.4, '#f2c94c', (px0 + px1) / 2, py + 0.4, pz1 + 0.5);
  col.box((px0 + px1) / 2, (pz0 + pz1) / 2, px1 - px0, pz0 - pz1, 0, py - 1, py + 0.4);
  for (let x = -6; x <= 36; x += 6) {
    k.box(0.22, 3.6, 0.22, '#3d5a80', x, py + 0.4, -309);
    col.circle(x, -309, 0.2, py, py + 4);
  }
  k.box(46, 0.25, 6, '#5b6673', 15, py + 4, -309);
  k.box(46.4, 0.4, 0.2, '#3d5a80', 15, py + 3.9, -306);
  for (const x of [2, 14, 26]) P.bench(k, col, x, -304.2, 0);
  placeSign(scene, 'Voie 1', 15, py + 3.6, -311.9, Math.PI, 2.2, 0.55, { bg: '#3d5a80', fg: '#fff', double: true, texH: 64 });
  keep.push([15, -308, 50]);
  // le train
  let tx = 60;
  P2.trainCar(k, col, tx, RAIL.z, 'loco', '#d62828');
  tx -= 12.2;
  for (let i = 0; i < 2; i++) { P2.trainCar(k, col, tx, RAIL.z, 'car', i ? '#3d5a80' : '#2a9d8f'); tx -= 13.4; }
  interact.push({ x: 63, z: -316, r: 2.6, label: 'Klaxonner', kind: 'horn' });
  // château d'eau, entrepôts, conteneurs
  P2.waterTower(k, col, -42, -300);
  keep.push([-42, -300, 8]);
  for (const [x, w, d, c] of [[100, 24, 14, '#b56a4a'], [138, 20, 12, '#8d99ae']]) {
    const z = -298, y = groundAt(x, z);
    k.box(w, 7, d, c, x, y, z);
    k.part(G.prism(), '#5b6673', x, y + 7, z, w + 0.6, 2.2, d + 0.6, 0, 0, 0);
    k.box(5, 4.4, 0.1, '#d9d9d9', x - w / 4, y, z + d / 2 + 0.02);
    for (let i = 0; i < 9; i++) k.box(5, 0.05, 0.14, '#b9b9b9', x - w / 4, y + 0.4 + i * 0.45, z + d / 2 + 0.05);
    k.box(1.1, 2.2, 0.1, '#3c4148', x + w / 4, y, z + d / 2 + 0.02);
    col.box(x, z, w, d, 0, y - 1, y + 9);
    keep.push([x, z, 14]);
  }
  P2.container(k, col, 162, -286, 0, '#e76f51');
  P2.container(k, col, 165.5, -286, 0, '#2a9d8f');
  P2.container(k, null, 162, -286, 0, '#f4a261', groundAt(162, -286) + 2.6);
  P2.container(k, col, 172, -298, Math.PI / 2, '#457b9d');
  keep.push([166, -290, 12]);
  for (let i = 0; i < 6; i++) P.crate(k, col, 120 + (i % 3) * 1.1, -287 - Math.floor(i / 3) * 1.1, 0, 1, 0.1 * i);
  // parvis : voitures, lampadaires, jardinières
  const cars = [[-12, -270, 0], [-8.5, -270, 0], [-5, -270, 0], [30, -270, 0], [40, -284, Math.PI], [44, -284, Math.PI]];
  cars.forEach(([x, z, r], i) => P2.car(k, col, x, z, r, P2.CAR_COLORS[(i * 3) % P2.CAR_COLORS.length]));
  P2.car(k, col, 22, -284, Math.PI, '#f4d35e');
  placeSign(scene, 'TAXI', 22, groundAt(22, -284) + 1.75, -284, 0, 0.7, 0.22, { bg: '#1d1f22', fg: '#f4d35e', double: true, texH: 32 });
  P2.parkingLines(ctx.kd, -18, -276, 0, -262, 'x', 3.5, 5);
  for (const x of [-16, 46]) for (const z of [-286, -266]) P2.streetLamp(k, col, x, z, x < 0 ? Math.PI / 2 : -Math.PI / 2);
  for (const x of [-4, 34]) {
    const y = groundAt(x, -287);
    k.box(2, 0.5, 2, '#d6cdb9', x, y, -287);
    veg.round(x, y + 0.5, -287, 0.75, 'green');
    col.box(x, -287, 2, 2, 0, y - 1, y + 0.5);
  }
  for (let i = 0; i < 5; i++) P.lamp(k, col, -24 + i * 22, -302.5);
}

// ---------- Station-service ----------
function station(ctx) {
  const { scene, k, col, keep, inter, spots, anims } = ctx;
  const cx = -220, cz = -118;
  const y = groundAt(cx, cz);
  // auvent sur 4 piliers
  for (const sx of [-6, 6]) for (const sz of [-4, 4]) {
    k.box(0.5, 5, 0.5, '#f1f1f1', cx + sx, y, cz + sz);
    col.circle(cx + sx, cz + sz, 0.35, y - 1, y + 5);
  }
  k.box(16, 0.7, 12, '#f1f1f1', cx, y + 5, cz);
  k.box(16.2, 0.5, 12.2, '#e63946', cx, y + 5.3, cz);
  k.box(14, 0.05, 10, '#fff6c8', cx, y + 4.97, cz);
  col.box(cx, cz, 16, 12, 0, y + 5, y + 5.8);
  for (const [ry, dz] of [[0, 6.12], [Math.PI, -6.12]]) placeSign(scene, 'Relais Mirabelle', cx, y + 5.55, cz + dz, ry, 7, 0.5, { bg: '#e63946', fg: '#ffffff', texH: 64 });
  for (const sz of [-2.6, 2.6]) {
    k.box(6.4, 0.25, 1.3, '#d6cdb9', cx, y, cz + sz);
    col.box(cx, cz + sz, 6.4, 1.3, 0, y - 1, y + 0.25);
    for (const sx of [-1.8, 1.8]) P2.fuelPump(k, col, cx + sx, cz + sz, sz < 0 ? 0 : Math.PI, sx < 0 ? '#e63946' : '#2a9d8f');
  }
  P2.car(k, col, cx - 1.8, cz - 5.2, Math.PI / 2, '#457b9d');
  P2.car(k, col, cx + 1.8, cz + 0.1, -Math.PI / 2, '#f4d35e');
  // totem des prix
  const ty = groundAt(-235, -101);
  k.box(0.5, 6, 0.5, '#3c4148', -235, ty, -101);
  k.box(2.6, 3.2, 0.5, '#f1f1f1', -235, ty + 3.4, -101);
  for (const ry of [Math.PI / 2, -Math.PI / 2]) placeSign(scene, ['Relais', 'Gazole 1,72', 'SP95 1,84'], -235 + Math.sin(ry) * 0.27, ty + 5.0, -101, ry, 2.4, 2.9, { bg: '#e63946', fg: '#fff', texH: 160 });
  col.circle(-235, -101, 0.4, ty - 1, ty + 6);
  // la boutique (on peut entrer)
  const b = inter.add(k, {
    id: 'station', name: 'Boutique du Relais', x: -202, z: -119, ry: -Math.PI / 2, w: 12, d: 9, h: 3.6,
    wall: '#f1f1f1', trim: '#e63946', inner: '#f8f6f0', floor: '#e9e5dc', floorTiles: '#d8d2c4',
    roof: { kind: 'flat', color: '#b8b2a7' },
    door: { x: 2.8, w: 2.2, kind: 'slide', color: '#3c4148' },
    facade: (ks, bb) => {
      ks.box(6.5, 2.0, 0.12, '#9fcfe0', -2.6, 0.5, 4.52);
      ks.box(6.7, 0.12, 0.16, '#3c4148', -2.6, 2.5, 4.55);
      bb.sign('Boutique', 0, 3.25, 4.72, 5, 0.6, { bg: '#e63946', fg: '#fff', texH: 64 });
    },
    furnish: (kk, bb) => {
      F.counter(kk, bb, 2.6, 1.5, Math.PI, 2.8, 0.8, '#e63946', '#f1f1f1', true);
      F.shelf(kk, bb, -2.5, 0.8, 0, 3.6, 0.6, 1.5, '#e7e2d6', 2);
      F.shelf(kk, bb, -2.5, -0.4, Math.PI, 3.6, 0.6, 1.5, '#e7e2d6', 5);
      F.fridge(kk, bb, -3, -3.9, 0, 4.4, 1);
      F.fridge(kk, bb, 2.2, -3.9, 0, 2.6, 4);
      kk.box(1.2, 0.9, 0.7, '#3c86c6', 4.9, 0, -2.6);
      kk.box(1.1, 0.12, 0.6, '#bfe6f0', 4.9, 0.9, -2.6);
      kk.box(0.6, 1.5, 0.5, '#3c4148', 5.3, 0, 0.6);
      kk.box(0.4, 0.3, 0.05, '#f2c94c', 5.3, 1.1, 0.86);
      F.plant(kk, bb, -5.3, 3.6, 0.9);
    },
  });
  spots.station = [...xyz(b, 2.0, 1.02, 1.5)];
  keep.push([-205, -119, 12], [cx, cz, 14]);
  // station de lavage
  const wx = -201, wz = -136.5, wy = groundAt(wx, wz);
  for (const s of [-1, 1]) {
    k.box(8, 3.4, 0.3, '#f1f1f1', wx, wy, wz + s * 2.6);
    col.box(wx, wz + s * 2.6, 8, 0.3, 0, wy - 1, wy + 3.4);
  }
  k.box(8.4, 0.4, 5.6, '#3c86c6', wx, wy + 3.4, wz);
  for (const ry of [Math.PI / 2, -Math.PI / 2]) placeSign(scene, 'Lavage', wx + Math.sin(ry) * 4.22, wy + 3.6, wz, ry, 3, 0.36, { bg: '#3c86c6', fg: '#fff', texH: 48 });
  const brushes = [];
  const bm = new THREE.MeshStandardMaterial({ color: '#4cc9f0', roughness: 0.9 });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.8, 10), bm);
    m.position.set(wx, wy + 1.6, wz + s * 1.75);
    m.castShadow = true;
    scene.add(m);
    brushes.push(m);
  }
  ctx.W.carWash = { x: wx, z: wz, brushes };
  anims.push((t, dt) => { for (const m of brushes) m.rotation.y += dt * (ctx.W.carWash.spin || 0.4); });
  // gonfleur, bouteilles de gaz, poubelles
  k.box(0.5, 1.4, 0.4, '#2a9d8f', -205, groundAt(-205, -103), -103);
  col.circle(-205, -103, 0.35, -5, 5);
  const gy = groundAt(-196, -104);
  k.box(1.6, 1.4, 1, '#d9d9d9', -196, gy, -104);
  for (let i = 0; i < 3; i++) k.cyl(0.2, 0.7, '#3c86c6', -196.5 + i * 0.5, gy + 0.05, -104, 8);
  col.box(-196, -104, 1.6, 1, 0, gy - 1, gy + 1.4);
  P.trashBin(k, col, -214, -109, '#e63946');
  P.trashBin(k, col, -226, -127, '#e63946');
  P2.car(k, col, -196, -109, Math.PI, '#8d99ae');
}

// ---------- Les Arcades ----------
function arcades(ctx) {
  const { scene, k, kd, col, veg, keep, inter, spots, interact } = ctx;
  // supermarché
  const sm = inter.add(k, {
    id: 'super', name: 'Super Mirabelle', x: 362, z: 40, ry: -Math.PI / 2, w: 30, d: 20, h: 5,
    wall: '#f4f1ea', trim: '#2a9d8f', inner: '#fbfaf6', floor: '#ebe7de', floorTiles: '#dcd6c8',
    roof: { kind: 'flat', color: '#b8b2a7' }, windows: false,
    door: { x: 0, w: 3.2, h: 2.6, kind: 'slide', color: '#2a9d8f' },
    facade: (ks, bb) => {
      for (const s of [-1, 1]) ks.box(9.5, 2.4, 0.12, '#9fcfe0', s * 8, 0.4, 10.02);
      ks.box(30.4, 0.9, 0.3, '#2a9d8f', 0, 3.1, 10.1);
      bb.sign('SUPER MIRABELLE', 0, 4.35, 10.22, 12, 1.1, { bg: '#2a9d8f', fg: '#ffffff', texH: 96 });
      ks.box(5, 0.15, 2.4, '#2a9d8f', 0, 2.8, 11.2);
    },
    furnish: (kk, bb) => {
      for (const x of [-11, -6.5, -2, 2.5, 7]) {
        F.shelf(kk, bb, x - 0.32, -1.5, Math.PI / 2, 9, 0.6, 1.9, '#e7e2d6', Math.round(x + 20));
        F.shelf(kk, bb, x + 0.32, -1.5, -Math.PI / 2, 9, 0.6, 1.9, '#e7e2d6', Math.round(x + 31));
      }
      for (const x of [-12, -8, -4]) F.fridge(kk, bb, x, -9.2, 0, 3.8, Math.round(-x));
      F.fridge(kk, bb, 1.5, -9.2, 0, 3.8, 9);
      for (const x of [-10, -5.5, -1]) F.counter(kk, bb, x, 6.2, 0, 2.6, 0.8, '#2a9d8f', '#f1f1f1', true);
      // étal de fruits et légumes
      for (const [x, z, c] of [[9, 3, '#e63946'], [11, 3, '#f4a261'], [13, 3, '#8ac926'], [9, 5.2, '#ffd23f'], [11, 5.2, '#6a4c93'], [13, 5.2, '#2a9d8f']]) {
        kk.box(1.7, 0.75, 1.5, '#b98a5e', x, 0, z);
        for (let i = 0; i < 6; i++) kk.ico(0.13, 0.13, 0.13, c, x - 0.5 + (i % 3) * 0.5, 0.88, z - 0.3 + Math.floor(i / 3) * 0.6, 0);
        bb.cbox(x, z, 1.7, 1.5, 0.8);
      }
      // chariots
      for (let i = 0; i < 4; i++) {
        const x = 11.5, z = 8.2 - i * 0.45;
        kk.box(0.6, 0.45, 0.9, '#9aa3ab', x, 0.45, z);
        kk.box(0.05, 0.45, 0.05, '#555', x - 0.25, 0, z);
      }
      bb.cbox(11.5, 7.5, 0.8, 1.8, 1);
      F.plant(kk, bb, -14, 9, 1.1);
      F.plant(kk, bb, 14, -9, 1.1);
    },
  });
  for (const [txt, x] of [['Frais', -8], ['Épicerie', 0], ['Boissons', 8]]) placeSign(scene, txt, ...xyz(sm, x, 3.2, -9.55), sm.ry, 3, 0.6, { bg: '#2a9d8f', fg: '#fff', texH: 64 });
  keep.push([362, 40, 22]);
  // boutiques au nord du parking
  const toys = inter.add(k, {
    id: 'jouets', name: 'Le Coffre à Jouets', x: 290, z: -5, ry: 0, w: 14, d: 10, h: 4,
    wall: '#ffd6e0', trim: '#ffffff', inner: '#fff5f8', floor: '#f2c6a0', floorTiles: '#ead1b0',
    roof: { kind: 'gable', color: '#3c86c6', h: 2.4 },
    door: { x: 4, w: 1.5, kind: 'swing', color: '#3c86c6' },
    facade: (ks, bb) => {
      ks.box(7.5, 2.0, 0.12, '#9fcfe0', -2.2, 0.6, 5.02);
      const n = 10, aw = 13;
      for (let i = 0; i < n; i++) ks.box(aw / n + 0.01, 0.1, 1.6, i % 2 ? '#ffffff' : '#3c86c6', -aw / 2 + (aw / n) * (i + 0.5), 2.95, 5.8, 0, 0.42, 0);
      bb.sign('Le Coffre à Jouets', 0, 3.45, 5.2, 8, 0.8, { bg: '#3c86c6', fg: '#fff', texH: 96 });
    },
    furnish: (kk, bb) => {
      F.shelf(kk, bb, -4.5, -4.2, 0, 4, 0.6, 1.9, '#ffffff', 11);
      F.shelf(kk, bb, 2.5, -4.2, 0, 4, 0.6, 1.9, '#ffffff', 23);
      // table des peluches
      kk.box(3.2, 0.75, 1.8, '#f2c94c', -1.5, 0, 0.3);
      bb.cbox(-1.5, 0.3, 3.2, 1.8, 0.8);
      for (const [x, z, c] of [[-2.6, -0.1, '#b5835a'], [-1.8, 0.6, '#f4f1ea'], [-0.6, -0.1, '#ef8fb1'], [-0.4, 0.8, '#8ecae6']]) bear(kk, x, 0.75, z, c);
      // train électrique
      kk.box(2.4, 0.7, 1.4, '#3c86c6', 4.3, 0, 1.6);
      kk.box(2.0, 0.04, 0.08, '#555', 4.3, 0.72, 1.6);
      for (let i = 0; i < 3; i++) kk.box(0.4, 0.25, 0.22, ['#e63946', '#2a9d8f', '#f4a261'][i], 3.7 + i * 0.5, 0.74, 1.6);
      bb.cbox(4.3, 1.6, 2.4, 1.4, 0.8);
      // fusée et ballons
      kk.cyl(0.35, 1.6, '#f1f1f1', -5.6, 0, 2.6, 10);
      kk.cone(0.35, 0.7, '#e63946', -5.6, 1.6, 2.6, 10);
      for (const s of [-1, 1]) kk.box(0.06, 0.6, 0.5, '#e63946', -5.6 + s * 0.38, 0, 2.6);
      bb.ccircle(-5.6, 2.6, 0.45, 2.3);
      for (let i = 0; i < 5; i++) kk.ico(0.25, 0.25, 0.25, ['#e63946', '#ffd23f', '#3c86c6', '#8ac926', '#ff8c42'][i], -6 + i * 0.5, 0.25, -2.6, 1);
      F.counter(kk, bb, 4.2, -1.6, Math.PI, 2.4, 0.8, '#3c86c6', '#ffffff', true);
    },
  });
  spots.arcades = [...xyz(toys, -1.2, 1.0, 0.3)];
  const crepe = inter.add(k, {
    id: 'creperie', name: 'Crêperie des Arcades', x: 312, z: -5, ry: 0, w: 12, d: 10, h: 4,
    wall: '#d8e2dc', trim: '#ffffff', inner: '#fbf5ec', floor: '#b98a5e',
    roof: { kind: 'gable', color: '#3d5a80', h: 2.4 },
    door: { x: -3.5, w: 1.5, kind: 'swing', color: '#3d5a80' },
    facade: (ks, bb) => {
      ks.box(5, 2.0, 0.12, '#9fcfe0', 2, 0.6, 5.02);
      const n = 9, aw = 11;
      for (let i = 0; i < n; i++) ks.box(aw / n + 0.01, 0.1, 1.6, i % 2 ? '#ffffff' : '#3d5a80', -aw / 2 + (aw / n) * (i + 0.5), 2.95, 5.8, 0, 0.42, 0);
      bb.sign('Crêperie', 0, 3.45, 5.2, 6, 0.8, { bg: '#3d5a80', fg: '#fff', texH: 96 });
    },
    furnish: (kk, bb) => {
      F.counter(kk, bb, 2.5, -3.4, 0, 5, 0.9, '#3d5a80', '#efe6d2', false);
      for (const x of [0.8, 2.5, 4.2]) {
        kk.cyl(0.38, 0.06, '#2b2f35', x, 0.98, -3.4, 14);
        kk.cyl(0.3, 0.01, '#f2c26b', x, 1.04, -3.4, 14);
      }
      for (const [x, z] of [[-3.5, -1.5], [-3.5, 2], [0.5, 1.5], [3.8, 1.6]]) F.table(kk, bb, x, z, 1.0, 1.0, '#b98a5e', 2, '#d95d39', true);
      F.plant(kk, bb, -5.3, -4.3, 0.9);
    },
  });
  interact.push({ x: xyz(crepe, 2.5, 0, -2.4)[0], z: xyz(crepe, 2.5, 0, -2.4)[2], r: 1.8, label: 'Goûter une crêpe', kind: 'crepe' });
  const r = P.shop(k, col, 336, -6, 0, { w: 14, d: 11, h: 6, wall: '#f2c94c', awning: ['#3c4148', '#f2c94c'], signBg: '#3c4148' });
  placeSign(scene, 'Bricolo', r.signPos[0], r.signY, r.signPos[1], 0, r.signW, 1.0, { bg: '#3c4148', fg: '#f2c94c', texH: 96 });
  keep.push([290, -5, 10], [312, -5, 10], [336, -6, 10]);
  // parking
  P2.parkingLines(kd, 274, 10, 340, 70, 'x', 2.9, 5.2);
  for (let i = 0; i < 18; i++) {
    const row = i % 2, x = 276.5 + Math.floor(i / 2) * 6.6 + (i % 3) * 0.4;
    const z = row ? 67.4 : 12.6;
    if ((i * 7) % 5 === 1) continue;
    P2.car(k, col, x, z, row ? Math.PI : 0, P2.CAR_COLORS[(i * 7) % P2.CAR_COLORS.length], i % 6 === 0 ? 'van' : 'car');
  }
  for (const x of [290, 320]) {
    const y = groundAt(x, 40);
    k.box(3, 1.1, 1.6, '#9aa3ab', x, y, 40);
    for (let i = 0; i < 4; i++) k.box(0.6, 0.6, 0.9, '#9aa3ab', x - 1 + i * 0.6, y + 0.3, 40);
    col.box(x, 40, 3, 1.6, 0, y - 1, y + 1.1);
  }
  for (const x of [284, 304, 324]) for (const z of [30, 50]) P2.streetLamp(k, col, x, z, z < 40 ? 0 : Math.PI);
  for (let x = 274; x <= 340; x += 11) {
    veg.round(x, groundAt(x, 80), 80, 0.75, 'green');
    keep.push([x, 80, 3]);
  }
  for (const x of [283, 305, 327]) P.bench(k, col, x, 77.2, 0);
  P.trashBin(k, col, 278, 76);
  P.trashBin(k, col, 340, 3, '#2a9d8f');
}

function bear(k, x, y, z, c) {
  k.ico(0.22, 0.24, 0.18, c, x, y + 0.22, z, 1);
  k.ico(0.17, 0.16, 0.16, c, x, y + 0.55, z, 1);
  for (const s of [-1, 1]) {
    k.ico(0.07, 0.07, 0.05, c, x + s * 0.13, y + 0.68, z, 0);
    k.ico(0.08, 0.1, 0.08, c, x + s * 0.2, y + 0.1, z + 0.06, 0);
    k.sph(0.025, 0.025, 0.02, '#1d1a1a', x + s * 0.06, y + 0.58, z + 0.15, 4, 3);
  }
  k.ico(0.06, 0.05, 0.05, '#f4e3cf', x, y + 0.52, z + 0.14, 0);
}

// ---------- Résidence des Tours ----------
function tours(ctx) {
  const { scene, k, kd, col, veg, keep, spots } = ctx;
  P2.apartment(k, col, 300, -233, 0, { w: 24, floors: 6, wall: '#f2e3c6', accent: '#e76f51' });
  P2.apartment(k, col, 342, -196, -Math.PI / 2, { w: 22, floors: 5, wall: '#cfe0e8', accent: '#3c86c6', band: '#b7cbd6' });
  P2.apartment(k, col, 305, -148, Math.PI, { w: 24, floors: 5, wall: '#f0d0c8', accent: '#2a9d8f', band: '#e0b8ae' });
  keep.push([300, -233, 16], [342, -196, 16], [305, -148, 16]);
  placeSign(scene, 'Résidence des Tours', 300, groundAt(300, -233) + 3.9, -226.2, 0, 4.4, 0.5, { bg: '#e76f51', fg: '#fff', texH: 48 });
  // terrain de basket
  const bx = 283, bz = -192, by = groundAt(bx, bz);
  kd.box(15, 0.1, 26, '#d9734e', bx, by - 0.03, bz);
  kd.box(13, 0.11, 0.12, '#ffffff', bx, by - 0.03, bz);
  for (const s of [-1, 1]) {
    kd.box(13, 0.11, 0.12, '#ffffff', bx, by - 0.03, bz + s * 12);
    kd.box(0.12, 0.11, 24, '#ffffff', bx + s * 6.5, by - 0.03, bz);
    kd.box(3.6, 0.105, 5, '#c2603d', bx, by - 0.03, bz + s * 9.5);
    L.hoop(k, col, bx, bz + s * 12.4, s > 0 ? Math.PI : 0);
  }
  kd.cyl(1.8, 0.105, '#c2603d', bx, by - 0.03, bz, 18);
  keep.push([bx, bz, 15]);
  // skatepark
  const sx = 318, sz = -186;
  kd.box(18, 0.1, 18, '#b8b2a7', sx, groundAt(sx, sz) - 0.03, sz);
  const topY = P2.rampBox(k, col, sx, sz, 4, 3, 1.4);
  P2.rampBox(k, col, sx - 5, sz + 5.5, 3, 2, 0.8, '#c9c3b8');
  const ry = groundAt(sx + 5, sz - 5);
  k.box(0.1, 0.6, 5, '#3c4148', sx + 5, ry, sz - 5);
  k.box(0.12, 0.08, 5.2, '#d9d9d9', sx + 5, ry + 0.6, sz - 5);
  col.box(sx + 5, sz - 5, 0.2, 5, 0, ry - 1, ry + 0.68);
  spots.tours = [sx, topY + 0.05, sz];
  keep.push([sx, sz, 12]);
  placeSign(scene, ['SKATE', 'PARK'], sx - 8.8, groundAt(sx - 8.8, sz) + 2.2, sz, Math.PI / 2, 1.6, 1.0, { bg: '#2b2f35', fg: '#ffd23f', double: true, texH: 96 });
  k.box(0.14, 1.8, 0.14, '#3c4148', sx - 8.8, groundAt(sx - 8.8, sz), sz);
  // aire de jeux, bancs, voitures
  L.slide(k, col, 262, -138, Math.PI / 2);
  L.sandbox(k, col, 268, -142);
  ctx.anims.push(L.swings(scene, k, col, 256, -142, 0));
  keep.push([262, -140, 10]);
  for (const [x, z, r] of [[292, -170, 0], [306, -210, Math.PI], [330, -170, -Math.PI / 2]]) P.bench(k, col, x, z, r);
  P2.parkingLines(kd, 246, -212, 274, -162, 'z', 2.9, 5);
  for (let i = 0; i < 12; i++) {
    if (i % 4 === 3) continue;
    const side = i % 2, z = -209 + Math.floor(i / 2) * 7.8;
    P2.car(k, col, side ? 271.4 : 248.6, z, side ? -Math.PI / 2 : Math.PI / 2, P2.CAR_COLORS[(i * 3 + 1) % P2.CAR_COLORS.length]);
  }
  for (const [x, z] of [[278, -165], [278, -215], [326, -210], [326, -165]]) P2.streetLamp(k, col, x, z, 0);
  for (const [x, z] of [[256, -232], [262, -250], [350, -240], [356, -150], [276, -150]]) {
    veg.round(x, groundAt(x, z), z, 0.9, 'green');
    keep.push([x, z, 3]);
  }
  P2.hydrant(k, col, 279, -178);
}

// ---------- Quartier des Coquelicots ----------
function coquelicots(ctx) {
  const { scene, k, col, veg, keep, spots } = ctx;
  const a = [-235, 170], b = [-344, 224];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
  const nx = -dz, nz = dx; // côté « nord »
  const walls = ['#f7dfb0', '#cfe0e8', '#f0d0c8', '#dfe8c8', '#e6d4f0', '#f3e3c3', '#ffd6a5', '#d6ecef'];
  const roofs = ['#c8553d', '#5a7d9a', '#7a5c48', '#d0703f', '#566170', '#b94a3a'];
  let i = 0;
  for (const t of [22, 44, 66, 88]) {
    for (const side of [-1, 1]) {
      const px = a[0] + dx * t + nx * side * 17, pz = a[1] + dz * t + nz * side * 17;
      const ry = Math.atan2(-nx * side, -nz * side);
      P.house(k, col, px, pz, ry, { w: 9.5 + (i % 3) * 0.7, floors: i % 3 === 1 ? 1 : 2, wall: walls[i % walls.length], roof: roofs[(i * 5) % roofs.length], door: ['#3d7ab8', '#b5553d', '#2f6a5a', '#e0a030'][i % 4], shutter: i % 2 ? null : roofs[(i * 5 + 2) % roofs.length] });
      keep.push([px, pz, 10]);
      // clôture et boîte aux lettres côté rue
      const fx = px - nx * side * 7.6, fz = pz - nz * side * 7.6;
      const pa = [fx - dx * 8, fz - dz * 8], pm1 = [fx - dx * 1.3, fz - dz * 1.3], pm2 = [fx + dx * 1.3, fz + dz * 1.3], pb = [fx + dx * 8, fz + dz * 8];
      const fc = ['#f5f2ea', '#e7d7b4', '#d2e3d8'][i % 3];
      P.fenceLine(k, col, [pa, pm1], { color: fc });
      P.fenceLine(k, col, [pm2, pb], { color: fc });
      P.mailbox(k, col, fx + dx * 2.2 - nx * side * 0.5, fz + dz * 2.2 - nz * side * 0.5, ry, ['#d24b3e', '#3d7ab8', '#2f6a5a'][i % 3]);
      // jardin derrière
      const gx = px + nx * side * 11, gz = pz + nz * side * 11;
      if (i % 4 === 0) P2.trampoline(k, col, gx + dx * 4, gz + dz * 4);
      else if (i % 4 === 1) P2.pool(k, col, gx, gz, 4, 2.6);
      else if (i % 4 === 2) P.shed(k, col, gx - dx * 4, gz - dz * 4, ry + Math.PI);
      else veg.round(gx, groundAt(gx, gz), gz, 0.95, 'yellow');
      veg.bush(px + dx * 5.5 - nx * side * 5, groundAt(px, pz), pz + dz * 5.5 - nz * side * 5, 1.0);
      if (i % 2 === 0) P2.car(k, col, px - dx * 7 - nx * side * 3, pz - dz * 7 - nz * side * 3, ry, P2.CAR_COLORS[(i * 5) % P2.CAR_COLORS.length]);
      i++;
    }
  }
  for (let t = 12; t < len; t += 16) for (const s of [-1, 1]) {
    const x = a[0] + dx * t + nx * s * 5.2, z = a[1] + dz * t + nz * s * 5.2;
    veg.round(x, groundAt(x, z), z, 0.6, 'green');
  }
  // placette et boîte à livres
  const sqx = -366, sqz = 240, sy = groundAt(sqx, sqz);
  ctx.kd.cyl(7.5, 0.14, '#ddd3bf', sqx, sy - 0.05, sqz, 24);
  const top = P2.bookBox(k, col, sqx + 2, sqz - 2, Math.atan2(-366 + 352, 240 - 228) + Math.PI);
  spots.coquelicots = [sqx + 2, top + 0.02, sqz - 2];
  for (let j = 0; j < 3; j++) {
    const ang = j * 2.1 + 0.5;
    P.bench(k, col, sqx + Math.cos(ang) * 5.6, sqz + Math.sin(ang) * 5.6, Math.atan2(-Math.cos(ang), -Math.sin(ang)));
  }
  veg.round(sqx - 2.5, sy, sqz + 2.5, 1.2, 'autumn');
  ctx.col.circle(sqx - 2.5, sqz + 2.5, 0.5, sy - 1, sy + 4, { cam: true });
  keep.push([sqx, sqz, 9]);
  placeSign(scene, 'Rue des Coquelicots', ...(() => { const x = a[0] - dx * 2 + nx * 5, z = a[1] - dz * 2 + nz * 5; return [x, groundAt(x, z) + 2.4, z]; })(), Math.atan2(dx, dz) + Math.PI / 2, 2.6, 0.42, { bg: '#2f5d8a', fg: '#fff', double: true, texH: 48 });
}

// ---------- Ferme des Prés ----------
function ferme(ctx) {
  const { scene, k, col, veg, keep, inter, spots } = ctx;
  const barn = inter.add(k, {
    id: 'grange', name: 'La grange', x: -388, z: 24, ry: Math.PI / 2, w: 16, d: 12, h: 5.2,
    wall: '#b5473a', trim: '#f4f1ea', inner: '#c98d6a', floor: '#a7835a', base: '#8d887c',
    roof: { kind: 'gableSide', color: '#6b5a4a', h: 4 }, windows: true,
    door: { x: 0, w: 3.4, h: 3.4, kind: 'slide', glass: false, color: '#8f3a2f' },
    facade: (ks) => {
      for (const s of [-1, 1]) {
        ks.box(0.18, 3.4, 0.08, '#f4f1ea', s * 1.7, 0, 6.06);
        ks.box(3.4, 0.18, 0.08, '#f4f1ea', 0, 3.4, 6.06);
      }
      ks.box(1.6, 1.4, 0.1, '#8f3a2f', 0, 6.2, 6.06);
      ks.box(1.8, 0.14, 0.12, '#f4f1ea', 0, 7.6, 6.06);
    },
    furnish: (kk, bb) => {
      for (const [x, z, y] of [[-5.5, -3.5, 0], [-5.5, -2.5, 0], [-5.5, -3, 0.75], [-3.8, -3.6, 0], [5.5, -3.8, 0], [5.5, -3.8, 0.75], [5.5, -2.8, 0]]) F.hay(kk, bb, x, z, 0, y);
      for (let i = 0; i < 3; i++) {
        kk.box(0.12, 1.2, 3.2, '#8a5a3b', 2 + i * 1.8, 0, 3.2);
        bb.cbox(2 + i * 1.8, 3.2, 0.15, 3.2, 1.2);
      }
      kk.box(1.6, 0.6, 0.6, '#9aa3ab', 6.5, 0, 4.6);
      kk.box(2.6, 0.9, 1.4, '#7a5639', -5, 0, 3.6);
      for (const s of [-1, 1]) kk.part(G.cyl(1, 1, 10), '#3c4148', -5 + s * 1.2, 0.45, 3.6, 0.45, 0.12, 0.45, 0, 0, Math.PI / 2);
      bb.cbox(-5, 3.6, 2.8, 1.5, 1);
      for (let i = 0; i < 4; i++) kk.box(0.05, 1.3, 0.05, '#5e3d28', -2.5 + i * 0.4, 0.6, -5.65, 0, 0, 0.1);
    },
  });
  spots.ferme = [...xyz(barn, -5.5, 1.55, -3)];
  keep.push([-388, 24, 14]);
  P.house(k, col, -366, 66, Math.PI, { w: 11, d: 9, wall: '#f3e3c3', roof: '#b94a3a', door: '#2f6a5a', shutter: '#2f6a5a' });
  keep.push([-366, 66, 10]);
  P2.silo(k, col, -404, 44, 3, 12);
  P2.silo(k, col, -404, 52, 2.4, 9);
  keep.push([-404, 48, 9]);
  P2.tractor(k, col, -360, 16, 0.6);
  keep.push([-360, 16, 4]);
  for (const [x, z, r] of [[-374, 4, 0.2], [-372, 1.2, 1.2], [-376.5, 2, 2.1]]) P.haybale(k, col, x, z, r);
  // abreuvoir, puits, poulailler
  const ty = groundAt(-326, 6);
  k.box(3, 0.7, 1, '#9aa3ab', -326, ty, 6);
  k.box(2.8, 0.05, 0.8, '#4cc9f0', -326, ty + 0.6, 6);
  col.box(-326, 6, 3, 1, 0, ty - 1, ty + 0.7);
  P.shed(k, col, -352, 60, Math.PI / 2, '#d9c08a', '#7a5c48');
  // pâturage et vaches
  P.fenceLine(k, col, [[-337, -8], [-300, -8], [-300, 24], [-337, 24], [-337, 8]], { color: '#b98a5e', rail: true, h: 1.1 });
  for (const [x, z, r, s] of [[-325, 2, 0.4, '#2b2b2b'], [-315, 12, 2.2, '#6b4a33'], [-308, -1, -1.2, '#2b2b2b'], [-330, 16, 1.0, '#6b4a33']]) P2.cow(k, col, x, z, r, s);
  // champs
  for (const [x0, z0, x1, z1, kind] of FIELDS) {
    if (kind === 'cabbage') {
      for (let x = x0 + 1.5; x < x1 - 1; x += 1.9)
        for (let z = z0 + 1.2; z < z1 - 1; z += 1.3) k.ico(0.36, 0.3, 0.36, (Math.round(x + z) % 3) ? '#7fb24a' : '#9ccc5a', x, groundAt(x, z) + 0.2, z, 0);
      L.scarecrow(k, col, (x0 + x1) / 2, (z0 + z1) / 2);
    } else if (kind === 'sunflower') {
      for (let x = x0 + 1.5; x < x1 - 1; x += 3)
        for (let z = z0 + 1.2; z < z1 - 1; z += 1.7) {
          const y = groundAt(x, z), h = 1.6 + ((x * 7 + z * 3) % 5) * 0.12;
          k.cyl(0.05, h, '#4f8a3a', x, y, z, 4);
          k.part(G.cyl(1, 1, 8), '#f2c230', x, y + h, z - 0.05, 0.36, 0.06, 0.36, Math.PI / 2 + 0.25, 0, 0);
          k.part(G.cyl(1, 1, 6), '#6b4a33', x, y + h + 0.02, z - 0.08, 0.17, 0.05, 0.17, Math.PI / 2 + 0.25, 0, 0);
        }
    } else {
      for (let i = 0; i < 4; i++) {
        const x = x0 + 6 + ((i * 13) % (x1 - x0 - 12)), z = z0 + 6 + ((i * 17) % (z1 - z0 - 12));
        P.haybale(k, col, x, z, i * 0.8);
      }
    }
    P.fenceLine(k, col, [[x0 - 1, z0 - 1], [x1 + 1, z0 - 1], [x1 + 1, z1 + 1]], { color: '#b98a5e', rail: true, h: 0.9 });
  }
  placeSign(scene, ['Ferme', 'des Prés'], -344, groundAt(-344, 36) + 1.9, 36, Math.PI / 2, 1.6, 0.8, { bg: '#7a5639', fg: '#fff3c4', double: true, texH: 96 });
  k.box(0.14, 1.6, 0.14, '#5e3d28', -344, groundAt(-344, 36), 35.6);
  k.box(0.14, 1.6, 0.14, '#5e3d28', -344, groundAt(-344, 36), 36.4);
}

// ---------- Lac des Saules ----------
function lac(ctx) {
  const { scene, k, col, veg, keep, inter, spots, anims } = ctx;
  // l'eau
  {
    const rings = 12, segs = 64, R = LAKE.r * 1.32;
    const verts = [LAKE.x, WATER_Y, LAKE.z];
    for (let r = 1; r <= rings; r++)
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * TAU, rr = (r / rings) * R;
        verts.push(LAKE.x + Math.cos(a) * rr, WATER_Y, LAKE.z + Math.sin(a) * rr);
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
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#3fbfd6', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.82 }));
    m.receiveShadow = true;
    scene.add(m);
    const base = verts.slice();
    let acc = 0;
    anims.push((t, dt) => {
      acc += dt;
      if (acc < 0.05) return;
      acc = 0;
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], z = base[i * 3 + 2];
        p.setY(i, WATER_Y + Math.sin(x * 0.5 + t * 1.2) * 0.05 + Math.cos(z * 0.45 + t * 1.0) * 0.05);
      }
      p.needsUpdate = true;
    });
  }
  // plage
  P2.lifeguardChair(k, col, 70, 334, 0);
  const pc = ['#e63946', '#f4d35e', '#2a9d8f', '#ff8c42'];
  for (let i = 0; i < 4; i++) {
    const x = 52 + i * 9, z = 331 + (i % 2) * 2;
    P2.parasol(k, x, z, pc[i]);
    P2.towel(k, x + 1.2, z + 0.4, 0.2 * i, pc[(i + 2) % 4]);
  }
  keep.push([70, 332, 24]);
  L.pier(k, col, 96, 334, 362);
  P2.swanBoat(k, 100, 352, 0.6, WATER_Y - 0.1);
  P2.swanBoat(k, 92, 356, -0.4, WATER_Y - 0.1);
  P2.swanBoat(k, 101.5, 358, 0.2, WATER_Y - 0.1);
  for (let i = 0; i < 12; i++) {
    const x = 36 + i * 6;
    k.ico(0.22, 0.22, 0.22, i % 2 ? '#e63946' : '#ffffff', x, WATER_Y - 0.05, 358 + Math.sin(i) * 1.5, 0);
  }
  // buvette
  const kx = 40, kz = 332, ky = groundAt(kx, kz);
  k.box(4, 2.6, 3, '#f4f1ea', kx, ky, kz);
  k.box(4.6, 0.25, 3.6, '#2a9d8f', kx, ky + 2.6, kz);
  k.box(3.2, 0.9, 0.1, '#9fcfe0', kx, ky + 1.2, kz + 1.52);
  placeSign(scene, 'Buvette', kx, ky + 3.1, kz + 1.82, 0, 2.6, 0.5, { bg: '#2a9d8f', fg: '#fff', texH: 48 });
  col.box(kx, kz, 4, 3, 0, ky - 1, ky + 2.9);
  for (const x of [34, 46]) P.picnicTable(k, col, x, 338, 0.2);
  // hangar à bateaux (on peut entrer)
  const bh = inter.add(k, {
    id: 'hangar', name: 'Le hangar à bateaux', x: -4, z: 380, ry: Math.PI, w: 12, d: 9, h: 3.8,
    wall: '#7a9e9f', trim: '#f4f1ea', inner: '#d9c7a8', floor: '#a77650',
    roof: { kind: 'gable', color: '#5b6673', h: 2.4 },
    door: { x: 2.5, w: 1.5, kind: 'swing', color: '#3d5a80' },
    facade: (ks, bb) => {
      bb.sign('Hangar à bateaux', -2, 3.15, 4.68, 4.6, 0.55, { bg: '#3d5a80', fg: '#fff', texH: 64 });
      P.win(ks, -2.5, 1.1, 4.5, 1.6, 1.2, '#f4f1ea', P.C.glass);
    },
    furnish: (kk, bb) => {
      // barque sur tréteaux
      for (const s of [-1, 1]) kk.box(0.1, 0.7, 1.2, '#5e3d28', -1 + s * 1.6, 0, 0);
      kk.ico(0.75, 0.38, 2.6, '#e76f51', -1, 1.0, 0, 1, Math.PI / 2);
      kk.box(1.2, 0.06, 4.2, '#a77650', -1, 1.12, 0, Math.PI / 2);
      bb.cbox(-1, 0, 5.2, 1.6, 1.3);
      // canoës au mur
      for (let i = 0; i < 3; i++) kk.ico(0.32, 0.2, 2.2, ['#f2c94c', '#2a9d8f', '#e63946'][i], -2, 0.9 + i * 0.62, -3.9, 1, Math.PI / 2);
      for (const x of [-4.2, 0.2]) kk.box(0.1, 2.4, 0.5, '#5e3d28', x, 0, -4.0);
      bb.cbox(-2, -3.9, 5, 0.8, 2.4);
      // établi
      kk.box(2.4, 0.9, 0.8, '#8a5a3b', 4, 0, -3.6);
      kk.box(2.5, 0.06, 0.9, '#b98a5e', 4, 0.9, -3.6);
      kk.box(0.4, 0.25, 0.3, '#3c4148', 3.4, 0.96, -3.7);
      bb.cbox(4, -3.6, 2.4, 0.8, 1);
      // gilets, rames, cordage
      for (let i = 0; i < 4; i++) kk.box(0.45, 0.6, 0.15, '#ff8c42', -5.3, 1.1, -2.5 + i * 0.7);
      for (let i = 0; i < 3; i++) kk.box(0.08, 2, 0.14, '#b98a5e', 5.5, 0, 0.5 + i * 0.4, 0, 0.12);
      kk.part(G.torus(0.3, 0.08, 5, 12), '#d9c08a', 4.6, 0.12, 2.6, 1, 1, 1, Math.PI / 2, 0, 0);
    },
  });
  spots.lac = [...xyz(bh, 4.2, 0.97, -3.6)];
  keep.push([-4, 380, 11]);
  // cale de mise à l'eau
  const dy = 0.18;
  for (let i = 0; i < 28; i++) k.box(0.46, 0.12, 2.6, i % 2 ? '#9a6a45' : '#a77650', 2.3 + i * 0.5, dy - 0.12, 386);
  col.box(9.3, 386, 14, 2.6, 0, -4, dy);
  for (let i = 0; i <= 5; i++) for (const s of [-1.2, 1.2]) {
    const x = 2.5 + i * 2.7, g = Math.min(groundAt(x, 386 + s), WATER_Y);
    k.cyl(0.12, dy - g + 0.3, '#6b4a33', x, g - 0.2, 386 + s, 6);
  }
  P2.swanBoat(k, 17, 389, 1.6, WATER_Y - 0.1);
  // camping
  const tents = [[146, 384, 0.3, '#f4a261'], [156, 392, -0.5, '#2a9d8f'], [144, 404, 2.6, '#e63946'], [160, 408, 2.2, '#3c86c6']];
  for (const [x, z, r, c] of tents) { P2.tent(k, col, x, z, r, c); keep.push([x, z, 4]); }
  anims.push(L.campfire(scene, k, col, 152, 398));
  P.log(k, col, 152, 401.6, Math.PI / 2, 2.6);
  P.log(k, col, 148.6, 398, 0, 2.4);
  P.picnicTable(k, col, 165, 398, 0.4);
  P2.car(k, col, 170, 386, 2.3, '#f1faee', 'van');
  keep.push([152, 398, 18]);
  placeSign(scene, 'Camping des Saules', 134, groundAt(134, 372) + 1.9, 372, -Math.PI / 2 + 0.6, 2.6, 0.5, { bg: '#5d7a4a', fg: '#fff3c4', double: true, texH: 48 });
  k.box(0.14, 1.9, 0.14, '#5e3d28', 134, groundAt(134, 372), 372);
  // parking
  for (let i = 0; i < 4; i++) P2.car(k, col, 30 + i * 3.2, 322, Math.PI, P2.CAR_COLORS[(i * 4 + 2) % P2.CAR_COLORS.length]);
  P2.parkingLines(ctx.kd, 26, 308, 66, 326, 'x', 3.2, 5);
  // saules autour du lac
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + 0.13;
    if (a > 4.1 && a < 5.4) continue; // plage au nord
    const r = LAKE.r * (1.32 + (i % 3) * 0.08);
    const x = LAKE.x + Math.cos(a) * r, z = LAKE.z + Math.sin(a) * r;
    if (Math.hypot(x + 4, z - 380) < 10 || Math.hypot(x - 152, z - 398) < 18) continue;
    veg.round(x, groundAt(x, z), z, 1.15 + (i % 2) * 0.2, 'green');
  }
}

// ---------- La Grande Forêt ----------
function foret(ctx) {
  const { scene, k, col, veg, keep, inter, spots, rnd } = ctx;
  // le Vieux Chêne
  const gx = OLD_OAK.x, gz = OLD_OAK.z, gy = groundAt(gx, gz);
  k.cyl(2.7, 13, '#6a4a33', gx, gy - 0.5, gz, 10, 1.7);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    k.part(G.cyl(0.4, 1, 6), '#6a4a33', gx + Math.cos(a) * 1.8, gy + 1.4, gz + Math.sin(a) * 1.8, 0.9, 4.6, 0.9, Math.PI - 1.15, -a + Math.PI / 2, 0);
    col.circle(gx + Math.cos(a) * 4.3, gz + Math.sin(a) * 4.3, 0.6, gy - 1, gy + 0.9);
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.4;
    k.part(G.cyl(0.6, 1, 6), '#6a4a33', gx + Math.cos(a) * 1.5, gy + 9, gz + Math.sin(a) * 1.5, 0.8, 6, 0.8, 0.9, -a + Math.PI / 2, 0);
  }
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU, r = 4 + (i % 3) * 2;
    veg.blob(gx + Math.cos(a) * r, gy + 13 + (i % 4) * 1.4, gz + Math.sin(a) * r, 3.6, i % 2 ? '#5c9a3f' : '#7fb049');
  }
  veg.blob(gx, gy + 19, gz, 4.6, '#6aa843');
  col.circle(gx, gz, 2.8, gy - 1, gy + 13, { cam: true });
  keep.push([gx, gz, 20]);
  placeSign(scene, 'Le Vieux Chêne', gx + 9, groundAt(gx + 9, gz + 6) + 1.6, gz + 6, -Math.PI / 2 - 0.6, 2.2, 0.45, { bg: '#7a5639', fg: '#fff3c4', double: true, texH: 48 });
  k.box(0.14, 1.6, 0.14, '#5e3d28', gx + 9, groundAt(gx + 9, gz + 6), gz + 6);
  P.bench(k, col, gx + 10, gz - 6, -Math.PI / 2 - 0.4);
  // cabane du garde forestier (on peut entrer)
  const cb = inter.add(k, {
    id: 'cabane', name: 'Cabane du garde forestier', x: -300, z: -362, ry: 0, w: 9, d: 7, h: 3.1,
    wall: '#8a5a3b', trim: '#5e3d28', inner: '#c49a6c', floor: '#a77650',
    roof: { kind: 'gable', color: '#4c6b3c', h: 2.4 },
    door: { x: -2, w: 1.2, kind: 'swing', color: '#3f2a1c' },
    facade: (ks, bb) => {
      for (let i = 0; i < 8; i++) ks.box(9.1, 0.06, 0.05, '#6b4a33', 0, 0.35 + i * 0.36, 3.53);
      P.win(ks, 1.8, 1.1, 3.5, 1.3, 1.1, '#5e3d28', P.C.glass);
      bb.sign('Garde forestier', 0, 2.75, 3.68, 3.2, 0.45, { bg: '#4c6b3c', fg: '#fff3c4', texH: 48 });
    },
    furnish: (kk, bb) => {
      F.bed(kk, bb, 3.2, -1.6, 0, '#4f9a45', 1.1, 2.0);
      F.table(kk, bb, -1.6, -1.2, 1.6, 1.0, '#8a5a3b', 2, '#6b4a33');
      kk.box(1.0, 0.02, 0.7, '#f3e6c4', -1.6, 0.78, -1.2, 0.1);
      kk.box(0.8, 0.9, 0.7, '#2b2f35', -3.6, 0, -2.6);
      kk.cyl(0.1, 2.3, '#2b2f35', -3.6, 0.9, -2.6, 6);
      bb.cbox(-3.6, -2.6, 0.8, 0.7, 1);
      F.bookshelf(kk, bb, 0.8, -3.0, 0, 1.6, 1.8, 3);
      F.rug(kk, 0.6, 0.8, 2, 1.4, '#4f9a45', '#d9c08a');
      kk.box(0.3, 0.1, 0.18, '#3c4148', -1.2, 0.79, -1.4);
    },
  });
  spots.foret = [...xyz(cb, -1.6, 0.85, -1.2)];
  keep.push([-300, -362, 9]);
  for (let i = 0; i < 6; i++) P.log(k, col, -293.4, -366 + i * 0.75, 0, 2.2, 0.3);
  // panneaux aux carrefours
  const sign = (x, z, rows) => {
    const y = P.signpost(k, col, x, z);
    rows.forEach(([txt, ang], i) => {
      const cx = x + Math.cos(ang) * 0.85, cz = z + Math.sin(ang) * 0.85, yy = y + 2.5 - i * 0.42;
      k.part(G.cboxc(), '#8a5a3b', cx, yy, cz, 1.6, 0.34, 0.07, 0, -ang, 0);
      placeSign(scene, txt, cx - Math.sin(ang) * 0.045, yy, cz + Math.cos(ang) * 0.045, -ang, 1.45, 0.3, { fg: '#fff', double: true, thick: 0.09, texH: 64 });
    });
  };
  sign(-254, -248, [['Vieux Chêne', Math.PI + 0.3], ['Mirabelle', 0.4]]);
  sign(-296, -272, [['Cabane du garde', Math.PI / 2], ['Vieux Chêne', Math.PI + 0.25]]);
  // champignons, souches, rochers
  for (let i = 0; i < 160; i++) {
    const a = rnd() * TAU, r = rnd() * 130;
    const x = -330 + Math.cos(a) * r, z = -285 + Math.sin(a) * r;
    P.mushroom(k, x, z, 0.8 + rnd() * 1.2);
  }
  for (let i = 0; i < 24; i++) {
    const a = rnd() * TAU, r = 20 + rnd() * 120;
    const x = -330 + Math.cos(a) * r, z = -285 + Math.sin(a) * r;
    if (Math.hypot(x - gx, z - gz) < 16) continue;
    if (i % 2) P.boulder(k, col, x, z, 0.9 + rnd() * 1.6, '#8f8b80');
    else P.log(k, col, x, z, rnd() * 3, 2.5 + rnd() * 2, 0.4);
    keep.push([x, z, 3]);
  }
}

// Point (x, y, z) dans le repère d'un bâtiment.
function xyz(b, lx, ly, lz) {
  const p = b.world(lx, lz);
  return [p[0], b.fy + ly, p[1]];
}
export { xyz };

export async function buildDistricts(ctx, progress, nextFrame) {
  const steps = [
    ['Les routes de campagne', buildRoads], ['La gare', gare], ['La station-service', station], ['Les Arcades', arcades],
    ['La Résidence des Tours', tours], ['Les Coquelicots', coquelicots], ['La ferme', ferme], ['Le lac des Saules', lac],
    ['La Grande Forêt', foret], ['Les arrêts de bus', buildBusStops],
  ];
  for (let i = 0; i < steps.length; i++) {
    progress(0.52 + (i / steps.length) * 0.28, steps[i][0]);
    await nextFrame();
    steps[i][1](ctx);
  }
}
