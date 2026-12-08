"""Correctif CinéMood : variété des propositions (+ réparation du mode solo).

Problème : mêmes réponses = mêmes films, à chaque fois. Le classement était entièrement
déterministe (mêmes pages TMDB, même score, même sélection) et le site ne retenait rien.

Ce correctif :
  1. répare le mode solo : `recommend` utilisait la variable `pont`, qui n'existe que dans
     le mode Duo -> « pont is not defined » à la fin de chaque parcours solo ;
  2. ajoute une mémoire des films déjà proposés, gardée UNIQUEMENT dans le navigateur du
     visiteur (localStorage, numéros TMDB + date + compteur, 60 jours) : un film déjà proposé
     recule nettement, puis revient peu à peu ; quand tout le bon catalogue d'un parcours a été
     vu, les films reviennent à tour de rôle ;
  3. ajoute un petit tirage au sort à chaque parcours, qui départage des films de valeur
     proche. Le score affiché ne change pas, et « Le meilleur choix » reste le mieux noté
     des films retenus ;
  4. affiche sous les résultats une ligne qui l'explique, avec un lien « Tout oublier » ;
  5. met à jour la page Confidentialité, qui affirmait qu'aucun historique n'était conservé ;
  6. traduit les nouveaux textes en anglais.

Usage : python3 variete.py /chemin/vers/site-simple
Chaque remplacement vérifie que son texte d'origine est présent une seule fois : sur une
version du site trop différente, le script s'arrête sans rien écrire.
"""
import os
import sys

SITE = sys.argv[1]


def patch(name, pairs):
    path = os.path.join(SITE, name)
    src = open(path, encoding='utf-8').read()
    for old, new in pairs:
        n = src.count(old)
        if n != 1:
            sys.exit(f'{name} : ancrage trouvé {n} fois (attendu 1) :\n{old[:160]}')
        src = src.replace(old, new)
    return path, src


edits = []

# ------------------------------------------------------------------ moteur (moodflix-tmdb.js)
MEMOIRE = r"""
  /* ---------- variété : ne pas reproposer toujours les mêmes films ----------
     Le score reste le seul juge de la pertinence. Le CHOIX des films montrés tient
     compte de deux choses en plus :
     1. la lassitude : un film déjà proposé sur cet appareil recule nettement, puis
        revient peu à peu (plus aucun effet après MEM_JOURS jours). Elle compte aussi
        le nombre de propositions : quand tous les bons films ont déjà été vus, ils
        reviennent à tour de rôle au lieu de repasser toujours dans le même ordre ;
     2. un petit tirage au sort, nouveau à chaque parcours, qui départage des films
        de valeur proche.
     La mémoire reste dans le navigateur du visiteur (localStorage) : des numéros de
     films TMDB, une date et un compteur, jamais envoyés nulle part. « Tout oublier » l'efface. */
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
  function nbProposes() { return Object.keys(memNettoyer(memLire())).length; }
  function oublierProposes() { memoire = {}; try { localStorage.removeItem(MEM_CLE); } catch (e) {} }
  var memoire = memNettoyer(memLire()), alea = {};
  /* au début de chaque parcours : mémoire relue, nouveau tirage */
  function nouveauTirage() { memoire = memNettoyer(memLire()); alea = {}; }
  function lassitude(id) {
    var e = memoire[id];
    if (!e) return 0;
    return LASSITUDE * e[1] * Math.max(0, 1 - (Date.now() - e[0]) / (MEM_JOURS * 864e5));
  }
  function hasard(id) { if (!(id in alea)) alea[id] = Math.random(); return alea[id] * TIRAGE; }
  /* clé de sélection : le score, moins la lassitude, plus le tirage */
  function ordre(e) { return e.raw - lassitude(e.movie.id) + hasard(e.movie.id); }
  function parOrdre(a, b) { return ordre(b) - ordre(a) || b.movie.vote_count - a.movie.vote_count; }
"""

