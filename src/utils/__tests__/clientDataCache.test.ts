import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAllClientDataCache,
  fetchWithCache,
  getCachedData,
  invalidateTenantCache,
  makeTenantCacheKey,
  setCachedData,
} from '../clientDataCache';

test('clientDataCache isolates entries strictly per tenant and supports TTL + invalidation', async () => {
  clearAllClientDataCache();
  const keyA = makeTenantCacheKey('company-a', 'contractors');
  const keyB = makeTenantCacheKey('company-b', 'contractors');

  setCachedData(keyA, ['Contractor A1'], 5_000, 1_000);
  setCachedData(keyB, ['Contractor B1'], 5_000, 1_000);

  assert.deepEqual(getCachedData<string[]>(keyA, 2_000)?.data, ['Contractor A1']);
  assert.equal(getCachedData<string[]>(keyA, 2_000)?.isFresh, true);
  assert.equal(getCachedData<string[]>(keyA, 7_000)?.isFresh, false);
  assert.deepEqual(getCachedData<string[]>(keyB, 2_000)?.data, ['Contractor B1']);

  invalidateTenantCache('company-a');
  assert.equal(getCachedData(keyA), null);
  assert.deepEqual(getCachedData<string[]>(keyB, 2_000)?.data, ['Contractor B1']);
});

test('fetchWithCache deduplicates concurrent in-flight requests and honours forceRefresh', async () => {
  clearAllClientDataCache();
  const key = makeTenantCacheKey('company-a', 'purchase_orders');
  let fetchCount = 0;

  const fetcher = async () => {
    fetchCount += 1;
    await new Promise((r) => setTimeout(r, 15));
    return [`PO-${fetchCount}`];
  };

  // Two simultaneous callers share one network request
  const [res1, res2] = await Promise.all([
    fetchWithCache(key, fetcher, { ttlMs: 30_000 }),
    fetchWithCache(key, fetcher, { ttlMs: 30_000 }),
  ]);
  assert.equal(fetchCount, 1);
  assert.deepEqual(res1, ['PO-1']);
  assert.deepEqual(res2, ['PO-1']);

  // Subsequent warm read hits cache with 0 network calls
  const res3 = await fetchWithCache(key, fetcher, { ttlMs: 30_000 });
  assert.equal(fetchCount, 1);
  assert.deepEqual(res3, ['PO-1']);

  // forceRefresh bypasses cache
  const res4 = await fetchWithCache(key, fetcher, { ttlMs: 30_000, forceRefresh: true });
  assert.equal(fetchCount, 2);
  assert.deepEqual(res4, ['PO-2']);
});
