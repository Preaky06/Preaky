#!/usr/bin/env python3
"""Bande-son du motion design 3D (film3d/src/motion.js), 21 s, 120 BPM. Musique enregistrée (musiques.py) remontée
sur les coupes, bruitages enregistrés (bruitages.py) calés sur les courbes de l'image.
usage : python3 score_3d.py sortie.wav [neon|orchestre]"""
import math
import sys

import numpy as np
from scipy.io import wavfile

import dsp
import score_mograph as MG
import score_motion as SM
DUR = 21.0
dsp.DUR = DUR
dsp.N = int(dsp.SR * DUR)
from dsp import *  # noqa: F401,F403,E402
N = dsp.N
from score_mograph import CH  # noqa: E402
import score_explainer  # noqa: F401,E402
from bruitages import Pose  # noqa: E402
from musiques import MUSIQUES, monte  # noqa: E402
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


def build(out, style='neon'):
    mus, coup = monte(style, N)
    FX, IMP = bus(), bus()
    gros, hall, room = [], make_hall((2.6, 2.0, 1.2), 0.02, seed=5), make_hall((0.6, 0.45, 0.3), 0.005, seed=17)
    import pyloudnorm as pyln
    lufs = lambda x: pyln.Meter(SR).integrated_loudness(x.T)
    mus *= (g := 10 ** ((-15 - lufs(mus)) / 20))
    ref = lufs(mus)
    pose = Pose(ref, MUSIQUES[style]['notes'])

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
    pose(FX, 'swish-medium', 18.24, -1)
    pose(IMP, 'impact-heavy-soft', 18.36, 1)
    pose(FX, 'mechanical-latch-light', 18.36, -4)
    pose(FX, 'keyboard-typing-quick-short', 18.62, -1, coupe=.5, sur='debut')
    pose(FX, 'click-mouse-firm', 19.5, -1)
    pose(FX, 'shimmer-long-soft', 19.7, -8, tonal=True)

    # la musique s'efface de 3 dB au moment des révélations, pour laisser la place à l'impact
    place = np.ones(N)
    tt = np.arange(N) / SR
    for t, g in gros:
        if g > 1:
            place *= 1 - (.18 if g == 2 else .3) * np.where(tt >= t, np.exp(-(tt - t) / .22), np.clip(1 - (t - tt) / .05, 0, 1))
    mus *= place
    FX, IMP = compress(hp(FX, 60), -20, 1.8, 0.01, 0.1), soft(IMP, 1.05)
    apres = sum(np.clip((tt - q + .01) / .02, 0, 1) * (tt < q + 3) for q in MUSIQUES[style]['queues'])  # l'écho n'existe qu'après l'arrêt
    wet = reverb(coup * g, hall) * .9 * np.clip(apres, 0, 1) + reverb(FX * .22 + IMP * .06, room) * 0.35 + reverb(FX * .05, hall) * .3
    print(f"{style} : musique {ref:.1f} LUFS, bruitages {lufs(FX + IMP):.1f} LUFS, {len(pose.liste)} sons posés, {len(set(n for _, n, _ in pose.liste))} enregistrements")
    st = {'m': mus, 'f': FX, 'i': IMP}
    return mixer(st, dict.fromkeys(st, 1.0), wet, None, out, DUR), pose.liste, st


if __name__ == '__main__':
    build(sys.argv[1], *sys.argv[2:3])
