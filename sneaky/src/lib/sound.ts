// Effets sonores synthétisés (aucun fichier audio à charger).

let ctx: AudioContext | null = null;
let muted = localStorage.getItem('taupe:muted') === '1';

function ac(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      ctx.onstatechange = announce;
    }
    // iOS passe aussi par « interrupted » après un appel ou un changement d'application.
    if (ctx.state !== 'running') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** À appeler sur un geste utilisateur pour débloquer l'audio sur iOS. */
export function unlockAudio() {
  const c = ac();
  if (!c) return;
  const b = c.createBuffer(1, 1, 22050);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(0);
}

/** Vrai quand un son lancé maintenant s'entendra : le navigateur attend un premier toucher. */
export function audioReady() {
  return !muted && ctx?.state === 'running';
}

const waiting = new Set<() => void>();
function announce() {
  if (audioReady()) waiting.forEach((f) => f());
}
/** Prévient dès que le son devient possible ; rend la fonction qui se désabonne. */
export function onAudioReady(f: () => void) {
  waiting.add(f);
  return () => void waiting.delete(f);
}

/**
 * Débloque le son au premier geste, où qu'il tombe sur la page. Selon le navigateur, c'est l'appui (souris),
 * le relâchement (doigt) ou la touche du clavier qui compte : on les écoute tous, jusqu'à ce que le son tourne.
 */
export function unlockOnGesture() {
  const go = () => {
    if (!muted && ctx?.state !== 'running') unlockAudio();
  };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(e, go, { capture: true, passive: true });
}

export function isMuted() {
  return muted;
}

// Deux sorties séparées : l'animation d'accueil se coupe seule, sans toucher aux sons du jeu.
const buses: { game: GainNode | null; scene: GainNode | null } = { game: null, scene: null };
let target: keyof typeof buses = 'game';

function out(c: AudioContext): GainNode {
  let g = buses[target];
  if (!g) {
    g = buses[target] = c.createGain();
    g.connect(c.destination);
  }
  return g;
}

/** Éteint en 60 ms tout ce qui sonne ou reste programmé sur une sortie ; le prochain son en ouvre une neuve. */
function cut(name: keyof typeof buses) {
  const g = buses[name];
  if (!g || !ctx) return;
  buses[name] = null;
  g.gain.setValueAtTime(1, ctx.currentTime);
  g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.06);
  setTimeout(() => g.disconnect(), 200);
}

/** Bruitage de l'animation d'accueil. `from` : reprendre le tournis en cours de route, en secondes. */
export function playScene(name: keyof typeof sfx, from = 0) {
  target = 'scene';
  if (name === 'dizzy') sfx.dizzy(from);
  else sfx[name]();
  target = 'game';
}

/** À appeler dès que l'animation s'arrête ou quitte l'écran. */
export const stopScene = () => cut('scene');

export function setMuted(v: boolean) {
  muted = v;
  if (v) {
    cut('game');
    cut('scene');
  } else announce();
  localStorage.setItem('taupe:muted', v ? '1' : '0');
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; at?: number; slide?: number } = {}) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + (opts.at ?? 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(opts.slide, t0 + dur);
  const v = opts.vol ?? 0.15;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out(c));
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur: number, vol = 0.2, at = 0, filter = 1200) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + at;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filter;
  const g = c.createGain();
  g.gain.value = vol;
  s.connect(f).connect(g).connect(out(c));
  s.start(t0);
}

interface Voice {
  /** Hauteurs traversées : [temps en s, fréquence en Hz]. */
  path: [number, number][];
  dur: number;
  vol: number;
  at?: number;
  type?: OscillatorType;
  attack?: number;
  /** Part de la note tenue avant qu'elle ne s'éteigne (0 : percussion). */
  hold?: number;
  /** Vibrato : fréquence en Hz, profondeur en Hz au départ (elle s'éteint avec la note). */
  wobble?: [number, number];
}
/** Une note dont la hauteur suit un tracé : ressorts, sifflets, oisillons. */
function voice({ path, dur, vol, at = 0, type = 'sine', attack = 0.006, hold = 0, wobble }: Voice) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  path.forEach(([t, f], i) => (i ? o.frequency.exponentialRampToValueAtTime(f, t0 + t) : o.frequency.setValueAtTime(f, t0)));
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  if (hold) g.gain.linearRampToValueAtTime(vol * 0.85, t0 + Math.max(attack, dur * hold));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out(c));
  if (wobble) {
    const l = c.createOscillator();
    const d = c.createGain();
    l.frequency.value = wobble[0];
    d.gain.setValueAtTime(wobble[1], t0);
    d.gain.linearRampToValueAtTime(wobble[1] * 0.15, t0 + dur);
    l.connect(d).connect(o.frequency);
    l.start(t0);
    l.stop(t0 + dur + 0.02);
  }
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** Un souffle dont le filtre balaie des fréquences : l'air déplacé par le maillet. */
function swoosh(path: [number, number][], dur: number, vol: number) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / len) ** 1.5;
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.4;
  path.forEach(([t, hz], i) => (i ? f.frequency.exponentialRampToValueAtTime(hz, t0 + t) : f.frequency.setValueAtTime(hz, t0)));
  const g = c.createGain();
  g.gain.value = vol;
  s.connect(f).connect(g).connect(out(c));
  s.start(t0);
}

