# CinéMood : variété des propositions

`variete.py` modifie le site en ligne (le fichier `index.html` du dépôt `Preaky06/cinemood`,
publié sur cinem00d.com par GitHub Pages). Après la modification, un même parcours ne donne plus
toujours les mêmes films.

```
python3 variete.py index.html-en-ligne index.html-corrigé
```

Ce fichier `index.html` est « autonome » : la page et ses scripts y sont rangés compressés. Le
script extrait le moteur, la page et les textes légaux, puis les modifie et les remet en place. Le
reste du fichier ne change pas. Avant d'écrire quoi que ce soit, il vérifie que chaque passage à
modifier existe une seule fois. Sur une autre version du site, il s'arrête sans rien toucher.

## Ce qui change

- **Mémoire.** Chaque navigateur garde la liste des films déjà proposés (numéro TMDB, date, nombre
  de propositions), dans son `localStorage`, pendant 60 jours au plus. Rien n'est envoyé.
- **Choix des films.** Le choix suit la formule `score − lassitude + tirage` :
  - la lassitude vaut 30 points × nombre de propositions (3 au maximum), et elle baisse de façon
    linéaire jusqu'à 0 au bout de 60 jours ;
  - le tirage ajoute 0 à 8 points, tirés à chaque parcours ;
  - le mode Duo applique la même règle à son propre score.
- **Affichage.** Il ne change pas : la liste reste triée par vrai score et les pourcentages
  affichés sont les mêmes.
- **Confidentialité.** La page signale désormais la liste gardée dans le navigateur. Elle disait
  auparavant qu'aucun historique n'était conservé.

## Mesure (parcours « Téméraire », 37 films passent les filtres, 5 montrés)

- Avant : deux passages, deux fois les mêmes 5 films.
- Après :
  - les 6 premiers passages montrent 30 films différents, notés de 68 à 91 % ;
  - ensuite, les films reviennent à tour de rôle et deux listes de suite ne sont jamais identiques ;
  - en mode Duo, 3 passages donnent 3 listes différentes.
