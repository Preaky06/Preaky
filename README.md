# Preaky

Portfolio de Maël Gillet (Preaky) : identités visuelles, affiches, illustration 3D et produits numériques.

Site statique, sans étape de build : HTML, CSS et un petit script JavaScript.

## Pages

| Fichier | Contenu |
| --- | --- |
| `index.html` | Accueil, réalisations, disciplines, à propos, contact |
| `cinemood.html` | Étude de cas du site CinéMood |
| `vomalia.html` | Étude de cas de l’app mobile Vomalia |
| `sneaky.html` | Étude de cas du jeu multijoueur Sneaky |
| `prototypes/vomalia.html` | Prototype interactif de Vomalia (fichier autonome) |

Les styles sont dans `assets/css/style.css`, la visionneuse d’images et le bouton « Copier l’adresse » dans `assets/js/main.js`, les images en WebP dans `assets/img/`.

## Voir le site en local

Ouvrir `index.html` dans un navigateur, ou lancer un petit serveur :

```sh
npx serve .
```

## Mettre en ligne avec GitHub Pages

1. Sur GitHub : **Settings → Pages**.
2. Source : **Deploy from a branch**, branche `main`, dossier `/ (root)`.
3. Le site est publié à l’adresse `https://<compte>.github.io/Preaky/`.

## Ajouter une pièce graphique

1. Exporter l’image en WebP (1080 px de large suffisent) dans `assets/img/`.
2. Dans `index.html`, copier un bloc `<article class="piece">` de la section « Logos et personnages » ou « Affiches », puis changer l’image, le titre, le texte et la palette.
3. Ajouter une vignette dans la planche d’ouverture (`<ul class="sheet">`) si le projet doit apparaître en haut de page.

## Générer le portfolio en PDF

Le PDF est une composition à part, page par page (A4, 15 pages) : `outils/pdf/portfolio.html` et `outils/pdf/portfolio.css`. Il reprend les images du site (`assets/img/`) mais ses textes sont écrits pour le PDF : après une modification du site, reporter le changement dans le gabarit s’il concerne le PDF.

```sh
NODE_PATH="$(npm root -g)" bash outils/pdf/construire.sh Portfolio-Mael-Gillet-Preaky.pdf
```

Le script signale toute page dont le contenu dépasse. Prérequis : Python 3 avec Pillow et pypdf, et Node avec Playwright.