TMDB = [
    ("   puis les candidats sont re-classés par un score déterministe (mêmes réponses = même résultat). */",
     "   puis les candidats sont re-classés par score. Le score affiché est déterministe ; le choix des\n"
     "   films montrés varie (mémoire des films déjà proposés + petit tirage) : voir « variété ». */"),
    ("  function poster(p, size) { return p ? IMG + (size || 'w500') + p : null; }\n",
     "  function poster(p, size) { return p ? IMG + (size || 'w500') + p : null; }\n" + MEMOIRE),
    # diversify accepte une clé de sélection
    ("  function diversify(list, n) {", "  function diversify(list, n, key) {"),
    ("        var v = c.raw - (pen / picked.length) * 9;", "        var v = (key ? key(c) : c.raw) - (pen / picked.length) * 9;"),
    # mode solo : sélection par ordre (score - lassitude + tirage)
    ("        return {movie: m, raw: sc.raw, global: sc.global, criteria: sc.criteria};\n"
     "      }).sort(function (a, b) { return b.raw - a.raw || b.movie.vote_count - a.movie.vote_count; });",
     "        return {movie: m, raw: sc.raw, global: sc.global, criteria: sc.criteria};\n"
     "      }).sort(parOrdre);   /* les films déjà proposés reculent avant la présélection */"),
    ("          return recommend(path.filter(function (a) { return a.q !== 'micro'; }), count, exclude, 0).then(function (out) {",
     "          return recommend(path.filter(function (a) { return a.q !== 'micro'; }), count, exclude, 0).then(function (out) {"),
    ("        shortlist.sort(function (a, b) { return b.raw - a.raw || b.movie.vote_count - a.movie.vote_count; });\n"
     "        /* durée réelle",
     "        shortlist.sort(parOrdre);\n"
     "        /* durée réelle"),
    ("        if (dansCreneau.length >= n) shortlist = dansCreneau;\n"
     "        else if (dansCreneau.length) shortlist = dansCreneau.concat(\n"
     "          shortlist.filter(function (e) { return dansCreneau.indexOf(e) === -1; }));\n"
     "        shortlist.sort(function (a, b) { return b.raw - a.raw || b.movie.vote_count - a.movie.vote_count; });\n"
     "\n"
     "        var top = diversify(shortlist, n);\n"
     "        /* le meilleur reste en tête ; les alternatives se rangent par score\n"
     "           décroissant, pour que l'affichage soit cohérent avec les chiffres */\n"
     "        var tete = top.slice(0, 1);\n"
     "        var suite = top.slice(1).sort(function (a, b) { return b.raw - a.raw; });\n"
     "        top = tete.concat(suite);",
     "        if (dansCreneau.length >= n) shortlist = dansCreneau;\n"
     "        else if (dansCreneau.length) shortlist = dansCreneau.concat(\n"
     "          shortlist.filter(function (e) { return dansCreneau.indexOf(e) === -1; }));\n"
     "        shortlist.sort(parOrdre);\n"
     "\n"
     "        var top = diversify(shortlist, n, ordre);\n"
     "        /* affichage : du meilleur score au moins bon parmi les films retenus.\n"
     "           « Le meilleur choix » est donc toujours le mieux noté de la liste,\n"
     "           et l'ordre reste cohérent avec les pourcentages affichés. */\n"
     "        top = top.slice().sort(function (a, b) { return b.raw - a.raw; });"),
    # réparation : « pont » n'existe qu'en mode Duo
    ("          round: asked, autoWidened: auto || pont,\n"
     "          relaxMessage: pont\n"
     "            ? 'Vos envies sont différentes : voici les films qui réunissent le plus de réponses de vous deux.'\n"
     "            : auto ? fallbackMessage(round) : relaxMessage(round)\n"
     "        };\n"
     "      });\n"
     "    });\n"
     "  }\n"
     "\n"
     "  /* ===================== AMBIANCE",
     "          /* « pont » n'existe qu'en mode Duo : l'utiliser ici faisait planter tout parcours solo */\n"
     "          round: asked, autoWidened: auto,\n"
     "          relaxMessage: auto ? fallbackMessage(round) : relaxMessage(round)\n"
     "        };\n"
     "      });\n"
     "    });\n"
     "  }\n"
     "\n"
     "  /* ===================== AMBIANCE"),
    # mode Duo : même principe, les paliers (tier) passent toujours en premier
    ("        return {movie: m, ra: a.raw, rb: b.raw, ca: a.criteria, cb: b.criteria, raw: fuse(a.raw, b.raw)};\n"
     "      }).sort(function (x, y) { return y.raw - x.raw || y.movie.vote_count - x.movie.vote_count; });",
     "        return {movie: m, ra: a.raw, rb: b.raw, ca: a.criteria, cb: b.criteria, raw: fuse(a.raw, b.raw)};\n"
     "      }).sort(parOrdre);"),
    ("          return x.tier - y.tier || (y.cover + y.pref) - (x.cover + x.pref) || y.raw - x.raw || y.movie.vote_count - x.movie.vote_count;\n"
     "        });\n"
     "        var top = diversify(shortlist, n);",
     "          return x.tier - y.tier || (y.cover + y.pref) - (x.cover + x.pref) || parOrdre(x, y);\n"
     "        });\n"
     "        var top = diversify(shortlist, n, ordre);"),
    ("    SHELVES: SHELVES, shelf: shelf, dedupeShelves: dedupeShelves, search: search, movie: movie, full: full, fmt: fmt};",
     "    SHELVES: SHELVES, shelf: shelf, dedupeShelves: dedupeShelves, search: search, movie: movie, full: full, fmt: fmt,\n"
     "    nouveauTirage: nouveauTirage, noterProposes: noterProposes, nbProposes: nbProposes, oublierProposes: oublierProposes};"),
]
# l'ancrage « recommend(path.filter… » ne change rien : il garantit seulement qu'on patche la bonne version
TMDB = [p for p in TMDB if p[0] != p[1]]
edits.append(patch('moodflix-tmdb.js', TMDB))

