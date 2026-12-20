// Nouveaux décors des quartiers : véhicules, gare, ferme, camping, immeubles…
import { G } from './kit.js';
import { groundAt } from './terrain.js';
import { baseY, toWorld, win, C } from './props.js';

function shade(hex, f) {
  const n = parseInt(hex.slice(1, 7), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0');
  return '#' + c(n >> 16) + c((n >> 8) & 255) + c(n & 255);
}

export const CAR_COLORS = ['#e63946', '#457b9d', '#f4d35e', '#2a9d8f', '#f1faee', '#8d99ae', '#ff8c42', '#6a4c93', '#3d5a80', '#c1121f'];

// Petite voiture arrondie, avant vers +z local.
export function car(k, col, x, z, ry, color = '#e63946', kind = 'car') {
  const y = groundAt(x, z);
  const L = kind === 'van' ? 4.6 : 3.9, Wd = 1.75;
  k.push(x, y, z, ry);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.part(G.cyl(1, 1, 10), '#23262b', sx * (Wd / 2 - 0.08), 0.34, sz * (L / 2 - 0.75), 0.34, 0.22, 0.34, 0, 0, Math.PI / 2);
  k.box(Wd, 0.62, L, color, 0, 0.3, 0);
  k.box(Wd + 0.04, 0.12, L + 0.04, '#3c4148', 0, 0.26, 0);
  if (kind === 'van') {
    k.box(Wd - 0.04, 1.05, L - 1.3, color, 0, 0.92, -0.5);
    k.box(Wd - 0.1, 0.62, 0.06, '#9fc7dc', 0, 1.1, L / 2 - 1.79, 0, -0.35);
    for (const s of [-1, 1]) k.box(0.05, 0.5, 1.1, '#9fc7dc', s * (Wd / 2 - 0.01), 1.12, L / 2 - 2.5);
  } else {
    k.box(Wd - 0.18, 0.62, L * 0.5, color, 0, 0.92, -0.2);
    k.box(Wd - 0.24, 0.5, 0.06, '#9fc7dc', 0, 0.98, L * 0.05 + 0.02, 0, -0.45);
    k.box(Wd - 0.24, 0.48, 0.06, '#9fc7dc', 0, 0.98, -L * 0.45 + 0.02, 0, 0.45);
    for (const s of [-1, 1]) k.box(0.05, 0.42, L * 0.42, '#9fc7dc', s * (Wd / 2 - 0.08), 1.0, -0.2);
  }
  for (const s of [-1, 1]) {
    k.box(0.32, 0.16, 0.06, '#fff6c8', s * 0.6, 0.62, L / 2);
    k.box(0.3, 0.14, 0.06, '#d62828', s * 0.62, 0.64, -L / 2);
  }
  k.box(0.7, 0.14, 0.05, '#f1f1f1', 0, 0.42, L / 2 + 0.01);
  k.pop();
  col?.box(x, z, Wd, L, ry, y - 1, y + (kind === 'van' ? 2 : 1.55));
}

export function cow(k, col, x, z, ry, spots = '#2b2b2b') {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.18, 0.75, 0.18, '#f4f1ea', sx * 0.3, 0, sz * 0.55);
  k.ico(0.55, 0.45, 0.95, '#f4f1ea', 0, 1.05, 0, 1);
  k.ico(0.3, 0.22, 0.32, spots, 0.3, 1.2, 0.2, 0);
  k.ico(0.26, 0.2, 0.3, spots, -0.32, 1.1, -0.35, 0);
  k.ico(0.28, 0.3, 0.38, '#f4f1ea', 0, 1.35, 1.05, 1);
  k.ico(0.22, 0.16, 0.14, '#f2b8b8', 0, 1.22, 1.38, 1);
  for (const s of [-1, 1]) {
    k.box(0.2, 0.08, 0.1, '#f4f1ea', s * 0.32, 1.5, 0.98, 0, 0, s * 0.3);
    k.cone(0.05, 0.16, '#e9e1c8', s * 0.16, 1.6, 0.95, 5);
    k.sph(0.04, 0.04, 0.03, '#1d1a1a', s * 0.15, 1.45, 1.36, 5, 4);
  }
  k.part(G.cyl(1, 1, 5), '#f4f1ea', 0, 1.1, -0.95, 0.04, 0.6, 0.04, 0.4, 0, 0);
  k.pop();
  col?.circle(x, z, 0.9, y - 1, y + 1.6);
}

