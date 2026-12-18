// Part 2: the WebView import pipeline, page DOM → injected script → message → validation.
// Runs the exact script the app injects against a saved copy of the real book page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { extractScript, isAllowedUrl, isBookPage, parseImportMessage } from '../src/import/bookImport';
import { IMPORT_START_URL } from '../src/rules';

const html = readFileSync(new URL('./fixtures/a-light-in-the-attic.html', import.meta.url), 'utf8');

// Runs the app's injected script in a DOM loaded with `page`, returns what it posts to the app.
function runExtract(page: string, url = IMPORT_START_URL, requestId = 'req-1') {
  const dom = new JSDOM(page, { url, runScripts: 'outside-only' });
  const posted: string[] = [];
  (dom.window as any).ReactNativeWebView = { postMessage: (m: string) => posted.push(m) };
  dom.window.eval(extractScript(requestId));
  assert.equal(posted.length, 1, 'script posts exactly one message');
  return posted[0];
}

test('extracts title, price with currency, availability and an absolute image URL from the page', () => {
  const result = parseImportMessage(runExtract(html), 'req-1');
  assert.ok(result.ok, JSON.stringify(result));
  assert.deepEqual(result.book, {
    sourceUrl: IMPORT_START_URL,
    title: 'A Light in the Attic',
    price: '£51.77',
    availability: 'In stock (22 available)',
    // The page says ../../media/...; it must be resolved against the page URL.
    image: 'https://books.toscrape.com/media/cache/fe/72/fe72f0532301ec28892ae79a629a293c.jpg',
  });
});

test('values come from the DOM, not hardcoded: a different book page gives different data', () => {
  const other = html
    .replace('<h1>A Light in the Attic</h1>', '<h1>Sharp Objects</h1>')
    .replace('£51.77</p>', '£47.82</p>');
  const r = parseImportMessage(runExtract(other, 'https://books.toscrape.com/catalogue/sharp-objects_997/index.html'), 'req-1');
  assert.ok(r.ok);
  assert.equal(r.book.title, 'Sharp Objects');
  assert.equal(r.book.price, '£47.82');
  assert.equal(r.book.sourceUrl, 'https://books.toscrape.com/catalogue/sharp-objects_997/index.html');
});

test('missing optional fields become null; a missing title is rejected', () => {
  const noPriceNoImage = html.replace(/<p class="price_color">[^<]*<\/p>/g, '').replace(/<img [^>]*>/g, '');
  const r = parseImportMessage(runExtract(noPriceNoImage), 'req-1');
  assert.ok(r.ok);
  assert.equal(r.book.price, null);
  assert.equal(r.book.image, null);

  const noTitle = html.replace('<h1>A Light in the Attic</h1>', '');
  assert.equal(parseImportMessage(runExtract(noTitle), 'req-1').ok, false);
});

test('invalid, stale and foreign messages are rejected', () => {
  const good = runExtract(html);
  assert.equal(parseImportMessage('not json', 'req-1').ok, false);
  assert.equal(parseImportMessage(JSON.stringify({ type: 'other' }), 'req-1').ok, false);
  assert.equal(parseImportMessage(JSON.stringify(null), 'req-1').ok, false);
  assert.equal(parseImportMessage(good, 'req-2').ok, false, 'reply to an older tap is ignored');
  assert.equal(parseImportMessage(good, null).ok, false, 'no tap waiting');
  const foreign = JSON.parse(good);
  foreign.data.sourceUrl = 'https://evil.example/catalogue/x/index.html';
  assert.equal(parseImportMessage(JSON.stringify(foreign), 'req-1').ok, false);
  const badImage = JSON.parse(good);
  badImage.data.image = 'javascript:alert(1)';
  const r = parseImportMessage(JSON.stringify(badImage), 'req-1');
  assert.ok(r.ok);
  assert.equal(r.book.image, null, 'non-http image URL dropped');
});

test('navigation is restricted to books.toscrape.com, and only book pages are importable', () => {
  assert.ok(isAllowedUrl(IMPORT_START_URL));
  assert.ok(isAllowedUrl('https://books.toscrape.com/'));
  assert.equal(isAllowedUrl('https://books.toscrape.com.evil.com/'), false);
  assert.equal(isAllowedUrl('http://books.toscrape.com/'), false);
  assert.equal(isAllowedUrl('https://google.com/?q=books.toscrape.com'), false);
  assert.ok(isBookPage(IMPORT_START_URL));
  assert.equal(isBookPage('https://books.toscrape.com/catalogue/category/books_1/index.html'), false);
  assert.equal(isBookPage('https://books.toscrape.com/index.html'), false);
});
