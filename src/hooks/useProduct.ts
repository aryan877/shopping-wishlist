import { useCallback, useEffect, useState } from 'react';
import { fetchProduct, peekProduct, type Product } from '../data/api';
import { isAbort } from '../data/http';
import { djKey, useWishItem, wishlist } from '../store/wishlist';
import type { LoadState } from './useProductSearch';

// Resolves a product from just its id: local copy first (works offline), then the network.
export function useProduct(id: number) {
  const saved = useWishItem(djKey(id));
  const savedProduct = saved?.kind === 'dummyjson' ? saved.product : null;
  const [fresh, setFresh] = useState<Product | null>(() => peekProduct(id)?.data ?? null);
  const [state, setState] = useState<LoadState>('loading');

  const load = useCallback(() => {
    const ctl = new AbortController();
    setState('loading');
    fetchProduct(id, ctl.signal).then(
      (p) => {
        setFresh(p);
        setState('idle');
        wishlist.persistFresh(p); // keeps the saved copy current, if saved
      },
      (e) => !isAbort(e) && setState('error')
    );
    return () => ctl.abort();
  }, [id]);

  useEffect(load, [load]);

  // A saved product's snapshot is always the newest copy: fresh fetches and background
  // refreshes both write into it. Otherwise use what we fetched.
  const product = savedProduct?.description ? savedProduct : fresh ?? savedProduct;
  return { product, state, saved: !!saved, retry: load };
}
