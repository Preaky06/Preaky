"""CinéMood : un même parcours ne doit plus donner toujours les mêmes films.

Avant : le classement était entièrement déterministe et le site ne retenait rien, donc mêmes
réponses = mêmes 5 films, à chaque visite.

Après :
  - chaque navigateur garde la liste des films déjà proposés (numéro TMDB, date, nombre de fois),
    dans son stockage local, 60 jours au plus ; rien n'est envoyé nulle part ;
  - un film déjà proposé recule dans le choix (30 points par proposition, 3 au plus), puis
    revient peu à peu ; quand tous les bons films d'un parcours ont été vus, ils reviennent
    à tour de rôle ;
  - un petit tirage au sort (0 à 8 points) départage les films proches ;
  - le pourcentage affiché ne change pas ; la liste reste affichée du meilleur score au moins bon ;
  - la page Confidentialité est mise à jour : elle affirmait qu'aucun historique n'était gardé.

Le site en ligne (dépôt Preaky06/cinemood) est un seul fichier index.html « autonome » : la page
et ses scripts y sont rangés compressés (gzip + base64). Le script les extrait, les modifie et
les remet en place ; tout le reste du fichier reste identique, octet pour octet.

Usage : python3 variete.py index.html-en-ligne index.html-corrigé
Chaque remplacement vérifie que son texte d'origine est présent une seule fois : sur une autre
version du site, le script s'arrête sans rien écrire.
"""
import base64
import gzip
import json
import re
import sys

SRC, DST = sys.argv[1], sys.argv[2]
html = open(SRC, encoding='utf-8').read()


def bloc(nom):
    m = re.search(r'(<script type="__bundler/%s">)(.*?)(</script>)' % nom, html, re.S)
    if not m:
        sys.exit('format inattendu : bloc %s introuvable' % nom)
    return m


manifeste = json.loads(bloc('manifest').group(2))
gabarit = json.loads(bloc('template').group(2))


def script(entete):
    """Retrouve un script du paquet par son commentaire d'en-tête."""
    trouves = []
    for uid, e in manifeste.items():
        if 'javascript' not in e['mime']:
            continue
        brut = base64.b64decode(e['data'])
        texte = (gzip.decompress(brut) if e.get('compressed') else brut).decode('utf-8')
        if texte.startswith(entete):
            trouves.append((uid, texte))
    if len(trouves) != 1:
        sys.exit('script « %s » trouvé %d fois (attendu 1)' % (entete, len(trouves)))
    return trouves[0]


def patch(nom, src, paires):
    for old, new in paires:
        n = src.count(old)
        if n != 1:
            sys.exit(f'{nom} : ancrage trouvé {n} fois (attendu 1) :\n{old[:200]}')
        src = src.replace(old, new)
    return src


