import { collection, doc, getDocs, limit, orderBy, query, setDoc, updateDoc } from 'firebase/firestore';
import { db, isFirestoreQuotaError, isQuotaCooldownActive, markQuotaExceededNow } from '../firebase';
import type { TenantNotificationRecord } from '../types';
import {
  DEFAULT_COMPANY_ID,
  getActiveCompanyId,
  sanitizeCompanyId,
  scopedStorageKey,
} from '../utils/companyContext';
import { sanitizeDocId } from '../utils/storage';

export const NOTIFICATIONS_STORAGE_KEY_BASE = 'estates_cafm_notifications_v1';
const MAX_LOCAL_NOTIFICATIONS = 80;

function getNotificationsCollectionRef(companyId: string) {
  const cid = sanitizeCompanyId(companyId);
  return cid === DEFAULT_COMPANY_ID
    ? collection(db, 'notifications')
    : collection(db, 'companies', cid, 'notifications');
}

function getNotificationDocRef(companyId: string, id: string) {
  const cid = sanitizeCompanyId(companyId);
  const safeId = sanitizeDocId(id);
  return cid === DEFAULT_COMPANY_ID
    ? doc(db, 'notifications', safeId)
    : doc(db, 'companies', cid, 'notifications', safeId);
}

export function loadLocalNotifications(companyId?: string): TenantNotificationRecord[] {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  try {
    const raw = localStorage.getItem(scopedStorageKey(NOTIFICATIONS_STORAGE_KEY_BASE, cid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TenantNotificationRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalNotifications(
  items: TenantNotificationRecord[],
  companyId?: string
): void {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  try {
    localStorage.setItem(
      scopedStorageKey(NOTIFICATIONS_STORAGE_KEY_BASE, cid),
      JSON.stringify(items.slice(0, MAX_LOCAL_NOTIFICATIONS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchCompanyNotifications(
  companyId?: string,
  options?: { isDemoMode?: boolean }
): Promise<TenantNotificationRecord[]> {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  const local = loadLocalNotifications(cid);
  if (options?.isDemoMode || isQuotaCooldownActive()) return local;
  try {
    const q = query(
      getNotificationsCollectionRef(cid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    if (snap.empty) return local;
    const cloud = snap.docs.map((d) => ({
      ...(d.data() as TenantNotificationRecord),
      id: d.id,
      orgId: cid,
    }));
    saveLocalNotifications(cloud, cid);
    return cloud;
  } catch (err) {
    if (isFirestoreQuotaError(err)) markQuotaExceededNow();
    return local;
  }
}

export async function dispatchWorkflowNotification(
  input: Omit<TenantNotificationRecord, 'id' | 'orgId' | 'createdAt' | 'read'>,
  options?: { isDemoMode?: boolean; companyId?: string; recipientEmail?: string }
): Promise<TenantNotificationRecord> {
  const cid = sanitizeCompanyId(options?.companyId || getActiveCompanyId());
  const nowIso = new Date().toISOString();
  const record: TenantNotificationRecord = {
    id: `NTF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    orgId: cid,
    eventType: input.eventType,
    severity: input.severity,
    title: input.title.trim().slice(0, 180),
    message: input.message.trim().slice(0, 600),
    ...(input.entityType ? { entityType: input.entityType } : {}),
    ...(input.entityId ? { entityId: input.entityId.slice(0, 128) } : {}),
    ...(input.entityRef ? { entityRef: input.entityRef.slice(0, 64) } : {}),
    read: false,
    createdAt: nowIso,
    ...(input.actorName ? { actorName: input.actorName.trim().slice(0, 128) } : {}),
  };

  const existing = loadLocalNotifications(cid).filter((n) => n.id !== record.id);
  saveLocalNotifications([record, ...existing], cid);

  if (!options?.isDemoMode && !isQuotaCooldownActive()) {
    void setDoc(getNotificationDocRef(cid, record.id), record).catch((err) => {
      if (isFirestoreQuotaError(err)) markQuotaExceededNow();
    });
  }

  // Optional non-blocking server-side notification dispatch (email/webhook relay when configured)
  if (!options?.isDemoMode && typeof fetch === 'function') {
    void fetch('/api/notifications/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...record,
        recipientEmail: options?.recipientEmail,
      }),
    }).catch(() => {
      // Non-blocking — in-app notification is already persisted
    });
  }

  return record;
}

export async function markNotificationRead(
  notificationId: string,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<void> {
  const cid = sanitizeCompanyId(options?.companyId || getActiveCompanyId());
  const list = loadLocalNotifications(cid).map((n) =>
    n.id === notificationId ? { ...n, read: true } : n
  );
  saveLocalNotifications(list, cid);
  if (!options?.isDemoMode && !isQuotaCooldownActive()) {
    void updateDoc(getNotificationDocRef(cid, notificationId), { read: true }).catch(() => {});
  }
}

export async function markAllNotificationsRead(
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<void> {
  const cid = sanitizeCompanyId(options?.companyId || getActiveCompanyId());
  const existing = loadLocalNotifications(cid);
  const unreadIds = existing.filter((n) => !n.read).map((n) => n.id);
  saveLocalNotifications(
    existing.map((n) => ({ ...n, read: true })),
    cid
  );
  if (!options?.isDemoMode && !isQuotaCooldownActive()) {
    for (const id of unreadIds.slice(0, 20)) {
      void updateDoc(getNotificationDocRef(cid, id), { read: true }).catch(() => {});
    }
  }
}
