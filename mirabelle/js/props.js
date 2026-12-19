// Bâtiments et mobilier urbain, tous fabriqués à partir de formes simples.
import * as THREE from 'three';
import { groundAt } from './terrain.js';
import { G } from './kit.js';

export const C = {
  stone: '#d6cdb9', stoneDark: '#aaa08c', wood: '#8a5a3b', woodDark: '#5e3d28', woodLight: '#b98a5e',
  white: '#f5f2ea', glass: '#7fa3c4', glassDark: '#56789b', iron: '#3c4148', roofRed: '#c8553d',
  slate: '#5b6673', green: '#4c8a4f', asphalt: '#5f6268', sidewalk: '#cdc7ba',
};

export function toWorld(x, z, ry, lx, lz) {
  const c = Math.cos(ry), s = Math.sin(ry);
  return [x + lx * c + lz * s, z - lx * s + lz * c];
}

export function baseY(x, z, w, d, ry) {
  let m = Infinity;
  for (const [a, b] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]]) {
    const [px, pz] = toWorld(x, z, ry, a, b);
    m = Math.min(m, groundAt(px, pz));
  }
  return m;
}

// Fenêtre tournée vers +z local.
export function win(k, x, y, z, w, h, frame = C.white, glass = C.glass, shutter = null) {
  k.box(w + 0.22, h + 0.22, 0.12, frame, x, y - 0.11, z);
  k.box(w, h, 0.16, glass, x, y, z + 0.01);
  k.box(0.08, h, 0.2, frame, x, y, z + 0.02);
  k.box(w, 0.08, 0.2, frame, x, y + h * 0.55, z + 0.02);
  k.box(w + 0.4, 0.1, 0.32, frame, x, y - 0.2, z + 0.1);
  if (shutter) {
    k.box(w * 0.5, h + 0.1, 0.08, shutter, x - w * 0.78, y - 0.05, z + 0.02);
    k.box(w * 0.5, h + 0.1, 0.08, shutter, x + w * 0.78, y - 0.05, z + 0.02);
  }
}

export function door(k, x, y, z, color, w = 1.1, h = 2.15, frame = C.white) {
  k.box(w + 0.3, h + 0.18, 0.12, frame, x, y, z);
  k.box(w, h, 0.18, color, x, y, z + 0.01);
  k.box(0.1, 0.1, 0.12, '#e2c35c', x + w * 0.32, y + h * 0.48, z + 0.12);
  k.box(w + 0.5, 0.16, 0.7, C.stoneDark, x, y - 0.16, z + 0.35);
}

// ---------- Maisons ----------
export function house(k, col, x, z, ry, o = {}) {
  const W = o.w || 9, D = o.d || 8, F = o.floors || 2, FH = 3.1;
  const H = F * FH;
  const y = baseY(x, z, W, D, ry);
  const roofH = o.roofH || 3.4;
  k.push(x, y, z, ry);
  k.box(W + 0.4, 0.9, D + 0.4, C.stoneDark, 0, -0.6, 0);
  k.box(W, H, D, o.wall, 0, 0.3, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.3, H, 0.3, o.trim || C.white, sx * (W / 2 - 0.1), 0.3, sz * (D / 2 - 0.1));
  k.box(W + 0.2, 0.25, D + 0.2, o.trim || C.white, 0, H + 0.25, 0);
  // toit à deux pans, faîtage parallèle à la façade
  k.part(G.prism(), o.roof, 0, H + 0.45, 0, D + 1.2, roofH, W + 1.1, 0, Math.PI / 2, 0);
  if (o.chimney !== false) {
    k.box(0.9, roofH + 0.6, 0.9, o.chimneyColor || '#a65a43', W * 0.28, H + 0.6, -D * 0.12);
    k.box(1.1, 0.2, 1.1, C.stoneDark, W * 0.28, H + roofH + 1.2, -D * 0.12);
  }
  const fz = D / 2;
  // rez-de-chaussée
  door(k, o.doorX ?? -W * 0.18, 0.45, fz, o.door || '#3d7ab8');
  win(k, W * 0.25, 1.35, fz, 1.5, 1.25, C.white, C.glass, o.shutter);
  if (W > 9.5) win(k, -W * 0.38, 1.35, fz, 1.2, 1.25, C.white, C.glass, o.shutter);
  // petit auvent au-dessus de la porte
  k.box(1.9, 0.14, 1.1, o.roof, o.doorX ?? -W * 0.18, 2.85, fz + 0.5);
  for (let f = 1; f < F; f++) {
    win(k, -W * 0.25, f * FH + 1.0, fz, 1.3, 1.3, C.white, C.glass, o.shutter);
    win(k, W * 0.25, f * FH + 1.0, fz, 1.3, 1.3, C.white, C.glass, o.shutter);
  }
  // fenêtres sur les côtés et derrière
  for (const s of [-1, 1]) {
    k.push(s * W / 2, 0, 0, s * Math.PI / 2);
    win(k, 0, 1.35, 0, 1.2, 1.2, C.white, C.glass);
    if (F > 1) win(k, 0, FH + 1.0, 0, 1.0, 1.1, C.white, C.glass);
    k.pop();
  }
  k.push(0, 0, -D / 2, Math.PI);
  win(k, -W * 0.22, 1.35, 0, 1.3, 1.2, C.white, C.glass);
  win(k, W * 0.22, 1.35, 0, 1.3, 1.2, C.white, C.glass);
  k.pop();
  k.pop();
  col.box(x, z, W + 0.4, D + 0.4, ry, y - 1, y + H + roofH);
  return y;
}

