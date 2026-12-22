#!/usr/bin/env python3
"""Bande-son du film Sneaky : musique originale, bruitages de synthèse, voix off recalée.

    pip install tinysoundfont --no-deps ; pip install scipy
    python3 audio/build.py chemin/GeneralUser-GS.sf2        → build/mix.wav, build/mix-sans-voix.wav

La musique est écrite ici, note par note. 108 BPM : 9 mesures = 20,000 s, la boucle est exacte.
"""
import os
import subprocess
import sys

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
DUR = 20.0
N = int(SR * DUR)
B = 60 / 108
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'build')
SF2 = sys.argv[1]
VOICE = os.path.join(HERE, '..', '..', 'teaser', 'voix-off-sneaky-dossier-07.mp3')
rng = np.random.default_rng(7)
db = lambda x: 10 ** (x / 20)

# ------------------------------------------------------------------ outils
def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x, axis=0)

def env(n, a=0.005, d=0.2, curve=4.0):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d * curve / 4)

def tone(f, dur, d=0.2, a=0.003, harm=((1, 1.0),), bend=None):
    n = int(dur * SR); t = np.arange(n) / SR
    ff = f * np.ones(n) if bend is None else bend(t)
    ph = 2 * np.pi * np.cumsum(ff) / SR
    return sum(g * np.sin(h * ph) for h, g in harm) * env(n, a, d)

def noise(dur): return rng.standard_normal(int(dur * SR))

def sweep_noise(dur, f0, f1, q=0.6, shape=None):
    """Bruit filtré dont la fréquence glisse de f0 à f1 (souffle, tissu, coup de fouet)."""
    n = int(dur * SR); x = noise(dur); out = np.zeros(n); k = 24; hop = n // k + 1
    for i in range(k + 1):
        c = i * hop; f = f0 * (f1 / f0) ** min(1, i / k); y = filt(x, 'bandpass', [max(30, f * (1 - q / 2)), min(22000, f * (1 + q))])
        w = np.clip(1 - np.abs(np.arange(n) - c) / hop, 0, 1); out += y * w
    s = np.sin(np.pi * np.linspace(0, 1, n)) ** 1.5 if shape is None else shape(np.linspace(0, 1, n)); return out * s

class Bus:
    def __init__(self): self.x = np.zeros((N + SR * 4, 2))
    def add(self, y, t, g=0.0, pan=0.0):
        i = int(round(t * SR)); y = np.asarray(y)
        if y.ndim == 1: y = np.stack([y * np.cos((pan + 1) * np.pi / 4), y * np.sin((pan + 1) * np.pi / 4)], 1) * 1.2
        if i < 0: y = y[-i:]; i = 0
        m = min(len(y), len(self.x) - i); self.x[i:i + m] += y[:m] * db(g)

def reverb(x, t60=1.4, pre=0.018, low=250, high=6500, seed=1):
    r = np.random.default_rng(seed); n = int(t60 * 1.2 * SR); t = np.arange(n) / SR
    ir = r.standard_normal((n, 2)) * np.exp(-6.9 * t / t60)[:, None]; ir = filt(filt(ir, 'highpass', low), 'lowpass', high); ir /= np.sqrt((ir ** 2).sum(0))
    y = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1); p = int(pre * SR); return np.vstack([np.zeros((p, 2)), y[:-p]])

# ------------------------------------------------------------------ musique (GeneralUser GS)
import tinysoundfont
def play(notes, bank, preset, gain=0.0, drums=False):
    """notes : [(temps en noires, hauteur midi, durée en noires, vélocité)]"""
    s = tinysoundfont.Synth(samplerate=SR, gain=-6); sid = s.sfload(SF2); ch = 9 if drums else 0; s.program_select(ch, sid, bank, preset, drums) if drums else s.program_select(ch, sid, bank, preset)
    ev = []
    for b, p, d, v in notes:
        t = b * B; ev += [(t, 1, p, v), (t + d * B, 0, p, 0)]
    ev.sort(key=lambda e: (e[0], e[1])); out = []; cur = 0
    total = N + 3 * SR
    for t, on, p, v in ev:
        i = int(t * SR)
        if i > cur: out.append(np.frombuffer(s.generate(i - cur), np.float32).reshape(-1, 2).copy()); cur = i
        (s.noteon(ch, p, v) if on else s.noteoff(ch, p))
    out.append(np.frombuffer(s.generate(total - cur), np.float32).reshape(-1, 2).copy()); y = np.vstack(out).astype(float)
    return y * db(gain)

