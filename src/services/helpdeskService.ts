import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  cleanForFirestore,
  db,
  handleFirestoreError,
  isFirestoreQuotaError,
  isQuotaCooldownActive,
  markQuotaExceededNow,
  OperationType,
} from '../firebase';
import {
  HelpdeskAskRequest,
  HelpdeskAskResponse,
  HelpdeskConfirmationState,
  HelpdeskMessage,
  HelpdeskSession,
} from '../types/helpdesk';

const LOCAL_SESSIONS_KEY = 'estates_cafm_helpdesk_sessions_v1';
const LOCAL_MESSAGES_PREFIX = 'estates_cafm_helpdesk_messages_v1_';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `hd_${Date.now()}`;
}

export function generateHelpdeskId(prefix: 'sess' | 'msg'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

function buildLocalSessionsKey(ownerKey: string): string {
  return `${LOCAL_SESSIONS_KEY}_${sanitizeId(ownerKey)}`;
}

function buildLocalMessagesKey(ownerKey: string, sessionId: string): string {
  return `${LOCAL_MESSAGES_PREFIX}${sanitizeId(ownerKey)}_${sanitizeId(sessionId)}`;
}

function readLocalSessions(ownerKey: string): HelpdeskSession[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(buildLocalSessionsKey(ownerKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HelpdeskSession[]) : [];
  } catch {
    return [];
  }
}

function writeLocalSessions(ownerKey: string, sessions: HelpdeskSession[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(buildLocalSessionsKey(ownerKey), JSON.stringify(sessions.slice(0, 30)));
  } catch {
    // ignore storage errors
  }
}

function readLocalMessages(ownerKey: string, sessionId: string): HelpdeskMessage[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(buildLocalMessagesKey(ownerKey, sessionId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HelpdeskMessage[]) : [];
  } catch {
    return [];
  }
}

function writeLocalMessages(ownerKey: string, sessionId: string, messages: HelpdeskMessage[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      buildLocalMessagesKey(ownerKey, sessionId),
      JSON.stringify(messages.slice(-80))
    );
  } catch {
    // ignore storage errors
  }
}

function removeLocalMessages(ownerKey: string, sessionId: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(buildLocalMessagesKey(ownerKey, sessionId));
  } catch {
    // ignore storage errors
  }
}

function prepareSessionPayload(session: HelpdeskSession): HelpdeskSession {
  return {
    id: sanitizeId(session.id),
    ownerUid: session.ownerUid.slice(0, 128),
    title: (session.title || 'Helpdesk Conversation').trim().slice(0, 140) || 'Helpdesk Conversation',
    categoryId: session.categoryId,
    messageCount: Math.max(0, Math.min(500, Math.floor(session.messageCount || 0))),
    createdAt: session.createdAt.slice(0, 64),
    updatedAt: session.updatedAt.slice(0, 64),
  };
}

function prepareMessagePayload(message: HelpdeskMessage): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: sanitizeId(message.id),
    sessionId: sanitizeId(message.sessionId),
    ownerUid: message.ownerUid.slice(0, 128),
    role: message.role,
    text: message.text.trim().slice(0, 4000) || ' ',
    createdAt: message.createdAt.slice(0, 64),
  };

  if (message.mode) base.mode = message.mode;
  if (message.detectedCategory) base.detectedCategory = message.detectedCategory;
  if (message.confirmationQuestion && message.confirmationQuestion.trim()) {
    base.confirmationQuestion = message.confirmationQuestion.trim().slice(0, 400);
  }
  if (message.confirmationState) base.confirmationState = message.confirmationState;
  if (Array.isArray(message.quickReplies) && message.quickReplies.length > 0) {
    base.quickReplies = message.quickReplies
      .map((q) => String(q).trim().slice(0, 95))
      .filter(Boolean)
      .slice(0, 4);
  }
  if (Array.isArray(message.suggestedActions) && message.suggestedActions.length > 0) {
    base.suggestedActions = message.suggestedActions.slice(0, 3).map((a) => ({
      actionId: a.actionId,
      label: String(a.label || '').trim().slice(0, 60),
    }));
  }
  if (Array.isArray(message.relatedArticleIds) && message.relatedArticleIds.length > 0) {
    base.relatedArticleIds = message.relatedArticleIds
      .map((id) => String(id).trim().slice(0, 64))
      .filter(Boolean)
      .slice(0, 4);
  }

  return cleanForFirestore(base);
}

