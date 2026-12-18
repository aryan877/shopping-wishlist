import { useSyncExternalStore } from 'react';
import { db, writeProduct } from '../data/db';
import { fetchProduct, type Product } from '../data/api';

export type DjItem = { key: string; kind: 'dummyjson'; productId: number; product: Product; savedAt: number };
export type WebItem = {
  key: string;
  kind: 'external';
  sourceUrl: string;
  title: string;
  price: string | null;
  availability: string | null;
  image: string | null;
  savedAt: number;
};
export type Item = DjItem | WebItem;

export const djKey = (id: number) => `dj:${id}`;
export const webKey = (url: string) => `web:${url}`;

// One shared store. Every screen subscribes, so a save/unsave updates all of them at once.
let items: Item[] = load();
const listeners = new Set<() => void>();

function load(): Item[] {
  const rows = db.getAllSync<{ key: string; kind: string; product_id: number | null; snapshot: string; saved_at: number }>(
    'SELECT key, kind, product_id, snapshot, saved_at FROM wishlist ORDER BY saved_at DESC'
  );
  return rows.map((r) => {
    const s = JSON.parse(r.snapshot);
    return r.kind === 'dummyjson'
      ? { key: r.key, kind: 'dummyjson', productId: r.product_id!, product: s, savedAt: r.saved_at }
      : { ...s, key: r.key, kind: 'external', savedAt: r.saved_at };
  });
}

function emit() {
  items = load();
  listeners.forEach((l) => l());
}

export const wishlist = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => items,
  has: (key: string) => items.some((i) => i.key === key),
  reload: emit,

  saveProduct(p: Product) {
    db.runSync(
      'INSERT OR REPLACE INTO wishlist (key, kind, product_id, source_url, snapshot, saved_at) VALUES (?, ?, ?, NULL, ?, COALESCE((SELECT saved_at FROM wishlist WHERE key = ?), ?))',
      djKey(p.id), 'dummyjson', p.id, JSON.stringify(p), djKey(p.id), Date.now()
    );
    emit();
    // A list row has no description/images/rating/stock. Fetch the full details now, so the
    // saved copy is complete and readable offline. Best effort: details also refresh on open.
    if (!p.description) fetchProduct(p.id).then(wishlist.persistFresh, () => {});
  },

  // The single path for any freshly fetched product (details screen, background refresh):
  // updates the product cache and, if saved, the saved copy. Never changes saved status.
  persistFresh(p: Product) {
    writeProduct(p);
    if (!wishlist.has(djKey(p.id))) return;
    db.runSync('UPDATE wishlist SET snapshot = ? WHERE key = ?', JSON.stringify(p), djKey(p.id));
    emit();
  },

  // Returns false if this source URL is already saved.
  saveExternal(i: Omit<WebItem, 'key' | 'kind' | 'savedAt'>): boolean {
    // source_url is UNIQUE in SQLite, so even a race can't create a duplicate: INSERT OR IGNORE
    // inserts nothing if the URL exists, and `changes` tells us which happened.
    const r = db.runSync(
      'INSERT OR IGNORE INTO wishlist (key, kind, product_id, source_url, snapshot, saved_at) VALUES (?, ?, NULL, ?, ?, ?)',
      webKey(i.sourceUrl), 'external', i.sourceUrl, JSON.stringify(i), Date.now()
    );
    if (r.changes === 0) return false;
    emit();
    return true;
  },

  remove(key: string) {
    db.runSync('DELETE FROM wishlist WHERE key = ?', key);
    emit();
  },

  toggleProduct(p: Product) {
    wishlist.has(djKey(p.id)) ? wishlist.remove(djKey(p.id)) : wishlist.saveProduct(p);
  },
};

export function useWishlist() {
  return useSyncExternalStore(wishlist.subscribe, wishlist.get);
}

export function useSaved(key: string) {
  return useSyncExternalStore(wishlist.subscribe, () => wishlist.has(key));
}

export function useWishItem(key: string) {
  return useSyncExternalStore(wishlist.subscribe, () => items.find((i) => i.key === key));
}