SW = 2 / 3 # croches ternaires
bar = lambda i: 4 * i
# Contrebasse : riff original en ré mineur, chromatisme fa–sol–la bémol
R1 = [(0, 38, .55, 104), (SW, 38, .25, 78), (1, 41, .6, 96), (2, 43, .5, 98), (2 + SW, 44, .3, 104), (3, 43, .5, 94), (3 + SW, 41, .3, 84)]
R2 = [(0, 38, .55, 104), (SW, 36, .25, 78), (1, 38, .6, 92), (2, 33, .5, 98), (2 + SW, 36, .3, 92), (3, 37, .6, 100)]
R3 = [(0, 43, .55, 104), (SW, 43, .25, 78), (1, 46, .6, 96), (2, 48, .5, 98), (2 + SW, 49, .3, 104), (3, 48, .5, 94), (3 + SW, 46, .3, 84)]
R4 = [(0, 45, .55, 104), (1, 44, .55, 96), (2, 43, .55, 96), (3, 37, .7, 104)]
def put(r, i, only=None, tr=0): return [(bar(i) + b, p + tr, d, v) for b, p, d, v in r if only is None or only(b)]
bass = put(R1, 0) + put(R2, 1) + put(R1, 2) + put(R2, 3, lambda b: b < 3)
bass += [(bar(4) + k / 2 + (0 if k % 2 == 0 else SW - .5), [38, 50, 38, 41, 38, 44, 43, 41][k], .4, 108 if k % 2 == 0 else 88) for k in range(8)]
bass += [(bar(5) + k / 2 + (0 if k % 2 == 0 else SW - .5), [38, 38, 39, 40][k], .4, 100 + k * 5) for k in range(3)]
bass += [(22, 38, 1.8, 118), (24, 34, 1.6, 86), (26, 33, 1.2, 86)]
bass += put(R1, 7) + [(32, 43, .5, 108), (32 + SW, 44, .3, 100), (33, 45, .5, 108), (33 + SW, 49, .3, 100), (34, 50, .5, 112), (35, 38, 2.4, 120)]
# Pizzicati à l'octave : le pas feutré
pizz = [(b, p + 24, .3, int(v * .72)) for b, p, d, v in put(R1, 1, lambda b: b >= 1) + put(R1, 2) + put(R2, 3, lambda b: b < 3) + put(R1, 7)]
# Vibraphone : accords en contretemps
Dm = [62, 65, 69, 71, 76]; Gm = [62, 65, 70, 74, 77]; A7 = [61, 65, 67, 70, 76]
def stab(b, c, d=.4, v=72): return [(b, p, d, v) for p in c]
vib = stab(1, Dm, 1.5, 58) + stab(5, Dm, 1.2, 70) + stab(6 + SW, A7, .4, 64) + stab(9, Dm, .5, 66) + stab(10 + SW, Gm, .4, 62) + stab(12, Dm, 1.4, 58) + stab(13, A7, .6, 58) + stab(29, Dm, .5, 70) + stab(30 + SW, Gm, .4, 70)
# Cuivres : ponctuations sur les chocs de l'image, puis l'appel du logo
br = lambda b, c, d, v: [(b, p, d, v) for p in c]
brass = br(8, [50, 57, 62, 65], .3, 100) + br(16, [50, 56, 62, 65, 68], .9, 118) + br(17 + SW, [51, 57, 63, 66], .25, 100) + br(18, [50, 56, 62, 65], .3, 104)
brass += br(20, [50, 57, 62], .25, 98) + br(22, [38, 50, 57, 62, 65, 71, 74], 1.5, 124)
brass += [(28 + a, p, d, v) for a, p, d, v in [(0, 62, .55, 112), (SW, 65, .28, 104), (1, 67, .28, 108), (1 + SW, 68, .7, 118), (2 + SW, 67, .28, 104), (3, 65, .28, 102), (3 + SW, 62, .5, 108)]] + [(28 + a, p - 12, d, v - 14) for a, p, d, v in [(0, 62, .55, 112), (1 + SW, 68, .7, 118), (3 + SW, 62, .5, 108)]]
brass += br(32 + SW / 1.0 * 0 + 0.33, [57, 61, 64, 67], .3, 108) + br(33, [58, 62, 65, 68], .28, 106) + br(33 + SW, [57, 61, 65, 70], .5, 112) + br(35, [50, 57, 62, 65, 69, 74], 2.2, 124)
# Cordes : tension avant l'explosion, trémolo de la chouette
strg = [(16, 38, 5.6, 84), (16, 45, 5.6, 78)] + [(20 + i * .25, 62 + i, .3, 70 + i * 6) for i in range(8)] + [(24.5, p, 3.3, 66) for p in (50, 57, 64, 68)]
cel = [(24.8, 86, .3, 88), (25.05, 89, .3, 88), (25.3, 92, .9, 96), (26, 90, .3, 70), (26.33, 86, .3, 70), (26.66, 81, .8, 74), (27, 80, .3, 74), (27.33, 77, .3, 70), (27.66, 74, .5, 70)]
cel += [(30.0, 86, .3, 84), (30.16, 89, .3, 84), (30.33, 93, .8, 92), (34.29, 86, .2, 96), (34.4, 93, .2, 96), (34.5, 98, 1.2, 104)]
# Batterie jazz : cym. ride 51, charley pied 44, caisse claire 38/40, grosse caisse 36, claquement de doigts → mains 39
dr = []
for i in (1, 2, 3): dr += [(bar(i) + b, 42, .2, v) for b, v in [(0, 46), (1, 62), (1 + SW, 40), (2, 46), (3, 62), (3 + SW, 42)] if not (i == 3 and b >= 3)] + [(bar(i), 36, .3, 84), (bar(i) + 2, 36, .3, 74)]
for i in (4, 7): dr += [(bar(i) + b, 51, .4, v) for b, v in [(0, 84), (1, 96), (1 + SW, 64), (2, 84), (3, 96), (3 + SW, 66)]] + [(bar(i) + b, 36, .3, v) for b, v in [(0, 116), (1 + SW, 84), (2, 108), (3 + SW, 78)]] + [(bar(i) + b, 38, .3, v) for b, v in [(1, 98), (3, 102), (2 + SW, 40)]]
dr += [(16, 49, 2, 104), (20, 36, .3, 108), (21, 36, .3, 100)] + [(20 + k * .125, 38, .1, int(30 + 74 * (k / 14) ** 1.6)) for k in range(15)]
dr += [(22, 49, 3, 124), (22, 57, 3, 112), (22, 36, .5, 127), (28, 49, 2.5, 112)] + [(26.8 + k * .1, 38, .1, 36 + k * 6) for k in range(12)]
dr += [(32, 51, .4, 92), (32, 36, .3, 112), (32 + SW, 51, .3, 66), (33, 38, .3, 104), (33, 51, .4, 92), (33 + SW, 36, .3, 92), (34, 36, .3, 104), (34, 38, .2, 96), (34 + SW / 2, 38, .2, 76), (34 + SW, 38, .2, 96), (35, 36, .5, 124), (35, 49, 3, 118), (35, 38, .4, 112)]

