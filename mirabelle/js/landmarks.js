// Les grands lieux de Mirabelle : école, chapelle, moulin, kiosque, ponton,
// pont, cabane perchée, stade, fontaine, belvédère...
import * as THREE from 'three';
import { groundAt } from './terrain.js';
import { WATER_Y } from './layout.js';
import { G, buildMesh } from './kit.js';
import { C, win, door, toWorld, baseY, bench, lamp } from './props.js';

// ---------- École ----------
export function school(k, col, x, z) {
  const y = 0;
  const W = 36, D = 12, H = 7.4;
  const wall = '#f0e3c4', brick = '#b5553d', roof = '#56606d';
  k.push(x, y, z, 0);
  k.box(W + 0.4, 0.8, D + 0.4, C.stoneDark, 0, -0.5, 0);
  k.box(W, H, D, wall, 0, 0.3, 0);
  k.box(W + 0.2, 0.5, D + 0.2, brick, 0, 0.3, 0);
  k.box(W + 0.2, 0.3, D + 0.2, brick, 0, 3.6, 0);
  k.box(W + 0.5, 0.35, D + 0.5, brick, 0, H + 0.2, 0);
  k.part(G.prism(), roof, 0, H + 0.55, 0, D + 1.4, 3.2, W + 1.2, 0, Math.PI / 2, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.5, H, 0.5, brick, sx * (W / 2 - 0.2), 0.3, sz * (D / 2 - 0.2));
  for (let i = 0; i < 10; i++) {
    const wx = -W / 2 + 2.2 + i * 3.5;
    if (Math.abs(wx) < 4.5) continue;
    win(k, wx, 1.3, D / 2, 1.6, 1.8, C.white, C.glass);
    win(k, wx, 4.6, D / 2, 1.6, 1.8, C.white, C.glass);
    k.push(0, 0, -D / 2, Math.PI);
    win(k, wx, 1.3, 0, 1.6, 1.8, C.white, C.glass);
    win(k, wx, 4.6, 0, 1.6, 1.8, C.white, C.glass);
    k.pop();
  }
  // tour de l'horloge
  const TW = 7, TH = 13.5;
  k.box(TW, TH, TW, wall, 0, 0.3, D / 2 + 1.5);
  for (const sx of [-1, 1]) k.box(0.55, TH, 0.55, brick, sx * (TW / 2 - 0.2), 0.3, D / 2 + 1.5 + TW / 2 - 0.2);
  k.box(TW + 0.4, 0.4, TW + 0.4, brick, 0, TH + 0.2, D / 2 + 1.5);
  k.part(G.cone(4), roof, 0, TH + 0.55, D / 2 + 1.5, 5.6, 4.2, 5.6, 0, Math.PI / 4, 0);
  k.box(0.12, 1.4, 0.12, C.iron, 0, TH + 4.7, D / 2 + 1.5);
  k.box(0.9, 0.12, 0.12, C.iron, 0, TH + 5.4, D / 2 + 1.5);
  const fz = D / 2 + 1.5 + TW / 2;
  // horloge
  k.part(G.cyl(1, 1, 16), brick, 0, 10.6, fz + 0.02, 1.55, 0.2, 1.55, Math.PI / 2, 0, 0);
  k.part(G.cyl(1, 1, 16), '#fbf6e9', 0, 10.6, fz + 0.12, 1.35, 0.2, 1.35, Math.PI / 2, 0, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.box(0.08, 0.22, 0.05, '#333', Math.sin(a) * 1.15, 10.6 + Math.cos(a) * 1.15 - 0.11, fz + 0.3, 0, 0, -a);
  }
  k.box(0.1, 0.9, 0.06, '#222', 0, 10.6, fz + 0.34, 0, 0, -0.5);
  k.box(0.12, 0.65, 0.06, '#222', 0, 10.6, fz + 0.36, 0, 0, 2.1);
  // entrée
  k.box(4.6, 3.6, 0.2, brick, 0, 0.3, fz);
  door(k, -0.75, 0.3, fz + 0.05, '#2f6a8f', 1.4, 2.7);
  door(k, 0.75, 0.3, fz + 0.05, '#2f6a8f', 1.4, 2.7);
  k.box(6, 0.3, 2.2, C.stone, 0, -0.1, fz + 1);
  k.box(6, 0.3, 1.2, C.stone, 0, -0.35, fz + 2.5);
  win(k, 0, 5.2, fz, 2.2, 1.6, C.white, C.glass);
  k.box(4.8, 1.3, 0.14, '#2f5d8a', 0, 7.2, fz + 0.05);
  k.pop();
  col.box(x, z, W + 0.4, D + 0.4, 0, -1, H + 4);
  col.box(x, z + D / 2 + 1.5, TW, TW, 0, -1, TH + 5);
  return { signX: x, signZ: z + fz + 0.15, signY: 7.85 };
}

