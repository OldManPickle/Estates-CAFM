import { AppChangeLogEntry, SessionChangeLogEntry } from '../types';
import { getFormattedUserIdentity } from '../utils/userAuth';
import { auth, saveChangeLogEntryToCloud } from '../firebase';
import { getActiveCompanyId, scopedStorageKey } from '../utils/companyContext';

export const APP_CHANGELOG: AppChangeLogEntry[] = [];

const SESSION_CHANGES_STORAGE_KEY = 'jam_college_cafm_session_changes_v1';

export const mergeAndSortChangeLogs = (
  primary: SessionChangeLogEntry[],
  secondary: SessionChangeLogEntry[] = []
): SessionChangeLogEntry[] => {
  const byId = new Map<string, SessionChangeLogEntry>();
  secondary.forEach((entry) => {
    if (entry?.id) byId.set(entry.id, entry);
  });
  primary.forEach((entry) => {
    if (entry?.id) byId.set(entry.id, entry);
  });
  return Array.from(byId.values()).sort((a, b) => {
    const timeA = a.isoTimestamp ? Date.parse(a.isoTimestamp) : 0;
    const timeB = b.isoTimestamp ? Date.parse(b.isoTimestamp) : 0;
    if (timeB !== timeA) return timeB - timeA;
    return (b.id || '').localeCompare(a.id || '');
  });
};

export const loadSessionChanges = (companyId?: string): SessionChangeLogEntry[] => {
  const key = scopedStorageKey(SESSION_CHANGES_STORAGE_KEY, companyId);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveSessionChanges = (entries: SessionChangeLogEntry[], companyId?: string): void => {
  const key = scopedStorageKey(SESSION_CHANGES_STORAGE_KEY, companyId);
  try {
    localStorage.setItem(key, JSON.stringify(entries.slice(0, 500)));
  } catch (e) {
    console.error('Failed to save session changes:', e);
  }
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
