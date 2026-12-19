// Les 16 trésors cachés de Mirabelle : modèle 3D, texte, indice, emplacement.
import * as THREE from 'three';
import { buildMesh, G } from './kit.js';
import { groundAt } from './terrain.js';
import { WATER_Y } from './layout.js';
import { toWorld } from './props.js';
import { CHAR_MAT } from './characters.js';

const MAT = CHAR_MAT;

function starShape(r1, r2, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? r2 : r1;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  return s;
}
const starGeo = () => new THREE.ExtrudeGeometry(starShape(1, 0.45), { depth: 0.35, bevelEnabled: false }).translate(0, 0, -0.175);
const bellGeo = () => new THREE.LatheGeometry([
  new THREE.Vector2(0, 0.62), new THREE.Vector2(0.14, 0.6), new THREE.Vector2(0.2, 0.5), new THREE.Vector2(0.22, 0.32),
  new THREE.Vector2(0.27, 0.16), new THREE.Vector2(0.34, 0.06), new THREE.Vector2(0.33, 0.02), new THREE.Vector2(0, 0.04),
], 12);
const cupGeo = () => new THREE.LatheGeometry([
  new THREE.Vector2(0, 0.28), new THREE.Vector2(0.06, 0.28), new THREE.Vector2(0.05, 0.36), new THREE.Vector2(0.1, 0.42),
  new THREE.Vector2(0.2, 0.52), new THREE.Vector2(0.23, 0.7), new THREE.Vector2(0.24, 0.78), new THREE.Vector2(0.2, 0.78), new THREE.Vector2(0, 0.6),
], 14);

