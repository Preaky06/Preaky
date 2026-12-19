// Le ballon du stade : on le pousse en marchant dedans.
import * as THREE from 'three';
import { buildMesh } from './kit.js';
import { CHAR_MAT } from './characters.js';

export class Ball {
  constructor(scene, col, st) {
    this.st = st;
    this.col = col;
    this.r = 0.32;
    this.home = new THREE.Vector3(102, st.y + this.r, 84);
    this.pos = this.home.clone();
    this.vel = new THREE.Vector3();
    this.cool = 0;
    this.mesh = buildMesh((k) => {
      k.jit = 0;
      k.ico(1, 1, 1, '#f7f7f2', 0, 0, 0, 1);
      for (let i = 0; i < 12; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / 12), th = Math.PI * (1 + Math.sqrt(5)) * i;
        k.ico(0.34, 0.34, 0.34, '#2a2a2a', Math.sin(phi) * Math.cos(th) * 0.86, Math.cos(phi) * 0.86, Math.sin(phi) * Math.sin(th) * 0.86, 0);
      }
    }, CHAR_MAT);
    this.mesh.scale.setScalar(this.r);
    scene.add(this.mesh);
  }
  update(dt, player, ev) {
    const p = this.pos, v = this.vel;
    if (this.cool > 0) {
      this.cool -= dt;
      if (this.cool <= 0) { p.copy(this.home); v.set(0, 0, 0); }
    }
    // poussée du joueur
    const dx = p.x - player.pos.x, dz = p.z - player.pos.z;
    const d = Math.hypot(dx, dz), m = this.r + 0.42;
    if (d < m && player.pos.y < p.y + 0.4 && player.pos.y + 1.4 > p.y - this.r) {
      const nx = d > 1e-4 ? dx / d : Math.sin(player.facing), nz = d > 1e-4 ? dz / d : Math.cos(player.facing);
      p.x = player.pos.x + nx * m;
      p.z = player.pos.z + nz * m;
      const kick = Math.max(3.5, player.speed * 1.5);
      v.x = nx * kick + player.vel.x * 0.3;
      v.z = nz * kick + player.vel.z * 0.3;
      v.y = 1.5 + player.speed * 0.35;
      ev.kick?.();
    }
    v.y -= 20 * dt;
    p.addScaledVector(v, dt);
    const fl = this.st.y + this.r;
    if (p.y < fl) {
      p.y = fl;
      v.y = Math.abs(v.y) > 1.5 ? -v.y * 0.45 : 0;
    }
    const f = Math.exp(-(p.y <= fl + 0.01 ? 0.9 : 0.15) * dt);
    v.x *= f;
    v.z *= f;
    // obstacles (poteaux, filets, gradins)
    const before = { x: p.x, z: p.z };
    const q = { x: p.x, z: p.z };
    this.col.resolve(q, this.r, p.y - this.r, p.y + this.r, 0.05);
    if (q.x !== before.x || q.z !== before.z) {
      const nx = q.x - before.x, nz = q.z - before.z, l = Math.hypot(nx, nz) || 1;
      const dot = (v.x * nx + v.z * nz) / l;
      if (dot < 0) { v.x -= (2 * dot * nx) / l * 0.8; v.z -= (2 * dot * nz) / l * 0.8; }
      p.x = q.x;
      p.z = q.z;
    }
    // limites du terrain
    const L = this.st.L / 2 + 4, W = this.st.Wd / 2 + 3;
    if (Math.abs(p.x - 102) > L) { p.x = 102 + Math.sign(p.x - 102) * L; v.x *= -0.5; }
    if (Math.abs(p.z - 84) > W) { p.z = 84 + Math.sign(p.z - 84) * W; v.z *= -0.5; }
    // but !
    if (this.cool <= 0) {
      for (const g of this.st.goals) {
        if (g.s * (p.x - g.x) > 0.35 && Math.abs(p.z - 84) < 2.45 && p.y < 2.3) {
          this.cool = 2.6;
          ev.goal?.();
        }
      }
    }
    this.mesh.position.copy(p);
    const sp = Math.hypot(v.x, v.z);
    if (sp > 0.01) {
      const axis = new THREE.Vector3(v.z, 0, -v.x).normalize();
      this.mesh.rotateOnWorldAxis(axis, (sp * dt) / this.r);
    }
  }
}
