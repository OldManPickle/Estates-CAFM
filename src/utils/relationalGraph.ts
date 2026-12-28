import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ContractorSupplier,
  PurchaseOrderRecord,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import { doesAssetMatchContractor, sanitizeDocId } from './storage';
import {
  resolvePrimaryContractorContract,
  type EvaluatedContractorContract,
} from './contractorContracts';

export type RelationalEntityType = 'asset' | 'contractor' | 'ppm' | 'callout' | 'reactive' | 'po';

export interface RelationalDataset {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  ppmRegimes: AssetPpmRegime[];
  callouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
  purchaseOrders: PurchaseOrderRecord[];
}

export interface EntityReference {
  type: RelationalEntityType;
  id: string;
  label: string;
  sublabel?: string;
}

export interface ConnectedAssetLink {
  asset: AssetItem;
  relationship: 'direct' | 'inherited' | 'assigned';
  canUnlink: boolean;
}

export interface ConnectedContractorLink {
  contractor: ContractorSupplier;
  relationship: 'primary' | 'attending' | 'po_supplier';
  canUnlink: boolean;
}

export interface ConnectedPpmLink {
  ppm: AssetPpmRegime;
  asset?: AssetItem;
  relationship: 'direct' | 'asset_schedule' | 'source';
  canUnlink: boolean;
}

export interface ConnectedCalloutLink {
  callout: CalloutRecord;
  relationship: 'direct' | 'ppm_remedial' | 'escalated';
  canUnlink: boolean;
}

export interface ConnectedReactiveLink {
  job: ReactiveBreakdownJob;
  relationship: 'direct' | 'ppm_remedial' | 'escalated';
  canUnlink: boolean;
}

export interface ConnectedPoLink {
  po: PurchaseOrderRecord;
  relationship: 'direct' | 'inherited';
  canUnlink: boolean;
}

export interface CostAllocationSummary {
  totalNetGbp: number;
  totalVatGbp: number;
  totalGrossGbp: number;
  totalInvoicedGbp: number;
  poCount: number;
  costCodeLabel?: string;
}

export interface ConnectedRecordsResult {
  entityType: RelationalEntityType;
  entityId: string;
  found: boolean;
  label: string;
  sublabel?: string;
  assets: ConnectedAssetLink[];
  contractors: ConnectedContractorLink[];
  ppms: ConnectedPpmLink[];
  callouts: ConnectedCalloutLink[];
  reactiveJobs: ConnectedReactiveLink[];
  purchaseOrders: ConnectedPoLink[];
  primaryContract?: EvaluatedContractorContract | null;
  costSummary: CostAllocationSummary;
  counts: {
    assets: number;
    contractors: number;
    ppms: number;
    workOrders: number;
    callouts: number;
    reactiveJobs: number;
    purchaseOrders: number;
    total: number;
  };
}

function getSyncedReactiveId(calloutId: string): string {
  return sanitizeDocId(`callout-${calloutId}`);
}

function matchesTenant(recordTenantId: string | undefined, tenantId?: string): boolean {
  if (!tenantId) return true;
  if (!recordTenantId) return true;
  return recordTenantId.trim().toLowerCase() === tenantId.trim().toLowerCase();
}

