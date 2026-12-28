import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ContractorContract,
  ContractorContractStatus,
  ContractorSupplier,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import { doesAssetMatchContractor, sanitizeDocId } from './storage';

function getSyncedReactiveJobIdForCalloutLocal(calloutId: string): string {
  return sanitizeDocId(`callout-${calloutId}`);
}

export const DEFAULT_CONTRACT_EXPIRY_THRESHOLD_DAYS = 30;
export const CONTRACT_EXPIRY_THRESHOLD_OPTIONS = [30, 60, 90] as const;

export interface EvaluatedContractorContract {
  contract: ContractorContract;
  computedStatus: ContractorContractStatus;
  daysRemaining: number | null; // negative when overdue, null when no endDate
  daysOverdue: number; // > 0 when expired
  hasEndDate: boolean;
  isVirtualLegacy?: boolean;
}

export interface ContractValidationResult {
  valid: boolean;
  errors: string[];
}

export type ContractorCalloutHistoryType = 'Asset' | 'Breakdown' | 'PPM';

export interface ContractorCalloutHistoryItem {
  id: string;
  dedupeKey: string;
  type: ContractorCalloutHistoryType;
  timestamp: string; // ISO date or datetime
  timestampMs: number;
  reference: string;
  summary: string;
  status: string;
  priority?: string;
  assetId?: string;
  assetCode?: string;
  assetName?: string;
  site: string;
  location?: string;
  // Underlying linked objects for click-to-open drawers
  linkedAsset?: AssetItem;
  linkedCallout?: CalloutRecord;
  linkedReactiveJob?: ReactiveBreakdownJob;
}

export interface ContractorCalloutHistoryResult {
  items: ContractorCalloutHistoryItem[];
  counts: {
    total: number;
    breakdowns: number;
    ppms: number;
    assets: number;
    assetsAffected: number;
  };
}

export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(val?: string | null): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const ms = Date.parse(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(ms);
}

export function diffDaysIso(targetIso: string, baseIso: string): number | null {
  if (!isValidIsoDate(targetIso) || !isValidIsoDate(baseIso)) return null;
  const targetMs = Date.parse(`${targetIso.trim()}T00:00:00Z`);
  const baseMs = Date.parse(`${baseIso.trim()}T00:00:00Z`);
  return Math.round((targetMs - baseMs) / (24 * 60 * 60 * 1000));
}

export function formatContractDateUk(iso?: string | null): string {
  if (!iso || !isValidIsoDate(iso)) return 'No end date set';
  const [y, m, d] = iso.trim().split('-');
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const idx = Number(m) - 1;
  if (idx < 0 || idx > 11) return iso;
  return `${d} ${months[idx]} ${y}`;
}

/**
 * Dynamically calculates contract status from endDate relative to todayIso.
 * Preserves explicit 'Renewed' historical status for superseded agreements.
 */
export function evaluateContractStatus(
  contract: ContractorContract,
  options?: { todayIso?: string; warningThresholdDays?: number }
): EvaluatedContractorContract {
  const todayIso = options?.todayIso || getTodayIsoLocal();
  const threshold =
    options?.warningThresholdDays && options.warningThresholdDays > 0
      ? options.warningThresholdDays
      : DEFAULT_CONTRACT_EXPIRY_THRESHOLD_DAYS;

  const endDate = contract.endDate?.trim() || null;
  const hasEndDate = Boolean(endDate && isValidIsoDate(endDate));
  const daysRemaining = hasEndDate && endDate ? diffDaysIso(endDate, todayIso) : null;
  const daysOverdue = daysRemaining !== null && daysRemaining < 0 ? Math.abs(daysRemaining) : 0;

  if (contract.status === 'Renewed') {
    return {
      contract,
      computedStatus: 'Renewed',
      daysRemaining,
      daysOverdue,
      hasEndDate,
    };
  }

  let computedStatus: ContractorContractStatus = 'Active';
  if (daysRemaining !== null) {
    if (daysRemaining < 0) {
      computedStatus = 'Expired';
    } else if (daysRemaining <= threshold) {
      computedStatus = 'Expiring Soon';
    } else {
      computedStatus = 'Active';
    }
  }

  return {
    contract,
    computedStatus,
    daysRemaining,
    daysOverdue,
    hasEndDate,
  };
}