export function tent(k, col, x, z, ry, color = '#f4a261') {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  k.part(G.prism(), color, 0, 0, 0, 2.6, 1.6, 3.0, 0, 0, 0);
  k.part(G.prism(), '#3a2a20', 0, 0, 1.52, 1.0, 1.0, 0.04, 0, 0, 0);
  k.box(0.05, 1.7, 0.05, '#555', 0, 0, 1.56);
  k.pop();
  col?.box(x, z, 2.6, 3.0, ry, y - 1, y + 1.5);
}

export function fuelPump(k, col, x, z, ry, color = '#e63946') {
  const y = groundAt(x, z) + 0.25;
  k.push(x, y, z, ry);
  k.box(0.8, 1.7, 0.5, '#f1f1f1', 0, 0, 0);
  k.box(0.82, 0.4, 0.52, color, 0, 1.3, 0);
  k.box(0.5, 0.34, 0.04, '#2b2f35', 0, 0.85, 0.26);
  k.box(0.4, 0.22, 0.02, '#9be7a0', 0, 0.9, 0.28);
  for (const s of [-1, 1]) {
    k.box(0.12, 0.3, 0.12, '#2b2f35', s * 0.44, 0.6, 0.05);
    k.part(G.torus(0.35, 0.025, 4, 10, Math.PI), '#222', s * 0.47, 0.75, 0.25, 1, 1, 1, 0, Math.PI / 2, Math.PI);
  }
  k.pop();
  col?.box(x, z, 0.9, 0.6, ry, y - 1, y + 1.8);
}

export function container(k, col, x, z, ry, color = '#2a9d8f', y0 = null) {
  const y = y0 ?? groundAt(x, z);
  k.push(x, y, z, ry);
  k.box(2.44, 2.6, 6.1, color, 0, 0, 0);
  for (let i = -6; i <= 6; i++) for (const s of [-1, 1]) k.box(0.06, 2.5, 0.12, shade(color, 0.78), s * 1.23, 0.05, i * 0.46);
  k.box(2.3, 2.4, 0.06, color, 0, 0.1, 3.06);
  for (const s of [-0.5, 0.5]) k.box(0.06, 2.3, 0.08, '#d9d9d9', s, 0.15, 3.1);
  k.pop();
  col?.box(x, z, 2.44, 6.1, ry, y - 1, y + 2.6);
  return y + 2.6;
}

export function tractor(k, col, x, z, ry) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  for (const s of [-1, 1]) {
    k.part(G.cyl(1, 1, 12), '#23262b', s * 0.95, 0.75, -0.7, 0.75, 0.45, 0.75, 0, 0, Math.PI / 2);
    k.part(G.cyl(1, 1, 12), '#f2c94c', s * 1.05, 0.75, -0.7, 0.35, 0.3, 0.35, 0, 0, Math.PI / 2);
    k.part(G.cyl(1, 1, 10), '#23262b', s * 0.75, 0.45, 1.2, 0.45, 0.32, 0.45, 0, 0, Math.PI / 2);
  }
  k.box(1.1, 0.8, 2.6, '#2f8a45', 0, 0.55, 0.3);
  k.box(1.0, 0.5, 1.3, '#2f8a45', 0, 1.35, 0.85);
  k.box(1.3, 0.08, 1.3, '#2f8a45', 0, 2.65, -0.55);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.06, 1.3, 0.06, '#23262b', sx * 0.6, 1.35, -0.55 + sz * 0.6);
  k.box(0.9, 0.08, 0.9, '#9fc7dc', 0, 1.9, -0.55);
  k.cyl(0.07, 1.0, '#3c4148', 0.3, 1.8, 1.25, 6);
  k.box(0.9, 0.5, 0.7, '#3c4148', 0, 1.3, -0.6);
  k.pop();
  col?.box(x, z, 2.2, 3.4, ry, y - 1, y + 2.7);
}

