import type {
  AssetGroupAutoMatchRules,
  AssetGroupKind,
  AssetItem,
  AssetNameAliasRule,
  AssetPpmRegime,
  AssetRegisterGroupByMode,
  CalloutRecord,
  ComplianceDocument,
  ExplicitAssetGroup,
  PurchaseOrderRecord,
  SFG20Tier,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import type { RelationalDataset } from './relationalGraph';
import { getDaysUntilExpiry, getDocumentExpiryStatus } from '../services/documentVaultService';
import { getSystemVisualMeta } from './visualSystemIcons';

export interface GroupedAssetPoLink {
  id: string;
  poNumber: string;
  title: string;
  grossAmount: number;
  status: PurchaseOrderRecord['status'];
}

export interface GroupedAssetWorstExceptions {
  soonestCertExpiry: {
    docId: string;
    title: string;
    expiryDate: string;
    daysUntilExpiry: number;
    status: 'expired' | 'expiring_soon' | 'valid';
  } | null;
  overdueRedPinkCount: number;
  oldestOverdueTask: {
    assetId: string;
    assetCode: string;
    taskName: string;
    sfg20Tier: SFG20Tier;
    nextDueDate: string;
    daysOverdue: number;
  } | null;
  openRemedialsCount: number;
  timelineClashCount: number;
  worstSeverity: 'ok' | 'warning' | 'critical';
}

export interface AssetGroupRollupCard {
  id: string;
  groupKind: AssetGroupKind;
  name: string;
  code: string;
  building: string;
  location: string;
  assetSystem: string;
  normalizedKey: string;
  /** Original explicit group record if backed by asset_groups */
  explicitGroup?: ExplicitAssetGroup;
  /** Virtual parent AssetItem if backed by legacy parentGroupId */
  parentAsset?: AssetItem;
  autoMatchRules?: AssetGroupAutoMatchRules;
  autoMatchedAssetIds: string[];
  /** Serial-level intact member records */
  memberAssets: AssetItem[];
  totalUnits: number;
  ytdSpendGross: number;
  lifetimeSpendGross: number;
  linkedPos: GroupedAssetPoLink[];
  exceptions: GroupedAssetWorstExceptions;
  /** Distinct raw variant names grouped inside this set (useful for showing merged aliases) */
  variantLabels: string[];
}

export interface TypoAliasSuggestion {
  id: string;
  canonicalName: string;
  variantName: string;
  building?: string;
  canonicalCount: number;
  variantCount: number;
  editDistance: number;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const COMMON_PLURAL_SINGULAR_MAP: Record<string, string> = {
  boilers: 'boiler',
  extinguishers: 'extinguisher',
  ahus: 'ahu',
  chillers: 'chiller',
  pumps: 'pump',
  lifts: 'lift',
  eyebolts: 'eyebolt',
  anchors: 'anchor',
  dampers: 'damper',
  panels: 'panel',
  generators: 'generator',
  calorifiers: 'calorifier',
  inverters: 'inverter',
  heaters: 'heater',
  fans: 'fan',
  valves: 'valve',
  units: 'unit',
  sets: 'set',
  sensors: 'sensor',
  detectors: 'detector',
  lights: 'light',
  batteries: 'battery',
  ac: 'ac',
};

function matchesTenant(recordOrgId: string | undefined, tenantId?: string): boolean {
  if (!tenantId || !recordOrgId) return true;
  return recordOrgId.trim().toLowerCase() === tenantId.trim().toLowerCase();
}

function toUtcMs(isoDate: string | undefined | null): number | null {
  if (!isoDate) return null;
  const trimmed = isoDate.trim();
  if (ISO_DATE_RE.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  }
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Strips trailing serial/unit suffixes (e.g. "01", "#2", "Unit 3", "- Floor 2 Corridor",
 * "- North Quad Point A1") and returns a clean, human-readable base display name.
 */
export function extractBaseAssetDisplayName(rawName: string | undefined | null): string {
  const trimmed = (rawName || '').trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'Unnamed Asset';

  // Strip location/point suffix after " - " or " — " ONLY if the prefix has meaningful length (>= 8 chars)
  // so "Safety Eyebolt Anchor - North Quad Parapet Point A1" -> "Safety Eyebolt Anchor"
  // and "6kg CO2 Fire Extinguisher - Level 2 Corridor" -> "6kg CO2 Fire Extinguisher"
  let cleaned = trimmed;
  const dashSplit = cleaned.split(/\s+[—–-]\s+/);
  if (dashSplit.length >= 2 && dashSplit[0].trim().length >= 8) {
    cleaned = dashSplit[0].trim();
  }

  // Strip trailing parenthetical qualifiers like "(North)", "(Floor 1)", "(Unit 02)"
  cleaned = cleaned.replace(/\s*\((?:unit|no\.?|#|floor|level|point|bay|zone|rack|wing|north|south|east|west)[^)]*\)\s*$/i, '').trim();

  // Strip trailing unit numbers / letters: "Boiler 01", "Boiler #2", "AHU No. 3", "Point A1", "Rack B1"
  cleaned = cleaned
    .replace(/\s+(?:unit|no\.?|#|point|rack|bay|zone|set)\s*[a-z]?\d+[a-z]?$/i, '')
    .replace(/\s+#?\d{1,3}[a-z]?$/i, '')
    .trim();

  return cleaned || trimmed;
}

/**
 * Deterministic case-insensitive, trimmed, punctuation- and plural-normalized key
 * used for Automatic Same-Name (Site-Scoped) grouping and explicit autoMatchRules.
 */
export function normalizeAssetNameForGrouping(rawName: string | undefined | null): string {
  const base = extractBaseAssetDisplayName(rawName)
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (!base) return '';

  const tokens = base.split(/\s+/).map((tok) => {
    if (COMMON_PLURAL_SINGULAR_MAP[tok]) return COMMON_PLURAL_SINGULAR_MAP[tok];
    if (tok.length > 4 && tok.endsWith('s') && !tok.endsWith('ss') && !tok.endsWith('us')) {
      const singular = tok.slice(0, -1);
      if (COMMON_PLURAL_SINGULAR_MAP[`${singular}s`]) {
        return COMMON_PLURAL_SINGULAR_MAP[`${singular}s`];
      }
    }
    return tok;
  });

  return tokens.join(' ').trim();
}

/**
 * Applies tenant-scoped manual alias rules (for typos / naming variants)
 * and returns the resolved canonical display name + normalized key.
 */
export function resolveCanonicalAssetName(
  rawName: string | undefined | null,
  building: string | undefined,
  aliasRules: AssetNameAliasRule[] = [],
  tenantId?: string
): { canonicalName: string; canonicalKey: string; wasAliased: boolean } {
  const baseDisplay = extractBaseAssetDisplayName(rawName);
  const rawNorm = normalizeAssetNameForGrouping(rawName);
  const rawLowerTrimmed = (rawName || '').trim().toLowerCase();
  const bldgNorm = (building || '').trim().toLowerCase();

  for (const rule of aliasRules) {
    if (!matchesTenant(rule.orgId, tenantId)) continue;
    if (rule.building && rule.building.trim().toLowerCase() !== bldgNorm) continue;

    const ruleCanonicalKey =
      rule.canonicalNormalizedKey || normalizeAssetNameForGrouping(rule.canonicalName);

    if (rawNorm && rawNorm === ruleCanonicalKey) {
      return {
        canonicalName: rule.canonicalName.trim() || baseDisplay,
        canonicalKey: ruleCanonicalKey,
        wasAliased: false,
      };
    }

    const aliasMatches = (rule.aliases || []).some((alias) => {
      const aliasTrim = (alias || '').trim().toLowerCase();
      if (!aliasTrim) return false;
      if (aliasTrim === rawLowerTrimmed || aliasTrim === rawNorm) return true;
      const aliasNorm = normalizeAssetNameForGrouping(alias);
      return Boolean(aliasNorm && aliasNorm === rawNorm);
    });

    if (aliasMatches) {
      return {
        canonicalName: rule.canonicalName.trim() || baseDisplay,
        canonicalKey: ruleCanonicalKey,
        wasAliased: true,
      };
    }
  }

  return {
    canonicalName: baseDisplay,
    canonicalKey: rawNorm || baseDisplay.toLowerCase(),
    wasAliased: false,
  };
}

/**
 * Evaluates whether a physical AssetItem matches an ExplicitAssetGroup's optional autoMatchRules.
 * Requires at least one substantive rule criterion (category, normalizedName, or aliases) to prevent
 * accidentally matching every asset on a site.
 */
export function matchesExplicitAutoMatchRules(
  asset: AssetItem,
  rules: AssetGroupAutoMatchRules | undefined,
  aliasRules: AssetNameAliasRule[] = [],
  tenantId?: string
): boolean {
  if (!rules || asset.isVirtualParent) return false;

  const targetBuilding = (rules.building || rules.siteId || '').trim().toLowerCase();
  const targetCategory = (rules.category || '').trim().toLowerCase();
  const targetNormName = normalizeAssetNameForGrouping(rules.normalizedName);
  const ruleAliasNorms = (rules.aliases || [])
    .map((a) => normalizeAssetNameForGrouping(a))
    .filter(Boolean);

  // Guard: require at least one asset-matching criterion beyond site/building alone
  if (!targetCategory && !targetNormName && ruleAliasNorms.length === 0) {
    return false;
  }

  if (targetBuilding) {
    const assetBuilding = (asset.building || '').trim().toLowerCase();
    if (assetBuilding !== targetBuilding) return false;
  }

  if (targetCategory) {
    const assetSys = (asset.assetSystem || '').trim().toLowerCase();
    const shortCat = getSystemVisualMeta(asset.assetSystem, asset.assetDescription)
      .shortCategory.trim()
      .toLowerCase();
    if (
      assetSys !== targetCategory &&
      shortCat !== targetCategory &&
      !assetSys.includes(targetCategory)
    ) {
      return false;
    }
  }

  if (targetNormName || ruleAliasNorms.length > 0) {
    const resolved = resolveCanonicalAssetName(
      asset.assetDescription,
      asset.building,
      aliasRules,
      tenantId
    );
    const assetNorm = normalizeAssetNameForGrouping(asset.assetDescription);
    const matchesPrimary =
      Boolean(targetNormName) &&
      (assetNorm === targetNormName ||
        resolved.canonicalKey === targetNormName ||
        assetNorm.includes(targetNormName));
    const matchesAlias = ruleAliasNorms.some(
      (al) => assetNorm === al || resolved.canonicalKey === al || assetNorm.includes(al)
    );
    if (!matchesPrimary && !matchesAlias) return false;
  }

  return true;
}

/**
 * Simple Levenshtein edit distance for detecting close typo variants (e.g., Extingusher vs Extinguisher).
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

/**
 * Scans tenant physical assets for near-duplicate normalized names (edit distance <= 2)
 * that haven't already been merged via alias rules, so admins can merge typos in 1 click.
 */
export function suggestPotentialTypoAliases(
  assets: AssetItem[],
  aliasRules: AssetNameAliasRule[] = [],
  tenantId?: string
): TypoAliasSuggestion[] {
  const scoped = assets.filter((a) => !a.isVirtualParent && matchesTenant(a.orgId, tenantId));
  const buckets = new Map<
    string,
    { key: string; display: string; building: string; system: string; count: number }
  >();

  for (const a of scoped) {
    const resolved = resolveCanonicalAssetName(a.assetDescription, a.building, aliasRules, tenantId);
    const bldg = (a.building || 'Site-wide').trim();
    const bucketKey = `${bldg.toLowerCase()}::${resolved.canonicalKey}`;
    const existing = buckets.get(bucketKey);
    if (existing) {
      existing.count += 1;
    } else {
      buckets.set(bucketKey, {
        key: resolved.canonicalKey,
        display: resolved.canonicalName,
        building: bldg,
        system: (a.assetSystem || '').trim().toLowerCase(),
        count: 1,
      });
    }
  }

  const list = Array.from(buckets.values());
  const suggestions: TypoAliasSuggestion[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const x = list[i];
      const y = list[j];
      if (x.building.toLowerCase() !== y.building.toLowerCase()) continue;
      if (x.key === y.key) continue;
      if (Math.min(x.key.length, y.key.length) < 6) continue;
      if (Math.abs(x.key.length - y.key.length) > 2) continue;

      const dist = levenshteinDistance(x.key, y.key);
      if (dist >= 1 && dist <= 2) {
        const [canonical, variant] =
          x.count >= y.count ? [x, y] : [y, x];
        const pairKey = `${canonical.building.toLowerCase()}::${canonical.key}::${variant.key}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        suggestions.push({
          id: pairKey,
          canonicalName: canonical.display,
          variantName: variant.display,
          building: canonical.building,
          canonicalCount: canonical.count,
          variantCount: variant.count,
          editDistance: dist,
        });
      }
    }
  }

  return suggestions.sort((a, b) => a.editDistance - b.editDistance || b.canonicalCount - a.canonicalCount);
}

/**
 * Computes additive totals (unit count, YTD/lifetime PO spend, linked PO chips) AND
 * risk-honest worst-case exceptions (soonest cert expiry, overdue SFG20 Red/Pink task,
 * open remedial, and same-day schedule clashes) for any member asset list.
 */
export function computeGroupRollupMetrics(opts: {
  memberAssets: AssetItem[];
  dataset?: Partial<RelationalDataset>;
  documents?: ComplianceDocument[];
  tenantId?: string;
  referenceDate?: Date;
}): {
  totalUnits: number;
  ytdSpendGross: number;
  lifetimeSpendGross: number;
  linkedPos: GroupedAssetPoLink[];
  exceptions: GroupedAssetWorstExceptions;
} {
  const { memberAssets, dataset, documents = [], tenantId, referenceDate = new Date() } = opts;
  const nowYear = referenceDate.getUTCFullYear();
  const todayMs = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate()
  );

  const memberIdSet = new Set(memberAssets.map((a) => a.id));
  const memberCodeSet = new Set(
    memberAssets.map((a) => (a.assetCode || '').trim().toLowerCase()).filter(Boolean)
  );

  const totalUnits = memberAssets.reduce(
    (sum, a) => sum + (Number.isFinite(a.assetQuantity) && a.assetQuantity > 0 ? a.assetQuantity : 1),
    0
  );

  // 1. Purchase Orders & Spend (respecting multi-asset allocations when present)
  const purchaseOrders = (dataset?.purchaseOrders || []).filter(
    (po) =>
      matchesTenant(po.orgId, tenantId) &&
      po.status !== 'rejected' &&
      po.status !== 'cancelled'
  );

  let ytdSpendGross = 0;
  let lifetimeSpendGross = 0;
  const linkedPos: GroupedAssetPoLink[] = [];
  const seenPoIds = new Set<string>();

  for (const po of purchaseOrders) {
    let matchedGross = 0;
    const hasAllocations = Array.isArray(po.assetCostAllocations) && po.assetCostAllocations.length > 0;
    if (hasAllocations) {
      for (const alloc of po.assetCostAllocations!) {
        if (
          memberIdSet.has(alloc.assetId) ||
          (alloc.assetCode && memberCodeSet.has(alloc.assetCode.trim().toLowerCase()))
        ) {
          matchedGross +=
            typeof alloc.amountGbp === 'number'
              ? alloc.amountGbp
              : (po.grossAmount || 0) * ((alloc.percent || 0) / 100);
        }
      }
    } else {
      const directMatch =
        (po.assetId && memberIdSet.has(po.assetId)) ||
        (po.assetCode && memberCodeSet.has(po.assetCode.trim().toLowerCase())) ||
        (Array.isArray(po.additionalAssetIds) && po.additionalAssetIds.some((id) => memberIdSet.has(id)));
      if (directMatch) {
        matchedGross = po.grossAmount || 0;
      }
    }

    if (matchedGross > 0 || (!hasAllocations && po.assetId && memberIdSet.has(po.assetId))) {
      lifetimeSpendGross += matchedGross;
      const poDateMs = toUtcMs(po.requestedAt || po.issuedAt || po.updatedAt);
      if (poDateMs !== null && new Date(poDateMs).getUTCFullYear() === nowYear) {
        ytdSpendGross += matchedGross;
      }
      if (!seenPoIds.has(po.id)) {
        seenPoIds.add(po.id);
        linkedPos.push({
          id: po.id,
          poNumber: po.poNumber,
          title: po.title,
          grossAmount: Math.round(matchedGross * 100) / 100,
          status: po.status,
        });
      }
    }
  }

  linkedPos.sort((a, b) => b.grossAmount - a.grossAmount);

  // 2. Worst-case Certificate Expiry (never average away)
  const scopedDocs = documents.filter(
    (doc) =>
      matchesTenant(doc.orgId, tenantId) &&
      ((doc.assetId && memberIdSet.has(doc.assetId)) ||
        (doc.assetCode && memberCodeSet.has(doc.assetCode.trim().toLowerCase())) ||
        (doc.entityType === 'asset' && memberIdSet.has(doc.entityId)))
  );

  let soonestCertExpiry: GroupedAssetWorstExceptions['soonestCertExpiry'] = null;
  for (const doc of scopedDocs) {
    if (!doc.expiryDate) continue;
    const days = getDaysUntilExpiry(doc.expiryDate, referenceDate);
    if (days === null) continue;
    const expStatus = getDocumentExpiryStatus(doc.expiryDate, referenceDate);
    const normalizedStatus: 'expired' | 'expiring_soon' | 'valid' =
      expStatus === 'expired'
        ? 'expired'
        : expStatus === 'expiring_30d' || expStatus === 'expiring_60d'
        ? 'expiring_soon'
        : 'valid';
    if (!soonestCertExpiry || days < soonestCertExpiry.daysUntilExpiry) {
      soonestCertExpiry = {
        docId: doc.id,
        title: doc.title,
        expiryDate: doc.expiryDate,
        daysUntilExpiry: days,
        status: normalizedStatus,
      };
    }
  }

  // 3. Worst-case Overdue SFG20 Red/Pink (Statutory / Mandatory) PPM tasks & Same-Day Clashes
  const ppmRegimes: AssetPpmRegime[] = (dataset?.ppmRegimes || []).filter(
    (r) => r.active && matchesTenant(r.orgId, tenantId) && memberIdSet.has(r.assetId)
  );

  let overdueRedPinkCount = 0;
  let oldestOverdueTask: GroupedAssetWorstExceptions['oldestOverdueTask'] = null;
  const dueDateAssetBuckets = new Map<string, number>();

  const considerTask = (
    asset: AssetItem,
    taskName: string,
    tier: SFG20Tier,
    nextDueDate?: string
  ) => {
    if (!nextDueDate) return;
    const dueMs = toUtcMs(nextDueDate);
    if (dueMs === null) return;
    // Track per-asset same-day overlap clash
    const clashKey = `${asset.id}::${nextDueDate.slice(0, 10)}`;
    dueDateAssetBuckets.set(clashKey, (dueDateAssetBuckets.get(clashKey) || 0) + 1);

    const diffDays = Math.floor((todayMs - dueMs) / 86_400_000);
    if (diffDays > 0) {
      if (tier === 'Statutory' || tier === 'Mandatory') {
        overdueRedPinkCount += 1;
      }
      if (!oldestOverdueTask || diffDays > oldestOverdueTask.daysOverdue) {
        oldestOverdueTask = {
          assetId: asset.id,
          assetCode: asset.assetCode,
          taskName,
          sfg20Tier: tier,
          nextDueDate,
          daysOverdue: diffDays,
        };
      }
    }
  };

  const assetsWithRegimes = new Set<string>();
  const assetById = new Map(memberAssets.map((a) => [a.id, a]));
  for (const reg of ppmRegimes) {
    const asset = assetById.get(reg.assetId);
    if (!asset) continue;
    assetsWithRegimes.add(asset.id);
    considerTask(asset, reg.regimeName, reg.sfg20Tier, reg.nextDueDate);
  }
  for (const asset of memberAssets) {
    if (assetsWithRegimes.has(asset.id)) continue;
    if (asset.assetStatus === 'Decommissioned' || asset.assetStatus === 'Redundant' || asset.assetStatus === 'Inactive') {
      continue;
    }
    considerTask(asset, `${asset.ppmFrequency} PPM`, asset.sfg20Tier, asset.nextDueDate);
  }

  let timelineClashCount = 0;
  for (const count of dueDateAssetBuckets.values()) {
    if (count > 1) timelineClashCount += count - 1;
  }

  // 4. Open Remedials / Active Breakdowns & Call-Outs
  const callouts: CalloutRecord[] = (dataset?.callouts || []).filter(
    (c) =>
      matchesTenant(c.orgId, tenantId) &&
      !c.isResolved &&
      c.status !== 'closed' &&
      ((c.assetId && memberIdSet.has(c.assetId)) ||
        (c.assetCode && memberCodeSet.has(c.assetCode.trim().toLowerCase())))
  );
  const reactiveJobs: ReactiveBreakdownJob[] = (dataset?.reactiveJobs || []).filter(
    (j) =>
      !j.id.startsWith('callout-') &&
      matchesTenant(j.tenantId, tenantId) &&
      j.status !== 'completed' &&
      ((j.assetId && memberIdSet.has(j.assetId)) ||
        (j.assetCode && memberCodeSet.has(j.assetCode.trim().toLowerCase())))
  );

  const openRemedialsCount = callouts.length + reactiveJobs.length;

  let worstSeverity: 'ok' | 'warning' | 'critical' = 'ok';
  if (
    overdueRedPinkCount > 0 ||
    soonestCertExpiry?.status === 'expired' ||
    callouts.some((c) => c.priority === 'Emergency') ||
    reactiveJobs.some((j) => j.urgency === 'Emergency')
  ) {
    worstSeverity = 'critical';
  } else if (
    openRemedialsCount > 0 ||
    soonestCertExpiry?.status === 'expiring_soon' ||
    timelineClashCount > 0 ||
    oldestOverdueTask !== null
  ) {
    worstSeverity = 'warning';
  }

  return {
    totalUnits,
    ytdSpendGross: Math.round(ytdSpendGross * 100) / 100,
    lifetimeSpendGross: Math.round(lifetimeSpendGross * 100) / 100,
    linkedPos,
    exceptions: {
      soonestCertExpiry,
      overdueRedPinkCount,
      oldestOverdueTask,
      openRemedialsCount,
      timelineClashCount,
      worstSeverity,
    },
  };
}

export interface ResolveGroupedAssetSetsInput {
  mode: Exclude<AssetRegisterGroupByMode, 'none'>;
  assets: AssetItem[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  dataset?: Partial<RelationalDataset>;
  documents?: ComplianceDocument[];
  tenantId?: string;
  referenceDate?: Date;
}

/**
 * Resolves grouped asset sets for:
 * - 'explicit_groups': Explicit `asset_groups` records (assetIds[] + optional autoMatchRules) + legacy Virtual Parents
 * - 'same_name_site': Smart/Virtual site-scoped same-name sets with case-insensitive/trimmed normalization + manual alias merges
 * - 'type_category': Smart/Virtual type/category roll-up sets
 *
 * Always preserves intact serial-level `AssetItem` records inside `memberAssets`.
 */
export function resolveGroupedAssetSets(
  input: ResolveGroupedAssetSetsInput
): AssetGroupRollupCard[] {
  const {
    mode,
    assets,
    explicitGroups = [],
    aliasRules = [],
    dataset,
    documents = [],
    tenantId,
    referenceDate = new Date(),
  } = input;

  const scopedAssets = assets.filter((a) => matchesTenant(a.orgId, tenantId));
  const physicalAssets = scopedAssets.filter((a) => !a.isVirtualParent);
  const parentAssets = scopedAssets.filter((a) => a.isVirtualParent);

  const cards: AssetGroupRollupCard[] = [];

  if (mode === 'explicit_groups') {
    const seenGroupIds = new Set<string>();

    // 1. Explicit `asset_groups` collection records (assetIds[] + optional autoMatchRules)
    for (const grp of explicitGroups) {
      if (!matchesTenant(grp.orgId, tenantId)) continue;
      seenGroupIds.add(grp.id);

      const directIdSet = new Set(grp.assetIds || []);
      const autoMatchedIds: string[] = [];
      const memberMap = new Map<string, AssetItem>();

      for (const a of physicalAssets) {
        const isDirect = directIdSet.has(a.id) || a.parentGroupId === grp.id;
        const isAuto = !isDirect && matchesExplicitAutoMatchRules(a, grp.autoMatchRules, aliasRules, tenantId);
        if (isDirect || isAuto) {
          memberMap.set(a.id, a);
          if (isAuto) autoMatchedIds.push(a.id);
        }
      }

      const members = Array.from(memberMap.values()).sort((a, b) =>
        a.assetCode.localeCompare(b.assetCode)
      );
      const metrics = computeGroupRollupMetrics({
        memberAssets: members,
        dataset,
        documents,
        tenantId,
        referenceDate,
      });

      cards.push({
        id: grp.id,
        groupKind: 'explicit',
        name: grp.name,
        code: grp.code,
        building: grp.building || 'Estate Wide',
        location: grp.location || grp.building || 'Multiple Locations',
        assetSystem: grp.assetSystem || 'General Building Services',
        normalizedKey: normalizeAssetNameForGrouping(grp.name),
        explicitGroup: grp,
        autoMatchRules: grp.autoMatchRules,
        autoMatchedAssetIds: autoMatchedIds,
        memberAssets: members,
        ...metrics,
        variantLabels: Array.from(new Set(members.map((m) => extractBaseAssetDisplayName(m.assetDescription)))),
      });
    }

    // 2. Legacy Virtual Parent Assets (backward compatibility with existing parentGroupId records)
    for (const parent of parentAssets) {
      if (seenGroupIds.has(parent.id)) continue;
      const members = physicalAssets
        .filter((a) => a.parentGroupId === parent.id)
        .sort((a, b) => a.assetCode.localeCompare(b.assetCode));
      const metrics = computeGroupRollupMetrics({
        memberAssets: members,
        dataset,
        documents,
        tenantId,
        referenceDate,
      });

      cards.push({
        id: parent.id,
        groupKind: 'explicit',
        name: parent.assetDescription || parent.assetGroup || parent.assetCode,
        code: parent.assetCode,
        building: parent.building || 'Multi-Building',
        location: parent.location || parent.building || 'Estate Wide',
        assetSystem: parent.assetSystem || 'General Building Services',
        normalizedKey: normalizeAssetNameForGrouping(parent.assetDescription || parent.assetCode),
        parentAsset: parent,
        autoMatchedAssetIds: [],
        memberAssets: members,
        ...metrics,
        variantLabels: Array.from(new Set(members.map((m) => extractBaseAssetDisplayName(m.assetDescription)))),
      });
    }
  } else if (mode === 'same_name_site') {
    const buckets = new Map<
      string,
      {
        canonicalName: string;
        canonicalKey: string;
        building: string;
        members: AssetItem[];
        variants: Set<string>;
      }
    >();

    for (const asset of physicalAssets) {
      const building = (asset.building || 'Unassigned Building').trim();
      const resolved = resolveCanonicalAssetName(
        asset.assetDescription,
        building,
        aliasRules,
        tenantId
      );
      const bucketKey = `${building.toLowerCase()}::${resolved.canonicalKey}`;
      const existing = buckets.get(bucketKey);
      const baseVariant = extractBaseAssetDisplayName(asset.assetDescription);
      if (existing) {
        existing.members.push(asset);
        existing.variants.add(baseVariant);
      } else {
        buckets.set(bucketKey, {
          canonicalName: resolved.canonicalName,
          canonicalKey: resolved.canonicalKey,
          building,
          members: [asset],
          variants: new Set([baseVariant]),
        });
      }
    }

    for (const [bucketKey, bucket] of buckets.entries()) {
      const members = bucket.members.sort((a, b) => a.assetCode.localeCompare(b.assetCode));
      const lead = members[0];
      const metrics = computeGroupRollupMetrics({
        memberAssets: members,
        dataset,
        documents,
        tenantId,
        referenceDate,
      });

      const shortCode =
        bucket.canonicalName
          .replace(/[^a-zA-Z0-9]+/g, '')
          .toUpperCase()
          .slice(0, 7) || 'SET';

      cards.push({
        id: `smart-name:${bucketKey}`,
        groupKind: 'same_name_site',
        name: bucket.canonicalName,
        code: `SET-${shortCode}`,
        building: bucket.building,
        location:
          members.length === 1
            ? lead.location || bucket.building
            : `${new Set(members.map((m) => m.location).filter(Boolean)).size || 1} locations · ${bucket.building}`,
        assetSystem: lead.assetSystem || 'General Building Services',
        normalizedKey: bucket.canonicalKey,
        autoMatchedAssetIds: [],
        memberAssets: members,
        ...metrics,
        variantLabels: Array.from(bucket.variants),
      });
    }
  } else if (mode === 'type_category') {
    const buckets = new Map<
      string,
      {
        categoryLabel: string;
        members: AssetItem[];
        buildings: Set<string>;
      }
    >();

    for (const asset of physicalAssets) {
      const meta = getSystemVisualMeta(asset.assetSystem, asset.assetDescription);
      const categoryLabel = meta.shortCategory || asset.assetSystem || 'General Plant';
      const bucketKey = categoryLabel.trim().toLowerCase();
      const existing = buckets.get(bucketKey);
      if (existing) {
        existing.members.push(asset);
        if (asset.building) existing.buildings.add(asset.building);
      } else {
        buckets.set(bucketKey, {
          categoryLabel,
          members: [asset],
          buildings: new Set(asset.building ? [asset.building] : []),
        });
      }
    }

    for (const [bucketKey, bucket] of buckets.entries()) {
      const members = bucket.members.sort((a, b) => a.assetCode.localeCompare(b.assetCode));
      const lead = members[0];
      const metrics = computeGroupRollupMetrics({
        memberAssets: members,
        dataset,
        documents,
        tenantId,
        referenceDate,
      });
      const buildingsArr = Array.from(bucket.buildings);

      cards.push({
        id: `smart-type:${bucketKey}`,
        groupKind: 'type_category',
        name: bucket.categoryLabel,
        code: `CAT-${bucket.categoryLabel.replace(/[^a-zA-Z0-9]+/g, '').toUpperCase().slice(0, 7) || 'SYS'}`,
        building:
          buildingsArr.length === 1
            ? buildingsArr[0]
            : buildingsArr.length > 1
            ? `${buildingsArr.length} Buildings`
            : 'Estate Wide',
        location:
          buildingsArr.length === 1 ? buildingsArr[0] : 'Multi-Site Category Roll-Up',
        assetSystem: lead.assetSystem || bucket.categoryLabel,
        normalizedKey: bucketKey,
        autoMatchedAssetIds: [],
        memberAssets: members,
        ...metrics,
        variantLabels: Array.from(new Set(members.map((m) => extractBaseAssetDisplayName(m.assetDescription)))),
      });
    }
  }

  // Sort: multi-unit groups first, then worst severity first, then highest unit count, then A-Z
  const severityRank: Record<'critical' | 'warning' | 'ok', number> = {
    critical: 0,
    warning: 1,
    ok: 2,
  };

  return cards.sort((a, b) => {
    const aMulti = a.memberAssets.length > 1 ? 0 : 1;
    const bMulti = b.memberAssets.length > 1 ? 0 : 1;
    if (aMulti !== bMulti) return aMulti - bMulti;
    if (b.memberAssets.length !== a.memberAssets.length) {
      return b.memberAssets.length - a.memberAssets.length;
    }
    if (severityRank[a.exceptions.worstSeverity] !== severityRank[b.exceptions.worstSeverity]) {
      return severityRank[a.exceptions.worstSeverity] - severityRank[b.exceptions.worstSeverity];
    }
    return a.name.localeCompare(b.name);
  });
}