export function garage(k, col, x, z, ry, wall, roof) {
  const y = baseY(x, z, 5, 6, ry);
  k.push(x, y, z, ry);
  k.box(5, 3, 6, wall, 0, -0.3, 0);
  k.part(G.prism(), roof, 0, 2.7, 0, 5.6, 1.4, 6.6);
  k.box(3.6, 2.3, 0.1, '#e8e4da', 0, 0, 3.02);
  for (let i = 0; i < 5; i++) k.box(3.6, 0.05, 0.14, '#c8c2b6', 0, 0.3 + i * 0.45, 3.04);
  k.pop();
  col.box(x, z, 5, 6, ry, y - 1, y + 4);
}

// Abri de jardin ouvert sur l'avant
export function shed(k, col, x, z, ry, wall = '#9c6b45', roof = '#5d6a4a') {
  const y = baseY(x, z, 3.4, 3, ry);
  k.push(x, y, z, ry);
  k.box(3.4, 0.2, 3, C.woodDark, 0, -0.1, 0);
  k.box(3.4, 2.4, 0.15, wall, 0, 0, -1.45);
  k.box(0.15, 2.4, 3, wall, -1.62, 0, 0);
  k.box(0.15, 2.4, 3, wall, 1.62, 0, 0);
  for (let i = -1; i <= 1; i++) k.box(0.05, 2.3, 0.05, C.woodDark, i * 1.1, 0, -1.36);
  k.part(G.prism(), roof, 0, 2.4, 0, 3.9, 1.0, 3.6, 0, 0, 0);
  k.box(1.2, 0.8, 0.6, C.woodLight, -0.9, 0, -1.0);
  k.pop();
  const back = toWorld(x, z, ry, 0, -1.45);
  col.box(back[0], back[1], 3.4, 0.3, ry, y - 1, y + 3.4);
  for (const s of [-1, 1]) {
    const p = toWorld(x, z, ry, s * 1.62, 0);
    col.box(p[0], p[1], 0.3, 3, ry, y - 1, y + 3.4);
  }
}

// ---------- Commerces ----------
export function shop(k, col, x, z, ry, o = {}) {
  const W = o.w || 13, D = o.d || 10, H = o.h || 7;
  const y = baseY(x, z, W, D, ry);
  k.push(x, y, z, ry);
  k.box(W + 0.3, 0.7, D + 0.3, C.stoneDark, 0, -0.5, 0);
  k.box(W, H, D, o.wall, 0, 0.2, 0);
  // socle de la vitrine
  k.box(W - 0.2, 0.6, 0.3, o.base || '#6b4a3a', 0, 0.2, D / 2);
  // vitrine
  const fz = D / 2;
  k.box(W * 0.62, 2.2, 0.14, o.frame || C.white, -W * 0.12, 0.8, fz);
  k.box(W * 0.62 - 0.3, 1.9, 0.2, C.glass, -W * 0.12, 0.95, fz + 0.01);
  for (let i = 1; i < 3; i++) k.box(0.08, 1.9, 0.22, o.frame || C.white, -W * 0.12 - W * 0.31 + (W * 0.62 * i) / 3, 0.95, fz + 0.02);
  door(k, W * 0.33, 0.2, fz, o.door || '#7a3b2e', 1.4, 2.4, o.frame || C.white);
  // auvent rayé
  const n = 10;
  const aw = W * 0.9;
  for (let i = 0; i < n; i++) {
    k.box(aw / n + 0.01, 0.1, 1.8, i % 2 ? o.awning[0] : o.awning[1], -aw / 2 + (aw / n) * (i + 0.5), 3.15, fz + 0.85, 0, 0.42, 0);
    k.box(aw / n + 0.01, 0.35, 0.08, i % 2 ? o.awning[0] : o.awning[1], -aw / 2 + (aw / n) * (i + 0.5), 2.62, fz + 1.62);
  }
  // étage
  for (let i = 0; i < 3; i++) win(k, -W / 3 + (i * W) / 3, 4.3, fz, 1.3, 1.5, o.frame || C.white, C.glass, o.shutter);
  // corniche
  k.box(W + 0.6, 0.35, D + 0.6, o.trim || C.white, 0, H + 0.2, 0);
  if (o.roof) k.part(G.prism(), o.roof, 0, H + 0.55, 0, D + 0.4, 2.2, W + 0.4, 0, Math.PI / 2, 0);
  else k.box(W + 0.2, 0.6, D + 0.2, o.trim || C.white, 0, H + 0.55, 0);
  // panneau d'enseigne (support)
  k.box(W * 0.7, 1.15, 0.12, o.signBg || '#2f4b3a', 0, H - 1.7, fz + 0.02);
  k.pop();
  col.box(x, z, W + 0.3, D + 0.3, ry, y - 1, y + H + 2);
  return { y, signPos: toWorld(x, z, ry, 0, fz + 0.1), signY: y + H - 1.12, signW: W * 0.66 };
}

