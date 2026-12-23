// Chorégraphie de l'accueil : la taupe, son trou et le maillet.
// Toutes les positions sont en fraction de la scène (docs/film/src/stage.js), les temps en millisecondes.
import stage from '../art/stage/stage.json';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const L = stage.layers as Record<string, Box>;
const A = stage.anchors as unknown as { eyes: [number, number][] } & Record<'hole' | 'rimFront' | 'hit' | 'fist', [number, number]>;

export const FACES = ['cool', 'oops', 'smug', 'dizzy'] as const;
type Face = (typeof FACES)[number];

const union = (bs: Box[]): Box => {
  const x = Math.min(...bs.map((b) => b.x));
  const y = Math.min(...bs.map((b) => b.y));
  return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
};
const around = (cx: number, cy: number, w: number, h = w): Box => ({ x: cx - w / 2, y: cy - h / 2, w, h });
/** Rapport largeur / hauteur de la scène. */
export const RATIO = 1000 / 920;
const square = (cx: number, cy: number, w: number) => around(cx, cy, w, w * RATIO);

const HALO = [A.hole[0], 0.265] as const;
export const ORBIT = ['star', 'bird', 'star', 'bird', 'star'] as const;
const PUFFS = 7;

/** Boîte de chaque élément animé. */
export const BOX: Record<string, Box> = {
  ...L,
  mole: union(FACES.map((f) => L[`mole-${f}`])),
  hole: { x: A.hole[0] - 0.213, y: -0.3, w: 0.426, h: A.rimFront[1] + 0.3 },
  burst: square(0.485, 0.38, 0.86),
  bonk: around(0.2, 0.17, 0.36, 0.17),
  toc: around(0.21, 0.27, 0.3, 0.15),
};
ORBIT.forEach((k, i) => {
  BOX[`front-${i}`] = BOX[`back-${i}`] = square(HALO[0], HALO[1], k === 'star' ? 0.085 : 0.1);
});
for (let i = 0; i < PUFFS; i++) BOX[`puff-${i}`] = square(A.rimFront[0], A.rimFront[1] - 0.02, 0.1);
export const EYES = A.eyes.map(([x, y]) => square(x, y, 0.084));

export const pct = (v: number) => `${(v * 100).toFixed(3)}%`;
/** Place un élément dans son parent (la scène, ou une autre boîte). */
export const place = (b: Box, p: Box = { x: 0, y: 0, w: 1, h: 1 }) => ({ left: pct((b.x - p.x) / p.w), top: pct((b.y - p.y) / p.h), width: pct(b.w / p.w), height: pct(b.h / p.h) });
const origin = (b: Box, x: number, y: number) => `${pct((x - b.x) / b.w)} ${pct((y - b.y) / b.h)}`;
export const ORIGIN: Record<string, string> = {
  hammer: origin(L.hammer, A.fist[0], A.fist[1]),
  mole: origin(BOX.mole, A.hole[0], A.rimFront[1]),
  owl: '50% 95%',
};
// Les ombres portées élargissent les images : le pivot suit le pied de la lettre ou du pion.
[0.125, 0.27, 0.427, 0.567, 0.723, 0.895].forEach((x, i) => (ORIGIN[`letter-${i}`] = origin(L[`letter-${i}`], x, 0.96)));
[
  [0.123, 0.83],
  [0.226, 0.7],
  [0.03, 0.7],
  [0.862, 0.82],
  [0.753, 0.7],
  [0.953, 0.7],
].forEach(([x, y], i) => (ORIGIN[`crowd-${i}`] = origin(L[`crowd-${i}`], x, y)));

export type Cue = 'swish' | 'tok' | 'bonk' | 'duck' | 'peep' | 'laugh' | 'dizzy' | 'slip';
export type Outcome = 'miss' | 'double' | 'hit';
export interface Sequence {
  duration: number;
  /** Instant du premier coup : avant lui, un toucher peut le déclencher ; après, il accélère la suite. */
  strike: number;
  tracks: Record<string, Keyframe[]>;
  cues: [number, Cue][];
}