export const ITEMS = [
  {
    id: 'lettre', name: 'La lettre mystère', zone: 'La maison de Tibo',
    desc: '« Seize trésors se cachent dans Mirabelle. Trouve-les tous et remplis ton sac. » Pas de signature, juste un petit dessin de pompon.',
    hint: 'Regarde près de la boîte aux lettres, devant chez toi.',
    model: (k) => {
      k.box(0.62, 0.42, 0.05, '#f7efdc', 0, 0, 0);
      k.box(0.4, 0.025, 0.02, '#c9b58f', -0.14, 0.3, 0.03, 0, 0, -0.55);
      k.box(0.4, 0.025, 0.02, '#c9b58f', 0.14, 0.3, 0.03, 0, 0, 0.55);
      k.part(G.cyl(1, 1, 10), '#d24b3e', 0, 0.19, 0.02, 0.07, 0.04, 0.07, Math.PI / 2, 0, 0);
    },
  },
  {
    id: 'robot', name: 'Bip, le robot en carton', zone: 'Rue des Lilas',
    desc: 'Fabriqué avec deux boîtes de céréales et des bouchons de bouteille. Il ne fait rien, mais il le fait très bien.',
    hint: 'Quelqu\'un de la rue des Lilas bricole dans sa cabane de jardin.',
    model: (k) => {
      for (const s of [-1, 1]) k.box(0.1, 0.18, 0.1, '#b58a55', s * 0.09, 0, 0);
      k.box(0.36, 0.34, 0.26, '#c79a62', 0, 0.17, 0);
      k.box(0.28, 0.22, 0.22, '#d4a86e', 0, 0.52, 0);
      for (const s of [-1, 1]) {
        k.box(0.08, 0.26, 0.08, '#b58a55', s * 0.23, 0.22, 0, 0, 0, s * 0.3);
        k.sph(0.035, 0.035, 0.02, '#1d1a1a', s * 0.07, 0.65, 0.115, 6, 4);
      }
      k.box(0.12, 0.025, 0.02, '#1d1a1a', 0, 0.57, 0.115);
      k.cyl(0.012, 0.14, '#555', 0, 0.74, 0, 4);
      k.sph(0.035, 0.035, 0.035, '#e0453a', 0, 0.89, 0, 6, 4);
      for (const [x, c] of [[-0.08, '#e0453a'], [0, '#3c86c6'], [0.08, '#f2c033']]) k.part(G.cyl(1, 1, 8), c, x, 0.32, 0.13, 0.03, 0.02, 0.03, Math.PI / 2, 0, 0);
    },
  },
  {
    id: 'bille', name: 'La bille galaxie', zone: 'Place des Tilleuls',
    desc: 'Une bille bleue pleine d\'étoiles. On dit qu\'elle exauce les vœux de ceux qui osent sauter dans la fontaine.',
    hint: 'Les billes finissent toujours au fond de l\'eau… et la fontaine de la place n\'est pas profonde.',
    model: (k) => {
      k.ico(0.24, 0.24, 0.24, '#2f5fd0', 0, 0.24, 0, 2);
      k.part(G.torus(1, 0.16, 5, 16), '#8a4fe0', 0, 0.24, 0, 0.205, 0.205, 0.205, 0.6, 0, 0.3);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, b = Math.sin(i * 1.7) * 1.2;
        k.ico(0.022, 0.022, 0.022, '#ffffff', Math.cos(a) * Math.cos(b) * 0.24, 0.24 + Math.sin(b) * 0.24, Math.sin(a) * Math.cos(b) * 0.24, 0);
      }
    },
  },
  {
    id: 'pizza', name: 'La part de pizza légendaire', zone: 'La Grand-Rue',
    desc: 'Recette secrète de Paolo : tomate, fromage et un ingrédient qu\'il refuse de nommer. Encore tiède, va savoir comment.',
    hint: 'Paolo a perdu une part. Va voir derrière la pizzeria, près des poubelles.',
    model: (k) => {
      k.push(0, 0.2, 0, 0, -0.5, 0);
      k.part(G.prism(), '#f6c445', 0, 0, -0.3, 0.55, 0.65, 0.07, Math.PI / 2, 0, 0);
      k.part(G.cyl(1, 1, 8), '#d08a3c', -0.3, 0, -0.3, 0.065, 0.6, 0.065, 0, 0, -Math.PI / 2);
      for (const [x, z] of [[-0.1, -0.15], [0.1, -0.12], [0, 0.08]]) k.part(G.cyl(1, 1, 8), '#c0392b', x, 0.03, z, 0.065, 0.02, 0.065);
      k.pop();
    },
  },
  {
    id: 'plume', name: 'La plume du pigeon voyageur', zone: 'La Grand-Rue',
    desc: 'Elle vient du pigeon qui fait la tournée des toits de la Grand-Rue. Il l\'a perdue en se posant sur l\'abribus.',
    hint: 'Les caisses de livraison près de l\'abribus forment un drôle d\'escalier…',
    model: (k) => {
      k.push(0, 0.3, 0, 0, 0, 0.5);
      k.ico(0.09, 0.025, 0.36, '#8fa8c0', 0, 0, 0.04, 1);
      k.ico(0.07, 0.026, 0.12, '#5d7a96', 0, 0.002, 0.3, 1);
      k.part(G.cyl(1, 1, 5), '#f4f1ea', 0, 0, -0.42, 0.012, 0.78, 0.012, Math.PI / 2, 0, 0);
      k.pop();
    },
  },
  {
    id: 'yoyo', name: 'Le yo-yo fusée', zone: 'École des Mirabelles',
    desc: 'Rouge, rapide, et perdu pendant la récré de mardi. Il a fini sous le toboggan, comme tout ce qu\'on perd à l\'école.',
    hint: 'Tout ce qu\'on perd dans la cour finit sous le toboggan.',
    model: (k) => {
      k.push(0, 0.22, 0, 0, Math.PI / 2, 0);
      k.cyl(0.2, 0.08, '#e0453a', 0, 0.025, 0, 14);
      k.cyl(0.2, 0.08, '#e0453a', 0, -0.105, 0, 14);
      k.cyl(0.21, 0.02, '#ffffff', 0, 0.07, 0, 14);
      k.cyl(0.21, 0.02, '#ffffff', 0, -0.11, 0, 14);
      k.cyl(0.04, 0.05, '#f2c033', 0, -0.025, 0, 8);
      k.pop();
      k.cyl(0.008, 0.4, '#f4f1ea', 0, 0.22, 0, 4);
    },
  },
  {
    id: 'canard', name: 'Capitaine Coin-Coin', zone: "Parc de l'Étang",
    desc: 'Un canard en plastique avec une casquette de capitaine. Les vrais canards de l\'étang le considèrent comme leur chef.',
    hint: 'Il flotte au bout du ponton de l\'étang.',
    model: (k) => {
      k.ico(0.26, 0.2, 0.3, '#ffd23f', 0, 0.18, 0, 1);
      k.ico(0.16, 0.16, 0.16, '#ffd23f', 0, 0.44, 0.13, 1);
      k.box(0.12, 0.05, 0.14, '#f08a24', 0, 0.39, 0.29);
      for (const s of [-1, 1]) k.sph(0.025, 0.03, 0.02, '#111', s * 0.08, 0.48, 0.27, 5, 4);
      k.cyl(0.13, 0.09, '#1f3d5a', 0, 0.56, 0.12, 10);
      k.cyl(0.14, 0.03, '#ffffff', 0, 0.64, 0.12, 10);
      k.box(0.2, 0.02, 0.12, '#111', 0, 0.56, 0.24);
    },
  },
  {
    id: 'glace', name: 'Le cornet qui ne fond jamais', zone: "Parc de l'Étang",
    desc: 'Trois boules : fraise, vanille, menthe. Il est là depuis l\'été dernier et il n\'a pas coulé d\'une goutte.',
    hint: 'Quelqu\'un l\'a oublié sur un banc, à côté du chariot de glaces.',
    model: (k) => {
      k.part(G.cone(8), '#d9a35b', 0, 0.42, 0, 0.13, 0.42, 0.13, Math.PI, 0, 0);
      k.ico(0.15, 0.13, 0.15, '#ef8fb1', 0, 0.5, 0, 1);
      k.ico(0.14, 0.12, 0.14, '#fff3d6', 0.02, 0.66, 0, 1);
      k.ico(0.12, 0.11, 0.12, '#8fe0c0', -0.01, 0.8, 0, 1);
      k.sph(0.04, 0.04, 0.04, '#d4232f', 0, 0.92, 0, 6, 4);
    },
  },
  {
    id: 'cloche', name: "La clochette d'argent", zone: 'La chapelle du bois',
    desc: 'Elle est tombée du clocher il y a très longtemps. Quand on la secoue, la grande cloche lui répond.',
    hint: 'Fais le tour de la chapelle du bois : elle s\'est cachée derrière.',
    model: (k) => {
      k.geo(G.geo('bell', bellGeo), '#d9dde3', 0, 0.04, 0, 1);
      k.sph(0.06, 0.06, 0.06, '#9aa0a8', 0, 0.06, 0, 6, 4);
      k.cyl(0.04, 0.2, '#8a5a3b', 0, 0.64, 0, 6);
      k.sph(0.07, 0.07, 0.07, '#8a5a3b', 0, 0.86, 0, 6, 4);
    },
  },
  {
    id: 'pommepin', name: 'La pomme de pin dorée', zone: 'Bois des Murmures',
    desc: 'Le plus vieil arbre du bois n\'en fait qu\'une tous les cent ans. Elle brille un peu dans le noir.',
    hint: 'Le plus vieil arbre du Bois des Murmures garde un trésor entre ses racines.',
    model: (k) => {
      k.ico(0.16, 0.25, 0.16, '#e5b23b', 0, 0.28, 0, 1);
      for (let l = 0; l < 4; l++) {
        const y = 0.12 + l * 0.11, r = [0.12, 0.16, 0.15, 0.1][l];
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + l * 0.45;
          k.part(G.cone(4), '#c99528', Math.cos(a) * r, y, Math.sin(a) * r, 0.06, 0.1, 0.06, 2.4, -a + Math.PI / 2, 0);
        }
      }
      k.cyl(0.025, 0.1, '#6b4a33', 0, 0.52, 0, 5);
    },
  },
  {
    id: 'cle', name: 'La clé rouillée', zone: 'Bois des Murmures',
    desc: 'Une vieille clé trouvée dans le ruisseau. Personne ne sait quelle porte elle ouvre. Pas encore.',
    hint: 'Va voir dans le ruisseau, près du pont de bois.',
    model: (k) => {
      k.push(0, 0.25, 0, 0, 0, 0.3);
      k.part(G.torus(1, 0.28, 5, 12), '#b5652f', -0.24, 0, 0, 0.11, 0.11, 0.11);
      k.cbox(0.38, 0.045, 0.045, '#a65a28', 0.06, 0, 0);
      k.cbox(0.045, 0.12, 0.04, '#a65a28', 0.2, -0.06, 0);
      k.cbox(0.045, 0.08, 0.04, '#a65a28', 0.12, -0.04, 0);
      k.pop();
    },
  },
  {
    id: 'badge', name: 'Le badge des Explorateurs', zone: 'Bois des Murmures',
    desc: 'Réservé aux membres du club. Tu en fais partie maintenant : c\'est écrit dessus.',
    hint: 'Le club a sa cabane tout en haut d\'un arbre, au fond du bois.',
    model: (k) => {
      k.box(0.07, 0.24, 0.02, '#d9534a', -0.07, 0, 0, 0, 0, 0.2);
      k.box(0.07, 0.24, 0.02, '#d9534a', 0.07, 0, 0, 0, 0, -0.2);
      k.part(G.cyl(1, 1, 16), '#2f5d8a', 0, 0.38, -0.02, 0.22, 0.05, 0.22, Math.PI / 2, 0, 0);
      k.part(G.cyl(1, 1, 16), '#e8c34a', 0, 0.38, -0.025, 0.235, 0.04, 0.235, Math.PI / 2, 0, 0);
      k.geo(G.geo('star', starGeo), '#ffd84a', 0, 0.38, 0.05, 0.14);
    },
  },
  {
    id: 'carte', name: 'La moitié de carte au trésor', zone: 'Colline du Moulin',
    desc: 'Un vieux parchemin avec une croix rouge. L\'autre moitié ? Personne ne l\'a jamais trouvée.',
    hint: 'Fernand, le meunier, a vu un papier coincé près de la porte du moulin.',
    model: (k) => {
      k.box(0.55, 0.4, 0.015, '#ecdcae', 0, 0.02, 0, 0, -0.1);
      k.part(G.cyl(1, 1, 8), '#d9c48e', -0.29, 0.44, -0.04, 0.04, 0.58, 0.04, 0, 0, -Math.PI / 2);
      k.cbox(0.13, 0.025, 0.01, '#c0392b', 0.12, 0.17, 0.02, 0, 0, 0.78);
      k.cbox(0.13, 0.025, 0.01, '#c0392b', 0.12, 0.17, 0.02, 0, 0, -0.78);
      for (let i = 0; i < 5; i++) k.cbox(0.035, 0.015, 0.01, '#6b4a33', -0.18 + i * 0.06, 0.26 - i * 0.02, 0.02);
    },
  },
  {
    id: 'escargot', name: "Gaston l'escargot", zone: 'Colline du Moulin',
    desc: 'Le plus rapide des escargots de Mirabelle : deux mètres par jour, les jours de grand vent.',
    hint: 'Il adore les choux du potager, sur la colline du moulin.',
    model: (k) => {
      k.ico(0.3, 0.08, 0.1, '#d8c48f', 0.02, 0.07, 0, 1);
      k.part(G.torus(1, 0.42, 6, 14), '#c7843b', -0.02, 0.24, 0, 0.17, 0.17, 0.2);
      k.part(G.torus(1, 0.42, 6, 12), '#e0a45a', -0.02, 0.24, 0.04, 0.09, 0.09, 0.12);
      k.sph(0.05, 0.05, 0.05, '#c7843b', -0.02, 0.24, 0.07, 6, 4);
      for (const s of [-1, 1]) {
        k.part(G.cyl(1, 1, 4), '#d8c48f', 0.27, 0.1, s * 0.03, 0.015, 0.16, 0.015, 0, 0, -0.4);
        k.sph(0.025, 0.025, 0.025, '#333', 0.33, 0.25, s * 0.03, 5, 4);
      }
    },
  },
  {
    id: 'trophee', name: 'Le mini-trophée', zone: 'Stade municipal',
    desc: 'Gagné par l\'équipe de Mirabelle en finale du tournoi des écoles. Il dort tout en haut des gradins.',
    hint: 'Grimpe tout en haut des gradins du stade.',
    model: (k) => {
      k.box(0.3, 0.12, 0.3, '#5e3d28', 0, 0, 0);
      k.box(0.24, 0.16, 0.24, '#7a5236', 0, 0.12, 0);
      k.geo(G.geo('cup', cupGeo), '#f2c230', 0, 0, 0, 1);
      for (const s of [-1, 1]) k.part(G.torus(1, 0.22, 5, 10, Math.PI), '#f2c230', s * 0.22, 0.62, 0, 0.09, 0.1, 0.09, 0, 0, s * -Math.PI / 2);
    },
  },
  {
    id: 'etoile', name: "L'étoile tombée", zone: 'Le Belvédère',
    desc: 'Une petite étoile filante qui s\'est trompée de chemin. Le soir, elle essaie de remonter.',
    hint: 'Au bout de la Grand-Rue, un sentier grimpe jusqu\'à une longue-vue.',
    glow: true,
    model: (k) => k.geo(G.geo('star', starGeo), '#ffd84a', 0, 0.3, 0, 0.3),
  },
];

