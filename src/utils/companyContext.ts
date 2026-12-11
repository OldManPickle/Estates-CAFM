export const DEFAULT_COMPANY_ID = 'goodenough';
export const DEFAULT_COMPANY_CODE = 'ESTATES-HQ';
export const DEFAULT_COMPANY_NAME = 'JAM College';
export const SUPER_ADMIN_EMAIL = 'cjvasta@gmail.com';

const LEGACY_GOODENOUGH_COLLEGE_TEST = /goodenough\s+college/i;
const LEGACY_GOODENOUGH_COLLEGE_REPLACE = /goodenough\s+college/gi;
const LEGACY_WILLIAM_HOUSE_TEST = /william\s+goodenough\s+house/i;
const LEGACY_WILLIAM_HOUSE_REPLACE = /william\s+goodenough\s+house/gi;
const LEGACY_EMAIL_DOMAIN_TEST = /@goodenough\.ac\.uk/i;
const LEGACY_EMAIL_DOMAIN_REPLACE = /@goodenough\.ac\.uk/gi;

/**
 * Normalizes any legacy "Goodenough College", "William Goodenough House",
 * or "@goodenough.ac.uk" references inside company notes, user memberships, or display names.
 */
export function normalizeLegacyBrandText(value?: string | null): string {
  if (!value) return '';
  let next = value;
  if (LEGACY_WILLIAM_HOUSE_TEST.test(next)) {
    next = next.replace(LEGACY_WILLIAM_HOUSE_REPLACE, 'JAM College House');
  }
  if (LEGACY_GOODENOUGH_COLLEGE_TEST.test(next)) {
    next = next.replace(LEGACY_GOODENOUGH_COLLEGE_REPLACE, 'JAM College');
  }
  if (LEGACY_EMAIL_DOMAIN_TEST.test(next)) {
    next = next.replace(LEGACY_EMAIL_DOMAIN_REPLACE, '@jamcollege.ac.uk');
  }
  return next;
}

export function needsLegacyBrandTextMigration(value?: string | null): boolean {
  if (!value) return false;
  return normalizeLegacyBrandText(value) !== value;
}

/**
 * Normalizes any legacy "Goodenough College" (or initial placeholder default workspace)
 * company display name to "JAM College".
 */
export function normalizeLegacyCompanyName(
  name?: string | null,
  companyId?: string | null
): string {
  const trimmed = (name || '').trim();
  if (!trimmed) {
    return companyId === DEFAULT_COMPANY_ID ? DEFAULT_COMPANY_NAME : '';
  }
  const normalized = normalizeLegacyBrandText(trimmed);
  if (normalized !== trimmed) {
    return normalized;
  }
  if (
    companyId === DEFAULT_COMPANY_ID &&
    (trimmed.toLowerCase() === 'estates cafm — primary' ||
      trimmed.toLowerCase() === 'estates cafm - primary' ||
      trimmed.toLowerCase() === 'goodenough')
  ) {
    return DEFAULT_COMPANY_NAME;
  }
  return trimmed;
}

export function needsLegacyCompanyRename(
  name?: string | null,
  companyId?: string | null
): boolean {
  const trimmed = (name || '').trim();
  if (!trimmed) return companyId === DEFAULT_COMPANY_ID;
  return normalizeLegacyCompanyName(trimmed, companyId) !== trimmed;
}

const ACTIVE_COMPANY_STORAGE_KEY = 'estates_cafm_active_company_id_v1';
const REMEMBERED_COMPANY_CODE_KEY = 'estates_cafm_remembered_company_code_v1';

let currentCompanyId: string = DEFAULT_COMPANY_ID;

/**
 * Sanitizes a company ID so it is safe for Firestore paths and localStorage prefixes.
 */
export function sanitizeCompanyId(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return DEFAULT_COMPANY_ID;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 64);
  return cleaned || DEFAULT_COMPANY_ID;
}

