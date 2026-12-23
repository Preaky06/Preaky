# Refonte de cinem00d.com

Part de la page en ligne et n'y change que trois choses : la typographie (Righteous pour les titres, Figtree pour le texte), l'ordre des sections de l'accueil (accueil, le principe, catalogue) et l'écran de résultat. L'accueil animé, le néon, les couleurs, les questions, le mode Duo, l'anglais et le moteur viennent du site.

    python3 construire.py     # télécharge https://cinem00d.com/ et écrit build/index.html, prêt à déployer
    python3 apercu.py         # build/apercu/index.html, version de validation sur un échantillon de films

`construire.py` s'arrête avec un message si le site a changé à un endroit qu'il doit modifier. À lancer sur la version d'avant la refonte.

- `resultat.html`, `resultat.js`, `style.css` : l'écran de résultat
- `apercu.js` : remplace TMDB dans l'aperçu, avec le vrai moteur du site
- `fonts/` : Righteous et Figtree (licence SIL OFL)

`build/` n'est pas versionné : la page construite reprend la clé TMDB déjà présente dans la page en ligne.
