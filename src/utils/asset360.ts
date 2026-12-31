import type {
  AssetGroupAutoMatchRules,
  AssetGroupKind,
  AssetItem,
  AssetNameAliasRule,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  ContractorSupplier,
  DocumentExpiryStatus,
  ExplicitAssetGroup,
  PurchaseOrderRecord,
  SessionChangeLogEntry,
  SFG20Tier,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import {
  getDaysUntilExpiry,
  getDocumentExpiryStatus,
} from '../services/documentVaultService';
import {
  resolveContractorFromFields,
  type RelationalDataset,
  type RelationalEntityType,
} from './relationalGraph';
import {
  matchesExplicitAutoMatchRules,
  resolveGroupedAssetSets,
} from './assetGrouping';

export type Asset360ViewMode = 'group' | 'single';

export type Asset360TimelineCategory =
  | 'ppm'
  | 'reactive'
  | 'callout'
  | 'po'
  | 'modification';

export type Asset360TimelineFilter =
  | 'all'
  | 'ppm'
  | 'reactive'
  | 'callout'
  | 'po';

export type CostAllocationBucket =
  | 'ppm_maintenance'
  | 'reactive_repairs'
  | 'spares_parts';

export interface AssetGroupSummary {
  id: string;
  name: string;
  code: string;
  building: string;
  location: string;
  assetSystem: string;
  isExplicitParent: boolean;
  groupKind?: AssetGroupKind;
  explicitGroup?: ExplicitAssetGroup;
  autoMatchRules?: AssetGroupAutoMatchRules;
  autoMatchedAssetIds?: string[];
  parentAsset?: AssetItem;
  memberAssets: AssetItem[];
}

export interface Asset360LifecycleSummary {
  hasData: boolean;
  installDate?: string;
  expectedEndDate?: string;
  expectedLifeYears?: number;
  elapsedPct: number;
  rawElapsedPct: number;
  remainingLabel: string;
  isNearEndOfLife: boolean;
  isPastEndOfLife: boolean;
  warrantyExpiry?: string;
  warrantyMarkerPct: number | null;
  warrantyActive: boolean | null;
  midLifeOverhaulDate?: string;
  midLifeMarkerPct: number | null;
  worstCaseAsset?: {
    assetId: string;
    assetCode: string;
    assetDescription: string;
    elapsedPct: number;
    expectedEndDate: string;
  };
  trackedAssetCount: number;
  totalAssetCount: number;
}

export interface Asset360TierComplianceBand {
  total: number;
  compliant: number;
  dueSoon: number;
  overdue: number;
  completionRatePct: number | null;
}

export interface Asset360OverdueTaskInfo {
  assetId: string;
  assetCode: string;
  regimeId?: string;
  taskName: string;
  sfg20Tier: SFG20Tier;
  nextDueDate: string;
  daysOverdue: number;
}

export interface Asset360PpmComplianceSummary {
  overallCompletionRatePct: number | null;
  totalTasks: number;
  compliantTasks: number;
  dueSoonTasks: number;
  overdueTasks: number;
  statutoryMandatory: Asset360TierComplianceBand;
  optimalDiscretionary: Asset360TierComplianceBand;
  oldestOverdueTask: Asset360OverdueTaskInfo | null;
  nextDueTask: {
    assetId: string;
    assetCode: string;
    taskName: string;
    nextDueDate: string;
    daysUntilDue: number;
  } | null;
}

export interface Asset360LastCalloutInfo {
  id: string;
  referenceNumber: string;
  contractorId?: string;
  contractorName: string;
  date: string;
  status: string;
  priority: string;
  summary: string;
  assetCode: string;
}

export interface Asset360ReactivesSummary {
  windowDays: number;
  periodCount: number;
  totalCount: number;
  calloutCount: number;
  breakdownCount: number;
  openRemedialsCount: number;
  criticalOpenCount: number;
  lastContractorCallout: Asset360LastCalloutInfo | null;
}

export interface Asset360CostBucketSummary {
  bucket: CostAllocationBucket;
  label: string;
  amount: number;
  pct: number;
}

export interface Asset360PoRollupRow {
  id: string;
  poNumber: string;
  title: string;
  contractorId?: string;
  contractorName: string;
  assetId?: string;
  assetCode?: string;
  grossAmount: number;
  netAmount: number;
  status: PurchaseOrderRecord['status'];
  sourceType: PurchaseOrderRecord['sourceType'];
  requestedAt: string;
  bucket: CostAllocationBucket;
}

export interface Asset360CostingSummary {
  ytdSpendGross: number;
  ytdSpendNet: number;
  lifetimeSpendGross: number;
  lifetimeSpendNet: number;
  activePoCount: number;
  totalPoCount: number;
  recentPos: Asset360PoRollupRow[];
  allocation: {
    ppmMaintenance: Asset360CostBucketSummary;
    reactiveRepairs: Asset360CostBucketSummary;
    sparesAndParts: Asset360CostBucketSummary;
    totalAllocated: number;
  };
  poRows: Asset360PoRollupRow[];
}

export interface Asset360VaultDocumentItem {
  doc: ComplianceDocument;
  expiryStatus: DocumentExpiryStatus;
  daysUntilExpiry: number | null;
  relativeCountdown: string;
  isVerified: boolean;
}

export interface Asset360VaultSummary {
  items: Asset360VaultDocumentItem[];
  totalCount: number;
  expiredCount: number;
  expiring30dCount: number;
  verifiedCount: number;
  unverifiedCount: number;
  soonestExpiringDoc: Asset360VaultDocumentItem | null;
}

export interface Asset360TimelineChip {
  type: RelationalEntityType;
  id: string;
  label: string;
  sublabel?: string;
}

export interface Asset360TimelineEvent {
  id: string;
  category: Asset360TimelineCategory;
  timestamp: string;
  sortTime: number;
  dateLabel: string;
  title: string;
  summary: string;
  actor?: string;
  statusLabel?: string;
  severity: 'normal' | 'warning' | 'critical';
  chips: Asset360TimelineChip[];
  primaryEntity?: {
    type: RelationalEntityType;
    id: string;
    label: string;
  };
  documentIds?: string[];
}

export interface SubAssetRiskStatus {
  hasOverduePpm: boolean;
  hasOpenRemedial: boolean;
  hasExpiredCert: boolean;
  riskLevel: 'none' | 'warning' | 'critical';
}

export interface Asset360RiskCallout {
  id: string;
  severity: 'warning' | 'critical';
  category: 'certificate' | 'ppm' | 'remedial' | 'lifecycle';
  title: string;
  detail: string;
  assetId?: string;
  assetCode?: string;
}

export interface Asset360BuildInput {
  mode: Asset360ViewMode;
  activeAsset?: AssetItem | null;
  activeGroup?: AssetGroupSummary | null;
  dataset: RelationalDataset;
  documents: ComplianceDocument[];
  changeLogs: SessionChangeLogEntry[];
  tenantId?: string;
  referenceDate?: Date;
  reactiveWindowDays?: number;
}

export interface Asset360Data {
  mode: Asset360ViewMode;
  title: string;
  subtitle: string;
  code: string;
  building: string;
  location: string;
  assetSystem: string;
  scopedAssets: AssetItem[];
  isEmptyGroup: boolean;
  isSingleItemGroup: boolean;
  lifecycle: Asset360LifecycleSummary;
  ppmCompliance: Asset360PpmComplianceSummary;
  reactives: Asset360ReactivesSummary;
  costing: Asset360CostingSummary;
  vault: Asset360VaultSummary;
  timeline: Asset360TimelineEvent[];
  timelineCounts: Record<Asset360TimelineFilter, number> & { modification: number };
  subAssetRisks: Record<string, SubAssetRiskStatus>;
  riskCallouts: Asset360RiskCallout[];
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_GROUP_NAMES = new Set([
  '',
  'physical asset',
  'physical',
  'standard',
  'single asset',
  'general',
  'none',
]);

function norm(value: string | undefined | null): string {
  return (value || '').trim().toLowerCase();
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

function toIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addYearsToIsoDate(isoDate: string, years: number): string | null {
  if (!ISO_DATE_RE.test(isoDate.trim()) || !Number.isFinite(years) || years <= 0) {
    return null;
  }
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  const wholeYears = Math.floor(years);
  const extraMonths = Math.round((years - wholeYears) * 12);
  const target = new Date(Date.UTC(y + wholeYears, m - 1 + extraMonths, d));
  return toIsoDate(target);
}

function matchesTenant(recordOrgId: string | undefined, tenantId?: string): boolean {
  if (!tenantId) return true;
  if (!recordOrgId) return true;
  return norm(recordOrgId) === norm(tenantId);
}

function isExcludedPoStatus(status: PurchaseOrderRecord['status']): boolean {
  return status === 'draft' || status === 'rejected' || status === 'cancelled';
}

function formatDurationMonths(totalMonthsAbs: number): string {
  const years = Math.floor(totalMonthsAbs / 12);
  const months = Math.round(totalMonthsAbs % 12);
  if (years === 0 && months === 0) return '< 1m';
  if (years === 0) return `${months}m`;
  if (months === 0) return `${years}y`;
  return `${years}y ${months}m`;
}

function formatTimelineDateLabel(timestamp: string): string {
  const ms = toUtcMs(timestamp);
  if (ms === null) return timestamp || 'Unknown date';
  return new Date(ms).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getRelativeExpiryCountdown(
  expiryStatus: DocumentExpiryStatus,
  daysUntilExpiry: number | null,
  expiryDate?: string
): string {
  if (expiryStatus === 'no_expiry' || daysUntilExpiry === null) {
    return 'No expiry set';
  }
  if (daysUntilExpiry < 0) {
    return `Expired ${Math.abs(daysUntilExpiry)}d ago`;
  }
  if (daysUntilExpiry === 0) {
    return 'Expires today';
  }
  if (daysUntilExpiry <= 60) {
    return `Expires in ${daysUntilExpiry}d`;
  }
  return expiryDate ? `Valid · ${daysUntilExpiry}d left` : `Valid · ${daysUntilExpiry}d`;
}

/**
 * Discovers all explicit `asset_groups` records (including autoMatchRules),
 * legacy Virtual Parent Plant Groups, and ad-hoc custom assetGroup clusters.
 * Preserves empty explicit groups so admins can create/manage them before assigning units.
 */
export function resolveAssetGroups(
  assets: AssetItem[],
  tenantId?: string,
  explicitGroups: ExplicitAssetGroup[] = [],
  aliasRules: AssetNameAliasRule[] = []
): AssetGroupSummary[] {
  const scoped = assets.filter((a) => matchesTenant(a.orgId, tenantId));
  const physicalAssets = scoped.filter((a) => !a.isVirtualParent);
  const parentAssets = scoped.filter((a) => a.isVirtualParent);

  const groups: AssetGroupSummary[] = [];
  const explicitlyGroupedAssetIds = new Set<string>();
  const seenGroupIds = new Set<string>();

  // 1. Explicit `asset_groups` records (assetIds[] + optional autoMatchRules)
  for (const grp of explicitGroups) {
    if (!matchesTenant(grp.orgId, tenantId)) continue;
    seenGroupIds.add(grp.id);
    const directIdSet = new Set(grp.assetIds || []);
    const autoMatchedAssetIds: string[] = [];
    const memberMap = new Map<string, AssetItem>();

    for (const a of physicalAssets) {
      const isDirect = directIdSet.has(a.id) || a.parentGroupId === grp.id;
      const isAuto =
        !isDirect &&
        matchesExplicitAutoMatchRules(a, grp.autoMatchRules, aliasRules, tenantId);
      if (isDirect || isAuto) {
        memberMap.set(a.id, a);
        explicitlyGroupedAssetIds.add(a.id);
        if (isAuto) autoMatchedAssetIds.push(a.id);
      }
    }

    const matchingVirtualParent = parentAssets.find((p) => p.id === grp.id);
    groups.push({
      id: grp.id,
      name: grp.name,
      code: grp.code,
      building: grp.building || 'Estate Wide',
      location: grp.location || grp.building || 'Multiple Locations',
      assetSystem: grp.assetSystem || 'General Building Services',
      isExplicitParent: true,
      groupKind: 'explicit',
      explicitGroup: grp,
      autoMatchRules: grp.autoMatchRules,
      autoMatchedAssetIds,
      parentAsset: matchingVirtualParent,
      memberAssets: Array.from(memberMap.values()).sort((a, b) =>
        a.assetCode.localeCompare(b.assetCode)
      ),
    });
  }

  // 2. Legacy Virtual Parent Assets (not already backed by an ExplicitAssetGroup record)
  for (const parent of parentAssets) {
    if (seenGroupIds.has(parent.id)) continue;
    const explicitMembers = physicalAssets.filter(
      (a) => a.parentGroupId && a.parentGroupId === parent.id
    );
    explicitMembers.forEach((m) => explicitlyGroupedAssetIds.add(m.id));

    groups.push({
      id: parent.id,
      name: parent.assetDescription || parent.assetGroup || parent.assetCode,
      code: parent.assetCode,
      building: parent.building || 'Multi-Building',
      location: parent.location || parent.building || 'Estate Wide',
      assetSystem: parent.assetSystem || 'General Building Services',
      isExplicitParent: true,
      groupKind: 'explicit',
      parentAsset: parent,
      memberAssets: explicitMembers,
    });
  }

  // 3. Ad-hoc named assetGroup clusters for physical assets without an explicit virtual parent
  const adHocMap = new Map<string, AssetItem[]>();
  for (const asset of physicalAssets) {
    if (explicitlyGroupedAssetIds.has(asset.id)) continue;
    const rawGroup = (asset.assetGroup || '').trim();
    const key = norm(rawGroup);
    if (DEFAULT_GROUP_NAMES.has(key)) continue;
    const bucketKey = `${norm(asset.building)}::${key}`;
    const list = adHocMap.get(bucketKey) || [];
    list.push(asset);
    adHocMap.set(bucketKey, list);
  }

  for (const [bucketKey, members] of adHocMap.entries()) {
    const lead = members[0];
    const groupTitle = lead.assetGroup.trim();
    groups.push({
      id: `group:${bucketKey}`,
      name: `${groupTitle}${lead.building ? ` — ${lead.building}` : ''}`,
      code: `GRP-${groupTitle.replace(/[^a-zA-Z0-9]+/g, '').toUpperCase().slice(0, 8) || 'SYS'}`,
      building: lead.building || 'Estate Wide',
      location: lead.location || lead.building || 'Multiple Locations',
      assetSystem: lead.assetSystem || 'General Building Services',
      isExplicitParent: false,
      groupKind: 'explicit',
      memberAssets: members,
    });
  }

  return groups.sort((a, b) => {
    if (b.memberAssets.length !== a.memberAssets.length) {
      return b.memberAssets.length - a.memberAssets.length;
    }
    return a.name.localeCompare(b.name);
  });
}

/**
 * Resolves Asset 360 group options across Explicit Groups, Smart Same-Name (Site-Scoped) sets,
 * and Smart Type/Category sets so Asset 360 and Plant Timeline can seamlessly inspect any grouping mode.
 */
export function resolveAsset360GroupsByMode(opts: {
  assets: AssetItem[];
  tenantId?: string;
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  mode: AssetGroupKind;
  onlyMultiUnitForSmart?: boolean;
}): AssetGroupSummary[] {
  const {
    assets,
    tenantId,
    explicitGroups = [],
    aliasRules = [],
    mode,
    onlyMultiUnitForSmart = false,
  } = opts;

  if (mode === 'explicit') {
    return resolveAssetGroups(assets, tenantId, explicitGroups, aliasRules);
  }

  const rollupCards = resolveGroupedAssetSets({
    mode: mode === 'same_name_site' ? 'same_name_site' : 'type_category',
    assets,
    explicitGroups,
    aliasRules,
    tenantId,
  });

  return rollupCards
    .filter((card) => (!onlyMultiUnitForSmart ? true : card.memberAssets.length >= 2))
    .map((card) => ({
      id: card.id,
      name:
        mode === 'same_name_site' && card.building
          ? `${card.name} — ${card.building}`
          : card.name,
      code: card.code,
      building: card.building,
      location: card.location,
      assetSystem: card.assetSystem,
      isExplicitParent: false,
      groupKind: mode,
      memberAssets: card.memberAssets,
    }));
}

export function resolveGroupForAsset(
  asset: AssetItem | null | undefined,
  groups: AssetGroupSummary[]
): AssetGroupSummary | null {
  if (!asset) return null;
  if (asset.isVirtualParent) {
    return groups.find((g) => g.id === asset.id) || null;
  }
  if (asset.parentGroupId) {
    const direct = groups.find((g) => g.id === asset.parentGroupId);
    if (direct) return direct;
  }
  return (
    groups.find((g) => g.memberAssets.some((member) => member.id === asset.id)) || null
  );
}

function computeSingleLifecycle(
  asset: AssetItem,
  todayMs: number
): {
  installDate: string;
  expectedEndDate: string;
  expectedLifeYears: number;
  rawElapsedPct: number;
  elapsedPct: number;
  remainingMonths: number;
  warrantyMarkerPct: number | null;
  warrantyActive: boolean | null;
  midLifeMarkerPct: number | null;
} | null {
  if (!asset.installDate || !ISO_DATE_RE.test(asset.installDate.trim())) return null;
  const lifeYears =
    typeof asset.expectedLifeYears === 'number' && asset.expectedLifeYears > 0
      ? asset.expectedLifeYears
      : 15;
  const expectedEndDate = addYearsToIsoDate(asset.installDate, lifeYears);
  if (!expectedEndDate) return null;

  const startMs = toUtcMs(asset.installDate);
  const endMs = toUtcMs(expectedEndDate);
  if (startMs === null || endMs === null || endMs <= startMs) return null;

  const spanMs = endMs - startMs;
  const rawElapsedPct = Math.round(((todayMs - startMs) / spanMs) * 100);
  const elapsedPct = Math.max(0, Math.min(100, rawElapsedPct));
  const remainingMonths = (endMs - todayMs) / (30.4375 * 24 * 60 * 60 * 1000);

  let warrantyMarkerPct: number | null = null;
  let warrantyActive: boolean | null = null;
  if (asset.warrantyExpiry) {
    const wMs = toUtcMs(asset.warrantyExpiry);
    if (wMs !== null) {
      warrantyActive = wMs >= todayMs;
      const pct = Math.round(((wMs - startMs) / spanMs) * 100);
      if (pct >= 0 && pct <= 100) {
        warrantyMarkerPct = pct;
      }
    }
  }

  let midLifeMarkerPct: number | null = null;
  if (asset.midLifeOverhaulDate) {
    const mMs = toUtcMs(asset.midLifeOverhaulDate);
    if (mMs !== null) {
      const pct = Math.round(((mMs - startMs) / spanMs) * 100);
      if (pct >= 0 && pct <= 100) {
        midLifeMarkerPct = pct;
      }
    }
  }

  return {
    installDate: asset.installDate,
    expectedEndDate,
    expectedLifeYears: lifeYears,
    rawElapsedPct,
    elapsedPct,
    remainingMonths,
    warrantyMarkerPct,
    warrantyActive,
    midLifeMarkerPct,
  };
}

function buildLifecycleSummary(
  scopedAssets: AssetItem[],
  parentAsset: AssetItem | undefined,
  mode: Asset360ViewMode,
  todayMs: number
): Asset360LifecycleSummary {
  const candidates =
    scopedAssets.length > 0 ? scopedAssets : parentAsset ? [parentAsset] : [];

  const computed = candidates
    .map((asset) => ({
      asset,
      metrics: computeSingleLifecycle(asset, todayMs),
    }))
    .filter(
      (
        entry
      ): entry is {
        asset: AssetItem;
        metrics: NonNullable<ReturnType<typeof computeSingleLifecycle>>;
      } => entry.metrics !== null
    );

  if (computed.length === 0) {
    return {
      hasData: false,
      elapsedPct: 0,
      rawElapsedPct: 0,
      remainingLabel: 'Lifecycle dates not recorded',
      isNearEndOfLife: false,
      isPastEndOfLife: false,
      warrantyMarkerPct: null,
      warrantyActive: null,
      midLifeMarkerPct: null,
      trackedAssetCount: 0,
      totalAssetCount: scopedAssets.length,
    };
  }

  // Risk-honest aggregation: never average away lifecycle age! Surface the highest-elapsed / soonest end-of-life unit.
  computed.sort((a, b) => {
    if (b.metrics.rawElapsedPct !== a.metrics.rawElapsedPct) {
      return b.metrics.rawElapsedPct - a.metrics.rawElapsedPct;
    }
    return a.metrics.expectedEndDate.localeCompare(b.metrics.expectedEndDate);
  });

  const worst = computed[0];
  const remainingLabel =
    worst.metrics.remainingMonths < 0
      ? `Past expected end by ${formatDurationMonths(Math.abs(worst.metrics.remainingMonths))}`
      : `${formatDurationMonths(worst.metrics.remainingMonths)} remaining`;

  return {
    hasData: true,
    installDate: worst.metrics.installDate,
    expectedEndDate: worst.metrics.expectedEndDate,
    expectedLifeYears: worst.metrics.expectedLifeYears,
    elapsedPct: worst.metrics.elapsedPct,
    rawElapsedPct: worst.metrics.rawElapsedPct,
    remainingLabel,
    isNearEndOfLife: worst.metrics.rawElapsedPct >= 85,
    isPastEndOfLife: worst.metrics.rawElapsedPct >= 100,
    warrantyExpiry: worst.asset.warrantyExpiry,
    warrantyMarkerPct: worst.metrics.warrantyMarkerPct,
    warrantyActive: worst.metrics.warrantyActive,
    midLifeOverhaulDate: worst.asset.midLifeOverhaulDate,
    midLifeMarkerPct: worst.metrics.midLifeMarkerPct,
    worstCaseAsset:
      mode === 'group'
        ? {
            assetId: worst.asset.id,
            assetCode: worst.asset.assetCode,
            assetDescription: worst.asset.assetDescription,
            elapsedPct: worst.metrics.rawElapsedPct,
            expectedEndDate: worst.metrics.expectedEndDate,
          }
        : undefined,
    trackedAssetCount: computed.length,
    totalAssetCount: scopedAssets.length,
  };
}

function classifyPoSpendBucket(po: PurchaseOrderRecord): {
  ppmMaintenance: number;
  reactiveRepairs: number;
  sparesAndParts: number;
  primaryBucket: CostAllocationBucket;
} {
  const gross = Number(po.grossAmount || 0);
  if (gross <= 0) {
    const fallbackBucket: CostAllocationBucket =
      po.sourceType === 'ppm' ? 'ppm_maintenance' : 'reactive_repairs';
    return {
      ppmMaintenance: 0,
      reactiveRepairs: 0,
      sparesAndParts: 0,
      primaryBucket: fallbackBucket,
    };
  }

  let partsRaw = 0;
  let nonPartsRaw = 0;
  if (Array.isArray(po.lineItems) && po.lineItems.length > 0) {
    for (const line of po.lineItems) {
      const lineNet = Number(line.quantity || 0) * Number(line.unitCost || 0);
      const lineGross = lineNet * (1 + Number(line.vatRate || 0) / 100);
      if (line.category === 'parts' || line.category === 'plant_hire') {
        partsRaw += lineGross;
      } else {
        nonPartsRaw += lineGross;
      }
    }
  }

  const isPpm = po.sourceType === 'ppm';
  const combinedLineTotal = partsRaw + nonPartsRaw;

  let sparesAndParts = 0;
  let nonPartsShare = gross;
  if (combinedLineTotal > 0) {
    const partsRatio = partsRaw / combinedLineTotal;
    sparesAndParts = Math.round(gross * partsRatio * 100) / 100;
    nonPartsShare = Math.round((gross - sparesAndParts) * 100) / 100;
  } else if (/\b(spare|part|pcb|valve|belt|filter|pump|seal|gasket|battery)\b/i.test(po.title)) {
    sparesAndParts = gross;
    nonPartsShare = 0;
  }

  const ppmMaintenance = isPpm ? nonPartsShare : 0;
  const reactiveRepairs = isPpm ? 0 : nonPartsShare;

  let primaryBucket: CostAllocationBucket = 'reactive_repairs';
  if (sparesAndParts >= ppmMaintenance && sparesAndParts >= reactiveRepairs && sparesAndParts > 0) {
    primaryBucket = 'spares_parts';
  } else if (ppmMaintenance >= reactiveRepairs && ppmMaintenance > 0) {
    primaryBucket = 'ppm_maintenance';
  }

  return {
    ppmMaintenance,
    reactiveRepairs,
    sparesAndParts,
    primaryBucket,
  };
}

function isCalloutMirroredByReactive(
  callout: CalloutRecord,
  reactiveJobs: ReactiveBreakdownJob[]
): boolean {
  return reactiveJobs.some(
    (job) =>
      (job.escalatedCalloutId && job.escalatedCalloutId === callout.id) ||
      (callout.referenceNumber &&
        job.referenceNumber &&
        norm(callout.referenceNumber) === norm(job.referenceNumber))
  );
}

/**
 * Pure, tenant-scoped, risk-honest Asset 360 & Grouped Assets aggregator.
 * Additive metrics (spend, call-outs, counts) are summed; compliance & expiry risks
 * always surface worst-case items so group averages never hide overdue statutory plant.
 */
export function buildAsset360Data(input: Asset360BuildInput): Asset360Data {
  const referenceDate = input.referenceDate || new Date();
  const todayIso = toIsoDate(referenceDate);
  const todayMs = toUtcMs(todayIso) ?? Date.now();
  const in30DaysIso = toIsoDate(new Date(todayMs + 30 * 24 * 60 * 60 * 1000));
  const windowDays = input.reactiveWindowDays ?? 365;
  const windowCutoffMs = todayMs - windowDays * 24 * 60 * 60 * 1000;
  const currentYear = referenceDate.getUTCFullYear();
  const { tenantId } = input;

  const isGroupMode = input.mode === 'group' && Boolean(input.activeGroup);
  const scopedAssets: AssetItem[] = isGroupMode
    ? (input.activeGroup?.memberAssets || []).filter((a) => matchesTenant(a.orgId, tenantId))
    : input.activeAsset && matchesTenant(input.activeAsset.orgId, tenantId)
    ? [input.activeAsset]
    : [];

  const assetIdSet = new Set<string>(scopedAssets.map((a) => a.id));
  const assetCodeSet = new Set<string>(
    scopedAssets.map((a) => norm(a.assetCode)).filter(Boolean)
  );
  if (isGroupMode && input.activeGroup?.parentAsset) {
    assetIdSet.add(input.activeGroup.parentAsset.id);
    if (input.activeGroup.parentAsset.assetCode) {
      assetCodeSet.add(norm(input.activeGroup.parentAsset.assetCode));
    }
  }
  const assetById = new Map<string, AssetItem>(scopedAssets.map((a) => [a.id, a]));
  const assetByCode = new Map<string, AssetItem>(
    scopedAssets.map((a) => [norm(a.assetCode), a])
  );

  const matchesScopedAsset = (assetId?: string, assetCode?: string): AssetItem | undefined => {
    if (assetId && assetById.has(assetId)) return assetById.get(assetId);
    if (assetCode && assetByCode.has(norm(assetCode))) return assetByCode.get(norm(assetCode));
    return undefined;
  };

  // Tenant-filtered datasets
  const contractors: ContractorSupplier[] = (input.dataset.contractors || []).filter((c) =>
    matchesTenant(c.orgId, tenantId)
  );
  const allPpmRegimes: AssetPpmRegime[] = (input.dataset.ppmRegimes || []).filter((r) =>
    matchesTenant(r.orgId, tenantId)
  );
  const allCallouts: CalloutRecord[] = (input.dataset.callouts || []).filter((c) =>
    matchesTenant(c.orgId, tenantId)
  );
  const allReactiveJobs: ReactiveBreakdownJob[] = (input.dataset.reactiveJobs || []).filter((j) =>
    matchesTenant(j.tenantId, tenantId)
  );
  const allPurchaseOrders: PurchaseOrderRecord[] = (input.dataset.purchaseOrders || []).filter((po) =>
    matchesTenant(po.orgId, tenantId)
  );
  const allDocuments: ComplianceDocument[] = (input.documents || []).filter((d) =>
    matchesTenant(d.orgId, tenantId)
  );
  const allChangeLogs: SessionChangeLogEntry[] = (input.changeLogs || []).filter((cl) =>
    matchesTenant(cl.orgId, tenantId)
  );

  // Scoped records
  const scopedRegimes = allPpmRegimes.filter(
    (r) => r.active !== false && assetIdSet.has(r.assetId)
  );
  const scopedReactiveJobs = allReactiveJobs.filter(
    (j) =>
      (j.assetId && assetIdSet.has(j.assetId)) ||
      (j.assetCode && assetCodeSet.has(norm(j.assetCode)))
  );
  const scopedCallouts = allCallouts.filter(
    (c) =>
      (c.assetId && assetIdSet.has(c.assetId)) ||
      (c.assetCode && assetCodeSet.has(norm(c.assetCode)))
  );
  const scopedCalloutIdSet = new Set(scopedCallouts.map((c) => c.id));
  const scopedReactiveIdSet = new Set(scopedReactiveJobs.map((j) => j.id));
  const scopedRegimeIdSet = new Set(scopedRegimes.map((r) => r.id));

  const scopedPurchaseOrders = allPurchaseOrders.filter((po) => {
    if (po.assetId && assetIdSet.has(po.assetId)) return true;
    if (po.assetCode && assetCodeSet.has(norm(po.assetCode))) return true;
    if (po.additionalAssetIds?.some((id) => assetIdSet.has(id))) return true;
    if (
      po.assetCostAllocations?.some(
        (alloc) =>
          (alloc.assetId && assetIdSet.has(alloc.assetId)) ||
          (alloc.assetCode && assetCodeSet.has(norm(alloc.assetCode)))
      )
    ) {
      return true;
    }
    if (po.calloutId && scopedCalloutIdSet.has(po.calloutId)) return true;
    if (po.reactiveJobId && scopedReactiveIdSet.has(po.reactiveJobId)) return true;
    if (po.ppmRegimeId && scopedRegimeIdSet.has(po.ppmRegimeId)) return true;
    return false;
  });
  const scopedPoIdSet = new Set(scopedPurchaseOrders.map((po) => po.id));

  // Sub-asset risk tracker (powers exception dots on sub-asset chips)
  const subAssetRisks: Record<string, SubAssetRiskStatus> = {};
  for (const a of scopedAssets) {
    subAssetRisks[a.id] = {
      hasOverduePpm: false,
      hasOpenRemedial: false,
      hasExpiredCert: false,
      riskLevel: 'none',
    };
  }

  // -------------------------------------------------------------------------
  // 1. Lifecycle & Lifespan
  // -------------------------------------------------------------------------
  const lifecycle = buildLifecycleSummary(
    scopedAssets,
    input.activeGroup?.parentAsset,
    input.mode,
    todayMs
  );

  // -------------------------------------------------------------------------
  // 2. PPM Compliance (SFG20 Statutory/Mandatory vs Optimal/Discretionary)
  // -------------------------------------------------------------------------
  const statBand: Asset360TierComplianceBand = {
    total: 0,
    compliant: 0,
    dueSoon: 0,
    overdue: 0,
    completionRatePct: null,
  };
  const optBand: Asset360TierComplianceBand = {
    total: 0,
    compliant: 0,
    dueSoon: 0,
    overdue: 0,
    completionRatePct: null,
  };

  let oldestOverdueTask: Asset360OverdueTaskInfo | null = null;
  let nextDueTask: Asset360PpmComplianceSummary['nextDueTask'] = null;

  const evaluateTask = (params: {
    asset: AssetItem;
    regimeId?: string;
    taskName: string;
    sfg20Tier: SFG20Tier;
    nextDueDate?: string;
  }) => {
    const due = (params.nextDueDate || '').trim();
    const isValidDue = ISO_DATE_RE.test(due);
    const band =
      params.sfg20Tier === 'Statutory' || params.sfg20Tier === 'Mandatory'
        ? statBand
        : optBand;

    band.total += 1;
    if (!isValidDue) {
      band.compliant += 1;
      return;
    }

    const dueMs = toUtcMs(due)!;
    const daysDelta = Math.round((dueMs - todayMs) / (24 * 60 * 60 * 1000));

    if (due < todayIso) {
      band.overdue += 1;
      const daysOverdue = Math.max(1, Math.abs(daysDelta));
      if (subAssetRisks[params.asset.id]) {
        subAssetRisks[params.asset.id].hasOverduePpm = true;
      }
      if (!oldestOverdueTask || daysOverdue > oldestOverdueTask.daysOverdue) {
        oldestOverdueTask = {
          assetId: params.asset.id,
          assetCode: params.asset.assetCode,
          regimeId: params.regimeId,
          taskName: params.taskName,
          sfg20Tier: params.sfg20Tier,
          nextDueDate: due,
          daysOverdue,
        };
      }
    } else if (due <= in30DaysIso) {
      band.dueSoon += 1;
      band.compliant += 1;
      if (!nextDueTask || daysDelta < nextDueTask.daysUntilDue) {
        nextDueTask = {
          assetId: params.asset.id,
          assetCode: params.asset.assetCode,
          taskName: params.taskName,
          nextDueDate: due,
          daysUntilDue: daysDelta,
        };
      }
    } else {
      band.compliant += 1;
      if (!nextDueTask || daysDelta < nextDueTask.daysUntilDue) {
        nextDueTask = {
          assetId: params.asset.id,
          assetCode: params.asset.assetCode,
          taskName: params.taskName,
          nextDueDate: due,
          daysUntilDue: daysDelta,
        };
      }
    }
  };

  for (const asset of scopedAssets) {
    if (
      asset.assetStatus === 'Decommissioned' ||
      asset.assetStatus === 'Redundant' ||
      asset.assetStatus === 'Inactive'
    ) {
      continue;
    }
    const regimesForAsset = scopedRegimes.filter((r) => r.assetId === asset.id);
    if (regimesForAsset.length > 0) {
      for (const r of regimesForAsset) {
        evaluateTask({
          asset,
          regimeId: r.id,
          taskName: r.regimeName,
          sfg20Tier: r.sfg20Tier || asset.sfg20Tier,
          nextDueDate: r.nextDueDate,
        });
      }
    } else if (asset.ppmFrequency && asset.ppmFrequency !== 'None') {
      evaluateTask({
        asset,
        taskName: `${asset.ppmFrequency} PPM (${asset.assetCode})`,
        sfg20Tier: asset.sfg20Tier,
        nextDueDate: asset.nextDueDate,
      });
    }
  }

  statBand.completionRatePct =
    statBand.total > 0 ? Math.round((statBand.compliant / statBand.total) * 100) : null;
  optBand.completionRatePct =
    optBand.total > 0 ? Math.round((optBand.compliant / optBand.total) * 100) : null;

  const totalTasks = statBand.total + optBand.total;
  const compliantTasks = statBand.compliant + optBand.compliant;
  const dueSoonTasks = statBand.dueSoon + optBand.dueSoon;
  const overdueTasks = statBand.overdue + optBand.overdue;
  const overallCompletionRatePct =
    totalTasks > 0 ? Math.round((compliantTasks / totalTasks) * 100) : null;

  const ppmCompliance: Asset360PpmComplianceSummary = {
    overallCompletionRatePct,
    totalTasks,
    compliantTasks,
    dueSoonTasks,
    overdueTasks,
    statutoryMandatory: statBand,
    optimalDiscretionary: optBand,
    oldestOverdueTask,
    nextDueTask,
  };

  // -------------------------------------------------------------------------
  // 3. Reactives & Call-Outs (Deduplicated + Exception-Only Remedials)
  // -------------------------------------------------------------------------
  const nonMirroredCallouts = scopedCallouts.filter(
    (c) => !isCalloutMirroredByReactive(c, scopedReactiveJobs)
  );

  let periodCount = 0;
  let openRemedialsCount = 0;
  let criticalOpenCount = 0;

  for (const job of scopedReactiveJobs) {
    const jobMs = toUtcMs(job.createdAt || job.updatedAt) ?? 0;
    if (jobMs >= windowCutoffMs) periodCount += 1;
    const isOpen = job.status !== 'completed';
    if (isOpen) {
      openRemedialsCount += 1;
      if (job.urgency === 'Emergency' || job.urgency === 'Urgent') {
        criticalOpenCount += 1;
      }
      const matched = matchesScopedAsset(job.assetId, job.assetCode);
      if (matched && subAssetRisks[matched.id]) {
        subAssetRisks[matched.id].hasOpenRemedial = true;
      }
    }
  }

  for (const callout of nonMirroredCallouts) {
    const calloutMs = toUtcMs(callout.calloutDateTime || callout.updatedAt) ?? 0;
    if (calloutMs >= windowCutoffMs) periodCount += 1;
    const isOpen = !callout.isResolved && callout.status !== 'closed';
    if (isOpen) {
      openRemedialsCount += 1;
      if (callout.priority === 'Emergency' || callout.priority === 'Urgent') {
        criticalOpenCount += 1;
      }
      const matched = matchesScopedAsset(callout.assetId, callout.assetCode);
      if (matched && subAssetRisks[matched.id]) {
        subAssetRisks[matched.id].hasOpenRemedial = true;
      }
    }
  }

  // Latest contractor call-out (prefer actual contractor callouts over in-house)
  const contractorCalloutsSorted = [...scopedCallouts]
    .filter((c) => c.assignmentType !== 'in_house')
    .sort(
      (a, b) =>
        (toUtcMs(b.calloutDateTime || b.updatedAt) ?? 0) -
        (toUtcMs(a.calloutDateTime || a.updatedAt) ?? 0)
    );
  const latestCallout = contractorCalloutsSorted[0] || null;
  const lastContractorCallout: Asset360LastCalloutInfo | null = latestCallout
    ? {
        id: latestCallout.id,
        referenceNumber: latestCallout.referenceNumber,
        contractorId:
          resolveContractorFromFields(
            contractors,
            latestCallout.contractorId,
            latestCallout.contractorName
          )?.id || latestCallout.contractorId,
        contractorName: latestCallout.contractorName || 'Contractor',
        date: latestCallout.calloutDateTime || latestCallout.updatedAt,
        status: latestCallout.isResolved || latestCallout.status === 'closed' ? 'Resolved' : latestCallout.status,
        priority: latestCallout.priority,
        summary: latestCallout.defectDescription,
        assetCode: latestCallout.assetCode,
      }
    : null;

  const reactives: Asset360ReactivesSummary = {
    windowDays,
    periodCount,
    totalCount: scopedReactiveJobs.length + nonMirroredCallouts.length,
    calloutCount: nonMirroredCallouts.length,
    breakdownCount: scopedReactiveJobs.length,
    openRemedialsCount,
    criticalOpenCount,
    lastContractorCallout,
  };

  // -------------------------------------------------------------------------
  // 4. Cost & PO Allocation
  // -------------------------------------------------------------------------
  let ytdSpendGross = 0;
  let ytdSpendNet = 0;
  let lifetimeSpendGross = 0;
  let lifetimeSpendNet = 0;
  let activePoCount = 0;
  let ppmBucketAmt = 0;
  let reactiveBucketAmt = 0;
  let sparesBucketAmt = 0;

  const poRows: Asset360PoRollupRow[] = [];
  const sortedPos = [...scopedPurchaseOrders].sort(
    (a, b) =>
      (toUtcMs(b.requestedAt || b.updatedAt) ?? 0) -
      (toUtcMs(a.requestedAt || a.updatedAt) ?? 0)
  );

  for (const po of sortedPos) {
    const baseGross =
      (po.status === 'invoiced' || po.status === 'paid') &&
      typeof po.invoicedGrossAmount === 'number' &&
      po.invoicedGrossAmount > 0
        ? po.invoicedGrossAmount
        : Number(po.grossAmount || 0);
    const baseNet =
      (po.status === 'invoiced' || po.status === 'paid') &&
      typeof po.invoicedNetAmount === 'number' &&
      po.invoicedNetAmount > 0
        ? po.invoicedNetAmount
        : Number(po.netAmount || 0);

    // Honour multi-asset cost allocation splits when present so Asset 360 never double-counts shared POs
    let allocationFactor = 1;
    if (Array.isArray(po.assetCostAllocations) && po.assetCostAllocations.length > 0) {
      const matchedAllocations = po.assetCostAllocations.filter(
        (alloc) =>
          (alloc.assetId && assetIdSet.has(alloc.assetId)) ||
          (alloc.assetCode && assetCodeSet.has(norm(alloc.assetCode)))
      );
      if (matchedAllocations.length > 0) {
        const allocatedGross = matchedAllocations.reduce(
          (sum, alloc) => sum + (Number(alloc.amountGbp) || 0),
          0
        );
        const totalAllocPool = po.assetCostAllocations.reduce(
          (sum, alloc) => sum + (Number(alloc.amountGbp) || 0),
          0
        );
        const denom = totalAllocPool > 0 ? totalAllocPool : Number(po.grossAmount || 0);
        if (denom > 0) {
          allocationFactor = Math.min(1, Math.max(0, allocatedGross / denom));
        }
      }
    }

    const gross = Math.round(baseGross * allocationFactor * 100) / 100;
    const net = Math.round(baseNet * allocationFactor * 100) / 100;
    const split = classifyPoSpendBucket({ ...po, grossAmount: gross, netAmount: net });
    const isExcluded = isExcludedPoStatus(po.status);

    if (!isExcluded) {
      lifetimeSpendGross += gross;
      lifetimeSpendNet += net;
      ppmBucketAmt += split.ppmMaintenance;
      reactiveBucketAmt += split.reactiveRepairs;
      sparesBucketAmt += split.sparesAndParts;

      const reqMs = toUtcMs(po.invoiceDate || po.issuedAt || po.requestedAt || po.updatedAt);
      if (reqMs !== null && new Date(reqMs).getUTCFullYear() === currentYear) {
        ytdSpendGross += gross;
        ytdSpendNet += net;
      }

      if (
        po.status === 'pending_approval' ||
        po.status === 'approved' ||
        po.status === 'issued'
      ) {
        activePoCount += 1;
      }
    }

    const resolvedContractor = resolveContractorFromFields(
      contractors,
      po.contractorId,
      po.contractorName
    );
    poRows.push({
      id: po.id,
      poNumber: po.poNumber,
      title: po.title,
      contractorId: resolvedContractor?.id || po.contractorId,
      contractorName: po.contractorName,
      assetId: po.assetId,
      assetCode: po.assetCode,
      grossAmount: gross,
      netAmount: net,
      status: po.status,
      sourceType: po.sourceType,
      requestedAt: po.requestedAt || po.updatedAt,
      bucket: split.primaryBucket,
    });
  }

  // Fold in-house engineer labour & consumed spares costs from linked reactive jobs into True TCO
  for (const rj of scopedReactiveJobs) {
    const labour = Number(rj.inHouseLabourCost || 0);
    const parts = Number(rj.partsCost || 0);
    const inHouseTotal = Math.round((labour + parts) * 100) / 100;
    if (inHouseTotal <= 0) continue;
    lifetimeSpendGross += inHouseTotal;
    lifetimeSpendNet += inHouseTotal;
    reactiveBucketAmt += labour;
    sparesBucketAmt += parts;
    const jobMs = toUtcMs(rj.completedAt || rj.updatedAt || rj.createdAt);
    if (jobMs !== null && new Date(jobMs).getUTCFullYear() === currentYear) {
      ytdSpendGross += inHouseTotal;
      ytdSpendNet += inHouseTotal;
    }
  }

  const totalAllocated = Math.round((ppmBucketAmt + reactiveBucketAmt + sparesBucketAmt) * 100) / 100;
  const pctOf = (amt: number): number =>
    totalAllocated > 0 ? Math.round((amt / totalAllocated) * 100) : 0;

  // Ensure displayed percentages add cleanly to 100% when non-zero
  let ppmPct = pctOf(ppmBucketAmt);
  let reactivePct = pctOf(reactiveBucketAmt);
  let sparesPct = pctOf(sparesBucketAmt);
  if (totalAllocated > 0) {
    const sum = ppmPct + reactivePct + sparesPct;
    if (sum !== 100) {
      const diff = 100 - sum;
      if (reactiveBucketAmt >= ppmBucketAmt && reactiveBucketAmt >= sparesBucketAmt) {
        reactivePct = Math.max(0, reactivePct + diff);
      } else if (ppmBucketAmt >= sparesBucketAmt) {
        ppmPct = Math.max(0, ppmPct + diff);
      } else {
        sparesPct = Math.max(0, sparesPct + diff);
      }
    }
  }

  const costing: Asset360CostingSummary = {
    ytdSpendGross: Math.round(ytdSpendGross * 100) / 100,
    ytdSpendNet: Math.round(ytdSpendNet * 100) / 100,
    lifetimeSpendGross: Math.round(lifetimeSpendGross * 100) / 100,
    lifetimeSpendNet: Math.round(lifetimeSpendNet * 100) / 100,
    activePoCount,
    totalPoCount: poRows.length,
    recentPos: poRows.slice(0, 4),
    allocation: {
      ppmMaintenance: {
        bucket: 'ppm_maintenance',
        label: 'PPM Maintenance',
        amount: Math.round(ppmBucketAmt * 100) / 100,
        pct: ppmPct,
      },
      reactiveRepairs: {
        bucket: 'reactive_repairs',
        label: 'Reactive Repairs',
        amount: Math.round(reactiveBucketAmt * 100) / 100,
        pct: reactivePct,
      },
      sparesAndParts: {
        bucket: 'spares_parts',
        label: 'Spares & Parts',
        amount: Math.round(sparesBucketAmt * 100) / 100,
        pct: sparesPct,
      },
      totalAllocated,
    },
    poRows,
  };

  // -------------------------------------------------------------------------
  // 5. Paperwork & Compliance Vault (Worst-Case Expiry First)
  // -------------------------------------------------------------------------
  const loggedDocIdSet = new Set<string>();
  for (const a of scopedAssets) {
    for (const log of a.maintenanceLogs || []) {
      for (const did of log.documentIds || []) {
        if (did) loggedDocIdSet.add(did);
      }
    }
  }
  const docMap = new Map<string, ComplianceDocument>();
  for (const docItem of allDocuments) {
    const matchesDirect =
      (docItem.assetId && assetIdSet.has(docItem.assetId)) ||
      (docItem.additionalAssetIds?.some((id) => assetIdSet.has(id)) ?? false) ||
      loggedDocIdSet.has(docItem.id) ||
      (docItem.entityType === 'asset' && assetIdSet.has(docItem.entityId)) ||
      (docItem.assetCode && assetCodeSet.has(norm(docItem.assetCode)));
    const matchesLinked =
      (docItem.entityType === 'callout' && scopedCalloutIdSet.has(docItem.entityId)) ||
      (docItem.entityType === 'reactive_job' && scopedReactiveIdSet.has(docItem.entityId)) ||
      (docItem.entityType === 'purchase_order' && scopedPoIdSet.has(docItem.entityId));

    if (matchesDirect || matchesLinked) {
      docMap.set(docItem.id, docItem);
    }
  }

  const expiryRank: Record<DocumentExpiryStatus, number> = {
    expired: 0,
    expiring_30d: 1,
    expiring_60d: 2,
    valid: 3,
    no_expiry: 4,
  };

  const vaultItems: Asset360VaultDocumentItem[] = Array.from(docMap.values()).map((doc) => {
    const expiryStatus = getDocumentExpiryStatus(doc.expiryDate, referenceDate);
    const daysUntilExpiry = getDaysUntilExpiry(doc.expiryDate, referenceDate);
    const relativeCountdown = getRelativeExpiryCountdown(
      expiryStatus,
      daysUntilExpiry,
      doc.expiryDate
    );
    const isVerified = Boolean(doc.verifiedAt && doc.verifiedBy);

    if (expiryStatus === 'expired') {
      const matched = matchesScopedAsset(doc.assetId || doc.entityId, doc.assetCode);
      if (matched && subAssetRisks[matched.id]) {
        subAssetRisks[matched.id].hasExpiredCert = true;
      }
    }

    return {
      doc,
      expiryStatus,
      daysUntilExpiry,
      relativeCountdown,
      isVerified,
    };
  });

  vaultItems.sort((a, b) => {
    if (expiryRank[a.expiryStatus] !== expiryRank[b.expiryStatus]) {
      return expiryRank[a.expiryStatus] - expiryRank[b.expiryStatus];
    }
    if (a.daysUntilExpiry !== null && b.daysUntilExpiry !== null && a.daysUntilExpiry !== b.daysUntilExpiry) {
      return a.daysUntilExpiry - b.daysUntilExpiry;
    }
    return (b.doc.uploadedAt || '').localeCompare(a.doc.uploadedAt || '');
  });

  const expiringCandidates = vaultItems.filter((item) => item.daysUntilExpiry !== null);
  const soonestExpiringDoc = expiringCandidates[0] || null;

  const vault: Asset360VaultSummary = {
    items: vaultItems,
    totalCount: vaultItems.length,
    expiredCount: vaultItems.filter((i) => i.expiryStatus === 'expired').length,
    expiring30dCount: vaultItems.filter((i) => i.expiryStatus === 'expiring_30d').length,
    verifiedCount: vaultItems.filter((i) => i.isVerified).length,
    unverifiedCount: vaultItems.filter((i) => !i.isVerified).length,
    soonestExpiringDoc,
  };

  // Finalize subAsset risk levels
  for (const assetId of Object.keys(subAssetRisks)) {
    const risk = subAssetRisks[assetId];
    if (risk.hasExpiredCert || risk.hasOverduePpm) {
      risk.riskLevel = 'critical';
    } else if (risk.hasOpenRemedial) {
      risk.riskLevel = 'warning';
    }
  }

  // -------------------------------------------------------------------------
  // 6. Unified Chronological Activity Timeline
  // -------------------------------------------------------------------------
  const timeline: Asset360TimelineEvent[] = [];

  // 6a. PPM visits from maintenanceLogs
  for (const asset of scopedAssets) {
    const logs = asset.maintenanceLogs || [];
    for (const log of logs) {
      const ts = log.createdAt || log.completedDate;
      const sortTime = toUtcMs(ts) ?? 0;
      const chips: Asset360TimelineChip[] = [];
      if (isGroupMode) {
        chips.push({ type: 'asset', id: asset.id, label: asset.assetCode });
      }
      if (log.regimeId && log.regimeName) {
        chips.push({ type: 'ppm', id: log.regimeId, label: log.regimeName });
      }
      const matchedContractor = resolveContractorFromFields(
        contractors,
        asset.contractorId,
        log.performedBy || asset.assignedTo
      );
      if (matchedContractor) {
        chips.push({
          type: 'contractor',
          id: matchedContractor.id,
          label: matchedContractor.companyName,
        });
      }
      const hasFailedSteps = (log.failedStepCount ?? 0) > 0;
      timeline.push({
        id: `ppm:${asset.id}:${log.id}`,
        category: 'ppm',
        timestamp: ts,
        sortTime,
        dateLabel: formatTimelineDateLabel(ts),
        title: log.regimeName
          ? `PPM Visit — ${log.regimeName}`
          : `PPM Service Logged (${asset.assetCode})`,
        summary: log.notes || log.conditionFound || 'Preventative maintenance completed.',
        actor: log.performedBy,
        statusLabel: hasFailedSteps
          ? `${log.failedStepCount} Failed Step${log.failedStepCount === 1 ? '' : 's'}`
          : log.conditionFound || 'Completed',
        severity: hasFailedSteps ? 'warning' : 'normal',
        chips,
        primaryEntity: log.regimeId
          ? { type: 'ppm', id: log.regimeId, label: log.regimeName || 'PPM Schedule' }
          : { type: 'asset', id: asset.id, label: asset.assetCode },
        documentIds: log.documentIds,
      });
    }
  }

  // 6b. Reactive Breakdowns
  for (const job of scopedReactiveJobs) {
    const ts = job.updatedAt || job.createdAt;
    const sortTime = toUtcMs(ts) ?? 0;
    const chips: Asset360TimelineChip[] = [
      { type: 'reactive', id: job.id, label: job.referenceNumber },
    ];
    if (isGroupMode && job.assetId && job.assetCode) {
      chips.push({ type: 'asset', id: job.assetId, label: job.assetCode });
    }
    const matchedContractor = resolveContractorFromFields(
      contractors,
      job.contractorId,
      job.contractorName
    );
    if (matchedContractor) {
      chips.push({
        type: 'contractor',
        id: matchedContractor.id,
        label: matchedContractor.companyName,
      });
    }
    const isOpen = job.status !== 'completed';
    timeline.push({
      id: `reactive:${job.id}`,
      category: 'reactive',
      timestamp: ts,
      sortTime,
      dateLabel: formatTimelineDateLabel(ts),
      title: `Reactive Breakdown · ${job.referenceNumber}`,
      summary: job.description || job.completionSummary || 'Reactive fault logged.',
      actor: job.assignedEngineerName || job.reporterName,
      statusLabel: `${job.urgency} · ${job.status.replace(/_/g, ' ')}`,
      severity:
        isOpen && (job.urgency === 'Emergency' || job.urgency === 'Urgent')
          ? 'critical'
          : isOpen
          ? 'warning'
          : 'normal',
      chips,
      primaryEntity: { type: 'reactive', id: job.id, label: job.referenceNumber },
    });
  }

  // 6c. Contractor Call-Outs (deduplicated against reactive mirrors)
  for (const callout of nonMirroredCallouts) {
    const ts = callout.calloutDateTime || callout.updatedAt;
    const sortTime = toUtcMs(ts) ?? 0;
    const chips: Asset360TimelineChip[] = [
      { type: 'callout', id: callout.id, label: callout.referenceNumber },
    ];
    if (isGroupMode && callout.assetId && callout.assetCode) {
      chips.push({ type: 'asset', id: callout.assetId, label: callout.assetCode });
    }
    const matchedContractor = resolveContractorFromFields(
      contractors,
      callout.contractorId,
      callout.contractorName
    );
    if (matchedContractor) {
      chips.push({
        type: 'contractor',
        id: matchedContractor.id,
        label: matchedContractor.companyName,
      });
    }
    const isOpen = !callout.isResolved && callout.status !== 'closed';
    timeline.push({
      id: `callout:${callout.id}`,
      category: 'callout',
      timestamp: ts,
      sortTime,
      dateLabel: formatTimelineDateLabel(ts),
      title: `Contractor Call-Out · ${callout.referenceNumber}`,
      summary: callout.defectDescription,
      actor: callout.attendingEngineerName || callout.contractorName || callout.loggedBy,
      statusLabel: isOpen ? `${callout.priority} · Open` : 'Resolved',
      severity:
        isOpen && (callout.priority === 'Emergency' || callout.priority === 'Urgent')
          ? 'critical'
          : isOpen
          ? 'warning'
          : 'normal',
      chips,
      primaryEntity: { type: 'callout', id: callout.id, label: callout.referenceNumber },
    });
  }

  // 6d. Purchase Order Events
  for (const po of sortedPos) {
    const ts = po.requestedAt || po.updatedAt;
    const sortTime = toUtcMs(ts) ?? 0;
    const chips: Asset360TimelineChip[] = [
      {
        type: 'po',
        id: po.id,
        label: po.poNumber,
        sublabel: `£${Number(po.grossAmount || 0).toLocaleString('en-GB', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`,
      },
    ];
    if (isGroupMode && po.assetId && po.assetCode) {
      chips.push({ type: 'asset', id: po.assetId, label: po.assetCode });
    }
    const matchedContractor = resolveContractorFromFields(
      contractors,
      po.contractorId,
      po.contractorName
    );
    if (matchedContractor) {
      chips.push({
        type: 'contractor',
        id: matchedContractor.id,
        label: matchedContractor.companyName,
      });
    }
    timeline.push({
      id: `po:${po.id}`,
      category: 'po',
      timestamp: ts,
      sortTime,
      dateLabel: formatTimelineDateLabel(ts),
      title: `Purchase Order · ${po.poNumber}`,
      summary: po.title,
      actor: po.requestedBy,
      statusLabel: po.status.replace(/_/g, ' '),
      severity: po.status === 'rejected' ? 'warning' : 'normal',
      chips,
      primaryEntity: { type: 'po', id: po.id, label: po.poNumber },
    });
  }

  // 6e. Asset Modifications from company-isolated audit change log
  for (const logEntry of allChangeLogs) {
    const entryAssetCode = norm(logEntry.assetCode);
    const matchedByCode = entryAssetCode && assetCodeSet.has(entryAssetCode);
    const matchedByText =
      !matchedByCode &&
      scopedAssets.some(
        (a) =>
          a.assetCode &&
          ((logEntry.title && norm(logEntry.title).includes(norm(a.assetCode))) ||
            (logEntry.details && norm(logEntry.details).includes(norm(a.assetCode))))
      );
    if (!matchedByCode && !matchedByText) continue;
    const ts = logEntry.isoTimestamp || logEntry.timestamp;
    const sortTime = toUtcMs(ts) ?? 0;
    const matchedAsset = entryAssetCode ? assetByCode.get(entryAssetCode) : undefined;
    const chips: Asset360TimelineChip[] = matchedAsset
      ? [{ type: 'asset', id: matchedAsset.id, label: matchedAsset.assetCode }]
      : [];
    timeline.push({
      id: `mod:${logEntry.id}`,
      category: 'modification',
      timestamp: ts,
      sortTime,
      dateLabel: formatTimelineDateLabel(ts),
      title: logEntry.title || 'Asset Record Updated',
      summary: logEntry.details,
      actor: logEntry.userName,
      statusLabel: logEntry.action.replace(/_/g, ' '),
      severity: 'normal',
      chips,
      primaryEntity: matchedAsset
        ? { type: 'asset', id: matchedAsset.id, label: matchedAsset.assetCode }
        : undefined,
    });
  }

  timeline.sort((a, b) => b.sortTime - a.sortTime);

  const timelineCounts = {
    all: timeline.length,
    ppm: timeline.filter((e) => e.category === 'ppm').length,
    reactive: timeline.filter((e) => e.category === 'reactive').length,
    callout: timeline.filter((e) => e.category === 'callout').length,
    po: timeline.filter((e) => e.category === 'po').length,
    modification: timeline.filter((e) => e.category === 'modification').length,
  };

  // -------------------------------------------------------------------------
  // 7. Risk-Honest Exception Callouts (Never Average Away Risk)
  // -------------------------------------------------------------------------
  const riskCallouts: Asset360RiskCallout[] = [];
  if (soonestExpiringDoc && (soonestExpiringDoc.expiryStatus === 'expired' || soonestExpiringDoc.expiryStatus === 'expiring_30d')) {
    riskCallouts.push({
      id: `cert:${soonestExpiringDoc.doc.id}`,
      severity: soonestExpiringDoc.expiryStatus === 'expired' ? 'critical' : 'warning',
      category: 'certificate',
      title:
        soonestExpiringDoc.expiryStatus === 'expired'
          ? 'Expired Compliance Document'
          : 'Certificate Expiring Soon',
      detail: `${soonestExpiringDoc.doc.title}${soonestExpiringDoc.doc.assetCode ? ` (${soonestExpiringDoc.doc.assetCode})` : ''} — ${soonestExpiringDoc.relativeCountdown}`,
      assetId: soonestExpiringDoc.doc.assetId,
      assetCode: soonestExpiringDoc.doc.assetCode,
    });
  }
  if (oldestOverdueTask) {
    riskCallouts.push({
      id: `ppm:${oldestOverdueTask.assetId}:${oldestOverdueTask.nextDueDate}`,
      severity:
        oldestOverdueTask.sfg20Tier === 'Statutory' || oldestOverdueTask.sfg20Tier === 'Mandatory'
          ? 'critical'
          : 'warning',
      category: 'ppm',
      title: `Oldest Overdue ${oldestOverdueTask.sfg20Tier} PPM`,
      detail: `${oldestOverdueTask.taskName} on ${oldestOverdueTask.assetCode} — ${oldestOverdueTask.daysOverdue}d overdue (due ${oldestOverdueTask.nextDueDate})`,
      assetId: oldestOverdueTask.assetId,
      assetCode: oldestOverdueTask.assetCode,
    });
  }
  if (openRemedialsCount > 0) {
    riskCallouts.push({
      id: 'remedials:open',
      severity: criticalOpenCount > 0 ? 'critical' : 'warning',
      category: 'remedial',
      title: `${openRemedialsCount} Open Remedial${openRemedialsCount === 1 ? '' : 's'} / Active Fault${openRemedialsCount === 1 ? '' : 's'}`,
      detail:
        criticalOpenCount > 0
          ? `${criticalOpenCount} marked Emergency or Urgent across this ${isGroupMode ? 'plant group' : 'asset'}.`
          : `Active reactive or contractor remedial work requires sign-off.`,
    });
  }
  if (lifecycle.isPastEndOfLife || lifecycle.isNearEndOfLife) {
    riskCallouts.push({
      id: 'lifecycle:eol',
      severity: lifecycle.isPastEndOfLife ? 'critical' : 'warning',
      category: 'lifecycle',
      title: lifecycle.isPastEndOfLife
        ? 'Expected Service Life Exceeded'
        : 'Approaching End of Service Life',
      detail: lifecycle.worstCaseAsset
        ? `${lifecycle.worstCaseAsset.assetCode} at ${lifecycle.worstCaseAsset.elapsedPct}% of expected lifespan (${lifecycle.remainingLabel}).`
        : `${lifecycle.rawElapsedPct}% elapsed (${lifecycle.remainingLabel}).`,
      assetId: lifecycle.worstCaseAsset?.assetId,
      assetCode: lifecycle.worstCaseAsset?.assetCode,
    });
  }

  const title = isGroupMode
    ? input.activeGroup!.name
    : input.activeAsset?.assetDescription || 'Select an Asset or Plant Group';
  const subtitle = isGroupMode
    ? `${scopedAssets.length} sub-asset${scopedAssets.length === 1 ? '' : 's'} · ${input.activeGroup!.assetSystem}`
    : input.activeAsset
    ? `${input.activeAsset.assetSystem}${input.activeAsset.manufacturer ? ` · ${input.activeAsset.manufacturer}` : ''}${input.activeAsset.modelNumber ? ` ${input.activeAsset.modelNumber}` : ''}`
    : 'Choose any asset or system group to inspect full 360° telemetry.';

  return {
    mode: isGroupMode ? 'group' : 'single',
    title,
    subtitle,
    code: isGroupMode ? input.activeGroup!.code : input.activeAsset?.assetCode || '—',
    building: isGroupMode
      ? input.activeGroup!.building
      : input.activeAsset?.building || 'Unassigned',
    location: isGroupMode
      ? input.activeGroup!.location
      : input.activeAsset?.location || 'Location not set',
    assetSystem: isGroupMode
      ? input.activeGroup!.assetSystem
      : input.activeAsset?.assetSystem || 'General Building Services',
    scopedAssets,
    isEmptyGroup: isGroupMode && scopedAssets.length === 0,
    isSingleItemGroup: isGroupMode && scopedAssets.length === 1,
    lifecycle,
    ppmCompliance,
    reactives,
    costing,
    vault,
    timeline,
    timelineCounts,
    subAssetRisks,
    riskCallouts,
  };
}