// ---------- Mobilier ----------
export function fenceLine(k, col, pts, o = {}) {
  const color = o.color || C.white, h = o.h || 0.9, gap = o.gap || 0.32;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const ry = Math.atan2(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / gap));
    for (let j = 0; j <= n; j++) {
      const t = j / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const y = groundAt(x, z);
      if (o.rail) {
        if (j % 4 === 0) k.box(0.16, h, 0.16, color, x, y - 0.1, z, ry);
      } else {
        k.box(0.12, h, 0.07, color, x, y - 0.1, z, ry + Math.PI / 2);
        k.cone(0.07, 0.14, color, x, y + h - 0.1, z, 4, Math.PI / 4);
      }
    }
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, my = groundAt(mx, mz);
    const ya = groundAt(ax, az), yb = groundAt(bx, bz);
    const pitch = Math.atan2(yb - ya, len);
    for (const hh of o.rail ? [h * 0.45, h * 0.85] : [h * 0.3, h * 0.7]) {
      k.part(G.box(), color, mx, (ya + yb) / 2 + hh - 0.1, mz, 0.06, 0.09, len, -pitch, ry, 0);
    }
    if (col) col.box(mx, mz, 0.2, len, ry, my - 1, my + h);
  }
}

export function mailbox(k, col, x, z, ry, color = '#d24b3e') {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  k.box(0.12, 1.0, 0.12, C.woodDark, 0, 0, 0);
  k.box(0.42, 0.36, 0.6, color, 0, 1.0, 0);
  k.part(G.cyl(1, 1, 8), color, 0, 1.36, 0.3, 0.21, 0.6, 0.18, Math.PI / 2, 0, 0);
  k.box(0.05, 0.3, 0.1, '#f2c13c', 0.25, 1.25, -0.1);
  k.pop();
  col.circle(x, z, 0.3, y - 1, y + 1.5);
}

export function lamp(k, col, x, z) {
  const y = groundAt(x, z);
  k.cyl(0.18, 0.3, C.iron, x, y, z, 6);
  k.cyl(0.07, 3.6, C.iron, x, y + 0.3, z, 6);
  k.cyl(0.12, 0.2, C.iron, x, y + 3.85, z, 6);
  k.cyl(0.28, 0.5, '#fff1c4', x, y + 4.0, z, 6, 0.2);
  k.cone(0.4, 0.35, C.iron, x, y + 4.45, z, 6);
  col.circle(x, z, 0.2, y - 1, y + 4.6);
}

export function bench(k, col, x, z, ry, color = C.wood) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  for (const s of [-0.8, 0.8]) {
    k.box(0.12, 0.45, 0.5, C.iron, s, 0, 0);
    k.box(0.12, 0.65, 0.1, C.iron, s, 0.4, -0.25, 0, -0.15);
  }
  for (let i = 0; i < 3; i++) k.box(1.9, 0.06, 0.15, color, 0, 0.45, -0.18 + i * 0.18);
  for (let i = 0; i < 2; i++) k.box(1.9, 0.14, 0.05, color, 0, 0.62 + i * 0.22, -0.3, 0, -0.15);
  k.pop();
  col.box(x, z, 1.9, 0.6, ry, y - 0.5, y + 0.52);
}

