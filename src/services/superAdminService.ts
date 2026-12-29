import { auth } from '../firebase';
import type { TenantFeatureFlags, TenantPlanTier } from '../types';
import type { PlatformSnapshotResponse } from '../utils/superAdminHelpers';
import {
  fetchWithCache,
  getCachedData,
  invalidateCacheKey,
  makePlatformCacheKey,
  PLATFORM_SNAPSHOT_TTL_MS,
} from '../utils/clientDataCache';

const PLATFORM_SNAPSHOT_CACHE_KEY = makePlatformCacheKey('snapshot');

const DEFAULT_SUPER_ADMIN_ENDPOINTS = {
  getPlatformSnapshot: 'https://superadmingetplatformsnapshot-dyqmh5r3oa-nw.a.run.app',
  resetUserPin: 'https://superadminresetuserpin-dyqmh5r3oa-nw.a.run.app',
  forceSignOutUser: 'https://superadminforcesignoutuser-dyqmh5r3oa-nw.a.run.app',
  platformAction: 'https://superadminplatformaction-dyqmh5r3oa-nw.a.run.app',
} as const;

function readEnv(key: string): string | undefined {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
  const val = metaEnv?.[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : undefined;
}

export function getSuperAdminEndpoints() {
  return {
    getPlatformSnapshot:
      readEnv('VITE_SUPER_ADMIN_SNAPSHOT_URL') || DEFAULT_SUPER_ADMIN_ENDPOINTS.getPlatformSnapshot,
    resetUserPin:
      readEnv('VITE_SUPER_ADMIN_RESET_PIN_URL') || DEFAULT_SUPER_ADMIN_ENDPOINTS.resetUserPin,
    forceSignOutUser:
      readEnv('VITE_SUPER_ADMIN_FORCE_SIGNOUT_URL') ||
      DEFAULT_SUPER_ADMIN_ENDPOINTS.forceSignOutUser,
    platformAction:
      readEnv('VITE_SUPER_ADMIN_PLATFORM_ACTION_URL') ||
      DEFAULT_SUPER_ADMIN_ENDPOINTS.platformAction,
  };
}

async function postSuperAdminEndpoint<T>(
  url: string,
  payload: Record<string, unknown> = {}
): Promise<T> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Sign in as the Platform Super Administrator to access this control.');
  }

  const idToken = await currentUser.getIdToken();
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data?.error || `Super Admin API failed (HTTP ${response.status}).`);
  }
  return data;
}

export function getCachedSuperAdminPlatformSnapshot(): PlatformSnapshotResponse | null {
  return getCachedData<PlatformSnapshotResponse>(PLATFORM_SNAPSHOT_CACHE_KEY)?.data ?? null;
}

export async function fetchSuperAdminPlatformSnapshot(options?: {
  forceRefresh?: boolean;
}): Promise<PlatformSnapshotResponse> {
  const { getPlatformSnapshot } = getSuperAdminEndpoints();
  return fetchWithCache(
    PLATFORM_SNAPSHOT_CACHE_KEY,
    () => postSuperAdminEndpoint<PlatformSnapshotResponse>(getPlatformSnapshot, {}),
    {
      ttlMs: PLATFORM_SNAPSHOT_TTL_MS,
      forceRefresh: options?.forceRefresh,
    }
  );
}

export interface ResetUserPinResponse {
  ok: boolean;
  uid: string;
  companyId: string;
  companyName: string;
  companyCode: string;
  memberId: string;
  memberName: string;
  username: string;
  forcedSignOut: boolean;
}

export async function resetUserPinAsSuperAdmin(params: {
  companyId: string;
  memberId: string;
  newPin: string;
}): Promise<ResetUserPinResponse> {
  const { resetUserPin } = getSuperAdminEndpoints();
  const res = await postSuperAdminEndpoint<ResetUserPinResponse>(resetUserPin, params);
  invalidateCacheKey(PLATFORM_SNAPSHOT_CACHE_KEY);
  return res;
}

export async function forceSignOutUserAsSuperAdmin(params: {
  uid: string;
  companyId?: string;
  memberName?: string;
  username?: string;
}): Promise<{ ok: boolean; uid: string }> {
  const { forceSignOutUser } = getSuperAdminEndpoints();
  const res = await postSuperAdminEndpoint<{ ok: boolean; uid: string }>(forceSignOutUser, params);
  invalidateCacheKey(PLATFORM_SNAPSHOT_CACHE_KEY);
  return res;
}

