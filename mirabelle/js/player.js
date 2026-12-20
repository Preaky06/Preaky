// Tibo : déplacement, saut, collisions, et caméra à la troisième personne.
import * as THREE from 'three';
import { makeCharacter, TIBO } from './characters.js';
import { groundAt, isDeepWater, inStream, isOpenGround, pondDp, lakeDp } from './terrain.js';
import { WORLD, WATER_Y, SPAWN } from './layout.js';
import { damp, dampAngle, angleDiff, clamp, lerp } from './util.js';

const STEP = 0.42;
const GRAV = 25;
const JUMP = 8.6;

export class Player {
  constructor(scene, col) {
    this.col = col;
    this.c = makeCharacter(TIBO);
    scene.add(this.c.root);
    this.pos = new THREE.Vector3(SPAWN.x, groundAt(SPAWN.x, SPAWN.z), SPAWN.z);
    this.vel = new THREE.Vector3();
    this.facing = SPAWN.facing;
    this.onGround = true;
    this.coyote = 0;
    this.radius = 0.34;
    this.height = 1.4;
    this.speed = 0;
    this.water = false;
    this.stepDist = 0;
    this.stepAlt = false;
    this.safe = this.pos.clone();
    this.surface = 'grass';
    this.frozen = false;
    this.sync();
  }
  place(x, z, facing = this.facing) {
    const y = Math.max(groundAt(x, z), this.col.floorAt(x, z, 50, 100));
    this.pos.set(x, isFinite(y) ? y : groundAt(x, z), z);
    this.vel.set(0, 0, 0);
    this.facing = facing;
    this.safe.copy(this.pos);
    this.sync();
  }
  sync() {
    this.c.root.position.copy(this.pos);
    this.c.root.rotation.y = this.facing;
  }
  update(dt, t, input, camYaw, ev) {
    const p = this.pos, v = this.vel;
    let ix = this.frozen ? 0 : input.move.x, iy = this.frozen ? 0 : input.move.y;
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    let mx = fx * iy + rx * ix, mz = fz * iy + rz * ix;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    const gy0 = groundAt(p.x, p.z);
    this.inLake = lakeDp(p.x, p.z) < 1.1 && gy0 < WATER_Y - 0.02 && p.y < WATER_Y + 0.3;
    this.water = (inStream(p.x, p.z) && p.y < gy0 + 0.5) || this.inLake || (pondDp(p.x, p.z) < 1.1 && gy0 < WATER_Y - 0.02 && p.y < WATER_Y + 0.3);
    const max = (input.run ? 7.6 : 4.4) * (this.water ? 0.6 : 1);
    const acc = this.onGround ? 14 : 5;
    v.x = damp(v.x, mx * max, acc, dt);
    v.z = damp(v.z, mz * max, acc, dt);
    if (ml > 0.08) this.facing = dampAngle(this.facing, Math.atan2(mx, mz), 12, dt);

    // saut (avec un petit délai de grâce après une bordure)
    this.coyote = this.onGround ? 0.12 : Math.max(0, this.coyote - dt);
    if (input.jump && !this.frozen && (this.onGround || this.coyote > 0)) {
      v.y = JUMP;
      this.onGround = false;
      this.coyote = 0;
      ev.jump?.();
    }
    v.y -= GRAV * dt;
    if (v.y < -30) v.y = -30;

    // déplacement horizontal + collisions
    const ox = p.x, oz = p.z;
    p.x += v.x * dt;
    p.z += v.z * dt;
    this.col.resolve(p, this.radius, p.y, p.y + this.height, STEP);
    const blocked = (x, z) => isDeepWater(x, z) && this.col.floorAt(x, z, p.y, STEP) < WATER_Y;
    if (blocked(p.x, p.z)) {
      if (!blocked(p.x, oz)) p.z = oz;
      else if (!blocked(ox, p.z)) p.x = ox;
      else { p.x = ox; p.z = oz; }
    }
    const r = Math.hypot(p.x, p.z);
    if (r > WORLD.radius) { p.x *= WORLD.radius / r; p.z *= WORLD.radius / r; }

    // vertical
    const feet = p.y;
    p.y += v.y * dt;
    const floor = this.col.floorAt(p.x, p.z, Math.max(feet, p.y), STEP);
    const ground = Math.max(groundAt(p.x, p.z), floor);
    const wasGround = this.onGround;
    if (p.y <= ground && v.y <= 0) {
      if (!wasGround && v.y < -7) ev.land?.(-v.y);
      p.y = ground;
      v.y = 0;
      this.onGround = true;
    } else if (wasGround && v.y <= 0 && p.y - ground < 0.5) {
      p.y = ground;
      v.y = 0;
      this.onGround = true;
    } else this.onGround = false;
    if (v.y > 0) {
      const ceil = this.col.ceilingAt(p.x, p.z, p.y + this.height);
      if (p.y + this.height > ceil) { p.y = ceil - this.height; v.y = 0; }
    }
    if (p.y < -25) this.place(this.safe.x, this.safe.z);
    if (this.onGround && !this.water) this.safe.copy(p);

    // surface et bruits de pas
    this.speed = Math.hypot(v.x, v.z);
    if (this.onGround && this.speed > 0.6) {
      this.stepDist += this.speed * dt;
      if (this.stepDist > (input.run ? 1.15 : 0.85)) {
        this.stepDist = 0;
        this.stepAlt = !this.stepAlt;
        const gy = groundAt(p.x, p.z);
        this.surface = this.water ? 'water' : p.y > gy + 0.12 ? 'wood' : isOpenGround(p.x, p.z) ? 'grass' : 'road';
        ev.step?.(this.surface, this.stepAlt);
      }
    }
    this.c.update(dt, this.onGround ? this.speed : 2, !this.onGround, t);
    this.sync();
  }
}

