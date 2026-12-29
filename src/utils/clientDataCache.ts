/**
 * Tenant-scoped in-memory Stale-While-Revalidate (SWR) TTL Cache with in-flight deduplication.
 *
 * Guarantees:
 * - Every tenant key includes `tenant:${companyId}:...` so cached records never bleed across tenants.
 * - Concurrent requests for the same key share a single in-flight Promise (no duplicate Firestore reads).
 * - Revisiting a module returns cached data immediately while optional background refresh runs quietly.
 */

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
  ttlMs: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export const DEFAULT_COLLECTION_TTL_MS = 60_000; // 60s for operational collections
export const REFERENCE_COLLECTION_TTL_MS = 120_000; // 2m for reference collections (contractors, templates, blueprints)
export const PLATFORM_SNAPSHOT_TTL_MS = 45_000; // 45s for Super Admin platform snapshot

export function makeTenantCacheKey(companyId: string, resource: string): string {
  const safeCompany = (companyId || 'default').trim().toLowerCase();
  return `tenant:${safeCompany}:${resource}`;
}

export function makePlatformCacheKey(resource: string): string {
  return `platform:${resource}`;
}

export function getCachedData<T>(key: string, now: number = Date.now()): {
  data: T;
  isFresh: boolean;
  fetchedAt: number;
} | null {
  const entry = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  return {
    data: entry.data,
    isFresh: now - entry.fetchedAt < entry.ttlMs,
    fetchedAt: entry.fetchedAt,
  };
}

export function setCachedData<T>(
  key: string,
  data: T,
  ttlMs: number = DEFAULT_COLLECTION_TTL_MS,
  now: number = Date.now()
): void {
  memoryCache.set(key, {
    data,
    fetchedAt: now,
    ttlMs,
  });
}

export function invalidateCacheKey(key: string): void {
  memoryCache.delete(key);
}

export function invalidateCachePrefix(prefix: string): void {
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}

export function invalidateTenantCache(companyId: string, resource?: string): void {
  const safeCompany = (companyId || 'default').trim().toLowerCase();
  if (resource) {
    memoryCache.delete(`tenant:${safeCompany}:${resource}`);
    return;
  }
  invalidateCachePrefix(`tenant:${safeCompany}:`);
}

export function clearAllClientDataCache(): void {
  memoryCache.clear();
  inFlightRequests.clear();
}

export async function fetchWithCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: {
    ttlMs?: number;
    forceRefresh?: boolean;
    now?: number;
  }
): Promise<T> {
  const ttlMs = options?.ttlMs ?? DEFAULT_COLLECTION_TTL_MS;
  const now = options?.now ?? Date.now();

  if (!options?.forceRefresh) {
    const existing = getCachedData<T>(key, now);
    if (existing && existing.isFresh) {
      return existing.data;
    }
  }

  const pending = inFlightRequests.get(key) as Promise<T> | undefined;
  if (pending && !options?.forceRefresh) {
    return pending;
  }

  const promise = fetcher()
    .then((result) => {
      setCachedData(key, result, ttlMs);
      return result;
    })
    .finally(() => {
      if (inFlightRequests.get(key) === promise) {
        inFlightRequests.delete(key);
      }
    });

  inFlightRequests.set(key, promise);
  return promise;
}