export function silo(k, col, x, z, r = 2.8, h = 11) {
  const y = groundAt(x, z);
  k.cyl(r, h, '#cfd6da', x, y, z, 14);
  for (let i = 1; i < 6; i++) k.cyl(r + 0.05, 0.12, '#aab3b8', x, y + (i * h) / 6, z, 14);
  k.part(G.hemi(14, 5), '#b94a3a', x, y + h, z, r + 0.15, r * 0.7, r + 0.15);
  col?.circle(x, z, r, y - 1, y + h);
}

export function waterTower(k, col, x, z) {
  const y = groundAt(x, z);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    k.part(G.box(), '#8d99ae', x + Math.cos(a) * 2.2, y, z + Math.sin(a) * 2.2, 0.3, 12.5, 0.3, Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12);
    col?.circle(x + Math.cos(a) * 2.2, z + Math.sin(a) * 2.2, 0.35, y - 1, y + 8);
  }
  k.cyl(3.2, 4.5, '#e7e2d6', x, y + 12, z, 14);
  k.cyl(3.3, 0.4, '#3d5a80', x, y + 13.5, z, 14);
  k.cone(3.5, 1.8, '#3d5a80', x, y + 16.5, z, 14);
}

export function trainCar(k, col, x, z, kind, color) {
  const y = groundAt(x, z) + 0.45;
  const L = kind === 'loco' ? 11 : 13;
  k.push(x, y, z, Math.PI / 2);
  for (let i = -1; i <= 1; i += 2) for (const s of [-1, 1]) for (const o of [-0.9, 0.9]) {
    k.part(G.cyl(1, 1, 10), '#2b2f35', s * 0.72, 0.45, i * (L / 2 - 2) + o, 0.45, 0.16, 0.45, 0, 0, Math.PI / 2);
  }
  k.box(2.7, 0.35, L, '#2b2f35', 0, 0.55, 0);
  if (kind === 'loco') {
    k.box(2.8, 2.6, L - 3, color, 0, 0.9, -1.5);
    k.box(2.8, 1.5, 3, color, 0, 0.9, L / 2 - 1.5);
    k.box(2.9, 0.3, L - 2.8, '#f4f1ea', 0, 3.5, -1.4);
    k.box(2.5, 0.9, 0.08, '#9fc7dc', 0, 2.3, L / 2 - 3);
    for (const s of [-1, 1]) {
      k.box(0.06, 0.8, 1.4, '#9fc7dc', s * 1.41, 2.4, L / 2 - 4.2);
      k.box(0.3, 0.3, 0.1, '#fff6c8', s * 0.9, 1.6, L / 2 + 0.02);
    }
    k.box(2.82, 0.35, L - 0.2, '#f4f1ea', 0, 1.3, 0);
  } else {
    k.box(2.8, 2.9, L - 0.4, color, 0, 0.9, 0);
    k.box(2.9, 0.3, L - 0.3, '#f4f1ea', 0, 3.8, 0);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(0.06, 0.9, 1.6, '#9fc7dc', s * 1.41, 2.1, -L / 2 + 1.7 + i * 2.4);
    k.box(2.82, 0.25, L - 0.35, '#f4f1ea', 0, 1.5, 0);
  }
  k.pop();
  col?.box(x, z, L, 3, 0, y - 1, y + 4.2);
  return L;
}

