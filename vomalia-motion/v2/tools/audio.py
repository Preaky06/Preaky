"""Soundtrack for "Tu vois ce que tu entends", synthesised from the cues the page exports.

Tempo 100 BPM. The music is tuned so that G4 = 396 Hz (the app's "Calme" carrier),
which keeps the session tone in key with the chords.

Every figure on screen is the XY plot of a stereo pair played here: left channel on X,
right channel on Y, same frequency ratio, same starting phase, same slow drift.
Played into an oscilloscope in XY mode, the tone layer draws the video's figures.

usage: python3 tools/audio.py cues.json out.wav
"""
import json
import sys
import wave

import numpy as np

SR = 48000
G4 = 396.0
rng = np.random.default_rng(11)


def note(n):
    """n semitones from G4 (= 396 Hz)."""
    return G4 * 2 ** (n / 12)


def t_axis(d):
    return np.arange(int(round(d * SR))) / SR


def place(buf, t0, sig):
    """Add a (2, n) signal into the (2, N) buffer at time t0, clipped to bounds."""
    i = int(round(t0 * SR))
    if i < 0:
        sig, i = sig[:, -i:], 0
    n = min(sig.shape[1], buf.shape[1] - i)
    if n > 0:
        buf[:, i:i + n] += sig[:, :n]


def pan(mono, p):
    a = (p + 1) * np.pi / 4
    return np.vstack([mono * np.cos(a), mono * np.sin(a)])


def fades(n, a, r):
    e = np.ones(n)
    a, r = min(n, int(a * SR)), min(n, int(r * SR))
    if a:
        e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if r:
        e[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return e


def band(x, lo=None, hi=None, order=2, shelf=0.0):
    """Zero-phase Butterworth-shaped band filter (plus optional high shelf, dB) in the frequency domain."""
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-9
    g = 1 + (10 ** (shelf / 20) - 1) * f ** 2 / (f ** 2 + 2500.0 ** 2)
    if lo:
        g *= (f / lo) ** order / np.sqrt(1 + (f / lo) ** (2 * order))
    if hi:
        g /= np.sqrt(1 + (f / hi) ** (2 * order))
    return np.fft.irfft(spec * g, len(x))


def noise(d):
    return rng.standard_normal(int(round(d * SR)))


def svf_bandpass(x, fc, q=1.4):
    """Chamberlin state-variable band-pass with a per-sample cutoff (short sounds only)."""
    lo = bp = 0.0
    out = np.empty_like(x)
    f = 2 * np.sin(np.pi * np.minimum(fc, SR / 6) / SR)
    damp = 1 / q
    for i in range(len(x)):
        hi = x[i] - lo - damp * bp
        bp += f[i] * hi
        lo += f[i] * bp
        out[i] = bp
    return out


# ---------------------------------------------------------------- drums

def kick(g=1.0):
    t = t_axis(0.55)
    f = 54 + 120 * np.exp(-t / 0.03)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.17) * (1 - np.exp(-t / 0.0012))
    body += 0.35 * np.sin(2 * np.pi * 150 * t) * np.exp(-t / 0.035)
    body = np.tanh(1.8 * body) / np.tanh(1.8)
    click = np.zeros_like(t)
    c = band(noise(0.012), 1800, 7000) * np.exp(-t_axis(0.012) / 0.0018)
    click[:len(c)] = c / (np.abs(c).max() + 1e-9) * 0.22
    s = (body + click) * g
    return np.vstack([s, s])


def clap(g=1.0, p=0.0):
    t = t_axis(0.45)
    n = band(noise(0.45), 900, 5200)
    n /= np.abs(n).max() + 1e-9
    env = np.zeros_like(t)
    for ti in (0.0, 0.010, 0.021):
        env += np.where(t >= ti, np.exp(-(t - ti) / 0.0045), 0)
    env += np.where(t >= 0.03, 0.7 * np.exp(-(t - 0.03) / 0.1), 0)
    return pan(n * env * g, p)


def hat(g=1.0, p=0.0, dec=0.028):
    t = t_axis(0.18)
    n = band(noise(0.18), 7000, 15000)
    n /= np.abs(n).max() + 1e-9
    return pan(n * np.exp(-t / dec) * (1 - np.exp(-t / 0.0008)) * g, p)


