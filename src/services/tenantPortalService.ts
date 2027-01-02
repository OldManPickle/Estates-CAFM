import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  setDoc,
  Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, isFirestoreQuotaError, OperationType } from '../firebase';
import { AssetItem, CalloutRecord } from '../types';
import {
  PortalRouteParams,
  PortalSlugLookup,
  PublicAssetActiveTicketAlert,
  PublicFaultCategory,
  PublicFaultUrgency,
  PublicQrAssetCard,
  PublicReactiveReport,
  PublicReportSubmitInput,
  TenantBrandingSettings,
} from '../types/tenantPortal';
import {
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_NAME,
  sanitizeCompanyId,
  scopedStorageKey,
} from '../utils/companyContext';
import { sanitizeDocId } from '../utils/storage';
import { INITIAL_GOODENOUGH_ASSETS } from '../data/initialAssets';
import { INITIAL_GOODENOUGH_CALLOUTS } from '../data/defaultCallouts';

const BRANDING_STORAGE_BASE = 'estates_cafm_tenant_branding_v1';
const PUBLIC_ASSETS_STORAGE_BASE = 'estates_cafm_public_qr_assets_v1';
const PUBLIC_ALERTS_STORAGE_BASE = 'estates_cafm_public_asset_alerts_v1';
const PUBLIC_REPORTS_STORAGE_BASE = 'estates_cafm_public_reactive_reports_v1';
const LOCAL_SLUG_INDEX_KEY = 'estates_cafm_local_portal_slugs_v1';

export const DEFAULT_PORTAL_PRIMARY_COLOR = '#0F766E';
export const DEFAULT_WELCOME_MESSAGE =
  'Spotted a maintenance issue? Scan or log it below and our Estates team will respond.';
export const DEFAULT_EMERGENCY_BANNER =
  'For immediate gas leaks, flooding, or fire hazards, call Estates Control on 020 7837 8888 immediately.';

export const BRAND_COLOR_PRESETS = [
  { label: 'Estates Teal', hex: '#0F766E' },
  { label: 'Deep Navy', hex: '#1E3A8A' },
  { label: 'Signal Coral', hex: '#EA580C' },
  { label: 'Slate Graphite', hex: '#0F172A' },
  { label: 'Forest Compliance', hex: '#15803D' },
  { label: 'Royal Indigo', hex: '#4338CA' },
  { label: 'Crimson Safety', hex: '#BE123C' },
];