# ------------------------------------------------------------------ interface (index.html)
INDEX = [
    # nouveau tirage au début de chaque parcours, films retenus en mémoire après
    ("    var n = 5;   /* le meilleur choix + 4 autres ; 5 nouveaux à chaque « Aucun ne me tente » */\n"
     "    this.T.recommend(path, n, excluded, round).then((out) => {",
     "    var n = 5;   /* le meilleur choix + 4 autres ; 5 nouveaux à chaque « Aucun ne me tente » */\n"
     "    if (this.T.nouveauTirage) this.T.nouveauTirage();\n"
     "    this.T.recommend(path, n, excluded, round).then((out) => {"),
    ("      this.setState({screen: 'results', results: out.results, chips: out.chips, total: out.total,\n"
     "        round: out.round, relaxNote: out.relaxMessage, autoWidened: !!out.autoWidened});\n"
     "      this.remember(out.results, out.chips, false);",
     "      this.setState({screen: 'results', results: out.results, chips: out.chips, total: out.total,\n"
     "        round: out.round, relaxNote: out.relaxMessage, autoWidened: !!out.autoWidened});\n"
     "      this.noterProposes(out.results);\n"
     "      this.remember(out.results, out.chips, false);"),
    ("    T.recommendDuo(pathA, pathB, n, excluded, round).then((out) => {",
     "    if (T.nouveauTirage) T.nouveauTirage();\n"
     "    T.recommendDuo(pathA, pathB, n, excluded, round).then((out) => {"),
    ("        round: out.round, autoWidened: !!out.autoWidened || out.conflicts.length > 0, relaxNote: notes.join(' ')});",
     "        round: out.round, autoWidened: !!out.autoWidened || out.conflicts.length > 0, relaxNote: notes.join(' ')});\n"
     "      this.noterProposes(out.results);"),
    ("  remember(results, chips, duo) {",
     "  /* films proposés : gardés dans ce navigateur pour ne pas les reproposer tout de suite */\n"
     "  noterProposes(results) {\n"
     "    if (this.T.noterProposes) this.T.noterProposes(results.map(function (e) { return e.movie.id; }));\n"
     "    this.setState({memo: this.T.nbProposes ? this.T.nbProposes() : 0});\n"
     "  }\n"
     "  forgetProposed = () => {\n"
     "    if (this.T.oublierProposes) this.T.oublierProposes();\n"
     "    this.setState({memo: 0});\n"
     "  };\n"
     "  remember(results, chips, duo) {"),
    # ligne d'explication sous le sous-titre des résultats
    ("      <p style=\"margin:0;font-size:15px;line-height:1.55;color:rgba(246,238,240,.55)\">{{ resultSub }}</p>\n"
     "    </div>",
     "      <p style=\"margin:0;font-size:15px;line-height:1.55;color:rgba(246,238,240,.55)\">{{ resultSub }}</p>\n"
     "      <sc-if value=\"{{ hasMemo }}\" hint-placeholder-val=\"{{ false }}\">\n"
     "        <p style=\"margin:8px 0 0;font-size:13px;line-height:1.5;color:rgba(246,238,240,.42)\"><span>{{ memoNote }}</span> "
     "<button onClick=\"{{ forgetProposed }}\" style=\"padding:0;border:0;background:none;color:rgba(246,238,240,.62);font-size:13px;text-decoration:underline;cursor:pointer\" style-hover=\"color:#ff2d4f\">Tout oublier</button></p>\n"
     "      </sc-if>\n"
     "    </div>"),
    ("    vals.shuffleLabel = '\\u21bb Rafraîchir la liste';",
     "    vals.shuffleLabel = '\\u21bb Rafraîchir la liste';\n"
     "    vals.forgetProposed = this.forgetProposed;   /* le template ne voit que ce qui est dans vals */\n"
     "    var memo = s.memo || 0, autres = memo - s.results.length;\n"
     "    vals.hasMemo = s.results.length > 0 && memo > 0;\n"
     "    vals.memoNote = autres > 0\n"
     "      ? 'Les ' + autres + ' films déjà proposés sur cet appareil passent après les nouveautés.'\n"
     "      : 'Ces films sont gardés en mémoire sur cet appareil : la prochaine fois, tu en verras d\\u2019autres.';"),
]
edits.append(patch('index.html', INDEX))

