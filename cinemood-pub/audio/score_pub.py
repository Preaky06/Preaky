#!/usr/bin/env python3
"""Bande-son de la publicité 3D (film3d/src/pub.js), 30,5 s, 120 BPM : voix off, musique, bruitages enregistrés (bruitages.py) calés sur l'image.
usage : python3 score_pub.py <dossier des voix> sortie.wav [sans-voix]
sans-voix : la musique garde sa place en creux aux moments des répliques, pour y poser une autre voix"""
import json
import math
import re
import sys
import wave

import numpy as np
import pyloudnorm as pyln
from scipy import signal
from scipy.io import wavfile

import dsp
import samples as S
import score_mograph as MG
import score_motion as SM
T = json.loads(re.search(r'TEMPO = (\{.*\})', open('../film3d/src/tempo.js').read(), re.S).group(1))
DUR = T['duree']
dsp.DUR, dsp.N = DUR, int(dsp.SR * DUR)
from dsp import *  # noqa: F401,F403,E402
N = dsp.N
from score_motion import pluck, kick_synth  # noqa: E402
from score_mograph import stab  # noqa: E402
import score_explainer  # noqa: F401,E402
dsp.DUR, dsp.N, SM.N, MG.N = DUR, N, N, N
from score_3d import mixer, CHS, inverse  # noqa: E402
from bruitages import Pose  # noqa: E402
dsp.DUR, dsp.N, SM.N, MG.N = DUR, N, N, N
C = T['coupes']