// Immeuble de la Résidence des Tours, façade vers +z local.
export function apartment(k, col, x, z, ry, o = {}) {
  const W = o.w || 22, D = o.d || 11, F = o.floors || 5, FH = 2.9;
  const H = F * FH + 0.6;
  const y = baseY(x, z, W, D, ry);
  k.push(x, y, z, ry);
  k.box(W + 0.4, 0.8, D + 0.4, C.stoneDark, 0, -0.6, 0);
  k.box(W, H, D, o.wall || '#f2e3c6', 0, 0.2, 0);
  k.box(W + 0.4, 0.5, D + 0.4, o.trim || '#ffffff', 0, H + 0.2, 0);
  for (let f = 0; f < F; f++) {
    const fy = 0.2 + f * FH;
    k.box(W + 0.05, 0.18, D + 0.05, o.band || '#e0c9a0', 0, fy + FH - 0.1, 0);
    for (let i = 0; i < 5; i++) {
      const wx = -W / 2 + (W * (i + 0.5)) / 5;
      if (f === 0 && i === 2) continue;
      win(k, wx, fy + 1.0, D / 2, 1.5, 1.3, '#ffffff', C.glass);
      win(k, wx, fy + 1.0, -D / 2, 1.5, 1.3, '#ffffff', C.glass);
      if (f > 0 && i % 2 === 1) {
        k.box(2.6, 0.12, 1.1, '#e7e2d6', wx, fy + 0.05, D / 2 + 0.55);
        k.box(2.6, 0.8, 0.08, o.accent || '#e76f51', wx, fy + 0.15, D / 2 + 1.06);
        for (const s of [-1, 1]) k.box(0.08, 0.8, 1.0, o.accent || '#e76f51', wx + s * 1.26, fy + 0.15, D / 2 + 0.55);
      }
    }
  }
  // entrée
  k.box(3.2, 0.2, 2.2, '#d6cdb9', 0, 0.2, D / 2 + 1.1);
  k.box(3.4, 0.15, 2.4, o.accent || '#e76f51', 0, 3.1, D / 2 + 1.1);
  k.box(1.8, 2.4, 0.1, '#9fc7dc', 0, 0.3, D / 2 + 0.02);
  k.pop();
  col.box(x, z, W + 0.4, D + 0.4, ry, y - 1, y + H);
  return { y, H };
}

export function hydrant(k, col, x, z) {
  const y = groundAt(x, z);
  k.cyl(0.16, 0.7, '#d62828', x, y, z, 8);
  k.sph(0.17, 0.14, 0.17, '#d62828', x, y + 0.7, z, 8, 4);
  k.box(0.46, 0.1, 0.1, '#b51f1f', x, y + 0.45, z);
  col?.circle(x, z, 0.22, y - 1, y + 0.85);
}

export function streetLamp(k, col, x, z, ry = 0) {
  const y = groundAt(x, z);
  k.cyl(0.1, 5.2, '#4d5660', x, y, z, 6);
  k.push(x, y + 5.1, z, ry);
  k.box(0.1, 0.1, 1.4, '#4d5660', 0, 0, 0.6);
  k.box(0.36, 0.16, 0.6, '#4d5660', 0, -0.08, 1.25);
  k.box(0.3, 0.05, 0.5, '#fff6c8', 0, -0.12, 1.25);
  k.pop();
  col?.circle(x, z, 0.15, y - 1, y + 5);
}

export function parkingLines(kd, x0, z0, x1, z1, along = 'x', spacing = 2.8, depth = 5) {
  // deux rangées de places le long des bords
  if (along === 'x') {
    for (let x = x0 + 1; x <= x1 - 1; x += spacing) {
      kd.box(0.12, 0.02, depth, '#f1ede1', x, groundAt(x, z0 + depth / 2) + 0.02, z0 + depth / 2);
      kd.box(0.12, 0.02, depth, '#f1ede1', x, groundAt(x, z1 - depth / 2) + 0.02, z1 - depth / 2);
    }
  } else {
    for (let z = z0 + 1; z <= z1 - 1; z += spacing) {
      kd.box(depth, 0.02, 0.12, '#f1ede1', x0 + depth / 2, groundAt(x0 + depth / 2, z) + 0.02, z);
      kd.box(depth, 0.02, 0.12, '#f1ede1', x1 - depth / 2, groundAt(x1 - depth / 2, z) + 0.02, z);
    }
  }
}

export function swanBoat(k, x, z, ry, y) {
  k.push(x, y, z, ry);
  k.ico(0.9, 0.35, 1.3, '#ffffff', 0, 0.2, 0, 1);
  k.box(1.3, 0.3, 1.6, '#f4f1ea', 0, 0.3, -0.1);
  k.part(G.cyl(1, 1, 8), '#ffffff', 0, 0.4, 0.9, 0.13, 1.0, 0.13, -0.35, 0, 0);
  k.ico(0.22, 0.2, 0.3, '#ffffff', 0, 1.35, 1.2, 1);
  k.cone(0.08, 0.25, '#f08a24', 0, 1.3, 1.45, 5, 0, Math.PI / 2);
  k.box(1.0, 0.5, 0.08, '#3c86c6', 0, 0.45, -0.6);
  k.pop();
}

