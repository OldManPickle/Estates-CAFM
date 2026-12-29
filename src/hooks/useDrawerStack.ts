import { useCallback, useEffect, useState } from 'react';
import type { RelationalEntityType } from '../utils/relationalGraph';

export interface DrawerStackEntry {
  type: RelationalEntityType;
  id: string;
  label: string;
  sublabel?: string;
  /** Optional initial tab for Asset Passport etc. */
  initialTab?: string;
}

const VALID_TYPES = new Set<RelationalEntityType>([
  'asset',
  'contractor',
  'ppm',
  'callout',
  'reactive',
  'personal_job',
  'quote',
  'po',
  'cost_code',
  'document',
]);

const QUERY_PARAM_KEY = 'record';

export function serializeDrawerEntryToParam(entry: DrawerStackEntry): string {
  return `${entry.type}:${entry.id}`;
}

export function parseDrawerEntryFromSearch(search: string): DrawerStackEntry | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get(QUERY_PARAM_KEY);
    if (!raw) return null;
    const colonIdx = raw.indexOf(':');
    if (colonIdx <= 0) return null;
    const type = raw.slice(0, colonIdx).trim() as RelationalEntityType;
    const id = raw.slice(colonIdx + 1).trim();
    if (!VALID_TYPES.has(type) || !id) return null;
    return { type, id, label: id };
  } catch {
    return null;
  }
}

export function pushEntryToStack(
  prev: DrawerStackEntry[],
  entry: DrawerStackEntry
): DrawerStackEntry[] {
  if (prev.length > 0) {
    const top = prev[prev.length - 1];
    if (top.type === entry.type && top.id === entry.id) {
      // Refresh label/tab without duplicating top entry
      return [...prev.slice(0, -1), { ...top, ...entry }];
    }
    // If already present earlier in the stack, jump back to avoid circular loops
    const existingIdx = prev.findIndex((item) => item.type === entry.type && item.id === entry.id);
    if (existingIdx >= 0) {
      return [...prev.slice(0, existingIdx), { ...prev[existingIdx], ...entry }];
    }
  }
  return [...prev, entry];
}

export function useDrawerStack(options?: { syncUrl?: boolean }) {
  const syncUrl = options?.syncUrl ?? true;
  const [stack, setStack] = useState<DrawerStackEntry[]>([]);

  const syncUrlWithTop = useCallback(
    (nextStack: DrawerStackEntry[]) => {
      if (!syncUrl || typeof window === 'undefined') return;
      try {
        const url = new URL(window.location.href);
        if (nextStack.length === 0) {
          if (url.searchParams.has(QUERY_PARAM_KEY)) {
            url.searchParams.delete(QUERY_PARAM_KEY);
            window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
          }
        } else {
          const top = nextStack[nextStack.length - 1];
          url.searchParams.set(QUERY_PARAM_KEY, serializeDrawerEntryToParam(top));
          window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
        }
      } catch {
        // Non-breaking: ignore history API restrictions
      }
    },
    [syncUrl]
  );

  const openRoot = useCallback(
    (entry: DrawerStackEntry) => {
      const next = [entry];
      setStack(next);
      syncUrlWithTop(next);
    },
    [syncUrlWithTop]
  );

  const openAndPush = useCallback(
    (rootEntry: DrawerStackEntry, nextEntry: DrawerStackEntry) => {
      const next = pushEntryToStack([rootEntry], nextEntry);
      setStack(next);
      syncUrlWithTop(next);
    },
    [syncUrlWithTop]
  );

  const push = useCallback(
    (entry: DrawerStackEntry) => {
      setStack((prev) => {
        const next = pushEntryToStack(prev, entry);
        syncUrlWithTop(next);
        return next;
      });
    },
    [syncUrlWithTop]
  );

  const pop = useCallback(() => {
    setStack((prev) => {
      const next = prev.slice(0, -1);
      syncUrlWithTop(next);
      return next;
    });
  }, [syncUrlWithTop]);

  const jumpTo = useCallback(
    (index: number) => {
      setStack((prev) => {
        if (index < 0 || index >= prev.length) return prev;
        const next = prev.slice(0, index + 1);
        syncUrlWithTop(next);
        return next;
      });
    },
    [syncUrlWithTop]
  );

  const closeAll = useCallback(() => {
    setStack([]);
    syncUrlWithTop([]);
  }, [syncUrlWithTop]);

  // Listen for browser popstate if needed without breaking existing routes
  useEffect(() => {
    if (!syncUrl || typeof window === 'undefined') return;
    const handlePopState = () => {
      const parsed = parseDrawerEntryFromSearch(window.location.search);
      if (!parsed) {
        setStack([]);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [syncUrl]);

  const activeEntry = stack.length > 0 ? stack[stack.length - 1] : null;
  const parentEntry = stack.length > 1 ? stack[stack.length - 2] : null;

  return {
    stack,
    activeEntry,
    parentEntry,
    depth: stack.length,
    openRoot,
    openAndPush,
    push,
    pop,
    jumpTo,
    closeAll,
  };
}