export function picnicTable(k, col, x, z, ry) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  k.box(2.2, 0.1, 0.9, C.woodDark, 0, 0.72, 0);
  for (const s of [-1, 1]) {
    k.box(2.2, 0.08, 0.35, C.woodDark, 0, 0.42, s * 0.78);
    k.box(0.12, 0.8, 0.12, '#4a3122', -0.85, 0, s * 0.25, 0, s * 0.45);
    k.box(0.12, 0.8, 0.12, '#4a3122', 0.85, 0, s * 0.25, 0, s * 0.45);
  }
  k.pop();
  col.box(x, z, 2.2, 0.9, ry, y - 0.5, y + 0.82);
  for (const s of [-1, 1]) {
    const p = toWorld(x, z, ry, 0, s * 0.78);
    col.box(p[0], p[1], 2.2, 0.35, ry, y - 0.5, y + 0.5);
  }
}

export function trashBin(k, col, x, z, color = '#3f7d55') {
  const y = groundAt(x, z);
  k.cyl(0.35, 0.95, color, x, y, z, 8, 0.38);
  k.cyl(0.4, 0.1, '#2f5f40', x, y + 0.95, z, 8);
  col.circle(x, z, 0.38, y - 1, y + 1.05);
}

export function crate(k, col, x, z, y, s = 1, ry = 0) {
  k.box(s, s * 0.8, s, '#c49a62', x, y, z, ry);
  k.box(s + 0.04, 0.1, s + 0.04, '#9c7443', x, y + s * 0.35, z, ry);
  col.box(x, z, s, s, ry, y - 0.5, y + s * 0.8);
}

export function flowerBed(k, veg, x, z, w, d, ry, colors) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  k.box(w + 0.3, 0.3, d + 0.3, '#b9a98c', 0, -0.05, 0);
  k.box(w, 0.32, d, '#6b4a33', 0, -0.03, 0);
  k.pop();
  for (let i = 0; i < w * d * 3; i++) {
    const [px, pz] = toWorld(x, z, ry, (veg.rnd() - 0.5) * w * 0.9, (veg.rnd() - 0.5) * d * 0.9);
    veg.flower(px, y + 0.28, pz, colors[i % colors.length]);
  }
}

export function signpost(k, col, x, z) {
  const y = groundAt(x, z);
  k.box(0.22, 3.1, 0.22, C.woodDark, x, y - 0.2, z);
  k.cone(0.2, 0.25, C.woodDark, x, y + 2.9, z, 4, Math.PI / 4);
  col.circle(x, z, 0.2, y - 1, y + 3);
  return y;
}

export function boulder(k, col, x, z, s, color = '#9b978c') {
  const y = groundAt(x, z);
  k.part(G.dode(), color, x, y + s * 0.35, z, s, s * 0.75, s * 0.9, 0, x * 0.37, 0);
  if (col) col.circle(x, z, s * 0.85, y - 1, y + s * 1.05);
  return y + s * 1.05;
}

export function haybale(k, col, x, z, ry) {
  const y = groundAt(x, z);
  k.part(G.cyl(1, 1, 10), '#e2bf5e', x, y + 0.75, z, 0.75, 1.3, 0.75, Math.PI / 2, ry, 0);
  col.box(x, z, 1.3, 1.5, ry, y - 0.5, y + 1.5);
}

export function mushroom(k, x, z, s = 1) {
  const y = groundAt(x, z);
  k.cyl(0.08 * s, 0.3 * s, '#f1ead8', x, y, z, 6);
  k.part(G.hemi(8, 3), '#d4483b', x, y + 0.28 * s, z, 0.24 * s, 0.18 * s, 0.24 * s);
  k.sph(0.035 * s, 0.03 * s, 0.035 * s, '#ffffff', x + 0.1 * s, y + 0.4 * s, z, 4, 3);
  k.sph(0.035 * s, 0.03 * s, 0.035 * s, '#ffffff', x - 0.07 * s, y + 0.42 * s, z + 0.08 * s, 4, 3);
}

export function log(k, col, x, z, ry, len = 3, r = 0.35) {
  const y = groundAt(x, z);
  k.part(G.cyl(1, 1, 7), '#7a5639', x, y + r, z, r, len, r, Math.PI / 2, ry, 0);
  col.box(x, z, r * 2, len, ry, y - 0.5, y + r * 2);
}

export function dogHouse(k, col, x, z, ry) {
  const y = baseY(x, z, 1.6, 1.8, ry);
  k.push(x, y, z, ry);
  k.box(1.5, 1.1, 1.7, '#c0533f', 0, 0, 0);
  k.part(G.prism(), '#5b6673', 0, 1.1, 0, 1.9, 0.8, 2.0);
  k.box(0.7, 0.8, 0.06, '#3b2a20', 0, 0.05, 0.85);
  k.pop();
  col.box(x, z, 1.6, 1.8, ry, y - 1, y + 1.9);
}