/**
 * Calls the server-side Gemini Interactions API Helpdesk route.
 * Errors are always surfaced clearly rather than masked.
 */
export async function askHelpdeskAI(payload: HelpdeskAskRequest): Promise<HelpdeskAskResponse> {
  const response = await fetch('/api/helpdesk/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const contentType = response.headers.get('content-type') || '';
  let data: unknown = null;
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const serverErr =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `AI Helpdesk request failed (HTTP ${response.status}).`;
    throw new Error(serverErr);
  }

  return data as HelpdeskAskResponse;
}

/**
 * Loads saved per-user Helpdesk sessions (Firestore when signed in & not in demo mode; localStorage fallback otherwise).
 */
export async function loadHelpdeskSessions(
  ownerUid: string | null,
  isDemoMode: boolean
): Promise<HelpdeskSession[]> {
  const localKey = ownerUid || 'demo';
  const localSessions = readLocalSessions(localKey).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );

  if (!ownerUid || isDemoMode || isQuotaCooldownActive()) {
    return localSessions;
  }

  const sessionsPath = `users/${ownerUid}/helpdesk_sessions`;
  try {
    const q = query(
      collection(db, 'users', ownerUid, 'helpdesk_sessions'),
      where('ownerUid', '==', ownerUid),
      limit(25)
    );
    const snap = await getDocs(q);
    const items: HelpdeskSession[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as HelpdeskSession;
      if (data && data.id && data.ownerUid === ownerUid) {
        items.push(data);
      }
    });
    items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    writeLocalSessions(localKey, items);
    return items;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      markQuotaExceededNow();
      return localSessions;
    }
    try {
      handleFirestoreError(error, OperationType.LIST, sessionsPath);
    } catch {
      // Return cached local sessions so the Helpdesk remains usable while logging structured diagnostics
      return localSessions;
    }
  }
}

/**
 * Loads messages for a specific Helpdesk session.
 */
export async function loadHelpdeskMessages(
  ownerUid: string | null,
  sessionId: string,
  isDemoMode: boolean
): Promise<HelpdeskMessage[]> {
  const safeSessionId = sanitizeId(sessionId);
  const localKey = ownerUid || 'demo';
  const localMessages = readLocalMessages(localKey, safeSessionId).sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  );

  if (!ownerUid || isDemoMode || isQuotaCooldownActive()) {
    return localMessages;
  }

  const messagesPath = `users/${ownerUid}/helpdesk_sessions/${safeSessionId}/messages`;
  try {
    const q = query(
      collection(db, 'users', ownerUid, 'helpdesk_sessions', safeSessionId, 'messages'),
      where('ownerUid', '==', ownerUid),
      orderBy('createdAt', 'asc'),
      limit(80)
    );
    const snap = await getDocs(q);
    const items: HelpdeskMessage[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as HelpdeskMessage;
      if (data && data.id) {
        items.push(data);
      }
    });
    items.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
    writeLocalMessages(localKey, safeSessionId, items);
    return items;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      markQuotaExceededNow();
      return localMessages;
    }
    try {
      handleFirestoreError(error, OperationType.LIST, messagesPath);
    } catch {
      return localMessages;
    }
  }
}

/**
 * Atomically saves a Helpdesk session header and one or more new messages.
 */