def shaker(g=1.0, p=0.0):
    t = t_axis(0.12)
    n = band(noise(0.12), 4500, 11000)
    n /= np.abs(n).max() + 1e-9
    return pan(n * np.exp(-t / 0.024) * (1 - np.exp(-t / 0.004)) * g, p)


def duck(n, kicks, depth, rel=0.12):
    """Side-chain gain curve: dips on every kick, recovers over `rel` seconds."""
    g = np.ones(n)
    t = np.arange(n) / SR
    for k in kicks:
        i = int(k * SR)
        if i >= n:
            continue
        seg = t[i:] - k
        g[i:] = np.minimum(g[i:], 1 - depth * np.exp(-seg / rel) * (1 - np.exp(-seg / 0.004)))
    return g


# ---------------------------------------------------------------- tonal

def bass(f, d):
    t = t_axis(d)
    s = np.sin(2 * np.pi * f * t) + 0.55 * np.sin(4 * np.pi * f * t) + 0.3 * np.sin(6 * np.pi * f * t) + 0.12 * np.sin(8 * np.pi * f * t)
    s *= fades(len(t), 0.015, 0.08)
    return np.vstack([s, s])


def pad(notes, d, bright=1.15, att=0.35, rel=0.6):
    """Additive, slightly detuned saw-like voices, spread in stereo."""
    t = t_axis(d)
    out = np.zeros((2, len(t)))
    for n in notes:
        f0 = note(n)
        for det, p in ((-7, -0.55), (0, 0.0), (7, 0.55)):
            f = f0 * 2 ** (det / 1200)
            v = np.zeros_like(t)
            for h in range(1, 9):
                if f * h > 9000:
                    break
                v += h ** -bright * np.sin(2 * np.pi * f * h * t + rng.uniform(0, 2 * np.pi))
            out += pan(v, p)
    breath = 1 + 0.12 * np.sin(2 * np.pi * 0.4 * t)
    return out * breath * fades(len(t), att, rel)


def pluck(f, d=0.7):
    t = t_axis(d)
    s = np.zeros_like(t)
    for h in range(1, 7):
        s += (1 / h) * np.exp(-t * (3 + 5 * h)) * np.sin(2 * np.pi * f * h * t)
    return s * (1 - np.exp(-t / 0.002)) * fades(len(t), 0, 0.1)


def bell(hz, d=2.4):
    t = t_axis(d)
    s = np.zeros_like(t)
    for mult, amp, dec in ((1, 1.0, 1.2), (2, 0.3, 0.6), (3, 0.08, 0.35), (0.5, 0.25, 1.6)):
        s += amp * np.sin(2 * np.pi * hz * mult * t) * np.exp(-t / dec)
    return s * (1 - np.exp(-t / 0.003)) * fades(len(t), 0, 0.4)


def tone_gain(f):
    """Pure sines get piercing as they rise: trim the upper ones."""
    return min(1.0, (520 / f) ** 0.6)


def dyad(c):
    """Stereo pair drawn as the on-screen figure: L = sin(2π fx t + φ(t)), R = sin(2π fy t)."""
    d = c["b"] - c["a"] + 0.04
    t = t_axis(d)
    phi = c["ph0"] + 2 * np.pi * c["drift"] * t
    l = np.sin(2 * np.pi * c["fx"] * t + phi) * tone_gain(c["fx"])
    r = np.sin(2 * np.pi * c["fy"] * t) * tone_gain(c["fy"])
    env = fades(len(t), c["attack"], 0.04)
    return np.vstack([l, r]) * env


def session(c):
    """The app's session: binaural (L=hz, R=hz+beat), then an isochronic tone on speaker."""
    t = t_axis(c["b"] - c["a"])
    hz, beat = c["hz"], c["beat"]
    sw = np.clip((t - (c["isoAt"] - c["a"])) / 0.3, 0, 1)
    left = np.sin(2 * np.pi * hz * t)
    right = np.sin(2 * np.pi * (hz + beat) * t)
    iso = 0.8 * left * (0.35 + 0.65 * (0.5 + 0.5 * np.sin(2 * np.pi * beat * t)))
    l = (1 - sw) * left + sw * iso
    r = (1 - sw) * right + sw * iso
    harm = 0.3 * np.sin(2 * np.pi * hz / 2 * t)
    return np.vstack([l + harm, r + harm]) * fades(len(t), 0.5, 0.25)


