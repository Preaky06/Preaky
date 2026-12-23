# Alma, agent IA vocal

Site en une seule page : `index.html` contient les polices, les voix et l'espace client.

    python3 construire.py             # assemble index.html depuis src/, fonts/ et audio/
    python3 voix.py phrases alma      # enregistre les phrases manquantes d'une voix (alma, hugo, karim, lea, 3, 4)
    python3 voix.py monter            # assemble les échanges dans audio/

- `src/page.html`, `src/site.js`, `src/style.css` : site public
- `src/voix.js` : lecteur et sphère vocale, partagés
- `src/espace.html`, `src/espace.js`, `src/espace.css` : espace client
- `conversations.json` : tous les textes dits, `|` sépare les phrases enregistrées une par une
- `modeles/` : extraits des appels du premier site, dont `convertir.py` reprend le timbre

`voix.py` demande `sherpa-onnx<1.13`, Supertonic 3 et Whisper small dans `~/tts_models`, et dans `~/vc` : un environnement Python avec torch, knn-vc et ses modèles, et `spk.onnx` (wespeaker).

Pas encore branchés : téléphone, SMS, agenda, connexion Google, paiement, et l'IA qui exécute les tâches.
