import { auth } from '../firebase';
import type { PlatformSnapshotResponse } from '../utils/superAdminHelpers';

const DEFAULT_SUPER_ADMIN_ENDPOINTS = {
  getPlatformSnapshot: 'https://superadmingetplatformsnapshot-dyqmh5r3oa-nw.a.run.app',
  resetUserPin: 'https://superadminresetuserpin-dyqmh5r3oa-nw.a.run.app',
  forceSignOutUser: 'https://superadminforcesignoutuser-dyqmh5r3oa-nw.a.run.app',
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

export async function fetchSuperAdminPlatformSnapshot(): Promise<PlatformSnapshotResponse> {
  const { getPlatformSnapshot } = getSuperAdminEndpoints();
  return postSuperAdminEndpoint<PlatformSnapshotResponse>(getPlatformSnapshot, {});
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
  return postSuperAdminEndpoint<ResetUserPinResponse>(resetUserPin, params);
}

export async function forceSignOutUserAsSuperAdmin(params: {
  uid: string;
  companyId?: string;
  memberName?: string;
  username?: string;
}): Promise<{ ok: boolean; uid: string }> {
  const { forceSignOutUser } = getSuperAdminEndpoints();
  return postSuperAdminEndpoint<{ ok: boolean; uid: string }>(forceSignOutUser, params);
}
