import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPage, isStale, peekPage, type Product } from '../data/api';
import { errorText, isAbort } from '../data/http';
import { SEARCH_DEBOUNCE_MS } from '../rules';

export type LoadState = 'idle' | 'loading' | 'error';

// Paged API search. Owns: debounce, latest-request-wins, cache-first display, load-more.
export function useProductSearch(query: string, debounceMs = SEARCH_DEBOUNCE_MS) {
  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<LoadState>('loading');
  const [moreState, setMoreState] = useState<LoadState>('idle');
  const [error, setError] = useState<string | null>(null);

  // Each search gets a number; a response applies only if its number is still the latest,
  // so a slow older search can never replace newer results. The old request is also aborted.
  const reqId = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const activeQuery = useRef(query);

  const load = useCallback((q: string) => {
    const id = ++reqId.current;
    abort.current?.abort();
    const ctl = (abort.current = new AbortController());
    activeQuery.current = q;
    setError(null);
    setMoreState('idle');

    const cached = peekPage(q, 0);
    setItems(cached?.data.products ?? []);
    setTotal(cached?.data.total ?? 0);
    setState(cached ? 'idle' : 'loading');
    if (cached && !isStale(cached.fetchedAt)) return;

    fetchPage(q, 0, ctl.signal).then(
      (p) => {
        if (id !== reqId.current) return;
        setItems(p.products);
        setTotal(p.total);
        setState('idle');
      },
      (e) => {
        if (id !== reqId.current || isAbort(e)) return;
        if (cached) return; // keep showing the cached copy offline
        setState('error');
        setError(errorText(e));
      }
    );
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(query), debounceMs);
    return () => clearTimeout(t);
  }, [query, debounceMs, load]);

  const hasMore = items.length < total;

  const loadMore = useCallback(() => {
    if (state !== 'idle' || moreState === 'loading' || !hasMore) return;
    const id = reqId.current;
    setMoreState('loading');
    const q = activeQuery.current;
    const skip = items.length;
    fetchPage(q, skip, abort.current?.signal)
      // Offline: fall back to a page cached on an earlier visit before showing an error.
      .catch((e) => {
        const cached = !isAbort(e) && peekPage(q, skip);
        if (cached) return cached.data;
        throw e;
      })
      .then(
      (p) => {
        if (id !== reqId.current) return; // search changed while this page loaded
        setItems((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...p.products.filter((x) => !seen.has(x.id))];
        });
        setTotal(p.total);
        setMoreState('idle');
      },
      (e) => id === reqId.current && !isAbort(e) && setMoreState('error')
    );
  }, [state, moreState, hasMore, items.length]);

  // One retry for both failures: the first page, or the next page.
  const retry = useCallback(() => (state === 'error' ? load(activeQuery.current) : loadMore()), [state, load, loadMore]);

  return { items, total, state, moreState, error, hasMore, loadMore, retry };
}
