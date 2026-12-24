#!/usr/bin/env python3
"""Bande-son du motion design 3D (film3d/src/motion.js), 21 s, 120 BPM. Musique jouée par code, bruitages enregistrés
(bruitages.py) calés sur les courbes de l'image.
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
from score_motion import pluck, kick_synth  # noqa: E402
from score_mograph import stab, CH  # noqa: E402
import score_explainer  # noqa: F401,E402
from bruitages import Pose  # noqa: E402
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
    CHH, OHH = S.k808('CH/CH'), S.k808('OH/OH25')
    DR, BS, MU, PN, FX, IMP = (bus() for _ in range(6))
    kicks, gros, hall, room = [], [], make_hall((2.6, 2.0, 1.2), 0.02, seed=5), make_hall((0.6, 0.45, 0.3), 0.005, seed=17)

    def kick(t, g=1.0):
        add(DR, BD * 0.8, t, g)
        add(DR, kick_synth(), t, g * 0.9)
        kicks.append(t)

    # ---------- musique ----------
    for i in range(6):
        t = i * 0.5 or 0.03
        kick(t, 0.75)
        add(BS, analog_bass(33 + 12, 0.42, 0.7, cutoff=300 + 160 * i, env_amt=900, sub=0.4), t)
    for i in range(24):
        add(DR, CHH * 0.2 * (0.9, 0.35, 0.6, 0.35)[i % 4], i * 0.125, pan=0.35 * (-1) ** i)
    for m, g in ((57, .8), (64, .7), (69, .6)):
        add(MU, strings.note(m, 3.0, 0.5, attack=0.4, gain=g * 1.6), 0.0)
    add(MU, stab('Am', 0.5, 0.5), 2.75)
    for m in CHS['Fmaj7'][0] + [41]:
        add(PN, piano.note(m, 0.42, 1.6, 1.0), 4.92)
        add(MU, strings.note(m, 1.3, 0.7, attack=0.12, gain=1.4), 4.92)
    add(PN, piano.note(76, 0.4, 1.2, 1.0), 5.25)
    for t, g in ((1.5, .7), (2.75, 1), (6.0, 1), (8.0, .95), (12.5, .9), (13.5, 1.1), (17.0, 1.15)):
        kick(t, g)
    for j, m in enumerate((69, 72, 76, 81)):
        add(PN, pluck(m, 0.4, 0.2), 8.02 + j * 0.03)
        add(PN, piano.note(m, 0.4, 1.0, 1.0), 8.02)
    for i, m in enumerate((69, 72, 74, 76, 79, 81)):  # une note par question
        add(PN, pluck(m + 12, 0.3, 0.16), 9.52 + i * 0.5)
        add(PN, piano.note(m, 0.34, 0.5, 0.8), 9.51 + i * 0.5)
    add(PN, pluck(84, 0.4, 0.2), 12.52)
    for j, m in enumerate((72, 76, 79, 84)):
        add(PN, piano.note(m, 0.42, 1.0, 1.0), 15.0 + j * 0.012)
    for m in (45, 52, 57, 60, 64):
        add(MU, strings.note(m, 3.6, 0.9, attack=0.2, gain=1.5), 17.0)
    add(PN, piano.note(33, 0.5, 3.6, 1.3), 17.0)
    for j, m in enumerate((69, 72, 76, 74)):  # la signature : la, do, mi, ré, résolue sur le la
        t = 17.5 + j * 0.25
        add(PN, piano.note(m + 12, 0.45, 0.8, 1.2), t)
        add(PN, piano.note(m, 0.35, 0.8, 1.0), t)
    for m, g in ((81, .5), (76, .4), (72, .4), (57, .45)):
        add(PN, piano.note(m, g, 2.6, 1.3), 18.5)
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
    MU, PN = hp(MU, 130), hp(PN, 60)
    DR = soft(DR * 1.05, 1.2)
    G = {'d': .3, 'b': .58, 'm': .95, 'p': 1.25}
    st = {'d': DR, 'b': BS, 'm': MU, 'p': PN}
    import pyloudnorm as pyln
    ref = pyln.Meter(SR).integrated_loudness(sum(st[k] * G[k] for k in st).T)
    pose = Pose(ref)

    # ---------- bruitages ----------
    def impact(t, taille, pan=0.0):
        """un impact = transitoire + corps + grave + queue, comme en bande-annonce"""
        gros.append((t, taille))
        if taille == 1:  # ponctuation
            pose(IMP, 'impact-heavy-hard', t, -2, pan)
            pose(IMP, 'bass-sub-drop-short', t, -5)
        elif taille == 2:  # changement de scène
            pose(IMP, 'impact-deep-hard', t, -1, pan)
            pose(IMP, 'vcsl-grosse_caisse_v7', t, -3, coupe=1.2)
            pose(IMP, 'bass-sub-drop-short', t, -4)
            pose(FX, 'vcsl-cymbale_f', t, -7, coupe=1.6, bas=500)
        else:  # révélation
            pose(IMP, 'cinematic-drum-massive' if taille > 3 else 'cinematic-drum-big', t, 1)
            pose(IMP, 'vcsl-grosse_caisse_ff', t, -2, coupe=1.8)
            pose(IMP, 'bass-sub-drop-medium', t, -2, coupe=1.6)
            pose(FX, 'cinematic-metal-big', t, -5, semis=-3, haut=5000)
            pose(FX, 'vcsl-cymbale2_f', t, -4, coupe=2.6, bas=400)

    def montee(t, forte=True):
        """aspiration avant l'impact : cymbale, souffle inversé, montée"""
        pose(FX, 'vcsl-cymbale_monte_15', t - .02, -1 if forte else -5, coupe=.05, bas=300)
        pose(FX, 'reverse-whoosh-medium-strong', t, 1 if forte else -2)
        pose(FX, 'riser-1s-strong', t, -2 if forte else -6, coupe=.04)

    # 0–3,5 s : le tunnel. Du papier et de l'air, d'une oreille à l'autre
    impact(0.03, 2)
    pose(FX, 'bass-rumble-medium', 0.0, -8, sur='debut')
    pose(FX, 'vcsl-ocean', 0.0, -13, coupe=3.2, bas=250, haut=7000, sur='debut')
    for k in range(3):
        pose(IMP, 'impact-medium-firm', 0.05 + k * 0.22, -1, (-.3, .3, 0)[k], semis=k)
    papier = ('props-page-turn', 'whoosh-fast-medium', 'foley-paper-slide', 'whoosh-fast-soft', 'foley-card-slide', 'swish-soft')
    for i in range(12):
        pose(FX, papier[i % 6], 0.17 + i * 0.235, -4.5, 0.85 * (-1) ** i, varie=1.5)
    pose(FX, 'reverse-whoosh-medium-strong', 1.5, 1)  # on traverse le texte
    pose(FX, 'whoosh-medium-hard', 1.52, 2)
    impact(1.5, 1)
    v = lambda t: 30 * io((t - 1.62) / (2.75 - 1.62))
    for k in range(1, 31):
        pose(FX, 'data-tick', inverse(v, k - 0.02, 1.62, 2.75), -9 + k * .12, -0.15, semis=-3 + k * .3)
    pose(FX, 'riser-1s-soft', 2.75, -7, coupe=.05)
    impact(2.75, 2)
    pose(FX, 'mechanical-lock-heavy', 2.75, -3)
    pose(FX, 'reverse-whoosh-short-strong', 3.46, 2)
    pose(FX, 'move-zoom-out', 2.98, -4, sur='debut')

    # 3,5–6 s : silence, puis les lettres tombent et le néon accroche
    for li, (t0, pas, txt) in enumerate([(3.56, 0.032, 'TON HUMEUR'), (3.90, 0.032, 'CHOISIT TON'), (4.20, 0.04, 'CINÉMA')]):
        L = txt.replace(' ', '')
        for i in range(len(L)):
            pose(FX, ('impact-light-firm', 'foley-card-touch', 'impact-light-hard')[i % 3], t0 + i * pas + 0.2, -9 if li < 2 else -5, (i / len(L) - 0.5) * 1.1, semis=-2 * li, varie=1)
        pose(IMP, 'impact-heavy-firm', t0 + (len(L) - 1) * pas + .2, (-2, -1, 3)[li], (-.2, .2, 0)[li], semis=-li)
    for t, g in ((4.62, -8), (4.70, -12), (4.76, -7)):
        pose(FX, 'digital-interference', t, g, coupe=.055, bas=700, sur='debut', semis=2)
        pose(FX, 'mechanical-switch-light', t, g)
    pose(FX, 'mechanical-switch-heavy', 4.92, 0)
    pose(IMP, 'boom-hit-strong', 4.92, 2)
    pose(FX, 'shimmer-medium-soft', 4.94, -9, tonal=True)
    pose(FX, 'whoosh-slow-hard', 5.86, 1)
    montee(6.0)

    # 6–9,5 s : la roue des humeurs, un cran par ticket
    impact(6.0, 3)
    pose(FX, 'move-spin', 6.02, -8, semis=-8, sur='debut')

    def idx(t):
        u = min(1, max(0, (t - 5.9) / (8.02 - 5.9)))
        return -22 + 30 * (1 - (1 - u) ** 2.7)
    prec = 6.0
    for k in range(-20, 9):
        t = inverse(idx, k - 0.5 if k < 8 else 7.6, 5.9, 8.02)
        if t < 6.05 or t - prec < .035:
            continue
        lent = min(1, (t - prec) / .2)
        prec = t
        pose(FX, 'mechanical-latch-light' if lent > .4 else 'click-latch-medium', t, -9 + 6 * lent, 0.1, varie=.6)
        pose(FX, 'foley-card-touch', t, -14 + 6 * lent, -0.1, varie=1)
    impact(8.0, 2)
    pose(FX, 'mechanical-latch-heavy', 8.0, 1)
    pose(FX, 'shimmer-medium-bright', 8.03, -7, tonal=True)
    pose(FX, 'foley-card-slide', 8.68, -3, -0.2, sur='debut')
    pose(FX, 'whoosh-medium-medium', 8.95, 0, 0.35)
    pose(FX, 'whoosh-medium-hard', 9.3, 0, 0.1)
    pose(FX, 'mechanical-slider-light', 9.48, -3)
    pose(IMP, 'impact-deep-soft', 9.5, 2)
    pose(FX, 'mechanical-latch-heavy', 9.51, -1)

    # 9,5–13,5 s : sept questions, un doigt, un ticket, un souffle
    for i in range(6):
        t, s = 9.5 + i * 0.5, -1 if i % 2 == 0 else 1
        if i:
            pose(FX, 'click-tap-firm', t, 0)
            pose(IMP, 'impact-medium-soft', t, -1)
        pose(FX, 'foley-card-slide', t + .12, -5, 0.25 * s, varie=1.2, sur='debut')
        pose(FX, ('whoosh-fast-medium', 'swish-medium', 'whoosh-fast-hard')[i % 3], t + .6, -1.5, 0.8 * s, varie=1)
    impact(12.5, 2)
    pose(FX, 'click-tap-firm', 12.5, 0)
    pose(FX, 'whoosh-medium-medium', 12.72, 0, 0.2)
    pose(FX, 'move-zoom-in', 13.46, 0)
    montee(13.5)

    # 13,5–17 s : le résultat
    impact(13.5, 3)
    pose(FX, 'vcsl-gong_moyen', 13.5, -8, coupe=2.5)
    for i in range(5):
        p = (0, -0.7, 0.7, -0.45, 0.45)[i]
        pose(FX, 'props-page-turn' if i % 2 else 'foley-card-slide', 13.55 + i * 0.07, -5, p, varie=1.5, sur='debut')
        pose(IMP, 'impact-medium-firm', 14.05 + i * 0.07, -3 + (i == 0) * 3, p, semis=i * .7)
        pose(FX, 'foley-card-touch', 14.05 + i * 0.07, -7, p, varie=1)
    m97 = lambda t: 97 * (1 - (1 - min(1, max(0, (t - 14.05) / 0.95))) ** 3)
    prec = 0
    for k in range(3, 98, 3):
        t = inverse(m97, k, 14.05, 15.0)
        if t - prec > .018:
            pose(FX, 'data-tick', t, -10, 0.3, semis=-2 + k * .07)
            prec = t
    impact(15.0, 1)
    pose(FX, 'data-number-land', 15.0, 0, 0.15, tonal=True)
    pose(FX, 'shimmer-medium-bright', 15.03, -6, tonal=True)
    for i in range(4):  # quatre autres s'allument
        p = (-0.55, 0.55, -0.35, 0.35)[i]
        pose(FX, 'appear-flip-quick', 15.3 + i * 0.1, -4, p, semis=i * .8)
        pose(FX, 'mechanical-switch-light', 15.3 + i * 0.1, -8, p)
    pose(FX, 'whoosh-slow-hard', 16.86, 2)
    montee(17.0)

    # 17–21 s : la signature
    impact(17.0, 4)
    pose(IMP, 'bass-sub-drop-long', 17.0, -5)
    pose(FX, 'vcsl-gong_grave', 17.0, -5, coupe=3.4)
    for i in range(4):
        pose(IMP, 'impact-medium-firm', 17.45 + i * 0.05, -3, (i - 1.5) * 0.3, semis=i * .8)
        pose(FX, 'click-rocker-medium', 17.95 + i * 0.06, -8, (i - 1.5) * 0.3, varie=.5)
    pose(FX, 'swish-medium', 18.24, -5)
    pose(IMP, 'impact-heavy-soft', 18.36, 1)
    pose(FX, 'mechanical-latch-light', 18.36, -4)
    pose(FX, 'keyboard-typing-quick-short', 18.62, -7, coupe=.5, sur='debut')
    pose(FX, 'click-mouse-firm', 19.5, -1)
    pose(FX, 'shimmer-long-soft', 19.7, -8, tonal=True)

    # la musique s'efface de 3 dB au moment des révélations, pour laisser la place à l'impact
    place = np.ones(N)
    tt = np.arange(N) / SR
    for t, g in gros:
        if g > 1:
            place *= 1 - (.18 if g == 2 else .3) * np.where(tt >= t, np.exp(-(tt - t) / .22), np.clip(1 - (t - tt) / .05, 0, 1))
    for k in ('b', 'm', 'p'):
        st[k] = st[k] * place
    FX, IMP = compress(hp(FX, 60), -20, 1.8, 0.01, 0.1), soft(IMP, 1.05)
    wet = reverb(st['m'] * 0.3 + st['p'] * 0.32, hall) * 0.42 + reverb(st['d'] * 0.1 + FX * .22 + IMP * .06, room) * 0.35 + reverb(FX * .05, hall) * .3
    L = lambda x: pyln.Meter(SR).integrated_loudness(x.T)
    print(f"musique {ref:.1f} LUFS, bruitages {L(FX + IMP):.1f} LUFS, {len(pose.liste)} sons posés, {len(set(n for _, n, _ in pose.liste))} enregistrements")
    return mixer({**st, 'f': FX, 'i': IMP}, {**G, 'f': 1.0, 'i': 1.0}, wet, duck, out, DUR), pose.liste


if __name__ == '__main__':
    build(sys.argv[1])