def binaural(c):
    t = t_axis(c["b"] - c["a"])
    return np.vstack([np.sin(2 * np.pi * c["hz"] * t), np.sin(2 * np.pi * (c["hz"] + c["beat"]) * t)]) * fades(len(t), 0.3, 0.35)


def ring(c):
    """The circle around the logo: same tone on both sides, a quarter cycle apart."""
    t = t_axis(c["b"] - c["a"])
    return np.vstack([np.sin(2 * np.pi * c["hz"] * t + np.pi / 2), np.sin(2 * np.pi * c["hz"] * t)]) * fades(len(t), 0.4, 0.3)


# ---------------------------------------------------------------- fx

def impact():
    t = t_axis(3.0)
    f = 31 + 42 * np.exp(-t / 0.14)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.75) * (1 - np.exp(-t / 0.002))
    thud = band(noise(3.0), 40, 420) * np.exp(-t / 0.25)
    thud /= np.abs(thud).max() + 1e-9
    crash = np.vstack([band(noise(3.0), 2600, 12000), band(noise(3.0), 2600, 12000)])
    crash /= np.abs(crash).max() + 1e-9
    crash *= np.exp(-t / 0.9) * (1 - np.exp(-t / 0.01))
    mono = 0.45 * boom + 0.45 * thud
    return np.vstack([mono, mono]) + 0.16 * crash


def riser(d):
    t = t_axis(d)
    k = t / d
    fc = 320 * (7000 / 320) ** (k ** 1.4)
    l = svf_bandpass(noise(d), fc)
    r = svf_bandpass(noise(d), fc * 1.07)
    m = max(np.abs(l).max(), np.abs(r).max()) + 1e-9
    env = k ** 2.2 * fades(len(t), 0, 0.012)
    sweep = np.sin(2 * np.pi * np.cumsum(220 * 4 ** (k ** 1.6)) / SR) * 0.18 * k ** 2
    return np.vstack([l / m + sweep, r / m + sweep]) * env


def whoosh(d):
    t = t_axis(d)
    k = t / d
    fc = 260 * (3600 / 260) ** k
    s = svf_bandpass(noise(d), fc) * np.sin(np.pi * k) ** 2
    s /= np.abs(s).max() + 1e-9
    return np.vstack([s * (1 - 0.6 * k), s * (0.4 + 0.6 * k)])


def tap():
    t = t_axis(0.12)
    s = np.sin(2 * np.pi * 1900 * t) * np.exp(-t / 0.01) * 0.6 + np.sin(2 * np.pi * 170 * t) * np.exp(-t / 0.03)
    return np.vstack([s, s])


def power_on():
    t = t_axis(0.5)
    f = 180 * (1300 / 180) ** np.clip(t / 0.16, 0, 1)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12) * (1 - np.exp(-t / 0.003))
    return np.vstack([s, s])


def crt_off():
    t = t_axis(0.7)
    f = 1700 * (55 / 1700) ** np.clip(t / 0.38, 0, 1)
    zap = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22) * (1 - np.exp(-t / 0.002))
    fizz = band(noise(0.7), 3000, 10000) * np.exp(-t / 0.05)
    fizz /= np.abs(fizz).max() + 1e-9
    s = zap + 0.25 * fizz
    return np.vstack([s, s])


# ---------------------------------------------------------------- bus processing

def reverb(x, secs=2.6, decay=0.6):
    n = int(secs * SR)
    tt = np.arange(n) / SR
    out = np.empty_like(x)
    size = 1 << int(np.ceil(np.log2(x.shape[1] + n)))
    for ch in range(2):
        ir = rng.standard_normal(n) * np.exp(-tt / decay) * (1 - np.exp(-tt / 0.012))
        ir = band(ir, 180, 6500)
        ir = np.concatenate([np.zeros(int(0.022 * SR)), ir])[:n]
        ir /= np.sqrt(np.sum(ir ** 2))
        out[ch] = np.fft.irfft(np.fft.rfft(x[ch], size) * np.fft.rfft(ir, size), size)[: x.shape[1]]
    return out


