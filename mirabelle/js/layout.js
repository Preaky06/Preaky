// Plan de Mirabelle : toutes les coordonnées sont en mètres.
// x vers l'est, z vers le sud. La place du village est en (0, 0).

export const WORLD = { size: 1200, cells: 400, radius: 520 };
export const WATER_Y = -1.05;
export const POND = { x: 12, z: 80, r: 15 };
export const LAKE = { x: 70, z: 398, r: 58 };

// Routes du vieux village, droites, avec trottoirs (largeur 7 m)
export const ROAD_W = 7;
export const ROADS = [
  { name: 'Rue des Lilas', a: [-140, 0], b: [-16, 0], gaps: [-45] },
  { name: 'La Grand-Rue', a: [16, 0], b: [128, 0] },
  { name: "Avenue de l'École", a: [0, -16], b: [0, -60] },
  { name: 'Allée du Parc', a: [0, 16], b: [0, 54] },
];
export const CULDESAC = { x: -140, z: 0, r: 10.5 };
export const PLAZA = { x: 0, z: 0, r: 17 };

// Routes de campagne : un boulevard qui fait le tour de la ville et des
// routes qui rejoignent les quartiers. Elles suivent le relief.
const RING = [
  [-60, -252], [90, -256], [230, -170], [262, -30], [250, 110], [170, 240],
  [40, 285], [-110, 265], [-235, 170], [-265, 30], [-246, -110], [-170, -215],
];
export const HIGHWAYS = [
  { name: 'Boulevard des Quatre-Vents', w: 7.5, pts: RING, closed: true },
  { name: 'Route de la Gare', w: 7, pts: [[-45, -3.4], [-46, -60], [-50, -140], [-57, -210], [-60, -252]] },
  { name: 'Route du Lac', w: 7, pts: [[-45, 3.4], [-47, 70], [-46, 150], [-38, 230], [-30, 276]] },
  { name: 'Route des Arcades', w: 7, pts: [[127, 0], [142, 18], [170, 32], [215, 38], [256, 40]] },
  { name: 'Chemin de la Plage', w: 6, pts: [[40, 285], [43, 305], [46, 318]] },
  { name: 'Chemin de la Ferme', w: 6, pts: [[-265, 34], [-300, 38], [-342, 42]] },
  { name: 'Rue des Coquelicots', w: 6.5, pts: [[-235, 170], [-290, 197], [-344, 224]] },
  { name: 'Avenue de la Gare', w: 7, pts: [[16, -254], [16, -266]] },
  { name: 'Allée des Tours', w: 6.5, pts: [[230, -170], [262, -186]] },
  { name: 'Entrée des Arcades', w: 7, pts: [[256, 40], [270, 40]] },
];
// Voie ferrée (aplanie comme une route, mais dessinée à part)
export const RAIL = { z: -318.5, x0: -190, x1: 262 };
// Rond-point au bout de la rue des Coquelicots
export const ROUNDABOUTS = [{ x: -352, z: 228, r: 9 }];

// Surfaces goudronnées ou pavées (pas d'herbe ni d'arbres) [x0, z0, x1, z1]
export const PAVED = [
  [-18, -290, 50, -262],      // parvis de la gare
  [-238, -140, -194, -98],    // station-service
  [270, 8, 340, 72],          // parking des Arcades
  [244, -214, 276, -160],     // parking des Tours
  [26, 308, 66, 326],         // parking de la plage
];

// Champs de la ferme [x0, z0, x1, z1, type]
export const FIELDS = [
  [-450, 62, -398, 118, 'wheat'],
  [-372, 90, -330, 126, 'cabbage'],
  [-452, -42, -408, 4, 'sunflower'],
  [-320, 70, -292, 120, 'wheat'],
];

// Ruisseau du bois
export const STREAM = [[48, -200], [60, -150], [72, -116], [79, -92], [94, -74], [122, -63], [150, -57], [200, -50]];
export const BRIDGE = { x: 78.5, z: -91.4 };

// Chemins de terre
export const PATHS = [
  { w: 2.8, pts: [[-131, -8], [-132, -32], [-121, -58], [-107, -78]] },
  { w: 2.8, pts: [[16, -62], [40, -72], [66, -86], [90, -98], [103, -107]] },
  { w: 2.8, pts: [[-122, 8], [-126, 36], [-113, 64], [-103, 80]] },
  { w: 2.8, pts: [[24, 62], [52, 74], [80, 78]] },
  { w: 2.4, pts: [[131, -4], [142, -5], [153, -9]] },
  // sentiers de la Grande Forêt
  { w: 2.8, pts: [[-176, -212], [-214, -236], [-256, -252], [-298, -268], [-332, -284]] },
  { w: 2.4, pts: [[-298, -268], [-300, -300], [-298, -336], [-300, -352]] },
  { w: 2.4, pts: [[-356, -296], [-388, -260], [-408, -214], [-398, -170], [-360, -140], [-300, -150], [-256, -252]] },
  // tour du lac
  { w: 2.6, pts: [[46, 326], [80, 330], [112, 340], [134, 362], [146, 392]] },
  { w: 2.6, pts: [[46, 326], [18, 340], [2, 362]] },
  // sentier des coquelicots vers le lac
  { w: 2.4, pts: [[-344, 236], [-300, 290], [-220, 330], [-120, 345], [-20, 352], [2, 362]] },
];