def snap(g=1.0):
    n = int(.12 * SR); x = noise(.12) * env(n, .0006, .012) + .5 * noise(.12) * env(n, .001, .05); return filt(x, 'bandpass', [1500, 5200]) * g * .8
music = Bus()
music.add(play(bass, 0, 32), 0, 3.5); music.add(play(pizz, 0, 45), 0, 0); music.add(play(vib, 0, 11), 0, -1)
music.add(play(brass, 0, 61), 0, -2.5); music.add(play([n for n in brass if n[0] >= 28 or n[0] == 22], 0, 56), 0, -8); music.add(play(strg, 0, 48), 0, -6); music.add(play(strg[-4:], 0, 44), 0, -5); music.add(play(cel, 0, 8), 0, -1)
music.add(play(dr, 128, 32, drums=True), 0, 0)
for i in range(9):
    for b in (1, 3):
        t = bar(i) + b
        if t in (21, 23, 25, 35) or t in (15,): continue
        music.add(snap(), t * B, -8 if i not in (4, 7) else -11, .25)
# tapis grave : une quinte tenue, à peine audible, qui tient la tension
t = np.arange(N) / SR; pad = (np.sin(2 * np.pi * 36.7 * t) + .5 * np.sin(2 * np.pi * 73.4 * t + .3)) * .10 * np.interp(t, [0, .3, 8.6, 8.9, 12.0, 12.1, 13.4, 14, 15.4, 15.6, 20], [.7, 1, 1, 1.4, 1.8, 0, 0, 1, 1, .4, .4]); music.add(pad, 0, -11)
# silence d'une respiration juste avant l'explosion, et juste avant la réunion d'urgence
g = np.ones(len(music.x)); tt = np.arange(len(g)) / SR
for a, b_ in ((12.03, 12.2), (8.72, 8.86)): g *= 1 - np.clip((tt - a) / .03, 0, 1) * np.clip((b_ - tt) / .012, 0, 1)
music.x *= g[:, None]
# équilibre pour haut-parleur de téléphone : moins d'infra, plus de médium et d'attaque
M = filt(music.x, 'highpass', 42); M = M * .75 + filt(M, 'highpass', 420, 1) * 1.1 + filt(M, 'highpass', 3000, 1) * .9
M = M + reverb(M, 1.2) * db(-12)