// Emplacements dans le monde (calculés une fois la ville construite).
export function itemPlaces(W) {
  const g = (x, z, up = 0) => [x, groundAt(x, z) + up, z];
  const wm = W.windmill;
  const door = toWorld(wm.x, wm.z, wm.ry, 4.3, 0.4);
  const bell = toWorld(-100, -100, -0.25, 0.8, -12.9);
  const [ox, oz] = W.oldTree;
  return {
    lettre: g(-149.6, 5.5, 0.15),
    robot: g(-74, -30.7, 0.2),
    bille: [1.6, 0.55, 1.4],
    pizza: g(33.4, 25.9, 0.1),
    plume: [64, W.shelterTop + 0.05, 9.4],
    yoyo: g(25, -68.1, 0.1),
    canard: [12, WATER_Y + 0.05, 74.3],
    glace: [W.iceBench[0], groundAt(...W.iceBench) + 0.5, W.iceBench[1]],
    cloche: g(bell[0], bell[1], 0.05),
    pommepin: g(ox + Math.cos(0.82) * 2.7, oz + Math.sin(0.82) * 2.7, 0.05),
    cle: g(78.6, -93.4, 0.55),
    badge: [106, W.treehouse.top + 0.05, -114.6],
    carte: g(door[0], door[1], 0.05),
    escargot: g(-82.5, 98.1, 0.1),
    trophee: [102, W.stadium.stand.top + 0.02, W.stadium.stand.z],
    etoile: [W.belvedere.telescope[0] - 1.7, W.belvedere.y + 0.05, W.belvedere.telescope[1] + 0.8],
  };
}