function normalizeStr(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

/**
 * Resolves a ContractorSupplier from an explicit contractorId first,
 * falling back safely to legacy text/name matching (`assignedTo`, `contractorName`, etc.).
 */
export function resolveContractorFromFields(
  contractors: ContractorSupplier[],
  contractorId?: string,
  contractorNameOrAssignedTo?: string
): ContractorSupplier | undefined {
  if (contractorId && contractorId.trim()) {
    const idNorm = contractorId.trim();
    const byId = contractors.find((c) => c.id === idNorm);
    if (byId) return byId;
  }
  if (contractorNameOrAssignedTo && contractorNameOrAssignedTo.trim()) {
    const nameTrim = contractorNameOrAssignedTo.trim();
    const nameLower = nameTrim.toLowerCase();
    const exact = contractors.find((c) => c.companyName.trim().toLowerCase() === nameLower);
    if (exact) return exact;
    return contractors.find((c) => doesAssetMatchContractor(nameTrim, c.companyName));
  }
  return undefined;
}

/**
 * Resolves an AssetItem from an explicit assetId first,
 * falling back safely to legacy assetCode matching.
 */
export function resolveAssetFromFields(
  assets: AssetItem[],
  assetId?: string,
  assetCode?: string
): AssetItem | undefined {
  if (assetId && assetId.trim()) {
    const idTrim = assetId.trim();
    const byId = assets.find((a) => a.id === idTrim);
    if (byId) return byId;
  }
  if (assetCode && assetCode.trim() && assetCode.trim() !== 'SITE-GEN') {
    const codeLower = assetCode.trim().toLowerCase();
    return assets.find((a) => a.assetCode.trim().toLowerCase() === codeLower);
  }
  return undefined;
}

/**
 * Builds a virtual AssetPpmRegime representation when an asset has a legacy
 * single-schedule PPM (`ppmFrequency` / `nextDueDate`) without explicit multi-frequency regimes,
 * or looks up an existing AssetPpmRegime by ID.
 */
export function resolvePpmRegimeById(
  ppmId: string,
  ppmRegimes: AssetPpmRegime[],
  assets: AssetItem[],
  tenantId?: string
): AssetPpmRegime | undefined {
  const direct = ppmRegimes.find(
    (r) => r.id === ppmId && matchesTenant(r.orgId, tenantId)
  );
  if (direct) return direct;

  // Support virtual legacy PPM ID format: `legacy-ppm:<assetId>`
  if (ppmId.startsWith('legacy-ppm:')) {
    const assetId = ppmId.slice('legacy-ppm:'.length);
    const asset = assets.find((a) => a.id === assetId && matchesTenant(a.orgId, tenantId));
    if (!asset) return undefined;
    return {
      id: ppmId,
      orgId: asset.orgId || tenantId || '',
      assetId: asset.id,
      regimeName: `${asset.assetDescription} (${asset.ppmFrequency} PPM)`,
      sfg20ScheduleCode: asset.sfg20Code,
      sfg20Tier: asset.sfg20Tier,
      frequency: asset.ppmFrequency,
      anchorMode: 'fixed_schedule',
      nextDueDate: asset.nextDueDate || '',
      lastCompletedDate: asset.lastCompletedDate,
      assignedTo: asset.assignedTo || 'Unassigned',
      contractorId: asset.contractorId,
      requiresCertificate: asset.sfg20Tier === 'Statutory',
      estimatedHours: asset.estimatedHours ?? 1,
      active: asset.assetStatus === 'Active',
      notes: asset.maintenanceNotes,
      updatedAt: asset.updatedAt || new Date().toISOString(),
    };
  }

  return undefined;
}

function summarizeCost(pos: PurchaseOrderRecord[], costCodeLabel?: string): CostAllocationSummary {
  let totalNetGbp = 0;
  let totalVatGbp = 0;
  let totalGrossGbp = 0;
  let totalInvoicedGbp = 0;

  for (const po of pos) {
    if (po.status === 'cancelled' || po.status === 'rejected') continue;
    totalNetGbp += Number(po.netAmount || 0);
    totalVatGbp += Number(po.vatAmount || 0);
    totalGrossGbp += Number(po.grossAmount || 0);
    totalInvoicedGbp += Number(po.invoicedGrossAmount ?? po.grossAmount ?? 0);
  }

  return {
    totalNetGbp: Math.round(totalNetGbp * 100) / 100,
    totalVatGbp: Math.round(totalVatGbp * 100) / 100,
    totalGrossGbp: Math.round(totalGrossGbp * 100) / 100,
    totalInvoicedGbp: Math.round(totalInvoicedGbp * 100) / 100,
    poCount: pos.length,
    costCodeLabel,
  };
}

/**
 * Pure, tenant-scoped bidirectional relational resolver across:
 * Assets, Contractors, PPM Schedules, Reactive Work Orders / Call-Outs, and Purchase Orders.
 */
export function resolveConnectedRecords(params: {
  entityType: RelationalEntityType;
  entityId: string;
  tenantId?: string;
  dataset: RelationalDataset;
}): ConnectedRecordsResult {
  const { entityType, entityId, tenantId, dataset } = params;

  const scopedAssets = dataset.assets.filter(
    (a) => !a.isVirtualParent && matchesTenant(a.orgId, tenantId)
  );
  const scopedContractors = dataset.contractors.filter((c) => matchesTenant(c.orgId, tenantId));
  const scopedPpms = dataset.ppmRegimes.filter((r) => matchesTenant(r.orgId, tenantId));
  const scopedCallouts = dataset.callouts.filter((c) => matchesTenant(c.orgId, tenantId));
  const scopedReactives = dataset.reactiveJobs.filter((j) => matchesTenant(j.tenantId, tenantId));
  const scopedPos = dataset.purchaseOrders.filter((p) => matchesTenant(p.orgId, tenantId));

  const assetMap = new Map<string, AssetItem>();
  for (const a of scopedAssets) assetMap.set(a.id, a);

  const outAssets: ConnectedAssetLink[] = [];
  const seenAssets = new Set<string>();
  const addAsset = (asset: AssetItem | undefined, relationship: ConnectedAssetLink['relationship'], canUnlink = false) => {
    if (!asset || seenAssets.has(asset.id)) return;
    seenAssets.add(asset.id);
    outAssets.push({ asset, relationship, canUnlink });
  };

  const outContractors: ConnectedContractorLink[] = [];
  const seenContractors = new Set<string>();
  const addContractor = (
    contractor: ContractorSupplier | undefined,
    relationship: ConnectedContractorLink['relationship'],
    canUnlink = false
  ) => {
    if (!contractor || seenContractors.has(contractor.id)) return;
    seenContractors.add(contractor.id);
    outContractors.push({ contractor, relationship, canUnlink });
  };

  const outPpms: ConnectedPpmLink[] = [];
  const seenPpms = new Set<string>();
  const addPpm = (ppm: AssetPpmRegime | undefined, relationship: ConnectedPpmLink['relationship'], canUnlink = false) => {
    if (!ppm || seenPpms.has(ppm.id)) return;
    seenPpms.add(ppm.id);
    outPpms.push({ ppm, asset: assetMap.get(ppm.assetId), relationship, canUnlink });
  };

  const outCallouts: ConnectedCalloutLink[] = [];
  const seenCallouts = new Set<string>();
  const addCallout = (
    callout: CalloutRecord | undefined,
    relationship: ConnectedCalloutLink['relationship'],
    canUnlink = false
  ) => {
    if (!callout || seenCallouts.has(callout.id)) return;
    seenCallouts.add(callout.id);
    outCallouts.push({ callout, relationship, canUnlink });
  };

  const outReactives: ConnectedReactiveLink[] = [];
  const seenReactives = new Set<string>();
  const addReactive = (
    job: ReactiveBreakdownJob | undefined,
    relationship: ConnectedReactiveLink['relationship'],
    canUnlink = false
  ) => {
    if (!job || seenReactives.has(job.id)) return;
    // Deduplicate reactive mirror of an already-added CalloutRecord
    if (job.escalatedCalloutId && seenCallouts.has(job.escalatedCalloutId)) return;
    for (const cid of seenCallouts) {
      if (getSyncedReactiveId(cid) === job.id) return;
    }
    seenReactives.add(job.id);
    outReactives.push({ job, relationship, canUnlink });
  };

  const outPos: ConnectedPoLink[] = [];
  const seenPos = new Set<string>();
  const addPo = (po: PurchaseOrderRecord | undefined, relationship: ConnectedPoLink['relationship'], canUnlink = false) => {
    if (!po || seenPos.has(po.id)) return;
    seenPos.add(po.id);
    outPos.push({ po, relationship, canUnlink });
  };

  let found = false;
  let label = entityId;
  let sublabel: string | undefined;
  let primaryContract: EvaluatedContractorContract | null | undefined;
  let costCodeLabel: string | undefined;

  if (entityType === 'asset') {
    const asset = resolveAssetFromFields(scopedAssets, entityId, entityId);
    if (asset) {
      found = true;
      label = `${asset.assetCode} · ${asset.assetDescription}`;
      sublabel = `${asset.building}${asset.location ? ` · ${asset.location}` : ''}`;

      // Primary assigned contractor
      const primaryContractor = resolveContractorFromFields(
        scopedContractors,
        asset.contractorId,
        asset.assignedTo
      );
      addContractor(primaryContractor, 'primary', true);

      // PPM Schedules on this asset
      const assetRegimes = scopedPpms.filter((r) => r.assetId === asset.id);
      for (const r of assetRegimes) {
        addPpm(r, 'direct', false);
        addContractor(
          resolveContractorFromFields(scopedContractors, r.contractorId, r.assignedTo),
          'attending',
          false
        );
      }
      if (assetRegimes.length === 0 && asset.ppmFrequency && asset.ppmFrequency !== 'None') {
        const virtualPpm = resolvePpmRegimeById(`legacy-ppm:${asset.id}`, scopedPpms, scopedAssets, tenantId);
        addPpm(virtualPpm, 'asset_schedule', false);
      }

      // Call-outs on this asset
      const assetCodeLower = normalizeStr(asset.assetCode);
      for (const c of scopedCallouts) {
        if (c.assetId === asset.id || (assetCodeLower && normalizeStr(c.assetCode) === assetCodeLower)) {
          addCallout(c, 'direct', true);
          if (c.assignmentType !== 'in_house') {
            addContractor(
              resolveContractorFromFields(scopedContractors, c.contractorId, c.contractorName),
              'attending',
              false
            );
          }
        }
      }

      // Reactive jobs on this asset (deduplicated against callouts)
      for (const j of scopedReactives) {
        if (j.assetId === asset.id || (assetCodeLower && normalizeStr(j.assetCode) === assetCodeLower)) {
          addReactive(j, 'direct', true);
          addContractor(
            resolveContractorFromFields(scopedContractors, j.contractorId, j.contractorName || j.assignedEngineerName),
            'attending',
            false
          );
        }
      }

      // Purchase orders directly linked to this asset OR inherited via linked callouts / reactives / PPMs
      for (const po of scopedPos) {
        const directAssetMatch =
          po.assetId === asset.id ||
          (assetCodeLower && normalizeStr(po.assetCode) === assetCodeLower) ||
          (Array.isArray(po.additionalAssetIds) && po.additionalAssetIds.includes(asset.id));
        const inheritedMatch =
          (po.calloutId && seenCallouts.has(po.calloutId)) ||
          (po.reactiveJobId && seenReactives.has(po.reactiveJobId)) ||
          (po.ppmRegimeId && seenPpms.has(po.ppmRegimeId));

        if (directAssetMatch) {
          addPo(po, 'direct', true);
          addContractor(
            resolveContractorFromFields(scopedContractors, po.contractorId, po.contractorName),
            'po_supplier',
            false
          );
        } else if (inheritedMatch) {
          addPo(po, 'inherited', false);
          addContractor(
            resolveContractorFromFields(scopedContractors, po.contractorId, po.contractorName),
            'po_supplier',
            false
          );
        }
      }
    }
  } else if (entityType === 'contractor') {
    const contractor = scopedContractors.find((c) => c.id === entityId);
    if (contractor) {
      found = true;
      label = contractor.companyName;
      sublabel = `${contractor.tradeCategory} · ${contractor.accountNumber}`;
      primaryContract = resolvePrimaryContractorContract(contractor);

      const matchesThisContractor = (id?: string, name?: string): boolean => {
        if (id && id.trim() === contractor.id) return true;
        if (!name || !name.trim()) return false;
        return (
          normalizeStr(name) === normalizeStr(contractor.companyName) ||
          doesAssetMatchContractor(name, contractor.companyName)
        );
      };

      // Covered Assets
      for (const a of scopedAssets) {
        if (matchesThisContractor(a.contractorId, a.assignedTo)) {
          addAsset(a, 'assigned', true);
        }
      }

      // Assigned PPM Schedules
      for (const r of scopedPpms) {
        const linkedAsset = assetMap.get(r.assetId);
        if (
          matchesThisContractor(r.contractorId, r.assignedTo) ||
          (!r.contractorId && !r.assignedTo && linkedAsset && seenAssets.has(linkedAsset.id))
        ) {
          addPpm(r, 'direct', true);
          addAsset(linkedAsset, 'inherited', false);
        }
      }

      // Call-outs
      for (const c of scopedCallouts) {
        if (c.assignmentType === 'in_house') continue;
        if (matchesThisContractor(c.contractorId, c.contractorName)) {
          addCallout(c, 'direct', true);
          addAsset(resolveAssetFromFields(scopedAssets, c.assetId, c.assetCode), 'inherited', false);
        }
      }

      // Reactive jobs
      for (const j of scopedReactives) {
        if (matchesThisContractor(j.contractorId, j.contractorName || j.assignedEngineerName)) {
          addReactive(j, 'direct', true);
          addAsset(resolveAssetFromFields(scopedAssets, j.assetId, j.assetCode), 'inherited', false);
        }
      }

      // Purchase orders
      for (const po of scopedPos) {
        if (matchesThisContractor(po.contractorId, po.contractorName)) {
          addPo(po, 'direct', true);
          addAsset(resolveAssetFromFields(scopedAssets, po.assetId, po.assetCode), 'inherited', false);
        }
      }
    }
  } else if (entityType === 'ppm') {
    const ppm = resolvePpmRegimeById(entityId, scopedPpms, scopedAssets, tenantId);
    if (ppm) {
      found = true;
      label = ppm.regimeName;
      sublabel = `${ppm.frequency} · ${ppm.sfg20Tier}`;

      // Target Asset
      const targetAsset = assetMap.get(ppm.assetId);
      addAsset(targetAsset, 'direct', false);

      // Assigned Contractor (explicit FK -> regime.assignedTo -> asset.contractor)
      const assignedContractor =
        resolveContractorFromFields(scopedContractors, ppm.contractorId, ppm.assignedTo) ||
        (targetAsset
          ? resolveContractorFromFields(scopedContractors, targetAsset.contractorId, targetAsset.assignedTo)
          : undefined);
      addContractor(assignedContractor, 'primary', true);

      // Generated / related Work Orders (Callouts & Reactive Jobs)
      for (const c of scopedCallouts) {
        if (c.ppmRegimeId === ppm.id) {
          addCallout(c, 'direct', true);
        } else if (
          targetAsset &&
          (c.assetId === targetAsset.id || normalizeStr(c.assetCode) === normalizeStr(targetAsset.assetCode)) &&
          /ppm|remedial|service|inspection/i.test(c.defectDescription || '')
        ) {
          addCallout(c, 'ppm_remedial', false);
        }
      }

      for (const j of scopedReactives) {
        if (j.ppmRegimeId === ppm.id) {
          addReactive(j, 'direct', true);
        } else if (
          targetAsset &&
          (j.assetId === targetAsset.id || normalizeStr(j.assetCode) === normalizeStr(targetAsset.assetCode)) &&
          /ppm|remedial|service|inspection/i.test(j.description || '')
        ) {
          addReactive(j, 'ppm_remedial', false);
        }
      }

      // Linked Purchase Orders (direct ppmRegimeId OR via linked work orders / asset PPM POs)
      for (const po of scopedPos) {
        if (po.ppmRegimeId === ppm.id) {
          addPo(po, 'direct', true);
        } else if (
          (po.calloutId && seenCallouts.has(po.calloutId)) ||
          (po.reactiveJobId && seenReactives.has(po.reactiveJobId)) ||
          (po.sourceType === 'ppm' &&
            targetAsset &&
            (po.assetId === targetAsset.id || normalizeStr(po.assetCode) === normalizeStr(targetAsset.assetCode)))
        ) {
          addPo(po, 'inherited', false);
        }
      }
    }
  } else if (entityType === 'callout') {
    const callout = scopedCallouts.find((c) => c.id === entityId);
    if (callout) {
      found = true;
      label = callout.referenceNumber || callout.id;
      sublabel = `${callout.building}${callout.location ? ` · ${callout.location}` : ''}`;

      // Linked Asset
      const linkedAsset = resolveAssetFromFields(scopedAssets, callout.assetId, callout.assetCode);
      addAsset(linkedAsset, 'direct', true);

      // Linked Contractor
      if (callout.assignmentType !== 'in_house') {
        const linkedContractor = resolveContractorFromFields(
          scopedContractors,
          callout.contractorId,
          callout.contractorName
        );
        addContractor(linkedContractor, 'primary', true);
      }

      // Source PPM (explicit ppmRegimeId or active regimes on the asset)
      if (callout.ppmRegimeId) {
        addPpm(
          resolvePpmRegimeById(callout.ppmRegimeId, scopedPpms, scopedAssets, tenantId),
          'source',
          true
        );
      }
      if (linkedAsset) {
        for (const r of scopedPpms) {
          if (r.assetId === linkedAsset.id) {
            addPpm(r, 'asset_schedule', false);
          }
        }
      }

      // Linked Purchase Orders
      for (const po of scopedPos) {
        if (
          po.calloutId === callout.id ||
          (po.calloutRef && normalizeStr(po.calloutRef) === normalizeStr(callout.referenceNumber))
        ) {
          addPo(po, 'direct', true);
        }
      }
    }
  } else if (entityType === 'reactive') {
    const job = scopedReactives.find((j) => j.id === entityId);
    if (job) {
      found = true;
      label = job.referenceNumber || job.id;
      sublabel = `${job.site}${job.location ? ` · ${job.location}` : ''}`;

      // Linked Asset
      const linkedAsset = resolveAssetFromFields(scopedAssets, job.assetId, job.assetCode);
      addAsset(linkedAsset, 'direct', true);

      // Escalated Callout
      const escalatedCallout = job.escalatedCalloutId
        ? scopedCallouts.find((c) => c.id === job.escalatedCalloutId)
        : scopedCallouts.find((c) => getSyncedReactiveId(c.id) === job.id);
      if (escalatedCallout) {
        addCallout(escalatedCallout, 'escalated', false);
      }

      // Linked Contractor
      const linkedContractor =
        resolveContractorFromFields(
          scopedContractors,
          job.contractorId,
          job.contractorName || job.assignedEngineerName
        ) ||
        (escalatedCallout && escalatedCallout.assignmentType !== 'in_house'
          ? resolveContractorFromFields(
              scopedContractors,
              escalatedCallout.contractorId,
              escalatedCallout.contractorName
            )
          : undefined);
      addContractor(linkedContractor, 'primary', true);

      // Source PPM
      if (job.ppmRegimeId) {
        addPpm(
          resolvePpmRegimeById(job.ppmRegimeId, scopedPpms, scopedAssets, tenantId),
          'source',
          true
        );
      }
      if (linkedAsset) {
        for (const r of scopedPpms) {
          if (r.assetId === linkedAsset.id) {
            addPpm(r, 'asset_schedule', false);
          }
        }
      }

      // Linked Purchase Orders
      for (const po of scopedPos) {
        if (
          po.reactiveJobId === job.id ||
          (escalatedCallout && po.calloutId === escalatedCallout.id) ||
          (po.reactiveJobRef && normalizeStr(po.reactiveJobRef) === normalizeStr(job.referenceNumber))
        ) {
          addPo(po, 'direct', true);
        }
      }
    }
  } else if (entityType === 'po') {
    const po = scopedPos.find((p) => p.id === entityId);
    if (po) {
      found = true;
      label = po.poNumber;
      sublabel = po.title;
      costCodeLabel = po.costCodeLabel;

      // Contractor
      addContractor(
        resolveContractorFromFields(scopedContractors, po.contractorId, po.contractorName),
        'primary',
        true
      );

      // Linked Callout
      const linkedCallout = po.calloutId
        ? scopedCallouts.find((c) => c.id === po.calloutId)
        : po.calloutRef
        ? scopedCallouts.find((c) => normalizeStr(c.referenceNumber) === normalizeStr(po.calloutRef))
        : undefined;
      addCallout(linkedCallout, 'direct', true);

      // Linked Reactive Job
      const linkedReactive = po.reactiveJobId
        ? scopedReactives.find((j) => j.id === po.reactiveJobId)
        : po.reactiveJobRef
        ? scopedReactives.find((j) => normalizeStr(j.referenceNumber) === normalizeStr(po.reactiveJobRef))
        : undefined;
      addReactive(linkedReactive, 'direct', true);

      // Linked PPM Schedule
      const linkedPpm = po.ppmRegimeId
        ? resolvePpmRegimeById(po.ppmRegimeId, scopedPpms, scopedAssets, tenantId)
        : undefined;
      addPpm(linkedPpm, 'direct', true);

      // Direct Assets
      addAsset(resolveAssetFromFields(scopedAssets, po.assetId, po.assetCode), 'direct', true);
      if (Array.isArray(po.additionalAssetIds)) {
        for (const extraId of po.additionalAssetIds) {
          addAsset(assetMap.get(extraId), 'direct', true);
        }
      }

      // Inherited Assets from linked Callout / Reactive Job / PPM
      if (linkedCallout) {
        addAsset(
          resolveAssetFromFields(scopedAssets, linkedCallout.assetId, linkedCallout.assetCode),
          'inherited',
          false
        );
      }
      if (linkedReactive) {
        addAsset(
          resolveAssetFromFields(scopedAssets, linkedReactive.assetId, linkedReactive.assetCode),
          'inherited',
          false
        );
      }
      if (linkedPpm) {
        addAsset(assetMap.get(linkedPpm.assetId), 'inherited', false);
      }

      // Include self in cost summary
      outPos.push({ po, relationship: 'direct', canUnlink: false });
      seenPos.add(po.id);
    }
  }

  const posForCost = entityType === 'po' ? outPos.map((x) => x.po) : outPos.map((x) => x.po);
  const costSummary = summarizeCost(posForCost, costCodeLabel);
  const workOrdersCount = outCallouts.length + outReactives.length;
  const visiblePoCount = entityType === 'po' ? 0 : outPos.length;

  return {
    entityType,
    entityId,
    found,
    label,
    sublabel,
    assets: outAssets,
    contractors: outContractors,
    ppms: outPpms,
    callouts: outCallouts,
    reactiveJobs: outReactives,
    purchaseOrders: entityType === 'po' ? [] : outPos,
    primaryContract,
    costSummary,
    counts: {
      assets: outAssets.length,
      contractors: outContractors.length,
      ppms: outPpms.length,
      workOrders: workOrdersCount,
      callouts: outCallouts.length,
      reactiveJobs: outReactives.length,
      purchaseOrders: visiblePoCount,
      total:
        outAssets.length +
        outContractors.length +
        outPpms.length +
        workOrdersCount +
        visiblePoCount,
    },
  };
}