/**
 * Returns all contracts for a contractor, seamlessly synthesizing a primary view
 * from legacy `contractStartDate` / `contractEndDate` / `contractRenewalDate` fields
 * when the `contracts` array has not yet been populated.
 */
export function getContractorContractsList(
  contractor: ContractorSupplier,
  options?: { todayIso?: string; warningThresholdDays?: number }
): EvaluatedContractorContract[] {
  const threshold =
    options?.warningThresholdDays ??
    contractor.contractExpiryThresholdDays ??
    DEFAULT_CONTRACT_EXPIRY_THRESHOLD_DAYS;
  const todayIso = options?.todayIso || getTodayIsoLocal();

  if (Array.isArray(contractor.contracts) && contractor.contracts.length > 0) {
    return contractor.contracts
      .map((c) => evaluateContractStatus(c, { todayIso, warningThresholdDays: threshold }))
      .sort((a, b) => {
        // Non-renewed primary first, then newest start date first
        const aRenewed = a.computedStatus === 'Renewed' ? 1 : 0;
        const bRenewed = b.computedStatus === 'Renewed' ? 1 : 0;
        if (aRenewed !== bRenewed) return aRenewed - bRenewed;
        if (Boolean(a.contract.isPrimary) !== Boolean(b.contract.isPrimary)) {
          return a.contract.isPrimary ? -1 : 1;
        }
        return (b.contract.startDate || '').localeCompare(a.contract.startDate || '');
      });
  }

  // Legacy fallback: synthesize virtual primary contract from legacy fields if any date exists
  const legacyEnd = contractor.contractEndDate || contractor.contractRenewalDate || null;
  const legacyStart = contractor.contractStartDate || '';
  if (legacyStart || legacyEnd) {
    const virtualContract: ContractorContract = {
      contractId: `legacy-${contractor.id}`,
      contractRef: contractor.accountNumber ? `SLA-${contractor.accountNumber}` : undefined,
      title: `${contractor.tradeCategory || 'Maintenance'} Service Agreement`,
      startDate: legacyStart,
      endDate: legacyEnd,
      noticePeriodDays: contractor.contractNoticePeriodDays,
      status: 'Active',
      scopeSummary: contractor.slaLevel || undefined,
      isPrimary: true,
    };
    return [
      {
        ...evaluateContractStatus(virtualContract, {
          todayIso,
          warningThresholdDays: threshold,
        }),
        isVirtualLegacy: true,
      },
    ];
  }

  return [];
}

/**
 * Resolves the contractor's current primary/active contract view for directory columns & summary cards.
 */
export function resolvePrimaryContractorContract(
  contractor: ContractorSupplier,
  options?: { todayIso?: string; warningThresholdDays?: number }
): EvaluatedContractorContract | null {
  const list = getContractorContractsList(contractor, options);
  if (list.length === 0) return null;
  const nonRenewed = list.filter((item) => item.computedStatus !== 'Renewed');
  if (nonRenewed.length > 0) {
    return nonRenewed.find((item) => item.contract.isPrimary) || nonRenewed[0];
  }
  return list[0];
}

/**
 * Validates a contract before create/edit/renewal:
 * - Requires title & valid startDate
 * - Rejects endDate < startDate
 * - Rejects negative notice periods
 * - Prevents overlapping active (non-Renewed) contract date ranges for the same contractor
 */
