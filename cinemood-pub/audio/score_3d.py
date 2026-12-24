#!/usr/bin/env python3
"""Bande-son du motion design 3D (film3d/src/motion.js), 21 s, 120 BPM. Les bruitages reprennent les courbes de l'image.
usage : python3 score_3d.py sortie.wav"""
import math
import sys

import numpy as np
from scipy.io import wavfile

import dsp
import score_mograph as MG
import samples as S
import score_motion as SM
DUR = 21.0
dsp.DUR = DUR
dsp.N = int(dsp.SR * DUR)
from dsp import *  # noqa: F401,F403,E402
N = dsp.N
from score_motion import pluck, kick_synth, thump, swish, bloop  # noqa: E402
from score_mograph import pop, stab, rev_cym, CH  # noqa: E402
from score_explainer import scan  # noqa: E402,F401
dsp.DUR, dsp.N, SM.N, MG.N = DUR, N, N, N
CHS = dict(CH)
CHS['Em'] = ([55, 59, 64, 67], 28)


def inverse(fn, v, a, b):
    """instant où la courbe croissante fn atteint v"""
    for _ in range(40):
        m = (a + b) / 2
        a, b = (m, b) if fn(m) < v else (a, m)
    return a


def io(x):
    x = min(1, max(0, x))
    return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2


def mixer(stems, gains, wet, duck, path, dur, cible=-14.0, voix=None):
    mix = sum(stems[k] * gains[k] for k in stems) + wet
    mix = peak(hp(mix, 32, 2), 48, -3.0, 0.8)
    mix = compress(peak(mix, 2800, 1.5, 0.7), -16, 2.0, 0.008, 0.12)
    mix = soft(mix * 0.95, 1.05)
    t = np.arange(mix.shape[1]) / SR
    mix *= np.clip((dur - 0.02 - t) / 0.6, 0, 1) ** 1.5 * np.clip(t / 0.004, 0, 1)
    import pyloudnorm as pyln
    m = pyln.Meter(SR)
    for _ in range(2):
        mix *= 10 ** ((cible - m.integrated_loudness(mix.T)) / 20)
        mix = limiter(mix, 10 ** (-1.5 / 20), tp=True)
    print(f'{m.integrated_loudness(mix.T):.1f} LUFS, crête {20 * np.log10(np.abs(mix).max()):.1f} dBFS')
    if path:
        wavfile.write(path, SR, (np.clip(mix.T, -1, 1) * 32767).astype(np.int16))
    return mix


