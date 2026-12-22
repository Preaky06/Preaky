// Textures dessinées en canvas : textes imprimés sur la nappe, écrans de téléphone, jetons.
import * as THREE from 'three';
import { clamp, outBack, outCubic, seg } from './util.js';

const tex = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };

/** Lignes de texte centrées → canal alpha. lines : [{ s, px, font, track, gap }] */
export function printTex(lines, W = 2048, pad = 30) {
  const m = document.createElement('canvas').getContext('2d'); let H = pad * 2;
  const L = lines.map((l) => { const o = { font: 'Bebas', px: 400, track: 0, gap: 0, cap: 0.7, ...l }; o.css = `${o.weight || 400} ${o.px}px ${o.font}`; H += o.px * o.cap + o.gap; return o; });
  const cv = document.createElement('canvas'); cv.width = W; cv.height = Math.ceil(H); const x = cv.getContext('2d'); let y = pad;
  for (const l of L) {
    y += l.px * l.cap; x.font = l.css; x.letterSpacing = `${l.track}px`; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#fff';
    const w = x.measureText(l.s).width - l.track, k = l.fit ? Math.min(1, (W - pad * 2) / w) : 1;
    if (l.pill) { const ph = l.px * l.cap + l.pill * 2, pw = w + l.pill * 3.4; x.beginPath(); x.roundRect((W - pw) / 2, y - l.px * l.cap - l.pill, pw, ph, ph / 2); x.fill(); if (l.solid) { y += l.gap; continue; } x.globalCompositeOperation = 'destination-out'; }
    x.save(); x.translate((W - w * k) / 2, y); x.scale(k, 1); x.fillText(l.s, 0, 0); x.restore(); x.globalCompositeOperation = 'source-over'; y += l.gap;
  }
  void m; return tex(cv, false);
}

export function chipTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
  x.fillStyle = '#f4ead2'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#15120e'; x.lineWidth = 7; x.beginPath(); x.arc(128, 128, 96, 0, 7); x.stroke();
  x.strokeStyle = '#d6163a'; x.lineWidth = 27; x.lineCap = 'round'; x.beginPath(); x.moveTo(86, 86); x.lineTo(170, 170); x.moveTo(170, 86); x.lineTo(86, 170); x.stroke();
  return tex(cv);
}

