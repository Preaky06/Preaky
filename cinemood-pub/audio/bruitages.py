"""Bruitages enregistrés (CC0), posés sur leur point de synchronisation et à un niveau mesuré.
- SFX Kit par Wyzowl (github.com/wyzowl/sfx-kit), CC0 1.0 : gestes, clics, papier, souffles, impacts
- VCSL, Versilian Community Sample Library (github.com/sgossner/VCSL), CC0 1.0 : grosse caisse, gong, cymbales, métal"""
import json
import os
import subprocess

import numpy as np
from scipy import signal

from dsp import SR, add
ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bruitages')
SYNC = json.load(open(f'{ICI}/sync.json')) if os.path.exists(f'{ICI}/sync.json') else {}
_cache, _k = {}, None


def pondere(x):
    """pondération K (ITU-R BS.1770) à 48 kHz"""
    y = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x)
    return signal.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y)


def niveau(x, fen=.15):
    """volume des 150 ms les plus fortes, en LUFS"""
    p = (pondere(np.pad(x, ((0, 0), (0, int(fen * SR))))) ** 2).sum(0)
    c = np.cumsum(p)
    n = int(fen * SR)
    return -.691 + 10 * np.log10(np.max(c[n:] - c[:-n]) / n + 1e-12)


def charge(nom):
    if nom not in _cache:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{ICI}/{nom}.flac', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.float32).reshape(-1, 2).T.astype(float)
        if nom in SYNC:
            s = SYNC[nom]
        elif 'monte' in nom:  # montée de cymbale : le sommet tombe sur l'image
            e = signal.lfilter([.002], [1, -.998], (x ** 2).sum(0))
            s = np.argmax(e) / SR
        else:
            e = np.abs(x).max(0)
            s = np.argmax(e > e.max() * .3) / SR
        _cache[nom] = (x, s)
    return _cache[nom]


def vitesse(x, semis):
    r = 2 ** (semis / 12)
    n = int(x.shape[1] / r)
    t = np.arange(n) * r
    i = np.minimum(t.astype(int), x.shape[1] - 2)
    f = t - i
    if r > 1.02:
        x = signal.sosfilt(signal.butter(4, min(.98, .95 / r), output='sos'), x)
    return x[:, i] * (1 - f) + x[:, i + 1] * f


def accorde(x, notes=(9, 0, 4, 7)):
    """décale le son vers la note la plus proche de l'accord de la musique (± 1,5 demi-ton au plus)"""
    s = np.abs(np.fft.rfft(x.mean(0) * np.hanning(x.shape[1]), 1 << 18))
    f = np.fft.rfftfreq(1 << 18, 1 / SR)
    k = (f > 300) & (f < 6000)
    m = 69 + 12 * np.log2(f[k][np.argmax(s[k])] / 440)
    d = min(((n - m + 6) % 12 - 6 for n in notes), key=abs)
    return vitesse(x, d) if abs(d) <= 1.5 else x


class Pose:
    """pose(bus, nom, t, dB) : dB par rapport au volume moyen de la musique"""

    def __init__(self, ref, notes=(9, 0, 4, 7)):
        self.ref, self.notes, self.liste, self.rng = ref, notes, [], np.random.default_rng(11)

    def __call__(self, bus, nom, t, db, pan=0.0, semis=0.0, coupe=None, bas=None, haut=None, sur='sync', tonal=False, varie=0.0):
        x, s = charge(nom)
        if tonal:
            x = accorde(x, self.notes)
        semis += varie * self.rng.uniform(-1, 1)
        if semis:
            x, s = vitesse(x, semis), s / 2 ** (semis / 12)
        if bas:
            x = signal.sosfilt(signal.butter(2, bas / (SR / 2), 'high', output='sos'), x)
        if haut:
            x = signal.sosfilt(signal.butter(2, haut / (SR / 2), output='sos'), x)
        if coupe:
            n, f = int((s + coupe) * SR), int(min(.4, coupe * .5) * SR)
            x = x[:, :n].copy()
            f = min(f, x.shape[1])
            x[:, -f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
        g = 10 ** ((self.ref + db - niveau(x)) / 20)
        add(bus, x, t - (s if sur == 'sync' else 0), g, pan)
        self.liste.append((round(t, 3), nom, db))