def limiter(x, thr, look=0.003, rel=0.09):
    """Look-ahead peak limiter (stereo-linked)."""
    a = np.abs(x).max(axis=0)
    g = np.minimum(1.0, thr / np.maximum(a, 1e-9))
    w = int(look * SR)
    gmin = np.lib.stride_tricks.sliding_window_view(np.concatenate([g, np.ones(w)]), w + 1).min(axis=1)[: len(g)]
    c = np.exp(-1 / (rel * SR))
    out = np.empty_like(gmin)
    y = 1.0
    for i in range(len(gmin)):
        v = gmin[i]
        y = v if v < y else v + (y - v) * c
        out[i] = y
    out = np.convolve(out, np.ones(w) / w, mode="same")
    return x * np.minimum(out, g)


# ---------------------------------------------------------------- arrangement

CHORDS = {  # semitones from G4, bass separately
    "Em9": ([-15, -12, -8, -5, -1], -27),
    "Cmaj9": ([-19, -12, -8, -5, -3], -31),
    "Gadd9": ([-17, -12, -8, -5, 2], -24),
    "Dsus": ([-10, -5, 0, 2], -29),
    "D": ([-10, -5, -1, 2], -29),
    "Gfin": ([-17, -12, -8, -5, 2, 7], -24),
}