export function slide(k, col, x, z, ry) {
  const y = groundAt(x, z);
  const red = '#d9534a', yel = '#f2c033', blue = '#3c86c6';
  k.push(x, y, z, ry);
  for (const sx of [-0.8, 0.8]) for (const sz of [-0.8, 0.8]) k.box(0.14, 2.6, 0.14, blue, sx, 0, sz);
  k.box(1.8, 0.14, 1.8, yel, 0, 1.6, 0);
  k.box(1.8, 0.6, 0.08, red, 0, 1.75, -0.86);
  k.box(0.08, 0.6, 1.8, red, -0.86, 1.75, 0);
  k.part(G.cone(4), red, 0, 2.6, 0, 1.4, 0.9, 1.4, 0, Math.PI / 4, 0);
  for (let i = 0; i < 6; i++) k.box(0.9, 0.06, 0.12, C.iron, 0, 0.3 + i * 0.26, -1.2 - i * 0.06);
  for (const sx of [-0.45, 0.45]) k.box(0.08, 1.9, 0.08, C.iron, sx, 0, -1.5, 0, -0.25);
  k.part(G.box(), yel, 0, 0.75, 2.2, 0.9, 0.08, 3.4, 0.5, 0, 0);
  k.part(G.box(), red, -0.48, 0.82, 2.2, 0.06, 0.25, 3.4, 0.5, 0, 0);
  k.part(G.box(), red, 0.48, 0.82, 2.2, 0.06, 0.25, 3.4, 0.5, 0, 0);
  k.pop();
  for (const [lx, lz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
    const p = toWorld(x, z, ry, lx, lz);
    col.circle(p[0], p[1], 0.12, y - 1, y + 2.6);
  }
  const top = toWorld(x, z, ry, 0, 0);
  col.box(top[0], top[1], 1.8, 1.8, ry, y + 1.55, y + 1.74);
}

export function swings(scene, k, col, x, z, ry) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  for (const sx of [-2.2, 2.2]) {
    k.box(0.14, 2.9, 0.14, '#3c86c6', sx, 0, -0.6, 0, 0.2);
    k.box(0.14, 2.9, 0.14, '#3c86c6', sx, 0, 0.6, 0, -0.2);
  }
  k.part(G.cyl(1, 1, 6), '#3c86c6', 0, 2.75, 0, 0.08, 4.6, 0.08, 0, 0, Math.PI / 2);
  k.pop();
  col.box(x, z, 4.6, 1.6, ry, y + 2.6, y + 3);
  for (const sx of [-2.2, 2.2]) {
    const p = toWorld(x, z, ry, sx, 0);
    col.circle(p[0], p[1], 0.25, y - 1, y + 2.8);
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
  const seats = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group();
    const p = toWorld(x, z, ry, sx, 0);
    piv.position.set(p[0], y + 2.7, p[1]);
    piv.rotation.y = ry;
    const m = buildMesh((kk) => {
      kk.box(0.03, 2.1, 0.03, '#888', -0.3, -2.1, 0);
      kk.box(0.03, 2.1, 0.03, '#888', 0.3, -2.1, 0);
      kk.box(0.75, 0.07, 0.32, sx > 0 ? '#d9534a' : '#f2c033', 0, -2.15, 0);
    }, mat);
    piv.add(m);
    scene.add(piv);
    seats.push(piv);
  }
  return (t) => {
    seats[0].rotation.x = Math.sin(t * 1.6) * 0.35;
    seats[1].rotation.x = Math.sin(t * 1.6 + 1.7) * 0.25;
  };
}

export function sandbox(k, col, x, z) {
  const y = groundAt(x, z);
  k.box(4, 0.35, 4, C.woodLight, x, y - 0.05, z);
  k.box(3.6, 0.36, 3.6, '#e6d39a', x, y - 0.04, z);
  k.cone(0.6, 0.5, '#dcc88d', x - 0.6, y + 0.3, z + 0.4, 6);
  k.box(0.3, 0.3, 0.3, '#d9534a', x + 0.8, y + 0.32, z - 0.6, 0.4);
  col.box(x, z, 4, 4, 0, y - 1, y + 0.32);
}

export function seesaw(k, col, x, z, ry) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  k.box(0.5, 0.6, 0.4, '#3c86c6', 0, 0, 0);
  k.part(G.box(), '#f2c033', 0, 0.45, 0, 4, 0.1, 0.35, 0, 0, 0.18);
  k.box(0.08, 0.35, 0.5, C.iron, -1.7, 0.6, 0);
  k.box(0.08, 0.35, 0.5, C.iron, 1.7, 0.2, 0);
  k.pop();
  col.box(x, z, 4, 0.4, ry, y - 1, y + 0.6);
}

export function hoop(k, col, x, z, ry) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  k.box(0.2, 3.6, 0.2, C.iron, 0, 0, -0.6);
  k.box(1.8, 1.1, 0.1, C.white, 0, 3.0, -0.45);
  k.box(0.6, 0.45, 0.11, '#d9534a', 0, 3.15, -0.43);
  k.part(G.torus(1, 0.1, 4, 12), '#e0622e', 0, 3.05, -0.05, 0.3, 0.3, 0.3, Math.PI / 2, 0, 0);
  k.pop();
  col.circle(...toWorld(x, z, ry, 0, -0.6), 0.2, y - 1, y + 4.2);
}

export function flagpole(scene, k, col, x, z, colors) {
  const y = groundAt(x, z);
  k.cyl(0.25, 0.4, C.stone, x, y, z, 8);
  k.cyl(0.07, 8, '#d8dde2', x, y + 0.4, z, 6);
  k.sph(0.13, 0.13, 0.13, '#e2c35c', x, y + 8.45, z, 6, 4);
  col.circle(x, z, 0.25, y - 1, y + 8.4);
  const geo = new THREE.PlaneGeometry(2.4, 1.5, 8, 1).translate(1.2, 0, 0);
  const cv = document.createElement('canvas');
  cv.width = 96; cv.height = 64;
  const g = cv.getContext('2d');
  colors.forEach((c, i) => { g.fillStyle = c; g.fillRect((i * 96) / colors.length, 0, 96 / colors.length + 1, 64); });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 }));
  flag.position.set(x + 0.05, y + 7.5, z);
  flag.castShadow = true;
  scene.add(flag);
  const base = geo.attributes.position.array.slice();
  return (t) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const bx = base[i * 3];
      p.setZ(i, Math.sin(bx * 2.2 - t * 5) * 0.18 * (bx / 2.4));
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

