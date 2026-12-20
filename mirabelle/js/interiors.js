// Bâtiments où l'on peut entrer. Chacun a :
//  - un socle, un sol et des murets (hauts de 1 m) toujours visibles ;
//  - une « coque » à part (murs complets, toit, façade, enseignes) qui
//    s'efface en fondu quand Tibo entre, pour voir l'intérieur d'en haut ;
//  - une porte animée qui s'ouvre toute seule quand Tibo approche.
import * as THREE from 'three';
import { Batch, Kit, G, buildMesh } from './kit.js';
import { baseY, toWorld, win, C } from './props.js';
import { signMesh } from './signs.js';
import { groundAt } from './terrain.js';
import { damp } from './util.js';

const LOW = 1.0; // hauteur des murets visibles de l'intérieur
const T = 0.3; // épaisseur des murs

const doorMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });

export class Interiors {
  constructor(scene, col) {
    this.scene = scene;
    this.col = col;
    this.list = [];
    this.current = null;
  }

  // o : { id, name, x, z, ry, w, d, h, wall, inner, floor, trim, roof: { kind: 'gable'|'flat'|'shed', color, h },
  //       door: { x, w, color, kind: 'swing'|'slide'|'double' }, windows: bool, facade(ks, b), furnish(k, b) }
  add(k, o) {
    const W = o.w, D = o.d, Hh = o.h || 3.4;
    const x = o.x, z = o.z, ry = o.ry || 0;
    const y = baseY(x, z, W + 0.6, D + 0.6, ry);
    const fy = y + 0.17;
    const id = 'bld:' + o.id;
    const col = this.col;
    const door = { x: 0, w: 1.4, h: 2.35, color: '#7a3b2e', kind: 'swing', ...(o.door || {}) };
    const b = {
      id, o, name: o.name, x, z, ry, W, D, H: Hh, y, fy, door, cos: Math.cos(ry), sin: Math.sin(ry),
      world: (lx, lz) => toWorld(x, z, ry, lx, lz),
      cbox: (lx, lz, w, d, h, lry = 0, y0 = 0) => {
        const p = toWorld(x, z, ry, lx, lz);
        col.box(p[0], p[1], w, d, ry + lry, fy + y0 - 0.05, fy + y0 + h, { cam: false, noMask: true });
      },
      ccircle: (lx, lz, r, h) => {
        const p = toWorld(x, z, ry, lx, lz);
        col.circle(p[0], p[1], r, fy - 0.05, fy + h, { noMask: true });
      },
      fade: 1, inside: false, open: 0,
    };

    // ---------- socle, sol et murets (lot commun) ----------
    k.push(x, y, z, ry);
    k.box(W + 0.4, 0.8, D + 0.4, o.base || C.stoneDark, 0, -0.63, 0);
    k.box(W - 0.5, 0.03, D - 0.5, o.floor || '#c9a77a', 0, 0.15, 0);
    if (o.floorTiles) {
      for (let i = -Math.floor(W / 2) + 1; i < W / 2 - 0.5; i += 2)
        for (let j = -Math.floor(D / 2) + 1; j < D / 2 - 0.5; j += 2)
          if (((i + j) / 2) % 2 === 0) k.box(1, 0.031, 1, o.floorTiles, i - 0.5, 0.152, j - 0.5);
    }
    k.pop();
    // segments de murs (centre local, longueur, axe), porte sur la façade +z
    const fx = door.x, fw = door.w;
    const segs = [
      // [cx, cz, len, alongX]
      [0, -(D / 2 - T / 2), W, true],
      [-(W / 2 - T / 2), 0, D - 2 * T, false],
      [W / 2 - T / 2, 0, D - 2 * T, false],
    ];
    const frontL = fx - fw / 2 - -W / 2, frontR = W / 2 - (fx + fw / 2);
    if (frontL > 0.05) segs.push([-W / 2 + frontL / 2, D / 2 - T / 2, frontL, true]);
    if (frontR > 0.05) segs.push([W / 2 - frontR / 2, D / 2 - T / 2, frontR, true]);
    const inner = o.inner || '#f4ecdc', wall = o.wall;
    k.push(x, fy, z, ry);
    for (const [cx, cz, len, ax] of segs) {
      const w = ax ? len : T - 0.02, d = ax ? T - 0.02 : len;
      // moitié extérieure couleur façade, moitié intérieure couleur des murs
      const out = ax ? Math.sign(cz) : Math.sign(cx);
      const ox = ax ? 0 : out * 0.07, oz = ax ? out * 0.07 : 0;
      const hw = ax ? w : 0.14, hd = ax ? 0.14 : d;
      k.box(hw, LOW, hd, wall, cx + ox, 0, cz + oz);
      k.box(hw, LOW, hd, inner, cx - ox, 0, cz - oz);
      k.box(w, 0.06, d, o.trim || C.white, cx, LOW, cz);
    }
    k.pop();

    // ---------- coque (lot à part) ----------
    const sb = new Batch(1e9, 21);
    const ks = new Kit(sb);
    ks.push(x, fy, z, ry);
    const top = Hh;
    for (const [cx, cz, len, ax] of segs) ks.box(ax ? len : T, top, ax ? T : len, wall, cx, 0, cz);
    // linteau au-dessus de la porte
    ks.box(fw + 0.02, top - door.h, T, wall, fx, door.h, D / 2 - T / 2);
    // chaînages d'angle et corniche
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ks.box(0.34, top, 0.34, o.trim || C.white, sx * (W / 2 - 0.15), 0, sz * (D / 2 - 0.15));
    ks.box(W + 0.24, 0.25, D + 0.24, o.trim || C.white, 0, top, 0);
    // encadrement de porte
    ks.box(fw + 0.36, 0.18, 0.12, o.trim || C.white, fx, door.h, D / 2 + 0.02);
    for (const s of [-1, 1]) ks.box(0.16, door.h, 0.12, o.trim || C.white, fx + s * (fw / 2 + 0.08), 0, D / 2 + 0.02);
    // toit
    const roof = o.roof || { kind: 'gable', color: C.roofRed, h: 2.6 };
    if (roof.kind === 'gable') {
      ks.part(G.prism(), roof.color, 0, top + 0.2, 0, D + 1.1, roof.h, W + 0.9, 0, Math.PI / 2, 0);
    } else if (roof.kind === 'gableSide') {
      ks.part(G.prism(), roof.color, 0, top + 0.2, 0, W + 0.9, roof.h, D + 1.0, 0, 0, 0);
    } else {
      ks.box(W + 0.1, 0.35, D + 0.1, roof.color || '#9a9a94', 0, top + 0.1, 0);
      ks.box(W + 0.3, 0.6, 0.25, o.trim || C.white, 0, top + 0.1, D / 2 + 0.03);
      ks.box(W + 0.3, 0.6, 0.25, o.trim || C.white, 0, top + 0.1, -D / 2 - 0.03);
      for (const s of [-1, 1]) ks.box(0.25, 0.6, D + 0.3, o.trim || C.white, s * (W / 2 + 0.03), top + 0.1, 0);
    }
    // fenêtres sur les côtés et à l'arrière
    if (o.windows !== false) {
      const wy = 1.2;
      for (const s of [-1, 1]) {
        const nw = Math.max(1, Math.floor(D / 4.5));
        for (let i = 0; i < nw; i++) {
          ks.push(s * W / 2, 0, -D / 2 + (D * (i + 0.5)) / nw, s * Math.PI / 2);
          win(ks, 0, wy, 0, 1.2, 1.2, o.trim || C.white, C.glass, o.shutter || null);
          ks.pop();
        }
      }
      const nb = Math.max(1, Math.floor(W / 4.5));
      for (let i = 0; i < nb; i++) {
        ks.push(-W / 2 + (W * (i + 0.5)) / nb, 0, -D / 2, Math.PI);
        win(ks, 0, wy, 0, 1.2, 1.2, o.trim || C.white, C.glass);
        ks.pop();
      }
    }
    ks.pop();
    const shell = new THREE.Group();
    shell.name = 'shell:' + o.id;
    b.signs = [];
    b.sign = (lines, lx, ly, lz, w, h, so = {}) => {
      const m = signMesh(lines, w, h, so);
      const p = toWorld(x, z, ry, lx, lz);
      m.position.set(p[0], fy + ly, p[1]);
      m.rotation.y = ry + (so.ry || 0);
      shell.add(m);
      b.signs.push(m);
      return m;
    };
    b.ks = ks;
    if (o.facade) {
      ks.push(x, fy, z, ry);
      o.facade(ks, b);
      ks.pop();
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
    const built = sb.build(mat, { name: 'shellmesh' });
    for (const m of built.children) shell.add(m);
    this.scene.add(shell);
    b.shell = shell;
    b.mat = mat;

    // ---------- intérieur ----------
    if (o.furnish) {
      k.push(x, fy, z, ry);
      o.furnish(k, b);
      k.pop();
    }

    // ---------- collisions ----------
    const yTop = fy + top + 3;
    for (const [cx, cz, len, ax] of segs) {
      const p = toWorld(x, z, ry, cx, cz);
      col.box(p[0], p[1], ax ? len : T, ax ? T : len, ry, fy - 1, yTop, { id, cam: true });
    }
    const lp = toWorld(x, z, ry, fx, D / 2 - T / 2);
    col.box(lp[0], lp[1], fw, T, ry, fy + door.h, yTop, { id, cam: true });
    col.box(x, z, W - 0.2, D - 0.2, ry, y - 1, fy, { cam: false, id: id + ':floor', grass0: true });
    // marche devant la porte si le terrain descend
    const out = toWorld(x, z, ry, fx, D / 2 + 0.9);
    const gOut = groundAt(out[0], out[1]);
    if (fy - gOut > 0.3) {
      k.push(x, fy, z, ry);
      k.box(fw + 1, (fy - gOut) / 2 + 0.05, 0.9, C.stoneDark, fx, gOut - fy - 0.05, D / 2 + 0.75);
      k.pop();
      col.box(out[0], out[1], fw + 1, 0.9, ry, gOut - 1, (fy + gOut) / 2, { noMask: true });
    }

    // ---------- porte ----------
    b.doorParts = [];
    const dw = door.kind === 'swing' ? fw : fw / 2;
    const n = door.kind === 'swing' ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const glass = door.glass ?? door.kind !== 'swing';
      const mesh = buildMesh((kk) => {
        const ox = i === 0 ? dw / 2 : -dw / 2;
        if (glass) {
          kk.box(dw - 0.04, door.h - 0.04, 0.06, '#9fcfe0', ox, 0, 0);
          kk.box(dw, 0.12, 0.09, door.color, ox, 0, 0);
          kk.box(dw, 0.12, 0.09, door.color, ox, door.h - 0.14, 0);
          kk.box(0.1, door.h, 0.09, door.color, i === 0 ? 0.05 : -0.05, 0, 0);
          kk.box(0.1, door.h, 0.09, door.color, i === 0 ? dw - 0.05 : -dw + 0.05, 0, 0);
        } else {
          kk.box(dw - 0.04, door.h - 0.04, 0.08, door.color, ox, 0, 0);
          kk.box(dw * 0.62, 0.7, 0.1, '#cfe6ee', ox, door.h * 0.58, 0);
          kk.box(dw - 0.3, 0.06, 0.11, '#e2c35c', ox, door.h * 0.45, 0.02);
          kk.box(0.08, 0.08, 0.14, '#e2c35c', ox + dw * 0.36, door.h * 0.47, 0.06);
        }
      }, doorMat);
      // charnière (ou bord de coulisse)
      const hx = i === 0 ? fx - fw / 2 : fx + fw / 2;
      const p = toWorld(x, z, ry, hx, D / 2 - 0.05);
      const pivot = new THREE.Group();
      pivot.position.set(p[0], fy, p[1]);
      pivot.rotation.y = ry;
      pivot.add(mesh);
      mesh.castShadow = true;
      this.scene.add(pivot);
      b.doorParts.push({ pivot, mesh, side: i === 0 ? 1 : -1, slide: door.kind !== 'swing' });
    }
    b.doorPos = toWorld(x, z, ry, fx, D / 2);
    this.list.push(b);
    return b;
  }