# ------------------------------------------------------------------ bruitages, calés sur story.js
fx = Bus()
def rumble(t0, t1, pts, g=-9):
    """Creusement : grondement + tissu froissé dont le niveau et le panoramique suivent la bosse. pts = [(t, niveau, pan)]"""
    n = int((t1 - t0) * SR); tt = t0 + np.arange(n) / SR; p = np.array(pts); lv = np.interp(tt, p[:, 0], p[:, 1]); pn = np.interp(tt, p[:, 0], p[:, 2])
    x = noise(t1 - t0 + .001)[:n]; low = filt(x, 'bandpass', [38, 150]) * 2.6; crk = np.maximum(0, filt(noise(t1 - t0 + .001)[:n], 'bandpass', [500, 2600]) - .28) * 2.2; am = .6 + .4 * np.sin(2 * np.pi * 13 * tt) * np.sin(2 * np.pi * 3.1 * tt)
    y = (low + crk * am) * lv; fx.add(np.stack([y * np.sqrt((1 - pn) / 2), y * np.sqrt((1 + pn) / 2)], 1) * 1.4, t0, g)
rumble(0, 2.9, [(0, .55, -.1), (.5, .8, .2), (1.0, 1.3, 0), (1.25, 1.2, 0), (1.6, .8, -.8), (2.1, .6, 0), (2.6, .5, .8), (2.9, 0, 1)])
rumble(3.45, 4.4, [(3.45, .1, -1), (3.65, .9, -.6), (3.95, 1, 0), (4.2, .8, .7), (4.4, 0, 1)], -9)
rumble(11.5, 12.2, [(11.5, .1, 0), (12.0, 1.1, 0), (12.2, 1.7, 0)], -7)
rumble(13.6, 16.8, [(13.6, .8, 0), (14.2, .6, .4), (14.75, .6, -.4), (14.98, .15, -.1), (15.4, .1, -.1), (15.6, 1, -.6), (16.45, .9, .8), (16.8, 0, 1)], -10)
def ping(t, g=-13, f=1180, pan=0):
    y = tone(f, 1.0, .22, .002, ((1, 1), (2.01, .18))); fx.add(y, t, g, pan); fx.add(y, t + .19, g - 9, -pan); fx.add(y, t + .38, g - 17, pan)
ping(.02, -12, 1180, -.2); ping(.42, -14, 1180, .2); ping(.8, -14, 1180); ping(1.35, -20, 1180, -.5); ping(2.05, -20, 1180); ping(14.98, -11, 1570); ping(15.12, -15, 1570)
def thud(t, g=-4, f=72, d=.16, pan=0, body=.5):
    n = int(.6 * SR); y = tone(f, .6, d, .001, bend=lambda x: f * (1 + 1.6 * np.exp(-x * 38))) + body * filt(noise(.6), 'lowpass', 900) * env(n, .001, .03) * 1.4; fx.add(y, t, g, pan)
def knock(t, g=-10, f=620, pan=0):
    fx.add(tone(f, .16, .022, .0008, ((1, 1), (2.71, .5), (4.9, .22))) + .3 * filt(noise(.16), 'bandpass', [1200, 5000]) * env(int(.16 * SR), .0005, .006), t, g, pan)
def whoosh(t, d=.4, f0=300, f1=2400, g=-12, pan=0, peak=.6):
    fx.add(sweep_noise(d, f0, f1, shape=lambda u: np.where(u < peak, (u / peak) ** 2.2, ((1 - u) / (1 - peak)) ** 1.6)), t, g, pan)