export function lifeguardChair(k, col, x, z, ry) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.1, 2.2, 0.1, '#f4f1ea', sx * 0.5, 0, sz * 0.5);
  k.box(1.2, 0.1, 1.2, '#e63946', 0, 2.2, 0);
  k.box(1.0, 0.7, 0.08, '#e63946', 0, 2.3, -0.5);
  for (let i = 0; i < 5; i++) k.box(0.9, 0.06, 0.12, '#f4f1ea', 0, 0.4 * i + 0.2, 0.6);
  k.cyl(0.05, 1.8, '#888', 0.6, 2.2, -0.5, 5);
  k.cone(1.0, 0.4, '#e63946', 0.6, 4.0, -0.5, 8);
  k.pop();
  col?.box(x, z, 1.2, 1.2, ry, y + 2.2, y + 2.3);
}

export function parasol(k, x, z, color) {
  const y = groundAt(x, z);
  k.cyl(0.04, 2.2, '#f4f1ea', x, y, z, 5);
  k.cone(1.4, 0.5, color, x, y + 1.9, z, 8);
}

export function towel(k, x, z, ry, color) {
  const y = groundAt(x, z);
  k.box(0.9, 0.02, 1.8, color, x, y + 0.01, z, ry);
  k.box(0.9, 0.025, 0.3, '#ffffff', x, y + 0.012, z, ry);
}

export function trampoline(k, col, x, z) {
  const y = groundAt(x, z);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.box(0.08, 0.8, 0.08, '#3c4148', x + Math.cos(a) * 1.8, y, z + Math.sin(a) * 1.8);
  }
  k.cyl(1.9, 0.12, '#3c86c6', x, y + 0.8, z, 16);
  k.cyl(1.6, 0.13, '#22272d', x, y + 0.8, z, 16);
  col?.circle(x, z, 1.9, y - 1, y + 0.93);
}

export function pool(k, col, x, z, w, d) {
  const y = groundAt(x, z);
  k.box(w + 0.6, 0.35, d + 0.6, '#f4f1ea', x, y, z);
  k.box(w, 0.36, d, '#4cc9f0', x, y + 0.01, z);
  col?.box(x, z, w + 0.6, d + 0.6, 0, y - 1, y + 0.36);
}

export function bookBox(k, col, x, z, ry) {
  const y = groundAt(x, z);
  k.push(x, y, z, ry);
  k.box(0.14, 1.0, 0.14, '#5e3d28', 0, 0, 0);
  k.box(1.1, 0.9, 0.7, '#d95d39', 0, 1.0, 0);
  k.part(G.prism(), '#3d7a6a', 0, 1.9, 0, 1.3, 0.45, 0.9, 0, 0, 0);
  k.box(0.9, 0.7, 0.04, '#bfe6f0', 0, 1.1, 0.34);
  for (let i = 0; i < 7; i++) k.box(0.08, 0.28, 0.4, ['#e63946', '#2a9d8f', '#e9c46a', '#457b9d'][i % 4], -0.35 + i * 0.11, 1.12, 0);
  k.box(0.9, 0.04, 0.6, '#f4f1ea', 0, 1.4, 0);
  k.pop();
  col?.box(x, z, 1.1, 0.7, ry, y - 1, y + 2.3);
  return y + 1.45;
}

export function rampBox(k, col, x, z, w, d, h, color = '#b8b2a7') {
  // module de skate : plateau plat avec deux pentes décoratives
  const y = groundAt(x, z);
  k.box(w, h, d, color, x, y, z);
  k.box(w + 0.04, 0.06, d + 0.04, '#6c7077', x, y + h, z);
  for (const s of [-1, 1]) k.part(G.prism(), color, x, y, z + s * d / 2, 4.4, h, w, 0, Math.PI / 2, 0);
  col.box(x, z, w, d, 0, y - 1, y + h);
  // marches cachées sous les pentes pour monter dessus
  for (const s of [-1, 1]) for (let i = 1; i <= 3; i++) col.box(x, z + s * (d / 2 + 2.2 - i * 0.55), w, 0.55, 0, y - 1, y + (h * i) / 4, { noMask: true, cam: false });
  return y + h;
}
