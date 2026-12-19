// Carte dessinée une fois à partir du plan, puis recadrée autour de Tibo.
import { WORLD, ROADS, ROAD_W, PATHS, PLAZA, CULDESAC, STREAM, ZONES, POND } from './layout.js';
import { forestDensity, pondDp, streamDist, coreMask } from './terrain.js';
import { FONT } from './signs.js';

const PX = 2; // pixels par mètre
const H = WORLD.size / 2;
const toPx = (v) => (v + H) * PX;

export class MiniMap {
  constructor(col) {
    const size = WORLD.size * PX;
    this.img = document.createElement('canvas');
    this.img.width = this.img.height = size;
    const g = this.img.getContext('2d');
    // fond : prés, forêts, eau
    const step = 4;
    for (let y = 0; y < size; y += step)
      for (let x = 0; x < size; x += step) {
        const wx = x / PX - H, wz = y / PX - H;
        const r = Math.hypot(wx, wz);
        let c;
        if (pondDp(wx, wz) < 0.97) c = '#5fb6d0';
        else if (streamDist(wx, wz) < 2.4) c = '#6cc0d6';
        else {
          const f = forestDensity(wx, wz);
          if (r > WORLD.radius) c = '#3f6f35';
          else if (f > 0.55) c = '#5e9a42';
          else if (f > 0.3) c = '#79ad4b';
          else c = coreMask(wx, wz) > 0.5 ? '#a9cf6a' : '#97c35b';
        }
        g.fillStyle = c;
        g.fillRect(x, y, step, step);
      }
    g.lineCap = 'round';
    g.lineJoin = 'round';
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
    // routes
    for (const [w, c] of [[ROAD_W * PX + 10, '#e8e1d2'], [ROAD_W * PX, '#6c7077']]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      for (const r of ROADS) {
        g.beginPath();
        g.moveTo(toPx(r.a[0]), toPx(r.a[1]));
        g.lineTo(toPx(r.b[0]), toPx(r.b[1]));
        g.stroke();
      }
    }
    g.fillStyle = '#e3dac7';
    g.beginPath(); g.arc(toPx(PLAZA.x), toPx(PLAZA.z), PLAZA.r * PX, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6c7077';
    g.beginPath(); g.arc(toPx(CULDESAC.x), toPx(CULDESAC.z), CULDESAC.r * PX, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5fb6d0';
    g.beginPath(); g.arc(0 + toPx(0), toPx(0), 3.2 * PX, 0, Math.PI * 2); g.fill();
    // bâtiments
    for (const c of col.all) {
      if (c.t !== 'b' || c.y1 - c.y0 < 3.2 || c.hw * c.hd < 2) continue;
      g.save();
      g.setTransform(c.cos, -c.sin, c.sin, c.cos, toPx(c.x), toPx(c.z));
      g.fillStyle = '#f3e2bd';
      g.strokeStyle = '#7a4a26';
      g.lineWidth = 2;
      g.fillRect(-c.hw * PX, -c.hd * PX, c.hw * 2 * PX, c.hd * 2 * PX);
      g.strokeRect(-c.hw * PX, -c.hd * PX, c.hw * 2 * PX, c.hd * 2 * PX);
      g.restore();
    }
    for (const c of col.all) {
      if (c.t !== 'c' || c.r < 2.5) continue;
      g.fillStyle = '#f3e2bd';
      g.strokeStyle = '#7a4a26';
      g.beginPath(); g.arc(toPx(c.x), toPx(c.z), c.r * PX, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    this.size = size;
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
  drawMini(cv, player, people) {
    const g = cv.getContext('2d');
    const W = cv.width, R = 46 * PX;
    const px = toPx(player.pos.x), py = toPx(player.pos.z);
    g.save();
    g.clearRect(0, 0, W, W);
    g.beginPath();
    g.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#3f6f35';
    g.fillRect(0, 0, W, W);
    g.drawImage(this.img, px - R, py - R, R * 2, R * 2, 0, 0, W, W);
    const k = W / (R * 2);
    for (const n of people) {
      if (!n.mark.visible) continue;
      const x = (toPx(n.d.x) - px) * k + W / 2, y = (toPx(n.d.z) - py) * k + W / 2;
      g.fillStyle = '#ffd84a';
      g.strokeStyle = '#3a1d0c';
      g.lineWidth = 3;
      g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    this.arrow(g, W / 2, W / 2, player.facing, 16);
    g.restore();
    g.fillStyle = '#3a1d0c';
    g.font = `22px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('N', W / 2, 26);
  }
  drawBig(cv, player, people) {
    const g = cv.getContext('2d');
    const W = cv.width;
    // on montre la partie habitée (de -185 à 185 m)
    const span = 370 * PX, o = (this.size - span) / 2;
    g.drawImage(this.img, o, o, span, span, 0, 0, W, W);
    const k = W / span;
    const m = (v) => (toPx(v) - o) * k;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const z of ZONES) {
      const x = z.rect ? (z.rect[0] + z.rect[2]) / 2 : z.x;
      const y = z.rect ? (z.rect[1] + z.rect[3]) / 2 + (z.id === 'ecole' ? 18 : 12) : z.z + (z.id === 'parc' ? 30 : z.id === 'place' ? 24 : z.id === 'chapelle' ? -16 : 0);
      g.font = `${W > 600 ? 24 : 18}px ${FONT}`;
      const half = g.measureText(z.name).width / 2 + 10;
      const px = Math.min(W - half, Math.max(half, m(x)));
      g.lineWidth = 6;
      g.strokeStyle = '#3a1d0c';
      g.fillStyle = '#fff6e3';
      g.strokeText(z.name, px, m(y));
      g.fillText(z.name, px, m(y));
    }
    for (const n of people) {
      if (!n.mark.visible) continue;
      const x = m(n.d.x), y = m(n.d.z);
      g.fillStyle = '#ffd84a'; g.strokeStyle = '#3a1d0c'; g.lineWidth = 3;
      g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#3a1d0c'; g.font = `bold 14px system-ui`; g.fillText('!', x, y + 1);
    }
    this.arrow(g, m(player.pos.x), m(player.pos.z), player.facing, 15);
  }
}
export { STREAM };
