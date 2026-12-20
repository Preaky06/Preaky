// Collisions simples : boîtes orientées (vue de dessus) et cylindres, avec un
// bas et un haut. Une boîte basse peut servir de sol (bancs, marches, toits plats).

const CELL = 8;

export class Colliders {
  constructor() {
    this.grid = new Map();
    this.all = [];
  }
  _insert(c, x0, z0, x1, z1) {
    for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++)
      for (let gz = Math.floor(z0 / CELL); gz <= Math.floor(z1 / CELL); gz++) {
        const k = gx * 100003 + gz;
        let arr = this.grid.get(k);
        if (!arr) this.grid.set(k, (arr = []));
        arr.push(c);
      }
    this.all.push(c);
    return c;
  }
  // Boîte : centre (x,z), largeur w (x local), profondeur d (z local), rotation ry, de y0 à y1.
  box(x, z, w, d, ry, y0, y1, opts = {}) {
    const c = { t: 'b', x, z, hw: w / 2, hd: d / 2, cos: Math.cos(ry), sin: Math.sin(ry), y0, y1, cam: opts.cam ?? y1 - y0 > 2.2, id: opts.id, noMask: opts.noMask, grass0: opts.grass0 };
    const r = Math.hypot(c.hw, c.hd);
    return this._insert(c, x - r, z - r, x + r, z + r);
  }
  circle(x, z, r, y0, y1, opts = {}) {
    const c = { t: 'c', x, z, r, y0, y1, cam: opts.cam ?? false, id: opts.id, noMask: opts.noMask };
    return this._insert(c, x - r, z - r, x + r, z + r);
  }
  near(x, z, out) {
    out.length = 0;
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const arr = this.grid.get((gx + i) * 100003 + gz + j);
        if (arr) for (const c of arr) if (!out.includes(c)) out.push(c);
      }
    return out;
  }
  // Point local d'une boîte.
  static local(c, x, z) {
    const dx = x - c.x, dz = z - c.z;
    // rotation inverse de ry (ry tourne autour de Y : x' = x cos + z sin, z' = -x sin + z cos)
    return [dx * c.cos - dz * c.sin, dx * c.sin + dz * c.cos];
  }
  static world(c, lx, lz) {
    return [c.x + lx * c.cos + lz * c.sin, c.z - lx * c.sin + lz * c.cos];
  }
  // Repousse un cercle (x,z,r) hors des obstacles qui chevauchent [feet, head].
  resolve(p, r, feet, head, step) {
    const list = this.near(p.x, p.z, this._tmp || (this._tmp = []));
    let hit = false;
    for (let it = 0; it < 2; it++)
      for (const c of list) {
        if (c.y1 <= feet + step || c.y0 >= head) continue;
        if (c.t === 'c') {
          const dx = p.x - c.x, dz = p.z - c.z;
          const d = Math.hypot(dx, dz), m = c.r + r;
          if (d < m) {
            const k = d > 1e-5 ? (m - d) / d : 0;
            if (d > 1e-5) { p.x += dx * k; p.z += dz * k; } else p.x += m;
            hit = true;
          }
        } else {
          const [lx, lz] = Colliders.local(c, p.x, p.z);
          const cx = Math.max(-c.hw, Math.min(c.hw, lx)), cz = Math.max(-c.hd, Math.min(c.hd, lz));
          let dx = lx - cx, dz = lz - cz;
          const d = Math.hypot(dx, dz);
          if (d < r) {
            let nx, nz;
            if (d > 1e-5) {
              nx = cx + (dx / d) * r;
              nz = cz + (dz / d) * r;
            } else {
              // centre à l'intérieur : sortir par le côté le plus proche
              const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
              if (px < pz) { nx = Math.sign(lx || 1) * (c.hw + r); nz = lz; }
              else { nx = lx; nz = Math.sign(lz || 1) * (c.hd + r); }
            }
            const [wx, wz] = Colliders.world(c, nx, nz);
            p.x = wx;
            p.z = wz;
            hit = true;
          }
        }
      }
    return hit;
  }
  // Plus haut dessus d'obstacle sous le point, accessible depuis `feet` (marche de `step`).
  floorAt(x, z, feet, step, r = 0.2) {
    const list = this.near(x, z, this._tmp2 || (this._tmp2 = []));
    let best = -Infinity;
    for (const c of list) {
      if (c.y1 > feet + step) continue;
      let inside;
      if (c.t === 'c') inside = Math.hypot(x - c.x, z - c.z) < c.r + r * 0.5;
      else {
        const [lx, lz] = Colliders.local(c, x, z);
        inside = Math.abs(lx) < c.hw + r * 0.5 && Math.abs(lz) < c.hd + r * 0.5;
      }
      if (inside && c.y1 > best) best = c.y1;
    }
    return best;
  }
  // Plafond : bas d'obstacle au-dessus de la tête.
  ceilingAt(x, z, head) {
    const list = this.near(x, z, this._tmp3 || (this._tmp3 = []));
    let best = Infinity;
    for (const c of list) {
      if (c.y0 < head - 0.3) continue;
      let inside;
      if (c.t === 'c') inside = Math.hypot(x - c.x, z - c.z) < c.r;
      else {
        const [lx, lz] = Colliders.local(c, x, z);
        inside = Math.abs(lx) < c.hw && Math.abs(lz) < c.hd;
      }
      if (inside && c.y0 < best) best = c.y0;
    }
    return best;
  }
  // Rayon caméra : distance au premier obstacle "cam" entre a et b (0..1), en 3D simplifiée.
  // `ignore` : identifiant d'obstacles à traverser (les murs du bâtiment où se trouve Tibo).
  rayCam(ax, ay, az, bx, by, bz, ignore = null) {
    let tMin = 1;
    const stamp = (this._stamp = (this._stamp || 0) + 1);
    const list = this._ray || (this._ray = []);
    list.length = 0;
    for (let gx = Math.floor((Math.min(ax, bx) - 1) / CELL); gx <= Math.floor((Math.max(ax, bx) + 1) / CELL); gx++)
      for (let gz = Math.floor((Math.min(az, bz) - 1) / CELL); gz <= Math.floor((Math.max(az, bz) + 1) / CELL); gz++) {
        const arr = this.grid.get(gx * 100003 + gz);
        if (arr) for (const c of arr) if (c._s !== stamp) { c._s = stamp; list.push(c); }
      }
    for (const c of list) {
      if (!c.cam || (ignore && c.id === ignore)) continue;
      if (c.t === 'c') {
        // segment contre cercle (vue de dessus), un peu élargi
        const dx = bx - ax, dz = bz - az, fx = ax - c.x, fz = az - c.z, r = c.r + 0.25;
        const A = dx * dx + dz * dz, B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - r * r;
        if (C < 0 || A < 1e-8) continue;
        const D = B * B - 4 * A * C;
        if (D < 0) continue;
        const t0 = (-B - Math.sqrt(D)) / (2 * A);
        if (t0 < 0 || t0 > 1) continue;
        const y = ay + (by - ay) * t0;
        if (y >= c.y0 && y <= c.y1 && t0 < tMin) tMin = t0;
        continue;
      }
      if (c.t !== 'b') continue;
      const [lax, laz] = Colliders.local(c, ax, az);
      const [lbx, lbz] = Colliders.local(c, bx, bz);
      if (Math.abs(lax) < c.hw && Math.abs(laz) < c.hd) continue;
      let t0 = 0, t1 = 1;
      const seg = [[lax, lbx - lax, c.hw], [laz, lbz - laz, c.hd]];
      let ok = true;
      for (const [o, d, h] of seg) {
        if (Math.abs(d) < 1e-6) { if (o < -h || o > h) { ok = false; break; } continue; }
        let ta = (-h - o) / d, tb = (h - o) / d;
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        if (t0 > t1) { ok = false; break; }
      }
      if (!ok) continue;
      const y = ay + (by - ay) * t0;
      if (y < c.y0 || y > c.y1) continue;
      if (t0 < tMin) tMin = t0;
    }
    return tMin;
  }
}
