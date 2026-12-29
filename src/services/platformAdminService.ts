import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type {
  PlatformAssetBlueprint,
  PlatformAuditLogEntry,
  PlatformBackgroundJob,
  PlatformBroadcast,
  PlatformGlobalSettings,
  PlatformPpmTemplate,
  PlatformRoleTemplate,
} from '../types';
import { DEFAULT_COMPANY_ID } from '../utils/companyContext';
import {
  DEFAULT_ASSET_BLUEPRINTS,
  DEFAULT_GLOBAL_SETTINGS,
  DEFAULT_MASTER_PPM_TEMPLATES,
  DEFAULT_ROLE_TEMPLATES,
  type StagedImportRow,
} from '../utils/platformAdminHelpers';
import {
  DEFAULT_COLLECTION_TTL_MS,
  fetchWithCache,
  invalidateCacheKey,
  makePlatformCacheKey,
  REFERENCE_COLLECTION_TTL_MS,
} from '../utils/clientDataCache';

function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

// ============================================================================
// Reusable Mandatory Platform Admin Audit Helper
// ============================================================================
export interface LogAdminActionInput {
  actorId?: string;
  actorEmail?: string;
  actorName?: string;
  impersonatedUserId?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  tenantId?: string | null;
  tenantName?: string | null;
  metadata?: Record<string, unknown>;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  severity?: 'info' | 'warning' | 'critical';
  timestamp?: string;
}

export async function logAdminAction(
  input: LogAdminActionInput
): Promise<PlatformAuditLogEntry | null> {
  const currentUser = auth.currentUser;
  const actorId = input.actorId || currentUser?.uid;
  if (!actorId) return null;

  const id = makeSafeId('pal');
  const entry: PlatformAuditLogEntry = {
    id,
    actorId,
    actorEmail: input.actorEmail || currentUser?.email || undefined,
    actorName: input.actorName || currentUser?.displayName || currentUser?.email || 'Platform Super Admin',
    impersonatedUserId: input.impersonatedUserId ?? null,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    tenantId: input.tenantId ?? null,
    tenantName: input.tenantName ?? null,
    metadata: input.metadata || {},
    before: input.before ?? null,
    after: input.after ?? null,
    severity: input.severity || 'info',
    timestamp: input.timestamp || new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'platform_audit_logs', id), entry);
    invalidateCacheKey(makePlatformCacheKey('audit_logs'));
    return entry;
  } catch (err) {
    console.warn('[logAdminAction] Could not persist audit log entry:', err);
    return null;
  }
}

export async function fetchPlatformAuditLogs(
  maxCount = 100,
  options?: { forceRefresh?: boolean }
): Promise<PlatformAuditLogEntry[]> {
  const safeLimit = Math.max(25, Math.min(250, maxCount));
  return fetchWithCache(
    `${makePlatformCacheKey('audit_logs')}:${safeLimit}`,
    async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'platform_audit_logs'), orderBy('timestamp', 'desc'), limit(safeLimit))
        );
        return snap.docs.map((d) => d.data() as PlatformAuditLogEntry);
      } catch {
        const snap = await getDocs(query(collection(db, 'platform_audit_logs'), limit(safeLimit)));
        return snap.docs
          .map((d) => d.data() as PlatformAuditLogEntry)
          .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
          .slice(0, safeLimit);
      }
    },
    { ttlMs: DEFAULT_COLLECTION_TTL_MS, forceRefresh: options?.forceRefresh }
  );
}

// ============================================================================
// Module 2: Global Role Permission Templates
// ============================================================================
export async function fetchPlatformRoleTemplates(options?: {
  forceRefresh?: boolean;
}): Promise<PlatformRoleTemplate[]> {
  return fetchWithCache(
    makePlatformCacheKey('role_templates'),
    async () => {
      const snap = await getDocs(query(collection(db, 'platform_role_templates'), limit(25)));
      if (snap.empty) {
        return DEFAULT_ROLE_TEMPLATES;
      }
      const byId = new Map<string, PlatformRoleTemplate>();
      DEFAULT_ROLE_TEMPLATES.forEach((tpl) => byId.set(tpl.id, tpl));
      snap.docs.forEach((d) => {
        const data = d.data() as PlatformRoleTemplate;
        if (data?.id) byId.set(data.id, data);
      });
      return ['company_admin', 'manager', 'engineer', 'standard']
        .map((id) => byId.get(id))
        .filter((v): v is PlatformRoleTemplate => Boolean(v));
    },
    { ttlMs: REFERENCE_COLLECTION_TTL_MS, forceRefresh: options?.forceRefresh }
  );
}