whoosh(1.0, .6, 200, 1500, -14); knock(1.62, -13, 520); knock(1.66, -18, 700, .3)
# ondes de choc de la nappe : souffle + claquement de tissu
for t, g_ in ((2.78, -8), (4.444, -9), (8.889, -5), (13.62, -10), (15.556, -8)):
    whoosh(t - .1, .75, 2600, 240, g_ - 2, 0, .16); fx.add(filt(noise(.09), 'bandpass', [900, 7000]) * env(int(.09 * SR), .0008, .02), t, g_ - 4)
thud(2.78, -6, 60)
# téléphones posés
for t, p in ((4.444, -.35), (4.514, .35)): thud(t, -3, 85, .1, p); fx.add(tone(2350, .3, .04, .0006, ((1, 1), (1.52, .6), (2.4, .3))), t, -19, p); knock(t + .1, -17, 900, p)
for k in range(4): fx.add(tone(1500 + 120 * k, .07, .012), 4.72 + k * .07, -24, -.2)
for f, t in ((1174.7, 5.42), (1568, 5.51), (2349.3, 5.6)): fx.add(tone(f, .9, .2, .002, ((1, 1), (2, .25), (3, .08))), t, -12)
whoosh(5.38, .5, 500, 5000, -19)
whoosh(7.04, .5, 260, 3400, -5, .0, .5)
for k in range(4): fx.add(tone(420, .12, .03, .001, bend=lambda x: 420 * (1 + .5 * x / .12)), 7.62 + k * .06, -14, .25)
fx.add(tone(233, .5, .14, .002, ((1, 1), (2, .5), (3, .3))), 7.64, -14); fx.add(tone(220, .6, .16, .002, ((1, 1), (2, .5), (3, .3))), 7.8, -14)
# alarme deux tons, filtrée pour rester derrière la voix
n = int(1.75 * SR); tt = np.arange(n) / SR; f = np.where((tt * 3.6) % 1 < .5, 740, 587); sir = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * .35 + np.sin(2 * np.pi * np.cumsum(f) / SR) * .4
fx.add(filt(sir, 'bandpass', [450, 2600]) * np.interp(tt, [0, .02, .32, .5, 1.5, 1.75], [.9, 1, 1, .42, .3, 0]), 8.59, -13)
thud(8.889, 0, 48, .34, 0, .8); whoosh(8.9, .8, 1800, 180, -8, 0, .1)
for k, (t, p) in enumerate([(9.2, -.5), (9.22, .5), (9.24, 0), (9.27, .3)]): knock(t, -15, 480 + 60 * k, p)
for t0 in (10.0, 10.4166):
    for k, p in enumerate((-.7, .7, -.3, .4)): knock(t0 + .012 * k, -14, 430 + 55 * k, p); 
    whoosh(t0 - .06, .2, 500, 1500, -22)
whoosh(10.8, .45, 240, 2000, -9); knock(11.08, -8, 440); thud(11.08, -8, 90, .08)
# jetons de vote
for k in range(5):
    t = 11.111 + k * B / 4; fx.add(tone(2900 + 210 * k, .12, .014, .0004, ((1, 1), (1.47, .7), (2.63, .4))), t, -13, [-.5, .3, .6, -.2, .4][k]); thud(t, -12, 170, .03, 0, .9)
for k in range(26): knock(11.62 + .56 * (k / 26) ** .72, -25 + 12 * k / 26, 700 + 160 * (k % 2), (-1) ** k * .3)
# explosion : grave, déchirure du tissu, pluie de terre
thud(12.222, 4, 40, .55, 0, 1.0); fx.add(np.tanh(filt(noise(1.2), 'lowpass', 1600) * env(int(1.2 * SR), .001, .16) * 3) * .6, 12.222, -3)
r = np.zeros(int(.4 * SR)); q = rng.integers(0, int(.34 * SR), 260); r[q] = rng.standard_normal(260) * 5; fx.add(filt(r, 'bandpass', [700, 9000]) * np.linspace(1, .1, len(r)), 12.2, -7)
for k in range(46):
    t = 12.62 + .95 * rng.random() ** 1.3; fx.add(filt(noise(.05), 'bandpass', [500 + 900 * rng.random(), 3800]) * env(int(.05 * SR), .0008, .008), t, -19 - 9 * rng.random(), rng.uniform(-.9, .9))