// ---------- Chapelle du bois ----------
export function chapel(k, col, x, z, ry) {
  const y = baseY(x, z, 6, 13, ry);
  const stone = '#ece2c9', quoin = '#f6efdc', tile = '#c9573c', tileDark = '#a9442e';
  k.push(x, y, z, ry);
  k.box(5.4, 0.8, 14, C.stoneDark, 0, -0.6, -3.5);
  // nef
  const NW = 5.6, ND = 8.5, NH = 4.4;
  k.box(NW, NH, ND, stone, 0, 0.2, -6.6);
  k.part(G.prism(), tile, 0, NH + 0.2, -6.6, NW + 1.0, 2.6, ND + 0.6);
  for (let i = 0; i < 6; i++) k.part(G.box(), tileDark, 0, NH + 0.2 + i * 0.43, -6.6, NW + 1.0 - i * 0.18 * 5.5 / 3, 0.06, ND + 0.62);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      k.push(s * NW / 2, 0, -4.6 - i * 2.2, s * Math.PI / 2);
      k.box(0.5, 1.3, 0.14, '#4f5c66', 0, 2.0, 0.01);
      k.part(G.cyl(1, 1, 8, false), '#4f5c66', 0, 3.3, 0.01, 0.25, 0.14, 0.25, Math.PI / 2, 0, 0);
      k.pop();
      k.box(0.6, 3.2, 0.7, quoin, s * (NW / 2 + 0.2), 0.2, -3.5 - i * 2.2);
    }
  }
  // tour-clocher
  const T = 4.6, TH = 9.2;
  k.box(T, TH, T, stone, 0, 0.2, 0);
  for (let i = 0; i < 9; i++) {
    const big = i % 2 === 0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      k.box(big ? 0.95 : 0.6, 0.85, big ? 0.6 : 0.95, quoin, sx * (T / 2 - (big ? 0.35 : 0.2)), 0.25 + i * 1.0, sz * (T / 2 - (big ? 0.2 : 0.35)));
    }
  }
  // porte en arc
  k.box(1.7, 2.3, 0.2, '#d9cdb0', 0, 0.2, T / 2 + 0.01);
  k.box(1.3, 2.0, 0.26, '#4d3426', 0, 0.2, T / 2 + 0.02);
  k.part(G.cyl(1, 1, 10), '#4d3426', 0, 2.2, T / 2 + 0.02, 0.65, 0.26, 0.65, Math.PI / 2, 0, 0);
  for (let i = -2; i <= 2; i++) k.box(0.04, 2.4, 0.3, '#2e1f16', i * 0.24, 0.25, T / 2 + 0.03);
  // marches
  k.box(2.6, 0.22, 1.0, '#e3dccb', 0, -0.02, T / 2 + 0.55);
  k.box(3.2, 0.22, 1.0, '#e3dccb', 0, -0.24, T / 2 + 1.1);
  // fenêtres hautes
  for (const [rot, off] of [[0, T / 2], [Math.PI / 2, T / 2], [-Math.PI / 2, T / 2]]) {
    k.push(0, 0, 0, rot);
    k.box(0.45, 1.2, 0.1, '#3f4a52', 0, 4.4, off + 0.01);
    k.part(G.cyl(1, 1, 8), '#3f4a52', 0, 5.6, off + 0.01, 0.225, 0.1, 0.225, Math.PI / 2, 0, 0);
    k.box(0.5, 1.4, 0.1, '#3f4a52', 0, 6.8, off + 0.01);
    k.part(G.cyl(1, 1, 8), '#3f4a52', 0, 8.2, off + 0.01, 0.25, 0.1, 0.25, Math.PI / 2, 0, 0);
    k.pop();
  }
  // toit pyramidal en tuiles
  k.box(T + 0.5, 0.3, T + 0.5, quoin, 0, TH + 0.2, 0);
  k.part(G.cone(4), tile, 0, TH + 0.5, 0, 3.9, 3.4, 3.9, 0, Math.PI / 4, 0);
  for (let i = 1; i < 6; i++) k.part(G.cone(4), tileDark, 0, TH + 0.5 + i * 0.5, 0, 3.9 * (1 - i / 6.8) + 0.04, 0.06, 3.9 * (1 - i / 6.8) + 0.04, 0, Math.PI / 4, 0);
  // croix
  k.box(0.12, 1.5, 0.12, '#3a3a3a', 0, TH + 3.8, 0);
  k.box(0.7, 0.1, 0.12, '#3a3a3a', 0, TH + 4.75, 0);
  k.box(0.5, 0.1, 0.12, '#3a3a3a', 0, TH + 4.45, 0, 0, 0, -0.2);
  k.pop();
  col.box(x, z, T + 0.3, T + 0.3, ry, y - 1, y + TH + 4);
  const n = toWorld(x, z, ry, 0, -6.6);
  col.box(n[0], n[1], NW + 0.6, ND + 0.4, ry, y - 1, y + NH + 2.8);
  const st = toWorld(x, z, ry, 0, T / 2 + 0.55);
  col.box(st[0], st[1], 2.6, 1.0, ry, y - 1, y + 0.2);
  return { y, door: toWorld(x, z, ry, 0, T / 2 + 1.4) };
}