export async function savePlatformRoleTemplate(
  template: PlatformRoleTemplate,
  previous?: PlatformRoleTemplate | null
): Promise<PlatformRoleTemplate> {
  const updated: PlatformRoleTemplate = {
    ...template,
    updatedAt: new Date().toISOString(),
    updatedBy: auth.currentUser?.email || 'Platform Super Admin',
  };
  await setDoc(doc(db, 'platform_role_templates', updated.id), updated);
  invalidateCacheKey(makePlatformCacheKey('role_templates'));
  await logAdminAction({
    action: 'UPDATE_ROLE_TEMPLATE',
    targetType: 'role_template',
    targetId: updated.id,
    severity: 'warning',
    before: previous ? (previous.permissions as unknown as Record<string, unknown>) : null,
    after: updated.permissions as unknown as Record<string, unknown>,
    metadata: { displayName: updated.displayName, internalRole: updated.internalRole },
  });
  return updated;
}

// ============================================================================
// Module 4: Master PPM & Compliance Libraries + Asset Category Blueprints
// ============================================================================
export async function fetchMasterPpmTemplates(options?: {
  forceRefresh?: boolean;
}): Promise<PlatformPpmTemplate[]> {
  return fetchWithCache(
    makePlatformCacheKey('ppm_templates'),
    async () => {
      const snap = await getDocs(query(collection(db, 'platform_ppm_templates'), limit(150)));
      if (snap.empty) {
        return DEFAULT_MASTER_PPM_TEMPLATES;
      }
      return snap.docs
        .map((d) => d.data() as PlatformPpmTemplate)
        .sort((a, b) => a.code.localeCompare(b.code));
    },
    { ttlMs: REFERENCE_COLLECTION_TTL_MS, forceRefresh: options?.forceRefresh }
  );
}

export async function saveMasterPpmTemplate(
  template: PlatformPpmTemplate,
  options?: { isNew?: boolean; publishNotice?: boolean; noticeSummary?: string; previous?: PlatformPpmTemplate | null }
): Promise<PlatformPpmTemplate> {
  const nowIso = new Date().toISOString();
  const id = template.id || makeSafeId('tpl');
  const next: PlatformPpmTemplate = {
    ...template,
    id,
    createdAt: template.createdAt || nowIso,
    updatedAt: nowIso,
    updatedBy: auth.currentUser?.email || 'Platform Super Admin',
    updateNoticePublishedAt: options?.publishNotice
      ? nowIso
      : template.updateNoticePublishedAt ?? null,
    updateNoticeSummary: options?.publishNotice
      ? options.noticeSummary?.trim() || `Version ${template.version} is now available to clone.`
      : template.updateNoticeSummary ?? null,
  };
  await setDoc(doc(db, 'platform_ppm_templates', id), next);
  await logAdminAction({
    action: options?.isNew ? 'CREATE_MASTER_PPM_TEMPLATE' : 'UPDATE_MASTER_PPM_TEMPLATE',
    targetType: 'ppm_template',
    targetId: id,
    severity: options?.publishNotice ? 'warning' : 'info',
    before: options?.previous ? { version: options.previous.version, title: options.previous.title } : null,
    after: {
      version: next.version,
      title: next.title,
      publishedNotice: Boolean(options?.publishNotice),
    },
    metadata: { code: next.code, frequency: next.frequency },
  });
  return next;
}

export async function deleteMasterPpmTemplate(template: PlatformPpmTemplate): Promise<void> {
  await deleteDoc(doc(db, 'platform_ppm_templates', template.id));
  await logAdminAction({
    action: 'DELETE_MASTER_PPM_TEMPLATE',
    targetType: 'ppm_template',
    targetId: template.id,
    severity: 'warning',
    before: { code: template.code, title: template.title, version: template.version },
    after: null,
  });
}

export async function fetchAssetBlueprints(options?: {
  forceRefresh?: boolean;
}): Promise<PlatformAssetBlueprint[]> {
  return fetchWithCache(
    makePlatformCacheKey('asset_blueprints'),
    async () => {
      const snap = await getDocs(query(collection(db, 'platform_asset_blueprints'), limit(150)));
      if (snap.empty) {
        return DEFAULT_ASSET_BLUEPRINTS;
      }
      return snap.docs
        .map((d) => d.data() as PlatformAssetBlueprint)
        .sort((a, b) => a.categoryCode.localeCompare(b.categoryCode));
    },
    { ttlMs: REFERENCE_COLLECTION_TTL_MS, forceRefresh: options?.forceRefresh }
  );
}

