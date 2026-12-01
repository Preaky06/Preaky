This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run `npm run typecheck` and `npm test` before declaring any task done.

## Navigation & Routing

- This project deliberately uses **React Navigation 7** (`@react-navigation/native` + `@react-navigation/native-stack`), not Expo Router. Do not migrate.
- Routes and their params are typed in `src/types/navigation.ts` (`RootStackParamList`); screens live in `src/screens/` and are registered in `App.tsx`.
- Room-driven navigation (lobby → game → result) reacts to `room.phase` from `useLesInterditsRoom()`; leaving a room goes through `useRoomExitGuard`.

## Project map

- `src/services/roomEngine.ts`: host-authoritative game engine (pure TS, no React). Guessing game: each round a rotating human « orateur » gets a secret word drawn from the round topic and makes the others guess it without saying it; guesses can be spoken (orateur taps « Trouvé ! ») or typed (auto-validated). Covered by `npm test`.
- The user-facing name is « Mine de rien »; internal identifiers (`les-interdits` folder, storage keys, `useLesInterditsRoom`) are kept on purpose to preserve saved data.
- `src/services/realtime.ts`: Supabase Realtime transport, with an automatic local fallback when env vars are missing.
- `src/data/topics.ts` + `src/data/themeWords.ts`: 48 topics in 6 collections, 30 words each (1,440) + `generateCustomTopic`. Nothing is paid: collections unlock with points earned in play (`src/logic/progression.ts`); custom topics are free.
- `supabase/schema.sql`: tables, triggers and dev RLS policies.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
