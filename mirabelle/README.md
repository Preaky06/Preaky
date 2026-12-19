# Les balades de Tibo — Mirabelle

Jeu d'exploration 3D low-poly original : Tibo se balade dans Mirabelle, sa petite ville
entre les bois et l'étang, et cherche 16 trésors cachés (plus 6 petits secrets).

## Lancer en local

Les modules ES exigent un serveur HTTP (pas de `file://`) :

```bash
cd mirabelle
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Commandes

- ZQSD / WASD / flèches : marcher — Maj : courir — Espace : sauter
- E ou Entrée : parler / interagir — glisser la souris : tourner la caméra, molette : zoom
- B : sac à dos — M : carte — Échap / P : pause
- Mobile : joystick à gauche, saut à droite, glisser l'écran pour regarder
- Manette : stick gauche, stick droit, A saute, X/B interagit, Start pause

## Structure

- `js/layout.js` plan de la ville (routes, zones, chemins) — `js/world.js` construit tout
- `js/items.js` les 16 trésors — `js/npcs.js` habitants, chien, canards
- `js/main.js` boucle de jeu, sauvegarde (localStorage), menus
- `vendor/three.module.min.js` three.js r170 (licence MIT)
