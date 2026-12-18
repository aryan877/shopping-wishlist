import { HTTP_TIMEOUT_MS, RETRY } from '../rules';

// Shared network helpers. Every request in the app goes through getJson; anything that
// should retry wraps it in withRetry, so timeout and retry rules live in one place.

export class HttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

export async function getJson<T>(url: string, signal?: AbortSignal, timeoutMs = HTTP_TIMEOUT_MS): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  const onAbort = () => ctl.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new HttpError(res.status);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export const isAbort = (e: unknown) => (e as Error)?.name === 'AbortError';

// 4xx means the request itself is wrong; retrying won't help.
const retryable = (e: unknown) => !isAbort(e) && !(e instanceof HttpError && e.status >= 400 && e.status < 500);

export async function withRetry<T>(
  fn: () => Promise<T>,
  { maxAttempts = RETRY.maxAttempts, baseMs = RETRY.baseDelayMs, signal }: { maxAttempts?: number; baseMs?: number; signal?: AbortSignal } = {}
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (attempt + 1 >= maxAttempts || !retryable(e) || signal?.aborted) throw e;
      await new Promise((r) => setTimeout(r, baseMs * 2 ** attempt)); // 500ms, 1s, …
    }
  }
}

export const errorText = (e: unknown) =>
  e instanceof HttpError ? `Server error (${e.status})` : 'Network error — check your connection';
