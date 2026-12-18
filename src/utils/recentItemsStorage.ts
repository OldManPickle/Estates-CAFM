export type RecentWorkspaceItemKind = 'asset' | 'callout' | 'contractor' | 'reactive';

export interface RecentWorkspaceItem {
  id: string;
  kind: RecentWorkspaceItemKind;
  title: string;
  subtitle: string;
  code?: string;
  viewedAt: string;
}

const STORAGE_PREFIX = 'estates_cafm_recent_items_v1_';
const MAX_RECENT_ITEMS = 8;

function getStorageKey(scopeKey: string): string {
  const safe = (scopeKey || 'default').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return `${STORAGE_PREFIX}${safe}`;
}

export function loadRecentWorkspaceItems(scopeKey: string): RecentWorkspaceItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(getStorageKey(scopeKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentWorkspaceItem =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.kind === 'string' &&
          typeof item.title === 'string'
      )
      .slice(0, MAX_RECENT_ITEMS);
  } catch {
    return [];
  }
}

export function recordRecentWorkspaceItem(
  scopeKey: string,
  item: Omit<RecentWorkspaceItem, 'viewedAt'>
): RecentWorkspaceItem[] {
  const existing = loadRecentWorkspaceItems(scopeKey);
  const nextEntry: RecentWorkspaceItem = {
    ...item,
    viewedAt: new Date().toISOString(),
  };
  const deduped = existing.filter(
    (entry) => !(entry.kind === item.kind && entry.id === item.id)
  );
  const updated = [nextEntry, ...deduped].slice(0, MAX_RECENT_ITEMS);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getStorageKey(scopeKey), JSON.stringify(updated));
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
  return updated;
}

export function clearRecentWorkspaceItems(scopeKey: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(getStorageKey(scopeKey));
    }
  } catch {
    // Ignore storage errors
  }
}
