import {
  deleteAssetGroupAliasFromCloud,
  deleteAssetGroupFromCloud,
  fetchAssetGroupAliasesFromCloud,
  fetchAssetGroupsFromCloud,
  isFirestoreQuotaError,
  isQuotaCooldownActive,
  markQuotaExceededNow,
  saveAssetGroupAliasToCloud,
  saveAssetGroupToCloud,
} from '../firebase';
import type { AssetNameAliasRule, ExplicitAssetGroup } from '../types';
import { getActiveCompanyId, sanitizeCompanyId, scopedStorageKey } from '../utils/companyContext';

const ASSET_GROUPS_STORAGE_KEY_BASE = 'estates_cafm_asset_groups_v1';
const ASSET_GROUP_ALIASES_STORAGE_KEY_BASE = 'estates_cafm_asset_group_aliases_v1';

export function loadLocalExplicitAssetGroups(companyId?: string): ExplicitAssetGroup[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    const raw = localStorage.getItem(scopedStorageKey(ASSET_GROUPS_STORAGE_KEY_BASE, cid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExplicitAssetGroup[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalExplicitAssetGroups(
  groups: ExplicitAssetGroup[],
  companyId?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    localStorage.setItem(
      scopedStorageKey(ASSET_GROUPS_STORAGE_KEY_BASE, cid),
      JSON.stringify(groups)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalAssetGroupAliases(companyId?: string): AssetNameAliasRule[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    const raw = localStorage.getItem(scopedStorageKey(ASSET_GROUP_ALIASES_STORAGE_KEY_BASE, cid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AssetNameAliasRule[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalAssetGroupAliases(
  rules: AssetNameAliasRule[],
  companyId?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    localStorage.setItem(
      scopedStorageKey(ASSET_GROUP_ALIASES_STORAGE_KEY_BASE, cid),
      JSON.stringify(rules)
    );
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchAllCompanyAssetGroupsAndAliases(companyId?: string): Promise<{
  explicitGroups: ExplicitAssetGroup[];
  aliasRules: AssetNameAliasRule[];
}> {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  const localGroups = loadLocalExplicitAssetGroups(cid);
  const localAliases = loadLocalAssetGroupAliases(cid);

  if (isQuotaCooldownActive()) {
    return { explicitGroups: localGroups, aliasRules: localAliases };
  }

  try {
    const [cloudGroups, cloudAliases] = await Promise.all([
      fetchAssetGroupsFromCloud(cid),
      fetchAssetGroupAliasesFromCloud(cid),
    ]);
    saveLocalExplicitAssetGroups(cloudGroups, cid);
    saveLocalAssetGroupAliases(cloudAliases, cid);
    return { explicitGroups: cloudGroups, aliasRules: cloudAliases };
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markQuotaExceededNow();
    }
    return { explicitGroups: localGroups, aliasRules: localAliases };
  }
}

export async function persistExplicitAssetGroup(
  group: ExplicitAssetGroup,
  allCurrent: ExplicitAssetGroup[],
  opts: { isDemoMode?: boolean; companyId?: string } = {}
): Promise<ExplicitAssetGroup[]> {
  const cid = sanitizeCompanyId(opts.companyId || group.orgId || getActiveCompanyId());
  const nextGroup: ExplicitAssetGroup = {
    ...group,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  const exists = allCurrent.some((g) => g.id === nextGroup.id);
  const updated = exists
    ? allCurrent.map((g) => (g.id === nextGroup.id ? nextGroup : g))
    : [nextGroup, ...allCurrent];

  if (!opts.isDemoMode) {
    saveLocalExplicitAssetGroups(updated, cid);
    if (!isQuotaCooldownActive()) {
      try {
        await saveAssetGroupToCloud(nextGroup, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
      }
    }
  }
  return updated;
}

export async function removeExplicitAssetGroup(
  groupId: string,
  allCurrent: ExplicitAssetGroup[],
  opts: { isDemoMode?: boolean; companyId?: string } = {}
): Promise<ExplicitAssetGroup[]> {
  const cid = sanitizeCompanyId(opts.companyId || getActiveCompanyId());
  const updated = allCurrent.filter((g) => g.id !== groupId);

  if (!opts.isDemoMode) {
    saveLocalExplicitAssetGroups(updated, cid);
    if (!isQuotaCooldownActive()) {
      try {
        await deleteAssetGroupFromCloud(groupId, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
      }
    }
  }
  return updated;
}

export async function persistAssetGroupAliasRule(
  rule: AssetNameAliasRule,
  allCurrent: AssetNameAliasRule[],
  opts: { isDemoMode?: boolean; companyId?: string } = {}
): Promise<AssetNameAliasRule[]> {
  const cid = sanitizeCompanyId(opts.companyId || rule.orgId || getActiveCompanyId());
  const nextRule: AssetNameAliasRule = {
    ...rule,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  const exists = allCurrent.some((r) => r.id === nextRule.id);
  const updated = exists
    ? allCurrent.map((r) => (r.id === nextRule.id ? nextRule : r))
    : [nextRule, ...allCurrent];

  if (!opts.isDemoMode) {
    saveLocalAssetGroupAliases(updated, cid);
    if (!isQuotaCooldownActive()) {
      try {
        await saveAssetGroupAliasToCloud(nextRule, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
      }
    }
  }
  return updated;
}

export async function removeAssetGroupAliasRule(
  ruleId: string,
  allCurrent: AssetNameAliasRule[],
  opts: { isDemoMode?: boolean; companyId?: string } = {}
): Promise<AssetNameAliasRule[]> {
  const cid = sanitizeCompanyId(opts.companyId || getActiveCompanyId());
  const updated = allCurrent.filter((r) => r.id !== ruleId);

  if (!opts.isDemoMode) {
    saveLocalAssetGroupAliases(updated, cid);
    if (!isQuotaCooldownActive()) {
      try {
        await deleteAssetGroupAliasFromCloud(ruleId, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
      }
    }
  }
  return updated;
}
