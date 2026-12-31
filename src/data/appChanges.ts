import { AppChangeLogEntry, SessionChangeLogEntry } from '../types';
import { getFormattedUserIdentity, isSuperAdminUser } from '../utils/userAuth';
import { auth, saveChangeLogEntryToCloud } from '../firebase';
import { getActiveCompanyId, scopedStorageKey } from '../utils/companyContext';
import { GENERATED_RELEASE_CHANGELOG } from './generatedReleaseChangelog';
import {
  filterSessionChangesForCompany,
  isSuperAdminChangeLogEntry,
} from '../utils/releaseChangelogHelpers';

export const APP_CHANGELOG: AppChangeLogEntry[] = GENERATED_RELEASE_CHANGELOG;

export const SESSION_CHANGE_RECORDED_EVENT = 'cafm:session-change-recorded';

export interface SessionChangeRecordedDetail {
  entry: SessionChangeLogEntry;
  companyId: string;
  skipPersistence?: boolean;
}

const SESSION_CHANGES_STORAGE_KEY = 'jam_college_cafm_session_changes_v1';

export const mergeAndSortChangeLogs = (
  primary: SessionChangeLogEntry[],
  secondary: SessionChangeLogEntry[] = [],
  companyId?: string
): SessionChangeLogEntry[] => {
  const byId = new Map<string, SessionChangeLogEntry>();
  secondary.forEach((entry) => {
    if (entry?.id) byId.set(entry.id, entry);
  });
  primary.forEach((entry) => {
    if (entry?.id) byId.set(entry.id, entry);
  });
  const combined = companyId
    ? filterSessionChangesForCompany(Array.from(byId.values()), companyId)
    : Array.from(byId.values()).filter((entry) => !isSuperAdminChangeLogEntry(entry));
  return combined.sort((a, b) => {
    const timeA = a.isoTimestamp ? Date.parse(a.isoTimestamp) : 0;
    const timeB = b.isoTimestamp ? Date.parse(b.isoTimestamp) : 0;
    if (timeB !== timeA) return timeB - timeA;
    return (b.id || '').localeCompare(a.id || '');
  });
};

export const loadSessionChanges = (companyId?: string): SessionChangeLogEntry[] => {
  const resolvedCid = companyId || getActiveCompanyId();
  const key = scopedStorageKey(SESSION_CHANGES_STORAGE_KEY, resolvedCid);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return filterSessionChangesForCompany(parsed, resolvedCid);
  } catch {
    return [];
  }
};

const RECLAIMABLE_LOCAL_CACHE_KEYS = [
  'jam_college_ppm_matrix_v1',
  'jam_college_db_snapshots_v1',
  'jam_college_live_demo_showcase_v1',
  'estates_cafm_public_contractor_links_cache_v1',
  'estates_cafm_public_contractor_subs_cache_v1',
];

const isStorageQuotaError = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name || '';
  const message = (err as { message?: string }).message || '';
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    /quota/i.test(message)
  );
};

export const saveSessionChanges = (entries: SessionChangeLogEntry[], companyId?: string): void => {
  if (typeof localStorage === 'undefined') return;
  const resolvedCid = companyId || getActiveCompanyId();
  const key = scopedStorageKey(SESSION_CHANGES_STORAGE_KEY, resolvedCid);
  const scoped = filterSessionChangesForCompany(entries, resolvedCid);

  try {
    localStorage.setItem(key, JSON.stringify(scoped.slice(0, 300)));
    return;
  } catch (e) {
    if (!isStorageQuotaError(e)) {
      console.warn('Could not save session changes to localStorage:', e);
      return;
    }
  }

  // Quota exceeded: clear regenerable non-essential caches first, then retry with progressively tighter bounds
  try {
    for (const cacheKey of RECLAIMABLE_LOCAL_CACHE_KEYS) {
      localStorage.removeItem(cacheKey);
    }
  } catch {
    // Ignore cleanup errors
  }

  const fallbackLimits = [150, 75, 30, 10];
  for (const limit of fallbackLimits) {
    try {
      const compact = scoped.slice(0, limit).map((entry) => ({
        ...entry,
        details: entry.details && entry.details.length > 240
          ? `${entry.details.slice(0, 237)}...`
          : entry.details,
      }));
      localStorage.setItem(key, JSON.stringify(compact));
      return;
    } catch {
      // Try next smaller bound
    }
  }
  // If browser storage remains completely full, keep in-memory + Firestore state intact without throwing console errors
};

