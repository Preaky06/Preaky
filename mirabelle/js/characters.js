// Personnages originaux : Tibo (bonnet orange à pompon, pull turquoise,
// sac à dos moutarde), les habitants de Mirabelle, le chien Biscotte et les canards.
import * as THREE from 'three';
import { buildMesh, G } from './kit.js';
import { damp, lerp } from './util.js';

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.78, metalness: 0 });

function eyes(k, y, z, sep = 0.11, h = 0.075) {
  for (const s of [-1, 1]) {
    k.sph(0.045, h, 0.03, '#1d1a1a', s * sep, y, z, 8, 6);
    k.sph(0.016, 0.02, 0.01, '#ffffff', s * sep + 0.015, y + 0.03, z + 0.025, 4, 3);
  }
}

// Spécification d'un personnage
// skin, top, bottom, shoes, hair, hairStyle, hat, scale, width, extras
export function makeCharacter(spec) {
  const s = spec;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const W = s.width || 1;
  const legH = s.legH || 0.42;
  const P = {};

  const mk = (fn) => buildMesh(fn, MAT);

  // jambes (pivot à la hanche)
  for (const side of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.set(side * 0.13 * W, legH, 0);
    const leg = mk((k) => {
      k.cyl(0.08, legH - 0.08, s.legColor || s.skin, 0, -legH + 0.08, 0, 6);
      k.cyl(0.11 * W, 0.16, s.bottom, 0, -0.16, 0, 7);
      if (s.socks) k.cyl(0.085, 0.09, s.socks, 0, -legH + 0.1, 0, 6);
      k.box(0.17, 0.11, 0.27, s.shoes, 0, -legH, 0.04);
      k.box(0.18, 0.04, 0.28, s.sole || '#f4f1ea', 0, -legH, 0.045);
    });
    piv.add(leg);
    body.add(piv);
    P[side < 0 ? 'legL' : 'legR'] = piv;
  }

  // torse
  const torso = new THREE.Group();
  torso.position.y = legH;
  body.add(torso);
  P.torso = torso;
  torso.add(
    mk((k) => {
      k.cyl(0.29 * W, 0.16, s.bottom, 0, -0.02, 0, 9);
      k.ico(0.35 * W, 0.32, 0.29, s.top, 0, 0.28, 0, 1);
      if (s.stripe) k.cyl(0.34 * W, 0.07, s.stripe, 0, 0.27, 0, 10);
      if (s.apron) { k.box(0.32 * W, 0.46, 0.05, s.apron, 0, -0.04, 0.255); k.box(0.22, 0.18, 0.05, s.apron, 0, 0.36, 0.215); }
      if (s.overalls) { k.box(0.4 * W, 0.42, 0.06, s.overalls, 0, 0.05, 0.26); for (const x of [-0.13, 0.13]) k.box(0.06, 0.35, 0.06, s.overalls, x, 0.3, 0.22); }
      if (s.cardigan) for (const x of [-0.12, 0.12]) k.box(0.14, 0.52, 0.06, s.cardigan, x * W, 0.03, 0.26);
      if (s.backpack) {
        k.box(0.42, 0.44, 0.2, s.backpack, 0, 0.08, -0.36);
        k.box(0.44, 0.17, 0.23, s.backpackFlap || '#c9922c', 0, 0.38, -0.36);
        k.box(0.26, 0.17, 0.07, s.backpackFlap || '#c9922c', 0, 0.12, -0.48);
        k.box(0.06, 0.07, 0.03, '#f4ead1', 0, 0.38, -0.49);
        for (const x of [-0.14, 0.14]) k.part(G.box(), '#7b4d2a', x, 0.15, -0.02, 0.06, 0.52, 0.62, 0.15, 0, 0);
        k.part(G.cyl(1, 1, 8), '#e0563f', 0, 0.42, -0.36, 0.08, 0.44, 0.08, 0, 0, Math.PI / 2);
      }
      if (s.mailbag) { k.box(0.38, 0.3, 0.16, '#7b4d2a', -0.22, -0.02, 0.15, 0.5); k.part(G.box(), '#5e3a20', 0, 0.12, 0, 0.06, 0.8, 0.05, 0, 0, 0.75); }
    }),
  );

  // bras
  for (const side of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.set(side * 0.33 * W, 0.5, 0);
    piv.add(
      mk((k) => {
        k.cyl(0.075, 0.28, s.sleeve || s.top, 0, -0.28, 0, 6);
        k.sph(0.068, 0.068, 0.068, s.skin, 0, -0.33, 0, 6, 5);
      }),
    );
    piv.rotation.z = side * 0.12;
    torso.add(piv);
    P[side < 0 ? 'armL' : 'armR'] = piv;
  }

  // tête
  const head = new THREE.Group();
  head.position.y = 0.56;
  torso.add(head);
  P.head = head;
  const hr = s.headR || 0.34;
  head.add(
    mk((k) => {
      k.cyl(0.08, 0.08, s.skin, 0, -0.02, 0, 6);
      k.ico(hr, hr * 0.97, hr * 0.95, s.skin, 0, hr * 0.9, 0, 2);
      for (const x of [-1, 1]) k.sph(0.07, 0.09, 0.05, s.skin, x * hr * 0.98, hr * 0.88, 0, 6, 4);
      eyes(k, hr * 0.95, hr * 0.86, hr * 0.32);
      k.sph(0.05, 0.035, 0.02, s.cheeks || '#f08f86', -hr * 0.56, hr * 0.7, hr * 0.75, 6, 4);
      k.sph(0.05, 0.035, 0.02, s.cheeks || '#f08f86', hr * 0.56, hr * 0.7, hr * 0.75, 6, 4);
      k.sph(0.045, 0.04, 0.045, s.nose || s.skin, 0, hr * 0.78, hr * 0.94, 6, 4);
      k.part(G.torus(1, 0.25, 4, 8, Math.PI), '#7a2e2e', 0, hr * 0.62, hr * 0.85, 0.07, 0.05, 0.05, 0, 0, Math.PI);
      if (s.freckles) for (const x of [-1, 1]) for (let i = 0; i < 3; i++) k.sph(0.012, 0.012, 0.008, '#c47a52', x * (hr * 0.38 + i * 0.03), hr * 0.76 + (i % 2) * 0.02, hr * 0.9, 4, 3);
      if (s.glasses) for (const x of [-1, 1]) k.part(G.torus(1, 0.12, 4, 10), s.glasses, x * hr * 0.32, hr * 0.95, hr * 0.9, 0.08, 0.08, 0.08);
      if (s.mustache) { k.sph(0.08, 0.035, 0.04, s.mustache, -0.06, hr * 0.7, hr * 0.92, 6, 4, 0.3); k.sph(0.08, 0.035, 0.04, s.mustache, 0.06, hr * 0.7, hr * 0.92, 6, 4, -0.3); }
      const hc = s.hair;
      switch (s.hairStyle) {
        case 'tufts':
          for (const x of [-1, 1]) k.ico(0.09, 0.1, 0.1, hc, x * hr * 0.88, hr * 1.05, -0.04, 0);
          k.ico(hr * 0.9, hr * 0.5, hr * 0.7, hc, 0, hr * 1.05, -hr * 0.35, 1);
          break;
        case 'pigtails':
          k.part(G.hemi(10, 4), hc, 0, hr * 1.02, -0.02, hr * 1.04, hr * 0.92, hr * 1.02);
          for (const x of [-1, 1]) { k.ico(0.13, 0.15, 0.13, hc, x * hr * 1.12, hr * 0.95, -0.1, 1); k.sph(0.04, 0.04, 0.04, '#e0563f', x * hr * 0.98, hr * 1.1, -0.08, 5, 4); }
          k.box(hr * 1.4, 0.08, 0.12, hc, 0, hr * 1.55, hr * 0.62, 0, 0.6);
          break;
        case 'bun':
          k.part(G.hemi(10, 4), hc, 0, hr * 1.0, -0.03, hr * 1.04, hr * 0.85, hr * 1.02);
          k.ico(0.15, 0.13, 0.15, hc, 0, hr * 1.85, -0.12, 1);
          break;
        case 'short':
          k.part(G.hemi(10, 4), hc, 0, hr * 1.02, -0.03, hr * 1.05, hr * 0.8, hr * 1.03);
          k.box(hr * 1.2, 0.09, 0.2, hc, 0.05, hr * 1.6, hr * 0.55, 0.2, 0.5);
          break;
        case 'curly':
          for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.ico(0.14, 0.13, 0.14, hc, Math.cos(a) * hr * 0.75, hr * 1.5 + Math.sin(i * 2) * 0.04, Math.sin(a) * hr * 0.7 - 0.05, 0); }
          k.part(G.hemi(10, 4), hc, 0, hr * 1.1, -0.03, hr * 1.02, hr * 0.8, hr * 1.0);
          break;
        case 'bald':
          for (const x of [-1, 1]) k.ico(0.08, 0.1, 0.12, hc, x * hr * 0.9, hr * 1.0, -0.08, 0);
          break;
      }
      switch (s.hat) {
        case 'beanie':
          k.part(G.hemi(12, 5), s.hatColor, 0, hr * 1.12, 0, hr * 1.07, hr * 0.98, hr * 1.06);
          k.cyl(hr * 1.09, 0.13, s.hatCuff, 0, hr * 1.0, 0, 12);
          for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.box(0.025, 0.13, 0.02, '#c5641a', Math.sin(a) * hr * 1.1, hr * 1.0, Math.cos(a) * hr * 1.1, a); }
          break;
        case 'cap':
          k.part(G.hemi(10, 4), s.hatColor, 0, hr * 1.18, 0, hr * 1.04, hr * 0.7, hr * 1.04);
          k.box(hr * 1.2, 0.05, hr * 0.9, s.hatColor, 0, hr * 1.2, -hr * 1.05, 0);
          break;
        case 'postcap':
          k.cyl(hr * 1.02, 0.24, s.hatColor, 0, hr * 1.3, 0, 10, hr * 1.12);
          k.box(hr * 1.1, 0.05, hr * 0.6, '#1d2a44', 0, hr * 1.3, hr * 0.95);
          k.cyl(0.05, 0.04, '#e2c35c', 0, hr * 1.42, hr * 1.06, 6, null, Math.PI / 2);
          break;
        case 'chef':
          k.cyl(hr * 0.9, 0.35, '#ffffff', 0, hr * 1.35, 0, 10);
          k.ico(hr * 1.05, hr * 0.55, hr * 1.05, '#ffffff', 0, hr * 1.95, 0, 1);
          break;
        case 'straw':
          k.cyl(hr * 1.8, 0.05, '#d9b864', 0, hr * 1.38, 0, 12);
          k.cyl(hr * 0.95, 0.3, '#d9b864', 0, hr * 1.4, 0, 12, hr * 0.85);
          k.cyl(hr * 0.97, 0.08, '#b0473c', 0, hr * 1.42, 0, 12);
          break;
      }
    }),
  );
  if (s.hat === 'beanie') {
    const pom = mk((k) => k.ico(0.12, 0.12, 0.12, s.pompom || '#fff3c4', 0, 0, 0, 1));
    pom.position.set(0, hr * 2.15, -0.02);
    head.add(pom);
    P.pom = pom;
  }
  if (s.tail) {
    // queue de cheval
    const t = mk((k) => k.ico(0.1, 0.18, 0.1, s.hair, 0, -0.12, -0.05, 1));
    t.position.set(0, hr * 1.4, -hr * 0.9);
    head.add(t);
    P.tail = t;
  }

  root.scale.setScalar(s.scale || 0.85);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  const anim = { phase: Math.random() * 6, blend: 0, air: 0, wave: 0, look: 0, pomVel: 0, pomRot: 0, talk: 0 };

  function update(dt, speed, airborne, t) {
    const run = Math.min(1, speed / 7);
    anim.blend = damp(anim.blend, speed > 0.2 ? 1 : 0, 10, dt);
    anim.air = damp(anim.air, airborne ? 1 : 0, 12, dt);
    anim.phase += dt * (4 + speed * 2.1);
    const sw = Math.sin(anim.phase) * anim.blend * (0.55 + run * 0.35);
    P.legL.rotation.x = sw * (1 - anim.air) - anim.air * 0.6;
    P.legR.rotation.x = -sw * (1 - anim.air) + anim.air * 0.3;
    P.armL.rotation.x = -sw * 0.9 * (1 - anim.air) - anim.air * 2.4;
    P.armR.rotation.x = sw * 0.9 * (1 - anim.air) - anim.air * 2.4;
    const wave = anim.wave > 0 ? Math.sin(t * 14) * 0.4 : 0;
    if (anim.wave > 0) {
      anim.wave -= dt;
      P.armR.rotation.x = -2.6;
      P.armR.rotation.z = 0.4 + wave;
    } else P.armR.rotation.z = 0.12;
    P.armL.rotation.z = -0.12 - anim.air * 0.5;
    const bob = Math.abs(Math.cos(anim.phase)) * 0.06 * anim.blend;
    const idle = Math.sin(t * 2.2 + anim.phase * 0) * 0.012 * (1 - anim.blend);
    body.position.y = bob + idle;
    P.torso.rotation.x = anim.blend * (0.08 + run * 0.12) - anim.air * 0.1;
    P.torso.rotation.z = Math.cos(anim.phase) * 0.04 * anim.blend;
    P.head.rotation.y = damp(P.head.rotation.y, anim.look, 5, dt);
    P.head.rotation.x = anim.talk > 0 ? Math.sin(t * 9) * 0.06 : 0;
    if (anim.talk > 0) anim.talk -= dt;
    if (P.pom) {
      const target = -(P.torso.rotation.x * 2 + bob * 4);
      anim.pomVel += (target - anim.pomRot) * 120 * dt;
      anim.pomVel *= Math.exp(-6 * dt);
      anim.pomRot += anim.pomVel * dt;
      P.pom.position.z = -0.02 + anim.pomRot * 0.12;
      P.pom.position.y = 0.34 * 2.15 - Math.abs(anim.pomRot) * 0.03;
    }
    if (P.tail) P.tail.rotation.x = Math.sin(anim.phase * 2) * 0.2 * anim.blend;
  }
  return { root, parts: P, anim, update };
}

