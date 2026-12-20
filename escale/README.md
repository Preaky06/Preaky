# Escale, planificateur de voyage

Site statique (HTML, CSS, JavaScript sans build). Ouvrir `index.html` via un serveur local :

```sh
cd escale && python3 -m http.server 8765
```

## Ce que fait le site

1. **Projet** : départ, destination (globe cliquable), dates, nuits, voyageurs, fourchette de budget, envies, rythme.
2. **Diagnostic** : coût réel contre ta fourchette. Verdicts possibles : faisable, serré, hors budget ou impossible. Le « plancher » est le voyage le moins cher possible. Le diagnostic propose aussi des alternatives : moins de nuits, autre mois, autres destinations.
3. **Composer** : tu coches transport, logement, visites, repas et expériences ; le budget suit en direct.
4. **Construire** : un board jour par jour (matin, après-midi, soir), regroupé par quartier, avec trajets et repas placés. La vue « Horaires » donne le détail minute par minute.

## API photos

`js/photos.js` donne une photo à chaque destination, lieu, adresse et quartier, en essayant ces sources dans l'ordre :

1. Les photos embarquées (`js/photos-data.js` + `img/`), produites par `tools/photos.mjs`.
2. Ton point d'accès s'il est configuré (`window.ESCALE_PHOTO_API`, par exemple `api/photo.js` avec Pexels sur Vercel).
3. Wikipédia : l'image principale de l'article. Elle n'est retenue que si l'article est géolocalisé près du lieu.
4. Wikimedia Commons : les photos géolocalisées autour du lieu, en privilégiant celles labellisées « qualité ».

Toutes les photos sont sous licence libre. L'auteur et la licence s'affichent au survol et dans le pied de page. Sans réseau, l'illustration vectorielle reste en place.

Embarquer les photos (nécessaire pour l'artefact claude.ai, qui bloque les images externes) :

```sh
NODE_USE_ENV_PROXY=1 node tools/photos.mjs                 # tout le catalogue
node tools/photos.mjs --only=lisbonne,rome --dry           # vérifier les choix d'abord
WIKIMEDIA_TOKEN=… node tools/photos.mjs --commons-only     # avec un jeton OAuth 2 Wikimedia
```

Pour remplacer ou écarter une photo, renseigne `tools/photo-overrides.json`, par exemple `{ "lisbonne:hero": "File:Nom.jpg", "rome:rome-p3": null }`.

## Prix

Les prix sont des estimations 2026 : une fourchette basse / probable / haute par poste, ajustée selon la saison et l'anticipation de réservation. Un bouton « Vérifier les prix en ligne avec Claude » relance une recherche web quand Claude est connecté. Les prix sont toujours à vérifier avant de réserver.