export function normalizePortalSlug(raw: string): string {
  const cleaned = (raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned;
}

export function isValidPortalSlug(slug: string): boolean {
  return slug.length >= 2 && slug.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

export function isValidHexColor(color: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test((color || '').trim());
}

export function isSafeLogoUrl(url?: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 260_000;
  }
  if (trimmed.length > 1024) return false;
  return /^https?:\/\/.+/i.test(trimmed) || /^\/.+/.test(trimmed);
}

export function getContrastingTextColor(hexColor: string): '#FFFFFF' | '#0F172A' {
  const clean = isValidHexColor(hexColor) ? hexColor.slice(1) : '0F766E';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0F172A' : '#FFFFFF';
}

export function hexToRgba(hexColor: string, alpha: number): string {
  const clean = isValidHexColor(hexColor) ? hexColor.slice(1) : '0F766E';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export { parsePortalRouteFromLocation } from '../utils/routeParsers';

export function buildCompanyPortalUrl(tenantSlug: string): string {
  const slug = normalizePortalSlug(tenantSlug) || 'estates-portal';
  if (typeof window === 'undefined') {
    return `/?portal=${encodeURIComponent(slug)}`;
  }
  try {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('portal', slug);
    return url.toString();
  } catch {
    const origin = window.location.origin || '';
    return `${origin}/?portal=${encodeURIComponent(slug)}`;
  }
}

export function buildLocationPortalUrl(
  tenantSlug: string,
  site: string,
  locationName?: string
): string {
  const base = buildCompanyPortalUrl(tenantSlug);
  const queryParts: string[] = [];
  if (site.trim()) {
    queryParts.push(`site=${encodeURIComponent(site.trim())}`);
  }
  if (locationName && locationName.trim()) {
    queryParts.push(`loc=${encodeURIComponent(locationName.trim())}`);
  }
  return queryParts.length > 0 ? `${base}&${queryParts.join('&')}` : base;
}

export function buildAssetPortalUrl(tenantSlug: string, assetId: string): string {
  const base = buildCompanyPortalUrl(tenantSlug);
  return `${base}&asset=${encodeURIComponent(assetId.trim())}`;
}

export function getSlaTargetForUrgency(urgency: PublicFaultUrgency): string {
  return urgency === 'Urgent'
    ? 'Urgent SLA · Target attendance within 4 hours'
    : 'Routine SLA · Target completion within 3 working days';
}

export function buildDefaultTenantBranding(
  tenantId: string,
  companyName: string,
  sites: string[] = []
): TenantBrandingSettings {
  const safeTenantId = sanitizeCompanyId(tenantId);
  const cleanName = (companyName || '').trim() || (safeTenantId === DEFAULT_COMPANY_ID ? DEFAULT_COMPANY_NAME : 'Estates Organization');
  const defaultSlug =
    safeTenantId === DEFAULT_COMPANY_ID
      ? 'jam-college'
      : normalizePortalSlug(cleanName) || normalizePortalSlug(safeTenantId) || 'estates-portal';

  const dedupedSites = Array.from(
    new Set(
      sites
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s.toLowerCase() !== 'unassigned')
    )
  ).slice(0, 100);

  return {
    tenantId: safeTenantId,
    companyName: cleanName.slice(0, 128),
    tenantSlug: isValidPortalSlug(defaultSlug) ? defaultSlug : 'estates-portal',
    logoUrl: '',
    primaryColor: DEFAULT_PORTAL_PRIMARY_COLOR,
    welcomeMessage: DEFAULT_WELCOME_MESSAGE,
    emergencyBannerText: DEFAULT_EMERGENCY_BANNER,
    sites: dedupedSites,
    updatedAt: new Date().toISOString(),
  };
}

function readLocalSlugIndex(): Record<string, PortalSlugLookup> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(LOCAL_SLUG_INDEX_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalSlugIndex(slug: string, entry: PortalSlugLookup, previousSlug?: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const index = readLocalSlugIndex();
    if (previousSlug && previousSlug !== slug && index[previousSlug]?.tenantId === entry.tenantId) {
      delete index[previousSlug];
    }
    index[slug] = entry;
    localStorage.setItem(LOCAL_SLUG_INDEX_KEY, JSON.stringify(index));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalTenantBranding(
  tenantId: string,
  fallbackCompanyName: string,
  fallbackSites: string[] = []
): TenantBrandingSettings {
  const safeTenantId = sanitizeCompanyId(tenantId);
  const defaults = buildDefaultTenantBranding(safeTenantId, fallbackCompanyName, fallbackSites);
  let resolved: TenantBrandingSettings = defaults;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(scopedStorageKey(BRANDING_STORAGE_BASE, safeTenantId));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<TenantBrandingSettings>;
        const mergedSites =
          Array.isArray(parsed.sites) && parsed.sites.length > 0
            ? parsed.sites
            : defaults.sites;
        resolved = {
          ...defaults,
          ...parsed,
          tenantId: safeTenantId,
          companyName: (parsed.companyName || defaults.companyName).trim().slice(0, 128),
          tenantSlug: isValidPortalSlug(parsed.tenantSlug || '')
            ? parsed.tenantSlug!
            : defaults.tenantSlug,
          logoUrl: isSafeLogoUrl(parsed.logoUrl) ? (parsed.logoUrl || '').trim() : '',
          primaryColor: isValidHexColor(parsed.primaryColor || '')
            ? parsed.primaryColor!
            : defaults.primaryColor,
          sites: mergedSites.slice(0, 100),
        };
      }
    }
  } catch {
    resolved = defaults;
  }

  // Ensure the active slug is always indexed locally so "Open in New Tab" works immediately
  if (isValidPortalSlug(resolved.tenantSlug)) {
    const index = readLocalSlugIndex();
    const existing = index[resolved.tenantSlug];
    if (!existing || existing.tenantId === resolved.tenantId) {
      writeLocalSlugIndex(resolved.tenantSlug, {
        tenantSlug: resolved.tenantSlug,
        tenantId: resolved.tenantId,
        companyName: resolved.companyName,
        updatedAt: resolved.updatedAt,
      });
    }
  }

  return resolved;
}

export function registerLocalTenantBranding(
  settings: TenantBrandingSettings,
  previousSlug?: string
): void {
  saveLocalTenantBranding(settings, previousSlug);
}

function saveLocalTenantBranding(settings: TenantBrandingSettings, previousSlug?: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      scopedStorageKey(BRANDING_STORAGE_BASE, settings.tenantId),
      JSON.stringify(settings)
    );
    writeLocalSlugIndex(
      settings.tenantSlug,
      {
        tenantSlug: settings.tenantSlug,
        tenantId: settings.tenantId,
        companyName: settings.companyName,
        updatedAt: settings.updatedAt,
      },
      previousSlug
    );
  } catch {
    // ignore storage errors
  }
}