// ---------- Moulin ----------
export function windmill(scene, k, col, x, z, ry) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  k.cyl(3.6, 0.8, C.stoneDark, 0, -0.5, 0, 8);
  k.cyl(3.2, 9, '#efe6d2', 0, 0.2, 0, 8, 2.2);
  k.cyl(2.45, 0.35, '#7d5236', 0, 9.1, 0, 8);
  k.cone(2.7, 3.2, '#7d5236', 0, 9.4, 0, 8);
  k.sph(0.3, 0.3, 0.3, '#5e3d28', 0, 12.65, 0, 6, 4);
  // porte (côté +x)
  k.push(3.0, 0, 0, Math.PI / 2, 0, 0);
  door(k, 0, 0.2, 0.15, '#6b432c', 1.3, 2.3);
  k.pop();
  for (const [a, h] of [[0, 3.2], [Math.PI, 5.5], [-Math.PI / 2, 4.2], [Math.PI / 2, 6.8]]) {
    k.push(0, 0, 0, a);
    const r = 3.2 - (h / 9) * 1.0;
    k.box(0.7, 0.9, 0.14, '#4d5b66', 0, h, r - 0.05);
    k.box(0.9, 0.12, 0.3, '#7d5236', 0, h - 0.1, r);
    k.pop();
  }
  k.part(G.cyl(1, 1, 8), '#5e3d28', 0, 8.3, 2.0, 0.35, 1.2, 0.35, Math.PI / 2, 0, 0);
  k.pop();
  col.circle(x, z, 3.4, y - 1, y + 13);
  // ailes
  const hub = new THREE.Group();
  const hp = toWorld(x, z, ry, 0, 3.25);
  hub.position.set(hp[0], y + 8.3, hp[1]);
  hub.rotation.y = ry;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
  const blades = buildMesh((kk) => {
    kk.sph(0.45, 0.45, 0.45, '#5e3d28', 0, 0, 0, 8, 6);
    for (let i = 0; i < 4; i++) {
      kk.push(0, 0, 0, 0, 0, (i * Math.PI) / 2);
      kk.box(0.22, 6.6, 0.16, '#6b432c', 0, 0.2, 0);
      kk.box(1.5, 5.2, 0.06, '#f4ecd8', 0.86, 1.4, 0.05);
      for (let j = 0; j < 6; j++) kk.box(1.6, 0.08, 0.1, '#6b432c', 0.86, 1.4 + j * 1.03, 0.08);
      kk.box(0.08, 5.2, 0.1, '#6b432c', 1.62, 1.4, 0.08);
      kk.pop();
    }
  }, mat);
  hub.add(blades);
  scene.add(hub);
  return (t, dt) => { blades.rotation.z -= dt * 0.55; };
}

export function scarecrow(k, col, x, z) {
  const y = groundAt(x, z);
  k.box(0.14, 2.3, 0.14, C.woodDark, x, y - 0.2, z);
  k.box(2.0, 0.12, 0.12, C.woodDark, x, y + 1.55, z);
  k.box(0.8, 0.9, 0.42, '#b0473c', x, y + 1.0, z);
  k.box(2.2, 0.3, 0.34, '#b0473c', x, y + 1.45, z);
  k.sph(0.28, 0.3, 0.28, '#e7d29a', x, y + 2.15, z, 7, 5);
  k.cyl(0.6, 0.06, '#d2b35a', x, y + 2.35, z, 10);
  k.cone(0.32, 0.45, '#d2b35a', x, y + 2.38, z, 10);
  k.box(0.07, 0.07, 0.05, '#333', x - 0.1, y + 2.18, z + 0.27);
  k.box(0.07, 0.07, 0.05, '#333', x + 0.1, y + 2.18, z + 0.27);
  for (const s of [-1, 1]) k.cone(0.1, 0.35, '#e2bf5e', x + s * 1.15, y + 1.48, z, 5, 0, 0, s * 1.57);
  col.circle(x, z, 0.3, y - 1, y + 2.6);
}

export function veggieGarden(k, col, veg, x, z, w, d) {
  const y = groundAt(x, z);
  k.box(w, 0.12, d, '#7a5639', x, y - 0.04, z);
  const rows = Math.floor(d / 1.6);
  for (let r = 0; r < rows; r++) {
    const rz = z - d / 2 + 0.8 + r * 1.6;
    k.box(w - 1, 0.25, 0.7, '#6a4a32', x, y - 0.05, rz);
    for (let i = 0; i < Math.floor((w - 1.5) / 1.1); i++) {
      const rx = x - w / 2 + 1.2 + i * 1.1;
      if (r % 3 === 1) k.ico(0.38, 0.3, 0.38, '#e8892f', rx, y + 0.35, rz, 0);
      else if (r % 3 === 0) k.ico(0.4, 0.32, 0.4, '#8cc25a', rx, y + 0.4, rz, 1);
      else { k.cone(0.12, 0.5, '#5ea83d', rx, y + 0.15, rz, 4); k.cone(0.12, 0.45, '#5ea83d', rx + 0.15, y + 0.15, rz + 0.1, 4); }
    }
  }
}

