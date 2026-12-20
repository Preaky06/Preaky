// Le vieux dessin de Mirabelle, déchiré en 16 morceaux cachés dans toute la
// ville. Réunis, ils montrent une croix rouge : le trésor est enterré au pied
// du Vieux Chêne, dans la Grande Forêt.
import * as THREE from 'three';
import { groundAt, ROUTES } from './terrain.js';
import { WATER_Y, ROADS, LAKE, POND, RAIL, FOREST, OLD_OAK, FIELDS } from './layout.js';
import { toWorld } from './props.js';
import { buildMesh } from './kit.js';
import { CHAR_MAT } from './characters.js';
import { FONT } from './signs.js';
import { mulberry32 } from './util.js';

export const PIECES = [
  { id: 'maison', tile: 5, zone: 'La maison de Tibo', hint: 'Commence par chez toi : un morceau attend sur la table du salon.' },
  { id: 'place', tile: 10, zone: 'Place des Tilleuls', hint: 'Un morceau est tombé dans la fontaine de la place des Tilleuls.' },
  { id: 'boulangerie', tile: 6, zone: 'La Grand-Rue', hint: 'Sur le comptoir de la boulangerie, entre les baguettes.' },
  { id: 'parc', tile: 9, zone: "Parc de l'Étang", hint: "Au bout du ponton de l'étang, juste au-dessus de l'eau." },
  { id: 'chapelle', tile: 4, zone: 'La chapelle du Bois', hint: 'Devant la porte de la chapelle, sous la cloche.' },
  { id: 'bois', tile: 2, zone: 'Bois des Murmures', hint: 'Tout en haut de la cabane du Club des Explorateurs.' },
  { id: 'moulin', tile: 13, zone: 'Colline du Moulin', hint: 'Au pied de la porte du moulin, sur la colline.' },
  { id: 'stade', tile: 14, zone: 'Stade municipal', hint: 'En haut des gradins du stade municipal.' },
  { id: 'gare', tile: 1, zone: 'La Gare', hint: "Sur un banc de la salle d'attente de la gare." },
  { id: 'station', tile: 0, zone: 'Station-service du Carrefour', hint: 'Dans la boutique de la station-service, près de la caisse.' },
  { id: 'arcades', tile: 7, zone: 'Les Arcades', hint: 'Au milieu des peluches du magasin de jouets des Arcades.' },
  { id: 'tours', tile: 3, zone: 'Résidence des Tours', hint: 'Sur le grand module du skatepark, à la Résidence des Tours.' },
  { id: 'coquelicots', tile: 12, zone: 'Quartier des Coquelicots', hint: 'Dans la boîte à livres de la petite place des Coquelicots.' },
  { id: 'ferme', tile: 8, zone: 'La Ferme des Prés', hint: 'Dans la grange de la ferme, sur une botte de foin.' },
  { id: 'lac', tile: 15, zone: 'Lac des Saules', hint: "Dans le hangar à bateaux, au bord du lac des Saules." },
  { id: 'foret', tile: 11, zone: 'La Grande Forêt', hint: 'Dans la cabane du garde forestier, au cœur de la Grande Forêt.' },
];
export const DIG = { x: OLD_OAK.x + 5.2, z: OLD_OAK.z + 3.2 };

// ---------- Le dessin ----------
const SIZE = 1024, M = 52, SPAN = 1080;
const px = (v) => M + ((v + SPAN / 2) / SPAN) * (SIZE - 2 * M);
let DRAWING = null;

function crayon(g, pts, w, color, alpha = 0.85, rnd) {
  for (let pass = 0; pass < 2; pass++) {
    g.strokeStyle = color;
    g.globalAlpha = alpha * (pass ? 0.55 : 1);
    g.lineWidth = w * (pass ? 0.7 : 1);
    g.beginPath();
    pts.forEach(([x, y], i) => {
      const jx = (rnd() - 0.5) * 1.6 * (pass + 0.5), jy = (rnd() - 0.5) * 1.6 * (pass + 0.5);
      if (i) g.lineTo(x + jx, y + jy);
      else g.moveTo(x + jx, y + jy);
    });
    g.stroke();
  }
  g.globalAlpha = 1;
}
function blob(cx, cz, r, ph, n = 48) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 + 0.13 * Math.sin(3 * a + ph) + 0.07 * Math.sin(5 * a + 2 * ph));
    out.push([px(cx + Math.cos(a) * rr), px(cz + Math.sin(a) * rr)]);
  }
  return out;
}

