// Outils purs : tout le film est une fonction du temps.
export const FPS = 30;
export const DUR = 20;
export const BEAT = 60 / 108; // 108 BPM : 9 mesures = 20 s exactement
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (k) => k * k * (3 - 2 * k);
export const outCubic = (k) => 1 - (1 - k) ** 3;
export const outQuint = (k) => 1 - (1 - k) ** 5;
export const outExpo = (k) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
export const inCubic = (k) => k ** 3;
export const inQuad = (k) => k * k;
export const inOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
export const inOutQuint = (k) => (k < 0.5 ? 16 * k ** 5 : 1 - (-2 * k + 2) ** 5 / 2);
export const outBack = (k, s = 1.7) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
/** Ressort amorti : 0 avant t0, tend vers 1, dépasse un peu. */
export const spring = (t, t0, freq = 3.2, damp = 5) => {
  const x = t - t0;
  if (x <= 0) return 0;
  const w = 2 * Math.PI * freq;
  return 1 - Math.exp(-damp * x) * (Math.cos(w * x) + (damp / w) * Math.sin(w * x));
};
/** Oscillation amortie déclenchée à t0 (0 avant). */
export const wobble = (t, t0, freq = 5, damp = 6) => (t < t0 ? 0 : Math.exp(-damp * (t - t0)) * Math.sin(2 * Math.PI * freq * (t - t0)));
/** Impulsion 1 → 0 après t0. */
export const pulse = (t, t0, len) => (t < t0 ? 0 : (1 - clamp((t - t0) / len)) ** 2);
export const window01 = (t, a, b, c, d) => smooth(seg(t, a, b)) * (1 - smooth(seg(t, c, d)));

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function halton(i, b) {
  let f = 1, r = 0;
  while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
  return r;
}
/** Interpolation d'images clés [[t, v0, v1…], …] ; ease facultatif par segment. */
export function keys(list, t, ease = smooth) {
  if (t <= list[0][0]) return list[0].slice(1);
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i], b = list[i + 1];
    if (t < b[0]) { const k = ease((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => lerp(v, b[j + 1], k)); }
  }
  return list[list.length - 1].slice(1);
}
/** Catmull-Rom non uniforme sur des clés [t, x, z]. */
export function path(list, t) {
  const n = list.length;
  if (t <= list[0][0]) return list[0].slice(1);
  if (t >= list[n - 1][0]) return list[n - 1].slice(1);
  let i = 0;
  while (t >= list[i + 1][0]) i++;
  const p1 = list[i], p2 = list[i + 1], p0 = list[i - 1] || p1, p3 = list[i + 2] || p2;
  const h = p2[0] - p1[0], u = (t - p1[0]) / h;
  return p1.slice(1).map((_, j) => {
    const a = p1[j + 1], b = p2[j + 1];
    const m1 = p0 === p1 ? (b - a) / h : (b - p0[j + 1]) / (p2[0] - p0[0]);
    const m2 = p3 === p2 ? (b - a) / h : (p3[j + 1] - a) / (p3[0] - p1[0]);
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m1 + (-2 * u3 + 3 * u2) * b + (u3 - u2) * h * m2;
  });
}
