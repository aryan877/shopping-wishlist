import { readCache, readProduct, writeCache, writeProduct, type Row } from './db';
import { getJson, withRetry } from './http';
import { API_BASE as BASE, PAGE_SIZE as PAGE, STALE_MS } from '../rules';

export const isStale = (fetchedAt: number) => Date.now() - fetchedAt > STALE_MS;

export type Product = {
  id: number;
  title: string;
  description?: string;
  price: number;
  rating?: number;
  stock?: number;
  thumbnail: string;
  images?: string[];
};
export type Page = { products: Product[]; total: number; skip: number; limit: number };

const pageUrl = (query: string, skip: number) => {
  const q = query.trim();
  return q
    ? `${BASE}/products/search?q=${encodeURIComponent(q)}&limit=${PAGE}&skip=${skip}`
    : `${BASE}/products?limit=${PAGE}&skip=${skip}`;
};
const pageKey = (query: string, skip: number) => `page:${query.trim().toLowerCase()}:${skip}`;

// Query cache: memory → SQLite → network. Every network result is written back to both.
const memory = new Map<string, Row<unknown>>();

export function peekPage(query: string, skip: number): Row<Page> | null {
  const key = pageKey(query, skip);
  const hit = (memory.get(key) as Row<Page> | undefined) ?? readCache<Page>(key);
  if (hit) memory.set(key, hit);
  return hit;
}

export async function fetchPage(query: string, skip: number, signal?: AbortSignal): Promise<Page> {
  const data = await withRetry(() => getJson<Page>(pageUrl(query, skip), signal), { signal });
  const row = { data, fetchedAt: Date.now() };
  memory.set(pageKey(query, skip), row);
  writeCache(pageKey(query, skip), data, row.fetchedAt);
  return data;
}

export const productUrl = (id: number) => `${BASE}/products/${id}`;

export const peekProduct = (id: number) => readProduct<Product>(id);

export async function fetchProduct(id: number, signal?: AbortSignal): Promise<Product> {
  const p = await withRetry(() => getJson<Product>(productUrl(id), signal), { signal });
  writeProduct(p);
  return p;
}
