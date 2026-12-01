# Mine de rien

Jeu mobile multijoueur de devinettes (duel 1v1, ou groupe de 3 à 6). À chaque manche, un joueur devient l'orateur :
son téléphone lui montre un mot secret tiré du thème de la manche (« valise » pour « Les pires vacances »…). Il doit
le faire deviner aux autres sans jamais le dire, ni un mot de sa famille, avant la fin du chrono (30, 60 ou 90 s).
Les autres répondent à voix haute (l'orateur touche « Trouvé ! ») ou tapent leurs propositions, validées
automatiquement et visibles de tous. Trouvé dans le premier tiers du chrono : 3 points pour celui qui trouve et 3
pour l'orateur ; deuxième tiers : 2 ; dernier tiers : 1. L'orateur peut passer le mot (0 point). Le rôle tourne à
chaque manche ; les joueurs simulés devinent mais ne font jamais deviner.

**1 440 mots** répartis en 48 thèmes et 6 collections. Rien n'est payant : les collections se débloquent avec les
points gagnés en partie (Essentiels d'emblée, puis Nature à 8 pts, Entre potes à 20, Culture pop à 35, Tour du monde
à 55, Piège absolu à 80). Seules celles de l'hôte comptent. Le générateur de thèmes personnalisés est gratuit.

Stack : Expo SDK 58 · React Native 0.88 · TypeScript strict · React Navigation 7 · Supabase Realtime (Broadcast +
Presence) ou relais WebSocket · AsyncStorage · expo-haptics.

## Direction artistique

Nuit indigo, jaune surligneur pour les actions principales et le mot secret, rose pour les échecs, vert pour les mots trouvés ;
éléments cernés d'encre avec relief 3D, police cartoon Luckiest Guy (titres) et Nunito (texte). La mascotte
« Mine » est une bulle de dialogue déguisée (chapeau mou, lunettes-nez-moustache) qui siffle l'air de rien. Les
actions de l'accueil sont des bulles de discussion alternées, le fond est parsemé de bulles et de points de
suspension, les collections sont des polaroïds. Tout est dessiné en SVG (`src/components/Mascot.tsx`, `PackArt.tsx`,
`GameBackground.tsx`, `Logo.tsx`) : aucune image bitmap à maintenir.

Les noms internes (dossier `les-interdits`, clés de stockage `les-interdits:*`, `useLesInterditsRoom`) n'ont pas
changé, pour conserver les profils et achats déjà enregistrés sur les appareils.

## Démarrage

```bash
cd les-interdits
npm install
cp .env.example .env        # facultatif : sans Supabase, l'app démarre en mode local
npx expo start              # puis scanner le QR code avec Expo Go (iOS/Android)
```

Vérifications :

```bash
npm run typecheck   # tsc strict sur l'app + les tests
npm test            # 19 tests : données, règles, liens d'invitation, protocole, moteur multijoueur et relais
```

## Version en ligne (Render)

Le jeu est déployé sur **https://mine-de-rien.onrender.com** : ouvre ce lien sur chaque téléphone, crée un
salon et fais scanner le QR code, aucune installation n'est nécessaire.

Un seul service Node (`server/`) sert la version web et relaie les parties en WebSocket (`/ws`). Il est décrit
dans `render.yaml` (offre gratuite, région Francfort). Le redéploiement automatique à chaque push exige que
l'application GitHub de Render ait accès au dépôt ; sans elle, lancer « Manual Deploy » dans le tableau de bord
(ou `POST /v1/services/<id>/deploys` sur l'API Render).
Sur l'offre gratuite, le service se met en veille après 15 minutes sans visite : la première ouverture prend
alors 30 à 60 secondes.

Pour que l'app mobile (Expo Go) joue avec les joueurs du site, ajoute dans `.env` :

```bash
EXPO_PUBLIC_RELAY_URL=wss://mine-de-rien.onrender.com/ws
EXPO_PUBLIC_WEB_APP_URL=https://mine-de-rien.onrender.com
```

En local : `EXPO_PUBLIC_RELAY_SAME_ORIGIN=1 npm run build:web` puis `npm run serve` (port 10000).

## Multijoueur entre téléphones (Supabase)

1. Créer un projet sur supabase.com.
2. SQL Editor → exécuter `supabase/schema.sql` (idempotent).
3. Project Settings → API : copier l'URL et la clé `anon` dans `.env`
   (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`).
4. Realtime → Settings : laisser l'accès aux canaux publics autorisé (l'app utilise des canaux publics).
5. Relancer `npx expo start -c` (les variables `EXPO_PUBLIC_*` sont injectées au build).

L'accueil affiche « En ligne : multijoueur entre téléphones via Supabase Realtime » quand la configuration est prise
en compte.

## Inviter par QR code

Le salon de l'hôte affiche un QR code (touche-le pour l'agrandir). Il contient un lien d'invitation :
`exp://…/--/rejoindre/MR-7KQ` dans Expo Go, `minederien://rejoindre/MR-7KQ` dans un build, `…#MR-7KQ` sur le
web. L'appareil photo du téléphone ouvre l'app directement sur l'écran Rejoindre, qui se connecte seul ; un joueur
sans pseudo passe d'abord par l'onboarding. Dans l'app mobile, « Scanner le QR code » (écran Rejoindre) fait la
même chose avec la caméra intégrée. Pour la version web hébergée, `EXPO_PUBLIC_WEB_APP_URL` fixe l'adresse encodée.

## Mode local (sans Supabase)

- Mobile : salon sur un seul appareil + joueurs simulés (« Ajouter un joueur simulé » dans le salon).
- Web (`npx expo start --web`) : deux onglets du même navigateur jouent ensemble via `BroadcastChannel`.

## Architecture

| Dossier | Rôle |
| --- | --- |
| `src/services/roomEngine.ts` | Moteur de salon, autorité hôte : tirage du mot dans le thème, rotation de l'orateur, chrono, validation des propositions, scores, joueurs simulés. TypeScript pur, testé. |
| `src/services/realtime.ts` | Transport Supabase Realtime ou moteur local de repli (choix automatique). |
| `src/services/supabase.ts` | Client Supabase, `isSupabaseConfigured()`, persistance des salons/manches. |
| `src/logic/progression.ts` | Déblocage des collections par les points gagnés (progression locale, jamais perdue). |
| `src/hooks/useLesInterditsRoom.ts` | Façade React du moteur (contexte partagé par tous les écrans). |
| `src/hooks/useAppStore.ts` | Pseudo, progression (collections débloquées), statistiques, classement de session, thèmes perso. |
| `src/data/topics.ts`, `themeWords.ts` | 6 collections × 8 thèmes × 30 mots à faire deviner + `generateCustomTopic`. |
| `server/` | Serveur Node : version web + relais temps réel `/ws` (Render). |

## Limites connues

- La progression est stockée sur l'appareil : changer de téléphone ou vider les données du navigateur la remet à zéro.
- Le mot de l'orateur circule sur un canal Broadcast public filtré par destinataire : un client modifié pourrait
  le lire. Un secret strict exige des canaux privés Supabase (RLS sur `realtime.messages`) ou une Edge Function.
- Si l'hôte quitte, le salon se ferme (pas de migration d'hôte).
- « Trouvé ! » et « ne pas dire le mot » reposent sur l'honnêteté des joueurs (pas de reconnaissance vocale).
- Les politiques RLS de `schema.sql` sont des politiques de développement.
