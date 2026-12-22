# Vomalia v2 · « Tu vois ce que tu entends »

Deuxième film de présentation de l'app Vomalia. Format vertical 9:16 (1080×1920), 24,6 s, 60 i/s, musique à 100 BPM. Chaque coupe tombe sur un temps.

- `vomalia-motion-v2.mp4` : la vidéo finale (Reels, TikTok, Stories, Shorts).
- `vomalia-motion-v2.html` : la même animation, jouable dans un navigateur (barre de lecture, bouton « Son »). Fichier autonome.

## L'idée

Un oscilloscope en mode XY trace le canal gauche à l'horizontale et le canal droit à la verticale. Deux sons purs dans un rapport simple (1:1, 3:2, 1:2…) dessinent une figure de Lissajous. Le film donne une figure à chaque état. La bande-son joue exactement ces paires stéréo : même rapport, même phase de départ, même lente dérive. Branchée sur un oscilloscope en XY, la couche de tons trace les figures de la vidéo.

| État | Figure (gauche:droite) | Fréquence affichée (app) |
|---|---|---|
| Calme | 1:1 (cercle) | 396 Hz |
| Concentration | 3:2 | 741 Hz |
| Sommeil | 1:2 | 174 Hz |
| Motivation | 3:4 | 417 Hz |
| Méditation | 1:3 | 852 Hz |
| Créativité | 5:4 | 639 Hz |
| Bonne humeur | 2:3 | 528 Hz |
| Récupération | 3:1 | 285 Hz |
| Douleur | 2:1 | 174 Hz |
| Repos | 4:5 | 285 Hz |

Pour l'oreille, les paires sont jouées dans le registre 200–440 Hz (fréquence de l'app ramenée d'une ou deux octaves). L'écran affiche la fréquence de l'app.

## Déroulé (1 temps = 0,6 s)

| Temps | Scène |
|---|---|
| 0–3,6 s | Un point lumineux au centre d'un écran d'oscilloscope. « À quoi ressemble le calme ? » Le son monte, le point s'ouvre en cercle. 396 Hz · Alpha 10 Hz. |
| 3,6–7,2 s | Une question par temps : la concentration, le sommeil, la motivation, la méditation, la créativité, la récupération. Chaque fois, nouvelle figure, couleur et fréquence. Roulement et montée. |
| 7,2–9,6 s | Impact. La dernière figure plonge dans sa carte. « 10 états. 10 fréquences. » Les 10 séances de l'app en cartes, chacune avec sa figure. |
| 9,6–16,2 s | Le téléphone entre en 3D. Vraie app : « Dis comment tu te sens » (puce Anxieux·se), « Vomalia choisit ta séance » (Calme · 15 min), lecteur 396 Hz, « Au casque : battement binaural », passage sur haut-parleur (« le son s'adapte », ton isochrone). |
| 16,2–19,2 s | Plongée dans le visualiseur du lecteur jusqu'à un schéma XY. 396 Hz à gauche, 406 Hz à droite : l'ellipse tourne au rythme de la différence. « Ton cerveau perçoit un battement de 10 Hz. » La rotation est ralentie ×20 pour être visible. La musique s'efface : au casque, on entend le vrai battement. |
| 19,2–23,7 s | Impact. L'ellipse devient le cercle autour du logo. « vomalia », « Des fréquences pour chaque état. », bouton « Lance ta séance », mention « Bien-être sonore. Ne remplace pas un avis médical. » |
| 23,7–24,6 s | L'écran s'éteint comme un tube cathodique : une ligne, puis un point. Le film commence et finit sur un point lumineux. |

## Son

Synthèse en numpy, accordée sur sol = 396 Hz pour que la séance Calme soit dans la tonalité. Grille : kick, clap, charleston, shaker, basse en side-chain. Accords Mi m9, Do maj9, Sol add9, Ré sus4 → Ré. Arpèges en croches, un pluck par carte, deux impacts et deux montées. Viennent ensuite les tons des figures, la séance de l'app (binaural, puis isochrone au passage sur haut-parleur) et le vrai binaural 396/406 Hz du break. Limiteur, puis normalisation à −16 LUFS (crête −1,5 dBTP).

## Modifier et régénérer

Tout le minutage est en haut du script de `src/index.html` : `BPM`, `SEQ` (états du montage), `FIG` (rapport de chaque figure), `CAPS` (légendes), `TAPS`, `KICKS`, `DUR`. `CUES` exporte ces repères vers `tools/audio.py` : image et son ont une seule source de minutage. L'arrangement musical (accords, motifs) est dans `tools/audio.py`.

Aperçu d'un instant précis : ouvrir `vomalia-motion-v2.html?t=17.6`.

```sh
tools/make.sh          # 30 i/s
FPS=60 tools/make.sh   # 60 i/s (version livrée)
```

Prérequis : Node + Playwright/Chromium, Python 3 + numpy, ffmpeg.
