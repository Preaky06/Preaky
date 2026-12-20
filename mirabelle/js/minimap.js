// Carte dessinée une fois à partir du plan, puis recadrée autour de Tibo.
import {
  WORLD, ROADS, ROAD_W, PATHS, PLAZA, CULDESAC, STREAM, ZONES, POND, LAKE, PAVED, FIELDS, RAIL, ROUNDABOUTS, BUS_STOPS, OLD_OAK,
} from './layout.js';
import { forestDensity, pondDp, lakeDp, streamDist, coreMask, ROUTES } from './terrain.js';
import { FONT } from './signs.js';

const PX = 1.5; // pixels par mètre
const H = WORLD.size / 2;
const toPx = (v) => (v + H) * PX;
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const BIG = new Set(['gare', 'station', 'arcades', 'tours', 'coquelicots', 'ferme', 'lac', 'foret']);

export class MiniMap {
  // extras : emprises des bâtiments visitables [{ x, z, w, d, ry }]
  constructor(col, extras = []) {
    const size = Math.round(WORLD.size * PX);
    this.img = document.createElement('canvas');
    this.img.width = this.img.height = size;
    const g = this.img.getContext('2d');
    // fond : prés, forêts, eau (4 m par pixel, lissé à l'agrandissement)
    const STEP = 4, n = WORLD.size / STEP;
    const low = document.createElement('canvas');
    low.width = low.height = n;
    const lg = low.getContext('2d');
    const id = lg.createImageData(n, n);
    const C = {
      edge: hex('#3f6f35'), deep: hex('#4f9a42'), wood: hex('#5e9a42'), grove: hex('#79ad4b'),
      core: hex('#a9cf6a'), meadow: hex('#97c35b'), water: hex('#5fb6d0'), stream: hex('#6cc0d6'),
    };
    for (let iz = 0; iz < n; iz++)
      for (let ix = 0; ix < n; ix++) {
        const wx = ix * STEP - H + STEP / 2, wz = iz * STEP - H + STEP / 2;
        const r = Math.hypot(wx, wz);
        let c;
        if (pondDp(wx, wz) < 0.97 || lakeDp(wx, wz) < 0.98) c = C.water;
        else if (streamDist(wx, wz) < 2.4) c = C.stream;
        else if (r > WORLD.radius) c = C.edge;
        else {
          const f = forestDensity(wx, wz);
          c = f > 0.75 ? C.deep : f > 0.55 ? C.wood : f > 0.3 ? C.grove : coreMask(wx, wz) > 0.5 ? C.core : C.meadow;
        }
        const o = (iz * n + ix) * 4;
        id.data[o] = c[0]; id.data[o + 1] = c[1]; id.data[o + 2] = c[2]; id.data[o + 3] = 255;
      }
    lg.putImageData(id, 0, 0);
    g.imageSmoothingEnabled = true;
    g.drawImage(low, 0, 0, size, size);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // champs et parkings
    for (const [x0, z0, x1, z1, kind] of FIELDS) {
      g.fillStyle = kind === 'wheat' ? '#e2c35a' : '#a77a4f';
      g.fillRect(toPx(x0), toPx(z0), (x1 - x0) * PX, (z1 - z0) * PX);
      g.strokeStyle = kind === 'wheat' ? '#c9a540' : kind === 'sunflower' ? '#f2c94c' : '#6f9a45';
      g.lineWidth = 2;
      for (let x = x0 + 3; x < x1; x += 5) { g.beginPath(); g.moveTo(toPx(x), toPx(z0) + 2); g.lineTo(toPx(x), toPx(z1) - 2); g.stroke(); }
    }
    g.fillStyle = '#8c9096';
    for (const [x0, z0, x1, z1] of PAVED) g.fillRect(toPx(x0), toPx(z0), (x1 - x0) * PX, (z1 - z0) * PX);
    // chemins
    g.strokeStyle = '#d8b57e';
    for (const p of PATHS) {
      g.lineWidth = p.w * PX + 1;
      g.beginPath();
      p.pts.forEach(([x, z], i) => (i ? g.lineTo(toPx(x), toPx(z)) : g.moveTo(toPx(x), toPx(z))));
      g.stroke();
    }
    g.beginPath();
    g.arc(toPx(POND.x), toPx(POND.z), 22 * PX, 0, Math.PI * 2);
    g.lineWidth = 2.6 * PX;
    g.strokeStyle = '#eadcb8';
    g.stroke();
    // voie ferrée
    g.strokeStyle = '#6b5a4a';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(toPx(RAIL.x0), toPx(RAIL.z)); g.lineTo(toPx(RAIL.x1), toPx(RAIL.z)); g.stroke();
    g.strokeStyle = '#efe6d2';
    g.lineWidth = 2;
    g.setLineDash([3, 5]);
    g.beginPath(); g.moveTo(toPx(RAIL.x0), toPx(RAIL.z)); g.lineTo(toPx(RAIL.x1), toPx(RAIL.z)); g.stroke();
    g.setLineDash([]);
    // routes
    for (const [extra, c] of [[8, '#e8e1d2'], [0, '#6c7077']]) {
      g.strokeStyle = c;
      for (const r of ROADS) {
        g.lineWidth = ROAD_W * PX + extra;
        g.beginPath();
        g.moveTo(toPx(r.a[0]), toPx(r.a[1]));
        g.lineTo(toPx(r.b[0]), toPx(r.b[1]));
        g.stroke();
      }
      for (const r of ROUTES) {
        g.lineWidth = r.w * PX + extra;
        g.beginPath();
        r.pts.forEach(([x, z], i) => (i ? g.lineTo(toPx(x), toPx(z)) : g.moveTo(toPx(x), toPx(z))));
        g.stroke();
      }
      g.fillStyle = c;
      for (const rb of ROUNDABOUTS) { g.beginPath(); g.arc(toPx(rb.x), toPx(rb.z), rb.r * PX + extra / 2, 0, Math.PI * 2); g.fill(); }
    }
    g.fillStyle = '#e3dac7';
    g.beginPath(); g.arc(toPx(PLAZA.x), toPx(PLAZA.z), PLAZA.r * PX, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6c7077';
    g.beginPath(); g.arc(toPx(CULDESAC.x), toPx(CULDESAC.z), CULDESAC.r * PX, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5fb6d0';
    g.beginPath(); g.arc(toPx(0), toPx(0), 3.2 * PX, 0, Math.PI * 2); g.fill();
    // bâtiments
    const rect = (x, z, hw, hd, cos, sin, fill) => {
      g.save();
      g.setTransform(cos, -sin, sin, cos, toPx(x), toPx(z));
      g.fillStyle = fill;
      g.strokeStyle = '#7a4a26';
      g.lineWidth = 1.5;
      g.fillRect(-hw * PX, -hd * PX, hw * 2 * PX, hd * 2 * PX);
      g.strokeRect(-hw * PX, -hd * PX, hw * 2 * PX, hd * 2 * PX);
      g.restore();
    };
    for (const c of col.all) {
      if (c.t !== 'b' || c.y1 - c.y0 < 3.2 || c.hw * c.hd < 2) continue;
      rect(c.x, c.z, c.hw, c.hd, c.cos, c.sin, '#f3e2bd');
    }
    for (const e of extras) rect(e.x, e.z, e.w / 2, e.d / 2, Math.cos(e.ry), Math.sin(e.ry), '#ffd9a0');
    for (const c of col.all) {
      if (c.t !== 'c' || c.r < 2.5) continue;
      g.fillStyle = '#f3e2bd';
      g.strokeStyle = '#7a4a26';
      g.beginPath(); g.arc(toPx(c.x), toPx(c.z), c.r * PX, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    this.size = size;
    this.treasure = false;
  }
  arrow(g, x, y, facing, s) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI - facing);
    g.beginPath();
    g.moveTo(0, -s);
    g.lineTo(s * 0.75, s * 0.8);
    g.lineTo(0, s * 0.4);
    g.lineTo(-s * 0.75, s * 0.8);
    g.closePath();
    g.fillStyle = '#f08a24';
    g.strokeStyle = '#3a1d0c';
    g.lineWidth = s * 0.25;
    g.fill();
    g.stroke();
    g.restore();
  }
  cross(g, x, y, s) {
    g.save();
    g.lineCap = 'round';
    for (const [w, c] of [[s * 0.55, '#fff6e3'], [s * 0.32, '#d62828']]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y + s); g.moveTo(x + s, y - s); g.lineTo(x - s, y + s); g.stroke();
    }
    g.restore();
  }
  drawMini(cv, player) {
    const g = cv.getContext('2d');
    const W = cv.width, R = 52 * PX;
    const px = toPx(player.pos.x), py = toPx(player.pos.z);
    g.save();
    g.clearRect(0, 0, W, W);
    g.beginPath();
    g.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#3f6f35';
    g.fillRect(0, 0, W, W);
    g.drawImage(this.img, px - R, py - R, R * 2, R * 2, 0, 0, W, W);
    if (this.treasure) {
      const k = W / (R * 2);
      const x = (toPx(OLD_OAK.x + 5) - px) * k + W / 2, y = (toPx(OLD_OAK.z + 3) - py) * k + W / 2;
      if (Math.hypot(x - W / 2, y - W / 2) < W / 2 - 10) this.cross(g, x, y, 12);
    }
    this.arrow(g, W / 2, W / 2, player.facing, 16);
    g.restore();
    g.fillStyle = '#3a1d0c';
    g.font = `22px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('N', W / 2, 26);
  }
  drawBig(cv, player, visited = {}) {
    const g = cv.getContext('2d');
    const W = cv.width;
    const span = (WORLD.radius * 2 + 40) * PX, o = (this.size - span) / 2;
    g.fillStyle = '#3f6f35';
    g.fillRect(0, 0, W, W);
    g.drawImage(this.img, o, o, span, span, 0, 0, W, W);
    const k = W / span;
    const m = (v) => (toPx(v) - o) * k;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // arrêts de bus
    for (const b of BUS_STOPS) {
      const x = m(b.x), y = m(b.z);
      g.fillStyle = visited[b.zone] ? '#3c86c6' : '#8a96a3';
      g.strokeStyle = '#fff6e3';
      g.lineWidth = 2.5;
      g.beginPath(); g.rect(x - 9, y - 9, 18, 18); g.fill(); g.stroke();
      g.fillStyle = '#fff';
      g.font = 'bold 12px system-ui';
      g.fillText('B', x, y + 1);
    }
    const label = (text, x, y, sizePx) => {
      g.font = `${sizePx}px ${FONT}`;
      const half = g.measureText(text).width / 2 + 8;
      const px = Math.min(W - half, Math.max(half, x));
      g.lineWidth = sizePx * 0.28;
      g.strokeStyle = '#3a1d0c';
      g.fillStyle = '#fff6e3';
      g.strokeText(text, px, y);
      g.fillText(text, px, y);
    };
    const big = W > 600 ? 21 : 16, small = W > 600 ? 12 : 10;
    for (const z of ZONES) {
      if (!['place', 'chapelle', 'moulin', 'stade', 'bois', 'parc', 'ecole'].includes(z.id)) continue;
      const x = z.rect ? (z.rect[0] + z.rect[2]) / 2 : z.x;
      const y = z.rect ? (z.rect[1] + z.rect[3]) / 2 : z.z;
      label(z.name, m(x), m(y) + (z.id === 'place' ? 14 : 0), small);
    }
    label('Village de Mirabelle', m(-10), m(-30), Math.round(big * 0.85));
    for (const z of ZONES) {
      if (!BIG.has(z.id)) continue;
      const x = z.rect ? (z.rect[0] + z.rect[2]) / 2 : z.x;
      const y = z.rect ? (z.rect[1] + z.rect[3]) / 2 : z.z;
      label(z.name, m(x), m(y) + (z.id === 'lac' ? -34 : z.id === 'foret' ? -40 : 0), big);
    }
    if (this.treasure) this.cross(g, m(OLD_OAK.x + 5), m(OLD_OAK.z + 3), 14);
    this.arrow(g, m(player.pos.x), m(player.pos.z), player.facing, 13);
  }
}
export { STREAM, LAKE };