// ---------- Parc ----------
export function fountain(scene, k, col, x, z) {
  const y = 0;
  const R = 3.4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cx = x + Math.sin(a) * R * 0.924, cz = z + Math.cos(a) * R * 0.924;
    k.box(2.85, 0.65, 0.5, '#d9cfbb', cx, y, cz, a);
    k.box(2.95, 0.1, 0.62, '#ebe3d2', cx, y + 0.62, cz, a);
    col.box(cx, cz, 2.85, 0.55, a, y - 1, y + 0.72);
  }
  k.cyl(R, 0.15, '#bfb4a0', x, y, z, 8);
  k.cyl(0.6, 2.2, '#d9cfbb', x, y, z, 8, 0.45);
  k.cyl(1.4, 0.25, '#e3dac8', x, y + 2.2, z, 8, 1.2);
  k.cyl(0.35, 0.9, '#d9cfbb', x, y + 2.4, z, 8, 0.25);
  k.sph(0.4, 0.3, 0.4, '#ebe3d2', x, y + 3.35, z, 8, 5);
  col.circle(x, z, 0.65, y - 1, y + 3.6);
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(R - 0.35, R - 0.35, 0.05, 8, 1),
    new THREE.MeshStandardMaterial({ color: '#6fc3d6', roughness: 0.15, transparent: true, opacity: 0.85 }),
  );
  water.position.set(x, y + 0.45, z);
  water.rotation.y = Math.PI / 8;
  scene.add(water);
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 0.04, 8),
    new THREE.MeshStandardMaterial({ color: '#7fd0e0', roughness: 0.1, transparent: true, opacity: 0.85 }),
  );
  top.position.set(x, y + 2.42, z);
  scene.add(top);
  // filets d'eau
  const drops = [];
  const dmat = new THREE.MeshBasicMaterial({ color: '#d8f3fa', transparent: true, opacity: 0.8 });
  const dgeo = new THREE.IcosahedronGeometry(0.07, 0);
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(dgeo, dmat);
    scene.add(m);
    drops.push({ m, a: (i / 24) * Math.PI * 2, p: Math.random() });
  }
  return (t, dt) => {
    for (const d of drops) {
      d.p = (d.p + dt * 0.9) % 1;
      const r = 1.2 + d.p * 1.1;
      d.m.position.set(x + Math.cos(d.a) * r, y + 2.45 + d.p * 0.6 - d.p * d.p * 2.6, z + Math.sin(d.a) * r);
    }
  };
}

export function gazebo(k, col, x, z) {
  const y = groundAt(x, z);
  const R = 4;
  k.cyl(R, 0.62, '#e5dccb', x, y - 0.1, z, 8);
  k.cyl(R + 0.1, 0.12, '#cfc5b2', x, y + 0.5, z, 8);
  const roofC = '#3f8e8a';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = x + Math.sin(a) * (R - 0.35), pz = z + Math.cos(a) * (R - 0.35);
    k.cyl(0.12, 2.9, C.white, px, y + 0.52, pz, 6);
    col.circle(px, pz, 0.15, y - 1, y + 3.5);
    if (i !== 0) {
      const a2 = ((i + 0.5) / 8) * Math.PI * 2;
      const rx = x + Math.sin(a2) * (R - 0.4), rz = z + Math.cos(a2) * (R - 0.4);
      k.box(2.9, 0.08, 0.08, C.white, rx, y + 1.45, rz, a2 + Math.PI / 2);
      k.box(2.9, 0.08, 0.08, C.white, rx, y + 0.95, rz, a2 + Math.PI / 2);
      for (let j = -2; j <= 2; j++) {
        const tx = rx + Math.cos(a2) * j * 0.5, tz = rz - Math.sin(a2) * j * 0.5;
        k.box(0.06, 0.95, 0.06, C.white, tx, y + 0.55, tz);
      }
      col.box(rx, rz, 2.9, 0.2, a2 + Math.PI / 2, y + 0.55, y + 1.55);
    }
  }
  k.cyl(R + 0.6, 0.25, C.white, x, y + 3.4, z, 8);
  k.cone(R + 0.8, 2.4, roofC, x, y + 3.6, z, 8);
  k.sph(0.25, 0.25, 0.25, '#e2c35c', x, y + 6.0, z, 6, 4);
  // marches côté sud
  k.box(2.2, 0.3, 1.0, '#e5dccb', x, y - 0.05, z + R + 0.3);
  col.box(x, z + R + 0.3, 2.2, 1.0, 0, y - 1, y + 0.25);
  col.circle(x, z, R, y - 1, y + 0.52);
  return y + 0.52;
}

export function pier(k, col, x, z0, z1) {
  const deckY = 0.18;
  const len = z1 - z0;
  for (let i = 0; i < len / 0.5; i++) {
    const zz = z0 + 0.25 + i * 0.5;
    k.box(2.4, 0.12, 0.46, i % 2 ? '#9a6a45' : '#a77650', x, deckY - 0.12, zz);
  }
  for (let i = 0; i <= len / 2.5; i++) {
    const zz = z0 + i * 2.5;
    for (const s of [-1.15, 1.15]) {
      const g = Math.min(groundAt(x + s, zz), WATER_Y);
      k.cyl(0.13, deckY - g + 0.6, '#6b4a33', x + s, g - 0.3, zz, 6);
    }
  }
  for (const s of [-1.15, 1.15]) {
    k.box(0.1, 0.1, len, '#7a5639', x + s, deckY + 0.6, z0 + len / 2);
    col.box(x + s, z0 + len / 2 + 1, 0.2, len - 2, 0, deckY, deckY + 0.8);
  }
  col.box(x, z0 + len / 2, 2.4, len, 0, -4, deckY);
  // bouée
  k.part(G.torus(1, 0.35, 6, 12), '#e0563f', x + 1.2, deckY + 0.35, z1 - 0.6, 0.4, 0.4, 0.4, 0, Math.PI / 2, 0);
}

