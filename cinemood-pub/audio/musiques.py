"""Musiques composées et enregistrées (domaine public, CC0), remontées sur la grille du film : 120 BPM, mesures de 2 s.
- neon : « Retro Synths », HoliznaCC0 (opengameart.org/users/holizna), mi mineur
- orchestre : « Epic Blockbuster 2 », Rafael Krux (freepd.com), do mineur / mi bémol majeur
Un plan = (début, fin dans le film, seconde du morceau, dB). Les raccords tombent sur un impact et suivent les accords."""
import os
import subprocess

import numpy as np
from scipy import signal

from dsp import SR
ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'musiques')
MUSIQUES = {
    'neon': dict(
        fichiers={'retro-a': 0, 'retro-b': 78}, avance=.004, notes=(4, 7, 11, 2),
        plans=[(0, 3.5, 88.0, -1), (4.92, 6.0, 6.92, 5), (6.0, 9.5, 80.0, 0), (9.5, 13.5, 84.0, 0), (13.5, 17.0, 88.0, .5), (17.0, 19.0, 94.0, .5), (19.0, 19.42, 96.0, .5), (19.0, 21.0, 0.0, 3)],
        filtre=[(0, 350), (1.5, 900), (2.7, 5000), (2.76, 20000)], queues=(3.5, 19.42)),
    'orchestre': dict(
        fichiers={'epic-a': 5, 'epic-b': 58, 'epic-c': 120}, avance=.0, notes=(0, 3, 7, 10),
        plans=[(0, 4.9, 61.05, -4), (4.92, 6.0, 7.45, 1), (6.0, 9.5, 66.53, 2), (9.5, 13.5, 70.53, 2), (13.5, 17.0, 122.53, 0), (17.0, 19.0, 126.53, -1)],
        filtre=[(0, 900), (1.5, 2500), (2.7, 9000), (2.76, 20000)], queues=(19.0,)),
}


def charge(nom):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{ICI}/{nom}.flac', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).T.astype(float)


def passe_bas(x, points):
    """filtre qui s'ouvre : fréquence de coupure donnée par (temps, Hz), par blocs de 10 ms"""
    y, h, z = x.copy(), int(.01 * SR), np.zeros((2, 2, 2))
    ts, fs = zip(*points)
    for i in range(0, int(ts[-1] * SR), h):
        f = np.exp(np.interp(i / SR, ts, np.log(fs)))
        y[:, i:i + h], z = signal.sosfilt(signal.butter(4, min(f, 20000) / (SR / 2), output='sos'), x[:, i:i + h], zi=z)
    return y


def monte(nom, N):
    """renvoie (musique sèche, départs de réverbération aux arrêts)"""
    m = MUSIQUES[nom]
    src = [(t0, charge(f)) for f, t0 in m['fichiers'].items()]
    out, env = np.zeros((2, N)), np.zeros((2, N))
    for a, b, s, db in m['plans']:
        s -= m['avance']
        t0, x = next((t, x) for t, x in src if t - .01 <= s and s + b - a <= t + x.shape[1] / SR + .01)
        n, i = int((b - a) * SR), max(0, int((s - t0) * SR))
        y = x[:, i:i + n] * 10 ** (db / 20)
        f = int(.004 * SR)  # raccord de 4 ms, juste avant l'attaque
        y[:, :f] *= np.linspace(0, 1, f)
        y[:, -f:] *= np.linspace(1, 0, f)
        j = int(a * SR)
        y = y[:, :N - j]
        out[:, j:j + y.shape[1]] += y
    out = passe_bas(out, m['filtre'])
    t = np.arange(N) / SR
    for q in m['queues']:
        env += out * np.clip((t - q + .5) / .1, 0, 1) * (t < q)
    return out, env
