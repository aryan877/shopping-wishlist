# Wishlist app

Shopping Wishlist assignment: Expo SDK 58, React Native 0.88, TypeScript, Android. The full list of
requirements, where each one lives and how it was verified is in `REQUIREMENTS.md`. Keep that file
current when behaviour changes.

## Layout
- `App.tsx`: tabs (Products, Wishlist), a stack for Details and Import, and deep links (`wishlist://product/<id>`).
- `src/rules.ts`: every hard rule (page size, staleness, timeouts, retries, import site). Change rules here only.
- `src/data/`: `http.ts` (the one fetch and retry helper), `db.ts` (SQLite tables), `api.ts` (DummyJSON and the query cache).
- `src/store/wishlist.ts`: the one wishlist store. `persistFresh` is the only way fresh product data is saved.
- `src/hooks/`, `src/screens/`, `src/components/`, `src/ui.tsx`: screens and hooks.
- `src/import/bookImport.ts` + `src/screens/ImportScreen.tsx`: Part 2 WebView import.
- `src/refresh/` + `modules/refresh-work/`: Part 3. Kotlin WorkManager worker, notification and JS bridge.
- `tests/`: `npm test` (node test runner + jsdom, runs against a saved copy of the real book page).

## Commands
- `./start.sh`: boots the `Interview_API36` emulator, Metro on 8099, opens the app.
- Native rebuild after Kotlin or native dependency changes, from `android/`:
  `./gradlew app:assembleDebug -PreactNativeArchitectures=arm64-v8a`, then install `app/build/outputs/apk/debug/app-debug.apk`.
- `./apk.sh`: release APK at `~/Desktop/wishlist.apk`. Use it for the offline demo, because the debug build needs Metro.
- `npm test` and `npx tsc --noEmit` must pass.

## Rules
- Don't run `expo prebuild --clean`: it would remove `MainActivity.onNewIntent`, which cold-start notification taps need.
- Keep retry, staleness and duplicate rules in one place. The Kotlin values mirror `REFRESH` in `src/rules.ts`.
- Disclosed AI assistance: built with an AI coding agent. Say so if asked.
