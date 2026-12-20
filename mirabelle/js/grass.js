// Herbe dense et vivante autour de Tibo : des milliers de touffes posées sur
// une grille qui suit le joueur. La hauteur du sol, le masque (routes, eau,
// bâtiments) et le vent sont calculés dans le shader, l'herbe s'écarte au
// passage de Tibo.
import * as THREE from 'three';
import { WORLD, LAKE } from './layout.js';
import { GRID, isOpenGround, pondDp, lakeDp, streamDist, forestDensity, groundAt, dryness, fieldAt } from './terrain.js';
import { hash3, smoothstep } from './util.js';

const RES = 2; // un texel de masque tous les deux mètres

function buildMask(col) {
  const n = Math.round(WORLD.size / RES);
  const data = new Uint8Array(n * n * 4);
  const R = WORLD.radius + 14;
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const x = GRID.H0 + (ix + 0.5) * RES, z = GRID.H0 + (iz + 0.5) * RES;
      const o = (iz * n + ix) * 4;
      if (Math.hypot(x, z) > R) continue;
      if (!isOpenGround(x, z) || pondDp(x, z) < 1.12 || lakeDp(x, z) < 1.1 || streamDist(x, z) < 3.3) continue;
      const fld = fieldAt(x, z);
      if (fld && fld !== 'wheat') continue;
      // pas d'herbe sur la plage du lac
      const dl = lakeDp(x, z);
      if (dl < 1.6) {
        const beach = smoothstep(0.2, 0.6, -(z - LAKE.z) / Math.hypot(x - LAKE.x, z - LAKE.z));
        if ((1 - smoothstep(1.08, 1.4 + beach * 0.15, dl)) * (0.5 + beach * 0.5) > 0.35) continue;
      }
      const fd = forestDensity(x, z);
      data[o] = Math.round(255 * (1 - 0.45 * smoothstep(0.5, 0.95, fd)));
      data[o + 1] = Math.round(255 * dryness(x, z));
      data[o + 2] = Math.round(255 * hash3(ix, iz, 7));
    }
  // pas d'herbe sous les bâtiments, murets, bancs, troncs...
  const put0 = (x, z) => {
    const ix = Math.floor((x - GRID.H0) / RES), iz = Math.floor((z - GRID.H0) / RES);
    if (ix >= 0 && iz >= 0 && ix < n && iz < n) data[(iz * n + ix) * 4] = 0;
  };
  for (const c of col.all) {
    if (c.id === 'npc' || c.noMask) continue;
    const g = groundAt(c.x, c.z);
    if (!c.grass0 && (c.y0 > g + 0.6 || c.y1 < g + 0.15)) continue;
    if (c.t === 'c') {
      const r = c.r + 0.2;
      for (let z = c.z - r; z <= c.z + r; z += RES * 0.5)
        for (let x = c.x - r; x <= c.x + r; x += RES * 0.5) if (Math.hypot(x - c.x, z - c.z) <= r) put0(x, z);
    } else {
      const r = Math.hypot(c.hw, c.hd) + 0.5;
      for (let z = c.z - r; z <= c.z + r; z += RES * 0.5)
        for (let x = c.x - r; x <= c.x + r; x += RES * 0.5) {
          const dx = x - c.x, dz = z - c.z;
          const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
          if (Math.abs(lx) <= c.hw + 0.25 && Math.abs(lz) <= c.hd + 0.25) put0(x, z);
        }
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Une touffe : quatre brins effilés en deux segments, hauteur unité.
function clumpGeo() {
  const pos = [], idx = [];
  const blades = 4;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI + b * 0.7;
    const ox = Math.cos(a * 2.3) * 0.09, oz = Math.sin(a * 2.3) * 0.09;
    const cx = Math.cos(a), cz = Math.sin(a);
    const w = 0.055 + (b % 2) * 0.015;
    const lean = 0.12 + (b % 3) * 0.06;
    const lx = Math.cos(a + 1.6) * lean, lz = Math.sin(a + 1.6) * lean;
    const base = pos.length / 3;
    const v = (t, side) => {
      const ww = w * (1 - t) * (t < 0.99 ? 1 : 0);
      pos.push(ox + cx * ww * side + lx * t * t, t * (0.85 + (b % 2) * 0.15), oz + cz * ww * side + lz * t * t);
    };
    v(0, -1); v(0, 1); v(0.55, -1); v(0.55, 1); v(1, 0);
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  return g;
}

export class Grass {
  constructor(scene, col, { radius = 24, spacing = 0.55 } = {}) {
    this.sp = spacing;
    const half = Math.ceil(radius / spacing);
    const cells = [];
    for (let j = -half; j <= half; j++)
      for (let i = -half; i <= half; i++) if (Math.hypot(i, j) * spacing <= radius + spacing) cells.push(i, j);
    const g = clumpGeo();
    g.setAttribute('iCell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 2));
    g.instanceCount = cells.length / 2;
    this.count = g.instanceCount;

    const hTex = new THREE.DataTexture(GRID.H, GRID.N + 1, GRID.N + 1, THREE.RedFormat, THREE.FloatType);
    hTex.magFilter = hTex.minFilter = THREE.NearestFilter;
    hTex.needsUpdate = true;

    const U = (this.uniforms = {
      uCell: { value: new THREE.Vector2() },
      uCenter: { value: new THREE.Vector2() },
      uPlayer: { value: new THREE.Vector2(1e5, 1e5) },
      uCam: { value: new THREE.Vector2(1e5, 1e5) },
      uTime: { value: 0 },
      uH: { value: hTex },
      uMask: { value: buildMask(col) },
      uR: { value: radius },
    });
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec2 iCell;
          uniform vec2 uCell, uCenter, uPlayer, uCam;
          uniform float uTime, uR;
          uniform sampler2D uH, uMask;
          varying vec3 vGrass;
          const float SP = ${spacing.toFixed(4)};
          const float H0 = ${GRID.H0.toFixed(4)};
          const float GS = ${GRID.S.toFixed(6)};
          const float GN = ${GRID.N.toFixed(1)};
          const float WS = ${WORLD.size.toFixed(1)};
          vec2 h22(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
          float groundH(vec2 xz) {
            vec2 f = (xz - H0) / GS;
            vec2 fi = clamp(floor(f), 0.0, GN - 1.0);
            vec2 uv = clamp(f - fi, 0.0, 1.0);
            ivec2 i = ivec2(fi);
            float ha = texelFetch(uH, i, 0).r, hd = texelFetch(uH, i + ivec2(1, 0), 0).r;
            float hb = texelFetch(uH, i + ivec2(0, 1), 0).r, hc = texelFetch(uH, i + ivec2(1, 1), 0).r;
            if (uv.x + uv.y <= 1.0) return ha + (hd - ha) * uv.x + (hb - ha) * uv.y;
            return hc + (hb - hc) * (1.0 - uv.x) + (hd - hc) * (1.0 - uv.y);
          }`)
        .replace('#include <begin_vertex>', `
          vec2 cell = uCell + iCell;
          vec2 rn = h22(cell);
          vec2 wp = (cell + 0.12 + rn * 0.76) * SP;
          float dist = length(wp - uCenter);
          float fade = 1.0 - smoothstep(uR * 0.62, uR, dist);
          vec4 mk = texture2D(uMask, (wp - H0) / WS);
          float dens = smoothstep(0.25, 0.75, mk.r) * fade;
          float dry = mk.g;
          float hgt = (0.30 + 0.30 * rn.x + 0.28 * dry) * dens * smoothstep(1.4, 3.6, length(wp - uCam));
          float ang = rn.y * 6.2831;
          float ca = cos(ang), sa = sin(ang);
          vec3 p = position;
          p.xz = mat2(ca, -sa, sa, ca) * p.xz * (0.75 + 0.5 * rn.x);
          float t = position.y;
          p.y *= hgt;
          // vent : longues vagues qui traversent les prés
          float wave = sin(uTime * 1.6 - wp.x * 0.23 - wp.y * 0.17) * 0.6 + sin(uTime * 2.7 + wp.x * 0.8 + wp.y * 0.5) * 0.25;
          vec2 bend = vec2(0.85, 0.5) * wave * 0.22 * t * t * (0.6 + hgt);
          // Tibo écarte l'herbe en marchant
          vec2 away = wp - uPlayer;
          float pd = length(away);
          float push = 1.0 - smoothstep(0.25, 1.3, pd);
          bend += away / max(pd, 0.001) * push * 0.42 * t;
          p.y *= 1.0 - push * 0.45 * t;
          p.xz += bend;
          vec3 transformed = vec3(wp.x + p.x, groundH(wp) - 0.04 + p.y, wp.y + p.z);
          vec3 cBase = mix(vec3(0.42, 0.66, 0.20), vec3(0.62, 0.55, 0.24), dry);
          vec3 cTip = mix(vec3(0.70, 0.86, 0.33), vec3(0.98, 0.85, 0.47), dry);
          cTip *= 0.9 + 0.2 * mk.b;
          vGrass = mix(cBase, cTip, smoothstep(0.0, 1.0, t)) * (0.92 + 0.16 * rn.x);
        `);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGrass;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vGrass;');
    };
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.name = 'grass';
    scene.add(mesh);
    this.mesh = mesh;
  }
  update(t, center, player, cam) {
    const U = this.uniforms;
    U.uCam.value.set(cam.x, cam.z);
    U.uTime.value = t;
    U.uCenter.value.set(center.x, center.z);
    U.uCell.value.set(Math.floor(center.x / this.sp), Math.floor(center.z / this.sp));
    if (player) U.uPlayer.value.set(player.x, player.z);
  }
}