def build(out):
    piano, strings = S.Piano(), S.GM('string_ensemble_1')
    BD, SD, CP = S.k808('BD/BD2550'), S.k808('SD/SD5050'), S.k808('CP/CP')
    CHH, OHH, CY = S.k808('CH/CH'), S.k808('OH/OH25'), S.k808('CY/CY5050')
    UI = {k: S.ui(*k.split('/')) for k in ('mechanical/typing', 'minimal/press', 'minimal/check', 'mechanical/select', 'glass/success', 'mechanical/snap', 'mechanical/drop', 'mechanical/lock')}
    DR, BS, MU, PN, FX, IMP = (bus() for _ in range(6))
    kicks, hall, room = [], make_hall((2.6, 2.0, 1.2), 0.02, seed=5), make_hall((0.6, 0.45, 0.3), 0.005, seed=17)

    def kick(t, g=1.0):
        add(DR, BD * 0.8, t, g)
        add(DR, kick_synth(), t, g * 0.9)
        kicks.append(t)

    def hit(t, g=1.0, cym=0.7):
        kick(t, g)
        add(IMP, sub_drop(1.6, 90, 34, 0.7), t, g)
        add(IMP, crack(0.4), t, g)
        add(DR, CY * 0.6, t, g * cym)

    # 0–3,5 s : le tunnel
    for i in range(6):
        t = i * 0.5 or 0.03
        kick(t, 0.75)
        add(BS, analog_bass(33 + 12, 0.42, 0.7, cutoff=300 + 160 * i, env_amt=900, sub=0.4), t)
    for i in range(24):
        add(DR, CHH * 0.2 * (0.9, 0.35, 0.6, 0.35)[i % 4], i * 0.125, pan=0.35 * (-1) ** i)
    for i in range(12):  # affiches qui passent à gauche et à droite
        s = (-1) ** i
        add(FX, whoosh(0.34, 0.2, up=False, f0=300, f1=4200, pan0=0.1 * s, pan1=0.95 * s, tone=False), 0.05 + i * 0.235)
    for m, g in ((57, .8), (64, .7), (69, .6)):
        add(MU, strings.note(m, 3.0, 0.5, attack=0.4, gain=g * 1.6), 0.0)
    for k in range(3):
        add(FX, pop((69, 72, 76)[k], 0.3), 0.04 + k * 0.22)
    add(FX, whoosh(0.62, 0.95, up=True, f0=180, f1=8000, pan0=-0.2, pan1=0.2), 1.12)  # on traverse le texte
    hit(1.5, 0.7, 0.4)
    v = lambda t: 30 * io((t - 1.62) / (2.75 - 1.62))
    for k in range(1, 31):
        add(FX, tick(2100 + k * 55, 0.2 + 0.006 * k, 0.012), inverse(v, k - 0.02, 1.62, 2.75), pan=-0.15)
    add(FX, riser(1.1, 0.4, 300, 7000), 1.65)
    hit(2.75, 1.0, 0.5)
    add(FX, UI['mechanical/lock'] * 0.55, 2.74)
    add(MU, stab('Am', 0.5, 0.5), 2.75)
    add(FX, suck(0.5, 0.95), 3.0)
    add(FX, whoosh(0.5, 0.5, up=True, f0=200, f1=9000, pan0=-0.7, pan1=0.7), 2.98)

    # 3,5–6 s : la promesse (silence, puis les lettres tombent)
    lignes = [(3.56, 0.032, 'TON HUMEUR'), (3.90, 0.032, 'CHOISIT TON'), (4.20, 0.04, 'CINÉMA')]
    for li, (t0, pas, txt) in enumerate(lignes):
        L = txt.replace(' ', '')
        for i in range(len(L)):
            t = t0 + i * pas + 0.2
            p = (i / len(L) - 0.5) * 1.1
            add(IMP, thump(0.5 if li < 2 else 0.8, 150 - 20 * li, 60), t, pan=p)
            add(FX, bp(noise(0.05), 700, 3800) * env_exp(0.05, 0.011) * 0.35, t, pan=p)
    for t, g in ((4.62, 0.5), (4.70, 0.25), (4.76, 0.55), (4.92, 0.9)):  # le néon accroche
        add(FX, relay(g), t)
    add(FX, crackle(0.36, 260, 0.35), 4.60)
    hum_ = (sine(100, 1.35) * 0.5 + sine(200, 1.35) * 0.3 + sine(300, 1.35) * 0.12) * env_asr(1.35, 0.02, 0.3)
    add(FX, hum_ * 0.12, 4.9)
    add(IMP, sub_drop(2.0, 80, 32, 0.8), 4.92)
    for m in CHS['Fmaj7'][0] + [41]:
        add(PN, piano.note(m, 0.42, 1.6, 1.0), 4.92)
        add(MU, strings.note(m, 1.3, 0.7, attack=0.12, gain=1.4), 4.92)
    add(PN, piano.note(76, 0.4, 1.2, 1.0), 5.25)
    add(FX, riser(0.6, 0.5, 400, 9000), 5.42)
    add(FX, whoosh(0.55, 0.8, up=True, f0=200, f1=9000, pan0=0, pan1=0), 5.5)

    # 6–9,5 s : la roue des humeurs ; un cran par ticket
    hit(6.0, 1.0)

    def idx(t):
        u = min(1, max(0, (t - 5.9) / (8.02 - 5.9)))
        return -22 + 30 * (1 - (1 - u) ** 2.7)
    for k in range(-20, 9):
        t = inverse(idx, k - 0.5 if k < 8 else 7.6, 5.9, 8.02)
        if t < 6.02:
            continue
        add(FX, S.repitch(UI['mechanical/select'], -3 + (k + 20) * 0.22) * (0.22 + 0.012 * (k + 20)), t, pan=0.1)
        add(FX, tick(1500 + 40 * (k + 20), 0.16, 0.01), t)
    hit(8.0, 0.95)
    for j, m in enumerate((69, 72, 76, 81)):
        add(PN, pluck(m, 0.4, 0.2), 8.02 + j * 0.03)
        add(PN, piano.note(m, 0.4, 1.0, 1.0), 8.02)
    add(FX, UI['glass/success'] * 0.32, 8.04)
    add(FX, whoosh(0.6, 0.6, up=True, f0=250, f1=6000, pan0=-0.4, pan1=0.5), 8.68)
    add(FX, whoosh(0.55, 0.6, up=False, f0=200, f1=5000, pan0=0.5, pan1=0), 8.92)
    add(FX, UI['mechanical/drop'] * 0.7, 9.46)  # le ticket entre dans le téléphone
    add(IMP, thump(1.0, 130, 48), 9.5)

    # 9,5–13,5 s : sept questions, une note par question
    notes = (69, 72, 74, 76, 79, 81)
    for i in range(6):
        t = 9.5 + i * 0.5
        s = -1 if i % 2 == 0 else 1
        add(FX, UI['minimal/press'] * 0.5, t)
        add(FX, pop(notes[i], 0.34), t + 0.01)
        add(PN, pluck(notes[i] + 12, 0.3, 0.14), t + 0.02)
        add(FX, swish(0.22, 0.3, 900, 6000, 0, 0.3 * s), t + 0.12)
        add(FX, whoosh(0.5, 0.42, up=True, f0=300, f1=6500, pan0=0.2 * s, pan1=0.95 * s, tone=False), t + 0.45)
    hit(12.5, 0.9, 0.5)
    add(PN, pluck(84, 0.4, 0.2), 12.52)
    add(FX, whoosh(0.62, 0.55, up=True, f0=220, f1=6000, pan0=-0.7, pan1=0.7), 12.5)
    for i in range(9):
        add(FX, tick(2400 + i * 60, 0.13, 0.01), 12.44 + i * 0.022)
    add(FX, riser(0.9, 0.55, 400, 9500), 12.6)
    rev_cym(FX, CY, room, 13.5, 0.6, 0.9)

    # 13,5–17 s : le résultat
    hit(13.5, 1.1)
    for i in range(5):
        add(FX, whoosh(0.5, 0.36, up=False, f0=300, f1=6000, pan0=0, pan1=(0, -0.8, 0.8, -0.5, 0.5)[i], tone=False), 13.5 + i * 0.07)
        add(IMP, thump(0.55, 130, 55), 14.05 + i * 0.07, pan=(0, -0.6, 0.6, -0.4, 0.4)[i])
    m97 = lambda t: 97 * (1 - (1 - min(1, max(0, (t - 14.05) / 0.95))) ** 3)
    for k in range(3, 98, 3):
        add(FX, tick(1700 + k * 18, 0.15, 0.011), inverse(m97, k, 14.05, 15.0), pan=0.3)
    add(FX, UI['glass/success'] * 0.42, 15.0)
    for j, m in enumerate((72, 76, 79, 84)):
        add(PN, piano.note(m, 0.42, 1.0, 1.0), 15.0 + j * 0.012)
    for i in range(4):  # quatre autres s'allument
        add(FX, pop((76, 79, 81, 84)[i], 0.34), 15.3 + i * 0.1, pan=(-0.5, 0.5, -0.35, 0.35)[i])
        add(FX, relay(0.25), 15.3 + i * 0.1, pan=(-0.5, 0.5, -0.35, 0.35)[i])
    add(FX, whoosh(0.5, 0.95, up=True, f0=200, f1=9000, pan0=-0.3, pan1=0), 16.52)
    rev_cym(FX, CY, room, 17.0, 0.6, 0.9)

    # 17–21 s : la signature (la–do–mi–ré, résolue sur le la)
    hit(17.0, 1.15, 0.9)
    add(FX, whoosh(0.8, 0.45, up=False, f0=180, f1=6000, pan0=0, pan1=0), 17.0)
    for m in (45, 52, 57, 60, 64):
        add(MU, strings.note(m, 3.6, 0.9, attack=0.2, gain=1.5), 17.0)
    add(PN, piano.note(33, 0.5, 3.6, 1.3), 17.0)
    for j, m in enumerate((69, 72, 76, 74)):
        t = 17.5 + j * 0.25
        add(PN, piano.note(m + 12, 0.45, 0.8, 1.2), t)
        add(PN, piano.note(m, 0.35, 0.8, 1.0), t)
    for i in range(4):
        add(FX, pop((69, 72, 76, 81)[i], 0.22), 17.45 + i * 0.05, pan=(i - 1.5) * 0.3)
        add(FX, relay(0.3), 17.95 + i * 0.06, pan=(i - 1.5) * 0.3)
    add(FX, swish(0.3, 0.3, 700, 5000), 18.16)
    add(IMP, thump(0.8, 130, 52), 18.34)
    for m, g in ((81, .5), (76, .4), (72, .4), (57, .45)):
        add(PN, piano.note(m, g, 2.6, 1.3), 18.5)
    for i in range(22):
        add(FX, S.repitch(UI['mechanical/typing'], rng.uniform(-1, 1)) * 0.2, 18.62 + i * 0.014 * 1.6)
    add(FX, UI['minimal/press'] * 0.6, 19.5)
    add(FX, UI['minimal/check'] * 0.35, 19.72)
    add(PN, piano.note(93, 0.3, 1.2, 1.2), 19.72)

    # le groove
    prog = [(6.0, 'Am'), (7.0, 'F'), (8.0, 'C'), (9.0, 'G'), (9.5, 'Am'), (10.5, 'F'), (11.5, 'C'), (12.5, 'G'), (13.5, 'Am'), (14.5, 'F'), (15.0, 'C'), (16.0, 'G')]

    def accord(t):
        return [n for a, n in prog if t >= a - 1e-9][-1]
    for i in range(22):
        t = 6.0 + i * 0.5
        if t not in (6.0, 8.0, 12.5, 13.5):
            kick(t, 0.95)
        if i % 2:
            add(DR, CP * 0.8, t)
            add(DR, SD * 0.4, t)
        add(MU, stab(accord(t + .25), 0.2, 0.26), t + 0.25)
    for i in range(88):
        t = 6.0 + i * 0.125
        add(DR, CHH * 0.25 * (0.9, 0.35, 0.6, 0.35)[i % 4], t, pan=0.3)
        if i % 4 == 2:
            add(DR, OHH * 0.2, t, pan=-0.3)
    for i in range(44):
        t = 6.0 + i * 0.25
        r = CHS[accord(t)][1]
        add(BS, analog_bass(r + 12 + (12 if i % 4 == 3 else 0), 0.22, 0.78 * (0.9 if i % 2 == 0 else 0.6), cutoff=620, env_amt=1900, sub=0.24), t)
        n = CHS[accord(t)][0]
        add(PN, pluck(n[(0, 2, 1, 3, 2, 1, 3, 2)[i % 8] % len(n)] + 12, 0.2, 0.07), t, pan=0.25 * (-1) ** i)
    for a, n in prog:
        for m in CHS[n][0]:
            add(MU, strings.note(m, 1.0, 0.35, attack=0.08, gain=0.8), a)

    duck = duck_env(kicks, 0.28, 0.6, 0.075)
    BS *= duck
    MU *= 1 - 0.4 * (1 - duck)
    MU, PN, FX = hp(MU, 130), hp(PN, 60), hp(FX, 90)
    DR = soft(DR * 1.05, 1.2)
    wet = reverb(MU * 0.3 + PN * 0.32 + FX * 0.14 + IMP * 0.2, hall) * 0.42 + reverb(DR * 0.1, room) * 0.3
    mixer({'d': DR, 'b': BS, 'm': MU, 'p': PN, 'f': FX, 'i': IMP}, {'d': .3, 'b': .58, 'm': .95, 'p': 1.25, 'f': 1.0, 'i': .55}, wet, duck, out, DUR)


if __name__ == '__main__':
    build(sys.argv[1])
