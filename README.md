# Shopping Wishlist (Android)

Expo SDK 58 / React Native app: browse DummyJSON products, save them to a wishlist that works offline, import a book from books.toscrape.com through a WebView, and refresh saved items in the background with WorkManager plus a notification that deep-links to the product.

**Download the APK:** [wishlist.apk](https://github.com/aryan877/shopping-wishlist/releases/latest/download/wishlist.apk) (arm64 Android phones; release build signed with the debug key, so allow "install unknown apps").

- What each requirement maps to in the code, and how it was verified: [REQUIREMENTS.md](REQUIREMENTS.md)
- Developer guide (layout, commands): [AGENTS.md](AGENTS.md)

```sh
npm install
npm test                 # import extraction + retry tests
./start.sh               # emulator + live reload (debug build)
./apk.sh                 # release APK -> ~/Desktop/wishlist.apk
```