/**
 * Normalizes a private Company Access Code (uppercase alphanumeric + hyphens, 3-32 chars).
 */
export function normalizeCompanyCode(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

/**
 * Generates a readable, unique-looking private Company Code from a company name.
 */
export function generateCompanyCodeFromName(name: string): string {
  const prefix = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 6) || 'ESTATE';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

/**
 * Generates a unique Firestore-safe Company ID for a newly created tenant.
 */
export function generateNewCompanyId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || 'company';
  const rand = Math.random().toString(36).slice(2, 8);
  return `co-${slug}-${rand}`;
}

export function getActiveCompanyId(): string {
  return currentCompanyId || DEFAULT_COMPANY_ID;
}

export function setActiveCompanyId(companyId?: string | null): string {
  const safe = sanitizeCompanyId(companyId);
  currentCompanyId = safe;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, safe);
    }
  } catch {
    // ignore storage errors
  }
  return safe;
}

export function loadPersistedCompanyId(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(ACTIVE_COMPANY_STORAGE_KEY);
      if (saved) {
        currentCompanyId = sanitizeCompanyId(saved);
        return currentCompanyId;
      }
    }
  } catch {
    // ignore
  }
  return currentCompanyId;
}

export function getRememberedCompanyCode(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      return normalizeCompanyCode(localStorage.getItem(REMEMBERED_COMPANY_CODE_KEY) || '');
    }
  } catch {
    // ignore
  }
  return '';
}

export function setRememberedCompanyCode(code: string | null): void {
  try {
    if (typeof localStorage !== 'undefined') {
      const normalized = code ? normalizeCompanyCode(code) : '';
      if (normalized) {
        localStorage.setItem(REMEMBERED_COMPANY_CODE_KEY, normalized);
      } else {
        localStorage.removeItem(REMEMBERED_COMPANY_CODE_KEY);
      }
    }
  } catch {
    // ignore
  }
}

/**
 * Returns a localStorage key strictly isolated per company.
 * Preserves legacy unprefixed keys for the primary default company ('goodenough')
 * so existing browser caches remain seamlessly intact.
 */
export function scopedStorageKey(baseKey: string, companyId?: string | null): string {
  const cid = sanitizeCompanyId(companyId || currentCompanyId);
  if (cid === DEFAULT_COMPANY_ID) {
    return baseKey;
  }
  return `estates_cafm_${cid}__${baseKey}`;
}

/**
 * Builds the Firebase Email/Password synthetic login email for a PIN user.
 * - Default company ('goodenough'): preserves legacy `${username}@ppm-tracker.local`
 * - All additional companies: `${username}--${companyId}@ppm-tracker.local`
 *   so usernames never collide across companies and Firebase Auth binds each account to 1 company.
 */
export function buildPinSyntheticEmail(username: string, companyId?: string | null): string {
  const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '');
  const cid = sanitizeCompanyId(companyId || currentCompanyId);
  if (cid === DEFAULT_COMPANY_ID) {
    return `${cleanUsername}@ppm-tracker.local`;
  }
  return `${cleanUsername}--${cid}@ppm-tracker.local`;
}

/**
 * Parses a synthetic PIN email back into { username, companyId }.
 */
export function parsePinSyntheticEmail(
  email?: string | null
): { username: string; companyId: string } | null {
  if (!email) return null;
  const lower = email.trim().toLowerCase();
  if (!lower.endsWith('@ppm-tracker.local')) return null;

  const localPart = lower.slice(0, -'@ppm-tracker.local'.length);
  if (!localPart) return null;

  const sepIdx = localPart.lastIndexOf('--');
  if (sepIdx > 0) {
    const username = localPart.slice(0, sepIdx);
    const cid = localPart.slice(sepIdx + 2);
    if (username && cid) {
      return { username, companyId: sanitizeCompanyId(cid) };
    }
  }

  return { username: localPart, companyId: DEFAULT_COMPANY_ID };
}
