// The shared retry rule every DummyJSON request uses: bounded, backs off, never retries 4xx.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HttpError, withRetry } from '../src/data/http';
import { RETRY } from '../src/rules';

const failing = (err: Error) => {
  let calls = 0;
  const fn = async () => {
    calls++;
    throw err;
  };
  return { fn, calls: () => calls };
};

test(`network failures retry, but stop after ${RETRY.maxAttempts} attempts`, async () => {
  const f = failing(new TypeError('Network request failed'));
  await assert.rejects(withRetry(f.fn, { baseMs: 1 }), /Network request failed/);
  assert.equal(f.calls(), RETRY.maxAttempts);
});

test('a 5xx is retried and can recover', async () => {
  let calls = 0;
  const value = await withRetry(async () => {
    if (++calls < 2) throw new HttpError(503);
    return 'ok';
  }, { baseMs: 1 });
  assert.equal(value, 'ok');
  assert.equal(calls, 2);
});

test('a 4xx is not retried: the request itself is wrong', async () => {
  const f = failing(new HttpError(404));
  await assert.rejects(withRetry(f.fn, { baseMs: 1 }));
  assert.equal(f.calls(), 1);
});

test('an aborted request (newer search started) is not retried', async () => {
  const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
  const f = failing(abort);
  await assert.rejects(withRetry(f.fn, { baseMs: 1 }));
  assert.equal(f.calls(), 1);
});
