// Every hard rule from the assignment, in one place. Code reads these; nothing re-declares them.
// The Kotlin worker mirrors REFRESH (see RefreshWorker.kt), since native code can't import this file.

// Part 1: browsing and caching
export const API_BASE = 'https://dummyjson.com';
export const PAGE_SIZE = 20;
export const SEARCH_DEBOUNCE_MS = 300;
// Cached data is shown at once. If older than this it is "stale" and refetched in the background;
// if that refetch fails (offline), the cached copy stays on screen.
export const STALE_MS = 5 * 60 * 1000;

// Network rules for every request
export const HTTP_TIMEOUT_MS = 12_000;
export const RETRY = { maxAttempts: 3, baseDelayMs: 500 } as const; // 500ms, then 1s; 4xx never retried

// Part 2: WebView import
export const IMPORT_ORIGIN = 'https://books.toscrape.com';
export const IMPORT_START_URL = `${IMPORT_ORIGIN}/catalogue/a-light-in-the-attic_1000/index.html`;
export const IMPORT_REPLY_TIMEOUT_MS = 5_000;

// Part 3: background refresh (mirrored in RefreshWorker.kt / RefreshWorkModule.kt)
export const REFRESH = { maxAttempts: 3, backoffStartSeconds: 10 } as const;
export const productLink = (id: number) => `wishlist://product/${id}`;