def voix(f):
    w = wave.open(f)
    x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
    x = signal.resample_poly(x, 160, 147) if w.getframerate() == 44100 and SR == 48000 else x
    x = hp(x, 85)
    x = x + bp(x, 2600, 5200) * 0.28 + bp(x, 150, 260) * 0.15  # présence, corps
    n = int(.35 * SR)
    r = np.random.default_rng(4).standard_normal(n) * np.exp(-np.arange(n) / SR / .06)
    r = lp(r, 6000)
    for d, g in ((.007, 5), (.013, 3.5), (.021, 2.5)):
        r[int(d * SR)] += g
    y = signal.fftconvolve(x, r / np.sqrt((r ** 2).sum()))[:len(x) + n // 2]
    x = np.concatenate([x, np.zeros(len(y) - len(x))]) + y * .1
    e = np.sqrt(signal.lfilter([1 - .9995], [1, -.9995], x ** 2)) + 1e-6
    x = x * np.minimum(1, (.12 / e)) ** .45
    return x / np.sqrt((x[np.abs(x) > .02] ** 2).mean()) * .13


def bruitages(pose, FX, IMP):
    """tous les gestes de l'image, avec des sons enregistrés ; niveaux en dB par rapport à la musique"""
    rng = np.random.default_rng(3)
    papier = ('cc0-paper-01', 'props-page-turn', 'cc0-paper-02', 'foley-card-slide', 'cc0-paper-03', 'foley-paper-slide', 'cc0-paper-04')

    def horloge(k, t, db, pan=.15, **o):
        pose(FX, 'horloge-tac' if k % 2 else 'horloge-tic', t, db, pan, **o)

    def impact(t, taille):
        if taille == 2:  # changement de décor
            pose(IMP, 'impact-deep-hard', t, -2)
            pose(IMP, 'vcsl-grosse_caisse_v7', t, -4, coupe=1.2)
            pose(IMP, 'bass-sub-drop-short', t, -5)
            pose(FX, 'vcsl-cymbale_f', t, -8, coupe=1.6, bas=500)
        else:  # le film arrive, la signature
            pose(IMP, 'cinematic-drum-big', t, 0)
            pose(IMP, 'vcsl-grosse_caisse_ff', t, -3, coupe=1.8)
            pose(IMP, 'bass-sub-drop-medium', t, -3, coupe=1.6)
            pose(FX, 'cinematic-metal-big', t, -6, semis=-3, haut=5000)
            pose(FX, 'vcsl-cymbale2_f', t, -5, coupe=2.6, bas=400)

    def montee(t, db=0):
        pose(FX, 'vcsl-cymbale_monte_15', t - .02, db - 3, coupe=.05, bas=300)
        pose(FX, 'reverse-whoosh-medium-strong', t, db - 1)
        pose(FX, 'riser-1s-strong', t, db - 4, coupe=.04)

    # 1. le salon : l'horloge en gros plan, la main sur le plaid, le seau qui rebondit
    for k in range(9):
        horloge(k, .02 + k * .5, -5 if k < 2 else -13)
    pose(FX, 'whoosh-slow-soft', .74, -8)
    pose(FX, 'cc0-cloth-1', .66, -7, -.3, sur='debut')
    pose(FX, 'foley-fabric-touch', .9, -9, -.3)
    pose(FX, 'foley-paper-touch', 1.13, -7, .4)
    for t, db in ((1.37, -7), (1.62, -11)):  # deux rebonds
        pose(IMP, 'impact-medium-soft', t, db, .4, semis=3)
        pose(FX, 'cc0-paper-03', t, db - 4, .4, semis=5, coupe=.18)
    pose(FX, 'swish-soft', 1.8, -11)
    pose(FX, 'shimmer-short-soft', 1.93, -13, tonal=True)
    pose(FX, 'foley-plastic-touch', 2.84, -7, -.25)
    pose(FX, 'swish-soft', 2.95, -12, -.2)

    # 2. les refus : bouton de la télécommande, l'affiche arrive, le tampon tombe, l'affiche repart
    clic = [4.44] + [t + .3 for t in T['tampons'][:4]]
    for i, t in enumerate(T['tampons']):
        pose(FX, 'mechanical-switch-heavy', clic[i], -6, -.25, varie=.6)
        pose(FX, 'whoosh-fast-medium', t - .27, -4, .6, varie=1)
        pose(FX, 'foley-card-slide', t - .2, -9, .3, varie=1)
        pose(IMP, 'impact-heavy-hard', t, 1, semis=-i * .5)
        pose(IMP, 'impact-deep-firm', t, -4, coupe=.35)
        pose(FX, 'mechanical-latch-heavy', t, -5, semis=-3)
        pose(FX, 'foley-paper-touch', t + .01, -5)
        if i < 4:
            pose(FX, 'swish-medium', t + .46, -6, -.7, varie=1)
    pose(FX, 'shimmer-short-soft', T['tampons'][3] + .1, -9, tonal=True)  # « peut-être ? »
    pose(FX, 'notification-failure-low', T['tampons'][4] + .1, -6, tonal=True)  # « non. »
    pose(FX, 'faller-1s-soft', T['tampons'][4] + .38, -7, coupe=.5, sur='debut')
    pose(FX, 'cc0-paper-02', T['tampons'][4] + .5, -8)

    # 3. trente minutes : l'horloge s'emballe, le pop-corn disparaît, les affiches s'entassent, puis plus rien
    u = lambda t: 34 * (.5 - .5 * math.cos(math.pi * min(1, max(0, (t - 8.6) / 2.9))))
    for k in range(1, 34):
        horloge(k, inverse(u, k, 8.6, 11.5), -10, 0, varie=.4)
    for i in range(34):
        p = .8 * (rng.random() * 2 - 1)
        pose(FX, papier[i % 7], 8.75 + i * .085 + .03 * rng.random(), -13 + 3 * rng.random(), p, varie=2)
    for i, t in enumerate((9.0, 9.42, 9.84, 10.26)):
        pose(FX, 'foley-paper-touch', t - .1, -11, .4, varie=1)
        pose(FX, f'cc0-eat-0{i + 1}', t + .06, -4, .1)
    pose(FX, 'reverse-whoosh-medium-soft', 11.55, -7)
    pose(IMP, 'impact-deep-soft', 11.6, -4)
    pose(FX, 'foley-fabric-slide', 11.66, -10, -.2)
    for k in range(2):
        horloge(k, 11.85 + k * .5, -11, 0)

    # 4. la lueur : il sort le téléphone, l'écran s'allume, tout s'aspire vers le site
    pose(FX, 'foley-fabric-slide', 12.8, -8, .2, sur='debut')
    pose(FX, 'click-toggle-on-firm', 12.98, -5, .1)
    pose(FX, 'shimmer-medium-soft', 13.02, -6, tonal=True)
    montee(15.0, -1)

    # 5. le site : le pouce, les écrans, le ticket
    impact(15.0, 2)
    pose(FX, 'whoosh-medium-medium', 15.12, -4)
    for i, t in enumerate((15.68, 16.28, 17.46, 17.7, 17.92, 18.14, 18.38, 18.62)):
        pose(FX, 'click-tap-firm', t, 0)
        pose(IMP, 'impact-medium-soft', t, -7, semis=2)
        if i != 1:
            pose(FX, 'swipe-fast-firm', t + .06, -6, (-.3, .3)[i % 2], varie=1)
    pose(FX, 'whoosh-fast-hard', 16.36, -2)
    pose(FX, 'mechanical-latch-light', 16.48, -4)
    pose(FX, 'shimmer-short-bright', 16.46, -7, tonal=True)
    pose(FX, 'whoosh-fast-soft', 17.36, -4)
    pose(IMP, 'impact-deep-soft', 18.95, -1)
    pose(FX, 'data-number-land', 18.95, -3, tonal=True)
    pose(FX, 'shimmer-medium-bright', 18.97, -5, tonal=True)

    # 6. le film passe du téléphone à la télévision, les affiches refusées s'envolent
    pose(FX, 'swish-hard', 19.62, -4, .3)
    pose(FX, 'move-spin', 19.6, -8, semis=-5, sur='debut')
    pose(FX, 'whoosh-slow-hard', 20.1, -1, -.3)
    montee(20.38)
    impact(20.38, 3)
    for i in range(16):
        p = rng.random() * 1.8 - .9
        pose(FX, papier[i % 7], 20.42 + i * .045, -11, p, varie=2)
    for k in range(12):
        pose(FX, 'data-tick', 20.56 + .54 * (1 - (1 - k / 12) ** .33), -11, .2, semis=-2 + k * .5)
    for i in range(3):
        pose(FX, 'appear-flip-quick', 21.1 + i * .16, -6, .2, semis=i)
        pose(FX, 'mechanical-switch-light', 21.1 + i * .16, -10, .2)

    # 7. enfin : un pop-corn lancé, rattrapé, croqué
    pose(FX, 'foley-paper-touch', 23.3, -7, .4)
    pose(FX, 'swish-soft', 23.74, -4, .25)
    pose(FX, 'click-snap-soft', 24.42, -5)
    pose(FX, 'cc0-eat-03', 24.46, -3)
    pose(FX, 'cc0-eat-01', 24.62, -5)
    pose(FX, 'move-zoom-in', 25.4, -3)
    montee(25.5)

    # 8. la signature : mêmes gestes que dans le motion design
    w = lambda x: 25.5 + ((x - 17) / 1.15 if x < 18.725 else 1.5 + (x - 18.725) / .65)
    impact(25.5, 3)
    pose(FX, 'vcsl-gong_moyen', 25.5, -9, coupe=2.8)
    for i in range(4):
        pose(IMP, 'impact-medium-firm', w(17.45 + i * .05), -5, (i - 1.5) * .3, semis=i * .8)
        pose(FX, 'click-rocker-medium', w(17.95 + i * .06), -9, (i - 1.5) * .3, varie=.5)
    pose(FX, 'swish-medium', w(18.24), -5)
    pose(IMP, 'impact-heavy-soft', w(18.36), -1)
    pose(FX, 'mechanical-latch-light', w(18.36), -5)
    for t in (27.15, 27.31):  # les deux zéros
        pose(FX, 'mechanical-switch-heavy', t, -4)
        pose(FX, 'data-number-land', t, -6, tonal=True)
    pose(FX, 'click-mouse-firm', w(19.5), -2)
    pose(FX, 'shimmer-long-soft', w(19.7), -9, tonal=True)


def build(dossier, out, sans_voix=False):
    piano, strings = S.Piano(), S.GM('string_ensemble_1')
    BD, SD, CP = S.k808('BD/BD2550'), S.k808('SD/SD5050'), S.k808('CP/CP')
    CHH, OHH = S.k808('CH/CH'), S.k808('OH/OH25')
    DR, BS, MU, PN, FX, IMP, VO = (bus() for _ in range(7))
    kicks, hall, room = [], make_hall((2.4, 1.9, 1.1), 0.02, seed=5), make_hall((0.5, 0.4, 0.3), 0.004, seed=17)

    def kick(t, g=1.0):
        add(DR, BD * 0.8, t, g)
        add(DR, kick_synth(), t, g * 0.9)
        kicks.append(t)

    # voix ; la réplique 2 est découpée mot à mot et posée sur les tampons
    parle = np.zeros(N)

    def dire(x, t, g=1.0):
        a = int(t * SR)
        if sans_voix:  # un creux continu, avec une marge de chaque côté
            parle[max(0, a - int(.08 * SR)):a + len(x) + int(.05 * SR)] = 1
            return
        add(VO, stereo(x), t, g)
        parle[a:a + len(x)] = np.maximum(parle[a:a + len(x)], (np.abs(x[:max(0, min(len(x), N - a))]) > .01).astype(float))
    for k, t in T['voix'].items():
        dire(voix(f'{dossier}/v{k}.wav'), t)
    v2 = voix(f'{dossier}/v2.wav')
    for (a, b), t in zip(((0, .74), (.8, 1.5), (1.58, 1.9), (1.93, 2.46), (2.52, 3.0)), T['tampons']):
        s = v2[int(a * SR):int(b * SR)].copy()
        f = int(.012 * SR)
        s[:f] *= np.linspace(0, 1, f)
        s[-f:] *= np.linspace(1, 0, f)
        dire(s, t - 0.02, 1.1)

    # ---------- musique, avant le site ----------
    for t, m in ((0.5, 57), (1.0, 64), (1.5, 69), (2.0, 72), (2.5, 65), (3.0, 60), (3.5, 64), (4.0, 67)):  # petit air pizzicato
        add(PN, pluck(m + 12, 0.35, 0.2), t)
        add(PN, piano.note(m, 0.25, 0.5, 0.9), t)
    add(PN, pluck(83, 0.35, 0.16), 3.72)
    for i, t in enumerate(T['tampons']):  # la musique bégaie à chaque refus
        add(MU, stab(('Am', 'F', 'Am', 'F', 'Am')[i], 0.18, 0.3), t)
    for i in range(16):
        add(DR, CHH * 0.16 * (0.9, 0.4)[i % 2], 4.5 + i * 0.25, pan=0.2)
    for i in range(12):
        add(BS, analog_bass(45 - (i // 3), 0.2, 0.55, cutoff=420, env_amt=900, sub=0.3), 8.5 + i * 0.25)
    for i in range(6):
        add(MU, stab('Am' if i % 2 == 0 else 'F', 0.16, 0.2), 8.75 + i * 0.5)
    for m, g in ((57, .7), (64, .7), (69, .6), (76, .5)):
        add(MU, strings.note(m, 2.6, 0.7, attack=0.5, gain=g * 1.7), 12.9)
    for j, m in enumerate((69, 76, 81, 88)):
        add(PN, pluck(m, 0.4, 0.18), 13.02 + j * 0.07)
    for i in range(8):
        add(DR, SD * (0.05 + 0.045 * i), 14.0 + i * 0.125)

    # ---------- musique, le site puis la soirée ----------
    kick(15.0)
    for m in (72, 76, 79, 84):
        add(PN, piano.note(m, 0.38, 0.9, 1.0), 18.95)
    kick(20.38, 1.1)
    kick(25.5, 1.1)
    for m in (45, 52, 57, 60, 64):
        add(MU, strings.note(m, 4.4, 0.9, attack=0.2, gain=1.3), 25.5)
    add(PN, piano.note(33, 0.45, 4.0, 1.2), 25.5)
    for j, m in enumerate((69, 72, 76, 74)):
        add(PN, piano.note(m + 12, 0.36, 0.7, 1.1), 28.5 + j * 0.25)
        add(PN, piano.note(m, 0.3, 0.7, 1.0), 28.5 + j * 0.25)
    for m, g in ((81, .45), (76, .36), (57, .4)):
        add(PN, piano.note(m, g, 1.4, 1.2), 29.5)

    prog = [(15.0, 'Am'), (16.0, 'F'), (17.0, 'C'), (18.0, 'G'), (19.0, 'Am'), (20.0, 'F'), (21.0, 'C'), (22.0, 'G'), (23.0, 'Am'), (24.0, 'F'), (25.0, 'G')]

    def accord(t):
        return [n for a, n in prog if t >= a - 1e-9][-1]
    for i in range(21):
        t = 15.0 + i * 0.5
        if 19.5 <= t < 20.38:
            continue
        if t > 15.0:
            kick(t, 0.9)
        if i % 2:
            add(DR, CP * 0.7, t)
            add(DR, SD * 0.35, t)
        add(MU, stab(accord(t + .25), 0.2, 0.22), t + 0.25)
    for i in range(84):
        t = 15.0 + i * 0.125
        if 19.5 <= t < 20.3:
            continue
        add(DR, CHH * 0.22 * (0.9, 0.35, 0.6, 0.35)[i % 4], t, pan=0.3)
        if i % 4 == 2:
            add(DR, OHH * 0.17, t, pan=-0.3)
    for i in range(42):
        t = 15.0 + i * 0.25
        if 19.5 <= t < 20.3:
            continue
        r, n = CHS[accord(t)][1], CHS[accord(t)][0]
        add(BS, analog_bass(r + 12 + (12 if i % 4 == 3 else 0), 0.22, 0.72 * (0.9 if i % 2 == 0 else 0.6), cutoff=600, env_amt=1800, sub=0.24), t)
        add(PN, pluck(n[(0, 2, 1, 3, 2, 1, 3, 2)[i % 8] % len(n)] + 12, 0.2, 0.06), t, pan=0.25 * (-1) ** i)
    for a, n in prog:
        for m in CHS[n][0]:
            add(MU, strings.note(m, 1.0, 0.35, attack=0.08, gain=0.8), a)

    G = {'d': .27, 'b': .5, 'm': .8, 'p': 1.05, 'f': 1.0, 'i': 1.0, 'v': 3.0}
    ref = pyln.Meter(SR).integrated_loudness((DR * G['d'] + BS * G['b'] + MU * G['m'] + PN * G['p']).T)
    pose = Pose(ref)
    bruitages(pose, FX, IMP)

    if sans_voix:  # la réplique 2 : un seul creux du premier au dernier tampon
        parle[int(4.87 * SR):int(8.3 * SR)] = 1

    # la voix passe devant : musique −7 dB et bruitages −3 dB pendant qu'elle parle
    e = signal.lfilter([1 - .99985], [1, -.99985], np.maximum.reduce([parle, np.roll(parle, -2400)]))
    e = np.clip(e * 1.4, 0, 1)
    cr = 1.35 if sans_voix else 1  # creux plus marqué quand la voix viendra après
    duck = duck_env(kicks, 0.28, 0.6, 0.075)
    BS *= duck * (1 - .45 * cr * e)
    MU, PN, FX = hp(MU, 140) * (1 - 0.4 * (1 - duck)) * (1 - .58 * cr * e), hp(PN, 60) * (1 - .55 * cr * e), compress(hp(FX, 60), -20, 1.8, 0.01, 0.1) * (1 - .42 * cr * e)
    DR, IMP = soft(DR * 1.05, 1.2) * (1 - .4 * cr * e), soft(IMP, 1.05) * (1 - .38 * cr * e)
    wet = reverb(MU * 0.3 + PN * 0.32 + FX * 0.05, hall) * 0.4 + reverb(DR * 0.1 + VO * .05 + FX * .25 + IMP * .06, room) * 0.3
    st = {'d': DR, 'b': BS, 'm': MU, 'p': PN, 'f': FX, 'i': IMP, 'v': VO}
    if sans_voix:
        mixer(st, G, wet, duck, out, DUR, -20.0)
        return
    v = np.sqrt((sum(VO * G['v']) ** 2)[parle > 0].mean() / 4)
    r = np.sqrt((sum(sum(st[k] * G[k] for k in st if k != 'v') + wet) ** 2)[parle > 0].mean() / 4)
    print(f'voix devant le reste : {20 * math.log10(v / r):.1f} dB pendant les répliques')
    mixer(st, G, wet, duck, out, DUR)


if __name__ == '__main__':
    build(sys.argv[1], sys.argv[2], 'sans-voix' in sys.argv)
