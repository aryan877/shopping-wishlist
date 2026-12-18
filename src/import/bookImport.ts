// WebView import: the script that runs inside the page, and the check for what it sends back.
// Kept free of React so it can be unit tested.

import { IMPORT_ORIGIN, IMPORT_START_URL } from '../rules';

// Opens the exact page the assignment names. Links stay inside books.toscrape.com, and the
// import works on whichever single book page is on screen (never a crawl of the site).
export const IMPORT_URL = IMPORT_START_URL;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ALLOWED = new RegExp(`^${escapeRe(IMPORT_ORIGIN)}(/|$)`);
// A single book's page, e.g. /catalogue/a-light-in-the-attic_1000/index.html (not /catalogue/category/...).
const BOOK_PAGE = new RegExp(`^${escapeRe(IMPORT_ORIGIN)}/catalogue/(?!category/)[^/]+/index\\.html$`);

export const isAllowedUrl = (url: string) => ALLOWED.test(url);
export const isBookPage = (url: string) => BOOK_PAGE.test(url.split(/[?#]/)[0]);

export type ImportedBook = {
  sourceUrl: string;
  title: string;
  price: string | null;
  availability: string | null;
  image: string | null;
};

export type ParseResult = { ok: true; book: ImportedBook } | { ok: false; error: string };

// Runs inside the WebView. Reads the page that is on screen right now; nothing is hardcoded.
// requestId lets the app ignore any message that isn't the answer to the latest tap.
export function extractScript(requestId: string) {
  return `(function () {
  function text(sel) {
    var el = document.querySelector(sel);
    var t = el && el.textContent ? el.textContent.replace(/\\s+/g, ' ').trim() : '';
    return t || null;
  }
  var image = null;
  var img = document.querySelector('#product_gallery img') || document.querySelector('.product_page img');
  var src = img && img.getAttribute('src');
  if (src) { try { image = new URL(src, document.baseURI).href; } catch (e) {} }
  window.ReactNativeWebView.postMessage(JSON.stringify({
    type: 'wishlist-import',
    requestId: ${JSON.stringify(requestId)},
    data: {
      sourceUrl: location.href.split('#')[0],
      title: text('.product_main h1'),
      price: text('.product_main .price_color'),
      availability: text('.product_main .availability'),
      image: image
    }
  }));
})(); true;`;
}

const str = (v: unknown, max = 500): string | null =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;

// Everything coming out of the WebView is untrusted: validate before it reaches the store.
export function parseImportMessage(raw: string, expectedRequestId: string | null): ParseResult {
  let msg: any;
  try {
    msg = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'The page sent a message the app could not read.' };
  }
  if (!msg || typeof msg !== 'object' || msg.type !== 'wishlist-import' || typeof msg.data !== 'object' || !msg.data) {
    return { ok: false, error: 'The page sent an unexpected message.' };
  }
  if (!expectedRequestId || msg.requestId !== expectedRequestId) {
    return { ok: false, error: 'Ignored an outdated import message.' };
  }

  const d = msg.data;
  const sourceUrl = str(d.sourceUrl, 2000);
  if (!sourceUrl || !isAllowedUrl(sourceUrl)) return { ok: false, error: 'This page is not on books.toscrape.com.' };

  const title = str(d.title);
  if (!title) return { ok: false, error: 'No book title found on this page. Open a book page and try again.' };

  const image = str(d.image, 2000);
  return {
    ok: true,
    book: {
      sourceUrl,
      title,
      price: str(d.price, 50),
      availability: str(d.availability, 100),
      image: image && /^https?:\/\//.test(image) ? image : null,
    },
  };
}