export const clearSessionChanges = (companyId?: string): void => {
  const key = scopedStorageKey(SESSION_CHANGES_STORAGE_KEY, companyId);
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.error('Failed to clear session changes:', e);
  }
};

export const formatChangeLogDateTime = (
  entry: Pick<SessionChangeLogEntry, 'timestamp' | 'isoTimestamp'>
): { dateStr: string; timeStr: string; combined: string; parsedDate: Date | null } => {
  if (entry.isoTimestamp) {
    const parsed = new Date(entry.isoTimestamp);
    if (!Number.isNaN(parsed.getTime())) {
      const dateStr = parsed.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      const timeStr = parsed.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      return { dateStr, timeStr, combined: `${dateStr}, ${timeStr}`, parsedDate: parsed };
    }
  }

  const rawTs = (entry.timestamp || '').trim();
  if (rawTs.includes(',')) {
    const [rawDate, ...rest] = rawTs.split(',');
    const dateStr = rawDate.trim();
    const timeStr = rest.join(',').trim();
    const parsed = new Date(rawTs);
    return {
      dateStr,
      timeStr: timeStr || '00:00:00',
      combined: timeStr ? `${dateStr}, ${timeStr}` : dateStr,
      parsedDate: Number.isNaN(parsed.getTime()) ? null : parsed,
    };
  }

  const parsedFallback = rawTs ? new Date(rawTs) : null;
  if (parsedFallback && !Number.isNaN(parsedFallback.getTime())) {
    const dateStr = parsedFallback.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timeStr = parsedFallback.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    return { dateStr, timeStr, combined: `${dateStr}, ${timeStr}`, parsedDate: parsedFallback };
  }

  return {
    dateStr: rawTs || 'Unknown Date',
    timeStr: rawTs && /^\d{1,2}:\d{2}/.test(rawTs) ? rawTs : '',
    combined: rawTs || 'Unknown Date & Time',
    parsedDate: null,
  };
};

export const recordSessionChange = (
  action: SessionChangeLogEntry['action'],
  title: string,
  details: string,
  meta?: {
    assetCode?: string;
    count?: number;
    userName?: string;
    companyId?: string;
    skipPersistence?: boolean;
  }
): SessionChangeLogEntry => {
  const now = new Date();
  const dateFormatted = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeFormatted = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const activeCompanyId = meta?.companyId || getActiveCompanyId();

  const activeAuthIdentity = auth?.currentUser ? getFormattedUserIdentity(auth.currentUser) : null;
  const providedUser =
    meta?.userName && meta.userName.trim() && meta.userName.trim() !== 'Estates Staff'
      ? meta.userName.trim()
      : null;
  const authorName = providedUser || activeAuthIdentity || 'Estates Staff';

  const newEntry: SessionChangeLogEntry = {
    id: `CHG-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    timestamp: `${dateFormatted}, ${timeFormatted}`,
    isoTimestamp: now.toISOString(),
    userName: authorName,
    action,
    title,
    details,
    assetCode: meta?.assetCode,
    count: meta?.count,
    orgId: activeCompanyId,
  };

  // Never record Platform Super User sign-ins, sign-outs, or Super Admin entries into a company's Change Log
  const isSuperAdminOrigin =
    isSuperAdminChangeLogEntry(newEntry) ||
    Boolean(auth?.currentUser && isSuperAdminUser(auth.currentUser) && !providedUser);

  if (isSuperAdminOrigin) {
    return newEntry;
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent<SessionChangeRecordedDetail>(SESSION_CHANGE_RECORDED_EVENT, {
          detail: {
            entry: newEntry,
            companyId: activeCompanyId,
            skipPersistence: meta?.skipPersistence,
          },
        })
      );
    } catch {
      // Ignore event dispatch failures in restricted environments
    }
  }

  if (meta?.skipPersistence) {
    return newEntry;
  }

  const current = loadSessionChanges(activeCompanyId);
  const updated = [newEntry, ...current];
  saveSessionChanges(updated, activeCompanyId);

  // Sync to company-isolated Firestore Change Log collection so team members see changes across devices
  if (auth?.currentUser) {
    saveChangeLogEntryToCloud(newEntry, activeCompanyId).catch((err) => {
      console.warn('Could not persist change log entry to Firestore:', err);
    });
  }

  return newEntry;
};