export async function saveAssetBlueprint(
  blueprint: PlatformAssetBlueprint,
  previous?: PlatformAssetBlueprint | null
): Promise<PlatformAssetBlueprint> {
  const nowIso = new Date().toISOString();
  const id = blueprint.id || makeSafeId('bp');
  const next: PlatformAssetBlueprint = {
    ...blueprint,
    id,
    updatedAt: nowIso,
    updatedBy: auth.currentUser?.email || 'Platform Super Admin',
  };
  await setDoc(doc(db, 'platform_asset_blueprints', id), next);
  invalidateCacheKey(makePlatformCacheKey('asset_blueprints'));
  await logAdminAction({
    action: previous ? 'UPDATE_ASSET_BLUEPRINT' : 'CREATE_ASSET_BLUEPRINT',
    targetType: 'asset_blueprint',
    targetId: id,
    before: previous
      ? { name: previous.name, expectedLifespanYears: previous.expectedLifespanYears }
      : null,
    after: {
      name: next.name,
      categoryCode: next.categoryCode,
      expectedLifespanYears: next.expectedLifespanYears,
      fieldCount: next.customFields.length,
    },
  });
  return next;
}

export async function deleteAssetBlueprint(blueprint: PlatformAssetBlueprint): Promise<void> {
  await deleteDoc(doc(db, 'platform_asset_blueprints', blueprint.id));
  invalidateCacheKey(makePlatformCacheKey('asset_blueprints'));
  await logAdminAction({
    action: 'DELETE_ASSET_BLUEPRINT',
    targetType: 'asset_blueprint',
    targetId: blueprint.id,
    severity: 'warning',
    before: { name: blueprint.name, categoryCode: blueprint.categoryCode },
    after: null,
  });
}

// ============================================================================
// Module 5: Safe Bulk Staging Import Commit & Background Jobs
// ============================================================================
export async function commitStagedImportToTenant(params: {
  companyId: string;
  companyName: string;
  rows: StagedImportRow[];
}): Promise<{ committedCount: number }> {
  const validRows = params.rows.filter((r) => r.valid);
  if (validRows.length === 0) {
    throw new Error('No valid rows to commit.');
  }

  const nowIso = new Date().toISOString();
  const colRef =
    params.companyId === DEFAULT_COMPANY_ID
      ? collection(db, 'assets')
      : collection(db, 'companies', params.companyId, 'assets');

  // Batch in chunks of 350 to stay safely within Firestore's 500-op batch limit
  for (let i = 0; i < validRows.length; i += 350) {
    const chunk = validRows.slice(i, i + 350);
    const batch = writeBatch(db);
    chunk.forEach((row) => {
      const safeId = `imp_${row.assetCode.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 48)}_${Date.now().toString(36).slice(-4)}`;
      batch.set(doc(colRef, safeId), {
        id: safeId,
        assetCode: row.assetCode,
        assetDescription: row.assetDescription,
        building: row.building,
        location: row.location,
        assetSystem: row.assetSystem,
        assetStatus: 'Active',
        ppmFrequency: row.ppmFrequency || 'Annual',
        sfg20Code: row.sfg20Code || '',
        sfg20Tier: 'Mandatory',
        bsriaRisk: 'Medium',
        updatedAt: nowIso,
        updatedBy: auth.currentUser?.email || 'Platform Super Admin',
        orgId: params.companyId,
      });
    });
    await batch.commit();
  }

  await logAdminAction({
    action: 'COMMIT_STAGED_IMPORT',
    targetType: 'tenant_import',
    targetId: params.companyId,
    tenantId: params.companyId,
    tenantName: params.companyName,
    severity: 'warning',
    metadata: { committedCount: validRows.length },
  });

  return { committedCount: validRows.length };
}

export async function fetchBackgroundJobs(options?: {
  forceRefresh?: boolean;
}): Promise<PlatformBackgroundJob[]> {
  return fetchWithCache(
    makePlatformCacheKey('background_jobs'),
    async () => {
      const snap = await getDocs(query(collection(db, 'platform_background_jobs'), limit(100)));
      return snap.docs
        .map((d) => d.data() as PlatformBackgroundJob)
        .sort((a, b) => (b.lastAttemptAt || b.createdAt || '').localeCompare(a.lastAttemptAt || a.createdAt || ''));
    },
    { ttlMs: DEFAULT_COLLECTION_TTL_MS, forceRefresh: options?.forceRefresh }
  );
}

// ============================================================================
// Module 6: System Broadcast Banners & Global Platform Settings / Maintenance Mode
// ============================================================================
export async function fetchPlatformBroadcasts(options?: {
  forceRefresh?: boolean;
}): Promise<PlatformBroadcast[]> {
  return fetchWithCache(
    makePlatformCacheKey('broadcasts'),
    async () => {
      const snap = await getDocs(query(collection(db, 'platform_broadcasts'), limit(50)));
      return snap.docs
        .map((d) => d.data() as PlatformBroadcast)
        .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
    },
    { ttlMs: DEFAULT_COLLECTION_TTL_MS, forceRefresh: options?.forceRefresh }
  );
}