export async function invokeSuperAdminPlatformAction<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<T> {
  const { platformAction } = getSuperAdminEndpoints();
  const res = await postSuperAdminEndpoint<T>(platformAction, { action, ...payload });
  invalidateCacheKey(PLATFORM_SNAPSHOT_CACHE_KEY);
  return res;
}

export async function updateTenantStatusAsSuperAdmin(params: {
  companyId: string;
  status: 'active' | 'suspended';
  reason: string;
}) {
  return invokeSuperAdminPlatformAction<{ ok: boolean; companyId: string; status: string }>(
    'update_tenant_status',
    params
  );
}

export async function extendTenantTrialAsSuperAdmin(params: {
  companyId: string;
  trialEndsAt: string | null;
  planTier?: TenantPlanTier;
}) {
  return invokeSuperAdminPlatformAction<{ ok: boolean; companyId: string; trialEndsAt: string | null }>(
    'extend_tenant_trial',
    params
  );
}

export async function updateTenantFeatureFlagsAsSuperAdmin(params: {
  companyId: string;
  featureFlags: TenantFeatureFlags;
}) {
  return invokeSuperAdminPlatformAction<{ ok: boolean; companyId: string; featureFlags: TenantFeatureFlags }>(
    'update_tenant_feature_flags',
    params
  );
}

export async function updateGraceCapacityAsSuperAdmin(params: {
  companyId: string;
  graceSeatOverride: number | null;
  graceSeatOverrideExpiresAt: string | null;
}) {
  return invokeSuperAdminPlatformAction<{ ok: boolean; companyId: string }>(
    'update_grace_capacity',
    params
  );
}

export async function updateTenantPlanTierAsSuperAdmin(params: {
  companyId: string;
  planTier: TenantPlanTier;
}) {
  return invokeSuperAdminPlatformAction<{ ok: boolean; companyId: string; planTier: TenantPlanTier }>(
    'update_tenant_plan_tier',
    params
  );
}

export async function toggleUserStatusAsSuperAdmin(params: {
  companyId: string;
  memberId: string;
  status: 'active' | 'suspended';
}) {
  return invokeSuperAdminPlatformAction<{ ok: boolean; companyId: string; memberId: string; status: string }>(
    'toggle_user_status',
    params
  );
}

export async function generateUserResetLinkAsSuperAdmin(params: {
  companyId: string;
  memberId: string;
}) {
  return invokeSuperAdminPlatformAction<{
    ok: boolean;
    email: string | null;
    resetLink: string | null;
    deliveryNote: string;
    companyCode: string;
    portalUrl: string;
  }>('generate_user_reset_link', params);
}

export async function resyncTenantBillingAsSuperAdmin(companyId: string) {
  return invokeSuperAdminPlatformAction<{ ok: boolean; synced: boolean; message: string }>(
    'resync_tenant_billing',
    { companyId }
  );
}

export async function retryBackgroundJobAsSuperAdmin(jobId: string) {
  return invokeSuperAdminPlatformAction<{ ok: boolean; jobId: string; status: string; attempts: number }>(
    'retry_background_job',
    { jobId }
  );
}

export async function exportTenantDataAsSuperAdmin(companyId: string) {
  return invokeSuperAdminPlatformAction<{
    ok: boolean;
    exportedAt: string;
    company: Record<string, unknown>;
    collections: Record<string, unknown[]>;
  }>('export_tenant_data', { companyId });
}

export async function deleteTenantDataAsSuperAdmin(params: {
  companyId: string;
  confirmCompanyName: string;
}) {
  return invokeSuperAdminPlatformAction<{
    ok: boolean;
    companyId: string;
    deletedDocsCount: number;
    revokedMemberships: number;
  }>('delete_tenant_data', params);
}

export async function logImpersonationAsSuperAdmin(params: {
  phase: 'start' | 'end';
  companyId: string;
  companyName: string;
  impersonatedUserId?: string | null;
  impersonatedUserName?: string | null;
}) {
  return invokeSuperAdminPlatformAction<{ ok: boolean }>('log_impersonation', params);
}
