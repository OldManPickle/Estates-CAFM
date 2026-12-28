import type { PortalRouteParams } from '../types/tenantPortal';
import { normalizeCompanyCode } from './companyContext';

const ENGINEER_LAUNCH_PREF_KEY = 'estates_cafm_prefer_engineer_mobile_v1';

export const CONTRACTOR_TOKEN_REGEX = /^c_[a-zA-Z0-9]{16,48}$/;

export interface ContractorPortalRouteParams {
  token: string;
}

export interface EngineerRouteParams {
  enabled: boolean;
  companyCode?: string;
}

export function isValidContractorTokenFormat(token: string): boolean {
  return CONTRACTOR_TOKEN_REGEX.test((token || '').trim());
}

export function parsePortalRouteFromLocation(): PortalRouteParams | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const portal = (params.get('portal') || '').trim();
    if (!portal) return null;
    const site = (params.get('site') || '').trim() || undefined;
    const loc = (params.get('loc') || '').trim() || undefined;
    const asset = (params.get('asset') || '').trim() || undefined;
    return { portal, site, loc, asset };
  } catch {
    return null;
  }
}

export function parseContractorPortalRouteFromLocation(
  locationLike?: { pathname: string; search: string; hash?: string }
): ContractorPortalRouteParams | null {
  const loc =
    locationLike ||
    (typeof window !== 'undefined' ? window.location : null);
  if (!loc) return null;

  try {
    const params = new URLSearchParams(loc.search || '');
    const queryToken = (params.get('contractor') || '').trim();
    if (queryToken && isValidContractorTokenFormat(queryToken)) {
      return { token: queryToken };
    }
  } catch {
    // ignore malformed query strings
  }

  const pathMatch = (loc.pathname || '').match(/^\/contractor\/(c_[a-zA-Z0-9]{16,48})\/?$/);
  if (pathMatch?.[1]) {
    return { token: pathMatch[1] };
  }

  return null;
}

export function parseEngineerRouteFromLocation(): EngineerRouteParams | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('engineer');
    if (raw === null) return null;
    const trimmed = raw.trim();
    if (trimmed === '0' || trimmed.toLowerCase() === 'false') return null;
    const companyCode =
      trimmed && trimmed !== '1' && trimmed.toLowerCase() !== 'true'
        ? normalizeCompanyCode(trimmed)
        : undefined;
    return {
      enabled: true,
      ...(companyCode ? { companyCode } : {}),
    };
  } catch {
    return null;
  }
}

export function getEngineerLaunchPreference(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(ENGINEER_LAUNCH_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setEngineerLaunchPreference(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (enabled) {
      localStorage.setItem(ENGINEER_LAUNCH_PREF_KEY, 'true');
    } else {
      localStorage.removeItem(ENGINEER_LAUNCH_PREF_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function isRunningAsStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}