export function iceCart(k, col, x, z, ry) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  k.box(2.0, 1.0, 1.1, '#f3f0e6', 0, 0.35, 0);
  k.box(2.04, 0.3, 1.14, '#ef8fb1', 0, 0.75, 0);
  k.box(2.1, 0.08, 1.2, '#7bc6c9', 0, 1.35, 0);
  for (const s of [-0.7, 0.7]) k.part(G.cyl(1, 1, 10), '#444', s, 0.35, 0.58, 0.32, 0.1, 0.32, Math.PI / 2, 0, 0);
  k.box(0.06, 2.4, 0.06, '#ccc', 0, 1.4, 0);
  const n = 8;
  for (let i = 0; i < n; i++) k.part(G.cone(3), i % 2 ? '#ef8fb1' : '#fff6e0', 0, 3.4, 0, 1.6, 0.6, 1.6, 0, (i / n) * Math.PI * 2, 0);
  k.cone(1.6, 0.6, '#ef8fb1', 0, 3.4, 0, 8);
  k.pop();
  col.box(x, z, 2.0, 1.1, ry, y - 1, y + 1.4);
}

// ---------- Bois ----------
export function bridge(k, col, x, z, ry, len = 11) {
  const ya = groundAt(...toWorld(x, z, ry, 0, -len / 2));
  const yb = groundAt(...toWorld(x, z, ry, 0, len / 2));
  const deck = Math.max(ya, yb, groundAt(x, z) + 1.6) + 0.1;
  k.push(x, deck, z, ry);
  for (let i = 0; i < len / 0.45; i++) k.box(2.6, 0.12, 0.4, i % 2 ? '#93633f' : '#a27149', 0, -0.12, -len / 2 + 0.22 + i * 0.45);
  for (const s of [-1.25, 1.25]) {
    for (let i = 0; i <= 4; i++) k.box(0.14, 1.05, 0.14, '#6b4a33', s, -0.1, -len / 2 + (i * len) / 4);
    k.box(0.1, 0.1, len, '#7a5639', s, 0.85, 0);
    k.box(0.08, 0.08, len, '#7a5639', s, 0.45, 0);
  }
  for (const zz of [-len / 2 + 2, len / 2 - 2]) for (const s of [-1.1, 1.1]) k.box(0.22, 3, 0.22, '#5e4330', s, -3, zz);
  k.pop();
  col.box(x, z, 2.6, len, ry, deck - 0.25, deck);
  for (const s of [-1.25, 1.25]) {
    const p = toWorld(x, z, ry, s, 0);
    col.box(p[0], p[1], 0.2, len, ry, deck, deck + 1);
  }
  return deck;
}

export function treehouse(k, col, veg, x, z) {
  const y = groundAt(x, z);
  const top = y + 3.4;
  // grand tronc central
  k.cyl(1.0, 13, '#6a4a33', x, y - 0.5, z, 7, 0.7);
  col.circle(x, z, 1.0, y - 1, y + 13);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    veg.blob(x + Math.cos(a) * 3.2, y + 12 + (i % 3) * 0.8, z + Math.sin(a) * 3.2, 2.2, i % 2 ? '#7cbb45' : '#6aaa3c');
  }
  veg.blob(x, y + 14.5, z, 3, '#74b443');
  // plateforme
  const P = 6;
  k.box(P, 0.3, P, '#9a6a45', x, top - 0.3, z);
  for (let i = 0; i < P / 0.5; i++) k.box(0.05, 0.02, P, '#7a5236', x - P / 2 + 0.5 * i, top, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.box(0.25, top - y + 0.5, 0.25, '#6b4a33', x + sx * (P / 2 - 0.2), y - 0.5, z + sz * (P / 2 - 0.2));
    col.circle(x + sx * (P / 2 - 0.2), z + sz * (P / 2 - 0.2), 0.18, y - 1, top);
  }
  col.box(x, z, P, P, 0, top - 0.35, top);
  // garde-corps (ouvert au sud pour l'escalier)
  const rails = [[0, -P / 2, P, 0.15], [-P / 2, 0, 0.15, P], [P / 2, 0, 0.15, P], [-1.9, P / 2, 2.2, 0.15], [1.9, P / 2, 2.2, 0.15]];
  for (const [rx, rz, w, d] of rails) {
    k.box(w, 0.1, d, '#7a5639', x + rx, top + 0.95, z + rz);
    k.box(w, 0.08, d, '#7a5639', x + rx, top + 0.5, z + rz);
    col.box(x + rx, z + rz, Math.max(w, 0.2), Math.max(d, 0.2), 0, top, top + 1.1);
    const n = Math.round(Math.max(w, d) / 0.6);
    for (let i = 0; i <= n; i++) {
      const t = i / n - 0.5;
      k.box(0.08, 1.0, 0.08, '#6b4a33', x + rx + (w > d ? t * w : 0), top, z + rz + (d > w ? t * d : 0));
    }
  }
  // petite cabane sur la moitié nord
  k.box(4.2, 2.2, 0.15, '#b5814f', x, top, z - 2.3);
  k.box(0.15, 2.2, 2.2, '#b5814f', x - 2.0, top, z - 1.3);
  k.box(0.15, 2.2, 2.2, '#b5814f', x + 2.0, top, z - 1.3);
  k.part(G.prism(), '#5d7a4a', x, top + 2.2, z - 1.35, 4.8, 1.3, 2.9, 0, Math.PI / 2 * 0, 0);
  col.box(x, z - 2.3, 4.2, 0.3, 0, top, top + 2.4);
  col.box(x - 2.0, z - 1.3, 0.3, 2.2, 0, top, top + 2.4);
  col.box(x + 2.0, z - 1.3, 0.3, 2.2, 0, top, top + 2.4);
  // escalier vers le sud
  const steps = 9;
  const rise = (top - y) / steps;
  for (let i = 0; i < steps; i++) {
    const sz = z + P / 2 + 0.35 + (steps - 1 - i) * 0.62;
    const sy = y + rise * (i + 1);
    const gy = groundAt(x, sz);
    k.box(1.4, Math.max(0.2, sy - gy + 0.2), 0.6, i % 2 ? '#9a6a45' : '#8a5d3c', x, gy - 0.2, sz);
    col.box(x, sz, 1.4, 0.62, 0, gy - 1, sy);
  }
  return { top };
}