const IN = 'cubic-bezier(.6,0,.9,.4)';
const OUT = 'cubic-bezier(.16,1,.3,1)';
const SOFT = 'cubic-bezier(.45,0,.55,1)';
const BACK = 'cubic-bezier(.3,1.7,.5,1)';

interface Move {
  dx?: number;
  dy?: number;
  r?: number;
  sx?: number;
  sy?: number;
  o?: number;
}

/** Rangement d'une piste : on ajoute des poses dans l'ordre, elle les convertit en images clés. */
class Track {
  private keys: { t: number; m: Required<Move>; ease: string }[] = [];
  constructor(
    private box: Box,
    first: Move = {},
  ) {
    this.keys.push({ t: 0, m: { dx: 0, dy: 0, r: 0, sx: 1, sy: 1, o: 1, ...first }, ease: 'linear' });
  }
  /** Rejoint la pose `m` à l'instant `t`, avec la courbe `ease`. */
  to(t: number, m: Move, ease = SOFT) {
    const last = this.keys[this.keys.length - 1];
    last.ease = ease;
    this.keys.push({ t: Math.max(t, last.t), m: { ...last.m, ...m }, ease: 'linear' });
    return this;
  }
  /** Garde la pose jusqu'à `t`. */
  hold(t: number) {
    return this.to(t, {}, 'linear');
  }
  /** Change de pose d'un coup à l'instant `t`. */
  cut(t: number, m: Move) {
    return this.hold(t).to(t, m);
  }
  end(d: number): Keyframe[] {
    this.hold(d);
    return this.keys.map(({ t, m, ease }) => ({
      offset: Math.min(1, t / d),
      easing: ease,
      opacity: m.o,
      transform: `translate(${pct(m.dx / this.box.w)}, ${pct(m.dy / this.box.h)}) rotate(${m.r.toFixed(2)}deg) scale(${m.sx}, ${m.sy})`,
    }));
  }
}

/** Le poing en (x, y), le manche levé de r degrés. */
const fist = (x: number, y: number, r: number): Move => ({ dx: x - A.fist[0], dy: y - A.fist[1], r });
const HOVER = fist(0.95, 0.38, 52);
const COCKED = fist(1.0, 0.33, 82);
const ON_RIM = fist(0.842, 0.545, -3);
const ON_HEAD = fist(0.838, 0.292, -4);
const DOWN = 0.5;

/** Position du maillet tant que rien n'est animé. */
export const HAMMER_REST = `translate(${pct(HOVER.dx! / L.hammer.w)}, ${pct(HOVER.dy! / L.hammer.h)}) rotate(${HOVER.r}deg)`;