// Le coeur du village et les quartiers sont plats.
export const CORE_RECTS = [
  [-168, -34, 132, 34],
  [-42, -108, 42, -34],
  [-14, 0, 14, 56],
  [-60, -338, 190, -260],   // gare
  [-246, -150, -186, -92],  // station-service
  [262, -18, 384, 96],      // Arcades
  [240, -254, 364, -132],   // Tours
  [-372, 150, -236, 262],   // Coquelicots
  [-412, -4, -338, 84],     // ferme
  [18, 300, 72, 330],       // parking de la plage
];
export const CORE_CIRCLES = [[10, 76, 40]];

// Terrassements locaux : { x, z, r, f (fondu), h (hauteur imposée ou null = hauteur naturelle du centre) }
export const PADS = [
  { x: -100, z: -98, r: 20, f: 12, h: null },
  { x: -100, z: 94, r: 9, f: 8, h: null },
  { x: 102, z: 84, r: 29, f: 12, h: 0.4 },
  { x: 158, z: -10, r: 6, f: 7, h: null },
  { x: -86, z: 101, r: 10, f: 6, h: null },
  { x: LAKE.x, z: LAKE.z, r: 92, f: 26, h: 0 },
  { x: -345, z: -290, r: 20, f: 12, h: null }, // clairière du Vieux Chêne
  { x: -300, z: -356, r: 11, f: 8, h: null },  // cabane du garde
];

// Collines de la campagne [x, z, rayon, hauteur]
export const HILLS = [
  [-150, -405, 45, 10], [232, 335, 55, 8], [410, -110, 40, 7], [-430, -120, 45, 10],
  [-200, 385, 50, 9], [335, -340, 45, 8], [180, 160, 30, 4], [-170, 90, 28, 3],
];

export const FOREST = { x: -330, z: -285, r: 150 };
export const OLD_OAK = { x: -345, z: -290 };

export const ZONES = [
  { id: 'maison', name: 'La maison de Tibo', x: -153, z: 0, r: 15 },
  { id: 'place', name: 'Place des Tilleuls', x: 0, z: 0, r: 22 },
  { id: 'parc', name: "Parc de l'Étang", x: 10, z: 76, r: 36 },
  { id: 'chapelle', name: 'La chapelle du Bois', x: -100, z: -96, r: 32 },
  { id: 'moulin', name: 'Colline du Moulin', x: -98, z: 94, r: 34 },
  { id: 'stade', name: 'Stade municipal', x: 102, z: 84, r: 34 },
  { id: 'belvedere', name: 'Le Belvédère', x: 157, z: -9, r: 17 },
  { id: 'bois', name: 'Bois des Murmures', x: 100, z: -106, r: 60 },
  { id: 'ecole', name: 'École des Mirabelles', rect: [-42, -110, 42, -40] },
  { id: 'lilas', name: 'Rue des Lilas', rect: [-140, -34, -17, 34] },
  { id: 'grandrue', name: 'La Grand-Rue', rect: [17, -34, 132, 34] },
  { id: 'gare', name: 'La Gare', rect: [-72, -345, 196, -258] },
  { id: 'station', name: 'Station-service du Carrefour', rect: [-252, -154, -184, -88] },
  { id: 'arcades', name: 'Les Arcades', rect: [258, -22, 390, 100] },
  { id: 'tours', name: 'Résidence des Tours', rect: [238, -258, 368, -128] },
  { id: 'coquelicots', name: 'Quartier des Coquelicots', x: -300, z: 205, r: 78 },
  { id: 'ferme', name: 'La Ferme des Prés', x: -385, z: 45, r: 88 },
  { id: 'lac', name: 'Lac des Saules', x: 72, z: 385, r: 108 },
  { id: 'foret', name: 'La Grande Forêt', x: FOREST.x, z: FOREST.z, r: FOREST.r },
];
export const DEFAULT_ZONE = { id: 'pres', name: 'Les prés de Mirabelle' };

export function zoneAt(x, z) {
  for (const zn of ZONES) {
    if (zn.rect) {
      const [x0, z0, x1, z1] = zn.rect;
      if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return zn;
    } else if (Math.hypot(x - zn.x, z - zn.z) < zn.r) return zn;
  }
  return DEFAULT_ZONE;
}

// Arrêts de bus : on peut voyager vers tous les quartiers déjà visités.
export const BUS_STOPS = [
  { id: 'grandrue', name: 'Grand-Rue', zone: 'grandrue', x: 64, z: 9.2, ry: Math.PI, out: [64, 6] },
  { id: 'gare', name: 'La Gare', zone: 'gare', x: 4, z: -262, ry: Math.PI, out: [4, -259.5] },
  { id: 'station', name: 'Station-service', zone: 'station', x: -238, z: -88, ry: -1.706, out: [-241, -88.4] },
  { id: 'arcades', name: 'Les Arcades', zone: 'arcades', x: 266, z: 80, ry: -Math.PI / 2, out: [263, 80] },
  { id: 'tours', name: 'Résidence des Tours', zone: 'tours', x: 247, z: -150, ry: -Math.PI / 2, out: [244, -150] },
  { id: 'coquelicots', name: 'Les Coquelicots', zone: 'coquelicots', x: -246, z: 186, ry: -2.68, out: [-247.3, 183.3] },
  { id: 'ferme', name: 'La Ferme des Prés', zone: 'ferme', x: -300, z: 46, ry: Math.PI, out: [-300, 43] },
  { id: 'lac', name: 'Lac des Saules', zone: 'lac', x: 32, z: 304, ry: Math.PI / 2, out: [35, 304] },
];

export const SPAWN = { x: -147, z: 0.5, facing: Math.PI / 2 };
// Accueil : Tibo sur le ponton du belvédère, face à la ville en contrebas.
export const TITLE_SPOT = { x: 155.4, z: -8.6, facing: -Math.PI / 2 + 0.12 };
