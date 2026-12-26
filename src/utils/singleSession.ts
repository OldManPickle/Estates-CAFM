/**
 * Single-Session ("One Device at a Time") protection helpers.
 *
 * Uses a "Last Login Wins" model:
 * - Each browser/device stores its own sessionId in uid-scoped `localStorage` so
 *   multiple tabs on the same browser share one session and never kick each other out.
 * - Signing in on a different browser or phone writes a fresh sessionId to
 *   `users/{uid}/active_session/current` in Firestore.
 * - Any older device watching that document immediately detects the mismatch and
 *   signs out cleanly with a clear explanation banner.
 */

export const ACTIVE_SESSION_STORAGE_PREFIX = 'estates_cafm_active_session_v1:';
export const ACTIVE_SESSION_DOC_ID = 'current';

export interface ActiveUserSessionRecord {
  sessionId: string;
  ownerUid: string;
  deviceLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStorage(override?: StorageLike | null): StorageLike | null {
  if (override !== undefined) return override;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getSessionStorageKey(uid: string): string {
  return `${ACTIVE_SESSION_STORAGE_PREFIX}${uid}`;
}

export function generateSessionId(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `sess_${hex}`;
}

export function getStoredSessionId(uid: string, storage?: StorageLike | null): string | null {
  if (!uid) return null;
  const target = resolveStorage(storage);
  if (!target) return null;
  try {
    const raw = target.getItem(getSessionStorageKey(uid));
    if (!raw) return null;
    const trimmed = raw.trim();
    return /^[a-zA-Z0-9_-]{12,128}$/.test(trimmed) ? trimmed : null;
  } catch {
    return null;
  }
}

export function setStoredSessionId(
  uid: string,
  sessionId: string,
  storage?: StorageLike | null
): void {
  if (!uid || !sessionId) return;
  const target = resolveStorage(storage);
  if (!target) return;
  try {
    target.setItem(getSessionStorageKey(uid), sessionId);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function clearStoredSessionId(uid: string, storage?: StorageLike | null): void {
  if (!uid) return;
  const target = resolveStorage(storage);
  if (!target) return;
  try {
    target.removeItem(getSessionStorageKey(uid));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Produces a concise, human-readable OS & browser label (never a raw UA string)
 * so a displaced user can immediately see which device signed in.
 */
export function detectDeviceLabel(userAgent?: string): string {
  const ua =
    typeof userAgent === 'string'
      ? userAgent
      : typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string'
        ? navigator.userAgent
        : '';

  if (!ua) return 'Another device';

  let os = 'Desktop';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS X/i.test(ua)) os = 'Mac';
  else if (/CrOS/i.test(ua)) os = 'Chromebook';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox\/|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/CriOS|Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return `${os} · ${browser}`.slice(0, 128);
}

export type SessionEvaluationResult =
  | { action: 'ignore' }
  | { action: 'claim' }
  | { action: 'valid' }
  | { action: 'displaced'; displacedByDevice: string; displacedAt: string };

/**
 * Pure decision function for evaluating an incoming Firestore active_session snapshot.
 */
export function evaluateSessionSnapshot(params: {
  localSessionId: string | null;
  remoteSession: ActiveUserSessionRecord | null;
  fromCache?: boolean;
  hasPendingWrites?: boolean;
}): SessionEvaluationResult {
  // Never falsely kick a user out from offline cache or optimistic in-flight writes
  if (params.fromCache || params.hasPendingWrites) {
    return { action: 'ignore' };
  }

  const remote = params.remoteSession;
  if (!remote || !remote.sessionId) {
    return { action: 'claim' };
  }

  if (!params.localSessionId) {
    return {
      action: 'displaced',
      displacedByDevice: remote.deviceLabel || 'another device',
      displacedAt: remote.updatedAt || remote.createdAt || '',
    };
  }

  if (remote.sessionId === params.localSessionId) {
    return { action: 'valid' };
  }

  return {
    action: 'displaced',
    displacedByDevice: remote.deviceLabel || 'another device',
    displacedAt: remote.updatedAt || remote.createdAt || '',
  };
}

/**
 * Builds the clear banner shown on the sign-in screen when a session is displaced
 * by a newer sign-in on another device.
 */
export function buildSessionDisplacedMessage(
  deviceLabel?: string | null,
  displacedAtIso?: string | null
): string {
  const cleanDevice = deviceLabel?.trim() || 'another device';
  let timeSuffix = '';
  if (displacedAtIso) {
    const parsed = new Date(displacedAtIso);
    if (!Number.isNaN(parsed.getTime())) {
      const formattedTime = parsed.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      });
      timeSuffix = ` at ${formattedTime}`;
    }
  }
  return `You were signed out because this account was signed in on ${cleanDevice}${timeSuffix}. Estates CAFM allows one active device per user seat — sign in again here to take back control, or add an extra user seat for another team member.`;
}
