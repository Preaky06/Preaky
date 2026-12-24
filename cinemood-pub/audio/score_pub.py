#!/usr/bin/env python3
"""Bande-son de la publicité 3D (film3d/src/pub.js), 30,5 s, 120 BPM : voix off, musique, bruitages calés sur l'image.
usage : python3 score_pub.py <dossier des voix> sortie.wav [sans-voix]
sans-voix : la musique garde sa place en creux aux moments des répliques, pour y poser une autre voix"""
import json
import math
import re
import sys
import wave

import numpy as np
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
from score_motion import pluck, kick_synth, thump, swish, bloop  # noqa: E402
from score_mograph import pop, stab, rev_cym, CH  # noqa: E402
import score_explainer  # noqa: F401,E402
dsp.DUR, dsp.N, SM.N, MG.N = DUR, N, N, N
from score_3d import mixer, CHS  # noqa: E402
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


def build(dossier, out, sans_voix=False):
    piano, strings = S.Piano(), S.GM('string_ensemble_1')
    BD, SD, CP = S.k808('BD/BD2550'), S.k808('SD/SD5050'), S.k808('CP/CP')
    CHH, OHH, CY = S.k808('CH/CH'), S.k808('OH/OH25'), S.k808('CY/CY5050')
    UI = {k: S.ui(*k.split('/')) for k in ('mechanical/typing', 'minimal/press', 'minimal/check', 'mechanical/select', 'glass/success', 'mechanical/snap', 'mechanical/drop', 'mechanical/lock')}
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

    # 1. le salon : horloge, plaid, seau, déclic
    for i in range(9):
        add(FX, tick(1900 if i % 2 else 2300, 0.5 if i < 2 else 0.13, 0.014), 0.02 + i * 0.5)
        add(FX, thump(0.12, 300, 180), 0.02 + i * 0.5)
    add(FX, whoosh(0.8, 0.45, up=False, f0=200, f1=4500, pan0=0, pan1=0, tone=False), 0.3)
    add(FX, bp(pink(0.35), 300, 2500) * np.sin(np.pi * np.linspace(0, 1, int(0.35 * SR))) * 0.5, 0.62)
    for k in range(7):
        add(FX, bp(noise(0.03), 900, 4200) * env_exp(0.03, 0.006) * 0.5, 1.14 + 0.045 * k + 0.02 * rng.random(), pan=0.4)
    add(IMP, thump(0.35, 150, 80), 1.37, pan=0.3)
    add(FX, pop(76, 0.25), 1.76)
    add(FX, pop(81, 0.25), 1.86)
    for i, (t, m) in enumerate(((0.5, 57), (1.0, 64), (1.5, 69), (2.0, 72), (2.5, 65), (3.0, 60), (3.5, 64), (4.0, 67))):  # petit air pizzicato
        add(PN, pluck(m + 12, 0.35, 0.2), t)
        add(PN, piano.note(m, 0.25, 0.5, 0.9), t)
    add(PN, pluck(83, 0.35, 0.16), 3.72)

    # 2. les refus : zap, tampon ; la musique bégaie
    for i, t in enumerate(T['tampons']):
        add(FX, UI['minimal/press'] * 0.7, t - 0.5)
        add(FX, whoosh(0.42, 0.5, up=True, f0=300, f1=6000, pan0=0.8, pan1=0, tone=False), t - 0.46)
        add(IMP, thump(1.25, 170, 60), t)
        add(FX, bp(noise(0.08), 500, 3000) * env_exp(0.08, 0.016) * 0.8, t)
        add(MU, stab(('Am', 'F', 'Am', 'F', 'Am')[i], 0.18, 0.3), t)
        add(FX, bloop(0.2, (520, 480, 420, 460, 300)[i], (300, 260, 210, 520, 110)[i], 0.24), t + 0.12)
        if i < 4:
            add(FX, whoosh(0.34, 0.4, up=False, f0=300, f1=5000, pan0=0, pan1=-0.9, tone=False), t + 0.3)
        else:
            add(FX, whoosh(0.5, 0.6, up=False, f0=120, f1=4000, pan0=0, pan1=0), t + 0.38)
    for i in range(16):
        add(DR, CHH * 0.16 * (0.9, 0.4)[i % 2], 4.5 + i * 0.25, pan=0.2)

    # 3. trente minutes : la trotteuse s'emballe, les affiches pleuvent, puis plus rien
    u = lambda t: 0.5 - 0.5 * math.cos(math.pi * min(1, max(0, (t - 8.6) / 2.9)))
    k = 0
    for i in range(int(2.9 * SR / 200)):
        t = 8.6 + i * 200 / SR
        if u(t) * 34 >= k:
            add(FX, tick(1800 if k % 2 else 2300, 0.26, 0.012), t)
            k += 1
    for i in range(34):
        t = 8.75 + i * 0.085 + 0.03 * rng.random()
        p = 0.8 * (rng.random() * 2 - 1)
        add(FX, bp(noise(0.07), 700, 5200) * env_exp(0.07, 0.014) * (0.18 + 0.2 * rng.random()), t, pan=p)
        if i % 4 == 0:
            add(FX, whoosh(0.3, 0.16, up=False, f0=400, f1=4000, pan0=p, pan1=-p, tone=False), t - 0.1)
    for t in (9.0, 9.42, 9.84, 10.26):  # croque
        for j in range(3):
            add(FX, bp(noise(0.035), 1200, 5200) * env_exp(0.035, 0.007) * 0.5, t + 0.05 + j * 0.055, pan=0.1)
    for i in range(12):
        add(BS, analog_bass(45 - (i // 3), 0.2, 0.55, cutoff=420, env_amt=900, sub=0.3), 8.5 + i * 0.25)
    for i in range(6):
        add(MU, stab('Am' if i % 2 == 0 else 'F', 0.16, 0.2), 8.75 + i * 0.5)
    add(FX, bloop(0.85, 330, 120, 0.22), 11.55)  # le moral tombe
    add(IMP, thump(0.5, 120, 45), 11.62)
    for i in range(3):
        add(FX, tick(1900, 0.2, 0.014), 11.75 + i * 0.5)

    # 4. la lueur
    for m, g in ((57, .7), (64, .7), (69, .6), (76, .5)):
        add(MU, strings.note(m, 2.6, 0.7, attack=0.5, gain=g * 1.7), 12.9)
    add(FX, UI['glass/success'] * 0.4, 13.02)
    add(FX, UI['mechanical/lock'] * 0.3, 12.98)
    for j, m in enumerate((69, 76, 81, 88)):
        add(PN, pluck(m, 0.4, 0.18), 13.02 + j * 0.07)
    add(FX, riser(1.5, 0.42, 300, 8000), 13.5)
    rev_cym(FX, CY, room, 15.0, 0.7, 0.8)
    for i in range(8):
        add(DR, SD * (0.05 + 0.045 * i), 14.0 + i * 0.125)

    # 5. le site : la musique part
    kick(15.0)
    add(IMP, sub_drop(1.4, 90, 34, 0.7), 15.0)
    add(DR, CY * 0.4, 15.0)
    add(FX, swish(0.3, 0.3, 600, 5000), 14.97)
    taps, notes = [15.68, 16.28, 17.46, 17.7, 17.92, 18.14, 18.38, 18.62], (69, 81, 72, 74, 76, 79, 81, 84)
    for t, m in zip(taps, notes):
        add(FX, UI['minimal/press'] * 0.55, t)
        add(FX, pop(m, 0.26), t + 0.03)
    add(FX, swish(0.35, 0.4, 700, 7000), 16.32)
    add(FX, UI['glass/success'] * 0.25, 16.42)
    add(FX, swish(0.3, 0.3, 5000, 900), 17.2)
    add(FX, UI['glass/success'] * 0.42, 18.95)
    for m in (72, 76, 79, 84):
        add(PN, piano.note(m, 0.38, 0.9, 1.0), 18.95)
    add(FX, riser(0.6, 0.45, 400, 9000), 19.0)

    # 6. le film rejoint la télévision
    add(FX, whoosh(0.85, 0.95, up=True, f0=180, f1=7000, pan0=-0.7, pan1=0.1), 19.5)
    rev_cym(FX, CY, room, 20.38, 0.6, 0.8)
    kick(20.38, 1.1)
    add(IMP, sub_drop(2.0, 90, 30, 1.0), 20.38)
    add(IMP, crack(0.5), 20.38)
    add(DR, CY * 0.55, 20.38)
    for i in range(16):  # les affiches refusées s'envolent
        p = rng.random() * 1.8 - .9
        add(FX, whoosh(0.4, 0.13, up=True, f0=500, f1=6000, pan0=p * 0.3, pan1=p, tone=False), 20.4 + i * 0.045)
    for i in range(12):
        add(FX, tick(2200 + i * 90, 0.12, 0.01), 20.56 + 0.54 * (1 - (1 - i / 12) ** 0.33))
    for i in range(3):
        add(FX, pop((76, 79, 84)[i], 0.24), 21.1 + i * 0.16)

    # 7. enfin
    add(FX, bloop(0.32, 380, 900, 0.2), 23.7)
    add(FX, UI['minimal/check'] * 0.4, 24.42)
    for j in range(5):
        add(FX, bp(noise(0.035), 1200, 5200) * env_exp(0.035, 0.007) * 0.4, 24.5 + j * 0.13)
    add(FX, whoosh(0.5, 0.75, up=True, f0=200, f1=9000, pan0=0, pan1=0), 25.02)
    rev_cym(FX, CY, room, 25.5, 0.6, 0.9)

    # 8. la signature
    w = lambda x: 25.5 + ((x - 17) / 1.15 if x < 18.725 else 1.5 + (x - 18.725) / .65)
    kick(25.5, 1.1)
    add(IMP, sub_drop(2.2, 90, 30, 0.9), 25.5)
    add(DR, CY * 0.6, 25.5)
    for m in (45, 52, 57, 60, 64):
        add(MU, strings.note(m, 4.4, 0.9, attack=0.2, gain=1.3), 25.5)
    add(PN, piano.note(33, 0.45, 4.0, 1.2), 25.5)
    add(FX, swish(0.3, 0.28, 700, 5000), w(18.2))
    add(IMP, thump(0.7, 130, 52), w(18.4))
    for t in (27.15, 27.31):
        add(FX, pop(88, 0.3), t)
    for j, m in enumerate((69, 72, 76, 74)):  # même signature sonore que le motion design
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

    if sans_voix:  # la réplique 2 : un seul creux du premier au dernier tampon
        parle[int(4.87 * SR):int(8.3 * SR)] = 1

    # la voix passe devant : musique −7 dB et bruitages −3 dB pendant qu'elle parle
    e = signal.lfilter([1 - .99985], [1, -.99985], np.maximum.reduce([parle, np.roll(parle, -2400)]))
    e = np.clip(e * 1.4, 0, 1)
    cr = 1.35 if sans_voix else 1  # creux plus marqué quand la voix viendra après
    duck = duck_env(kicks, 0.28, 0.6, 0.075)
    BS *= duck * (1 - .45 * cr * e)
    MU, PN, FX = hp(MU, 140) * (1 - 0.4 * (1 - duck)) * (1 - .58 * cr * e), hp(PN, 60) * (1 - .55 * cr * e), hp(FX, 90) * (1 - .32 * cr * e)
    DR = soft(DR * 1.05, 1.2) * (1 - .4 * cr * e)
    wet = reverb(MU * 0.3 + PN * 0.32 + FX * 0.12 + IMP * 0.15, hall) * 0.4 + reverb(DR * 0.1 + VO * .05, room) * 0.3
    G = {'d': .27, 'b': .5, 'm': .8, 'p': 1.05, 'f': .95, 'i': .5, 'v': 3.0}
    st = {'d': DR, 'b': BS, 'm': MU, 'p': PN, 'f': FX, 'i': IMP, 'v': VO}
    if sans_voix:
        mixer(st, G, wet, duck, out, DUR, -19.0)
        return
    v = np.sqrt((sum(VO * G['v']) ** 2)[parle > 0].mean() / 4)
    r = np.sqrt((sum(sum(st[k] * G[k] for k in st if k != 'v') + wet) ** 2)[parle > 0].mean() / 4)
    print(f'voix devant le reste : {20 * math.log10(v / r):.1f} dB pendant les répliques')
    mixer(st, G, wet, duck, out, DUR)


if __name__ == '__main__':
    build(sys.argv[1], sys.argv[2], 'sans-voix' in sys.argv)