whoosh(12.3, .5, 700, 2200, -15, .2); thud(12.842, -9, 150, .05, 0, .8); fx.add(tone(1760, .7, .15, .002, ((1, 1), (2.76, .4), (5.4, .15))), 12.9, -16)
# plongeon, lambeaux qui se referment
fx.add(tone(700, .3, .3, .01, ((1, 1), (2, .3)), bend=lambda x: 780 * np.exp(-x * 5.2)), 13.34, -13); thud(13.64, -7, 95, .09); fx.add(filt(noise(.12), 'bandpass', [400, 3000]) * env(int(.12 * SR), .002, .03), 13.63, -9)
# chouette : battements d'ailes, hou-hou, paupières, faisceaux
for k in range(4): whoosh(13.52 + k * .1, .11, 260, 620, -11, .3 - .1 * k, .5)
thud(13.9, -10, 130, .05)
def hoot(t, d, f=392, g=-9):
    n = int(d * SR); x = np.arange(n) / SR; ff = f * (1 + .05 * np.sin(np.pi * np.clip(x / d, 0, 1)) + .008 * np.sin(2 * np.pi * 6 * x)); ph = 2 * np.pi * np.cumsum(ff) / SR
    y = (np.sin(ph) + .22 * np.sin(2 * ph) + .06 * np.sin(3 * ph) + .05 * filt(noise(d + .001)[:n], 'bandpass', [300, 900])) * np.sin(np.pi * np.clip(x / d, 0, 1)) ** .55; fx.add(y, t, g, .05)
hoot(13.94, .13, 370, -11); hoot(14.1, .3, 392, -9)
fx.add(tone(1975, .5, .1, .001, ((1, 1), (2.76, .35))), 14.06, -17, -.2); fx.add(tone(2637, .5, .1, .001, ((1, 1), (2.76, .35))), 14.12, -17, .2)
n = int(1.2 * SR); x = np.arange(n) / SR; fx.add((np.sin(2 * np.pi * 110 * x) + .5 * np.sin(2 * np.pi * 220.7 * x)) * np.interp(x, [0, .06, 1.1, 1.2], [0, 1, 1, 0]) * (.8 + .2 * np.sin(2 * np.pi * 31 * x)), 14.38, -27)
# lettres qui se dressent : elles montent la gamme du thème
for i, (cx, m) in enumerate(zip([74.4, 234.2, 396, 545, 714, 869.6], (50, 53, 55, 56, 57, 62))):
    xx = (cx / 948.4 - .5) * 7.6; t = 15.72 + (xx + 4.9) / 10.1 * .78 + .1; p = xx / 5; f0 = 440 * 2 ** ((m - 69) / 12)
    fx.add(tone(f0 * 2, .5, .09, .001, ((1, 1), (3.93, .35), (9.2, .1))), t, -8, p); thud(t + .02, -8, 110, .05, p, .9); whoosh(t - .1, .16, 500, 1800, -17, p)
for i in range(6): knock(15.97 + i * .06, -20, 560 + 40 * i, -.8 + .3 * i)
# la taupe regarde par-dessus : petit glissé, deux pattes ; la chouette se pose ; bouton ; téléphones ; éclat final
fx.add(tone(400, .22, .2, .01, ((1, 1), (2, .3)), bend=lambda x: 300 * (1 + 2.0 * x / .22)), 16.63, -14); knock(16.72, -13, 380, -.15); knock(16.78, -13, 420, 0)
for k in range(9): fx.add(tone(1900, .04, .006), 16.84 + k * .05, -27, -.6 + .15 * k)
for k in range(3): whoosh(17.28 + k * .09, .1, 260, 620, -15, .6, .5)
knock(17.56, -16, 520, .6); thud(17.95, -6, 78, .12); fx.add(tone(1318.5, .6, .13, .001, ((1, 1), (2, .3))), 17.95, -14)
for k, p in enumerate((-.6, 0, .6)): t = 18.333 + k * .09; whoosh(t - .22, .24, 400, 1500, -17, p, .8); thud(t, -10, 120, .05, p); fx.add(tone(2350, .2, .03, .0006, ((1, 1), (1.52, .6))), t, -22, p)
for f, t in ((1174.7, 18.9), (1568, 18.96)): fx.add(tone(f, .5, .12, .002, ((1, 1), (2, .25))), t, -18)
for k in range(5): fx.add(tone(3136 * 2 ** (k * 2 / 12), .5, .09, .001), 19.05 + k * .03, -23, -.3 + .15 * k)
# compression douce : les petits sons remontent, l'explosion reste devant sans écraser le reste
e_ = np.sqrt(filt(np.abs(fx.x).max(1) ** 2, 'lowpass', 12, 1).clip(1e-9)); fx.x *= (np.maximum(e_, db(-46)) / db(-20))[:, None] ** -.38
F = fx.x + reverb(fx.x, .9, .012, 300, 7000, 3) * db(-15)