const W = 720, H = 1540, G = '#3DFFA8';
const Q = ['Quelle planète est', 'surnommée « la', 'planète rouge » ?'], A = ['Vénus', 'Mars', 'Jupiter', 'Mercure'];
/** Écran de question du jeu. mode : 'mole' (réponse en vert) ou 'agent' (« ? »). */
export class PhoneScreen {
  constructor(mode) { this.mode = mode; this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; this.x = this.cv.getContext('2d'); this.tex = tex(this.cv); this.last = null; }
  /** t : secondes depuis l'allumage ; hit : secondes depuis la révélation ; alarm : 0..1 */
  draw(t, hit, alarm = 0) {
    const key = [t.toFixed(3), hit.toFixed(3), alarm.toFixed(2)].join(); if (key === this.last) return; this.last = key;
    const x = this.x, mole = this.mode === 'mole', on = clamp(t / 0.15); x.globalAlpha = 1; x.fillStyle = '#05070b'; x.fillRect(0, 0, W, H);
    if (t <= 0) { this.tex.needsUpdate = true; return; }
    x.globalAlpha = on; const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#141d30'); bg.addColorStop(1, '#0a0e17'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    const txt = (s, px, py, size, color, font = 'Space', w = 700, al = 'left') => { x.font = `${w} ${size}px ${font}`; x.fillStyle = color; x.textAlign = al; x.textBaseline = 'alphabetic'; x.fillText(s, px, py); };
    x.fillStyle = '#000'; x.beginPath(); x.roundRect(W / 2 - 95, 34, 190, 52, 26); x.fill();
    txt('21:47', 70, 74, 32, '#ecf1f8'); x.fillStyle = '#ecf1f8'; x.beginPath(); x.roundRect(W - 128, 50, 56, 27, 8); x.fill();
    // barre : catégorie, case RÉPONSE, chrono
    const y0 = 150; x.fillStyle = '#ffb54726'; x.beginPath(); x.roundRect(52, y0, 196, 62, 31); x.fill(); txt('SCIENCES', 150, y0 + 42, 30, '#ffb547', 'Mono', 700, 'center');
    const k = hit > 0 ? outBack(clamp(hit / 0.35)) : 0, known = mole && hit > 0;
    x.fillStyle = known ? '#0f3a2b' : '#1b2436'; x.beginPath(); x.roundRect(272, y0 - 6, 262, 74, 20); x.fill(); x.lineWidth = 4; x.strokeStyle = known ? G : '#33415c'; x.stroke();
    txt('RÉPONSE', 294, y0 + 41, 28, known ? G : '#8a95a9', 'Mono'); txt(known ? 'B' : '?', 492, y0 + 47, 48, known ? G : '#8a95a9', 'Space', 700, 'center');
    const left = clamp(1 - t / 9); x.lineWidth = 9; x.strokeStyle = '#26324a'; x.beginPath(); x.arc(620, y0 + 31, 37, 0, 7); x.stroke(); x.strokeStyle = '#ffb547'; x.beginPath(); x.arc(620, y0 + 31, 37, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); x.stroke(); txt(String(Math.ceil(left * 20)), 620, y0 + 42, 30, '#ecf1f8', 'Mono', 700, 'center');
    // question
    x.fillStyle = '#1b2538'; x.beginPath(); x.roundRect(44, 268, W - 88, 356, 34); x.fill(); txt('QUESTION 3', 84, 334, 28, '#8a95a9', 'Mono');
    Q.forEach((s, i) => { x.globalAlpha = on * clamp((t - 0.05 - i * 0.06) / 0.15); txt(s, 84, 418 + i * 72, 58, '#ecf1f8'); });
    A.forEach((s, i) => {
      const a = outCubic(clamp((t - 0.15 - i * 0.07) / 0.25)); x.globalAlpha = on * a; const y = 672 + i * 178, ok = known && i === 1, dim = known && !ok; const ox = (1 - a) * 90;
      x.save(); x.translate(ox, 0); if (dim) x.globalAlpha *= 1 - 0.62 * clamp(hit / 0.25);
      if (ok) { const s2 = 1 + 0.05 * Math.sin(Math.PI * clamp(hit / 0.3)); x.translate(W / 2, y + 74); x.scale(s2, s2); x.translate(-W / 2, -(y + 74)); x.shadowColor = G; x.shadowBlur = 60 * clamp(k); }
      x.fillStyle = ok ? '#1fce83' : '#141c2b'; x.beginPath(); x.roundRect(44, y, W - 88, 148, 30); x.fill(); x.shadowBlur = 0; x.lineWidth = ok ? 7 : 4; x.strokeStyle = ok ? '#b9ffe0' : '#2f3b52'; x.stroke();
      x.fillStyle = ok ? '#052216' : '#26324a'; x.beginPath(); x.arc(118, y + 74, 38, 0, 7); x.fill(); txt('ABCD'[i], 118, y + 90, 44, ok ? G : '#b8c2d6', 'Bebas', 400, 'center'); txt(s, 184, y + 94, 58, ok ? '#04170f' : '#ecf1f8');
      if (ok) { x.lineWidth = 15; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#04170f'; const c = clamp(hit / 0.3); x.beginPath(); x.moveTo(570, y + 76); x.lineTo(570 + 26 * Math.min(1, c * 2), y + 76 + 26 * Math.min(1, c * 2)); if (c > 0.5) x.lineTo(596 + 48 * (c - 0.5) * 2, y + 102 - 56 * (c - 0.5) * 2); x.stroke(); }
      if (!mole && hit > 0) { const c = outBack(clamp((hit - i * 0.06) / 0.25)); if (c > 0) { x.translate(606, y + 74); x.scale(c, c); txt('?', 0, 26, 78, '#ffb547', 'Bebas', 400, 'center'); } }
      x.restore();
    });
    x.globalAlpha = on; txt(mole ? 'Ne te trahis pas.' : 'Choisis ta réponse.', W / 2, 1440, 34, mole ? G : '#8a95a9', 'Mono', 500, 'center');
    if (alarm > 0) { x.globalAlpha = 1; x.fillStyle = alarm > 0.7 ? '#ff2348' : '#7d0a1f'; x.fillRect(0, 0, W, H); txt('RÉUNION', W / 2, 720, 210, '#fff', 'Bebas', 400, 'center'); txt('D’URGENCE', W / 2, 910, 170, '#fff', 'Bebas', 400, 'center'); }
    void seg; x.globalAlpha = 1; this.tex.needsUpdate = true;
  }
}
