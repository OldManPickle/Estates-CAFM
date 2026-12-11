import React, { lazy } from 'react';

const RELOAD_GUARD_KEY = 'jam_college_chunk_reload_ts';
const RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : '';
  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('loading chunk') ||
    lower.includes('chunkloaderror')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function trySingleSafeReload(): boolean {
  try {
    const raw = window.sessionStorage.getItem(RELOAD_GUARD_KEY);
    const lastReload = raw ? Number(raw) : 0;
    const now = Date.now();
    if (!Number.isFinite(lastReload) || now - lastReload > RELOAD_COOLDOWN_MS) {
      window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
      window.location.reload();
      return true;
    }
  } catch {
    // sessionStorage unavailable (private iframe or restricted context)
  }
  return false;
}

/**
 * Wraps React.lazy with automatic transient-failure retries and a single
 * sessionStorage-guarded reload if Vite serves stale dynamic chunks after
 * a restart or update.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    const retryDelays = [300, 900];
    let lastError: unknown;

    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
      try {
        const mod = await importer();
        try {
          window.sessionStorage.removeItem(RELOAD_GUARD_KEY);
        } catch {
          // ignore
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err)) {
          throw err;
        }
        if (attempt < retryDelays.length) {
          await sleep(retryDelays[attempt]);
        }
      }
    }

    // All retries failed with a dynamic module fetch error: refresh once to sync bundles
    if (isDynamicImportError(lastError) && trySingleSafeReload()) {
      // Keep Suspense fallback visible while the browser navigates/reloads
      return new Promise<{ default: T }>(() => {});
    }

    throw lastError;
  });
}
