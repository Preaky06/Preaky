#!/usr/bin/env python3
"""Page de validation : le site refondu, branché sur un échantillon de films (build/apercu/).

    python3 apercu.py        après construire.py
"""
import json, os, re
from construire import ICI, bloc, ecrire, lire, ranger, script, une

page = lire('build/index.html')
_, _, manif = bloc(page, 'manifest')
_, _, t = bloc(page, 'template')
k, js = script(manif, 'window.MoodflixTMDB')
js, n = re.subn(r"var FALLBACK_KEY = '[^']*'", "var FALLBACK_KEY = ''", js)
assert n == 1
js = une(js, "  function request(path, params) {\n", "  function request(path, params) {\n    return window.CinemoodApercu.repondre(path, params || {});\n")
js = une(js, "function poster(p, size) { return p ? IMG + (size || 'w500') + p : null; }", "function poster(p, size) { return window.CinemoodApercu.image(p); }")
ranger(manif, k, lire('apercu.js') + js.replace("cinemood.kwids", "cinemood.apercu.kwids2")
       + "\nwindow.CinemoodApercu.assurer(window.MoodflixTMDB);\n")
t = une(t, "  componentDidMount() {\n", "  componentDidMount() {\n    window.__cinemood = this;\n")
# poster() peut être vide le temps du chargement
t = t.replace("'url(' + T.poster(fond, 'w1280') + ')'", "(T.poster(fond) ? 'url(' + T.poster(fond) + ')' : 'none')")
t = une(t, "m ? 'url(' + T.poster(m.poster_path, 'w342') + ')' : 'none'", "m && T.poster(m.poster_path) ? 'url(' + T.poster(m.poster_path) + ')' : 'none'")
t = une(t, "d.backdrop_path ? 'url(' + T.poster(d.backdrop_path, 'w1280') + ')'", "T.poster(d.backdrop_path) ? 'url(' + T.poster(d.backdrop_path) + ')'")
# le lecteur YouTube ne s'ouvre pas dans l'aperçu : le bouton mène à YouTube
t, n = re.subn(r'<button sc-camel-on-click="\{\{ playTrailer \}\}" style="\{\{ film\.thumbStyle \}\}">(.*?)</button>',
               r'<a href="{{ film.youtubeUrl }}" target="_blank" rel="noopener noreferrer" aria-label="Bande-annonce sur YouTube" style="{{ film.thumbStyle }}">\1</a>', t, flags=re.S)
assert n == 1
t = une(t, "photoStyle: self.art(c.profile_path, 'w185', '2/3')", "photoStyle: {display: 'none'}")
t = re.sub(r'<link rel="(?:preconnect|dns-prefetch|manifest|canonical)"[^>]*>\n?', '', t)
page = ecrire(ecrire(page, 'template', t), 'manifest', manif)
page = page.replace('<title>', '<meta name="viewport" content="width=device-width,initial-scale=1"><title>', 1)
page = page.replace('</title>', '</title>\n  <meta name="claude:search" content="Aperçu de la refonte de CinéMood, un site qui choisit un film selon l’humeur. Accueil avec mur d’affiches animé et néon rouge, 7 questions en tickets, puis un film en grand avec un tableau qui explique pourquoi. Fond noir, rouge néon, titres ronds.">', 1)
os.makedirs(os.path.join(ICI, 'build/apercu'), exist_ok=True)
open(os.path.join(ICI, 'build/apercu/index.html'), 'w', encoding='utf8').write(page)