  footprints() {
    return this.list.map((b) => ({ x: b.x, z: b.z, w: b.W, d: b.D, ry: b.ry }));
  }

  // Ouvre les portes, détecte l'entrée et la sortie, fait disparaître la coque.
  update(dt, player) {
    let cur = null;
    for (const b of this.list) {
      const dx = player.pos.x - b.x, dz = player.pos.z - b.z;
      if (dx * dx + dz * dz > 900) {
        if (b.open > 0.001) this._door(b, damp(b.open, 0, 6, dt));
        continue;
      }
      const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
      const inside = Math.abs(lx) < b.W / 2 - 0.2 && Math.abs(lz) < b.D / 2 - 0.2 && player.pos.y < b.fy + b.H;
      if (inside) cur = b;
      const dd = Math.hypot(player.pos.x - b.doorPos[0], player.pos.z - b.doorPos[1]);
      const want = dd < 3.4 ? 1 : 0;
      if (want !== b._doorWant) { b._doorWant = want; this.onDoor?.(b, want); }
      this._door(b, damp(b.open, want, 7, dt));
    }
    const prev = this.current;
    this.current = cur;
    for (const b of this.list) {
      const want = b === cur ? 0 : 1;
      if (Math.abs(b.fade - want) < 0.001) continue;
      b.fade = damp(b.fade, want, 9, dt);
      if (Math.abs(b.fade - want) < 0.01) b.fade = want;
      const op = b.fade;
      const tr = op < 1;
      if (tr !== b._tr) {
        b._tr = tr;
        b.mat.transparent = tr;
        b.mat.needsUpdate = true;
        for (const s of b.signs) { s.material.transparent = tr || s.material.alphaTest > 0; s.material.needsUpdate = true; }
      }
      b.mat.opacity = op;
      b.mat.depthWrite = op > 0.6;
      for (const s of b.signs) s.material.opacity = op;
      b.shell.visible = op > 0.02;
      for (const m of b.shell.children) m.castShadow = op > 0.5;
    }
    return { entered: cur && cur !== prev ? cur : null, left: prev && prev !== cur ? prev : null, current: cur };
  }
  _door(b, v) {
    b.open = v;
    for (const d of b.doorParts) {
      if (d.slide) d.mesh.position.x = d.side * -v * (b.door.w / 2 - 0.1);
      else d.pivot.rotation.y = b.ry - v * 1.5;
    }
  }
}