export async function fetchTenantBranding(
  tenantId: string,
  fallbackCompanyName: string,
  fallbackSites: string[] = [],
  options?: { autoPublishIfMissing?: boolean }
): Promise<TenantBrandingSettings> {
  const safeTenantId = sanitizeCompanyId(tenantId);
  const local = loadLocalTenantBranding(safeTenantId, fallbackCompanyName, fallbackSites);

  try {
    const snap = await getDoc(doc(db, 'tenants', safeTenantId, 'settings', 'branding'));
    if (snap.exists()) {
      const remote = snap.data() as TenantBrandingSettings;
      const merged: TenantBrandingSettings = {
        ...local,
        ...remote,
        tenantId: safeTenantId,
        sites:
          Array.isArray(remote.sites) && remote.sites.length > 0
            ? remote.sites
            : local.sites,
      };
      saveLocalTenantBranding(merged);
      return merged;
    }

    // Persist locally immediately so same-browser tabs resolve the portal right away
    saveLocalTenantBranding(local);

    // Best-effort silent publish for admins so QR codes also work on phones/incognito without manual save
    if (options?.autoPublishIfMissing && isValidPortalSlug(local.tenantSlug)) {
      try {
        const slugDocRef = doc(db, 'portal_slugs', local.tenantSlug);
        const existingSlugSnap = await getDoc(slugDocRef);
        const existingOwner = existingSlugSnap.exists()
          ? (existingSlugSnap.data() as PortalSlugLookup).tenantId
          : null;
        if (!existingOwner || existingOwner === safeTenantId) {
          const batch = writeBatch(db);
          batch.set(doc(db, 'tenants', safeTenantId, 'settings', 'branding'), local);
          batch.set(slugDocRef, {
            tenantSlug: local.tenantSlug,
            tenantId: safeTenantId,
            companyName: local.companyName,
            updatedAt: local.updatedAt,
          } satisfies PortalSlugLookup);
          await batch.commit();
        }
      } catch {
        // Silent best-effort only — local index already guarantees same-browser access
      }
    }
  } catch (err) {
    saveLocalTenantBranding(local);
    if (!isFirestoreQuotaError(err)) {
      console.warn('[TenantPortal] Could not fetch remote branding, using local settings:', err);
    }
  }

  return local;
}

export async function saveTenantBranding(
  input: TenantBrandingSettings,
  options?: { previousSlug?: string; updatedBy?: string; syncToCloud?: boolean }
): Promise<{ settings: TenantBrandingSettings; syncedToCloud: boolean }> {
  const safeTenantId = sanitizeCompanyId(input.tenantId);
  const normalizedSlug = normalizePortalSlug(input.tenantSlug);
  if (!isValidPortalSlug(normalizedSlug)) {
    throw new Error('Portal URL slug must be 2–64 lowercase letters, numbers, or hyphens.');
  }
  const cleanCompanyName = input.companyName.trim().slice(0, 128);
  if (cleanCompanyName.length < 2) {
    throw new Error('Company name must be at least 2 characters.');
  }
  const cleanLogoUrl = (input.logoUrl || '').trim();
  if (!isSafeLogoUrl(cleanLogoUrl)) {
    throw new Error('Logo URL must start with https://, http://, or /.');
  }
  const cleanColor = isValidHexColor(input.primaryColor)
    ? input.primaryColor.toUpperCase()
    : DEFAULT_PORTAL_PRIMARY_COLOR;

  const cleanSites = Array.from(
    new Set(
      (input.sites || [])
        .map((s) => s.trim().slice(0, 128))
        .filter((s) => s.length > 0)
    )
  ).slice(0, 100);

  const nowIso = new Date().toISOString();
  const settings: TenantBrandingSettings = {
    tenantId: safeTenantId,
    companyName: cleanCompanyName,
    tenantSlug: normalizedSlug,
    logoUrl: cleanLogoUrl,
    primaryColor: cleanColor,
    welcomeMessage: (input.welcomeMessage || DEFAULT_WELCOME_MESSAGE).trim().slice(0, 500),
    emergencyBannerText: (input.emergencyBannerText || DEFAULT_EMERGENCY_BANNER).trim().slice(0, 500),
    sites: cleanSites,
    updatedAt: nowIso,
    ...(options?.updatedBy ? { updatedBy: options.updatedBy.trim().slice(0, 128) } : {}),
  };

  // Always save locally first
  saveLocalTenantBranding(settings, options?.previousSlug);

  if (options?.syncToCloud === false) {
    return { settings, syncedToCloud: false };
  }

  // Verify slug isn't already owned by another tenant
  try {
    const slugDocRef = doc(db, 'portal_slugs', normalizedSlug);
    const existingSlugSnap = await getDoc(slugDocRef);
    if (existingSlugSnap.exists()) {
      const existingData = existingSlugSnap.data() as PortalSlugLookup;
      if (existingData.tenantId && existingData.tenantId !== safeTenantId) {
        throw new Error(
          `The portal slug "${normalizedSlug}" is already claimed by another organization. Please choose a unique slug.`
        );
      }
    }

    const batch = writeBatch(db);
    const brandingRef = doc(db, 'tenants', safeTenantId, 'settings', 'branding');
    batch.set(brandingRef, settings);

    const slugLookupPayload: PortalSlugLookup = {
      tenantSlug: normalizedSlug,
      tenantId: safeTenantId,
      companyName: cleanCompanyName,
      updatedAt: nowIso,
    };
    batch.set(slugDocRef, slugLookupPayload);

    const prevSlug = options?.previousSlug ? normalizePortalSlug(options.previousSlug) : '';
    if (prevSlug && prevSlug !== normalizedSlug && isValidPortalSlug(prevSlug)) {
      batch.delete(doc(db, 'portal_slugs', prevSlug));
    }

    await batch.commit();
    return { settings, syncedToCloud: true };
  } catch (err) {
    if (err instanceof Error && err.message.includes('already claimed')) {
      throw err;
    }
    if (isFirestoreQuotaError(err)) {
      return { settings, syncedToCloud: false };
    }
    handleFirestoreError(err, OperationType.WRITE, `tenants/${safeTenantId}/settings/branding`);
  }
}