export const TIBO = {
  skin: '#f1c39e', top: '#2a9d8f', stripe: '#f4c542', bottom: '#2c3e66', shoes: '#d64545', socks: '#ffffff',
  hair: '#7a4426', hairStyle: 'tufts', hat: 'beanie', hatColor: '#f08a24', hatCuff: '#d9701a', pompom: '#fff3c4',
  backpack: '#e3a93a', backpackFlap: '#c9862a', freckles: true, scale: 0.86, width: 1.05,
};

// ---------- Biscotte, le chien ----------
export function makeDog() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const fur = '#d9a066', white = '#fbf3e4';
  body.add(buildMesh((k) => {
    k.ico(0.42, 0.26, 0.26, fur, 0, 0.42, 0, 1, Math.PI / 2);
    k.ico(0.3, 0.18, 0.2, white, 0, 0.36, 0.1, 1, Math.PI / 2);
    k.box(0.14, 0.06, 0.2, '#d9534a', 0, 0.55, 0.28);
  }, MAT));
  const head = new THREE.Group();
  head.position.set(0, 0.62, 0.4);
  head.add(buildMesh((k) => {
    k.ico(0.2, 0.19, 0.2, fur, 0, 0.05, 0, 1);
    k.ico(0.12, 0.09, 0.13, white, 0, -0.02, 0.15, 1);
    k.sph(0.04, 0.035, 0.03, '#2a1f1a', 0, 0.02, 0.27, 6, 4);
    for (const s of [-1, 1]) {
      k.sph(0.03, 0.04, 0.02, '#1d1a1a', s * 0.08, 0.1, 0.17, 6, 4);
      k.part(G.cone(4), '#b07a46', s * 0.13, 0.15, -0.02, 0.09, 0.22, 0.06, 0, 0, s * -0.3);
    }
  }, MAT));
  body.add(head);
  const tail = new THREE.Group();
  tail.position.set(0, 0.5, -0.4);
  tail.add(buildMesh((k) => k.ico(0.07, 0.16, 0.07, fur, 0, 0.12, 0, 0), MAT));
  tail.rotation.x = -0.6;
  body.add(tail);
  const legs = [];
  for (const [x, z] of [[-0.13, 0.25], [0.13, 0.25], [-0.13, -0.25], [0.13, -0.25]]) {
    const piv = new THREE.Group();
    piv.position.set(x, 0.32, z);
    piv.add(buildMesh((k) => { k.cyl(0.05, 0.3, fur, 0, -0.32, 0, 5); k.sph(0.06, 0.04, 0.07, white, 0, -0.32, 0.02, 5, 3); }, MAT));
    body.add(piv);
    legs.push(piv);
  }
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const st = { phase: 0, blend: 0, sit: 0 };
  function update(dt, speed, t) {
    st.blend = damp(st.blend, speed > 0.3 ? 1 : 0, 8, dt);
    st.sit = damp(st.sit, speed < 0.1 ? 1 : 0, 3, dt);
    st.phase += dt * (6 + speed * 2.5);
    const s = Math.sin(st.phase) * 0.7 * st.blend;
    legs[0].rotation.x = s; legs[3].rotation.x = s;
    legs[1].rotation.x = -s; legs[2].rotation.x = -s;
    legs[2].rotation.x -= st.sit * 1.2; legs[3].rotation.x -= st.sit * 1.2;
    body.rotation.x = -st.sit * 0.35;
    body.position.y = Math.abs(Math.cos(st.phase)) * 0.04 * st.blend - st.sit * 0.1;
    tail.rotation.z = Math.sin(t * (st.blend > 0.5 ? 14 : 8)) * 0.6;
    head.rotation.x = st.sit * 0.25 + Math.sin(t * 1.5) * 0.05;
  }
  return { root, update, head };
}

export function makeDuck() {
  const g = buildMesh((k) => {
    k.ico(0.28, 0.2, 0.36, '#fbf7ee', 0, 0.12, 0, 1);
    k.ico(0.15, 0.15, 0.15, '#2f7d4f', 0, 0.38, 0.26, 1);
    k.box(0.1, 0.05, 0.16, '#f0a030', 0, 0.34, 0.4);
    k.cone(0.12, 0.2, '#fbf7ee', 0, 0.12, -0.38, 4, 0, -1.2);
    for (const s of [-1, 1]) k.sph(0.025, 0.025, 0.02, '#111', s * 0.09, 0.42, 0.36, 4, 3);
  }, MAT);
  g.castShadow = true;
  return g;
}

// Petit papillon : deux ailes qui battent.
export function makeButterfly(color) {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.7 });
  const wg = new THREE.CircleGeometry(0.12, 5);
  const l = new THREE.Mesh(wg, mat), r = new THREE.Mesh(wg, mat);
  l.position.x = -0.1; r.position.x = 0.1;
  const lp = new THREE.Group(), rp = new THREE.Group();
  lp.add(l); rp.add(r);
  root.add(lp, rp);
  return { root, lp, rp };
}

export { MAT as CHAR_MAT, lerp };
