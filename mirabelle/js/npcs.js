// Les habitants de Mirabelle et ce qu'ils racontent.
import * as THREE from 'three';
import { makeCharacter, makeDog, makeDuck, makeButterfly } from './characters.js';
import { groundAt } from './terrain.js';
import { POND, WATER_Y } from './layout.js';
import { dampAngle, damp, angleDiff, mulberry32 } from './util.js';

const ADULT = { legH: 0.52, headR: 0.3 };

export const NPCS = [
  {
    id: 'maman', name: 'Maman', x: -153.2, z: -3.6, face: Math.PI / 2, voice: 300,
    spec: { ...ADULT, skin: '#f1c39e', top: '#e76f51', bottom: '#3d405b', shoes: '#5a3e2b', hair: '#7a4426', hairStyle: 'bun', scale: 1.0 },
    lines: [
      'Bonjour mon grand ! Tu as vu ? Il y a une enveloppe toute neuve près de la boîte aux lettres.',
      'Va faire un tour en ville, mais sois rentré pour le goûter.',
      'Et emmène Biscotte, elle tourne en rond depuis ce matin.',
    ],
  },
  {
    id: 'gerard', name: 'Gérard, le facteur', x: -6.2, z: 9.6, face: 2.6, voice: 180,
    spec: { ...ADULT, skin: '#e0ac85', top: '#3c5a8a', bottom: '#2c3e66', shoes: '#222222', hair: '#4a3a2a', hairStyle: 'short', hat: 'postcap', hatColor: '#2c3e66', mustache: '#5a4030', mailbag: true, scale: 1.08 },
    lines: [
      'Salut Tibo ! Moi, je connais chaque boîte aux lettres de Mirabelle.',
      'Ce matin, un pigeon s\'est posé sur le toit de l\'abribus de la Grand-Rue. Les caisses de livraison à côté font un drôle d\'escalier…',
      'Et les enfants jettent des billes dans la fontaine pour faire un vœu. Il paraît que l\'une d\'elles brille.',
    ],
  },
  {
    id: 'rose', name: 'Mamie Rose', x: 52, z: -11.2, face: 0, voice: 380,
    spec: { ...ADULT, skin: '#f3cdb0', top: '#9b6bb5', cardigan: '#c9a0dc', bottom: '#5a4a6a', shoes: '#4a3a4a', hair: '#dcdcdc', hairStyle: 'bun', glasses: '#3a3a3a', scale: 0.98, width: 1.1 },
    lines: [
      'Bonjour mon petit Tibo. Tu veux un bonbon à la violette ?',
      'Le petit Léo de la rue des Lilas a construit un robot en carton. Il l\'a oublié dans sa cabane de jardin.',
      'Et quelqu\'un a laissé une glace sur un banc du parc, à côté du chariot. Depuis l\'été dernier !',
    ],
  },
  {
    id: 'paolo', name: 'Paolo', x: 31, z: 11.2, face: Math.PI, voice: 150,
    spec: { ...ADULT, skin: '#e8b48c', top: '#ffffff', apron: '#efe6d2', bottom: '#2d2d2d', shoes: '#222222', hair: '#2a1f1a', hairStyle: 'short', hat: 'chef', mustache: '#2a1f1a', scale: 1.1, width: 1.25 },
    lines: [
      'Tibo ! Catastrophe ! Une part de ma pizza légendaire a disparu.',
      'Elle doit être derrière le restaurant, près des poubelles. Si tu la trouves, garde-la : c\'est cadeau !',
    ],
  },
  {
    id: 'lulu', name: 'Lulu', x: 18.5, z: -63, face: Math.PI, voice: 520,
    spec: { skin: '#c68a5e', top: '#ffd23f', overalls: '#3c86c6', bottom: '#3c86c6', shoes: '#ff6b6b', socks: '#ffffff', hair: '#2a1b12', hairStyle: 'pigtails', scale: 0.8 },
    lines: [
      'Salut Tibo ! Tu viens faire de la balançoire ?',
      'J\'ai perdu mon yo-yo à la récré. Tout ce qu\'on perd dans la cour finit sous le toboggan…',
      'Il paraît que Momo a laissé un trophée tout en haut des gradins du stade.',
    ],
  },
  {
    id: 'fernand', name: 'Fernand, le meunier', x: -93.5, z: 88.5, face: -2.4, voice: 140,
    spec: { ...ADULT, skin: '#e0ac85', top: '#a8443a', overalls: '#4b6a8a', bottom: '#4b6a8a', shoes: '#5a3e2b', hair: '#bbbbbb', hairStyle: 'bald', hat: 'straw', mustache: '#d0d0d0', scale: 1.06 },
    lines: [
      'Ah, le petit Tibo ! Belle journée pour le vent : regarde-moi ces ailes tourner.',
      'J\'ai vu un vieux papier coincé près de la porte du moulin. On dirait un bout de carte.',
      'Et méfie-toi de Gaston, l\'escargot du potager. Il mange tous mes choux.',
    ],
  },
  {
    id: 'momo', name: 'Momo', x: 89, z: 72.5, face: Math.PI * 0.75, voice: 430,
    spec: { skin: '#8d5a3b', top: '#2e8b57', stripe: '#ffffff', bottom: '#f4f1ea', shoes: '#222222', socks: '#2e8b57', hair: '#1d1d1d', hairStyle: 'short', hat: 'cap', hatColor: '#d9534a', scale: 0.84 },
    lines: [
      'Hé Tibo ! Pousse le ballon dans le but, si t\'es cap !',
      'Notre mini-trophée est tout en haut des gradins. Je le laisse là-haut, il voit mieux les matchs.',
      'Tu savais qu\'il y a une longue-vue au bout de la Grand-Rue ? On voit tout Mirabelle de là-haut.',
    ],
  },
  {
    id: 'bernard', name: 'Bernard, le gardien', x: -93.5, z: -94, face: -1.2, voice: 160,
    spec: { ...ADULT, skin: '#f0c8a8', top: '#6b7a4a', bottom: '#5a4a3a', shoes: '#3a2a1a', hair: '#e8e8e8', hairStyle: 'bald', glasses: '#555555', mustache: '#e8e8e8', scale: 1.04 },
    lines: [
      'Bienvenue à la chapelle du bois. Ça fait quarante ans que j\'en prends soin.',
      'Une petite clochette est tombée du clocher. Elle doit être quelque part derrière la chapelle.',
      'Au fond du Bois des Murmures, le plus vieil arbre garde un trésor entre ses racines. Le club des Explorateurs a sa cabane perchée pas loin.',
      'Si tu passes le pont de bois, regarde dans le ruisseau. Les choses qui brillent aiment l\'eau froide.',
    ],
  },
];

function bangTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#ffd84a';
  g.strokeStyle = '#4a1f0e';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(32, 32, 26, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#4a1f0e';
  g.font = 'bold 40px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('!', 32, 34);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class People {
  constructor(scene, col, talked) {
    this.list = [];
    const bang = bangTexture();
    for (const d of NPCS) {
      const c = makeCharacter(d.spec);
      const y = Math.max(groundAt(d.x, d.z), col.floorAt(d.x, d.z, groundAt(d.x, d.z) + 0.3, 0.4));
      c.root.position.set(d.x, y, d.z);
      c.root.rotation.y = d.face;
      scene.add(c.root);
      col.circle(d.x, d.z, 0.45, y - 1, y + 1.8, { id: 'npc' });
      const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: bang, depthTest: false, transparent: true }));
      mark.scale.setScalar(0.5);
      mark.position.set(d.x, y + (d.spec.legH ? 2.35 : 1.75), d.z);
      mark.renderOrder = 5;
      mark.visible = !talked[d.id];
      scene.add(mark);
      this.list.push({ d, c, y, mark, yaw: d.face, line: 0 });
    }
  }
  update(t, dt, player) {
    for (const n of this.list) {
      const dx = player.pos.x - n.d.x, dz = player.pos.z - n.d.z;
      const dist = Math.hypot(dx, dz);
      const target = dist < 7 ? Math.atan2(dx, dz) : n.d.face;
      n.yaw = dampAngle(n.yaw, target, 4, dt);
      n.c.root.rotation.y = n.yaw;
      n.c.anim.look = 0;
      n.c.update(dt, 0, false, t);
      if (n.mark.visible) n.mark.position.y = n.y + (n.d.spec.legH ? 2.35 : 1.75) + Math.sin(t * 3) * 0.08;
    }
  }
  nearest(p, r = 2.6) {
    let best = null, bd = r;
    for (const n of this.list) {
      const d = Math.hypot(p.x - n.d.x, p.z - n.d.z);
      if (d < bd && Math.abs(p.y - n.y) < 2) { bd = d; best = n; }
    }
    return best;
  }
  reset() {
    for (const n of this.list) { n.mark.visible = true; n.line = 0; }
  }
}

