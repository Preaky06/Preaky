# Alma, agent d'accueil IA

Site en une seule page : `index.html` contient les polices, les quatre appels d'exemple et l'espace client.

    python3 construire.py        # assemble index.html depuis src/, fonts/ et audio/
    node src/essai.test.js       # 21 conversations types contre l'essai écrit
    python3 voix.py resto        # régénère un appel dans build/, à copier ensuite dans audio/

- `src/page.html` : site public · `src/espace.html` et `src/espace.js` : espace client
- `src/appels.js` : lecteur des appels et exemples par métier
- `src/moteur.js` : essai écrit, règles simples qui lisent la fiche du client
- `conversations.json` : texte des appels, `|` sépare les phrases générées une par une

`voix.py` demande `sherpa-onnx<1.13` et les modèles Supertonic 3 et Whisper small dans `~/tts_models`. Voix : Supertonic 3 (Supertone), licence OpenRAIL-M.

Pas encore branchés : téléphone, SMS, agenda, connexion Google, paiement.