# ------------------------------------------------------------------ voix : chaque phrase est posée sur l'image
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', VOICE, '-af', 'highpass=f=75,equalizer=f=240:g=-1.5:w=1,equalizer=f=3400:g=2:w=1.2,acompressor=threshold=-22dB:ratio=3:attack=6:release=120:knee=6:detection=rms', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
V = np.frombuffer(raw, np.float32).astype(float)
# (début, fin dans le fichier d'origine, début dans le film)
SEG = [(.09, .75, .28), (1.02, 2.16, 1.30), (2.64, 3.21, 2.92), (3.41, 3.77, 3.92), (4.07, 5.21, 4.72), (5.56, 6.44, 6.14), (6.63, 7.05, 7.62), (7.56, 8.27, 9.02), (8.48, 8.71, 10.06), (8.96, 9.30, 11.10), (9.48, 10.13, 11.56), (10.60, 11.65, 14.26), (12.15, 13.56, 16.06), (13.80, 14.59, 17.98)]
vo = np.zeros(N + SR * 4)
for i, (a, b_, at) in enumerate(SEG):
    pre = min(.09, (a - (SEG[i - 1][1] if i else 0)) / 2); post = min(.12, ((SEG[i + 1][0] if i + 1 < len(SEG) else 14.8) - b_) / 2)
    y = V[int((a - pre) * SR):int((b_ + post) * SR)].copy(); fi, fo = int(min(pre, .02) * SR) + 1, int(min(post, .05) * SR) + 1; y[:fi] *= np.linspace(0, 1, fi); y[-fo:] *= np.linspace(1, 0, fo)
    k = int((at - pre) * SR); vo[k:k + len(y)] += y
vs = np.stack([vo, vo], 1); vs = vs + reverb(vs, .35, .006, 350, 6000, 5) * db(-19)

# ------------------------------------------------------------------ mixage
def rms_env(x, win=.02, rel=.22):
    m = np.abs(x).max(1); hop = int(win * SR); e = np.array([np.sqrt(np.mean(m[i:i + hop] ** 2)) for i in range(0, len(m), hop)]); o = np.zeros_like(e); s = 0
    for i, v in enumerate(e): s = max(v, s * np.exp(-win / rel)); o[i] = s
    return np.interp(np.arange(len(m)), np.arange(len(o)) * hop, o)
def lufs(x):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128=peak=true', '-f', 'null', '-'], input=x[:N].astype(np.float32).tobytes(), capture_output=True).stderr.decode(); s = p[p.rindex('Summary'):]
    return float(s.split('I:')[1].split('LUFS')[0]), float(s.split('Peak:')[1].split('dBFS')[0])
def norm(x, target): return x * db(target - lufs(x)[0])
vs = norm(vs, -15.5); M = norm(M, -19.5); F = norm(F, -19)
ve = np.clip(rms_env(vs) / .09, 0, 1)
def master(x, target=-14.0, ceil=-1.3):
    x = x[:N].copy(); f = int(.012 * SR); x[-f:] *= np.linspace(1, 0, f)[:, None]
    for _ in range(4):
        x = x * db(target - lufs(x)[0]); over = np.abs(x).max(1) / db(ceil - .5); g = 1 / np.maximum(1, over); w = int(.004 * SR)
        from scipy.ndimage import minimum_filter1d, uniform_filter1d
        g = uniform_filter1d(minimum_filter1d(g, 2 * w), w); x = x * g[:, None]
    return x
def save(x, name):
    p = os.path.join(OUT, name); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', p], input=x.astype(np.float32).tobytes(), check=True); print(name, 'LUFS %.1f, crête vraie %.1f dBFS' % lufs(x))
save(master(vs + M * db(-7.0 * ve)[:, None] + F * db(-4.5 * ve)[:, None]), 'mix.wav')
save(master(M * db(1.5) + F * db(1)), 'mix-sans-voix.wav')
for n_, x in (('voix', vs), ('musique', M), ('bruitages', F)): save(x[:N], f'stem-{n_}.wav')