# ------------------------------------------------------------------ moteur (couche TMDB)
MEMOIRE = r"""
  /* ---------- variété : ne pas reproposer toujours les mêmes films ----------
     Le score reste le seul juge de la pertinence et c'est lui qui est affiché.
     Le CHOIX des films montrés tient compte de deux choses en plus :
     1. la lassitude : un film déjà proposé sur cet appareil recule, d'autant plus
        qu'il a été proposé souvent, puis revient peu à peu (plus d'effet après
        MEM_JOURS jours). Quand tous les bons films d'un parcours ont été vus, ils
        reviennent à tour de rôle ;
     2. un petit tirage au sort, nouveau à chaque parcours, qui départage des films
        de valeur proche.
     La mémoire reste dans le navigateur du visiteur (localStorage) : des numéros de
     films TMDB, une date et un compteur, jamais envoyés nulle part. */
  var MEM_CLE = 'cinemood.proposes', MEM_JOURS = 60, MEM_MAX = 600;
  var LASSITUDE = 30;   /* points retirés par proposition récente (0 après MEM_JOURS) */
  var MAX_FOIS = 3;     /* au-delà, la lassitude n'augmente plus */
  var TIRAGE = 8;       /* écart maximal du tirage, en points de score */
  function memLire() {
    /* { idTMDB: [date de la dernière proposition, nombre de propositions] } */
    try { var m = JSON.parse(localStorage.getItem(MEM_CLE)); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; }
  }
  function memNettoyer(m) {
    var limite = Date.now() - MEM_JOURS * 864e5;
    var ids = Object.keys(m).filter(function (id) { return Array.isArray(m[id]) && m[id][0] > limite; })
      .sort(function (a, b) { return m[b][0] - m[a][0]; }).slice(0, MEM_MAX);
    var out = {};
    ids.forEach(function (id) { out[id] = m[id]; });
    return out;
  }
  function noterProposes(ids) {
    var m = memNettoyer(memLire()), maintenant = Date.now();
    (ids || []).forEach(function (id) { m[id] = [maintenant, Math.min(MAX_FOIS, (m[id] ? m[id][1] : 0) + 1)]; });
    try { localStorage.setItem(MEM_CLE, JSON.stringify(memNettoyer(m))); } catch (e) {}
  }
  var memoire = memNettoyer(memLire()), alea = {};
  /* au début de chaque parcours : mémoire relue, nouveau tirage */
  function nouveauTirage() { memoire = memNettoyer(memLire()); alea = {}; }
  function lassitude(id) {
    var e = memoire[id];
    if (!e) return 0;
    return LASSITUDE * e[1] * Math.max(0, 1 - (Date.now() - e[0]) / (MEM_JOURS * 864e5));
  }
  function hasard(id) { if (!(id in alea)) alea[id] = Math.random(); return alea[id] * TIRAGE; }
  /* ce qu'on retire au score pour CHOISIR (jamais pour afficher) */
  function malus(e) { return lassitude(e.movie.id) - hasard(e.movie.id); }
  function cleChoix(e) { return e.raw - malus(e); }
  function parChoix(a, b) { return cleChoix(b) - cleChoix(a) || b.movie.vote_count - a.movie.vote_count; }
"""

TRI_RAW = "sort(function (a, b) { return b.raw - a.raw || b.movie.vote_count - a.movie.vote_count; })"

TMDB = [
    ("  function poster(p, size) { return p ? IMG + (size || 'w500') + p : null; }\n",
     "  function poster(p, size) { return p ? IMG + (size || 'w500') + p : null; }\n" + MEMOIRE),
    # diversify accepte une clé de choix
    ("  function diversify(list, n) {", "  function diversify(list, n, key) {"),
    ("        var v = c.raw - (pen / picked.length) * 9;",
     "        var v = (key ? key(c) : c.raw) - (pen / picked.length) * 9;"),
    # solo : les films déjà proposés reculent dès la présélection
    ("        return {movie: m, raw: sc.raw, global: sc.global, criteria: sc.criteria};\n"
     "      })." + TRI_RAW + ";",
     "        return {movie: m, raw: sc.raw, global: sc.global, criteria: sc.criteria};\n"
     "      }).sort(parChoix);   /* variété : les films déjà proposés reculent avant la présélection */"),
    ("        shortlist." + TRI_RAW + ";\n"
     "        /* durée réelle",
     "        shortlist.sort(parChoix);\n"
     "        /* durée réelle"),
    ("        shortlist." + TRI_RAW + ";\n"
     "\n"
     "        var top = diversify(shortlist, n).sort(",
     "        shortlist.sort(parChoix);\n"
     "\n"
     "        var top = diversify(shortlist, n, cleChoix).sort("),
    # Duo : même principe, appliqué au score du duo
    ("        return {movie: m, ra: a.raw, rb: b.raw, ca: a.criteria, cb: b.criteria, raw: fuse(a.raw, b.raw)};\n"
     "      }).sort(function (x, y) { return y.raw - x.raw || y.movie.vote_count - x.movie.vote_count; });",
     "        return {movie: m, ra: a.raw, rb: b.raw, ca: a.criteria, cb: b.criteria, raw: fuse(a.raw, b.raw)};\n"
     "      }).sort(parChoix);"),
    ("        shortlist.sort(ordre);\n"
     "        var top = diversify(shortlist, n).sort(ordre);",
     "        /* variété : on CHOISIT avec la lassitude et le tirage, on AFFICHE par score */\n"
     "        var choixDuo = function (e) { return e.score - malus(e); };\n"
     "        shortlist.sort(function (x, y) { return choixDuo(y) - choixDuo(x) || ordre(x, y); });\n"
     "        var top = diversify(shortlist, n, choixDuo).sort(ordre);"),
    ("    SHELVES: SHELVES, shelf: shelf, dedupeShelves: dedupeShelves, search: search, movie: movie, full: full, fmt: fmt};",
     "    SHELVES: SHELVES, shelf: shelf, dedupeShelves: dedupeShelves, search: search, movie: movie, full: full, fmt: fmt,\n"
     "    nouveauTirage: nouveauTirage, noterProposes: noterProposes};"),
]

