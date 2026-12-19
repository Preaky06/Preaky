// Plan de Mirabelle : toutes les coordonnées sont en mètres.
// x vers l'est, z vers le sud. La place du village est en (0, 0).

export const WORLD = { size: 450, cells: 150, radius: 182 };
export const WATER_Y = -1.05;
export const POND = { x: 12, z: 80, r: 15 };

// Routes goudronnées (largeur 7 m)
export const ROAD_W = 7;
export const ROADS = [
  { name: 'Rue des Lilas', a: [-140, 0], b: [-16, 0] },
  { name: 'La Grand-Rue', a: [16, 0], b: [128, 0] },
  { name: "Avenue de l'École", a: [0, -16], b: [0, -60] },
  { name: 'Allée du Parc', a: [0, 16], b: [0, 54] },
];
export const CULDESAC = { x: -140, z: 0, r: 10.5 };
export const PLAZA = { x: 0, z: 0, r: 17 };

// Chemins de terre
export const PATHS = [
  { w: 2.8, pts: [[-131, -8], [-132, -32], [-121, -58], [-107, -78]] },
  { w: 2.8, pts: [[16, -62], [40, -72], [66, -86], [90, -98], [103, -107]] },
  { w: 2.8, pts: [[-122, 8], [-126, 36], [-113, 64], [-103, 80]] },
  { w: 2.8, pts: [[24, 62], [52, 74], [80, 78]] },
  { w: 2.4, pts: [[128, 0], [142, -4], [153, -9]] },
];

// Ruisseau du bois
export const STREAM = [[48, -200], [60, -150], [72, -116], [79, -92], [94, -74], [122, -63], [150, -57], [200, -50]];
export const BRIDGE = { x: 78.5, z: -91.4 };

// Le coeur du village est plat.
export const CORE_RECTS = [
  [-168, -34, 132, 34],
  [-42, -108, 42, -34],
  [-14, 0, 14, 56],
];
export const CORE_CIRCLES = [[10, 76, 40]];

// Terrassements locaux : { x, z, r, f (fondu), h (hauteur imposée ou null = hauteur naturelle du centre) }
export const PADS = [
  { x: -100, z: -98, r: 20, f: 12, h: null },
  { x: -100, z: 94, r: 9, f: 8, h: null },
  { x: 102, z: 84, r: 29, f: 12, h: 0.4 },
  { x: 158, z: -10, r: 6, f: 7, h: null },
  { x: -86, z: 101, r: 10, f: 6, h: null },
];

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

export const SPAWN = { x: -147, z: 0.5, facing: Math.PI / 2 };
// Accueil : Tibo sur le ponton du belvédère, face à la ville en contrebas.
export const TITLE_SPOT = { x: 155.4, z: -8.6, facing: -Math.PI / 2 + 0.12 };