export async function savePlatformBroadcast(
  broadcast: PlatformBroadcast,
  isNew = false
): Promise<PlatformBroadcast> {
  const nowIso = new Date().toISOString();
  const id = broadcast.id || makeSafeId('bcast');
  const next: PlatformBroadcast = {
    ...broadcast,
    id,
    createdAt: broadcast.createdAt || nowIso,
    updatedAt: nowIso,
    createdBy: broadcast.createdBy || auth.currentUser?.email || 'Platform Super Admin',
  };
  await setDoc(doc(db, 'platform_broadcasts', id), next);
  invalidateCacheKey(makePlatformCacheKey('broadcasts'));
  await logAdminAction({
    action: isNew ? 'CREATE_BROADCAST_BANNER' : 'UPDATE_BROADCAST_BANNER',
    targetType: 'broadcast',
    targetId: id,
    tenantId: next.targetType === 'specific_tenant' ? next.targetTenantId ?? null : null,
    tenantName: next.targetType === 'specific_tenant' ? next.targetTenantName ?? null : null,
    severity: next.severity === 'critical' ? 'critical' : 'info',
    after: {
      title: next.title,
      severity: next.severity,
      targetType: next.targetType,
      isActive: next.isActive,
    },
  });
  return next;
}

export async function deletePlatformBroadcast(broadcast: PlatformBroadcast): Promise<void> {
  await deleteDoc(doc(db, 'platform_broadcasts', broadcast.id));
  await logAdminAction({
    action: 'DELETE_BROADCAST_BANNER',
    targetType: 'broadcast',
    targetId: broadcast.id,
    before: { title: broadcast.title, targetType: broadcast.targetType },
    after: null,
  });
}

export async function fetchPlatformGlobalSettings(): Promise<PlatformGlobalSettings> {
  const snap = await getDoc(doc(db, 'platform_settings', 'global'));
  if (!snap.exists()) return DEFAULT_GLOBAL_SETTINGS;
  const data = snap.data() as Partial<PlatformGlobalSettings>;
  return {
    ...DEFAULT_GLOBAL_SETTINGS,
    ...data,
    id: 'global',
    featureFlags: {
      ...DEFAULT_GLOBAL_SETTINGS.featureFlags,
      ...(data.featureFlags || {}),
    },
  };
}

export async function savePlatformGlobalSettings(
  nextSettings: PlatformGlobalSettings,
  previous?: PlatformGlobalSettings | null
): Promise<PlatformGlobalSettings> {
  const updated: PlatformGlobalSettings = {
    ...nextSettings,
    id: 'global',
    updatedAt: new Date().toISOString(),
    updatedBy: auth.currentUser?.email || 'Platform Super Admin',
  };
  await setDoc(doc(db, 'platform_settings', 'global'), updated);
  await logAdminAction({
    action:
      previous && previous.maintenanceMode !== updated.maintenanceMode
        ? updated.maintenanceMode
          ? 'ENABLE_MAINTENANCE_MODE'
          : 'DISABLE_MAINTENANCE_MODE'
        : 'UPDATE_PLATFORM_SETTINGS',
    targetType: 'platform_settings',
    targetId: 'global',
    severity: updated.maintenanceMode ? 'critical' : 'warning',
    before: previous
      ? { maintenanceMode: previous.maintenanceMode, featureFlags: previous.featureFlags }
      : null,
    after: { maintenanceMode: updated.maintenanceMode, featureFlags: updated.featureFlags },
  });
  return updated;
}

// ============================================================================
// Lightweight Live Subscriptions for Tenant App (Broadcasts & Maintenance Mode)
// ============================================================================
export function subscribePlatformBroadcasts(
  onData: (broadcasts: PlatformBroadcast[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'platform_broadcasts'),
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as PlatformBroadcast)
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      onData(items);
    },
    () => {
      onData([]);
    }
  );
}

export function subscribePlatformGlobalSettings(
  onData: (settings: PlatformGlobalSettings) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'platform_settings', 'global'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_GLOBAL_SETTINGS);
        return;
      }
      const data = snap.data() as Partial<PlatformGlobalSettings>;
      onData({
        ...DEFAULT_GLOBAL_SETTINGS,
        ...data,
        id: 'global',
        featureFlags: {
          ...DEFAULT_GLOBAL_SETTINGS.featureFlags,
          ...(data.featureFlags || {}),
        },
      });
    },
    () => {
      onData(DEFAULT_GLOBAL_SETTINGS);
    }
  );
}

// Silence unused import warning if limit is kept for future pagination
void limit;