export async function persistHelpdeskTurn(params: {
  ownerUid: string | null;
  isDemoMode: boolean;
  session: HelpdeskSession;
  isNewSession: boolean;
  newMessages: HelpdeskMessage[];
  allSessionMessages: HelpdeskMessage[];
  allSessions: HelpdeskSession[];
}): Promise<void> {
  const { ownerUid, isDemoMode, session, isNewSession, newMessages, allSessionMessages, allSessions } =
    params;
  const localKey = ownerUid || 'demo';
  const cleanSession = prepareSessionPayload(session);

  writeLocalSessions(localKey, allSessions);
  writeLocalMessages(localKey, cleanSession.id, allSessionMessages);

  if (!ownerUid || isDemoMode || isQuotaCooldownActive()) {
    return;
  }

  const sessionPath = `users/${ownerUid}/helpdesk_sessions/${cleanSession.id}`;
  try {
    const batch = writeBatch(db);
    const sessionRef = doc(db, 'users', ownerUid, 'helpdesk_sessions', cleanSession.id);

    if (isNewSession) {
      batch.set(sessionRef, cleanForFirestore(cleanSession));
    } else {
      batch.update(sessionRef, {
        title: cleanSession.title,
        categoryId: cleanSession.categoryId,
        messageCount: cleanSession.messageCount,
        updatedAt: cleanSession.updatedAt,
      });
    }

    for (const msg of newMessages) {
      const safeMsgId = sanitizeId(msg.id);
      const msgRef = doc(
        db,
        'users',
        ownerUid,
        'helpdesk_sessions',
        cleanSession.id,
        'messages',
        safeMsgId
      );
      batch.set(msgRef, prepareMessagePayload({ ...msg, id: safeMsgId, sessionId: cleanSession.id }));
    }

    await batch.commit();
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      markQuotaExceededNow();
      return;
    }
    try {
      handleFirestoreError(error, OperationType.WRITE, sessionPath);
    } catch {
      // Structured error logged; local cache remains up-to-date
    }
  }
}

/**
 * Updates the confirmation state ('confirmed' | 'refined') on an assistant message.
 */
export async function persistMessageConfirmationState(params: {
  ownerUid: string | null;
  isDemoMode: boolean;
  sessionId: string;
  messageId: string;
  state: HelpdeskConfirmationState;
  updatedMessages: HelpdeskMessage[];
}): Promise<void> {
  const { ownerUid, isDemoMode, sessionId, messageId, state, updatedMessages } = params;
  const safeSessionId = sanitizeId(sessionId);
  const safeMsgId = sanitizeId(messageId);
  const localKey = ownerUid || 'demo';

  writeLocalMessages(localKey, safeSessionId, updatedMessages);

  if (!ownerUid || isDemoMode || isQuotaCooldownActive()) {
    return;
  }

  const msgPath = `users/${ownerUid}/helpdesk_sessions/${safeSessionId}/messages/${safeMsgId}`;
  try {
    await updateDoc(
      doc(db, 'users', ownerUid, 'helpdesk_sessions', safeSessionId, 'messages', safeMsgId),
      { confirmationState: state }
    );
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      markQuotaExceededNow();
      return;
    }
    try {
      handleFirestoreError(error, OperationType.UPDATE, msgPath);
    } catch {
      // Structured diagnostics logged
    }
  }
}

/**
 * Deletes a Helpdesk session and its subcollection messages.
 */
export async function deleteHelpdeskSession(
  ownerUid: string | null,
  sessionId: string,
  remainingSessions: HelpdeskSession[],
  isDemoMode: boolean
): Promise<void> {
  const safeSessionId = sanitizeId(sessionId);
  const localKey = ownerUid || 'demo';

  writeLocalSessions(localKey, remainingSessions);
  removeLocalMessages(localKey, safeSessionId);

  if (!ownerUid || isDemoMode || isQuotaCooldownActive()) {
    return;
  }

  const sessionPath = `users/${ownerUid}/helpdesk_sessions/${safeSessionId}`;
  try {
    const msgsSnap = await getDocs(
      query(
        collection(db, 'users', ownerUid, 'helpdesk_sessions', safeSessionId, 'messages'),
        where('ownerUid', '==', ownerUid),
        limit(100)
      )
    );
    if (!msgsSnap.empty) {
      const batch = writeBatch(db);
      msgsSnap.forEach((docSnap) => {
        batch.delete(docSnap.ref);
      });
      await batch.commit();
    }
    await deleteDoc(doc(db, 'users', ownerUid, 'helpdesk_sessions', safeSessionId));
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      markQuotaExceededNow();
      return;
    }
    try {
      handleFirestoreError(error, OperationType.DELETE, sessionPath);
    } catch {
      // Structured diagnostics logged
    }
  }
}
