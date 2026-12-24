#!/usr/bin/env python3
"""Voix off de la publicité : plusieurs prises par réplique, contrôle par Whisper, choix de la plus vivante.
usage : python3 voix_pub.py <dossier> <sid> [n° de réplique …]"""
import difflib, json, os, re, sys, wave
import numpy as np, sherpa_onnx as s
from scipy import signal
B = os.path.expanduser('~/tts_models')
D = f'{B}/sherpa-onnx-supertonic-3-tts-int8-2026-05-11'
W = f'{B}/sherpa-onnx-whisper-small'
# (texte dit, ce que Whisper doit entendre)
L = [
    ('Le plaid, le pop-corn, tout est prêt. Il manque juste le film.', 'le plaid le pop corn tout est prêt il manque juste le film'),
    ('Déjà vu. Trop long. Bof. Peut-être ? Non.', 'déjà vu trop long bof peut être non'),
    ('Trente minutes plus tard, plus de pop-corn. Et toujours pas de film.', '30 minutes plus tard plus de pop corn et toujours pas de film'),
    ('Et si ton humeur choisissait à ta place ?', 'et si ton humeur choisissait à ta place'),
    ('Sur Cinémoude, tu dis comment tu te sens. Sept questions, une minute.', 'sur cinémood tu dis comment tu te sens 7 questions une minute'),
    ('Et voilà ton film, avec la raison qui va avec.', 'et voilà ton film avec la raison qui va avec'),
    ('Et ce soir, tu regardes vraiment quelque chose.', 'et ce soir tu regardes vraiment quelque chose'),
    ('Cinémoude point com, avec deux zéros. Gratuit, et sans inscription.', 'cinémood point com avec deux zéros gratuit et sans inscription'),
]
tts = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=s.OfflineTtsSupertonicModelConfig(
    duration_predictor=f'{D}/duration_predictor.int8.onnx', text_encoder=f'{D}/text_encoder.int8.onnx', vector_estimator=f'{D}/vector_estimator.int8.onnx',
    vocoder=f'{D}/vocoder.int8.onnx', tts_json=f'{D}/tts.json', unicode_indexer=f'{D}/unicode_indexer.bin', voice_style=f'{D}/voice.bin'), num_threads=2)))
asr = s.OfflineRecognizer.from_whisper(encoder=f'{W}/small-encoder.int8.onnx', decoder=f'{W}/small-decoder.int8.onnx', tokens=f'{W}/small-tokens.txt', language='fr', task='transcribe', num_threads=2)


def norme(x):
    x = x.lower().replace('trente', '30').replace('sept ', '7 ').replace('vingt et une heures', '21h').replace('21 heures', '21h').replace('.com', ' point com').replace('2 z', 'deux z')
    x = re.sub(r'cin[ée]\s?-?\s?mou?o?de?\b', 'cinémood', x)
    return re.sub(r'\s+', ' ', re.sub(r"[^\wàâäéèêëîïôöùûüç ]", ' ', x)).strip()


def ecoute(x, sr):
    y = signal.resample_poly(x, 16000, sr).astype(np.float32) if sr != 16000 else x
    y = np.concatenate([np.zeros(9600, np.float32), y, np.zeros(9600, np.float32)])
    st = asr.create_stream(); st.accept_waveform(16000, y); asr.decode_stream(st); return st.result.text


def hauteur(x, sr):
    f0 = []; n = int(.04 * sr)
    for i in range(0, len(x) - n, n // 2):
        w = x[i:i + n] * np.hanning(n)
        if np.sqrt((w ** 2).mean()) < .02: continue
        a = np.correlate(w, w, 'full')[n - 1:]; lo, hi = sr // 400, sr // 75; k = lo + np.argmax(a[lo:hi])
        if a[k] > .45 * a[0]: f0.append(sr / k)
    return (float(np.median(f0)), float(np.std(f0))) if f0 else (0, 0)


if __name__ == '__main__':
    out, sid = sys.argv[1], int(sys.argv[2]); os.makedirs(out, exist_ok=True); sel = [int(a) for a in sys.argv[3:]] or range(1, 9); P = int(os.environ.get('PRISES', 4)); r = {}
    for n in sel:
        txt, cible = L[n - 1]; best = None
        for p in range(P):
            g = s.GenerationConfig(); g.sid = sid; g.num_steps = 32 if P > 1 else 16; g.speed = 1.0; g.extra['lang'] = 'fr'; a = tts.generate(txt, g); x = np.array(a.samples, np.float32); sr = a.sample_rate
            k = np.where(np.abs(x) > .012)[0]; x = x[max(0, k[0] - 400):k[-1] + 2500]; e = ecoute(x, sr); m, d = hauteur(x, sr); sim = difflib.SequenceMatcher(None, norme(e), norme(cible)).ratio(); sc = sim + .002 * min(d, 60)
            if best is None or sc > best[0]: best = (sc, sim, m, d, len(x) / sr, e, x, sr)
        x, sr = best[6], best[7]
        with wave.open(f'{out}/v{n}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
        r[n] = round(best[4], 3); print(f'{sid} v{n} sim {best[1]:.2f} hauteur {best[2]:.0f}±{best[3]:.0f} {best[4]:.2f}s | {best[5].strip()}', flush=True)
    json.dump(r, open(f'{out}/durees.json', 'w'))