def main():
    cues = json.load(open(sys.argv[1]))
    dur, bpm = cues["dur"], cues["bpm"]
    beat = 60 / bpm
    bar = 4 * beat
    N = int(dur * SR)
    dry = np.zeros((2, N))   # drums, bass
    mus = np.zeros((2, N))   # pads, plucks, tones (side-chained, reverb send)
    fx = np.zeros((2, N))    # effects (reverb send, no side-chain)
    kicks = cues["kicks"]

    # drums ---------------------------------------------------------------
    for i, k in enumerate(kicks):
        g = 0.3 if k < 3.5 else 0.42
        if abs(k - 21.6) < 0.01:
            g = 0.5
        place(dry, k, kick(g))
    claps = [bt * beat for bt in range(13, 28, 2)] + [33 * beat, 35 * beat]
    for c in claps:
        place(fx, c, clap(0.3, 0.08))
    for n in range(6, 28):                       # off-beat hats
        place(dry, n * beat + beat / 2, hat(0.2 if n >= 12 else 0.14, 0.25))
    for n in range(32, 36):
        place(dry, n * beat + beat / 2, hat(0.16, 0.25))
    for i in range(12 * 4, 28 * 4):              # sixteenth shaker through the groove
        acc = (0.45, 0.9, 0.55, 0.75)[i % 4]
        place(dry, i * beat / 4, shaker(0.09 * acc, -0.3))
    roll = [6.0 + i * 0.15 for i in range(4)] + [6.6 + i * 0.075 for i in range(8)]
    for i, r in enumerate(roll):
        place(fx, r, clap(0.05 + 0.13 * i / len(roll), 0.05))
    for i in range(8):
        place(fx, 18.6 + i * 0.075, clap(0.025 + 0.06 * i / 8, -0.05))

    # bass (side-chained) -------------------------------------------------
    bline = [(3, "Em9"), (4, "Cmaj9"), (5, "Gadd9"), (6, "D"), (8, "Cmaj9")]
    bassbus = np.zeros((2, N))
    for b, ch in bline:
        place(bassbus, b * bar, bass(note(CHORDS[ch][1]), bar + 0.02))
    place(bassbus, 9 * bar, bass(note(-24), 2.1) * fades(int(2.1 * SR), 0, 1.2))
    sub = t_axis(bar)                             # soft G drone under the breakdown
    place(bassbus, 7 * bar, np.vstack([np.sin(2 * np.pi * note(-24) * sub)] * 2) * fades(len(sub), 0.4, 0.2) * 0.5)
    bassbus *= duck(N, kicks, 0.7)
    dry += 0.075 * bassbus

    # chords --------------------------------------------------------------
    padbus = np.zeros((2, N))
    place(padbus, 0.0, pad([-17, -12, -5], 3.6 + 0.3, bright=2.0, att=1.0, rel=0.5) * 1.3)
    prog = [(3, "Em9"), (4, "Cmaj9"), (5, "Gadd9")]
    for b, ch in prog:
        place(padbus, b * bar, pad(CHORDS[ch][0], bar + 0.5))
    place(padbus, 6 * bar, pad(CHORDS["Dsus"][0], bar / 2 + 0.4))
    place(padbus, 6 * bar + bar / 2, pad(CHORDS["D"][0], bar / 2 + 0.3, rel=0.25))
    place(padbus, 7 * bar, pad([-17, -12, -5, 2], bar + 0.3, bright=1.8, att=0.6) * 1.4)
    place(padbus, 8 * bar, pad(CHORDS["Cmaj9"][0], bar + 0.5))
    place(padbus, 9 * bar, pad(CHORDS["Gfin"][0], dur - 9 * bar, rel=0.8))
    padbus *= duck(N, [k for k in kicks if k >= 7.1], 0.35, 0.2)
    mus += 0.03 * padbus

    # eighth-note plucks over the groove
    for b, ch in [(4, "Cmaj9"), (5, "Gadd9"), (6, "D"), (8, "Cmaj9")]:
        v = [n + 12 for n in CHORDS[ch][0]]
        patt = [v[0], v[2], v[3], v[-1], v[3], v[2], v[1], v[2]]
        for i, n in enumerate(patt):
            place(mus, b * bar + i * beat / 2, pan(pluck(note(n)) * 0.11 * (1.0 if i % 2 == 0 else 0.75), (-0.45, 0.45)[i % 2]))

    # the figures ----------------------------------------------------------
    for c in cues["tones"]:
        place(mus, c["a"], dyad(c) * 0.15)
    pent = [-3, 0, 2, 4, 7, 9, 12, 14, 16]
    for i, c in enumerate(cues["cards"]):
        place(mus, c["t"], pan(pluck(note(pent[i % len(pent)]), 0.9) * 0.1, (-0.5, 0.5)[i % 2]))
    place(mus, cues["session"]["a"], session(cues["session"]) * 0.07)
    place(mus, cues["expl"]["a"], binaural(cues["expl"]) * 0.15)
    place(mus, cues["ring"]["a"], ring(cues["ring"]) * 0.07)
    place(mus, cues["ring"]["a"], pan(bell(note(0), 3.0), -0.2) * 0.12)
    place(mus, 21.6, pan(bell(note(7), 3.0), 0.25) * 0.09)
    place(mus, 21.6, pan(bell(note(12), 3.0), -0.25) * 0.06)

    # effects -------------------------------------------------------------
    place(fx, cues["power"], power_on() * 0.08)
    for t in cues["impacts"]:
        place(fx, t, impact() * 0.45)
    for r in cues["risers"]:
        place(fx, r["a"], riser(r["b"] - r["a"]) * 0.13)
    for w in cues["whooshes"]:
        place(fx, w["t"], whoosh(w["d"]) * 0.06)
    for t in cues["taps"]:
        place(fx, t, tap() * 0.1)

    # mix -----------------------------------------------------------------
    wet = reverb(0.55 * mus + 0.35 * fx + 0.05 * dry)
    mix = dry + mus + fx + 0.3 * wet
    end = fades(N, 0, 0)
    a = int(cues["crt"] * SR)
    end[a:] = np.cos(np.linspace(0, np.pi / 2, N - a)) ** 2       # everything collapses with the picture
    mix *= end
    place(mix, cues["crt"], crt_off() * 0.05)

    mix = band(mix[0], 38, 16000, 3, 3.0), band(mix[1], 38, 16000, 3, 3.0)
    mix = np.vstack(mix)
    mix /= np.abs(mix).max()
    mix = limiter(mix, 0.6)
    mix *= 0.89 / np.abs(mix).max()   # final loudness is set by ffmpeg loudnorm at mux time

    pcm = (mix.T * 32767).astype("<i2")
    with wave.open(sys.argv[2], "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print("wrote", sys.argv[2], "%.1fs" % dur)


if __name__ == "__main__":
    main()
