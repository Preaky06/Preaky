#!/usr/bin/env python3
"""Repère les segments parlés de chaque réplique (silences > 90 ms). usage : decoupe_voix.py fichier.wav …"""
import sys, wave, numpy as np
def segments(f, mini=.09, seuil=.018):
    w = wave.open(f); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768; n = sr // 100
    e = np.sqrt([(x[i:i + n] ** 2).mean() for i in range(0, len(x) - n, n)]); on = e > seuil; S = []; a = None; vide = 0
    for i, o in enumerate(on):
        if o: a = i if a is None else a; vide = 0; fin = i + 1
        elif a is not None:
            vide += 1
            if vide > mini * 100: S.append((a / 100, fin / 100)); a = None
    if a is not None: S.append((a / 100, fin / 100))
    return S, len(x) / sr
if __name__ == '__main__':
    for f in sys.argv[1:]:
        S, d = segments(f); print(f.split('/')[-1], round(d, 2), ' '.join(f'{a:.2f}-{b:.2f}' for a, b in S))