export function drawing() {
  if (DRAWING) return DRAWING;
  const rnd = mulberry32(77);
  const cv = document.createElement('canvas');
  cv.width = cv.height = SIZE;
  const g = cv.getContext('2d');
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // papier
  g.fillStyle = '#f7edd3';
  g.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${150 + rnd() * 60},${120 + rnd() * 50},${70 + rnd() * 40},${0.05 + rnd() * 0.06})`;
    g.fillRect(rnd() * SIZE, rnd() * SIZE, 1 + rnd() * 3, 1 + rnd() * 3);
  }
  const vg = g.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.3, SIZE / 2, SIZE / 2, SIZE * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(120,80,30,0.22)');
  g.fillStyle = vg;
  g.fillRect(0, 0, SIZE, SIZE);
  // bord du monde
  const edge = [];
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2, r = 505 + Math.sin(a * 7) * 8 + Math.sin(a * 3 + 1) * 10;
    edge.push([px(Math.cos(a) * r), px(Math.sin(a) * r)]);
  }
  g.fillStyle = 'rgba(143, 196, 92, 0.28)';
  g.beginPath(); edge.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill();
  crayon(g, edge, 4, '#7a5a34', 0.8, rnd);
  // champs
  for (const [x0, z0, x1, z1, kind] of FIELDS) {
    g.fillStyle = kind === 'wheat' ? 'rgba(232,192,70,0.75)' : 'rgba(160,110,70,0.6)';
    g.fillRect(px(x0), px(z0), px(x1) - px(x0), px(z1) - px(z0));
    for (let x = x0 + 4; x < x1; x += 7) crayon(g, [[px(x), px(z0)], [px(x), px(z1)]], 1.5, kind === 'sunflower' ? '#e0a800' : '#6f8f3a', 0.7, rnd);
  }
  // eau
  for (const [o, ph] of [[LAKE, 2.3], [POND, 1]]) {
    const pts = blob(o.x, o.z, o.r, ph);
    g.fillStyle = 'rgba(92, 176, 222, 0.75)';
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill();
    crayon(g, pts, 3, '#2f6fa6', 0.9, rnd);
    for (let i = 0; i < 6; i++) {
      const y = px(o.z) - o.r * 0.4 + i * o.r * 0.16, x = px(o.x);
      crayon(g, [[x - 18, y], [x - 8, y - 3], [x + 2, y], [x + 12, y - 3]], 1.4, '#ffffff', 0.7, rnd);
    }
  }
  // routes
  const roadLine = (pts, w) => {
    crayon(g, pts, w + 3, '#8a8378', 0.7, rnd);
    crayon(g, pts, w - 1, '#e8e0cf', 0.9, rnd);
  };
  for (const r of ROUTES) roadLine(r.pts.map(([x, z]) => [px(x), px(z)]), 6);
  for (const r of ROADS) roadLine([[px(r.a[0]), px(r.a[1])], [px(r.b[0]), px(r.b[1])]], 6);
  // voie ferrée
  crayon(g, [[px(RAIL.x0), px(RAIL.z)], [px(RAIL.x1), px(RAIL.z)]], 3, '#5a4632', 0.9, rnd);
  for (let x = RAIL.x0; x < RAIL.x1; x += 14) crayon(g, [[px(x), px(RAIL.z) - 5], [px(x), px(RAIL.z) + 5]], 1.6, '#5a4632', 0.9, rnd);
  // arbres
  const tree = (x, z, s = 1, c = '#4f9a45') => {
    const X = px(x), Y = px(z);
    crayon(g, [[X, Y + 6 * s], [X, Y + 13 * s]], 2.2 * s, '#6b4a33', 0.9, rnd);
    g.fillStyle = c;
    g.globalAlpha = 0.85;
    g.beginPath(); g.arc(X, Y, 7 * s, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = '#2f6a2f'; g.lineWidth = 1.4; g.beginPath(); g.arc(X + 0.5, Y + 0.5, 7 * s, 0, Math.PI * 2); g.stroke();
  };
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * FOREST.r;
    const x = FOREST.x + Math.cos(a) * r, z = FOREST.z + Math.sin(a) * r;
    if (Math.hypot(x - OLD_OAK.x, z - OLD_OAK.z) < 28) continue;
    tree(x, z, 1, rnd() < 0.3 ? '#3f8a50' : '#5aa548');
  }
  for (let i = 0; i < 16; i++) { const a = rnd() * 6.28, r = rnd() * 55; tree(100 + Math.cos(a) * r, -108 + Math.sin(a) * r, 0.9); }
  for (let i = 0; i < 10; i++) { const a = rnd() * 6.28, r = 25 + rnd() * 30; tree(-100 + Math.cos(a) * r, -98 + Math.sin(a) * r, 0.8, '#9cc84a'); }
  // maisons et lieux
  const house = (x, z, c = '#e76f51', s = 1) => {
    const X = px(x), Y = px(z);
    g.fillStyle = '#fff6e3';
    g.fillRect(X - 6 * s, Y - 4 * s, 12 * s, 10 * s);
    g.strokeStyle = '#5a3d28'; g.lineWidth = 1.6;
    g.strokeRect(X - 6 * s, Y - 4 * s, 12 * s, 10 * s);
    g.fillStyle = c;
    g.beginPath(); g.moveTo(X - 8 * s, Y - 4 * s); g.lineTo(X, Y - 11 * s); g.lineTo(X + 8 * s, Y - 4 * s); g.closePath(); g.fill(); g.stroke();
  };
  for (const x of [-114, -94, -74, -54, -34]) { house(x, -20, '#c8553d'); house(x - 2, 20, '#5a7d9a'); }
  for (const x of [31, 52, 77, 102]) { house(x, -20, '#d9534a'); house(x, 20, '#3d7a6a'); }
  house(-160, 0, '#c8553d', 1.5);
  g.fillStyle = '#5cb0de'; g.beginPath(); g.arc(px(0), px(0), 5, 0, Math.PI * 2); g.fill();
  house(-100, -100, '#8a8378', 1.3);
  crayon(g, [[px(-100), px(-100) - 22], [px(-100), px(-100) - 12]], 2, '#5a3d28', 1, rnd);
  crayon(g, [[px(-100) - 4, px(-100) - 18], [px(-100) + 4, px(-100) - 18]], 2, '#5a3d28', 1, rnd);
  // moulin
  { const X = px(-100), Y = px(94); house(-100, 94, '#b94a3a', 1); for (const a of [0.5, 2.07, 3.64, 5.21]) crayon(g, [[X, Y - 9], [X + Math.cos(a) * 16, Y - 9 + Math.sin(a) * 16]], 2.4, '#7a5a34', 1, rnd); }
  // stade
  g.fillStyle = 'rgba(110, 190, 90, 0.9)'; g.fillRect(px(84), px(72), px(120) - px(84), px(96) - px(72));
  g.strokeStyle = '#ffffff'; g.lineWidth = 1.4; g.strokeRect(px(84) + 2, px(72) + 2, px(120) - px(84) - 4, px(96) - px(72) - 4);
  // quartiers
  house(15, -294, '#3d5a80', 1.8);
  house(100, -298, '#b56a4a', 1.4); house(138, -298, '#8d99ae', 1.2);
  g.fillStyle = '#e63946'; g.fillRect(px(-228), px(-124), 16, 10); house(-202, -119, '#e63946', 1.1);
  g.fillStyle = '#f4f1ea'; g.strokeStyle = '#2a9d8f'; g.lineWidth = 2.4;
  g.fillRect(px(352), px(25), px(372) - px(352), px(55) - px(25)); g.strokeRect(px(352), px(25), px(372) - px(352), px(55) - px(25));
  house(290, -5, '#3c86c6'); house(312, -5, '#3d5a80'); house(336, -6, '#f2c94c');
  for (const [x, z, w, h] of [[300, -233, 22, 9], [342, -196, 9, 20], [305, -148, 22, 9]]) {
    g.fillStyle = '#f2e3c6'; g.strokeStyle = '#5a3d28'; g.lineWidth = 1.6;
    g.fillRect(px(x - w / 2), px(z - h / 2), px(x + w / 2) - px(x - w / 2), px(z + h / 2) - px(z - h / 2));
    g.strokeRect(px(x - w / 2), px(z - h / 2), px(x + w / 2) - px(x - w / 2), px(z + h / 2) - px(z - h / 2));
  }
  for (let t = 22; t <= 88; t += 22) for (const s of [-1, 1]) {
    const dx = -0.896, dz = 0.444, nx = -dz, nz = dx;
    house(-235 + dx * t + nx * s * 17, 170 + dz * t + nz * s * 17, ['#c8553d', '#5a7d9a', '#d0703f'][(t / 22 + s) & 1 ? 0 : 1]);
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = '#e63946'; g.beginPath(); g.arc(px(-300 + (rnd() - 0.5) * 220), px(205 + (rnd() - 0.5) * 180), 1.8, 0, Math.PI * 2); g.fill(); }
  house(-388, 24, '#b5473a', 1.6); house(-366, 66, '#b94a3a', 1.1);
  g.fillStyle = '#cfd6da'; g.beginPath(); g.arc(px(-404), px(48), 5, 0, Math.PI * 2); g.fill(); g.stroke();
  house(-4, 380, '#5b6673', 1.2);
  for (const [x, z, c] of [[146, 384, '#f4a261'], [156, 392, '#2a9d8f'], [144, 404, '#e63946']]) {
    g.fillStyle = c; g.beginPath(); g.moveTo(px(x) - 6, px(z) + 4); g.lineTo(px(x), px(z) - 6); g.lineTo(px(x) + 6, px(z) + 4); g.closePath(); g.fill();
  }
  // le Vieux Chêne et le chemin pointillé
  tree(OLD_OAK.x, OLD_OAK.z - 4, 2.2, '#3f8a50');
  g.setLineDash([2, 9]);
  crayon(g, [[-150, 4], [-120, 6], [-60, 2], [-48, -60], [-55, -200], [-120, -232], [-200, -228], [-256, -252], [-300, -268], [DIG.x + 6, DIG.z + 4]].map(([x, z]) => [px(x), px(z)]), 3, '#c1121f', 0.85, rnd);
  g.setLineDash([]);
  const X = px(DIG.x), Y = px(DIG.z);
  g.strokeStyle = 'rgba(193,18,31,0.35)'; g.lineWidth = 3;
  g.beginPath(); g.arc(X, Y, 22, 0, Math.PI * 2); g.stroke();
  crayon(g, [[X - 14, Y - 14], [X + 14, Y + 14]], 7, '#d62828', 1, rnd);
  crayon(g, [[X + 14, Y - 14], [X - 14, Y + 14]], 7, '#d62828', 1, rnd);
  // titre, rose des vents, étiquettes
  g.fillStyle = '#5a3d28';
  g.font = `44px ${FONT}`;
  g.textAlign = 'left';
  g.fillText('Mirabelle', 64, 96);
  g.font = `22px ${FONT}`;
  g.fillText('le trésor de la ville', 70, 126);
  g.textAlign = 'center';
  const lab = (t, x, z, s = 20, c = '#5a3d28') => { g.font = `${s}px ${FONT}`; g.fillStyle = c; g.fillText(t, px(x), px(z)); };
  lab('la gare', 15, -330);
  lab('la forêt', FOREST.x - 20, FOREST.z - 120, 24, '#2f6a2f');
  lab('le lac', LAKE.x, LAKE.z + 6, 22, '#ffffff');
  lab('la ferme', -385, 105);
  lab('les Arcades', 330, 105);
  lab('les Tours', 300, -265);
  lab('Coquelicots', -300, 280, 18);
  lab('station', -215, -150, 18);
  lab('ici !', DIG.x + 24, DIG.z + 46, 24, '#c1121f');
  const cx = SIZE - 110, cy = SIZE - 110;
  crayon(g, [[cx, cy - 40], [cx, cy + 40]], 3, '#5a3d28', 1, rnd);
  crayon(g, [[cx - 40, cy], [cx + 40, cy]], 3, '#5a3d28', 1, rnd);
  g.fillStyle = '#c1121f';
  g.beginPath(); g.moveTo(cx, cy - 52); g.lineTo(cx - 9, cy - 30); g.lineTo(cx + 9, cy - 30); g.closePath(); g.fill();
  g.fillStyle = '#5a3d28'; g.font = `24px ${FONT}`; g.fillText('N', cx, cy - 60);
  // découpe en 16 morceaux aux bords déchirés
  const T = SIZE / 4;
  const tiles = [];
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      const t = document.createElement('canvas');
      t.width = t.height = 256;
      const tg = t.getContext('2d');
      tg.beginPath();
      const pad = 6, steps = 18;
      const pts = [];
      for (let i = 0; i <= steps; i++) pts.push([pad + (i / steps) * (256 - 2 * pad), pad + (rnd() - 0.5) * 8]);
      for (let i = 1; i <= steps; i++) pts.push([256 - pad + (rnd() - 0.5) * 8, pad + (i / steps) * (256 - 2 * pad)]);
      for (let i = 1; i <= steps; i++) pts.push([256 - pad - (i / steps) * (256 - 2 * pad), 256 - pad + (rnd() - 0.5) * 8]);
      for (let i = 1; i < steps; i++) pts.push([pad + (rnd() - 0.5) * 8, 256 - pad - (i / steps) * (256 - 2 * pad)]);
      pts.forEach(([x, y], i) => (i ? tg.lineTo(x, y) : tg.moveTo(x, y)));
      tg.closePath();
      tg.save();
      tg.shadowColor = 'rgba(60,30,10,0.35)';
      tg.shadowBlur = 6;
      tg.fillStyle = '#f7edd3';
      tg.fill();
      tg.restore();
      tg.save();
      tg.clip();
      tg.drawImage(cv, c * T, r * T, T, T, 0, 0, 256, 256);
      tg.restore();
      tiles.push(t);
    }
  DRAWING = { canvas: cv, tiles, urls: tiles.map((t) => t.toDataURL('image/png')), full: cv.toDataURL('image/jpeg', 0.85) };
  return DRAWING;
}

// ---------- Les morceaux dans le monde ----------
export function piecePlaces(W, spots) {
  const g = (x, z, up = 0) => [x, groundAt(x, z) + up, z];
  const wm = W.windmill;
  const door = toWorld(wm.x, wm.z, wm.ry, 4.3, 0.4);
  const bell = toWorld(-100, -100, -0.25, 0.8, -12.9);
  return {
    ...spots,
    place: [1.6, 0.55, 1.4],
    parc: [12, WATER_Y + 0.05, 74.3],
    chapelle: g(bell[0], bell[1], 0.05),
    bois: [106, W.treehouse.top + 0.05, -114.6],
    moulin: g(door[0], door[1], 0.05),
    stade: [102, W.stadium.stand.top + 0.02, W.stadium.stand.z],
  };
}

function glowTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,245,200,0.95)');
  r.addColorStop(0.25, 'rgba(255,220,120,0.45)');
  r.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const GLOW = { tex: null };
const glow = () => GLOW.tex || (GLOW.tex = glowTexture());

export class Pieces {
  constructor(scene, W, spots, found) {
    this.list = [];
    const places = piecePlaces(W, spots);
    const d = drawing();
    const geo = new THREE.PlaneGeometry(0.85, 0.85, 4, 4);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -0.06 * (p.getX(i) * p.getX(i) * 4) + 0.03 * Math.sin(p.getY(i) * 5));
    geo.computeVertexNormals();
    for (const def of PIECES) {
      const at = places[def.id];
      if (!at) continue;
      const tex = new THREE.CanvasTexture(d.tiles[def.tile]);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
      const group = new THREE.Group();
      group.position.set(at[0], at[1], at[2]);
      const holder = new THREE.Group();
      const paper = new THREE.Mesh(geo, mat);
      paper.castShadow = true;
      holder.add(paper);
      holder.position.y = 0.55;
      group.add(holder);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
      gl.scale.setScalar(1.6);
      gl.position.y = 0.55;
      group.add(gl);
      const sparks = [];
      for (let i = 0; i < 5; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        s.scale.setScalar(0.22);
        group.add(s);
        sparks.push(s);
      }
      group.visible = !found[def.id];
      scene.add(group);
      this.list.push({ def, group, holder, glow: gl, sparks, taken: !!found[def.id], anim: 0, phase: Math.random() * 6 });
    }
  }
  reset() {
    for (const it of this.list) {
      it.taken = false;
      it.anim = 0;
      it.group.visible = true;
      it.group.scale.setScalar(1);
      it.glow.material.opacity = 0.8;
    }
  }
  update(t, dt, player) {
    let picked = null;
    for (const it of this.list) {
      if (it.taken && it.anim <= 0) continue;
      const g = it.group;
      if (it.taken) {
        it.anim -= dt;
        const k = Math.max(0, it.anim / 0.7);
        it.holder.position.y = 0.55 + (1 - k) * 1.6;
        it.holder.rotation.y += dt * 16;
        g.scale.setScalar(0.3 + k * 0.7);
        it.glow.material.opacity = k;
        if (it.anim <= 0) g.visible = false;
        continue;
      }
      if (!g.visible) continue;
      it.holder.rotation.y = t * 1.2 + it.phase;
      it.holder.rotation.z = Math.sin(t * 1.7 + it.phase) * 0.15;
      it.holder.position.y = 0.55 + Math.sin(t * 2.2 + it.phase) * 0.08;
      it.glow.material.opacity = 0.55 + Math.sin(t * 3 + it.phase) * 0.2;
      it.sparks.forEach((s, i) => {
        const a = t * 1.3 + (i / it.sparks.length) * Math.PI * 2 + it.phase;
        s.position.set(Math.cos(a) * 0.55, 0.3 + ((t * 0.6 + i * 0.37) % 1) * 1.1, Math.sin(a) * 0.55);
        s.material.opacity = 1 - ((t * 0.6 + i * 0.37) % 1);
      });
      if (!player) continue;
      const dx = player.pos.x - g.position.x, dz = player.pos.z - g.position.z;
      const dy = player.pos.y + 0.6 - (g.position.y + 0.55);
      if (!picked && dx * dx + dz * dz < 1.4 * 1.4 && Math.abs(dy) < 1.6) {
        it.taken = true;
        it.anim = 0.7;
        picked = it.def;
      }
    }
    return picked;
  }
  // Les morceaux trop loin ne sont pas dessinés.
  cull(cam) {
    for (const it of this.list) if (!it.taken) it.group.visible = it.group.position.distanceToSquared(cam) < 140 * 140;
  }
}

// ---------- Le trésor ----------
const chestMat = CHAR_MAT;
export class Treasure {
  constructor(scene) {
    this.scene = scene;
    const y = groundAt(DIG.x, DIG.z);
    this.y = y;
    this.group = new THREE.Group();
    this.group.position.set(DIG.x, y, DIG.z);
    this.group.visible = false;
    scene.add(this.group);
    // butte de terre, croix et pelle
    this.mound = buildMesh((k) => {
      k.ico(1.1, 0.35, 1.1, '#7a5638', 0, 0, 0, 1);
      for (let i = 0; i < 7; i++) k.ico(0.18, 0.12, 0.18, '#8a6544', Math.cos(i) * 1.1, 0.05, Math.sin(i * 1.3) * 1.0, 0);
      k.box(0.18, 0.05, 1.6, '#d62828', 0, 0.3, 0, 0.785);
      k.box(0.18, 0.05, 1.6, '#d62828', 0, 0.3, 0, -0.785);
      k.box(0.08, 1.3, 0.08, '#8a5a3b', 1.3, 0.1, 0.2, 0, 0, -0.25);
      k.box(0.36, 0.42, 0.05, '#9aa3ab', 1.12, -0.15, 0.2, 0, 0, -0.25);
    }, chestMat);
    this.group.add(this.mound);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }));
    gl.scale.setScalar(3);
    gl.position.y = 0.6;
    this.group.add(gl);
    this.glow = gl;
    // coffre
    this.chest = new THREE.Group();
    const body = buildMesh((k) => {
      k.box(1.3, 0.75, 0.85, '#8a5a3b', 0, 0, 0);
      for (const s of [-1, 1]) k.box(0.1, 0.77, 0.87, '#e2b13c', s * 0.5, 0, 0);
      k.box(1.32, 0.08, 0.87, '#e2b13c', 0, 0.7, 0);
      k.box(0.2, 0.26, 0.06, '#e2b13c', 0, 0.45, 0.43);
      for (let i = 0; i < 14; i++) k.cyl(0.09, 0.03, '#ffd23f', -0.45 + (i % 7) * 0.15, 0.74 + Math.floor(i / 7) * 0.03, -0.2 + (i % 3) * 0.18, 8);
      k.ico(0.12, 0.12, 0.12, '#e63946', 0.2, 0.82, 0.05, 0);
      k.ico(0.1, 0.1, 0.1, '#4cc9f0', -0.25, 0.82, -0.1, 0);
    }, chestMat);
    this.chest.add(body);
    this.lid = new THREE.Group();
    this.lid.position.set(0, 0.75, -0.42);
    const lidMesh = buildMesh((k) => {
      const half = new THREE.CylinderGeometry(0.42, 0.42, 1.3, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0, 0.42).toNonIndexed();
      k.part(half.attributes.position.array, '#8a5a3b', 0, 0, 0, 1, 1, 1);
      for (const s of [-1, 1]) k.box(0.1, 0.44, 0.88, '#e2b13c', s * 0.5, -0.02, 0.0);
    }, chestMat);
    this.lid.add(lidMesh);
    this.chest.add(this.lid);
    this.chest.position.y = -1.2;
    this.chest.visible = false;
    this.group.add(this.chest);
    this.ready = false;
    this.opened = false;
    this.anim = -1;
  }
  reveal() {
    this.ready = true;
    this.group.visible = true;
    this.mound.visible = true;
  }
  // État final : coffre ouvert au pied du chêne.
  showOpen() {
    this.ready = true;
    this.opened = true;
    this.group.visible = true;
    this.mound.visible = false;
    this.chest.visible = true;
    this.chest.position.y = 0;
    this.lid.rotation.x = -1.9;
    this.glow.position.y = 1.0;
  }
  dig() {
    if (!this.ready || this.opened || this.anim >= 0) return false;
    this.anim = 0;
    return true;
  }
  near(p) {
    return this.ready && !this.opened && this.anim < 0 && Math.hypot(p.x - DIG.x, p.z - DIG.z) < 2.6;
  }
  reset() {
    this.ready = false;
    this.opened = false;
    this.anim = -1;
    this.group.visible = false;
    this.chest.visible = false;
    this.chest.position.y = -1.2;
    this.lid.rotation.x = 0;
    this.mound.visible = true;
    this.mound.scale.set(1, 1, 1);
  }
  // Retourne 'open' au moment où le coffre s'ouvre.
  update(t, dt) {
    if (!this.group.visible) return null;
    this.glow.material.opacity = 0.55 + Math.sin(t * 3) * 0.2;
    if (this.anim < 0) return null;
    const before = this.anim;
    this.anim += dt;
    const a = this.anim;
    this.mound.scale.set(1 - Math.min(1, a / 1.6) * 0.6, 1 - Math.min(1, a / 1.6) * 0.8, 1 - Math.min(1, a / 1.6) * 0.6);
    if (a > 1.2) {
      this.chest.visible = true;
      this.chest.position.y = Math.min(0, -1.2 + (a - 1.2) * 1.4);
    }
    if (a > 2.3) this.lid.rotation.x = -Math.min(1.9, (a - 2.3) * 2.5);
    this.glow.position.y = 0.6 + Math.max(0, a - 2.3) * 0.5;
    if (a > 3.4) { this.mound.visible = false; this.opened = true; this.anim = -1; }
    if (before < 2.3 && a >= 2.3) return 'open';
    return null;
  }
}
