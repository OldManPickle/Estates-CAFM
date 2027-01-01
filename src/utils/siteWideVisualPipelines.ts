import type {
  AssetItem,
  AssetNameAliasRule,
  ComplianceDocument,
  ContractorQuote,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  ExplicitAssetGroup,
  PermitToWorkRecord,
  PersonalJob,
  PurchaseOrderRecord,
} from '../types';
import type {
  GenericPipelineFilterTab,
  GenericPipelineRow,
  GenericPipelineStageNode,
  GenericStageDefinition,
} from '../components/shared/VisualLifecyclePipeline';
import {
  resolveGroupedAssetSets,
  type AssetGroupRollupCard,
} from './assetGrouping';
import { computeFireWatchState, formatDurationHm } from './permitToWorkEngine';

function norm(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function fmtGbp(v: number): string {
  return `£${Math.round(Number(v) || 0).toLocaleString('en-GB')}`;
}

function daysBetween(isoDate: string | undefined, now: Date): number | null {
  if (!isoDate) return null;
  const parsed = Date.parse(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
  if (Number.isNaN(parsed)) return null;
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((parsed - todayUtc) / (1000 * 60 * 60 * 24));
}

function fmtShortDate(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
}

function resolveAllGroupedAssetSets(input: {
  assets: AssetItem[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  documents?: ComplianceDocument[];
  purchaseOrders?: PurchaseOrderRecord[];
  now?: Date;
}): AssetGroupRollupCard[] {
  const explicit = resolveGroupedAssetSets({
    mode: 'explicit_groups',
    assets: input.assets,
    explicitGroups: input.explicitGroups,
    aliasRules: input.aliasRules,
    documents: input.documents,
    dataset: { purchaseOrders: input.purchaseOrders || [] },
    referenceDate: input.now,
  });
  const sameName = resolveGroupedAssetSets({
    mode: 'same_name_site',
    assets: input.assets,
    explicitGroups: input.explicitGroups,
    aliasRules: input.aliasRules,
    documents: input.documents,
    dataset: { purchaseOrders: input.purchaseOrders || [] },
    referenceDate: input.now,
  });

  // Merge explicit groups + multi-unit same-name sets (deduped by member signature)
  const seenKeys = new Set<string>();
  const merged: AssetGroupRollupCard[] = [];
  for (const grp of [...explicit, ...sameName]) {
    if (grp.totalUnits < 2 && grp.groupKind !== 'explicit') continue;
    const sig = `${norm(grp.building)}::${grp.memberAssets
      .map((a) => a.id)
      .sort()
      .join(',')}`;
    if (seenKeys.has(sig)) continue;
    seenKeys.add(sig);
    merged.push(grp);
  }
  return merged;
}

function buildAssetToGroupLookup(groups: AssetGroupRollupCard[]): Map<string, AssetGroupRollupCard> {
  const map = new Map<string, AssetGroupRollupCard>();
  for (const grp of groups) {
    for (const member of grp.memberAssets) {
      if (!map.has(member.id)) {
        map.set(member.id, grp);
      }
    }
  }
  return map;
}

// ============================================================================
// 1. SFG20 PPM LIFECYCLE PIPELINE (6 STAGES · SINGLE & GROUPED ASSETS)
// ============================================================================

export const PPM_PIPELINE_STAGES: GenericStageDefinition[] = [
  { stage: 1, shortLabel: 'Scheduled', title: 'Scheduled (SFG20)' },
  { stage: 2, shortLabel: 'Booked', title: 'Owner / Contractor Booked' },
  { stage: 3, shortLabel: 'RAMS & Gate', title: 'RAMS & Gate OK' },
  { stage: 4, shortLabel: 'Checklist', title: 'SFG20 Checklist' },
  { stage: 5, shortLabel: 'Cert to Vault', title: 'Cert to Vault' },
  { stage: 6, shortLabel: 'PO & Closed', title: 'PO & Closed' },
];

export interface PpmPipelineMeta {
  kind: 'single' | 'group';
  asset?: AssetItem;
  group?: AssetGroupRollupCard;
  contractor?: ContractorSupplier | null;
  po?: PurchaseOrderRecord | null;
}

export function buildPpmLifecyclePipeline(input: {
  assets: AssetItem[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  contractors: ContractorSupplier[];
  purchaseOrders: PurchaseOrderRecord[];
  documents: ComplianceDocument[];
  siteVisits?: ContractorSiteVisitRecord[];
  now?: Date;
}): {
  rows: GenericPipelineRow<PpmPipelineMeta>[];
  filterTabs: GenericPipelineFilterTab[];
} {
  const now = input.now || new Date();
  const physicalAssets = input.assets.filter((a) => !a.isVirtualParent && a.assetStatus !== 'Decommissioned');
  const groups = resolveAllGroupedAssetSets({
    assets: input.assets,
    explicitGroups: input.explicitGroups,
    aliasRules: input.aliasRules,
    documents: input.documents,
    purchaseOrders: input.purchaseOrders,
    now,
  });

  const contractorByName = new Map(input.contractors.map((c) => [norm(c.companyName), c]));
  const contractorById = new Map(input.contractors.map((c) => [c.id, c]));

  const resolveContractor = (assignedTo?: string, contractorId?: string): ContractorSupplier | null => {
    if (contractorId && contractorById.has(contractorId)) return contractorById.get(contractorId) || null;
    if (!assignedTo) return null;
    const key = norm(assignedTo);
    if (contractorByName.has(key)) return contractorByName.get(key) || null;
    for (const c of input.contractors) {
      if (norm(c.companyName).includes(key) || key.includes(norm(c.companyName))) return c;
    }
    return null;
  };

  const buildPpmRow = (opts: {
    id: string;
    kind: 'single' | 'group';
    reference: string;
    title: string;
    building: string;
    location: string;
    sfg20Tier: string;
    sfg20Code: string;
    nextDueDate?: string;
    lastCompletedDate?: string;
    assignedTo?: string;
    contractorId?: string;
    asset?: AssetItem;
    group?: AssetGroupRollupCard;
    assetIds: string[];
    unitCount: number;
  }): GenericPipelineRow<PpmPipelineMeta> => {
    const daysDue = daysBetween(opts.nextDueDate, now);
    const isOverdue = daysDue != null && daysDue < 0;
    const isDueSoon = daysDue != null && daysDue >= 0 && daysDue <= 14;
    const isRecentlyCompleted =
      !isOverdue && !isDueSoon && Boolean(opts.lastCompletedDate) && (daysDue == null || daysDue > 14);

    const contractor = resolveContractor(opts.assignedTo, opts.contractorId);
    const isContractor = Boolean(
      contractor || (opts.assignedTo && !norm(opts.assignedTo).includes('in-house') && !norm(opts.assignedTo).includes('estates'))
    );
    const ownerLabel = contractor?.companyName || opts.assignedTo || 'In-House Estates';

    const linkedPos = input.purchaseOrders.filter(
      (po) =>
        po.status !== 'cancelled' &&
        (po.assetId && opts.assetIds.includes(po.assetId) ||
          (Array.isArray(po.additionalAssetIds) && po.additionalAssetIds.some((id) => opts.assetIds.includes(id))))
    );
    const primaryPo = linkedPos.find((po) => po.sourceType === 'ppm') || linkedPos[0] || null;
    const poGross = primaryPo ? Number(primaryPo.grossAmount ?? primaryPo.netAmount ?? 0) : 0;

    const linkedDocs = input.documents.filter((d) => d.assetId && opts.assetIds.includes(d.assetId));
    const hasValidCert = linkedDocs.some((d) => {
      const exp = daysBetween(d.expiryDate, now);
      return exp == null || exp >= 0;
    });
    const hasRams = Boolean(
      !isContractor ||
        linkedDocs.some((d) => norm(d.category).includes('rams')) ||
        (contractor && input.documents.some((d) => d.contractorId === contractor.id && norm(d.category).includes('rams')))
    );

    const blockedVisit = (input.siteVisits || []).find(
      (v) =>
        v.gateStatus === 'blocked' &&
        ((v.assetId && opts.assetIds.includes(v.assetId)) ||
          (contractor && v.contractorId === contractor.id))
    );

    const isStatutoryRed = opts.sfg20Tier === 'Red' || opts.sfg20Tier === 'Statutory';

    const s1: GenericPipelineStageNode = {
      stage: 1,
      shortLabel: 'Scheduled',
      label: `Scheduled (SFG20 ${opts.sfg20Tier})`,
      sublabel: opts.nextDueDate ? `Due ${fmtShortDate(opts.nextDueDate)}` : 'Scheduled',
      state: 'completed',
    };
    const s2: GenericPipelineStageNode = {
      stage: 2,
      shortLabel: 'Booked',
      label: isContractor ? 'Contractor Booked' : 'In-House Assigned',
      sublabel: ownerLabel,
      state: opts.assignedTo || contractor ? 'completed' : 'active',
    };
    const s3: GenericPipelineStageNode = {
      stage: 3,
      shortLabel: 'RAMS & Gate',
      label: isContractor ? 'RAMS & Gate OK' : 'In-House SOP',
      sublabel: blockedVisit
        ? 'Blocked at Gate'
        : isOverdue && isContractor && !hasRams
        ? 'RAMS missing'
        : 'Cleared',
      state: blockedVisit
        ? 'blocked'
        : isOverdue && isContractor && !hasRams
        ? 'blocked'
        : !isContractor
        ? 'skipped'
        : hasRams
        ? 'completed'
        : 'warning',
      badgeText: blockedVisit ? 'Blocked at Gate' : !hasRams && isContractor ? 'RAMS Missing' : undefined,
    };
    const s4: GenericPipelineStageNode = {
      stage: 4,
      shortLabel: 'Checklist',
      label: 'SFG20 Checklist',
      sublabel: isOverdue
        ? `Overdue ${Math.abs(daysDue!)}d`
        : isDueSoon
        ? `Due in ${daysDue}d`
        : isRecentlyCompleted
        ? `Done ${fmtShortDate(opts.lastCompletedDate)}`
        : 'Scheduled',
      state: isOverdue
        ? 'blocked'
        : isDueSoon
        ? 'warning'
        : isRecentlyCompleted
        ? 'completed'
        : 'pending',
      badgeText: isOverdue
        ? `Overdue ${Math.abs(daysDue!)}d`
        : isDueSoon
        ? `Due in ${daysDue}d`
        : undefined,
    };
    const s5: GenericPipelineStageNode = {
      stage: 5,
      shortLabel: 'Cert to Vault',
      label: 'Cert to Vault',
      sublabel:
        s4.state === 'completed'
          ? hasValidCert
            ? 'Cert Vaulted'
            : 'Upload cert due'
          : 'Pending',
      state:
        s4.state !== 'completed'
          ? 'pending'
          : hasValidCert
          ? 'completed'
          : 'active',
      badgeText: s4.state === 'completed' && !hasValidCert ? 'Upload Cert' : undefined,
    };
    const s6: GenericPipelineStageNode = {
      stage: 6,
      shortLabel: 'PO & Closed',
      label: isContractor ? 'PO & Closed' : 'Verified & Closed',
      sublabel:
        s5.state !== 'completed'
          ? 'Pending'
          : !isContractor
          ? 'Closed'
          : primaryPo && (primaryPo.status === 'approved' || primaryPo.status === 'invoiced' || primaryPo.status === 'paid')
          ? `${primaryPo.poNumber} OK`
          : primaryPo
          ? 'PO Pending'
          : 'Closed',
      state:
        s5.state !== 'completed'
          ? 'pending'
          : !isContractor
          ? 'completed'
          : primaryPo && (primaryPo.status === 'draft' || primaryPo.status === 'pending_approval')
          ? 'warning'
          : 'completed',
    };

    const stages = [s1, s2, s3, s4, s5, s6];
    const focus =
      stages.find((s) => s.state === 'blocked') ||
      stages.find((s) => s.state === 'warning') ||
      stages.find((s) => s.state === 'active') ||
      s6;

    const isBlockedRow = stages.some((s) => s.state === 'blocked');
    const isWarningRow = !isBlockedRow && stages.some((s) => s.state === 'warning');
    const isCompleted = s6.state === 'completed';

    const nextAction = isBlockedRow
      ? { id: 'resolve_overdue', label: 'Resolve Overdue', tone: 'danger' as const }
      : s4.state === 'warning' || s4.state === 'active'
      ? { id: 'complete_ppm', label: 'Complete Checklist', tone: 'amber' as const }
      : s5.state === 'active'
      ? { id: 'upload_cert', label: 'Upload Cert', tone: 'emerald' as const }
      : s6.state === 'warning'
      ? { id: 'approve_po', label: 'Approve PO', tone: 'primary' as const }
      : { id: 'complete_ppm', label: 'Sign Off PPM', tone: 'neutral' as const };

    const filterTags: string[] = [];
    if (opts.kind === 'group') filterTags.push('grouped');
    else filterTags.push('single');
    if (isOverdue || isBlockedRow) filterTags.push('overdue');
    if (isDueSoon) filterTags.push('due_soon');
    if (isContractor) filterTags.push('contractor');
    else filterTags.push('in_house');
    if (isCompleted) filterTags.push('completed');

    return {
      id: opts.id,
      reference: opts.reference,
      title: opts.title,
      subtitle: `${opts.building}${opts.location ? ` · ${opts.location}` : ''} · SFG20 ${opts.sfg20Code}`,
      badgeTag: `${isStatutoryRed ? 'SFG20 RED · STATUTORY' : `SFG20 ${opts.sfg20Tier.toUpperCase()}`}${opts.kind === 'group' ? ` · GROUP (${opts.unitCount})` : ''}`,
      badgeTone: isBlockedRow ? 'danger' : isStatutoryRed || isWarningRow ? 'amber' : 'emerald',
      assetOrGroupChip: {
        label: opts.kind === 'group' ? `Group: ${opts.title} (${opts.unitCount} units)` : opts.reference,
        isGroup: opts.kind === 'group',
      },
      extraHeroChips: [
        ...(poGross > 0 ? [{ label: `PO: ${fmtGbp(poGross)}`, tone: 'emerald' as const }] : []),
        { label: opts.nextDueDate ? `Due ${fmtShortDate(opts.nextDueDate)}` : 'Scheduled', tone: isOverdue ? 'danger' as const : isDueSoon ? 'amber' as const : 'neutral' as const },
      ],
      ownerLabel,
      ownerSubLabel: isContractor ? 'Contractor' : 'In-House',
      isOwnerAlert: Boolean(blockedVisit),
      stages,
      currentStage: focus.stage,
      currentStageCaption: focus.badgeText || focus.sublabel,
      paperworkLines: [
        {
          text: s4.state === 'completed' ? 'CHECKLIST: Done' : isOverdue ? 'CHECKLIST: Overdue' : 'CHECKLIST: Pending',
          tone: s4.state === 'completed' ? 'ok' : isOverdue ? 'bad' : 'warn',
        },
        {
          text: hasValidCert ? 'CERT: Vaulted' : 'CERT: Pending',
          tone: hasValidCert ? 'ok' : isOverdue ? 'bad' : 'warn',
        },
        {
          text: primaryPo ? `PO: ${fmtGbp(poGross)}` : isContractor ? 'PO: Contract' : 'PO: In-House',
          tone: primaryPo ? 'ok' : 'neutral',
          mono: Boolean(primaryPo),
        },
      ],
      valuePrimary: poGross > 0 ? fmtGbp(poGross) : isContractor ? 'Contract' : 'In-House',
      valueSecondary: opts.kind === 'group' ? `${opts.unitCount} assets` : undefined,
      nextAction,
      updatedLabel: opts.nextDueDate ? `Due ${fmtShortDate(opts.nextDueDate)}` : 'Active Schedule',
      hasException: isBlockedRow || isWarningRow,
      isBlockedRow,
      isWarningRow,
      isCompleted,
      filterTags,
      searchHaystack: [opts.reference, opts.title, opts.building, opts.location, opts.sfg20Code, ownerLabel, opts.sfg20Tier]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      meta: {
        kind: opts.kind,
        asset: opts.asset,
        group: opts.group,
        contractor,
        po: primaryPo,
      },
    };
  };

  const rows: GenericPipelineRow<PpmPipelineMeta>[] = [];

  // Grouped Asset PPM rows (Explicit & Same-Name Sets)
  for (const grp of groups) {
    const earliestDue = grp.memberAssets
      .map((a) => a.nextDueDate)
      .filter(Boolean)
      .sort()[0];
    const latestCompleted = grp.memberAssets
      .map((a) => a.lastCompletedDate)
      .filter(Boolean)
      .sort()
      .reverse()[0];
    const leadAsset = grp.memberAssets[0];
    rows.push(
      buildPpmRow({
        id: `ppm-grp-${grp.id}`,
        kind: 'group',
        reference: grp.code,
        title: grp.name,
        building: grp.building,
        location: grp.location,
        sfg20Tier: leadAsset?.sfg20Tier || 'Amber',
        sfg20Code: leadAsset?.sfg20Code || 'ZZ',
        nextDueDate: earliestDue,
        lastCompletedDate: latestCompleted,
        assignedTo: leadAsset?.assignedTo,
        contractorId: leadAsset?.contractorId,
        group: grp,
        asset: leadAsset,
        assetIds: grp.memberAssets.map((a) => a.id),
        unitCount: grp.totalUnits,
      })
    );
  }

  // Individual Serial-Level Asset PPM rows
  for (const asset of physicalAssets) {
    rows.push(
      buildPpmRow({
        id: `ppm-ast-${asset.id}`,
        kind: 'single',
        reference: asset.assetCode,
        title: asset.assetDescription,
        building: asset.building,
        location: asset.location,
        sfg20Tier: asset.sfg20Tier || 'Amber',
        sfg20Code: asset.sfg20Code || 'ZZ',
        nextDueDate: asset.nextDueDate,
        lastCompletedDate: asset.lastCompletedDate,
        assignedTo: asset.assignedTo,
        contractorId: asset.contractorId,
        asset,
        assetIds: [asset.id],
        unitCount: 1,
      })
    );
  }

  rows.sort((a, b) => {
    if (Boolean(a.isBlockedRow) !== Boolean(b.isBlockedRow)) return a.isBlockedRow ? -1 : 1;
    if (Boolean(a.isWarningRow) !== Boolean(b.isWarningRow)) return a.isWarningRow ? -1 : 1;
    if (a.meta.kind !== b.meta.kind) return a.meta.kind === 'group' ? -1 : 1;
    return a.reference.localeCompare(b.reference);
  });

  const filterTabs: GenericPipelineFilterTab[] = [
    { id: 'all', label: 'All', count: rows.length },
    { id: 'grouped', label: 'Grouped Assets', count: rows.filter((r) => r.filterTags.includes('grouped')).length, dotTone: 'emerald' },
    { id: 'overdue', label: 'Overdue', count: rows.filter((r) => r.filterTags.includes('overdue')).length, dotTone: 'rose' },
    { id: 'due_soon', label: 'Due ≤14d', count: rows.filter((r) => r.filterTags.includes('due_soon')).length, dotTone: 'amber' },
    { id: 'in_house', label: 'In-House', count: rows.filter((r) => r.filterTags.includes('in_house')).length },
    { id: 'contractor', label: 'Contractor', count: rows.filter((r) => r.filterTags.includes('contractor')).length },
  ];

  return { rows, filterTabs };
}

// ============================================================================
// 2. COMMERCIAL, QUOTES & POs PIPELINE (6 STAGES · MULTI/GROUPED ASSET POs)
// ============================================================================

export const COMMERCIAL_PIPELINE_STAGES: GenericStageDefinition[] = [
  { stage: 1, shortLabel: 'Job / Asset', title: 'Job & Asset Linked' },
  { stage: 2, shortLabel: 'Quotes', title: 'Quotes Compared' },
  { stage: 3, shortLabel: 'PO Approved', title: 'PO Approved' },
  { stage: 4, shortLabel: 'On Site', title: 'Verified On Site' },
  { stage: 5, shortLabel: '3-Way Match', title: '3-Way Match' },
  { stage: 6, shortLabel: 'Paid', title: 'Paid & Synced' },
];

export interface CommercialPipelineMeta {
  kind: 'po' | 'quote';
  po?: PurchaseOrderRecord;
  quote?: ContractorQuote;
  contractor?: ContractorSupplier | null;
  asset?: AssetItem | null;
}

export function buildCommercialPoPipeline(input: {
  purchaseOrders: PurchaseOrderRecord[];
  quotes: ContractorQuote[];
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  siteVisits?: ContractorSiteVisitRecord[];
}): {
  rows: GenericPipelineRow<CommercialPipelineMeta>[];
  filterTabs: GenericPipelineFilterTab[];
  totalValueGbp: number;
} {
  const assetById = new Map(input.assets.map((a) => [a.id, a]));
  const contractorById = new Map(input.contractors.map((c) => [c.id, c]));
  const contractorByName = new Map(input.contractors.map((c) => [norm(c.companyName), c]));
  const quoteById = new Map(input.quotes.map((q) => [q.id, q]));
  const assetToGroup = buildAssetToGroupLookup(
    resolveAllGroupedAssetSets({
      assets: input.assets,
      explicitGroups: input.explicitGroups,
      aliasRules: input.aliasRules,
      purchaseOrders: input.purchaseOrders,
    })
  );

  const rows: GenericPipelineRow<CommercialPipelineMeta>[] = [];
  const consumedQuoteIds = new Set<string>();

  // 1. Purchase Orders
  for (const po of input.purchaseOrders) {
    if (po.status === 'cancelled') continue;
    const linkedQuote =
      (po.quoteId ? quoteById.get(po.quoteId) : undefined) ||
      input.quotes.find((q) => q.linkedPoId === po.id) ||
      null;
    if (linkedQuote) consumedQuoteIds.add(linkedQuote.id);

    const contractor =
      (po.contractorId ? contractorById.get(po.contractorId) : undefined) ||
      contractorByName.get(norm(po.contractorName)) ||
      null;
    const primaryAsset = po.assetId ? assetById.get(po.assetId) || null : null;
    const assetGroup = primaryAsset ? assetToGroup.get(primaryAsset.id) || null : null;
    const totalLinkedAssets =
      (po.assetId ? 1 : 0) + (Array.isArray(po.additionalAssetIds) ? po.additionalAssetIds.length : 0);
    const isGroupedMultiAsset =
      totalLinkedAssets > 1 || (Array.isArray(po.assetCostAllocations) && po.assetCostAllocations.length > 1);

    const linkedVisit = (input.siteVisits || []).find(
      (v) => v.purchaseOrderId === po.id || norm(v.purchaseOrderNumber) === norm(po.poNumber)
    );

    const poGross = Number(po.grossAmount ?? po.netAmount ?? 0) || 0;
    const quotedGross = linkedQuote
      ? Number(linkedQuote.grossAmount ?? linkedQuote.netAmount ?? 0)
      : Number(po.quotedAmount || 0);
    const invGross =
      Number(po.invoicedGrossAmount ?? po.invoicedNetAmount ?? 0) ||
      (po.status === 'invoiced' || po.status === 'paid' ? poGross : 0);

    const varianceVsQuote = quotedGross > 0 ? Math.round((poGross - quotedGross) * 100) / 100 : 0;
    const varianceVsPo = invGross > 0 ? Math.round((invGross - poGross) * 100) / 100 : 0;
    const hasOverBudget = varianceVsQuote > 0 || varianceVsPo > 0;
    const overVarianceAmt = Math.max(varianceVsQuote, varianceVsPo);

    const isApprovedOrBeyond =
      po.status === 'approved' || po.status === 'issued' || po.status === 'invoiced' || po.status === 'paid';
    const isPaid = po.status === 'paid';
    const isInvoiced = po.status === 'invoiced' || isPaid;

    const s1: GenericPipelineStageNode = {
      stage: 1,
      shortLabel: 'Job / Asset',
      label: 'Job & Asset Linked',
      sublabel: isGroupedMultiAsset
        ? `${Math.max(totalLinkedAssets, po.assetCostAllocations?.length || 2)} Assets Split`
        : po.assetCode || po.building || 'Linked',
      state: 'completed',
    };
    const s2: GenericPipelineStageNode = {
      stage: 2,
      shortLabel: 'Quotes',
      label: linkedQuote ? `${linkedQuote.quoteNumber} Agreed` : 'Rate Agreed',
      sublabel: quotedGross > 0 ? `Quoted ${fmtGbp(quotedGross)}` : 'Direct PO',
      state: 'completed',
    };
    const s3: GenericPipelineStageNode = {
      stage: 3,
      shortLabel: 'PO Approved',
      label: po.status === 'rejected' ? 'PO Rejected' : 'PO Approved',
      sublabel: isApprovedOrBeyond ? `Approved ${fmtGbp(poGross)}` : 'Awaiting approval',
      state:
        po.status === 'rejected'
          ? 'blocked'
          : isApprovedOrBeyond
          ? 'completed'
          : 'warning',
      badgeText: po.status === 'rejected' ? 'Rejected' : !isApprovedOrBeyond ? 'Approval Needed' : undefined,
    };
    const s4: GenericPipelineStageNode = {
      stage: 4,
      shortLabel: 'On Site',
      label: 'Verified On Site',
      sublabel: linkedVisit
        ? linkedVisit.durationMinutes
          ? `${formatDurationHm(linkedVisit.durationMinutes)} logged`
          : linkedVisit.gateStatus === 'on_site'
          ? 'On Site Now'
          : 'Visited'
        : isInvoiced
        ? 'Work Complete'
        : 'Awaiting visit',
      state:
        !isApprovedOrBeyond
          ? 'pending'
          : linkedVisit?.gateStatus === 'blocked'
          ? 'blocked'
          : linkedVisit?.gateStatus === 'on_site'
          ? 'active'
          : linkedVisit || isInvoiced
          ? 'completed'
          : 'active',
    };
    const s5: GenericPipelineStageNode = {
      stage: 5,
      shortLabel: '3-Way Match',
      label: '3-Way Match',
      sublabel: hasOverBudget
        ? `+${fmtGbp(overVarianceAmt)} Variance`
        : isInvoiced
        ? '100% Matched'
        : 'Awaiting invoice',
      state:
        !isApprovedOrBeyond
          ? 'pending'
          : hasOverBudget && !isPaid
          ? overVarianceAmt > 250
            ? 'blocked'
            : 'warning'
          : isInvoiced
          ? 'completed'
          : s4.state === 'completed'
          ? 'active'
          : 'pending',
      badgeText: hasOverBudget && !isPaid ? `+${fmtGbp(overVarianceAmt)} vs Quote` : undefined,
    };
    const s6: GenericPipelineStageNode = {
      stage: 6,
      shortLabel: 'Paid',
      label: 'Paid & Synced',
      sublabel: isPaid ? (po.paidDate ? `Paid ${fmtShortDate(po.paidDate)}` : 'Paid') : 'Awaiting payment',
      state: isPaid ? 'completed' : isInvoiced ? 'active' : 'pending',
    };

    const stages = [s1, s2, s3, s4, s5, s6];
    const focus =
      stages.find((s) => s.state === 'blocked') ||
      stages.find((s) => s.state === 'warning') ||
      stages.find((s) => s.state === 'active') ||
      s6;

    const isBlockedRow = stages.some((s) => s.state === 'blocked');
    const isWarningRow = !isBlockedRow && stages.some((s) => s.state === 'warning');

    const nextAction =
      po.status === 'pending_approval' || po.status === 'draft'
        ? { id: 'approve_po', label: `Approve PO (${fmtGbp(poGross)})`, tone: 'emerald' as const }
        : hasOverBudget && !isPaid
        ? { id: 'review_variance', label: `Review +${fmtGbp(overVarianceAmt)}`, tone: 'amber' as const }
        : po.status === 'invoiced'
        ? { id: 'inspect_po', label: 'Mark Paid', tone: 'neutral' as const }
        : { id: 'inspect_po', label: 'Inspect PO', tone: 'neutral' as const };

    const filterTags: string[] = [];
    if (po.status === 'pending_approval' || po.status === 'draft') filterTags.push('po_approval');
    if (hasOverBudget && !isPaid) filterTags.push('variance');
    if (isGroupedMultiAsset || assetGroup) filterTags.push('grouped_split');
    if (po.status === 'invoiced') filterTags.push('ready_to_pay');
    if (isPaid) filterTags.push('paid');

    rows.push({
      id: `comm-po-${po.id}`,
      reference: po.poNumber,
      title: po.title,
      subtitle: `${po.building || 'Estate Wide'}${po.costCodeLabel ? ` · ${po.costCodeLabel}` : ''}`,
      badgeTag: hasOverBudget ? 'VARIANCE ALERT' : isGroupedMultiAsset ? 'MULTI-ASSET SPLIT PO' : po.status.replace('_', ' ').toUpperCase(),
      badgeTone: isBlockedRow ? 'danger' : isWarningRow ? 'amber' : isPaid ? 'emerald' : 'neutral',
      assetOrGroupChip: isGroupedMultiAsset
        ? {
            label: `Group Split: ${Math.max(totalLinkedAssets, po.assetCostAllocations?.length || 2)} Assets`,
            isGroup: true,
          }
        : assetGroup
        ? {
            label: `Group: ${assetGroup.name} (×${assetGroup.totalUnits})`,
            isGroup: true,
          }
        : po.assetCode
        ? { label: `Asset: ${po.assetCode}`, isGroup: false }
        : undefined,
      extraHeroChips: [
        ...(po.costCodeLabel ? [{ label: po.costCodeLabel, tone: 'neutral' as const }] : []),
        { label: `PO: ${fmtGbp(poGross)}`, tone: hasOverBudget ? 'amber' as const : 'emerald' as const },
      ],
      ownerLabel: po.contractorName,
      ownerSubLabel: contractor?.tradeCategory || 'Approved Supplier',
      stages,
      currentStage: focus.stage,
      currentStageCaption: focus.badgeText || focus.sublabel,
      paperworkLines: [
        { text: `Q: ${quotedGross > 0 ? fmtGbp(quotedGross) : '—'} · PO: ${fmtGbp(poGross)}`, tone: 'neutral', mono: true },
        {
          text: invGross > 0 ? `Inv: ${fmtGbp(invGross)}` : 'Inv: Pending',
          tone: invGross > 0 ? (hasOverBudget ? 'warn' : 'ok') : 'neutral',
          mono: true,
        },
        ...(isGroupedMultiAsset
          ? [{ text: `${Math.max(totalLinkedAssets, po.assetCostAllocations?.length || 2)}-Asset Cost Split`, tone: 'ok' as const }]
          : []),
      ],
      valuePrimary: fmtGbp(poGross),
      valueSecondary: hasOverBudget ? `+${fmtGbp(overVarianceAmt)} variance` : isPaid ? 'Paid' : undefined,
      valueTone: isBlockedRow ? 'bad' : hasOverBudget ? 'warn' : isPaid ? 'ok' : 'neutral',
      nextAction,
      updatedLabel: `Updated ${fmtShortDate(po.updatedAt || po.requestedAt)}`,
      hasException: isBlockedRow || isWarningRow,
      isBlockedRow,
      isWarningRow,
      isCompleted: isPaid,
      filterTags,
      searchHaystack: [po.poNumber, po.title, po.contractorName, po.building, po.assetCode, po.costCodeLabel]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      meta: { kind: 'po', po, quote: linkedQuote || undefined, contractor, asset: primaryAsset },
    });
  }

  // 2. Active Quotes not yet converted to a PO
  for (const qt of input.quotes) {
    if (consumedQuoteIds.has(qt.id) || qt.status === 'superseded' || qt.status === 'rejected' || qt.linkedPoId) {
      continue;
    }
    const qtGross = Number(qt.grossAmount ?? qt.netAmount ?? 0) || 0;
    const contractor =
      (qt.contractorId ? contractorById.get(qt.contractorId) : undefined) ||
      contractorByName.get(norm(qt.contractorName)) ||
      null;
    const primaryAsset = qt.assetId ? assetById.get(qt.assetId) || null : null;
    const totalAssets = (qt.assetId ? 1 : 0) + (Array.isArray(qt.additionalAssetIds) ? qt.additionalAssetIds.length : 0);

    const stages: GenericPipelineStageNode[] = [
      { stage: 1, shortLabel: 'Job / Asset', label: 'Job & Asset Linked', sublabel: qt.assetCode || qt.building || 'Linked', state: 'completed' },
      { stage: 2, shortLabel: 'Quotes', label: `Quote v${qt.version} Received`, sublabel: `${fmtGbp(qtGross)} · Valid ${fmtShortDate(qt.validUntil)}`, state: 'active', badgeText: 'Compare / Convert' },
      { stage: 3, shortLabel: 'PO Approved', label: 'PO Approval', sublabel: 'Pending conversion', state: 'pending' },
      { stage: 4, shortLabel: 'On Site', label: 'Verified On Site', sublabel: 'Pending', state: 'pending' },
      { stage: 5, shortLabel: '3-Way Match', label: '3-Way Match', sublabel: 'Pending', state: 'pending' },
      { stage: 6, shortLabel: 'Paid', label: 'Paid & Synced', sublabel: 'Pending', state: 'pending' },
    ];

    rows.push({
      id: `comm-qt-${qt.id}`,
      reference: qt.quoteNumber,
      title: qt.title,
      subtitle: `${qt.building || 'Estate Wide'} · Revision v${qt.version}`,
      badgeTag: 'QUOTE AWAITING DECISION',
      badgeTone: 'amber',
      assetOrGroupChip: totalAssets > 1
        ? { label: `Group Quote: ${totalAssets} Assets`, isGroup: true }
        : qt.assetCode
        ? { label: `Asset: ${qt.assetCode}`, isGroup: false }
        : undefined,
      ownerLabel: qt.contractorName,
      ownerSubLabel: qt.leadTime || 'Submitted Quote',
      stages,
      currentStage: 2,
      currentStageCaption: 'Compare & Convert to PO',
      paperworkLines: [
        { text: `Q: ${fmtGbp(qtGross)} · PO: Pending`, tone: 'warn', mono: true },
        { text: qt.ramsDocumentId ? 'RAMS: Attached' : 'RAMS: Pending', tone: qt.ramsDocumentId ? 'ok' : 'neutral' },
      ],
      valuePrimary: `Est. ${fmtGbp(qtGross)}`,
      valueSecondary: `Valid ${fmtShortDate(qt.validUntil)}`,
      nextAction: { id: 'compare_quote', label: 'Convert to PO', tone: 'primary' },
      updatedLabel: `Submitted ${fmtShortDate(qt.submittedAt)}`,
      hasException: false,
      isCompleted: false,
      filterTags: ['quotes', ...(totalAssets > 1 ? ['grouped_split'] : [])],
      searchHaystack: [qt.quoteNumber, qt.title, qt.contractorName, qt.building, qt.assetCode]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      meta: { kind: 'quote', quote: qt, contractor, asset: primaryAsset },
    });
  }

  rows.sort((a, b) => {
    if (Boolean(a.isBlockedRow) !== Boolean(b.isBlockedRow)) return a.isBlockedRow ? -1 : 1;
    if (Boolean(a.isWarningRow) !== Boolean(b.isWarningRow)) return a.isWarningRow ? -1 : 1;
    if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
    return a.currentStage - b.currentStage;
  });

  const totalValueGbp = input.purchaseOrders
    .filter((po) => po.status !== 'cancelled' && po.status !== 'rejected')
    .reduce((sum, po) => sum + (Number(po.grossAmount ?? po.netAmount ?? 0) || 0), 0);

  const filterTabs: GenericPipelineFilterTab[] = [
    { id: 'all', label: 'All', count: rows.length },
    { id: 'quotes', label: 'Quotes', count: rows.filter((r) => r.filterTags.includes('quotes')).length },
    { id: 'po_approval', label: 'PO Approval', count: rows.filter((r) => r.filterTags.includes('po_approval')).length, dotTone: 'amber' },
    { id: 'variance', label: 'Variance Alerts', count: rows.filter((r) => r.filterTags.includes('variance')).length, dotTone: 'rose' },
    { id: 'grouped_split', label: 'Grouped / Multi-Asset', count: rows.filter((r) => r.filterTags.includes('grouped_split')).length, dotTone: 'emerald' },
    { id: 'ready_to_pay', label: 'Ready to Pay', count: rows.filter((r) => r.filterTags.includes('ready_to_pay')).length },
  ];

  return { rows, filterTabs, totalValueGbp: Math.round(totalValueGbp * 100) / 100 };
}

// ============================================================================
// 3. STATUTORY COMPLIANCE VAULT PIPELINE (5 STAGES)
// ============================================================================

export const COMPLIANCE_VAULT_STAGES: GenericStageDefinition[] = [
  { stage: 1, shortLabel: 'Rule Active', title: 'Statutory Rule Active' },
  { stage: 2, shortLabel: 'Reminder', title: '60d Reminder Sent' },
  { stage: 3, shortLabel: 'Inspection', title: 'Inspection / Upload' },
  { stage: 4, shortLabel: 'Expiry Check', title: 'Cert Expiry Gate' },
  { stage: 5, shortLabel: 'Verified', title: 'Verified & Sealed' },
];

export interface VaultPipelineMeta {
  document: ComplianceDocument;
  asset?: AssetItem | null;
  contractor?: ContractorSupplier | null;
}

export function buildComplianceVaultPipeline(input: {
  documents: ComplianceDocument[];
  assets: AssetItem[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  contractors: ContractorSupplier[];
  now?: Date;
}): {
  rows: GenericPipelineRow<VaultPipelineMeta>[];
  filterTabs: GenericPipelineFilterTab[];
} {
  const now = input.now || new Date();
  const assetById = new Map(input.assets.map((a) => [a.id, a]));
  const contractorById = new Map(input.contractors.map((c) => [c.id, c]));
  const assetToGroup = buildAssetToGroupLookup(
    resolveAllGroupedAssetSets({
      assets: input.assets,
      explicitGroups: input.explicitGroups,
      aliasRules: input.aliasRules,
      documents: input.documents,
      now,
    })
  );

  const activeDocs = input.documents.filter((d) => d.recordStatus !== 'archived' && d.recordStatus !== 'voided');

  const rows: GenericPipelineRow<VaultPipelineMeta>[] = activeDocs.map((doc) => {
    const daysLeft = daysBetween(doc.expiryDate, now);
    const isExpired = daysLeft != null && daysLeft < 0;
    const isExpiringSoon = daysLeft != null && daysLeft >= 0 && daysLeft <= 30;
    const isVerified = Boolean(doc.verifiedAt || doc.verifiedBy);
    const asset = doc.assetId ? assetById.get(doc.assetId) || null : null;
    const assetGroup = asset ? assetToGroup.get(asset.id) || null : null;
    const contractor = doc.contractorId ? contractorById.get(doc.contractorId) || null : null;
    const totalAssets = (doc.assetId ? 1 : 0) + (Array.isArray(doc.additionalAssetIds) ? doc.additionalAssetIds.length : 0);

    const s1: GenericPipelineStageNode = {
      stage: 1,
      shortLabel: 'Rule Active',
      label: 'Statutory Rule Active',
      sublabel: doc.certificateType || doc.category.replace(/_/g, ' '),
      state: 'completed',
    };
    const s2: GenericPipelineStageNode = {
      stage: 2,
      shortLabel: 'Reminder',
      label: '60d Reminder Active',
      sublabel: doc.expiryDate ? `Expiry ${fmtShortDate(doc.expiryDate)}` : 'No expiry set',
      state: 'completed',
    };
    const s3: GenericPipelineStageNode = {
      stage: 3,
      shortLabel: 'Uploaded',
      label: 'Certificate Uploaded',
      sublabel: `Filed ${fmtShortDate(doc.uploadedAt)}`,
      state: 'completed',
    };
    const s4: GenericPipelineStageNode = {
      stage: 4,
      shortLabel: 'Expiry Gate',
      label: isExpired ? 'Certificate Expired' : isExpiringSoon ? 'Renewal Due Soon' : 'In-Date Valid',
      sublabel: isExpired
        ? `Expired ${Math.abs(daysLeft!)}d ago`
        : isExpiringSoon
        ? `${daysLeft}d left`
        : daysLeft != null
        ? `Valid · ${daysLeft}d`
        : 'Valid',
      state: isExpired ? 'blocked' : isExpiringSoon ? 'warning' : 'completed',
      badgeText: isExpired ? `Expired ${Math.abs(daysLeft!)}d ago` : isExpiringSoon ? `${daysLeft}d Left` : undefined,
    };
    const s5: GenericPipelineStageNode = {
      stage: 5,
      shortLabel: 'Verified',
      label: 'Verified & Sealed',
      sublabel: isVerified ? `Verified by ${doc.verifiedBy || 'Admin'}` : 'Awaiting verification',
      state: isExpired ? 'pending' : isVerified ? 'completed' : 'active',
    };

    const stages = [s1, s2, s3, s4, s5];
    const focus =
      stages.find((s) => s.state === 'blocked') ||
      stages.find((s) => s.state === 'warning') ||
      stages.find((s) => s.state === 'active') ||
      s5;

    const filterTags: string[] = [];
    if (isExpired) filterTags.push('expired');
    else if (isExpiringSoon) filterTags.push('expiring');
    else if (!isVerified) filterTags.push('awaiting_verify');
    else filterTags.push('verified');
    if (totalAssets > 1 || assetGroup) filterTags.push('grouped');

    const nextAction = isExpired
      ? { id: 'upload_renewed', label: 'Upload Renewed PDF', tone: 'danger' as const }
      : isExpiringSoon
      ? { id: 'upload_renewed', label: 'Renew Certificate', tone: 'amber' as const }
      : !isVerified
      ? { id: 'verify_doc', label: 'Verify & Seal', tone: 'emerald' as const }
      : { id: 'view_pdf', label: 'View PDF', tone: 'neutral' as const };

    return {
      id: `vault-${doc.id}`,
      reference: doc.certificateNumber || doc.assetCode || doc.category.toUpperCase(),
      title: doc.title,
      subtitle: `${doc.building || asset?.building || 'Estate Wide'} · ${doc.fileName}`,
      badgeTag: isExpired
        ? `EXPIRED ${Math.abs(daysLeft!)}D AGO`
        : isExpiringSoon
        ? `EXPIRING IN ${daysLeft}D`
        : isVerified
        ? 'SHA-256 VERIFIED'
        : 'AWAITING VERIFICATION',
      badgeTone: isExpired ? 'danger' : isExpiringSoon ? 'amber' : isVerified ? 'emerald' : 'neutral',
      assetOrGroupChip: totalAssets > 1
        ? { label: `Group Cert: ${totalAssets} Assets`, isGroup: true }
        : assetGroup
        ? { label: `Group: ${assetGroup.name} (×${assetGroup.totalUnits})`, isGroup: true }
        : doc.assetCode
        ? { label: `Asset: ${doc.assetCode}`, isGroup: false }
        : undefined,
      ownerLabel: doc.contractorName || contractor?.companyName || doc.uploadedBy || 'Estates Team',
      ownerSubLabel: (doc.certificateType || doc.category).replace(/_/g, ' '),
      stages,
      currentStage: focus.stage,
      currentStageCaption: focus.badgeText || focus.sublabel,
      paperworkLines: [
        { text: `Folder: ${(doc.category || 'general').replace(/_/g, ' ')}`, tone: 'neutral' },
        {
          text: isVerified ? 'Seal: Verified' : 'Seal: Awaiting Verify',
          tone: isVerified ? 'ok' : 'warn',
        },
      ],
      valuePrimary: isExpired
        ? `Expired ${Math.abs(daysLeft!)}d`
        : daysLeft != null
        ? `${daysLeft}d left`
        : 'No expiry',
      valueTone: isExpired ? 'bad' : isExpiringSoon ? 'warn' : 'ok',
      nextAction,
      updatedLabel: `Uploaded ${fmtShortDate(doc.uploadedAt)}`,
      hasException: isExpired || isExpiringSoon,
      isBlockedRow: isExpired,
      isWarningRow: isExpiringSoon,
      isCompleted: !isExpired && isVerified,
      filterTags,
      searchHaystack: [doc.title, doc.certificateNumber, doc.assetCode, assetGroup?.name, doc.building, doc.contractorName, doc.category, doc.fileName]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      meta: { document: doc, asset, contractor },
    };
  });

  rows.sort((a, b) => {
    if (Boolean(a.isBlockedRow) !== Boolean(b.isBlockedRow)) return a.isBlockedRow ? -1 : 1;
    if (Boolean(a.isWarningRow) !== Boolean(b.isWarningRow)) return a.isWarningRow ? -1 : 1;
    return a.currentStage - b.currentStage;
  });

  const filterTabs: GenericPipelineFilterTab[] = [
    { id: 'all', label: 'All', count: rows.length },
    { id: 'expired', label: 'Expired', count: rows.filter((r) => r.filterTags.includes('expired')).length, dotTone: 'rose' },
    { id: 'expiring', label: 'Expiring ≤30d', count: rows.filter((r) => r.filterTags.includes('expiring')).length, dotTone: 'amber' },
    { id: 'grouped', label: 'Grouped Assets', count: rows.filter((r) => r.filterTags.includes('grouped')).length },
    { id: 'awaiting_verify', label: 'Awaiting Verify', count: rows.filter((r) => r.filterTags.includes('awaiting_verify')).length },
    { id: 'verified', label: 'Verified', count: rows.filter((r) => r.filterTags.includes('verified')).length, dotTone: 'emerald' },
  ];

  return { rows, filterTabs };
}

// ============================================================================
// 4. CONTRACTORS, PERMITS & SIGN-IN GATE PIPELINE (5 STAGES)
// ============================================================================

export const CONTRACTOR_GATE_STAGES: GenericStageDefinition[] = [
  { stage: 1, shortLabel: 'PLI & RAMS', title: 'PLI & RAMS Valid' },
  { stage: 2, shortLabel: 'Booked', title: 'Job / Asset Assigned' },
  { stage: 3, shortLabel: 'QR Gate', title: 'Reception QR Gate' },
  { stage: 4, shortLabel: 'PTW / Watch', title: 'Active PTW / Fire-Watch' },
  { stage: 5, shortLabel: 'Signed Out', title: 'Signed Out & PO Logged' },
];

export interface ContractorGatePipelineMeta {
  visit: ContractorSiteVisitRecord;
  contractor?: ContractorSupplier | null;
  permit?: PermitToWorkRecord | null;
  po?: PurchaseOrderRecord | null;
  asset?: AssetItem | null;
}

export function buildContractorAccessPipeline(input: {
  visits: ContractorSiteVisitRecord[];
  permits: PermitToWorkRecord[];
  contractors: ContractorSupplier[];
  purchaseOrders: PurchaseOrderRecord[];
  assets: AssetItem[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  now?: Date;
}): {
  rows: GenericPipelineRow<ContractorGatePipelineMeta>[];
  filterTabs: GenericPipelineFilterTab[];
} {
  const now = input.now || new Date();
  const contractorById = new Map(input.contractors.map((c) => [c.id, c]));
  const contractorByName = new Map(input.contractors.map((c) => [norm(c.companyName), c]));
  const permitById = new Map(input.permits.map((p) => [p.id, p]));
  const poById = new Map(input.purchaseOrders.map((po) => [po.id, po]));
  const assetById = new Map(input.assets.map((a) => [a.id, a]));
  const assetToGroup = buildAssetToGroupLookup(
    resolveAllGroupedAssetSets({
      assets: input.assets,
      explicitGroups: input.explicitGroups,
      aliasRules: input.aliasRules,
      purchaseOrders: input.purchaseOrders,
      now,
    })
  );

  const rows: GenericPipelineRow<ContractorGatePipelineMeta>[] = input.visits.map((visit) => {
    const contractor =
      (visit.contractorId ? contractorById.get(visit.contractorId) : undefined) ||
      contractorByName.get(norm(visit.contractorName)) ||
      null;
    const permit = visit.permitId ? permitById.get(visit.permitId) || null : null;
    const po = visit.purchaseOrderId ? poById.get(visit.purchaseOrderId) || null : null;
    const asset = visit.assetId ? assetById.get(visit.assetId) || null : null;
    const assetGroup = asset ? assetToGroup.get(asset.id) || null : null;
    const fw = permit ? computeFireWatchState(permit, now) : null;
    const isBlocked = visit.gateStatus === 'blocked';
    const isOnSite = visit.gateStatus === 'on_site';
    const isSignedOut = visit.gateStatus === 'signed_out';
    const poGross = po ? Number(po.grossAmount ?? po.netAmount ?? 0) : 0;

    const s1: GenericPipelineStageNode = {
      stage: 1,
      shortLabel: 'PLI & RAMS',
      label: 'PLI & RAMS Valid',
      sublabel: visit.pliStatusLabel || (visit.pliCheckPassed ? 'PLI Valid' : 'PLI Expired'),
      state: !visit.pliCheckPassed || !visit.ramsCheckPassed ? 'blocked' : 'completed',
      badgeText: !visit.pliCheckPassed ? visit.pliStatusLabel || 'PLI Expired' : undefined,
    };
    const s2: GenericPipelineStageNode = {
      stage: 2,
      shortLabel: 'Booked',
      label: 'Job / Asset Assigned',
      sublabel: assetGroup ? `${assetGroup.name} (×${assetGroup.totalUnits})` : visit.assetCode || visit.building,
      state: 'completed',
    };
    const s3: GenericPipelineStageNode = {
      stage: 3,
      shortLabel: 'QR Gate',
      label: isBlocked ? 'Blocked at Gate' : 'Reception QR Gate',
      sublabel: isBlocked ? 'Access Denied' : `In ${visit.signedInAt.slice(11, 16)}`,
      state: isBlocked ? 'blocked' : 'completed',
      badgeText: isBlocked ? 'Blocked at Gate' : undefined,
    };
    const s4: GenericPipelineStageNode = {
      stage: 4,
      shortLabel: 'PTW / Watch',
      label: permit ? permit.permitNumber : 'Standard Access',
      sublabel: fw?.isActive
        ? `${fw.remainingFormatted} Fire Watch`
        : permit?.status === 'active'
        ? 'Active Permit'
        : isOnSite
        ? 'On Site Now'
        : 'Completed',
      state: isBlocked
        ? 'pending'
        : fw?.isActive
        ? 'warning'
        : isOnSite
        ? 'active'
        : 'completed',
      badgeText: fw?.isActive ? `${fw.remainingFormatted} Fire Watch` : isOnSite ? 'On Site Now' : undefined,
    };
    const s5: GenericPipelineStageNode = {
      stage: 5,
      shortLabel: 'Signed Out',
      label: 'Signed Out & PO',
      sublabel: isSignedOut
        ? po
          ? `${po.poNumber} · ${formatDurationHm(visit.durationMinutes || 0)}`
          : `${formatDurationHm(visit.durationMinutes || 0)} · No PO`
        : 'Pending exit',
      state: isSignedOut ? (po ? 'completed' : 'warning') : 'pending',
    };

    const stages = [s1, s2, s3, s4, s5];
    const focus =
      stages.find((s) => s.state === 'blocked') ||
      stages.find((s) => s.state === 'warning') ||
      stages.find((s) => s.state === 'active') ||
      s5;

    const nextAction = isBlocked
      ? { id: 'send_renewal', label: 'Send Renewal Link', tone: 'danger' as const }
      : fw?.isActive || permit?.status === 'active'
      ? { id: 'inspect_ptw', label: 'Inspect PTW', tone: 'amber' as const }
      : isOnSite
      ? { id: 'sign_out', label: 'Sign Out Visit', tone: 'emerald' as const }
      : !po
      ? { id: 'raise_po', label: 'Raise PO', tone: 'primary' as const }
      : { id: 'inspect_po', label: 'View PO', tone: 'neutral' as const };

    const filterTags: string[] = [];
    if (isOnSite) filterTags.push('on_site');
    if (isBlocked) filterTags.push('blocked');
    if (fw?.isActive || permit?.status === 'active') filterTags.push('active_ptw');
    if (assetGroup) filterTags.push('grouped');
    if (isSignedOut) filterTags.push('signed_out');

    return {
      id: `gate-${visit.id}`,
      reference: visit.badgeCode,
      title: visit.purpose,
      subtitle: `${visit.building}${visit.location ? ` · ${visit.location}` : ''} · ${visit.engineerName}`,
      badgeTag: isBlocked ? 'BLOCKED AT GATE' : fw?.isActive ? 'HOT WORKS FIRE-WATCH' : isOnSite ? 'ON SITE NOW' : 'SIGNED OUT',
      badgeTone: isBlocked ? 'danger' : fw?.isActive ? 'amber' : isOnSite ? 'emerald' : 'neutral',
      assetOrGroupChip: assetGroup
        ? { label: `Group: ${assetGroup.name} (×${assetGroup.totalUnits})`, isGroup: true }
        : visit.assetCode
        ? { label: `Asset: ${visit.assetCode}`, isGroup: false }
        : undefined,
      extraHeroChips: [
        ...(permit ? [{ label: permit.permitNumber, tone: fw?.isActive ? 'amber' as const : 'neutral' as const }] : []),
        ...(po ? [{ label: `${po.poNumber} · ${fmtGbp(poGross)}`, tone: 'emerald' as const }] : []),
      ],
      ownerLabel: visit.contractorName,
      ownerSubLabel: `${visit.engineerName} (${visit.badgeCode})`,
      isOwnerAlert: isBlocked,
      stages,
      currentStage: focus.stage,
      currentStageCaption: focus.badgeText || focus.sublabel,
      paperworkLines: [
        { text: visit.pliCheckPassed ? 'PLI: Valid' : `PLI: ${visit.pliStatusLabel || 'Expired'}`, tone: visit.pliCheckPassed ? 'ok' : 'bad' },
        { text: visit.ramsCheckPassed ? 'RAMS: Approved' : 'RAMS: Missing', tone: visit.ramsCheckPassed ? 'ok' : 'bad' },
        { text: po ? `PO: ${fmtGbp(poGross)}` : isBlocked ? 'PO: Blocked' : 'PO: Unlinked', tone: po ? 'ok' : 'warn', mono: Boolean(po) },
      ],
      valuePrimary: poGross > 0 ? fmtGbp(poGross) : isBlocked ? 'Blocked' : 'No PO',
      valueSecondary: visit.durationMinutes ? formatDurationHm(visit.durationMinutes) : isOnSite ? 'Live' : undefined,
      valueTone: isBlocked ? 'bad' : !po && isSignedOut ? 'warn' : 'neutral',
      nextAction,
      updatedLabel: visit.signedInAt.slice(0, 10),
      hasException: isBlocked || Boolean(fw?.isActive),
      isBlockedRow: isBlocked,
      isWarningRow: !isBlocked && Boolean(fw?.isActive),
      isCompleted: isSignedOut && Boolean(po),
      filterTags,
      searchHaystack: [visit.badgeCode, visit.contractorName, visit.engineerName, visit.building, visit.purpose, visit.assetCode, assetGroup?.name, permit?.permitNumber, po?.poNumber]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      meta: { visit, contractor, permit, po, asset },
    };
  });

  rows.sort((a, b) => {
    if (Boolean(a.isBlockedRow) !== Boolean(b.isBlockedRow)) return a.isBlockedRow ? -1 : 1;
    if (Boolean(a.isWarningRow) !== Boolean(b.isWarningRow)) return a.isWarningRow ? -1 : 1;
    const aLive = a.filterTags.includes('on_site') ? 1 : 0;
    const bLive = b.filterTags.includes('on_site') ? 1 : 0;
    if (aLive !== bLive) return bLive - aLive;
    return (b.meta.visit.signedInAt || '').localeCompare(a.meta.visit.signedInAt || '');
  });

  const filterTabs: GenericPipelineFilterTab[] = [
    { id: 'all', label: 'All', count: rows.length },
    { id: 'on_site', label: 'On Site Now', count: rows.filter((r) => r.filterTags.includes('on_site')).length, dotTone: 'emerald' },
    { id: 'blocked', label: 'Blocked', count: rows.filter((r) => r.filterTags.includes('blocked')).length, dotTone: 'rose' },
    { id: 'active_ptw', label: 'Active PTW', count: rows.filter((r) => r.filterTags.includes('active_ptw')).length, dotTone: 'amber' },
    { id: 'grouped', label: 'Grouped Assets', count: rows.filter((r) => r.filterTags.includes('grouped')).length },
    { id: 'signed_out', label: 'Signed Out', count: rows.filter((r) => r.filterTags.includes('signed_out')).length },
  ];

  return { rows, filterTabs };
}

// ============================================================================
// 5. ASSET & GROUPED PLANT LIFECYCLE PIPELINE (5 STAGES · SINGLE & GROUPED)
// ============================================================================

export const ASSET_LIFECYCLE_STAGES: GenericStageDefinition[] = [
  { stage: 1, shortLabel: 'Commissioned', title: 'Commissioned' },
  { stage: 2, shortLabel: 'In Service', title: 'In Service (PPMs OK)' },
  { stage: 3, shortLabel: 'Mid-Life', title: 'Mid-Life Overhaul' },
  { stage: 4, shortLabel: 'EOL Watch', title: 'End-of-Life Warning' },
  { stage: 5, shortLabel: 'Replace', title: 'Replace / Retire' },
];

export interface AssetLifecycleMeta {
  kind: 'group' | 'single';
  asset?: AssetItem;
  group?: AssetGroupRollupCard;
  contractor?: ContractorSupplier | null;
}

export function buildAssetLifecyclePipeline(input: {
  assets: AssetItem[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  purchaseOrders: PurchaseOrderRecord[];
  documents: ComplianceDocument[];
  contractors: ContractorSupplier[];
  now?: Date;
}): {
  rows: GenericPipelineRow<AssetLifecycleMeta>[];
  filterTabs: GenericPipelineFilterTab[];
} {
  const now = input.now || new Date();
  const physical = input.assets.filter((a) => !a.isVirtualParent);
  const groups = resolveAllGroupedAssetSets({
    assets: input.assets,
    explicitGroups: input.explicitGroups,
    aliasRules: input.aliasRules,
    documents: input.documents,
    purchaseOrders: input.purchaseOrders,
    now,
  });
  const contractorByName = new Map(input.contractors.map((c) => [norm(c.companyName), c]));

  const computeLifecyclePct = (asset?: AssetItem): number => {
    if (!asset?.installDate) return 35;
    const installMs = Date.parse(`${asset.installDate}T00:00:00Z`);
    if (Number.isNaN(installMs)) return 35;
    const lifeYears = asset.expectedLifeYears || 15;
    const elapsedYears = Math.max(0, (now.getTime() - installMs) / (1000 * 60 * 60 * 24 * 365.25));
    return Math.min(100, Math.round((elapsedYears / lifeYears) * 100));
  };

  const buildAssetRow = (opts: {
    id: string;
    kind: 'group' | 'single';
    reference: string;
    title: string;
    building: string;
    location: string;
    system: string;
    ownerName: string;
    lifecyclePct: number;
    hasOverduePpm: boolean;
    isDecommissioned: boolean;
    spendGbp: number;
    poCount: number;
    unitCount: number;
    asset?: AssetItem;
    group?: AssetGroupRollupCard;
  }): GenericPipelineRow<AssetLifecycleMeta> => {
    const isEol = opts.lifecyclePct >= 80 && !opts.isDecommissioned;
    const isMidLife = opts.lifecyclePct >= 50 && opts.lifecyclePct < 80;
    const contractor = contractorByName.get(norm(opts.ownerName)) || null;

    const s1: GenericPipelineStageNode = {
      stage: 1,
      shortLabel: 'Commissioned',
      label: 'Commissioned',
      sublabel: opts.asset?.installDate ? `Installed ${opts.asset.installDate.slice(0, 4)}` : 'Registered',
      state: 'completed',
    };
    const s2: GenericPipelineStageNode = {
      stage: 2,
      shortLabel: 'In Service',
      label: opts.hasOverduePpm ? 'PPM Overdue' : 'In Service',
      sublabel: opts.hasOverduePpm ? 'Statutory overdue' : `${opts.lifecyclePct}% life elapsed`,
      state: opts.hasOverduePpm ? 'blocked' : 'completed',
      badgeText: opts.hasOverduePpm ? 'PPM Overdue' : undefined,
    };
    const s3: GenericPipelineStageNode = {
      stage: 3,
      shortLabel: 'Mid-Life',
      label: 'Mid-Life Overhaul',
      sublabel: isMidLife || isEol || opts.isDecommissioned ? 'Reached 50%+' : 'Upcoming',
      state: isMidLife ? 'active' : isEol || opts.isDecommissioned ? 'completed' : 'pending',
    };
    const s4: GenericPipelineStageNode = {
      stage: 4,
      shortLabel: 'EOL Watch',
      label: 'End-of-Life Watch',
      sublabel: isEol ? `${100 - opts.lifecyclePct}% remaining` : opts.isDecommissioned ? 'Passed' : 'Healthy',
      state: isEol ? 'warning' : opts.isDecommissioned ? 'completed' : 'pending',
      badgeText: isEol ? `${100 - opts.lifecyclePct}% Life Left` : undefined,
    };
    const s5: GenericPipelineStageNode = {
      stage: 5,
      shortLabel: 'Replace',
      label: 'Replace / Retire',
      sublabel: opts.isDecommissioned ? 'Decommissioned' : 'Active plant',
      state: opts.isDecommissioned ? 'completed' : 'pending',
    };

    const stages = [s1, s2, s3, s4, s5];
    const focus =
      stages.find((s) => s.state === 'blocked') ||
      stages.find((s) => s.state === 'warning') ||
      stages.find((s) => s.state === 'active') ||
      s2;

    const filterTags: string[] = [opts.kind];
    if (opts.hasOverduePpm) filterTags.push('overdue');
    if (isEol) filterTags.push('eol_watch');
    if (opts.spendGbp > 0) filterTags.push('with_pos');

    return {
      id: opts.id,
      reference: opts.reference,
      title: opts.title,
      subtitle: `${opts.building}${opts.location ? ` · ${opts.location}` : ''} · ${opts.system}`,
      badgeTag: opts.kind === 'group' ? `GROUPED PLANT (${opts.unitCount} UNITS)` : `SINGLE ASSET · ${opts.system.toUpperCase()}`,
      badgeTone: opts.hasOverduePpm ? 'danger' : isEol ? 'amber' : 'emerald',
      assetOrGroupChip: {
        label: opts.kind === 'group' ? `Group: ${opts.title} (${opts.unitCount} units)` : opts.reference,
        isGroup: opts.kind === 'group',
      },
      extraHeroChips: [
        { label: `${opts.lifecyclePct}% Lifespan`, tone: isEol ? 'amber' : 'neutral' },
        ...(opts.spendGbp > 0 ? [{ label: `PO Spend: ${fmtGbp(opts.spendGbp)}`, tone: 'emerald' as const }] : []),
      ],
      ownerLabel: opts.ownerName || 'In-House Estates',
      ownerSubLabel: opts.kind === 'group' ? `${opts.unitCount} serial units` : opts.asset?.ppmFrequency || 'Active Asset',
      stages,
      currentStage: focus.stage,
      currentStageCaption: focus.badgeText || focus.sublabel,
      paperworkLines: [
        { text: `Lifespan: ${opts.lifecyclePct}% elapsed`, tone: isEol ? 'warn' : 'ok' },
        { text: opts.hasOverduePpm ? 'PPM: Overdue' : 'PPM: Current', tone: opts.hasOverduePpm ? 'bad' : 'ok' },
        { text: opts.poCount > 0 ? `Linked POs: ${opts.poCount}` : 'Linked POs: 0', tone: opts.poCount > 0 ? 'ok' : 'neutral', mono: true },
      ],
      valuePrimary: opts.spendGbp > 0 ? fmtGbp(opts.spendGbp) : '£0',
      valueSecondary: opts.poCount > 0 ? `${opts.poCount} PO${opts.poCount === 1 ? '' : 's'}` : undefined,
      nextAction: {
        id: 'open_asset_360',
        label: opts.kind === 'group' ? 'Open Group 360°' : 'Open Asset 360°',
        tone: opts.hasOverduePpm ? 'danger' : isEol ? 'amber' : 'primary',
      },
      updatedLabel: `${opts.lifecyclePct}% lifecycle`,
      hasException: opts.hasOverduePpm || isEol,
      isBlockedRow: opts.hasOverduePpm,
      isWarningRow: !opts.hasOverduePpm && isEol,
      isCompleted: opts.isDecommissioned,
      filterTags,
      searchHaystack: [opts.reference, opts.title, opts.building, opts.location, opts.system, opts.ownerName]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      meta: { kind: opts.kind, asset: opts.asset, group: opts.group, contractor },
    };
  };

  const rows: GenericPipelineRow<AssetLifecycleMeta>[] = [];

  for (const grp of groups) {
    const worstLifePct = Math.max(...grp.memberAssets.map(computeLifecyclePct), 0);
    const hasOverdue =
      grp.exceptions.overdueRedPinkCount > 0 || Boolean(grp.exceptions.oldestOverdueTask);
    rows.push(
      buildAssetRow({
        id: `ast-grp-${grp.id}`,
        kind: 'group',
        reference: grp.code,
        title: grp.name,
        building: grp.building,
        location: grp.location,
        system: grp.assetSystem,
        ownerName: grp.memberAssets[0]?.assignedTo || 'In-House Estates',
        lifecyclePct: worstLifePct,
        hasOverduePpm: hasOverdue,
        isDecommissioned: false,
        spendGbp: grp.lifetimeSpendGross || grp.ytdSpendGross,
        poCount: grp.linkedPos.length,
        unitCount: grp.totalUnits,
        group: grp,
        asset: grp.memberAssets[0],
      })
    );
  }

  for (const a of physical) {
    const assetPos = input.purchaseOrders.filter(
      (po) =>
        po.status !== 'cancelled' &&
        (po.assetId === a.id || (Array.isArray(po.additionalAssetIds) && po.additionalAssetIds.includes(a.id)))
    );
    const spend = assetPos.reduce((s, po) => s + (Number(po.grossAmount ?? po.netAmount ?? 0) || 0), 0);
    const dDue = daysBetween(a.nextDueDate, now);
    rows.push(
      buildAssetRow({
        id: `ast-sgl-${a.id}`,
        kind: 'single',
        reference: a.assetCode,
        title: a.assetDescription,
        building: a.building,
        location: a.location,
        system: a.assetSystem,
        ownerName: a.assignedTo || 'In-House Estates',
        lifecyclePct: computeLifecyclePct(a),
        hasOverduePpm: dDue != null && dDue < 0,
        isDecommissioned: a.assetStatus === 'Decommissioned',
        spendGbp: spend,
        poCount: assetPos.length,
        unitCount: 1,
        asset: a,
      })
    );
  }

  rows.sort((a, b) => {
    if (a.meta.kind !== b.meta.kind) return a.meta.kind === 'group' ? -1 : 1;
    if (Boolean(a.isBlockedRow) !== Boolean(b.isBlockedRow)) return a.isBlockedRow ? -1 : 1;
    if (Boolean(a.isWarningRow) !== Boolean(b.isWarningRow)) return a.isWarningRow ? -1 : 1;
    return a.reference.localeCompare(b.reference);
  });

  const filterTabs: GenericPipelineFilterTab[] = [
    { id: 'all', label: 'All', count: rows.length },
    { id: 'group', label: 'Grouped Assets', count: rows.filter((r) => r.filterTags.includes('group')).length, dotTone: 'emerald' },
    { id: 'single', label: 'Single Assets', count: rows.filter((r) => r.filterTags.includes('single')).length },
    { id: 'overdue', label: 'PPM Overdue', count: rows.filter((r) => r.filterTags.includes('overdue')).length, dotTone: 'rose' },
    { id: 'eol_watch', label: 'End-of-Life Watch', count: rows.filter((r) => r.filterTags.includes('eol_watch')).length, dotTone: 'amber' },
    { id: 'with_pos', label: 'With PO Spend', count: rows.filter((r) => r.filterTags.includes('with_pos')).length },
  ];

  return { rows, filterTabs };
}

// ============================================================================
// 6. MY JOBS (IN-HOUSE TEAM) PIPELINE (4 STAGES)
// ============================================================================

export const PERSONAL_JOBS_STAGES: GenericStageDefinition[] = [
  { stage: 1, shortLabel: 'Assigned', title: 'Assigned / Aware' },
  { stage: 2, shortLabel: 'Started', title: 'Started / On Site' },
  { stage: 3, shortLabel: 'Escalation', title: 'Parts / Contractor Link' },
  { stage: 4, shortLabel: 'Completed', title: 'Completed & Verified' },
];

export interface PersonalJobPipelineMeta {
  job: PersonalJob;
}

export function buildPersonalJobsPipeline(input: {
  jobs: PersonalJob[];
  now?: Date;
}): {
  rows: GenericPipelineRow<PersonalJobPipelineMeta>[];
  filterTabs: GenericPipelineFilterTab[];
} {
  const now = input.now || new Date();

  const rows: GenericPipelineRow<PersonalJobPipelineMeta>[] = input.jobs.map((job) => {
    const dueDays = daysBetween(job.dueDate, now);
    const isOverdue = dueDays != null && dueDays < 0 && job.stage !== 'completed';
    const isEscalated = Boolean(job.linkedPoId || job.linkedContractorId || job.linkedCalloutId);
    const isCompleted = job.stage === 'completed';

    const stages: GenericPipelineStageNode[] = [
      {
        stage: 1,
        shortLabel: 'Assigned',
        label: 'Assigned / Aware',
        sublabel: job.ownerName || 'In-House',
        state: 'completed',
      },
      {
        stage: 2,
        shortLabel: 'Started',
        label: 'Started / On Site',
        sublabel: job.stage === 'aware' ? 'Not started' : 'In progress',
        state:
          isOverdue && job.stage === 'aware'
            ? 'blocked'
            : job.stage === 'aware'
            ? 'active'
            : 'completed',
        badgeText: isOverdue && job.stage === 'aware' ? `Overdue ${Math.abs(dueDays!)}d` : undefined,
      },
      {
        stage: 3,
        shortLabel: 'Escalation',
        label: isEscalated ? 'Contractor / PO Linked' : 'In-House Direct',
        sublabel: job.linkedPoNumber || job.linkedContractorName || 'No external link',
        state: isCompleted
          ? isEscalated
            ? 'completed'
            : 'skipped'
          : isEscalated
          ? 'warning'
          : job.stage === 'started'
          ? 'skipped'
          : 'pending',
      },
      {
        stage: 4,
        shortLabel: 'Completed',
        label: 'Completed & Verified',
        sublabel: isCompleted ? `Done ${fmtShortDate(job.completedAt)}` : job.dueDate ? `Due ${fmtShortDate(job.dueDate)}` : 'Open',
        state: isCompleted ? 'completed' : isOverdue ? 'blocked' : 'pending',
        badgeText: isOverdue ? `Overdue ${Math.abs(dueDays!)}d` : undefined,
      },
    ];

    const focus =
      stages.find((s) => s.state === 'blocked') ||
      stages.find((s) => s.state === 'warning') ||
      stages.find((s) => s.state === 'active') ||
      stages[3];

    const nextAction =
      job.stage === 'aware'
        ? { id: 'start_job', label: 'Start Job', tone: 'primary' as const }
        : job.stage === 'started'
        ? { id: 'complete_job', label: 'Complete Job', tone: 'emerald' as const }
        : { id: 'edit_job', label: 'Inspect Task', tone: 'neutral' as const };

    const filterTags: string[] = [job.stage];
    if (isOverdue) filterTags.push('overdue');
    if (isEscalated) filterTags.push('escalated');

    return {
      id: `myjob-${job.id}`,
      reference: `IH-${job.id.slice(-4).toUpperCase()}`,
      title: job.title,
      subtitle: `${job.linkedBuilding || 'Estate Wide'}${job.dueDate ? ` · Due ${fmtShortDate(job.dueDate)}` : ''}`,
      badgeTag: isOverdue ? `OVERDUE ${Math.abs(dueDays!)}D` : `${job.priority.toUpperCase()} · IN-HOUSE`,
      badgeTone: isOverdue ? 'danger' : isEscalated ? 'amber' : isCompleted ? 'emerald' : 'neutral',
      assetOrGroupChip: job.linkedAssetCode ? { label: `Asset: ${job.linkedAssetCode}`, isGroup: false } : undefined,
      ownerLabel: job.ownerName || job.ownerUsername || 'In-House Engineer',
      ownerSubLabel: job.assignedByName ? `Assigned by ${job.assignedByName}` : 'Self-logged',
      stages,
      currentStage: focus.stage,
      currentStageCaption: focus.badgeText || focus.sublabel,
      paperworkLines: [
        { text: `Stage: ${job.stage.toUpperCase()}`, tone: isCompleted ? 'ok' : isOverdue ? 'bad' : 'neutral' },
        {
          text: job.linkedPoNumber ? `PO: ${job.linkedPoNumber}` : isEscalated ? 'Escalated' : 'Direct In-House',
          tone: job.linkedPoNumber ? 'ok' : isEscalated ? 'warn' : 'neutral',
          mono: Boolean(job.linkedPoNumber),
        },
      ],
      valuePrimary: job.linkedPoNumber || 'In-House',
      valueSecondary: job.dueDate ? `Due ${fmtShortDate(job.dueDate)}` : undefined,
      valueTone: isOverdue ? 'bad' : 'neutral',
      nextAction,
      updatedLabel: `Updated ${fmtShortDate(job.updatedAt)}`,
      hasException: isOverdue,
      isBlockedRow: isOverdue,
      isCompleted,
      filterTags,
      searchHaystack: [job.title, job.ownerName, job.linkedBuilding, job.linkedAssetCode, job.linkedPoNumber]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      meta: { job },
    };
  });

  rows.sort((a, b) => {
    if (Boolean(a.isBlockedRow) !== Boolean(b.isBlockedRow)) return a.isBlockedRow ? -1 : 1;
    if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
    return (b.meta.job.updatedAt || '').localeCompare(a.meta.job.updatedAt || '');
  });

  const filterTabs: GenericPipelineFilterTab[] = [
    { id: 'all', label: 'All', count: rows.length },
    { id: 'aware', label: 'Assigned', count: rows.filter((r) => r.filterTags.includes('aware')).length },
    { id: 'started', label: 'Started', count: rows.filter((r) => r.filterTags.includes('started')).length, dotTone: 'emerald' },
    { id: 'overdue', label: 'Overdue', count: rows.filter((r) => r.filterTags.includes('overdue')).length, dotTone: 'rose' },
    { id: 'escalated', label: 'Escalated / PO', count: rows.filter((r) => r.filterTags.includes('escalated')).length, dotTone: 'amber' },
    { id: 'completed', label: 'Completed', count: rows.filter((r) => r.filterTags.includes('completed')).length },
  ];

  return { rows, filterTabs };
}