export function campfire(scene, k, col, x, z) {
  const y = groundAt(x, z);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    k.part(G.dode(), '#8d887c', x + Math.cos(a) * 1.0, y + 0.1, z + Math.sin(a) * 1.0, 0.3, 0.22, 0.28);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    k.part(G.cyl(1, 1, 6), '#5e4330', x + Math.cos(a) * 0.3, y + 0.25, z + Math.sin(a) * 0.3, 0.1, 1.0, 0.1, 1.1, -a + Math.PI / 2, 0);
  }
  col.circle(x, z, 1.1, y - 1, y + 0.3);
  const flame = new THREE.Group();
  const m1 = new THREE.MeshBasicMaterial({ color: '#ffb23e' });
  const m2 = new THREE.MeshBasicMaterial({ color: '#ff6a2a' });
  const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.0, 5), m2);
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 5), m1);
  f1.position.y = 0.5; f2.position.y = 0.45;
  flame.add(f1, f2);
  flame.position.set(x, y + 0.15, z);
  scene.add(flame);
  return (t) => {
    f1.scale.set(1, 1 + Math.sin(t * 13) * 0.15, 1);
    f2.scale.set(1, 1 + Math.sin(t * 17 + 1) * 0.2, 1);
    flame.rotation.y = t * 2;
  };
}

// ---------- Stade ----------
export function stadium(k, col, x, z) {
  const y = 0.4;
  const L = 44, Wd = 28;
  for (let i = 0; i < 11; i++) k.box(L / 11, 0.04, Wd, i % 2 ? '#7fbf55' : '#73b24c', x - L / 2 + (L / 11) * (i + 0.5), y - 0.02, z);
  const line = '#f6f6ef';
  k.box(L, 0.05, 0.18, line, x, y, z - Wd / 2);
  k.box(L, 0.05, 0.18, line, x, y, z + Wd / 2);
  k.box(0.18, 0.05, Wd, line, x - L / 2, y, z);
  k.box(0.18, 0.05, Wd, line, x + L / 2, y, z);
  k.box(0.18, 0.05, Wd, line, x, y, z);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    k.box(1.0, 0.05, 0.16, line, x + Math.cos(a) * 4, y, z + Math.sin(a) * 4, -a + Math.PI / 2);
  }
  for (const s of [-1, 1]) {
    k.box(0.16, 0.05, 12, line, x + s * (L / 2 - 6), y, z);
    k.box(6, 0.05, 0.16, line, x + s * (L / 2 - 3), y, z - 6);
    k.box(6, 0.05, 0.16, line, x + s * (L / 2 - 3), y, z + 6);
  }
  // buts
  const goals = [];
  for (const s of [-1, 1]) {
    const gx = x + s * (L / 2 + 0.1);
    for (const gz of [-2.6, 2.6]) {
      k.cyl(0.1, 2.3, C.white, gx, y, z + gz, 6);
      col.circle(gx, z + gz, 0.12, y - 1, y + 2.3);
    }
    k.part(G.cyl(1, 1, 6), C.white, gx, y + 2.3, z, 0.1, 5.4, 0.1, Math.PI / 2, 0, 0);
    k.box(0.08, 0.08, 5.2, C.white, gx + s * 1.6, y + 0.03, z);
    for (let i = 0; i <= 8; i++) {
      k.box(0.03, 2.3, 0.03, '#e8e8e8', gx + s * 1.6, y, z - 2.6 + i * 0.65);
      k.part(G.box(), '#e8e8e8', gx + s * 0.8, y + 1.15, z - 2.6 + i * 0.65, 0.03, 0.03, 2.8, 0, 0, s * 0.95);
    }
    for (let i = 0; i <= 4; i++) k.box(0.03, 0.03, 5.2, '#e8e8e8', gx + s * 1.6, y + i * 0.55, z);
    col.box(gx + s * 1.7, z, 0.2, 5.4, 0, y - 1, y + 2.3);
    goals.push({ x: gx, s });
  }
  // tribune (marches praticables)
  const bz = z - Wd / 2 - 3.2;
  for (let i = 0; i < 5; i++) {
    const h = 0.4 * (i + 1);
    k.box(26, h, 1.1, i % 2 ? '#d9d3c4' : '#cbc4b2', x, y - 0.05, bz - i * 1.1);
    k.box(26, 0.12, 0.5, i % 2 ? '#3c86c6' : '#d9534a', x, y + h - 0.05, bz - i * 1.1 - 0.2);
    col.box(x, bz - i * 1.1, 26, 1.1, 0, y - 1, y + h + 0.07);
  }
  k.box(26.4, 2.6, 0.3, '#b8b0a0', x, y, bz - 5 * 1.1 + 0.3);
  col.box(x, bz - 5.2, 26.4, 0.4, 0, y - 1, y + 2.6);
  for (const s of [-1, 1]) {
    k.box(0.3, 2.6, 5.8, '#b8b0a0', x + s * 13.2, y, bz - 2.2);
    col.box(x + s * 13.2, bz - 2.2, 0.3, 5.8, 0, y - 1, y + 2.6);
  }
  // tableau d'affichage
  const sx = x + L / 2 + 6, sz = z - 9;
  k.box(0.3, 4.5, 0.3, C.iron, sx, y, sz - 1.8);
  k.box(0.3, 4.5, 0.3, C.iron, sx, y, sz + 1.8);
  k.box(0.5, 2.2, 4.6, '#26313b', sx, y + 4.2, sz);
  col.box(sx, sz, 0.6, 4.6, 0, y - 1, y + 6.5);
  return { y, L, Wd, goals, board: { x: sx - 0.27, y: y + 5.3, z: sz }, stand: { x, z: bz - 4 * 1.1, top: y + 2.07 } };
}