// =============================================================================
// Public Asset QR Cards & Active Ticket Duplicate Alerts
// =============================================================================

function readLocalPublicAssets(tenantId: string): Record<string, PublicQrAssetCard> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(scopedStorageKey(PUBLIC_ASSETS_STORAGE_BASE, tenantId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalPublicAsset(card: PublicQrAssetCard): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const map = readLocalPublicAssets(card.tenantId);
    map[card.assetId] = card;
    localStorage.setItem(
      scopedStorageKey(PUBLIC_ASSETS_STORAGE_BASE, card.tenantId),
      JSON.stringify(map)
    );
  } catch {
    // ignore storage errors
  }
}

export async function publishPublicQrAssetCard(
  tenantId: string,
  asset: AssetItem,
  syncToCloud: boolean = true
): Promise<PublicQrAssetCard> {
  const safeTenantId = sanitizeCompanyId(tenantId);
  const safeAssetId = sanitizeDocId(asset.id);
  const card: PublicQrAssetCard = {
    assetId: safeAssetId,
    tenantId: safeTenantId,
    assetCode: (asset.assetCode || safeAssetId).trim().slice(0, 64),
    assetDescription: (asset.assetDescription || 'Building Asset').trim().slice(0, 300),
    building: (asset.building || 'Main Site').trim().slice(0, 128),
    location: (asset.location || '').trim().slice(0, 256),
    ...(asset.assetSystem ? { assetSystem: asset.assetSystem.trim().slice(0, 128) } : {}),
    updatedAt: new Date().toISOString(),
  };

  saveLocalPublicAsset(card);

  if (syncToCloud) {
    try {
      await setDoc(doc(db, 'tenants', safeTenantId, 'public_assets', safeAssetId), card);
    } catch (err) {
      if (!isFirestoreQuotaError(err)) {
        console.warn('[TenantPortal] Deferred cloud publish of public asset card:', err);
      }
    }
  }

  return card;
}

