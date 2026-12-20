# Les balades de Tibo — Mirabelle

Jeu d'exploration 3D low-poly original. Tibo se balade dans Mirabelle, une ville de 1,2 km
de côté : le village, la gare, la station-service, le centre commercial des Arcades, la
Résidence des Tours, le quartier des Coquelicots, la ferme, le lac des Saules et la Grande Forêt.

Un vieux dessin de la ville a été déchiré en 16 morceaux. Chaque morceau trouvé se range dans
le sac à dos et complète le dessin. Une fois le dessin complet, la croix rouge indique où
creuser pour trouver le trésor. Il y a aussi 11 petits secrets à découvrir.

On peut entrer dans 11 bâtiments : le toit s'efface et la caméra passe au-dessus des murs.
Le bus relie les quartiers déjà visités à pied. Les habitants ne parlent pas : ils sont là
pour l'ambiance.

## Lancer en local

Les modules ES exigent un serveur HTTP (pas de `file://`) :

```bash
cd mirabelle
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Commandes

- ZQSD / WASD / flèches : marcher — Maj : courir — Espace : sauter
- E ou Entrée : agir (bus, télé, cloche, creuser…) — glisser la souris : caméra, molette : zoom
- B : sac à dos — M : carte — Échap / P : pause
- Mobile : joystick à gauche, saut à droite, glisser l'écran pour regarder
- Manette : stick gauche, stick droit, A saute, X/B agit, Start pause

## Structure

- `js/layout.js` plan de la ville (routes, quartiers, zones, arrêts de bus)
- `js/terrain.js` relief, lac, routes de campagne — `js/grass.js` herbe
- `js/world.js` village, végétation, ciel — `js/districts.js` les nouveaux quartiers
- `js/interiors.js` bâtiments où l'on entre et leur mobilier — `js/props.js`, `js/props2.js` objets
- `js/pieces.js` le dessin, ses 16 morceaux et le coffre au trésor
- `js/npcs.js` habitants (décor), chien, canards — `js/ui.js` sac, carte, bus, menus
- `js/main.js` boucle de jeu, sauvegarde (localStorage, clé `mirabelle-tibo-v2`)
- `vendor/three.module.min.js` three.js r170 (licence MIT)
