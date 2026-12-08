# CinéMood : variété des propositions

`variete.py` modifie les sources du site (build `2026-10-28-b`) pour qu'un même parcours ne
donne plus toujours les mêmes films. Les sources du site ne sont pas dans ce dépôt public,
parce que `moodflix-tmdb.js` contient une clé TMDB en clair.

```
python3 variete.py /chemin/vers/site-simple
```

Avant d'écrire quoi que ce soit, le script vérifie que chaque passage à modifier existe une seule
fois. Sur une autre version du site, il s'arrête sans rien toucher.

## Ce qui change

| Fichier | Changement |
|---|---|
| `moodflix-tmdb.js` | Ajoute une mémoire des films déjà proposés : numéro TMDB, date et nombre de propositions, dans le `localStorage` du visiteur, pendant 60 jours. Ajoute aussi un tirage au sort. Les deux servent à choisir les films montrés. Le score affiché reste le même. |
| `moodflix-tmdb.js` | Corrige le mode solo. `recommend()` lisait `pont`, une variable qui n'existe qu'en mode Duo, et tous les parcours solo plantaient (« pont is not defined »). |
| `index.html` | Lance un nouveau tirage à chaque parcours et enregistre les films proposés. Ajoute sous les résultats une ligne d'explication et un lien « Tout oublier ». |
| `moodflix-legal.js` | Met à jour la page Confidentialité, qui disait qu'aucun historique n'était conservé. |
| `moodflix-i18n.js` | Traduit en anglais les nouveaux textes. |

## Comment un film est choisi

`ordre = score − lassitude + tirage`

- **lassitude** : 30 points × nombre de propositions (3 au maximum). Elle diminue de façon
  linéaire et vaut 0 au bout de 60 jours.
- **tirage** : 0 à 8 points, tiré à chaque parcours.

Les films sont présélectionnés et diversifiés selon `ordre`, puis affichés par score réel. Le
« meilleur choix » est donc toujours le film le mieux noté parmi ceux qui sont montrés.

## Mesure (parcours « Téméraire », 37 films passent les filtres, 5 montrés)

- Avant : 3 passages, 3 fois les mêmes 5 films.
- Après : les 6 premiers passages montrent 30 films différents, notés de 68 à 91 %. Ensuite, les
  films reviennent à tour de rôle et deux listes de suite ne sont jamais identiques.