// Biscotte suit Tibo partout.
export class Dog {
  constructor(scene, col, x, z) {
    this.d = makeDog();
    this.col = col;
    this.pos = new THREE.Vector3(x, groundAt(x, z), z);
    this.yaw = 0;
    this.speed = 0;
    this.bark = 0;
    this.d.root.position.copy(this.pos);
    scene.add(this.d.root);
  }
  update(t, dt, player, spot = null) {
    const side = 1.1, back = 1.5;
    const fx = Math.sin(player.facing), fz = Math.cos(player.facing);
    const tx = spot ? spot[0] : player.pos.x - fx * back + fz * side, tz = spot ? spot[1] : player.pos.z - fz * back - fx * side;
    let dx = tx - this.pos.x, dz = tz - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 28) {
      this.pos.set(tx, player.pos.y, tz);
      dx = dz = 0;
    }
    const want = dist > 0.6 ? Math.min(9, dist * 2.4) : 0;
    this.speed = damp(this.speed, want, 6, dt);
    if (dist > 0.05 && this.speed > 0.05) {
      this.pos.x += (dx / dist) * this.speed * dt;
      this.pos.z += (dz / dist) * this.speed * dt;
      this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 8, dt);
    } else {
      const ld = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
      this.yaw = dampAngle(this.yaw, ld, 3, dt);
    }
    const g = groundAt(this.pos.x, this.pos.z);
    const f = this.col.floorAt(this.pos.x, this.pos.z, this.pos.y, 0.6, 0.1);
    const target = Math.max(g, f);
    this.pos.y = target > this.pos.y ? damp(this.pos.y, target, 20, dt) : damp(this.pos.y, target, 12, dt);
    if (Math.abs(this.pos.y - target) > 2.5) this.pos.y = target;
    this.d.root.position.copy(this.pos);
    this.d.root.rotation.y = this.yaw;
    this.d.update(dt, this.speed, t);
    if (this.bark > 0) {
      this.bark -= dt;
      this.d.head.rotation.x = -0.3 + Math.sin(t * 30) * 0.15;
    }
  }
}

export class Ducks {
  constructor(scene) {
    this.list = [];
    const rnd = mulberry32(8);
    for (let i = 0; i < 6; i++) {
      const m = makeDuck();
      m.scale.setScalar(i === 0 ? 1.1 : 0.85 + rnd() * 0.15);
      scene.add(m);
      this.list.push({ m, r: 3 + rnd() * 6, a: rnd() * 6.28, s: (0.12 + rnd() * 0.1) * (rnd() < 0.5 ? 1 : -1), cx: POND.x + 2 + (rnd() - 0.5) * 3, cz: POND.z + 2 + (rnd() - 0.5) * 3 });
    }
  }
  update(t, dt) {
    for (const d of this.list) {
      d.a += d.s * dt;
      const x = d.cx + Math.cos(d.a) * d.r, z = d.cz + Math.sin(d.a) * d.r;
      d.m.position.set(x, WATER_Y - 0.05 + Math.sin(t * 2 + d.a * 3) * 0.03, z);
      d.m.rotation.y = Math.atan2(-Math.sin(d.a) * d.s, Math.cos(d.a) * d.s);
      d.m.rotation.z = Math.sin(t * 1.7 + d.r) * 0.06;
    }
  }
  nearest(p) {
    let bd = Infinity;
    for (const d of this.list) bd = Math.min(bd, Math.hypot(p.x - d.m.position.x, p.z - d.m.position.z));
    return bd;
  }
}

export class Butterflies {
  constructor(scene, spots) {
    this.list = [];
    const cols = ['#ffd166', '#ff8fab', '#8ecae6', '#ffffff', '#c77dff'];
    const rnd = mulberry32(17);
    for (let i = 0; i < 26; i++) {
      const [sx, sz] = spots[i % spots.length];
      const b = makeButterfly(cols[i % cols.length]);
      scene.add(b.root);
      this.list.push({ ...b, hx: sx + (rnd() - 0.5) * 10, hz: sz + (rnd() - 0.5) * 10, ph: rnd() * 10, sp: 0.4 + rnd() * 0.4 });
    }
  }
  update(t) {
    for (const b of this.list) {
      const a = t * b.sp + b.ph;
      const x = b.hx + Math.sin(a) * 2.5 + Math.sin(a * 2.3) * 0.8;
      const z = b.hz + Math.cos(a * 0.8) * 2.5;
      const y = groundAt(x, z) + 1.0 + Math.sin(a * 3) * 0.35;
      b.root.position.set(x, y, z);
      b.root.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a * 0.8));
      const f = Math.sin(t * 22 + b.ph) * 0.9;
      b.lp.rotation.z = f;
      b.rp.rotation.z = -f;
    }
  }
}

export { angleDiff };