export class CamRig {
  constructor(camera, col) {
    this.cam = camera;
    this.col = col;
    this.yaw = -Math.PI / 2;
    this.pitch = 0.32;
    this.dist = 6.5;
    this.target = new THREE.Vector3();
    this.shake = 0;
    this.override = null;
    this.focus = null; // point regardé (trésor déterré)
    this.ignore = null; // murs traversés par la caméra (bâtiment où se trouve Tibo)
    this.indoor = 0; // 0 dehors, 1 dedans : caméra plus haute et plus proche
    this.indoorWant = 0;
  }
  effPitch() { return lerp(this.pitch, Math.max(this.pitch, 0.98), this.indoor); }
  effDist() { return lerp(this.dist, Math.min(Math.max(this.dist, 7), 8.5), this.indoor); }
  snap(player) {
    this.yaw = player.facing + Math.PI;
    this.target.copy(player.pos).add(new THREE.Vector3(0, 1.25, 0));
  }
  desired(player, out = new THREE.Vector3(), look = new THREE.Vector3()) {
    look.copy(this.target);
    const pitch = this.effPitch();
    const cp = Math.cos(pitch);
    out.set(Math.sin(this.yaw) * cp, Math.sin(pitch), Math.cos(this.yaw) * cp);
    const len = this.effDist();
    const ex = look.x + out.x * len, ey = look.y + out.y * len, ez = look.z + out.z * len;
    let k = this.col.rayCam(look.x, look.y, look.z, ex, ey, ez, this.ignore);
    const d = Math.max(1.4, len * k - (k < 1 ? 0.35 : 0));
    out.multiplyScalar(d).add(look);
    const g = groundAt(out.x, out.z) + 0.95;
    if (out.y < g) out.y = g;
    // sur une pente, la caméra monte pour que le relief ne cache pas Tibo
    for (const f of [0.35, 0.7]) {
      const gx = look.x + (out.x - look.x) * f, gz = look.z + (out.z - look.z) * f;
      const need = look.y + (groundAt(gx, gz) + 0.6 - look.y) / f;
      if (out.y < need) out.y = need;
    }
    return out;
  }
  update(dt, player, input, now) {
    this.indoor = damp(this.indoor, this.indoorWant, 3.5, dt);
    this.yaw += input.camDX;
    this.pitch = clamp(this.pitch + input.camDY, -0.12, 1.15);
    this.dist = clamp(this.dist * (1 + input.zoom), 3.2, 13);
    const moving = player.speed > 1 && (input.move.x || input.move.y);
    if (moving && now - input.lastCam > 1.4) {
      const want = player.facing + Math.PI;
      const d = angleDiff(this.yaw, want);
      if (Math.abs(d) < 2.0) this.yaw += d * (1 - Math.exp(-dt * 1.1)) * Math.min(1, player.speed / 4);
    }
    const f = this.focus;
    const tx = f ? f.x : player.pos.x, ty = f ? f.y : player.pos.y + 1.25, tz = f ? f.z : player.pos.z;
    this.target.x = damp(this.target.x, tx, 14, dt);
    this.target.y = damp(this.target.y, ty, 7, dt);
    this.target.z = damp(this.target.z, tz, 14, dt);
    const pos = this.desired(player);
    this.cam.position.lerp(pos, 1 - Math.exp(-18 * dt));
    if (this.shake > 0) {
      this.shake -= dt;
      this.cam.position.x += (Math.random() - 0.5) * this.shake * 0.3;
      this.cam.position.y += (Math.random() - 0.5) * this.shake * 0.3;
    }
    this.cam.lookAt(this.target);
  }
}

export { lerp };