// ---------- Rue ----------
export function busShelter(k, col, x, z, ry) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  k.box(4.4, 0.18, 2.4, '#4d5660', 0, 2.42, 0);
  k.box(4.0, 2.4, 0.08, '#a9cde0', 0, 0, -1.05);
  k.box(4.0, 0.1, 0.1, '#4d5660', 0, 2.35, -1.05);
  for (const s of [-1, 1]) {
    k.box(0.12, 2.45, 0.12, '#4d5660', s * 2.05, 0, -1.05);
    k.box(0.12, 2.45, 0.12, '#4d5660', s * 2.05, 0, 0.9);
    k.box(0.06, 2.3, 1.9, '#a9cde0', s * 2.05, 0, -0.1);
  }
  k.box(2.6, 0.08, 0.45, C.woodLight, 0, 0.5, -0.75);
  k.pop();
  const roof = toWorld(x, z, ry, 0, 0);
  col.box(roof[0], roof[1], 4.4, 2.4, ry, y + 2.42, y + 2.6);
  const back = toWorld(x, z, ry, 0, -1.05);
  col.box(back[0], back[1], 4.1, 0.2, ry, y - 1, y + 2.42);
  for (const s of [-1, 1]) {
    const p = toWorld(x, z, ry, s * 2.05, -0.1);
    col.box(p[0], p[1], 0.2, 2.1, ry, y - 1, y + 2.42);
  }
  return y + 2.6;
}

export function belvedere(k, col, x, z) {
  const y = groundAt(x, z) + 0.35;
  const S = 7;
  for (let i = 0; i < S / 0.5; i++) k.box(S, 0.15, 0.46, i % 2 ? '#a77650' : '#9a6a45', x, y - 0.15, z - S / 2 + 0.25 + i * 0.5);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.25, 1.4, 0.25, '#6b4a33', x + sx * (S / 2 - 0.15), y - 1.2, z + sz * (S / 2 - 0.15));
  col.box(x, z, S, S, 0, y - 2, y);
  const rails = [[0, -S / 2, S, 0.15], [S / 2, 0, 0.15, S], [0, S / 2, S, 0.15]];
  for (const [rx, rz, w, d] of rails) {
    k.box(w, 0.1, d, '#7a5639', x + rx, y + 0.95, z + rz);
    k.box(w, 0.08, d, '#7a5639', x + rx, y + 0.5, z + rz);
    for (let i = 0; i <= 8; i++) {
      const t = i / 8 - 0.5;
      k.box(0.09, 1.0, 0.09, '#6b4a33', x + rx + (w > d ? t * w : 0), y, z + rz + (d > w ? t * d : 0));
    }
    col.box(x + rx, z + rz, Math.max(w, 0.25), Math.max(d, 0.25), 0, y, y + 1.1);
  }
  // longue-vue
  const tx = x + 1.8, tz = z - 1.5;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    k.part(G.box(), '#3c4148', tx + Math.cos(a) * 0.25, y, tz + Math.sin(a) * 0.25, 0.06, 1.2, 0.06, Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
  }
  k.part(G.cyl(1, 1, 10), '#c9a54a', tx, y + 1.25, tz - 0.3, 0.11, 1.0, 0.11, Math.PI / 2 - 0.2, 0, 0);
  k.part(G.cyl(1, 1, 10), '#3c4148', tx, y + 1.2, tz + 0.2, 0.07, 0.3, 0.07, Math.PI / 2 - 0.2, 0, 0);
  col.circle(tx, tz, 0.3, y, y + 1.4);
  return { y, telescope: [tx, tz] };
}