export function validateContractorContract(
  draft: {
    contractId?: string;
    title: string;
    startDate: string;
    endDate?: string | null;
    noticePeriodDays?: number | null;
    status: ContractorContractStatus;
  },
  existingContracts: ContractorContract[],
  options?: { ignoreContractIds?: string[] }
): ContractValidationResult {
  const errors: string[] = [];
  const title = (draft.title || '').trim();
  const startDate = (draft.startDate || '').trim();
  const endDate = draft.endDate ? draft.endDate.trim() : '';

  if (!title) {
    errors.push('Contract title / description is required.');
  }

  if (!startDate || !isValidIsoDate(startDate)) {
    errors.push('A valid Contract Start Date (YYYY-MM-DD) is required.');
  }

  if (endDate && !isValidIsoDate(endDate)) {
    errors.push('Contract End Date must be a valid date (YYYY-MM-DD) or left blank.');
  }

  if (isValidIsoDate(startDate) && endDate && isValidIsoDate(endDate) && endDate < startDate) {
    errors.push('Contract End Date cannot be earlier than the Start Date.');
  }

  if (
    draft.noticePeriodDays !== undefined &&
    draft.noticePeriodDays !== null &&
    (!Number.isFinite(draft.noticePeriodDays) ||
      draft.noticePeriodDays < 0 ||
      draft.noticePeriodDays > 730)
  ) {
    errors.push('Notice period must be between 0 and 730 days.');
  }

  // Overlap check against other non-Renewed contracts
  if (draft.status !== 'Renewed' && isValidIsoDate(startDate) && (!endDate || isValidIsoDate(endDate))) {
    const ignored = new Set<string>(options?.ignoreContractIds || []);
    if (draft.contractId) ignored.add(draft.contractId);

    const draftEndComparable = endDate || '9999-12-31';

    for (const existing of existingContracts) {
      if (ignored.has(existing.contractId)) continue;
      if (existing.status === 'Renewed') continue;
      if (!isValidIsoDate(existing.startDate)) continue;

      const existingStart = existing.startDate.trim();
      const existingEndComparable =
        existing.endDate && isValidIsoDate(existing.endDate)
          ? existing.endDate.trim()
          : '9999-12-31';

      const overlaps = startDate <= existingEndComparable && existingStart <= draftEndComparable;
      if (overlaps) {
        errors.push(
          `Contract dates overlap with existing agreement "${existing.title}" (${formatContractDateUk(existing.startDate)} → ${formatContractDateUk(existing.endDate)}). Mark the prior contract as Renewed or adjust dates.`
        );
        break;
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Syncs denormalized primary contract fields (`contractStartDate`, `contractEndDate`,
 * `contractRenewalDate`, `contractNoticePeriodDays`) onto a ContractorSupplier whenever
 * its `contracts` list is saved so legacy views & exports stay seamlessly in sync.
 */
export function syncContractorWithContracts(
  contractor: ContractorSupplier,
  contracts: ContractorContract[],
  options?: { todayIso?: string; warningThresholdDays?: number }
): ContractorSupplier {
  const cleanedContracts = contracts.map((c) => {
    const evalResult = evaluateContractStatus(c, options);
    return {
      ...c,
      endDate: c.endDate?.trim() ? c.endDate.trim() : null,
      status: evalResult.computedStatus,
    };
  });

  const nextContractor: ContractorSupplier = {
    ...contractor,
    contracts: cleanedContracts,
    updatedAt: new Date().toISOString(),
  };

  const primary = resolvePrimaryContractorContract(nextContractor, options);
  if (primary) {
    nextContractor.contractStartDate = primary.contract.startDate || undefined;
    nextContractor.contractEndDate = primary.contract.endDate || undefined;
    nextContractor.contractRenewalDate = primary.contract.endDate || undefined;
    nextContractor.contractNoticePeriodDays = primary.contract.noticePeriodDays;
  } else {
    nextContractor.contractStartDate = undefined;
    nextContractor.contractEndDate = undefined;
    nextContractor.contractRenewalDate = undefined;
    nextContractor.contractNoticePeriodDays = undefined;
  }

  return nextContractor;
}

/**
 * Helper to check whether a record belongs to the requested tenantId when tenant metadata is present.
 */
function matchesTenantScope(recordOrgId: string | undefined, tenantId?: string): boolean {
  if (!tenantId) return true;
  if (!recordOrgId) return true;
  return recordOrgId.trim().toLowerCase() === tenantId.trim().toLowerCase();
}

function parseTimestampMs(raw?: string): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ms = Date.parse(`${trimmed}T00:00:00Z`);
    return Number.isNaN(ms) ? 0 : ms;
  }
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Aggregates and deduplicates a contractor's unified Call-Out History across:
 * 1. Breakdowns (External CalloutRecords + contractor-linked ReactiveBreakdownJobs)
 * 2. PPMs (Completed PPM maintenance logs + scheduled PPM regimes / asset schedules)
 * 3. Assets (Asset-linked service/call-out maintenance logs where contractor attended/was assigned)
 */
export function aggregateContractorCalloutHistory(params: {
  contractor: ContractorSupplier;
  tenantId?: string;
  assets: AssetItem[];
  ppmRegimes?: AssetPpmRegime[];
  callouts?: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  todayIso?: string;
}): ContractorCalloutHistoryResult {
  const {
    contractor,
    tenantId,
    assets = [],
    ppmRegimes = [],
    callouts = [],
    reactiveJobs = [],
    todayIso = getTodayIsoLocal(),
  } = params;

  const contractorId = contractor.id.trim();
  const contractorName = contractor.companyName.trim();
  const contractorNameLower = contractorName.toLowerCase();

  // Enforce tenant check on the contractor itself if orgId is present
  if (!matchesTenantScope(contractor.orgId, tenantId)) {
    return {
      items: [],
      counts: { total: 0, breakdowns: 0, ppms: 0, assets: 0, assetsAffected: 0 },
    };
  }

  const assetById = new Map<string, AssetItem>();
  const assetByCode = new Map<string, AssetItem>();
  for (const a of assets) {
    assetById.set(a.id, a);
    if (a.assetCode) {
      assetByCode.set(a.assetCode.trim().toLowerCase(), a);
    }
  }

  const matchesContractorName = (candidate?: string): boolean => {
    if (!candidate) return false;
    const trimmed = candidate.trim();
    if (!trimmed) return false;
    return (
      trimmed.toLowerCase() === contractorNameLower ||
      doesAssetMatchContractor(trimmed, contractorName)
    );
  };

  const items: ContractorCalloutHistoryItem[] = [];
  const seenKeys = new Set<string>();
  const seenCalloutIds = new Set<string>();
  const seenBreakdownRefs = new Set<string>();
  const affectedAssetKeys = new Set<string>();

  const pushUnique = (item: ContractorCalloutHistoryItem) => {
    if (seenKeys.has(item.dedupeKey)) return;
    seenKeys.add(item.dedupeKey);
    items.push(item);
    const assetKey = item.assetId || item.assetCode?.toLowerCase();
    if (assetKey) affectedAssetKeys.add(assetKey);
  };

  // 1. BREAKDOWNS — External Contractor Callouts (`CalloutRecord`)
  for (const c of callouts) {
    if (c.assignmentType === 'in_house') continue;
    const matched =
      (c.contractorId && c.contractorId.trim() === contractorId) ||
      matchesContractorName(c.contractorName);
    if (!matched) continue;

    seenCalloutIds.add(c.id);
    if (c.referenceNumber) {
      seenBreakdownRefs.add(c.referenceNumber.trim().toLowerCase());
    }

    const linkedAsset =
      (c.assetId && assetById.get(c.assetId)) ||
      (c.assetCode && assetByCode.get(c.assetCode.trim().toLowerCase())) ||
      undefined;

    const statusLabel =
      c.status === 'closed' || c.isResolved
        ? 'Completed'
        : c.status === 'ongoing' || c.contractorAttended
        ? 'In Progress'
        : 'Reported';

    const ts = c.calloutDateTime || c.updatedAt || '';
    pushUnique({
      id: `breakdown:callout:${c.id}`,
      dedupeKey: `callout:${c.id}`,
      type: 'Breakdown',
      timestamp: ts,
      timestampMs: parseTimestampMs(ts),
      reference: c.referenceNumber || c.id,
      summary: c.defectDescription || 'Contractor breakdown call-out',
      status: statusLabel,
      priority: c.priority,
      assetId: linkedAsset?.id || (c.assetCode !== 'SITE-GEN' ? c.assetId : undefined),
      assetCode:
        linkedAsset?.assetCode ||
        (c.assetCode && c.assetCode !== 'SITE-GEN' ? c.assetCode : undefined),
      assetName: linkedAsset?.assetDescription || c.assetDescription,
      site: c.building || linkedAsset?.building || 'General Site',
      location: c.location || linkedAsset?.location,
      linkedAsset,
      linkedCallout: c,
    });
  }

  // 1b. BREAKDOWNS — ReactiveBreakdownJobs linked to contractor (deduplicated against Callouts)
  for (const j of reactiveJobs) {
    if (!matchesTenantScope(j.tenantId, tenantId)) continue;
    if (j.escalatedCalloutId && seenCalloutIds.has(j.escalatedCalloutId)) continue;
    const syncedMatch = Array.from(seenCalloutIds).some(
      (cid) => getSyncedReactiveJobIdForCalloutLocal(cid) === j.id
    );
    if (syncedMatch) continue;

    const matched = matchesContractorName(j.assignedEngineerName);
    if (!matched) continue;

    if (j.referenceNumber) {
      seenBreakdownRefs.add(j.referenceNumber.trim().toLowerCase());
    }

    const linkedAsset =
      (j.assetId && assetById.get(j.assetId)) ||
      (j.assetCode && assetByCode.get(j.assetCode.trim().toLowerCase())) ||
      undefined;

    const statusLabel =
      j.status === 'completed' ? 'Completed' : j.status === 'ongoing' ? 'In Progress' : 'Reported';
    const ts = j.createdAt || j.updatedAt || '';

    pushUnique({
      id: `breakdown:reactive:${j.id}`,
      dedupeKey: `reactive:${j.id}`,
      type: 'Breakdown',
      timestamp: ts,
      timestampMs: parseTimestampMs(ts),
      reference: j.referenceNumber || j.id,
      summary: j.description || 'Reactive breakdown job',
      status: statusLabel,
      priority: j.urgency,
      assetId: linkedAsset?.id || j.assetId,
      assetCode: linkedAsset?.assetCode || j.assetCode,
      assetName: linkedAsset?.assetDescription || j.assetDescription,
      site: j.site || linkedAsset?.building || 'General Site',
      location: j.location || linkedAsset?.location,
      linkedAsset,
      linkedReactiveJob: j,
    });
  }

  // 2. PPMs & ASSET-LINKED CALL-OUT LOGS from Asset maintenance logs
  for (const asset of assets) {
    if (asset.isVirtualParent) continue;
    const isAssetAssignedToContractor = matchesContractorName(asset.assignedTo);

    if (Array.isArray(asset.maintenanceLogs)) {
      for (const log of asset.maintenanceLogs) {
        const performedByMatch = matchesContractorName(log.performedBy);
        const isContractorLog = performedByMatch || (!log.performedBy && isAssetAssignedToContractor);
        if (!isContractorLog) continue;

        // Deduplicate if this log merely mirrors a CalloutRecord already captured above
        const woLower = (log.workOrderNumber || '').trim().toLowerCase();
        if (woLower && seenBreakdownRefs.has(woLower)) continue;

        const isPpmLog = Boolean(
          log.regimeId ||
            log.regimeName ||
            log.scheduledMonth ||
            log.checklistTemplateId ||
            /ppm|service|statutory|inspection/i.test(`${log.notes || ''} ${log.workOrderNumber || ''}`)
        );

        const ts = log.completedDate || log.createdAt || '';
        const type: ContractorCalloutHistoryType = isPpmLog ? 'PPM' : 'Asset';
        const status = log.conditionFound || 'Completed';
        const summary = log.regimeName
          ? `${log.regimeName}${log.notes ? ` — ${log.notes}` : ''}`
          : log.notes || (isPpmLog ? 'Scheduled PPM visit completed' : 'Asset service call-out');

        pushUnique({
          id: `${type.toLowerCase()}:log:${asset.id}:${log.id}`,
          dedupeKey: `asset_log:${asset.id}:${log.id}`,
          type,
          timestamp: ts,
          timestampMs: parseTimestampMs(ts),
          reference: log.workOrderNumber || log.scheduledMonth || asset.assetCode,
          summary,
          status,
          assetId: asset.id,
          assetCode: asset.assetCode,
          assetName: asset.assetDescription,
          site: asset.building || 'General Campus',
          location: asset.location,
          linkedAsset: asset,
        });
      }
    }
  }

  // 3. PPM SCHEDULES — Multi-Frequency Regimes & Assigned Asset PPM Schedules
  const assetsCoveredByRegime = new Set<string>();
  for (const regime of ppmRegimes) {
    if (!regime.active) continue;
    if (!matchesTenantScope(regime.orgId, tenantId)) continue;
    const linkedAsset = assetById.get(regime.assetId);
    if (!linkedAsset || linkedAsset.isVirtualParent) continue;

    const matched =
      matchesContractorName(regime.assignedTo) ||
      (!regime.assignedTo && matchesContractorName(linkedAsset.assignedTo));
    if (!matched) continue;

    assetsCoveredByRegime.add(linkedAsset.id);
    const dueDate = regime.nextDueDate || linkedAsset.nextDueDate || '';
    const isOverdue = Boolean(dueDate && isValidIsoDate(dueDate) && dueDate < todayIso);
    const status = isOverdue ? 'Overdue' : dueDate ? 'Scheduled' : 'Unscheduled';

    pushUnique({
      id: `ppm:regime:${regime.id}`,
      dedupeKey: `ppm_regime:${regime.id}`,
      type: 'PPM',
      timestamp: dueDate || regime.updatedAt || '',
      timestampMs: parseTimestampMs(dueDate || regime.updatedAt),
      reference: `${linkedAsset.assetCode} · ${regime.frequency}`,
      summary: `${regime.regimeName} (${regime.sfg20Tier})`,
      status,
      assetId: linkedAsset.id,
      assetCode: linkedAsset.assetCode,
      assetName: linkedAsset.assetDescription,
      site: linkedAsset.building || 'General Campus',
      location: linkedAsset.location,
      linkedAsset,
    });
  }

  // Fallback for assigned assets without explicit multi-frequency regimes
  for (const asset of assets) {
    if (asset.isVirtualParent) continue;
    if (assetsCoveredByRegime.has(asset.id)) continue;
    if (!matchesContractorName(asset.assignedTo)) continue;
    if (!asset.nextDueDate || !isValidIsoDate(asset.nextDueDate)) continue;

    const isOverdue = asset.nextDueDate < todayIso;
    pushUnique({
      id: `ppm:asset:${asset.id}`,
      dedupeKey: `ppm_asset:${asset.id}:${asset.nextDueDate}`,
      type: 'PPM',
      timestamp: asset.nextDueDate,
      timestampMs: parseTimestampMs(asset.nextDueDate),
      reference: `${asset.assetCode} · ${asset.ppmFrequency}`,
      summary: `${asset.assetDescription} (${asset.sfg20Tier} PPM)`,
      status: isOverdue ? 'Overdue' : 'Scheduled',
      assetId: asset.id,
      assetCode: asset.assetCode,
      assetName: asset.assetDescription,
      site: asset.building || 'General Campus',
      location: asset.location,
      linkedAsset: asset,
    });
  }

  // Sort newest / most recent first
  items.sort((a, b) => b.timestampMs - a.timestampMs || a.reference.localeCompare(b.reference));

  let breakdowns = 0;
  let ppms = 0;
  let assetCallouts = 0;
  for (const item of items) {
    if (item.type === 'Breakdown') breakdowns += 1;
    else if (item.type === 'PPM') ppms += 1;
    else assetCallouts += 1;
  }

  return {
    items,
    counts: {
      total: items.length,
      breakdowns,
      ppms,
      assets: assetCallouts,
      assetsAffected: affectedAssetKeys.size,
    },
  };
}