const STAR_MAT = new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#ffb020', emissiveIntensity: 0.9, flatShading: true, roughness: 0.5 });

export function itemMesh(def) {
  const m = buildMesh(def.model, MAT);
  if (def.glow) m.material = STAR_MAT;
  return m;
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
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(64, 14); g.lineTo(64, 114); g.moveTo(14, 64); g.lineTo(114, 64); g.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Treasures {
  constructor(scene, W, found) {
    this.scene = scene;
    this.list = [];
    const places = itemPlaces(W);
    const tex = glowTexture();
    for (const def of ITEMS) {
      const p = places[def.id];
      const group = new THREE.Group();
      group.position.set(p[0], p[1], p[2]);
      const model = itemMesh(def);
      const holder = new THREE.Group();
      holder.add(model);
      holder.position.y = 0.35;
      group.add(holder);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
      glow.scale.setScalar(1.5);
      glow.position.y = 0.6;
      group.add(glow);
      const sparks = [];
      for (let i = 0; i < 5; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        s.scale.setScalar(0.25);
        group.add(s);
        sparks.push(s);
      }
      group.visible = !found[def.id];
      scene.add(group);
      this.list.push({ def, group, holder, glow, sparks, taken: !!found[def.id], anim: 0, phase: Math.random() * 6 });
    }
  }
  reset() {
    for (const it of this.list) {
      it.taken = false;
      it.anim = 0;
      it.group.visible = true;
      it.group.scale.setScalar(1);
    }
  }
  // Retourne l'objet ramassé (ou null).
  update(t, dt, player) {
    let picked = null;
    for (const it of this.list) {
      if (it.taken && it.anim <= 0) continue;
      const g = it.group;
      if (it.taken) {
        it.anim -= dt;
        const k = Math.max(0, it.anim / 0.7);
        it.holder.position.y = 0.35 + (1 - k) * 1.6;
        it.holder.rotation.y += dt * 16;
        g.scale.setScalar(0.3 + k * 0.7);
        it.glow.material.opacity = k;
        if (it.anim <= 0) g.visible = false;
        continue;
      }
      it.holder.rotation.y = t * 1.4 + it.phase;
      it.holder.position.y = 0.38 + Math.sin(t * 2.2 + it.phase) * 0.08;
      it.glow.material.opacity = 0.55 + Math.sin(t * 3 + it.phase) * 0.2;
      it.sparks.forEach((s, i) => {
        const a = t * 1.3 + (i / it.sparks.length) * Math.PI * 2 + it.phase;
        s.position.set(Math.cos(a) * 0.55, 0.3 + ((t * 0.6 + i * 0.37) % 1) * 1.1, Math.sin(a) * 0.55);
        s.material.opacity = 1 - ((t * 0.6 + i * 0.37) % 1);
      });
      const dx = player.pos.x - g.position.x, dz = player.pos.z - g.position.z;
      const dy = player.pos.y + 0.6 - (g.position.y + 0.4);
      if (!picked && dx * dx + dz * dz < 1.35 * 1.35 && Math.abs(dy) < 1.5) {
        it.taken = true;
        it.anim = 0.7;
        picked = it.def;
      }
    }
    return picked;
  }
  nearest(px, pz) {
    let best = null, bd = Infinity;
    for (const it of this.list) {
      if (it.taken) continue;
      const d = Math.hypot(px - it.group.position.x, pz - it.group.position.z);
      if (d < bd) { bd = d; best = it; }
    }
    return best ? { it: best, d: bd } : null;
  }
}

// Vignettes des objets pour le sac à dos (rendu 3D une seule fois).
export function renderThumbnails(size = 192) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch (e) {
    return {};
  }
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7a60', 1.6));
  const d = new THREE.DirectionalLight('#fff4e0', 2.4);
  d.position.set(2, 3, 4);
  scene.add(d);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  const out = {};
  for (const def of ITEMS) {
    const m = itemMesh(def);
    const box = new THREE.Box3().setFromObject(m);
    const c = box.getCenter(new THREE.Vector3());
    const r = box.getSize(new THREE.Vector3()).length() / 2;
    m.position.sub(c);
    const piv = new THREE.Group();
    piv.add(m);
    piv.rotation.y = -0.5;
    piv.rotation.x = 0.15;
    scene.add(piv);
    const dist = r / Math.sin((30 * Math.PI) / 360) * 1.05;
    cam.position.set(0, r * 0.25, dist);
    cam.lookAt(0, 0, 0);
    renderer.setClearColor(0x000000, 0);
    renderer.render(scene, cam);
    out[def.id] = canvas.toDataURL('image/png');
    scene.remove(piv);
  }
  renderer.dispose();
  renderer.forceContextLoss?.();
  return out;
}
