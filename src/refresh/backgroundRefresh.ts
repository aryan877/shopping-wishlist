import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import RefreshWork, { type RefreshStatus } from '../../modules/refresh-work';
import { productUrl, type Product } from '../data/api';
import { db } from '../data/db';
import { wishlist } from '../store/wishlist';

// The Kotlin worker saves each fetched product natively (it may run while JS is dead).
// Here we move those results into SQLite: the product cache, and the wishlist snapshot
// (UPDATE only, so the saved status is never touched).
export function ingestRefreshResults() {
  for (const json of RefreshWork.takeResults()) {
    try {
      wishlist.persistFresh(JSON.parse(json) as Product);
    } catch {
      // A corrupt entry is dropped; the next refresh replaces it.
    }
  }
}

// Pick up results from runs that finished while the app was closed, and whenever it comes back.
ingestRefreshResults();
AppState.addEventListener('change', (s) => s === 'active' && ingestRefreshResults());
RefreshWork.addListener('onRefreshUpdate', (e) => {
  saveStatus(e.id, e);
  if (e.state === 'succeeded') ingestRefreshResults();
});

// Mirror of the last known state, so a failure still shows after WorkManager prunes old jobs.
function saveStatus(id: number, s: RefreshStatus) {
  db.runSync(
    'INSERT OR REPLACE INTO refresh_jobs (product_id, status, error, updated_at) VALUES (?, ?, ?, ?)',
    id, s.state, s.error ?? null, Date.now()
  );
}
function readStatus(id: number): RefreshStatus | null {
  const r = db.getFirstSync<{ status: string; error: string | null }>('SELECT status, error FROM refresh_jobs WHERE product_id = ?', id);
  return r ? { state: r.status as RefreshStatus['state'], error: r.error } : null;
}

// Ask once, at the moment it makes sense. Refreshing works whatever the answer is.
async function ensureNotificationPermission() {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted || !current.canAskAgain) return current.granted;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export function useBackgroundRefresh(id: number) {
  const [status, setStatus] = useState<RefreshStatus>(() => readStatus(id) ?? { state: 'none' });
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    RefreshWork.status(id).then((s) => {
      if (!live || s.state === 'none') return;
      setStatus(s);
      saveStatus(id, s);
    });
    const sub = RefreshWork.addListener('onRefreshUpdate', (e) => e.id === id && setStatus(e));
    return () => { live = false; sub.remove(); };
  }, [id]);

  const refresh = useCallback(async () => {
    const allowed = await ensureNotificationPermission();
    const { queued } = await RefreshWork.enqueue(id, productUrl(id));
    if (queued) {
      setStatus({ state: 'queued' });
      saveStatus(id, { state: 'queued' });
    }
    setNote(
      !queued
        ? 'Already queued: using the pending job.'
        : allowed
          ? null
          : 'Notifications are off. The refresh still runs and saves.'
    );
  }, [id]);

  const pending = status.state === 'queued' || status.state === 'running' || status.state === 'retrying';
  return { status, pending, note, refresh };
}