# ------------------------------------------------------------------ page (gabarit)
NOTER = "if ({T}.noterProposes) {T}.noterProposes(out.results.map(function (e) {{ return e.movie.id; }}));"
INDEX = [
    ("    this.T.recommend(path, n, excluded, round).then((out) => {",
     "    if (this.T.nouveauTirage) this.T.nouveauTirage();   /* variété : nouveau tirage à chaque parcours */\n"
     "    this.T.recommend(path, n, excluded, round).then((out) => {"),
    ("        round: out.round, relaxNote: out.relaxMessage, autoWidened: !!out.autoWidened});\n"
     "      this.remember(out.results, out.chips, false);",
     "        round: out.round, relaxNote: out.relaxMessage, autoWidened: !!out.autoWidened});\n"
     "      " + NOTER.format(T='this.T') + "\n"
     "      this.remember(out.results, out.chips, false);"),
    ("    T.recommendDuo(pathA, pathB, n, excluded, round).then((out) => {",
     "    if (T.nouveauTirage) T.nouveauTirage();\n"
     "    T.recommendDuo(pathA, pathB, n, excluded, round).then((out) => {"),
    ("        round: out.round, autoWidened: !!out.autoWidened || out.conflicts.length > 0, relaxNote: notes.join(' ')});",
     "        round: out.round, autoWidened: !!out.autoWidened || out.conflicts.length > 0, relaxNote: notes.join(' ')});\n"
     "      " + NOTER.format(T='T')),
]

# ------------------------------------------------------------------ confidentialité
LEGAL = [
    ("  var MAJ = 'septembre 2026';", "  var MAJ = 'décembre 2026';"),
    ("        'Aucun historique, aucune liste, aucun profil n\\u2019est conservé.'",
     "        'Aucun compte, aucune liste, aucun profil n\\u2019est conservé.',\n"
     "        'Une seule chose reste sur votre appareil : la liste des films déjà proposés (leurs numéros TMDB, la date et le nombre de fois), pour ne pas vous reproposer toujours les mêmes. Elle est gardée dans votre navigateur (stockage local), n\\u2019est jamais envoyée à personne et s\\u2019efface d\\u2019elle-même au bout de 60 jours.'"),
    ("        'Aucune donnée vous concernant n\\u2019étant conservée, il n\\u2019y a rien à consulter, rectifier ou supprimer.',",
     "        'L\\u2019éditeur ne conserve aucune donnée vous concernant : il n\\u2019y a rien à lui demander de consulter, rectifier ou supprimer. La liste des films déjà proposés reste sur votre appareil : effacer les données du site dans votre navigateur la supprime.',"),
]

nouveaux = {}
for entete, paires in [('/* MoodFlix, couche TMDB.', TMDB), ('/* CinéMood, textes légaux', LEGAL)]:
    uid, texte = script(entete)
    nouveaux[uid] = patch(entete, texte, paires)
gabarit = patch('page', gabarit, INDEX)

# ------------------------------------------------------------------ on remballe
for uid, texte in nouveaux.items():
    ancien = manifeste[uid]['data']
    if not manifeste[uid].get('compressed'):
        sys.exit('script %s non compressé : format inattendu' % uid)
    neuf = base64.b64encode(gzip.compress(texte.encode('utf-8'), mtime=0)).decode('ascii')
    if html.count(ancien) != 1:
        sys.exit('données du script %s introuvables' % uid)
    html = html.replace(ancien, neuf)
m = bloc('template')
neuf = '\n' + json.dumps(gabarit, ensure_ascii=False).replace('</', '<\\u002F') + '\n  '
html = html[:m.start(2)] + neuf + html[m.end(2):]
open(DST, 'w', encoding='utf-8').write(html)
print('ok :', DST)
