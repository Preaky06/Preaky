# 🕵️ Sneaky

**Le quiz d'infiltration à jouer entre amis, dans la même pièce, chacun sur son téléphone.**

![Aperçu de l'application](docs/apercu.jpg)

Plusieurs séries de questions de culture générale. À chaque série, un joueur tiré au sort devient **la taupe** : il connaît toutes les réponses et doit faire échouer l'équipe sans se faire démasquer. Les autres répondent, débattent à voix haute, convoquent des réunions d'urgence, recoupent les indices… puis votent.

- 384 questions de culture générale en 12 catégories (+ vos **questions maison**)
- Après chaque question, un **tableau public des réponses** : qui a eu juste, qui a eu faux (en option : la réponse choisie par chacun)
- Rôles secrets révélés par **scanner d'empreinte** (maintenir le doigt), dossier identique pour tous
- **La Chouette** (dès 4 joueurs) : une agente secrète qui peut observer un joueur par série… et que la taupe démasquée tentera de capturer
- **Gadgets de la taupe** : brouillage, coupe-chrono ou falsification d'indice (un seul au choix par série). Pendant une question, le bouton « Dossier » de la taupe s'appelle « Gadgets » ; l'effet frappe tous les écrans 3 à 6 secondes après
- **Indices** débloqués par les bonnes réponses : agent blanchi, message intercepté, périmètre de suspects…
- **Réunions d'urgence**, accusations / défenses publiques, réactions, **tour de parole** optionnel, carnet de suspicion privé
- Vote avec dépouillement animé, scores cachés pendant la série, **distinctions** en fin de partie
- **Écran plateau** pour une TV ou un ordinateur, sans jamais révéler de secret
- Application installable (PWA), écran maintenu allumé, sons et vibrations, reconnexion automatique

---

## 🎮 Règles en bref

1. Le chef d'opération crée un salon. Les autres rejoignent avec le **code à 4 lettres** ou le **QR code**.
2. Chaque série commence par la révélation secrète des rôles : **agent** ou **taupe**.
3. Chaque question est une **mission d'équipe** : elle est réussie si la **réponse majoritaire** est la bonne (égalité = échec). Débattez à voix haute avant de verrouiller !
4. Après chaque question, tout le monde voit **qui a eu juste et qui a eu faux** (et la réponse choisie si le chef active « Montrer la réponse de chacun »). Un joueur qui ne se trompe jamais devient suspect.
5. La taupe voit la bonne réponse **en vert** sur son écran à chaque question. Les questions se corsent au fil des séries (échauffement → série finale), sans devenir impossibles.
6. Toutes les 2 missions réussies, l'équipe gagne un **indice** révélé à la réunion suivante.
7. Entre deux questions, un agent peut déclencher une **réunion d'urgence** (1 par partie par défaut).
8. **La Chouette** (dès 4 joueurs) : un agent tiré au sort est secrètement la Chouette. Une fois par série, après la première question, il observe un joueur dans son dossier et apprend s'il est la taupe. Si la taupe est démasquée, elle a une dernière chance : désigner la Chouette. Si elle a raison, elle récupère 300 points ; sinon la Chouette gagne 150 points de discrétion.
9. En fin de série : briefing puis **vote**. Le plus voté (s'il dépasse les abstentions) est démasqué. Taupe démasquée → les agents gagnent la série. Innocent démasqué → il est écarté et ne vote plus de la série.

| Action | Points |
| --- | --- |
| Bonne réponse (agent) | +100 |
| Voter contre la taupe | +200 |
| Taupe démasquée (chaque agent) | +100 |
| Faire écarter un innocent | −50 |
| Taupe : mission échouée | +150 |
| Taupe : vote d'un agent sur un innocent | +50 |
| Taupe : non démasquée en fin de série | +300 |
| Taupe : démasquée | −200 |
| Taupe : Chouette capturée | +300 |
| Chouette : taupe démasquée sans être capturée | +150 |

---

## 🚀 Lancer une partie en 2 minutes (sur ton ordinateur, même Wi-Fi)

Prérequis : [Node.js](https://nodejs.org) 20 ou plus.

```bash
cd sneaky
npm install
npm run build
npm start
```

Le terminal affiche deux adresses :

```
Sur cet ordinateur : http://localhost:3000
Sur le Wi-Fi      : http://192.168.1.42:3000
```

Ouvre l'adresse **« Sur le Wi-Fi »** sur chaque téléphone (ou scanne le QR code affiché dans le salon). Tous les téléphones doivent être sur le même Wi-Fi que l'ordinateur. Si ça ne charge pas, autorise Node.js dans le pare-feu de l'ordinateur.

## 🌍 Mettre l'app en ligne (pour jouer n'importe où, sans ordinateur)

Le plus simple, gratuit : **Render**.

1. Crée un compte sur [render.com](https://render.com) avec ton compte GitHub.
2. **New → Blueprint**, choisis ce dépôt : le fichier `render.yaml` à la racine configure tout.
3. Attends la fin du déploiement (≈ 3 min) et ouvre l'adresse `https://sneaky-xxxx.onrender.com`.

Limite de l'offre gratuite : le serveur s'endort après 15 min sans visite et met ~50 secondes à se réveiller. Ouvre l'app une minute avant de jouer. Une offre payante (≈ 7 $/mois) supprime ce délai.

Alternative : l'image Docker (`docker build -t sneaky . && docker run -p 3000:3000 sneaky`) se déploie sur Railway, Fly.io, un VPS, etc.

## 📱 Installer l'app sur le téléphone

- **iPhone (Safari)** : bouton Partager → « Sur l'écran d'accueil ».
- **Android (Chrome)** : menu ⋮ → « Installer l'application ».

L'app s'ouvre alors en plein écran avec son icône, comme une app native.

## 📺 Écran plateau

Sur une TV, un ordinateur ou une tablette : accueil → « Écran plateau » → code du salon. L'écran affiche le code, le QR, les questions, les indices et les verdicts en grand, sans aucune information secrète.

## 🏠 Questions maison

Dans le salon, le chef d'opération peut écrire ses propres questions (« Qui a déjà raté son train pour Nice ? »). Elles sont mélangées aux autres, sauvegardées sur son téléphone et exportables en JSON.

Pour enrichir la banque principale : `server/questions/bank.ts`, une ligne par question :

```ts
[2, 'Texte de la question ?', 'Bonne réponse', 'Mauvaise 1', 'Mauvaise 2', 'Mauvaise 3'],
// difficulté : 1 = facile, 2 = moyen, 3 = difficile
```

---

## 🛠️ Développement

```bash
npm run dev        # serveur (port 3000) + interface avec rechargement à chaud (port 5173)
npm test           # moteur de jeu + serveur temps réel (vitest)
npm run typecheck  # vérification TypeScript
node scripts/e2e.mjs http://localhost:3000 /tmp/captures   # partie complète sur 4 téléphones simulés (Playwright)
```

Architecture :

- `server/game.ts` — moteur de jeu (machine à états : salon → rôles → questions → réunions → votes → fin de série), entièrement côté serveur : les clients ne reçoivent que ce qu'ils ont le droit de voir.
- `server/rooms.ts` — salons, sessions, reconnexion (Socket.IO).
- `server/intel.ts` — génération des indices (vrais et falsifiés).
- `server/questions/` — banque de questions et tirage (sans doublon dans un même salon).
- `src/` — interface React (PWA) : `screens/` un écran par phase, `components/`, `styles/global.css`, `art/` (images 3D). La couleur de la nappe suit la phase (`components/Cloth.tsx`, variables `[data-cloth]` dans `global.css`).
- `shared/` — types et constantes communs.

### Logo

Kit complet dans `docs/logo/` : `svg/` (vectoriel, textes vectorisés), `png/` (fonds transparents, icônes, `favicon.ico`) et `sneaky-planche-logo.png` (déclinaisons, couleurs, règles). Pour tout régénérer :

```bash
pip install fonttools brotli uharfbuzz pillow
python3 docs/logo/build.py && node docs/logo/export.mjs
```

### Film de lancement (3D, 20 s)

`docs/film/` contient le film vertical de 20 s (1080×1920, 30 i/s) : un seul plan-séquence sur une table de jeu, où la taupe file sous la nappe avant d'être démasquée. Tout est écrit en code : modèles, nappe déformable, lumière, musique et bruitages.

```bash
cd docs/film && npm install
npm run build && node render.mjs stills 0.7,12.9,19.3 0.33 6   # contrôle rapide de quelques images → build/stills.png
for i in 0 1 2 3; do node render.mjs film --from $i --step 4 --spp 14 --iscale 0.9 & done; wait   # 600 images, ~15 min sur 4 cœurs
pip install tinysoundfont --no-deps && pip install scipy
python3 audio/build.py chemin/GeneralUser-GS.sf2                # musique, bruitages, voix recalée → build/mix.wav
./mux.sh                                                         # sneaky-film.mp4, version sans voix, couverture
```

- `npm run sprites -- tout` rend les mêmes modèles sur fond transparent : ce sont les pions, la taupe, la chouette et le jeton de l'interface (`src/art/*.webp`).
- `docs/film/src/stage.js` modélise la scène d'accueil (taupe, trou, maillet) en calques séparés, rendus dans `src/art/stage/` par `npm run sprites -- 'stack,rim,mole-*,glasses,paws,hammer,crowd-*,letter-*,owl'`. La chorégraphie est dans `src/lib/whack.ts`, les bruitages dans `src/lib/sound.ts`.
- Les moments clés sont dans `T` (`src/story.js`) ; `audio/build.py` reprend les mêmes repères. 108 BPM : 9 mesures font 20,000 s, la musique boucle juste.
- Crédits et licences des sons : `docs/film/credits-sons.md`.

### Teaser vidéo (motion design)

`docs/teaser/teaser.html` est le teaser vertical de 15 s (1080×1920, TikTok / Reels / Stories) : ouvrez-le dans un navigateur pour le voir tourner en boucle, ou ajoutez `?t=8.5` pour figer un instant. Pour produire le MP4 :

```bash
node docs/teaser/export.mjs docs/teaser/sneaky-teaser.mp4   # 450 images à 30 i/s, H.264 (nécessite Playwright et ffmpeg)
```

Version avec voix off (animation recalée sur les respirations de la voix, son ramené à −14 LUFS) :

```bash
node docs/teaser/export.mjs docs/teaser/sneaky-teaser-voix.mp4 --voix docs/teaser/voix-off-sneaky-dossier-07.mp3
```

Les points de synchro sont dans `VOICE_SYNC` (teaser.html) ; `teaser.html?voix` affiche le minutage calé sur la voix.

Limites connues : les parties vivent en mémoire (un redémarrage du serveur les efface) ; la vibration n'existe pas sur iPhone ; le maintien de l'écran allumé demande iOS 16.4+ ou un Android récent.