export const sfx = {
  // --- accueil : la taupe et le maillet ---
  swish: () => swoosh([[0, 350], [0.13, 2400], [0.24, 700]], 0.24, 0.6),
  /** Raté : le bois claque sur le bord, les pions s'entrechoquent. */
  tok: () => {
    noise(0.03, 0.18, 0, 3200);
    voice({ path: [[0, 540], [0.05, 400]], dur: 0.14, vol: 0.26, attack: 0.002 });
    voice({ path: [[0, 1240], [0.03, 1060]], dur: 0.07, vol: 0.1, attack: 0.002, type: 'triangle' });
    voice({ path: [[0, 150], [0.1, 90]], dur: 0.16, vol: 0.12, attack: 0.002 });
    [0.09, 0.14, 0.2, 0.24, 0.31].forEach((at, i) => voice({ path: [[0, 1500 + ((i * 370) % 900)], [0.02, 1200]], dur: 0.045, vol: 0.08 - i * 0.01, at, attack: 0.002, type: 'triangle' }));
  },
  /** Touché : le crâne sonne creux, puis le ressort. */
  bonk: () => {
    noise(0.05, 0.18, 0, 1400);
    voice({ path: [[0, 430], [0.07, 250], [0.3, 205]], dur: 0.4, vol: 0.32, attack: 0.002 });
    voice({ path: [[0, 860], [0.06, 640]], dur: 0.18, vol: 0.14, attack: 0.002, type: 'triangle' });
    voice({ path: [[0, 120], [0.12, 60]], dur: 0.24, vol: 0.16, attack: 0.002 });
    voice({ path: [[0, 190], [0.18, 330], [0.75, 240]], dur: 0.8, vol: 0.16, at: 0.11, hold: 0.45, wobble: [17, 95], type: 'triangle' });
  },
  duck: () => voice({ path: [[0, 1100], [0.13, 260]], dur: 0.14, vol: 0.12, hold: 0.7, type: 'triangle' }),
  peep: () => voice({ path: [[0, 240], [0.09, 820]], dur: 0.12, vol: 0.16, hold: 0.7 }),
  /** Ricanement, quatre notes descendantes. */
  laugh: () => [0, 0.15, 0.3, 0.45].forEach((at, i) => voice({ path: [[0, 760 - i * 45], [0.03, 900 - i * 50], [0.1, 640 - i * 45]], dur: 0.12, vol: 0.06, at, hold: 0.6, type: 'square' })),
  /** Le tournis : oisillons et étoiles tournent autour de la tête. */
  dizzy: (from = 0) => {
    for (let i = 0; i < 9; i++) if (i * 0.27 >= from) voice({ path: [[0, [1568, 1319, 1760, 1397, 1976][i % 5]]], dur: 0.4, vol: 0.06, at: i * 0.27 - from, wobble: [6, 14] });
    [0.12, 0.72, 1.3, 1.86, 2.3].forEach((t, i) => {
      if (t < from) return;
      const at = t - from;
      const f = 2700 + (i % 2) * 420;
      voice({ path: [[0, f], [0.04, f * 1.34], [0.09, f * 0.96]], dur: 0.1, vol: 0.08, at, hold: 0.6 });
      voice({ path: [[0, f * 1.08], [0.05, f * 1.45], [0.1, f]], dur: 0.12, vol: 0.07, at: at + 0.13, hold: 0.6 });
    });
  },
  /** Elle glisse au fond du trou. */
  slip: () => voice({ path: [[0, 980], [0.55, 210]], dur: 0.6, vol: 0.12, hold: 0.75, wobble: [9, 26], attack: 0.03 }),
  tap: () => tone(660, 0.05, { type: 'triangle', vol: 0.08 }),
  tick: () => tone(1200, 0.04, { type: 'square', vol: 0.05 }),
  lock: () => {
    tone(420, 0.06, { type: 'square', vol: 0.08 });
    tone(840, 0.08, { type: 'triangle', vol: 0.08, at: 0.05 });
  },
  join: () => {
    tone(520, 0.08, { type: 'triangle', vol: 0.1 });
    tone(780, 0.12, { type: 'triangle', vol: 0.1, at: 0.08 });
  },
  success: () => {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.12, at: i * 0.08 }));
  },
  fail: () => {
    tone(330, 0.25, { type: 'sawtooth', vol: 0.08, slide: 160 });
    tone(220, 0.35, { type: 'sawtooth', vol: 0.06, at: 0.18, slide: 110 });
  },
  scan: () => tone(300, 0.9, { type: 'sine', vol: 0.06, slide: 1400 }),
  reveal: () => {
    noise(0.15, 0.25, 0, 600);
    tone(110, 0.4, { type: 'sine', vol: 0.3 });
    tone(880, 0.3, { type: 'triangle', vol: 0.07, at: 0.05 });
  },
  mole: () => {
    tone(196, 0.5, { type: 'sawtooth', vol: 0.07 });
    tone(185, 0.6, { type: 'sawtooth', vol: 0.07, at: 0.25 });
    tone(98, 0.8, { type: 'sine', vol: 0.2, at: 0.1 });
  },
  siren: () => {
    for (let i = 0; i < 3; i++) {
      tone(650, 0.35, { type: 'sawtooth', vol: 0.06, at: i * 0.7, slide: 1250 });
      tone(1250, 0.35, { type: 'sawtooth', vol: 0.06, at: i * 0.7 + 0.35, slide: 650 });
    }
  },
  stamp: () => {
    noise(0.12, 0.35, 0, 900);
    tone(80, 0.25, { type: 'sine', vol: 0.35 });
  },
  drumroll: () => {
    for (let i = 0; i < 16; i++) noise(0.05, 0.06 + i * 0.006, i * 0.09, 500);
  },
  sabotage: () => {
    tone(1800, 0.06, { type: 'square', vol: 0.05 });
    tone(900, 0.06, { type: 'square', vol: 0.05, at: 0.07 });
    tone(450, 0.12, { type: 'square', vol: 0.05, at: 0.14 });
  },
  pop: () => tone(900, 0.06, { type: 'sine', vol: 0.08, slide: 1400 }),
};