# ------------------------------------------------------------------ confidentialité (moodflix-legal.js)
LEGAL = [
    ("  var MAJ = 'septembre 2026';", "  var MAJ = 'décembre 2026';"),
    ("        'Aucun historique, aucune liste, aucun profil n\\u2019est conservé.'",
     "        'Aucun compte, aucune liste, aucun profil n\\u2019est conservé.',\n"
     "        'Une seule chose reste sur votre appareil : la liste des films déjà proposés (leurs numéros TMDB, la date et le nombre de fois), pour ne pas vous reproposer toujours les mêmes. Elle est gardée dans votre navigateur (stockage local), n\\u2019est jamais envoyée à personne, s\\u2019efface d\\u2019elle-même au bout de 60 jours, et le lien « Tout oublier » de la page des résultats la supprime immédiatement.'"),
    ("        'Aucune donnée vous concernant n\\u2019étant conservée, il n\\u2019y a rien à consulter, rectifier ou supprimer.',",
     "        'L\\u2019éditeur ne conserve aucune donnée vous concernant : il n\\u2019y a rien à lui demander de consulter, rectifier ou supprimer. La liste des films déjà proposés reste sur votre appareil : « Tout oublier » ou l\\u2019effacement des données du site dans votre navigateur la supprime.',"),
]
edits.append(patch('moodflix-legal.js', LEGAL))

# ------------------------------------------------------------------ anglais (moodflix-i18n.js)
I18N = [
    ("'CinéMood — le bon film pour ton moment=>CinéMood — the right film for your moment'\n  ];",
     "'CinéMood — le bon film pour ton moment=>CinéMood — the right film for your moment',\n"
     "'Tout oublier=>Forget them all',\n"
     "'Ces films sont gardés en mémoire sur cet appareil : la prochaine fois, tu en verras d\\u2019autres.=>These films are remembered on this device: next time, you will see others.'\n"
     "  ];"),
    ("    [/^(\\d+) questions · une minute$/, '$1 questions · one minute'],",
     "    [/^(\\d+) questions · une minute$/, '$1 questions · one minute'],\n"
     "    [/^Les (\\d+) films déjà proposés sur cet appareil passent après les nouveautés\\.$/, 'The $1 films already suggested on this device come after new ones.'],"),
]
edits.append(patch('moodflix-i18n.js', I18N))

# ------------------------------------------------------------------ version
vpath = os.path.join(SITE, 'version.txt')
edits.append((vpath, 'CineMood build 2026-12-08-a\n'
              'variété : mémoire locale des films déjà proposés + tirage ; réparation du mode solo (pont is not defined)\n'))

for path, src in edits:   # tout a été vérifié : on écrit
    open(path, 'w', encoding='utf-8').write(src)
print('ok :', ', '.join(os.path.basename(p) for p, _ in edits))