export function choreograph(outcome: Outcome, idle: number, rand = Math.random): Sequence {
  const cues: [number, Cue][] = [];
  const T: Record<string, Track> = {};
  const get = (n: string, first?: Move) => (T[n] ??= new Track(BOX[n], first));
  const mole = get('mole');
  const hammer = get('hammer', HOVER);
  const paws = get('paws');
  const owl = get('owl');
  const faces: [number, Face][] = [[0, 'cool']];
  const face = (t: number, f: Face) => faces.push([t, f]);

  // Attente : la taupe se balance, le maillet la guette.
  const beat = idle / 2;
  if (beat > 200) {
    mole.to(beat * 0.5, { r: -2, dx: -0.006 }).to(beat * 1.5, { r: 2.2, dx: 0.006 });
    hammer.to(beat * 0.6, { ...fist(0.94, 0.395, 47) }).to(beat * 1.3, { ...fist(0.955, 0.37, 56) });
    owl.to(beat * 0.7, { r: -3 }).to(beat * 1.6, { r: 2 });
  }
  mole.to(idle, { r: 0, dx: 0 });
  hammer.to(idle, HOVER);
  owl.to(idle, { r: 0 });

  /** Lettres, pions et trou encaissent le choc. */
  const shake = (t: number, force: number, hops = 1) => {
    [0, 1, 2, 3, 4, 5].forEach((i) => {
      const d = t + Math.abs(i - 2.4) * 22;
      get(`letter-${i}`).hold(d).to(d + 90, { dy: -0.016 * force, r: (i % 2 ? 1 : -1) * 1.6 * force }, OUT).to(d + 210, { dy: 0, r: 0 }, IN).to(d + 270, { dy: -0.004 * force }, OUT).to(d + 330, { dy: 0 }, IN);
    });
    [70, 40, 90, 60, 30, 80].forEach((lag, i) => {
      const c = get(`crowd-${i}`);
      for (let h = 0; h < hops; h++) {
        const d = t + lag + h * 330;
        const up = 0.034 * force * (h ? 0.75 : 1) * (0.8 + rand() * 0.4);
        c.hold(d).to(d + 120, { dy: -up, r: (rand() - 0.5) * 7 * force }, OUT).to(d + 260, { dy: 0, r: 0 }, IN);
      }
    });
    for (const n of ['stack', 'rim']) get(n).hold(t).to(t + 30, { dy: 0.008 * force }, OUT).to(t + 130, { dy: -0.003 * force }).to(t + 200, { dy: 0 });
    owl.hold(t + 40).to(t + 130, { dy: -0.03 * force, r: -7 }, OUT).to(t + 270, { dy: 0, r: 4 }, IN).to(t + 420, { r: 0 });
  };
  const word = (n: 'bonk' | 'toc', t: number, r: number, long: number) => {
    get(n, { o: 0, sx: 0.3, sy: 0.3, r: r - 14 }).cut(t, { o: 1 }).to(t + 180, { sx: 1, sy: 1, r }, BACK).to(t + long, { sx: 1.04, sy: 1.04 }, 'linear').to(t + long + 140, { o: 0, sx: 0.9, sy: 0.9 }, IN).to(t + long + 150, { sx: 0.3, sy: 0.3, r: r - 14 });
  };
  const cock = (t0: number, t1: number) => {
    hammer.hold(t0).to(t1, COCKED);
  };
  const swing = (s: number, target: Move) => {
    hammer.hold(s).to(s + 130, target, IN);
    cues.push([s - 10, 'swish']);
  };
  const duck = (t: number, back: number) => {
    mole.hold(t).to(t + 95, { dy: DOWN, r: 0, sx: 0.96, sy: 1.04 }, IN);
    paws.hold(t).to(t + 50, { dy: -0.02, sy: 0.7 }, IN).to(t + 80, { o: 0 }).hold(back);
    cues.push([t - 5, 'duck']);
  };
  const rise = (t: number, f: Face) => {
    face(t - 20, f);
    mole.hold(t).to(t + 150, { dy: -0.035, sx: 0.95, sy: 1.06 }, OUT).to(t + 270, { dy: 0.012, sx: 1.03, sy: 0.97 }).to(t + 380, { dy: 0, sx: 1, sy: 1 });
    paws.hold(t + 90).to(t + 91, { o: 1 }).to(t + 200, { dy: 0, sy: 1 }, BACK);
    cues.push([t, 'peep']);
  };
  /** Le maillet tape le bord : il vibre, la poussière vole. */
  const thud = (t: number, force: number) => {
    cues.push([t, 'tok']);
    shake(t, force);
    [7, -2, 4.5, -1, 2, 0].forEach((r, k) => hammer.to(t + 45 * (k + 1), { r: ON_RIM.r! + r }));
    for (let i = 0; i < PUFFS; i++) {
      const a = Math.PI * (0.08 + (0.84 * i) / (PUFFS - 1));
      const far = 0.11 + rand() * 0.07;
      get(`puff-${i}`, { o: 0, sx: 0.3, sy: 0.3 }).cut(t, { o: 0.9 }).to(t + 380 + rand() * 120, { dx: Math.cos(a) * far * 1.5, dy: -Math.sin(a) * far * 0.8, sx: 1.1, sy: 1.1, o: 0 }, OUT).to(t + 510, { dx: 0, dy: 0, sx: 0.3, sy: 0.3 });
    }
    word('toc', t + 10, -9, 420);
  };

  const pull = idle;
  const s = pull + 520;
  const t = s + 130;
  cock(pull, pull + 400);
  face(pull + 170, 'oops');
  mole.hold(pull + 170).to(pull + 250, { dy: -0.028, sy: 1.04 }, OUT).to(pull + 360, { dy: 0, sy: 1 });
  owl.hold(pull + 100).to(pull + 300, { r: 6 });

  let end: number;
  if (outcome === 'hit') {
    // Figée par la peur, elle tremble.
    [0.004, -0.004, 0.004, -0.004, 0].forEach((dx, k) => mole.to(pull + 390 + k * 45, { dx }));
    swing(s, ON_HEAD);
    // Écrasée, étirée, puis sonnée.
    cues.push([t, 'bonk'], [t + 420, 'dizzy']);
    mole.hold(t - 12).to(t + 40, { sx: 1.26, sy: 0.6 }, OUT).to(t + 150, { sx: 1.2, sy: 0.64 }).to(t + 290, { sx: 0.9, sy: 1.15, dy: -0.01 }, OUT).to(t + 420, { sx: 1.07, sy: 0.94, dy: 0 }).to(t + 540, { sx: 0.98, sy: 1.02 }).to(t + 640, { sx: 1, sy: 1 });
    face(t + 150, 'dizzy');
    paws.hold(t).to(t + 50, { sx: 1.18, sy: 0.8 }, OUT).to(t + 260, { sx: 1, sy: 1 });
    hammer.to(t + 40, { ...fist(0.838, 0.302, -6) }).hold(t + 140).to(t + 330, { ...fist(0.93, 0.27, 42) }, OUT).to(t + 760, { ...fist(0.99, 0.33, 74) });
    shake(t, 1.7, 3);
    word('bonk', t + 10, -8, 760);
    get('burst', { o: 0, sx: 0.2, sy: 0.2 }).cut(t, { o: 1 }).to(t + 110, { sx: 1, sy: 1, r: 8 }, OUT).to(t + 300, { sx: 1.06, sy: 1.06, r: 12 }, 'linear').to(t + 400, { sx: 1.2, sy: 1.2, o: 0 }, IN).to(t + 410, { sx: 0.2, sy: 0.2, r: 0 });
    // Les lunettes s'envolent.
    get('glasses', { o: 0 }).cut(t + 140, { o: 1 }).to(t + 420, { dx: -0.24, dy: -0.2, r: -200 }, 'cubic-bezier(.2,.6,.5,1)').to(t + 820, { dx: -0.42, dy: 0.5, r: -430 }, 'cubic-bezier(.5,0,.8,.5)').to(t + 830, { o: 0 }).to(t + 840, { dx: 0, dy: 0, r: 0 });
    // Le tournis : elle tangue, étoiles et oisillons lui tournent autour.
    const d0 = t + 640;
    const turns = 3;
    const swayT = 800;
    for (let k = 0; k < turns; k++) {
      const g = 1 - k * 0.12;
      mole.to(d0 + swayT * (k + 0.25), { r: -7 * g, dx: -0.016 * g, sy: 0.98 }).to(d0 + swayT * (k + 0.75), { r: 7 * g, dx: 0.016 * g, sy: 1.02 });
    }
    const d1 = d0 + swayT * turns;
    mole.to(d1, { r: 0, dx: 0, sy: 1 });
    const o0 = t + 260;
    ORBIT.forEach((_, i) => {
      const N = 44;
      const front = get(`front-${i}`, { o: 0 });
      const back = get(`back-${i}`, { o: 0 });
      for (let k = 0; k <= N; k++) {
        const u = k / N;
        const at = o0 + (d1 - o0) * u;
        const a = (i / ORBIT.length) * Math.PI * 2 + u * Math.PI * 2 * 2.6;
        const open = Math.min(1, u * 7) * Math.min(1, (1 - u) * 9);
        const near = Math.sin(a);
        const z = (0.82 + 0.26 * near) * (0.3 + 0.7 * open);
        const m = { dx: Math.cos(a) * 0.225 * open, dy: near * 0.062 * open + Math.sin(a * 2 + i) * 0.008, sx: z, sy: z, r: Math.sin(a * 1.5) * 14 };
        front.to(at, { ...m, o: open * (near > 0 ? 1 : 0) }, 'linear');
        back.to(at, { ...m, o: open * (near > 0 ? 0 : 1) }, 'linear');
      }
    });
    // Elle glisse au fond du trou, puis revient comme si de rien n'était.
    cues.push([d1 + 60, 'slip']);
    mole.to(d1 + 160, { dy: -0.02, r: 5 }).to(d1 + 620, { dy: DOWN, r: 11 }, 'cubic-bezier(.5,0,.8,.6)').to(d1 + 640, { r: 0 });
    paws.hold(d1 + 380).to(d1 + 520, { dy: -0.03, sy: 0.75 }, IN).to(d1 + 560, { o: 0 });
    hammer.hold(d1 + 300).to(d1 + 760, { ...fist(0.93, 0.44, 40) }).hold(d1 + 1050);
    const up = d1 + 1250;
    rise(up, 'cool');
    hammer.to(up + 200, { ...fist(0.98, 0.34, 66) }, OUT).to(up + 620, HOVER);
    end = up + 640;
  } else {
    mole.hold(s + 25);
    swing(s, ON_RIM);
    let last = t;
    if (outcome === 'double') {
      // Elle risque un œil : deuxième coup, raté lui aussi.
      const peek = t + 640;
      const s2 = peek + 560;
      duck(s + 25, peek + 60);
      thud(t, 1);
      hammer.hold(t + 380).to(t + 700, { ...fist(0.97, 0.36, 66) }, OUT).to(s2 - 120, COCKED);
      face(peek - 20, 'oops');
      mole.hold(peek).to(peek + 220, { dy: 0.185, sx: 1, sy: 1 }, OUT).hold(s2 + 25).to(s2 + 100, { dy: DOWN }, IN);
      cues.push([s2 + 20, 'duck']);
      swing(s2, ON_RIM);
      last = s2 + 130;
      thud(last, 1.15);
    } else {
      duck(s + 25, t + 700);
      thud(t, 1);
    }
    hammer.hold(last + 420).to(last + 900, { ...fist(0.97, 0.4, 58) }, OUT);
    const up = last + 760;
    rise(up, 'smug');
    cues.push([up + 330, 'laugh']);
    // Elle ricane, le maillet s'agace.
    for (let k = 0; k < 4; k++) mole.to(up + 430 + k * 150, { dy: -0.014, r: k % 2 ? 2 : -2, sy: 1.02 }).to(up + 505 + k * 150, { dy: 0.004, sy: 0.98 });
    for (let k = 0; k < 3; k++) hammer.to(up + 420 + k * 170, { r: 64 }).to(up + 505 + k * 170, { r: 54 });
    const reset = up + 1500;
    mole.to(up + 1080, { dy: 0, r: 0, sy: 1 }).hold(reset).to(reset + 90, { dy: 0.05, sy: 0.96 }).to(reset + 230, { dy: -0.01, sy: 1.02 }, OUT).to(reset + 330, { dy: 0, sy: 1 });
    face(reset + 85, 'cool');
    hammer.hold(reset - 200).to(reset + 300, HOVER);
    end = reset + 360;
  }
  owl.to(end - 40, { r: 0, dy: 0 });

  const tracks: Record<string, Keyframe[]> = {};
  for (const [n, tr] of Object.entries(T)) tracks[n] = tr.end(end);
  for (const f of FACES) {
    const k: Keyframe[] = [];
    faces.forEach(([at, now]) => k.push({ offset: at / end, opacity: now === f ? 1 : 0, easing: 'steps(1, end)' }));
    k.push({ offset: 1, opacity: faces[faces.length - 1][1] === f ? 1 : 0 });
    tracks[`mole-${f}`] = k;
  }
  tracks.eyes = tracks['mole-dizzy'];
  return { duration: end, strike: t, tracks, cues: cues.sort((a, b) => a[0] - b[0]) };
}

/** Un coup sur deux environ fait mouche ; jamais plus de deux ratés de suite. */
export function nextOutcome(missed: number, rand = Math.random): Outcome {
  if (rand() < [0.35, 0.6, 1][Math.min(missed, 2)]) return 'hit';
  return rand() < 0.4 ? 'double' : 'miss';
}