// ---------- Mobilier (coordonnées locales, y = 0 au niveau du sol) ----------
const PRODUCTS = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#457b9d', '#ffb4a2', '#8ac926', '#ffffff', '#6a4c93', '#ff595e'];

export const F = {
  shelf(k, b, lx, lz, ry, w = 3, d = 0.6, h = 1.8, frame = '#e7e2d6', seed = 1) {
    k.push(lx, 0, lz, ry);
    k.box(w, 0.12, d, frame, 0, 0, 0);
    k.box(w, h, 0.06, frame, 0, 0, -d / 2 + 0.03);
    for (const s of [-1, 1]) k.box(0.06, h, d, frame, s * (w / 2 - 0.03), 0, 0);
    const rows = Math.floor(h / 0.48);
    for (let r = 0; r < rows; r++) {
      const yy = 0.12 + r * 0.48;
      if (r > 0) k.box(w - 0.08, 0.04, d - 0.04, frame, 0, yy - 0.04, 0);
      let px = -w / 2 + 0.12;
      let i = seed * 7 + r * 3;
      while (px < w / 2 - 0.2) {
        const pw = 0.16 + ((i * 37) % 5) * 0.04, ph = 0.18 + ((i * 13) % 4) * 0.05;
        if (px + pw > w / 2 - 0.08) break;
        if ((i * 31) % 7 === 0) k.cyl(pw * 0.4, ph, PRODUCTS[i % PRODUCTS.length], px + pw / 2, yy, 0.02, 6);
        else k.box(pw, ph, d * 0.6, PRODUCTS[i % PRODUCTS.length], px + pw / 2, yy, 0.02);
        px += pw + 0.04;
        i++;
      }
    }
    k.pop();
    b.cbox(lx, lz, w, d, h, ry);
  },
  counter(k, b, lx, lz, ry, w = 2.4, d = 0.8, color = '#9a6a45', top = '#efe6d2', register = true) {
    k.push(lx, 0, lz, ry);
    k.box(w, 0.95, d, color, 0, 0, 0);
    k.box(w + 0.1, 0.06, d + 0.1, top, 0, 0.95, 0);
    if (register) {
      k.box(0.42, 0.16, 0.36, '#3c4148', w / 2 - 0.4, 1.01, 0);
      k.box(0.34, 0.24, 0.05, '#2b2f35', w / 2 - 0.4, 1.17, -0.12, 0, -0.3);
      k.box(0.28, 0.16, 0.02, '#7ed4e6', w / 2 - 0.4, 1.21, -0.1, 0, -0.3);
    }
    k.pop();
    b.cbox(lx, lz, w, d, 1.0, ry);
  },
  fridge(k, b, lx, lz, ry, w = 2, seed = 3) {
    k.push(lx, 0, lz, ry);
    k.box(w, 2.0, 0.75, '#f1f3f4', 0, 0, 0);
    k.box(w - 0.2, 1.6, 0.04, '#bfe6f0', 0, 0.25, 0.37);
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < Math.floor(w / 0.22); i++) k.cyl(0.06, 0.26, PRODUCTS[(i + r * 3 + seed) % PRODUCTS.length], -w / 2 + 0.22 + i * 0.22, 0.32 + r * 0.4, 0.3, 6);
    for (let i = 1; i < Math.round(w / 0.7); i++) k.box(0.05, 1.6, 0.06, '#d5dade', -w / 2 + (i * w) / Math.round(w / 0.7), 0.25, 0.39);
    k.pop();
    b.cbox(lx, lz, w, 0.75, 2.0, ry);
  },
  table(k, b, lx, lz, w = 1.6, d = 1.0, color = '#b98a5e', chairs = 4, chairColor = '#d95d39', round = false) {
    if (round) {
      k.cyl(0.08, 0.72, '#3c4148', lx, 0, lz, 6);
      k.cyl(w / 2, 0.06, color, lx, 0.72, lz, 14);
    } else {
      k.box(w, 0.06, d, color, lx, 0.72, lz);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.07, 0.72, 0.07, color, lx + sx * (w / 2 - 0.08), 0, lz + sz * (d / 2 - 0.08));
    }
    const spots = chairs === 4 ? [[0, -1], [0, 1], [-1, 0], [1, 0]] : chairs === 2 ? [[0, -1], [0, 1]] : [];
    for (const [sx, sz] of spots) {
      const cx = lx + sx * (w / 2 + 0.3), cz = lz + sz * (d / 2 + 0.3);
      const ang = Math.atan2(-sx, -sz);
      k.push(cx, 0, cz, ang);
      k.box(0.44, 0.05, 0.44, chairColor, 0, 0.44, 0);
      for (const a of [-1, 1]) for (const c of [-1, 1]) k.box(0.05, 0.44, 0.05, chairColor, a * 0.18, 0, c * 0.18);
      k.box(0.44, 0.45, 0.05, chairColor, 0, 0.49, -0.2);
      k.pop();
    }
    b.cbox(lx, lz, round ? w * 0.75 : w, round ? w * 0.75 : d, 0.78, 0, 0);
  },
  sofa(k, b, lx, lz, ry, color = '#3f7d9a', w = 2.2) {
    k.push(lx, 0, lz, ry);
    k.box(w, 0.42, 0.9, color, 0, 0, 0);
    k.box(w, 0.5, 0.22, color, 0, 0.42, -0.34);
    for (const s of [-1, 1]) k.box(0.2, 0.62, 0.9, color, s * (w / 2 - 0.1), 0, 0);
    for (const s of [-1, 1]) k.box(w / 2 - 0.25, 0.12, 0.6, '#ffffff', s * (w / 4 - 0.02), 0.42, 0.06);
    k.box(0.45, 0.35, 0.12, '#ffd166', -w / 2 + 0.5, 0.52, -0.2, 0.2);
    k.pop();
    b.cbox(lx, lz, w, 0.9, 0.6, ry);
  },
  bed(k, b, lx, lz, ry, color = '#ef8fb1', w = 1.2, l = 2.1) {
    k.push(lx, 0, lz, ry);
    k.box(w, 0.4, l, '#b98a5e', 0, 0, 0);
    k.box(w - 0.08, 0.16, l - 0.1, '#ffffff', 0, 0.4, 0);
    k.box(w - 0.04, 0.12, l * 0.6, color, 0, 0.5, l * 0.18);
    k.box(w * 0.7, 0.14, 0.4, '#fffaf0', 0, 0.56, -l / 2 + 0.3);
    k.box(w, 0.9, 0.08, '#8a5a3b', 0, 0, -l / 2);
    k.pop();
    b.cbox(lx, lz, w, l, 0.6, ry);
  },
  rug(k, lx, lz, w, d, c1 = '#e76f51', c2 = '#f4a261') {
    k.box(w, 0.02, d, c1, lx, 0.01, lz);
    k.box(w - 0.4, 0.022, d - 0.4, c2, lx, 0.012, lz);
  },
  plant(k, b, lx, lz, s = 1) {
    k.cyl(0.22 * s, 0.38 * s, '#c8694a', lx, 0, lz, 8, 0.27 * s);
    k.ico(0.38 * s, 0.5 * s, 0.38 * s, '#4f9a45', lx, 0.75 * s, lz, 1);
    k.ico(0.26 * s, 0.32 * s, 0.26 * s, '#6cc04a', lx + 0.12 * s, 1.08 * s, lz - 0.05, 1);
    b.ccircle(lx, lz, 0.3 * s, 1);
  },
  bookshelf(k, b, lx, lz, ry, w = 2, h = 2.1, seed = 0) {
    k.push(lx, 0, lz, ry);
    k.box(w, h, 0.4, '#8a5a3b', 0, 0, -0.02);
    for (let r = 0; r < 4; r++) {
      let px = -w / 2 + 0.12, i = r * 5 + seed;
      while (px < w / 2 - 0.15) {
        const bw = 0.06 + ((i * 7) % 4) * 0.025, bh = 0.3 + ((i * 11) % 3) * 0.05;
        k.box(bw, bh, 0.3, PRODUCTS[i % PRODUCTS.length], px + bw / 2, 0.12 + r * (h - 0.2) / 4, 0.08);
        px += bw + 0.015;
        i++;
      }
    }
    k.pop();
    b.cbox(lx, lz, w, 0.45, h, ry);
  },
  crate(k, b, lx, lz, s = 0.8, ry = 0, y = 0, color = '#c99a5b') {
    k.box(s, s, s, color, lx, y, lz, ry);
    for (const o of [-1, 1]) k.box(s + 0.02, 0.08, s + 0.02, '#a87a45', lx, y + (o < 0 ? 0.08 : s - 0.16), lz, ry);
    if (y === 0) b.cbox(lx, lz, s, s, s, ry, 0);
  },
  hay(k, b, lx, lz, ry = 0, y = 0) {
    k.box(1.5, 0.75, 0.9, '#e2bf5e', lx, y, lz, ry);
    k.box(1.52, 0.05, 0.92, '#c9a245', lx, y + 0.22, lz, ry);
    k.box(1.52, 0.05, 0.92, '#c9a245', lx, y + 0.5, lz, ry);
    b.cbox(lx, lz, 1.5, 0.9, y + 0.75, ry, 0);
  },
  bench(k, b, lx, lz, ry, w = 2.2, color = '#8a5a3b') {
    k.push(lx, 0, lz, ry);
    k.box(w, 0.08, 0.5, color, 0, 0.44, 0);
    k.box(w, 0.45, 0.06, color, 0, 0.5, -0.24);
    for (const s of [-1, 1]) k.box(0.08, 0.44, 0.45, '#3c4148', s * (w / 2 - 0.15), 0, 0);
    k.pop();
    b.cbox(lx, lz, w, 0.5, 0.52, ry);
  },
  clock(k, lx, ly, lz, ry) {
    k.push(lx, ly, lz, ry);
    k.part(G.cyl(1, 1, 16), '#3c4148', 0, 0, 0, 0.42, 0.06, 0.42, Math.PI / 2, 0, 0);
    k.part(G.cyl(1, 1, 16), '#fbf6ea', 0, 0, 0.04, 0.37, 0.04, 0.37, Math.PI / 2, 0, 0);
    k.box(0.03, 0.26, 0.02, '#222', 0, 0, 0.09);
    k.box(0.2, 0.03, 0.02, '#222', 0.08, 0, 0.09);
    k.pop();
  },
  lamp(k, lx, lz) {
    k.cyl(0.16, 0.04, '#3c4148', lx, 0, lz, 8);
    k.cyl(0.03, 1.4, '#3c4148', lx, 0, lz, 5);
    k.cyl(0.25, 0.3, '#fff1c9', lx, 1.4, lz, 8, 0.15);
  },
  tv(k, b, lx, lz, ry) {
    k.push(lx, 0, lz, ry);
    k.box(1.6, 0.5, 0.45, '#5e3d28', 0, 0, 0);
    k.box(1.3, 0.78, 0.08, '#1d1f22', 0, 0.58, -0.05);
    k.box(0.3, 0.08, 0.2, '#1d1f22', 0, 0.5, -0.05);
    k.pop();
    b.cbox(lx, lz, 1.6, 0.45, 1.4, ry);
    // écran à part : il s'allume
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.66), new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.3, emissive: '#000000' }));
    const p = b.world(...rot(lx, lz, ry, 0, -0.005));
    scr.position.set(p[0], b.fy + 0.97, p[1]);
    scr.rotation.y = b.ry + ry;
    return scr;
  },
  stairs(k, b, lx, lz, ry, n = 8, w = 1, color = '#a77650') {
    k.push(lx, 0, lz, ry);
    for (let i = 0; i < n; i++) k.box(w, 0.25 * (i + 1), 0.3, color, 0, 0, i * 0.3);
    k.box(0.06, 0.9, n * 0.3, '#5e3d28', w / 2, 0.25 * n * 0.5, (n * 0.3) / 2 - 0.15);
    k.pop();
    b.cbox(...rot(lx, lz, ry, 0, (n * 0.3) / 2 - 0.15), w, n * 0.3, 3, ry);
  },
  basket(k, lx, lz, ry = 0, color = '#e2b45c') {
    k.push(lx, 0.95, lz, ry);
    k.box(0.5, 0.18, 0.3, color, 0, 0, 0);
    for (let i = 0; i < 3; i++) k.ico(0.11, 0.06, 0.2, '#d9a25b', -0.14 + i * 0.14, 0.2, 0, 0, 0.3);
    k.pop();
  },
};
// Aides de rotation pour les colliders de mobilier.
function rot(lx, lz, ry, ox, oz) {
  const c = Math.cos(ry), s = Math.sin(ry);
  return [lx + ox * c + oz * s, lz - ox * s + oz * c];
}
