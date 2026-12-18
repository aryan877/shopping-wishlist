# Shopping Wishlist: hard rules and where they live

The constants behind every rule are in `src/rules.ts`. The Kotlin worker mirrors the Part 3 values, and comments point back to that file.

## Part 1: Browse, save, offline

| Rule | Where | How |
|---|---|---|
| List rows show thumbnail, title, price and saved status | `components/ProductRow.tsx` | Each row reads its own saved flag through `useSaved` |
| Pagination while scrolling | `hooks/useProductSearch.ts` `loadMore` | Uses `skip = items.length` with `PAGE_SIZE` 20. Rows are deduplicated by id |
| Search runs against the API, not downloaded data | `data/api.ts` `pageUrl` | Calls `/products/search?q=…&limit=20&skip=…` |
| Loading, empty, error and retry states | `ListScreen` + `ui.tsx` `State` | One `retry` covers both a failed first page and a failed next page |
| An older search can't replace newer results | `useProductSearch` | Debounce, then each search gets a request id and the previous request is aborted. A response applies only if its id is still the latest |
| Details are opened by id, then resolve current data | `hooks/useProduct.ts` | Shows the saved or cached copy first, then fetches |
| Going back keeps the query and scroll position | `App.tsx` | Tab screens stay mounted under the details screen |
| Saving or removing updates every screen at once | `store/wishlist.ts` | One store, read through `useSyncExternalStore` |
| Wishlist and full details persist | SQLite `wishlist.snapshot` | Saving from the list also fetches full details (`saveProduct`) |
| Text is readable offline after a relaunch | `wishlist` table + expo-image disk cache | The store loads from SQLite before the first render |

### Staleness: when cached data is refreshed

- **Product pages** (`query_cache`): shown straight away. Older than `STALE_MS` (5 min) counts as stale and is refetched. If that fetch fails, the cached copy stays on screen. When offline, "load more" falls back to cached pages.
- **Product details:** the saved or cached copy shows first. Opening details always refetches. If that fetch fails, the screen shows "Couldn't update — showing saved copy".
- **Saved copies:** updated only through `wishlist.persistFresh` (details screen, background refresh). It updates the saved copy only and never changes saved status.

### Network rules (all JS requests)

`data/http.ts`:
- **Timeout:** 12 s.
- **Attempts:** `RETRY.maxAttempts` (3), with backoff of 500 ms and then 1 s.
- **Never retried:** 4xx responses and aborted requests.

## Part 2: WebView import

| Rule | Where |
|---|---|
| "Import from website" on the Wishlist screen; opens the exact page | `IMPORT_START_URL` |
| "Import this item" button sits outside the WebView | `ImportScreen.tsx` |
| Reads the page DOM with JS inside the WebView; nothing hardcoded | `extractScript` (`import/bookImport.ts`) |
| Relative image URLs resolved | `new URL(src, document.baseURI)` |
| Structured message sent to the app | `postMessage({type, requestId, data})` |
| Invalid, stale or foreign messages and missing fields handled | `parseImportMessage`. Title and source are required; price, availability and image may be null |
| Native preview with Confirm | Modal in `ImportScreen` |
| Own source identity, not a DummyJSON id | `key = web:<sourceUrl>`, `kind = external` |
| No duplicate imports | `source_url UNIQUE` + `INSERT OR IGNORE`, checked before the preview too |
| Navigation limited to https://books.toscrape.com | `onShouldStartLoadWithRequest` → `isAllowedUrl`, which rejects look-alike domains |
| No scraping the whole site | The script reads only the page on screen, once per tap |

## Part 3: Background refresh and notification

**Android mechanism: WorkManager.** The local Expo module is `modules/refresh-work`.

- **Durable job:** each tap enqueues a `OneTimeWorkRequest` holding the product id and URL. WorkManager stores it in its own database and schedules it through JobScheduler. It survives the screen closing, the app being killed and a reboot. No JS timer is involved.
- **No duplicate pending jobs:** `enqueueUniqueWork("refresh-product-<id>", KEEP)`. Rapid taps reuse the pending job.
- **Network:** a `CONNECTED` constraint means offline time doesn't use up attempts; the job waits for a network.
- **Bounded retries:** up to 3 attempts, with exponential backoff of 10 s and then 20 s. A 4xx fails immediately. When attempts run out, the job ends with `Result.failure`, the screen shows an error, and **no** notification is posted.
- **Persistence:** the worker writes the product JSON to SharedPreferences before reporting success. JS copies it into SQLite through `persistFresh` at startup, when the app returns to the foreground, and on the success event. The saved status is never touched.
- **Notification:** title "Refresh complete", body the product title. It's posted by the worker itself, so it works with the app closed.
- **Tap action:** opens `wishlist://product/<id>`. `App.tsx` handles it through `getInitialURL` (cold start) and the `url` event (app running). `MainActivity.onNewIntent → setIntent` makes the link work when Android brings back a killed task.
- **Permission:** asked on the first "Refresh in background" tap. If denied, the work and persistence still run, and only the notification is skipped.

## Verified on the emulator (Interview_API36)

- **Pagination:** the list moves past the first 20.
- **Rapid searches:** typing with requests still in flight leaves only the latest results.
- **Scroll position:** unchanged after opening details and going back.
- **Save from the list:** shows in the Wishlist and the full details are stored. Unsaving in the Wishlist clears the list heart.
- **Offline after a relaunch** (internet DNS cut): the Wishlist and the saved details' text are readable.
- **Import from the exact page:** title, £ price, stock and absolute image are correct. A second import is blocked.
- **Refresh with permission denied:** saves, no notification.
- **Refresh with permission allowed:** notification posted.
- **5 taps while offline:** 1 pending job.
- **Notification tap:** opens details with the app running and from a cold start.
- **Failure against a server that always returns 503:** 3 attempts at +0, +10 and +20 s, then "Refresh failed…" on screen, no notification, and the product stays saved.

## Automated tests

`npm test` runs 9 tests:
- `tests/bookImport.test.ts` runs the real injected script against a saved copy of the actual page, plus the message, domain and missing-field cases.
- `tests/retry.test.ts` covers the shared retry rule.

## Demo notes

- **Offline demo:** use the release APK (`./apk.sh`). The debug build loads its JS from Metro, which airplane mode cuts off.
- **Live debugging exercise:** point `API_BASE` at a local server that always answers 503 and watch the bounded retries and the error state, as in the failure check above.
- **Don't** run `expo prebuild --clean`: it would remove the `MainActivity.onNewIntent` fix.