function readLocalAssetAlerts(tenantId: string): Record<string, PublicAssetActiveTicketAlert> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(scopedStorageKey(PUBLIC_ALERTS_STORAGE_BASE, tenantId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalAssetAlert(
  tenantId: string,
  assetId: string,
  alert: PublicAssetActiveTicketAlert | null
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const map = readLocalAssetAlerts(tenantId);
    if (alert) {
      map[assetId] = alert;
    } else {
      delete map[assetId];
    }
    localStorage.setItem(
      scopedStorageKey(PUBLIC_ALERTS_STORAGE_BASE, tenantId),
      JSON.stringify(map)
    );
  } catch {
    // ignore storage errors
  }
}

export async function syncPublicAssetTicketAlert(
  tenantId: string,
  assetId: string,
  alert: PublicAssetActiveTicketAlert | null,
  syncToCloud: boolean = true
): Promise<void> {
  const safeTenantId = sanitizeCompanyId(tenantId);
  const safeAssetId = sanitizeDocId(assetId);
  saveLocalAssetAlert(safeTenantId, safeAssetId, alert);

  if (!syncToCloud) return;

  try {
    const alertRef = doc(db, 'tenants', safeTenantId, 'public_asset_alerts', safeAssetId);
    if (alert) {
      let preservedCreatedAt = alert.createdAt;
      try {
        const existingSnap = await getDoc(alertRef);
        if (existingSnap.exists()) {
          const existingCreatedAt = existingSnap.data()?.createdAt;
          if (typeof existingCreatedAt === 'string' && existingCreatedAt.trim()) {
            preservedCreatedAt = existingCreatedAt.trim().slice(0, 64);
          }
        }
      } catch {
        // Proceed with incoming createdAt if pre-read fails
      }
      await setDoc(alertRef, {
        ...alert,
        assetId: safeAssetId,
        tenantId: safeTenantId,
        createdAt: preservedCreatedAt,
      });
    } else {
      await deleteDoc(alertRef);
    }
  } catch (err) {
    if (!isFirestoreQuotaError(err)) {
      console.warn('[TenantPortal] Could not sync public asset ticket alert:', err);
    }
  }
}

/**
 * Syncs an existing CAFM CalloutRecord to the public asset active ticket alert document
 * so scanning that asset's QR code immediately shows the open ticket notice.
 */
export async function syncCalloutToPublicAssetAlert(
  tenantId: string,
  callout: CalloutRecord,
  syncToCloud: boolean = true
): Promise<void> {
  if (!callout.assetId) return;
  const safeTenantId = sanitizeCompanyId(tenantId);
  const safeAssetId = sanitizeDocId(callout.assetId);

  if (callout.status === 'closed' || callout.isResolved) {
    await syncPublicAssetTicketAlert(safeTenantId, safeAssetId, null, syncToCloud);
    return;
  }

  const nowIso = new Date().toISOString();
  const alert: PublicAssetActiveTicketAlert = {
    assetId: safeAssetId,
    tenantId: safeTenantId,
    referenceNumber: (callout.referenceNumber || callout.id).trim().slice(0, 32),
    status: callout.status === 'ongoing' ? 'ongoing' : 'active',
    category: (callout.tradeCategory || 'Reactive Maintenance').trim().slice(0, 40),
    summary: (callout.defectDescription || 'Active reactive maintenance ticket').trim().slice(0, 240),
    createdAt: callout.calloutDateTime || nowIso,
    updatedAt: nowIso,
  };

  await syncPublicAssetTicketAlert(safeTenantId, safeAssetId, alert, syncToCloud);
}

// =============================================================================
// Public Portal Resolution (Zero Cross-Tenant Exposure)
// =============================================================================

export interface ResolvedPublicPortalContext {
  branding: TenantBrandingSettings;
  resolvedAsset: PublicQrAssetCard | null;
  activeTicketAlert: PublicAssetActiveTicketAlert | null;
  preFilledSite: string;
  preFilledLocation: string;
  notFound?: boolean;
}

function findLocalFallbackAssetForTenant(tenantId: string, assetId: string): PublicQrAssetCard | null {
  const safeAssetId = sanitizeDocId(assetId);
  const localMap = readLocalPublicAssets(tenantId);
  if (localMap[safeAssetId]) {
    return localMap[safeAssetId];
  }

  // Same-browser check against this tenant's own local asset cache only
  try {
    if (typeof localStorage !== 'undefined') {
      const rawAssets = localStorage.getItem(
        scopedStorageKey('jam_college_asset_ppm_register_v1', tenantId)
      );
      if (rawAssets) {
        const parsed = JSON.parse(rawAssets) as AssetItem[];
        if (Array.isArray(parsed)) {
          const found = parsed.find(
            (a) =>
              a.id === assetId ||
              sanitizeDocId(a.id) === safeAssetId ||
              a.assetCode.toLowerCase() === assetId.toLowerCase()
          );
          if (found) {
            return {
              assetId: sanitizeDocId(found.id),
              tenantId,
              assetCode: found.assetCode,
              assetDescription: found.assetDescription,
              building: found.building,
              location: found.location || '',
              assetSystem: found.assetSystem,
              updatedAt: new Date().toISOString(),
            };
          }
        }
      }
    }
  } catch {
    // ignore
  }

  // Primary default demo company fallback only
  if (tenantId === DEFAULT_COMPANY_ID) {
    const found = INITIAL_GOODENOUGH_ASSETS.find(
      (a) =>
        a.id === assetId ||
        sanitizeDocId(a.id) === safeAssetId ||
        a.assetCode.toLowerCase() === assetId.toLowerCase()
    );
    if (found) {
      return {
        assetId: sanitizeDocId(found.id),
        tenantId,
        assetCode: found.assetCode,
        assetDescription: found.assetDescription,
        building: found.building,
        location: found.location || '',
        assetSystem: found.assetSystem,
        updatedAt: new Date().toISOString(),
      };
    }
  }

  return null;
}

function findLocalFallbackAlertForTenant(
  tenantId: string,
  assetId: string,
  assetCode?: string
): PublicAssetActiveTicketAlert | null {
  const safeAssetId = sanitizeDocId(assetId);
  const localAlerts = readLocalAssetAlerts(tenantId);
  if (localAlerts[safeAssetId]) {
    return localAlerts[safeAssetId];
  }

  // Check this tenant's own local public reports
  const localReports = loadLocalTenantPublicReports(tenantId);
  const openReport = localReports.find(
    (r) =>
      r.status !== 'closed' &&
      ((r.assetId && (r.assetId === assetId || sanitizeDocId(r.assetId) === safeAssetId)) ||
        (assetCode && r.assetCode && r.assetCode.toLowerCase() === assetCode.toLowerCase()))
  );
  if (openReport) {
    return {
      assetId: safeAssetId,
      tenantId,
      referenceNumber: openReport.referenceNumber,
      status: openReport.status === 'ongoing' ? 'ongoing' : 'active',
      category: openReport.category,
      summary: openReport.description.slice(0, 240),
      createdAt: openReport.createdAt,
      updatedAt: openReport.updatedAt,
    };
  }

  // Check this tenant's own local callouts cache
  try {
    if (typeof localStorage !== 'undefined') {
      const rawCallouts = localStorage.getItem(
        scopedStorageKey('jam_college_callouts_v1', tenantId)
      );
      const list: CalloutRecord[] = rawCallouts
        ? JSON.parse(rawCallouts)
        : tenantId === DEFAULT_COMPANY_ID
        ? INITIAL_GOODENOUGH_CALLOUTS
        : [];
      const openCallout = list.find(
        (c) =>
          c.status !== 'closed' &&
          !c.isResolved &&
          (c.assetId === assetId ||
            sanitizeDocId(c.assetId) === safeAssetId ||
            (assetCode && c.assetCode.toLowerCase() === assetCode.toLowerCase()))
      );
      if (openCallout) {
        return {
          assetId: safeAssetId,
          tenantId,
          referenceNumber: openCallout.referenceNumber,
          status: openCallout.status === 'ongoing' ? 'ongoing' : 'active',
          category: openCallout.tradeCategory || 'Reactive Maintenance',
          summary: openCallout.defectDescription.slice(0, 240),
          createdAt: openCallout.calloutDateTime,
          updatedAt: openCallout.updatedAt || openCallout.calloutDateTime,
        };
      }
    }
  } catch {
    // ignore
  }

  return null;
}

export async function resolvePublicPortalContext(
  route: PortalRouteParams
): Promise<ResolvedPublicPortalContext> {
  const rawKey = route.portal.trim();
  const normalizedSlug = normalizePortalSlug(rawKey);
  let resolvedTenantId: string | null = null;
  let resolvedCompanyNameFallback: string | null = null;
  let remoteBranding: TenantBrandingSettings | null = null;

  // 1. Resolve via exact /portal_slugs/{tenantSlug} lookup (zero enumeration)
  if (isValidPortalSlug(normalizedSlug)) {
    try {
      const slugSnap = await getDoc(doc(db, 'portal_slugs', normalizedSlug));
      if (slugSnap.exists()) {
        const lookup = slugSnap.data() as PortalSlugLookup;
        if (lookup.tenantId) {
          resolvedTenantId = sanitizeCompanyId(lookup.tenantId);
          if (lookup.companyName) resolvedCompanyNameFallback = lookup.companyName;
        }
      }
    } catch {
      // ignore and continue to direct lookup / local index
    }
  }

  // 2. Check local browser slug index (for immediate same-browser preview/offline)
  if (!resolvedTenantId && isValidPortalSlug(normalizedSlug)) {
    const localSlugIndex = readLocalSlugIndex();
    if (localSlugIndex[normalizedSlug]?.tenantId) {
      resolvedTenantId = sanitizeCompanyId(localSlugIndex[normalizedSlug].tenantId);
      if (localSlugIndex[normalizedSlug].companyName) {
        resolvedCompanyNameFallback = localSlugIndex[normalizedSlug].companyName;
      }
    }
  }

  // 2b. Scan locally cached tenant branding entries by matching tenantSlug
  if (!resolvedTenantId && isValidPortalSlug(normalizedSlug) && typeof localStorage !== 'undefined') {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(BRANDING_STORAGE_BASE)) continue;
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Partial<TenantBrandingSettings>;
        if (
          parsed &&
          typeof parsed.tenantSlug === 'string' &&
          normalizePortalSlug(parsed.tenantSlug) === normalizedSlug &&
          parsed.tenantId
        ) {
          resolvedTenantId = sanitizeCompanyId(parsed.tenantId);
          if (parsed.companyName) resolvedCompanyNameFallback = parsed.companyName;
          break;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  // 3. Support direct lookup via tenantId candidates (e.g. ?portal=goodenough, ?portal=co-acme-123, or ?portal=acme-123 -> co-acme-123)
  if (!resolvedTenantId && /^[a-zA-Z0-9_-]{2,64}$/.test(rawKey)) {
    const candidateIds = Array.from(
      new Set(
        [
          sanitizeCompanyId(rawKey),
          normalizedSlug ? sanitizeCompanyId(normalizedSlug) : '',
          normalizedSlug && !normalizedSlug.startsWith('co-')
            ? sanitizeCompanyId(`co-${normalizedSlug}`)
            : '',
        ].filter(Boolean)
      )
    );

    for (const candidateTenantId of candidateIds) {
      try {
        const directSnap = await getDoc(
          doc(db, 'tenants', candidateTenantId, 'settings', 'branding')
        );
        if (directSnap.exists()) {
          remoteBranding = directSnap.data() as TenantBrandingSettings;
          resolvedTenantId = candidateTenantId;
          break;
        }
      } catch {
        // ignore
      }

      // Same-browser fallback if branding was saved locally under this tenantId
      try {
        if (
          typeof localStorage !== 'undefined' &&
          localStorage.getItem(scopedStorageKey(BRANDING_STORAGE_BASE, candidateTenantId))
        ) {
          resolvedTenantId = candidateTenantId;
          break;
        }
      } catch {
        // ignore
      }

      // Signed-in same-browser fallback: check /companies/{candidateTenantId}
      if (auth.currentUser) {
        try {
          const companySnap = await getDoc(doc(db, 'companies', candidateTenantId));
          if (companySnap.exists()) {
            const cData = companySnap.data() as { name?: string };
            resolvedTenantId = candidateTenantId;
            if (cData?.name) resolvedCompanyNameFallback = cData.name;
            break;
          }
        } catch {
          // ignore
        }
      }
    }
  }

  // 4. Built-in fallback for primary default workspace slug aliases
  if (
    !resolvedTenantId &&
    (normalizedSlug === 'jam-college' ||
      normalizedSlug === 'goodenough-college' ||
      normalizedSlug === 'goodenough')
  ) {
    resolvedTenantId = DEFAULT_COMPANY_ID;
  }

  if (!resolvedTenantId) {
    return {
      branding: buildDefaultTenantBranding('unknown', 'Unknown Portal', []),
      resolvedAsset: null,
      activeTicketAlert: null,
      preFilledSite: route.site || '',
      preFilledLocation: route.loc || '',
      notFound: true,
    };
  }

  // 5. Load tenant branding from /tenants/{tenantId}/settings/branding
  let branding = remoteBranding;
  if (!branding) {
    try {
      const snap = await getDoc(doc(db, 'tenants', resolvedTenantId, 'settings', 'branding'));
      if (snap.exists()) {
        branding = snap.data() as TenantBrandingSettings;
      }
    } catch {
      // fallback to local
    }
  }

  if (!branding) {
    const defaultSites =
      resolvedTenantId === DEFAULT_COMPANY_ID
        ? Array.from(
            new Set(
              INITIAL_GOODENOUGH_ASSETS.map((a) => a.building).filter(
                (b) => b && b.toLowerCase() !== 'unassigned'
              )
            )
          ).sort((a, b) => a.localeCompare(b))
        : [];
    branding = loadLocalTenantBranding(
      resolvedTenantId,
      resolvedCompanyNameFallback ||
        (resolvedTenantId === DEFAULT_COMPANY_ID ? DEFAULT_COMPANY_NAME : resolvedTenantId),
      defaultSites
    );
  }

  // 6. If ?asset={assetId} is provided, resolve zero-PII public asset card + active ticket alert
  let resolvedAsset: PublicQrAssetCard | null = null;
  let activeTicketAlert: PublicAssetActiveTicketAlert | null = null;

  if (route.asset) {
    const safeAssetId = sanitizeDocId(route.asset);
    try {
      const [assetSnap, alertSnap] = await Promise.all([
        getDoc(doc(db, 'tenants', resolvedTenantId, 'public_assets', safeAssetId)),
        getDoc(doc(db, 'tenants', resolvedTenantId, 'public_asset_alerts', safeAssetId)),
      ]);
      if (assetSnap.exists()) {
        resolvedAsset = assetSnap.data() as PublicQrAssetCard;
      }
      if (alertSnap.exists()) {
        activeTicketAlert = alertSnap.data() as PublicAssetActiveTicketAlert;
      }
    } catch {
      // fallback to local below
    }

    if (!resolvedAsset) {
      resolvedAsset = findLocalFallbackAssetForTenant(resolvedTenantId, route.asset);
    }
    if (!activeTicketAlert) {
      activeTicketAlert = findLocalFallbackAlertForTenant(
        resolvedTenantId,
        resolvedAsset?.assetId || safeAssetId,
        resolvedAsset?.assetCode
      );
    }
  }

  const preFilledSite = resolvedAsset?.building || route.site || '';
  const preFilledLocation = resolvedAsset?.location || route.loc || '';

  return {
    branding,
    resolvedAsset,
    activeTicketAlert,
    preFilledSite,
    preFilledLocation,
    notFound: false,
  };
}

// =============================================================================
// Public Reactive Fault Report Submission & Admin Subscription
// =============================================================================

export function loadLocalTenantPublicReports(tenantId: string): PublicReactiveReport[] {
  const safeTenantId = sanitizeCompanyId(tenantId);
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(scopedStorageKey(PUBLIC_REPORTS_STORAGE_BASE, safeTenantId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalTenantPublicReports(tenantId: string, reports: PublicReactiveReport[]): void {
  const safeTenantId = sanitizeCompanyId(tenantId);
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      scopedStorageKey(PUBLIC_REPORTS_STORAGE_BASE, safeTenantId),
      JSON.stringify(reports.slice(0, 150))
    );
  } catch {
    // ignore storage quota errors
  }
}

function generateRxReferenceNumber(): string {
  let num = 1000 + Math.floor(Math.random() * 8999);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint16Array(1);
    crypto.getRandomValues(arr);
    num = 1000 + (arr[0] % 9000);
  }
  return `RX-${num}`;
}

export async function submitPublicReactiveReport(
  input: PublicReportSubmitInput
): Promise<{ report: PublicReactiveReport; syncedToCloud: boolean }> {
  const safeTenantId = sanitizeCompanyId(input.tenantId);
  const safeSlug = normalizePortalSlug(input.tenantSlug) || 'estates-portal';
  const rxRef = generateRxReferenceNumber();
  const reportId = sanitizeDocId(`${rxRef}-${Date.now().toString(36)}`);
  const nowIso = new Date().toISOString();

  const cleanSite = input.site.trim().slice(0, 128) || 'General Site';
  const cleanLocation = input.location.trim().slice(0, 256) || 'General Area';
  const cleanDesc = input.description.trim().slice(0, 2000);
  if (cleanDesc.length < 3) {
    throw new Error('Please enter a brief description of the issue.');
  }

  const cleanReporterName = input.reporterName?.trim().slice(0, 120) || '';
  const cleanReporterEmail = input.reporterEmail?.trim().slice(0, 200) || '';
  const cleanPhoto =
    input.photoThumbnail &&
    input.photoThumbnail.length <= 90000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(input.photoThumbnail)
      ? input.photoThumbnail
      : undefined;

  const report: PublicReactiveReport = {
    id: reportId,
    referenceNumber: rxRef,
    tenantId: safeTenantId,
    tenantSlug: safeSlug,
    site: cleanSite,
    location: cleanLocation,
    ...(input.assetId ? { assetId: sanitizeDocId(input.assetId) } : {}),
    ...(input.assetCode ? { assetCode: input.assetCode.trim().slice(0, 64) } : {}),
    ...(input.assetDescription
      ? { assetDescription: input.assetDescription.trim().slice(0, 300) }
      : {}),
    category: input.category,
    urgency: input.urgency,
    description: cleanDesc,
    ...(cleanReporterName ? { reporterName: cleanReporterName } : {}),
    ...(cleanReporterEmail ? { reporterEmail: cleanReporterEmail } : {}),
    ...(cleanPhoto ? { photoThumbnail: cleanPhoto } : {}),
    status: 'active',
    slaTargetLabel: getSlaTargetForUrgency(input.urgency),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Save locally immediately
  const existing = loadLocalTenantPublicReports(safeTenantId);
  saveLocalTenantPublicReports(safeTenantId, [report, ...existing]);

  if (report.assetId) {
    saveLocalAssetAlert(safeTenantId, report.assetId, {
      assetId: report.assetId,
      tenantId: safeTenantId,
      referenceNumber: report.referenceNumber,
      status: 'active',
      category: report.category,
      summary: report.description.slice(0, 240),
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  // Submit public_reports standalone so alert permissions never abort fault intake
  let syncedToCloud = false;
  try {
    await setDoc(doc(db, 'tenants', safeTenantId, 'public_reports', report.id), report);
    syncedToCloud = true;
    if (report.assetId) {
      void syncPublicAssetTicketAlert(
        safeTenantId,
        report.assetId,
        {
          assetId: report.assetId,
          tenantId: safeTenantId,
          referenceNumber: report.referenceNumber,
          status: 'active',
          category: report.category,
          summary: report.description.slice(0, 240),
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        true
      );
    }
  } catch (err) {
    console.warn('[TenantPortal] Cloud report sync deferred (saved locally):', err);
  }

  return { report, syncedToCloud };
}

export function subscribeTenantPublicReports(
  tenantId: string,
  onData: (reports: PublicReactiveReport[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const safeTenantId = sanitizeCompanyId(tenantId);
  const q = query(
    collection(db, 'tenants', safeTenantId, 'public_reports'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const cloudList: PublicReactiveReport[] = snapshot.docs.map(
        (d) => d.data() as PublicReactiveReport
      );
      cloudList.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      saveLocalTenantPublicReports(safeTenantId, cloudList);
      onData(cloudList);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function updateTenantPublicReportStatus(
  tenantId: string,
  report: PublicReactiveReport,
  nextStatus: 'active' | 'ongoing' | 'closed',
  options?: { convertedCalloutId?: string; syncToCloud?: boolean }
): Promise<PublicReactiveReport> {
  const safeTenantId = sanitizeCompanyId(tenantId);
  const nowIso = new Date().toISOString();
  const updated: PublicReactiveReport = {
    ...report,
    status: nextStatus,
    ...(options?.convertedCalloutId
      ? { convertedCalloutId: options.convertedCalloutId.slice(0, 128) }
      : {}),
    updatedAt: nowIso,
  };

  const local = loadLocalTenantPublicReports(safeTenantId);
  saveLocalTenantPublicReports(
    safeTenantId,
    local.map((r) => (r.id === report.id ? updated : r))
  );

  if (report.assetId) {
    if (nextStatus === 'closed') {
      await syncPublicAssetTicketAlert(safeTenantId, report.assetId, null, options?.syncToCloud !== false);
    } else {
      await syncPublicAssetTicketAlert(
        safeTenantId,
        report.assetId,
        {
          assetId: report.assetId,
          tenantId: safeTenantId,
          referenceNumber: report.referenceNumber,
          status: nextStatus,
          category: report.category,
          summary: report.description.slice(0, 240),
          createdAt: report.createdAt,
          updatedAt: nowIso,
        },
        options?.syncToCloud !== false
      );
    }
  }

  if (options?.syncToCloud !== false) {
    try {
      await setDoc(doc(db, 'tenants', safeTenantId, 'public_reports', report.id), updated);
    } catch (err) {
      if (!isFirestoreQuotaError(err)) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `tenants/${safeTenantId}/public_reports/${report.id}`
        );
      }
    }
  }

  return updated;
}

/**
 * Compresses a smartphone camera photo into a lightweight JPEG data URL (<= 85KB)
 * suitable for immediate preview and compact Firestore storage.
 */
export async function compressCameraPhotoToThumbnail(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const maxWidth = 640;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.72;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 85000 && quality > 0.25) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const PUBLIC_FAULT_CATEGORIES: PublicFaultCategory[] = [
  'HVAC',
  'Plumbing',
  'Electrical',
  'Fabric',
  'Fire/Safety',
  'Other',
];
