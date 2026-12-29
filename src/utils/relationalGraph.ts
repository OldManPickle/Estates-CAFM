import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  ContractorQuote,
  ContractorSupplier,
  CostCodeBudget,
  PersonalJob,
  PurchaseOrderRecord,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import { doesAssetMatchContractor, sanitizeDocId } from './storage';
import {
  resolvePrimaryContractorContract,
  type EvaluatedContractorContract,
} from './contractorContracts';
import { getPoAllocatedAmountForAsset } from './assetCostAllocation';

export type RelationalEntityType =
  | 'asset'
  | 'contractor'
  | 'ppm'
  | 'callout'
  | 'reactive'
  | 'personal_job'
  | 'quote'
  | 'po'
  | 'cost_code'
  | 'document';

export interface RelationalDataset {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  ppmRegimes: AssetPpmRegime[];
  callouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
  purchaseOrders: PurchaseOrderRecord[];
  personalJobs?: PersonalJob[];
  quotes?: ContractorQuote[];
  costCodes?: CostCodeBudget[];
  documents?: ComplianceDocument[];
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
  allocatedAmountGbp?: number;
  allocatedPercent?: number;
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

export interface ConnectedPersonalJobLink {
  job: PersonalJob;
  relationship: 'direct' | 'escalated' | 'asset_task';
  canUnlink: boolean;
}

export interface ConnectedQuoteLink {
  quote: ContractorQuote;
  relationship: 'direct' | 'converted_po' | 'inherited';
  canUnlink: boolean;
}

export interface ConnectedPoLink {
  po: PurchaseOrderRecord;
  relationship: 'direct' | 'inherited';
  canUnlink: boolean;
  allocatedAmountGbp?: number;
  allocatedPercent?: number;
}

export interface ConnectedCostCodeLink {
  costCode: CostCodeBudget;
  committedGbp: number;
  invoicedGbp: number;
  utilizationPct: number;
  poCount: number;
}

export interface ConnectedDocumentLink {
  document: ComplianceDocument;
  relationship: 'direct' | 'po_attachment' | 'quote_attachment' | 'inherited';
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
  personalJobs: ConnectedPersonalJobLink[];
  quotes: ConnectedQuoteLink[];
  purchaseOrders: ConnectedPoLink[];
  costCodes: ConnectedCostCodeLink[];
  documents: ConnectedDocumentLink[];
  primaryContract?: EvaluatedContractorContract | null;
  costSummary: CostAllocationSummary;
  counts: {
    assets: number;
    contractors: number;
    ppms: number;
    workOrders: number;
    callouts: number;
    reactiveJobs: number;
    personalJobs: number;
    quotes: number;
    purchaseOrders: number;
    costCodes: number;
    documents: number;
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

function summarizeCost(
  pos: PurchaseOrderRecord[],
  costCodeLabel?: string,
  scopedAsset?: { id: string; assetCode?: string }
): CostAllocationSummary {
  let totalNetGbp = 0;
  let totalVatGbp = 0;
  let totalGrossGbp = 0;
  let totalInvoicedGbp = 0;

  for (const po of pos) {
    if (po.status === 'cancelled' || po.status === 'rejected') continue;
    if (scopedAsset) {
      const share = getPoAllocatedAmountForAsset(po, scopedAsset.id, scopedAsset.assetCode);
      const ratio = po.grossAmount > 0 ? share.amountGbp / po.grossAmount : share.percent / 100;
      totalNetGbp += Number(po.netAmount || 0) * ratio;
      totalVatGbp += Number(po.vatAmount || 0) * ratio;
      totalGrossGbp += share.amountGbp;
      totalInvoicedGbp += Number(po.invoicedGrossAmount ?? po.grossAmount ?? 0) * ratio;
    } else {
      totalNetGbp += Number(po.netAmount || 0);
      totalVatGbp += Number(po.vatAmount || 0);
      totalGrossGbp += Number(po.grossAmount || 0);
      totalInvoicedGbp += Number(po.invoicedGrossAmount ?? po.grossAmount ?? 0);
    }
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

function computeCostCodeRollup(
  costCode: CostCodeBudget,
  scopedPos: PurchaseOrderRecord[]
): ConnectedCostCodeLink {
  let committedGbp = 0;
  let invoicedGbp = 0;
  let poCount = 0;
  const codePrefix = normalizeStr(costCode.code);

  for (const po of scopedPos) {
    if (po.status === 'cancelled' || po.status === 'rejected') continue;
    const match =
      po.costCodeId === costCode.id ||
      (codePrefix && normalizeStr(po.costCodeLabel).startsWith(codePrefix));
    if (!match) continue;
    poCount += 1;
    committedGbp += Number(po.grossAmount || 0);
    if (typeof po.invoicedGrossAmount === 'number' && po.invoicedGrossAmount > 0) {
      invoicedGbp += po.invoicedGrossAmount;
    }
  }

  const budget = Math.max(0, Number(costCode.annualBudget) || 0);
  const utilizationPct = budget > 0 ? Math.round((committedGbp / budget) * 1000) / 10 : 0;

  return {
    costCode,
    committedGbp: Math.round(committedGbp * 100) / 100,
    invoicedGbp: Math.round(invoicedGbp * 100) / 100,
    utilizationPct,
    poCount,
  };
}

function poLinksToAsset(po: PurchaseOrderRecord, asset: AssetItem): boolean {
  const assetCodeLower = normalizeStr(asset.assetCode);
  if (po.assetId === asset.id) return true;
  if (assetCodeLower && normalizeStr(po.assetCode) === assetCodeLower) return true;
  if (Array.isArray(po.additionalAssetIds) && po.additionalAssetIds.includes(asset.id)) return true;
  if (
    Array.isArray(po.assetCostAllocations) &&
    po.assetCostAllocations.some(
      (a) => a.assetId === asset.id || (assetCodeLower && normalizeStr(a.assetCode) === assetCodeLower)
    )
  ) {
    return true;
  }
  return false;
}

/**
 * Pure, tenant-scoped 10-module bidirectional relational resolver across:
 * Assets, Contractors, PPM Schedules, Reactive Work Orders, Call-Outs,
 * In-House Personal Jobs, Quotes, Purchase Orders, Cost Code Budgets, and Compliance Documents.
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
  const scopedPersonalJobs = (dataset.personalJobs || []).filter((j) =>
    matchesTenant(j.companyId, tenantId)
  );
  const scopedQuotes = (dataset.quotes || []).filter((q) => matchesTenant(q.orgId, tenantId));
  const scopedCostCodes = (dataset.costCodes || []).filter((c) => matchesTenant(c.orgId, tenantId));
  const scopedDocuments = (dataset.documents || []).filter((d) => matchesTenant(d.orgId, tenantId));

  const assetMap = new Map<string, AssetItem>();
  for (const a of scopedAssets) assetMap.set(a.id, a);
  const costCodeMap = new Map<string, CostCodeBudget>();
  for (const cc of scopedCostCodes) costCodeMap.set(cc.id, cc);
  const documentMap = new Map<string, ComplianceDocument>();
  for (const d of scopedDocuments) documentMap.set(d.id, d);

  const outAssets: ConnectedAssetLink[] = [];
  const seenAssets = new Set<string>();
  const addAsset = (
    asset: AssetItem | undefined,
    relationship: ConnectedAssetLink['relationship'],
    canUnlink = false,
    allocation?: { amountGbp?: number; percent?: number }
  ) => {
    if (!asset || seenAssets.has(asset.id)) return;
    seenAssets.add(asset.id);
    outAssets.push({
      asset,
      relationship,
      canUnlink,
      ...(allocation?.amountGbp !== undefined ? { allocatedAmountGbp: allocation.amountGbp } : {}),
      ...(allocation?.percent !== undefined ? { allocatedPercent: allocation.percent } : {}),
    });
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
  const addPpm = (
    ppm: AssetPpmRegime | undefined,
    relationship: ConnectedPpmLink['relationship'],
    canUnlink = false
  ) => {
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
    if (job.escalatedCalloutId && seenCallouts.has(job.escalatedCalloutId)) return;
    for (const cid of seenCallouts) {
      if (getSyncedReactiveId(cid) === job.id) return;
    }
    seenReactives.add(job.id);
    outReactives.push({ job, relationship, canUnlink });
  };

  const outPersonalJobs: ConnectedPersonalJobLink[] = [];
  const seenPersonalJobs = new Set<string>();
  const addPersonalJob = (
    job: PersonalJob | undefined,
    relationship: ConnectedPersonalJobLink['relationship'],
    canUnlink = false
  ) => {
    if (!job || seenPersonalJobs.has(job.id)) return;
    seenPersonalJobs.add(job.id);
    outPersonalJobs.push({ job, relationship, canUnlink });
  };

  const outQuotes: ConnectedQuoteLink[] = [];
  const seenQuotes = new Set<string>();
  const addQuote = (
    quote: ContractorQuote | undefined,
    relationship: ConnectedQuoteLink['relationship'],
    canUnlink = false
  ) => {
    if (!quote || seenQuotes.has(quote.id)) return;
    seenQuotes.add(quote.id);
    outQuotes.push({ quote, relationship, canUnlink });
  };

  const outPos: ConnectedPoLink[] = [];
  const seenPos = new Set<string>();
  const addPo = (
    po: PurchaseOrderRecord | undefined,
    relationship: ConnectedPoLink['relationship'],
    canUnlink = false,
    allocation?: { amountGbp?: number; percent?: number }
  ) => {
    if (!po || seenPos.has(po.id)) return;
    seenPos.add(po.id);
    outPos.push({
      po,
      relationship,
      canUnlink,
      ...(allocation?.amountGbp !== undefined ? { allocatedAmountGbp: allocation.amountGbp } : {}),
      ...(allocation?.percent !== undefined ? { allocatedPercent: allocation.percent } : {}),
    });
  };

  const outCostCodes: ConnectedCostCodeLink[] = [];
  const seenCostCodes = new Set<string>();
  const addCostCode = (costCode: CostCodeBudget | undefined) => {
    if (!costCode || seenCostCodes.has(costCode.id)) return;
    seenCostCodes.add(costCode.id);
    outCostCodes.push(computeCostCodeRollup(costCode, scopedPos));
  };

  const resolveCostCodeFromPo = (po: PurchaseOrderRecord): CostCodeBudget | undefined => {
    if (po.costCodeId && costCodeMap.has(po.costCodeId)) {
      return costCodeMap.get(po.costCodeId);
    }
    if (po.costCodeLabel) {
      const labelLower = normalizeStr(po.costCodeLabel);
      return scopedCostCodes.find(
        (cc) =>
          labelLower.startsWith(normalizeStr(cc.code)) ||
          labelLower.includes(normalizeStr(cc.name))
      );
    }
    return undefined;
  };

  const outDocuments: ConnectedDocumentLink[] = [];
  const seenDocuments = new Set<string>();
  const addDocument = (
    doc: ComplianceDocument | undefined,
    relationship: ConnectedDocumentLink['relationship']
  ) => {
    if (!doc || seenDocuments.has(doc.id)) return;
    seenDocuments.add(doc.id);
    outDocuments.push({ document: doc, relationship });
  };

  const attachCostCodesAndDocsFromPos = (pos: PurchaseOrderRecord[]) => {
    for (const po of pos) {
      addCostCode(resolveCostCodeFromPo(po));
      if (po.poDocumentId) addDocument(documentMap.get(po.poDocumentId), 'po_attachment');
      if (po.quoteDocumentId) addDocument(documentMap.get(po.quoteDocumentId), 'po_attachment');
      if (po.invoiceDocumentId) addDocument(documentMap.get(po.invoiceDocumentId), 'po_attachment');
    }
  };

  let found = false;
  let label = entityId;
  let sublabel: string | undefined;
  let primaryContract: EvaluatedContractorContract | null | undefined;
  let costCodeLabel: string | undefined;
  let scopedAssetForCost: { id: string; assetCode?: string } | undefined;

  if (entityType === 'asset') {
    const asset = resolveAssetFromFields(scopedAssets, entityId, entityId);
    if (asset) {
      found = true;
      label = `${asset.assetCode} · ${asset.assetDescription}`;
      sublabel = `${asset.building}${asset.location ? ` · ${asset.location}` : ''}`;
      scopedAssetForCost = { id: asset.id, assetCode: asset.assetCode };

      const primaryContractor = resolveContractorFromFields(
        scopedContractors,
        asset.contractorId,
        asset.assignedTo
      );
      addContractor(primaryContractor, 'primary', true);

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

      const assetCodeLower = normalizeStr(asset.assetCode);

      // In-House Personal Jobs linked to this asset
      for (const pj of scopedPersonalJobs) {
        if (
          pj.linkedAssetId === asset.id ||
          (assetCodeLower && normalizeStr(pj.linkedAssetCode) === assetCodeLower)
        ) {
          addPersonalJob(pj, 'direct', true);
        }
      }

      // Call-outs on this asset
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

      // Reactive jobs on this asset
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

      // Quotes on this asset or its jobs
      for (const q of scopedQuotes) {
        if (q.status === 'superseded') continue;
        const directQuoteMatch =
          q.assetId === asset.id ||
          (assetCodeLower && normalizeStr(q.assetCode) === assetCodeLower) ||
          (Array.isArray(q.additionalAssetIds) && q.additionalAssetIds.includes(asset.id));
        const inheritedQuoteMatch =
          (q.calloutId && seenCallouts.has(q.calloutId)) ||
          (q.reactiveJobId && seenReactives.has(q.reactiveJobId)) ||
          (q.ppmRegimeId && seenPpms.has(q.ppmRegimeId));
        if (directQuoteMatch) {
          addQuote(q, 'direct', false);
          addContractor(
            resolveContractorFromFields(scopedContractors, q.contractorId, q.contractorName),
            'attending',
            false
          );
        } else if (inheritedQuoteMatch) {
          addQuote(q, 'inherited', false);
        }
      }

      // Purchase orders directly linked to this asset (including multi-asset splits) or inherited
      for (const po of scopedPos) {
        const directAssetMatch = poLinksToAsset(po, asset);
        const inheritedMatch =
          (po.calloutId && seenCallouts.has(po.calloutId)) ||
          (po.reactiveJobId && seenReactives.has(po.reactiveJobId)) ||
          (po.ppmRegimeId && seenPpms.has(po.ppmRegimeId)) ||
          (po.personalJobId && seenPersonalJobs.has(po.personalJobId));

        if (directAssetMatch) {
          const share = getPoAllocatedAmountForAsset(po, asset.id, asset.assetCode);
          addPo(po, 'direct', true, share);
          addContractor(
            resolveContractorFromFields(scopedContractors, po.contractorId, po.contractorName),
            'po_supplier',
            false
          );
        } else if (inheritedMatch) {
          const share = getPoAllocatedAmountForAsset(po, asset.id, asset.assetCode);
          addPo(po, 'inherited', false, share);
          addContractor(
            resolveContractorFromFields(scopedContractors, po.contractorId, po.contractorName),
            'po_supplier',
            false
          );
        }
      }

      attachCostCodesAndDocsFromPos(outPos.map((x) => x.po));

      // Compliance documents on this asset
      for (const doc of scopedDocuments) {
        if (
          doc.assetId === asset.id ||
          (doc.entityType === 'asset' && doc.entityId === asset.id) ||
          (assetCodeLower && normalizeStr(doc.assetCode) === assetCodeLower)
        ) {
          addDocument(doc, 'direct');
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

      for (const a of scopedAssets) {
        if (matchesThisContractor(a.contractorId, a.assignedTo)) {
          addAsset(a, 'assigned', true);
        }
      }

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

      for (const c of scopedCallouts) {
        if (c.assignmentType === 'in_house') continue;
        if (matchesThisContractor(c.contractorId, c.contractorName)) {
          addCallout(c, 'direct', true);
          addAsset(resolveAssetFromFields(scopedAssets, c.assetId, c.assetCode), 'inherited', false);
        }
      }

      for (const j of scopedReactives) {
        if (matchesThisContractor(j.contractorId, j.contractorName || j.assignedEngineerName)) {
          addReactive(j, 'direct', true);
          addAsset(resolveAssetFromFields(scopedAssets, j.assetId, j.assetCode), 'inherited', false);
        }
      }

      for (const q of scopedQuotes) {
        if (q.status === 'superseded') continue;
        if (matchesThisContractor(q.contractorId, q.contractorName)) {
          addQuote(q, 'direct', false);
          addAsset(resolveAssetFromFields(scopedAssets, q.assetId, q.assetCode), 'inherited', false);
        }
      }

      for (const po of scopedPos) {
        if (matchesThisContractor(po.contractorId, po.contractorName)) {
          addPo(po, 'direct', true);
          addAsset(resolveAssetFromFields(scopedAssets, po.assetId, po.assetCode), 'inherited', false);
        }
      }

      for (const pj of scopedPersonalJobs) {
        if (
          matchesThisContractor(pj.linkedContractorId, pj.linkedContractorName) ||
          (pj.linkedCalloutId && seenCallouts.has(pj.linkedCalloutId)) ||
          (pj.linkedPoId && seenPos.has(pj.linkedPoId))
        ) {
          addPersonalJob(pj, 'escalated', false);
        }
      }

      attachCostCodesAndDocsFromPos(outPos.map((x) => x.po));

      for (const doc of scopedDocuments) {
        if (
          matchesThisContractor(doc.contractorId, doc.contractorName) ||
          (doc.entityType === 'contractor' && doc.entityId === contractor.id)
        ) {
          addDocument(doc, 'direct');
        }
      }
    }
  } else if (entityType === 'ppm') {
    const ppm = resolvePpmRegimeById(entityId, scopedPpms, scopedAssets, tenantId);
    if (ppm) {
      found = true;
      label = ppm.regimeName;
      sublabel = `${ppm.frequency} · ${ppm.sfg20Tier}`;

      const targetAsset = assetMap.get(ppm.assetId);
      addAsset(targetAsset, 'direct', false);

      const assignedContractor =
        resolveContractorFromFields(scopedContractors, ppm.contractorId, ppm.assignedTo) ||
        (targetAsset
          ? resolveContractorFromFields(scopedContractors, targetAsset.contractorId, targetAsset.assignedTo)
          : undefined);
      addContractor(assignedContractor, 'primary', true);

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

      if (targetAsset) {
        for (const pj of scopedPersonalJobs) {
          if (
            pj.linkedAssetId === targetAsset.id ||
            normalizeStr(pj.linkedAssetCode) === normalizeStr(targetAsset.assetCode)
          ) {
            addPersonalJob(pj, 'asset_task', false);
          }
        }
      }

      for (const q of scopedQuotes) {
        if (q.status === 'superseded') continue;
        if (
          q.ppmRegimeId === ppm.id ||
          (q.calloutId && seenCallouts.has(q.calloutId)) ||
          (q.reactiveJobId && seenReactives.has(q.reactiveJobId))
        ) {
          addQuote(q, q.ppmRegimeId === ppm.id ? 'direct' : 'inherited', false);
        }
      }

      for (const po of scopedPos) {
        if (po.ppmRegimeId === ppm.id) {
          addPo(po, 'direct', true);
        } else if (
          (po.calloutId && seenCallouts.has(po.calloutId)) ||
          (po.reactiveJobId && seenReactives.has(po.reactiveJobId)) ||
          (po.sourceType === 'ppm' &&
            targetAsset &&
            poLinksToAsset(po, targetAsset))
        ) {
          addPo(po, 'inherited', false);
        }
      }

      attachCostCodesAndDocsFromPos(outPos.map((x) => x.po));

      if (targetAsset) {
        for (const doc of scopedDocuments) {
          if (
            doc.assetId === targetAsset.id ||
            normalizeStr(doc.assetCode) === normalizeStr(targetAsset.assetCode)
          ) {
            addDocument(doc, 'inherited');
          }
        }
      }
    }
  } else if (entityType === 'callout') {
    const callout = scopedCallouts.find((c) => c.id === entityId);
    if (callout) {
      found = true;
      label = callout.referenceNumber || callout.id;
      sublabel = `${callout.building}${callout.location ? ` · ${callout.location}` : ''}`;

      const linkedAsset = resolveAssetFromFields(scopedAssets, callout.assetId, callout.assetCode);
      addAsset(linkedAsset, 'direct', true);

      if (callout.assignmentType !== 'in_house') {
        const linkedContractor = resolveContractorFromFields(
          scopedContractors,
          callout.contractorId,
          callout.contractorName
        );
        addContractor(linkedContractor, 'primary', true);
      }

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

      for (const pj of scopedPersonalJobs) {
        if (
          pj.linkedCalloutId === callout.id ||
          (pj.linkedCalloutRef && normalizeStr(pj.linkedCalloutRef) === normalizeStr(callout.referenceNumber))
        ) {
          addPersonalJob(pj, 'escalated', true);
        }
      }

      for (const q of scopedQuotes) {
        if (q.status === 'superseded') continue;
        if (
          q.calloutId === callout.id ||
          (q.calloutRef && normalizeStr(q.calloutRef) === normalizeStr(callout.referenceNumber))
        ) {
          addQuote(q, 'direct', false);
        }
      }

      for (const po of scopedPos) {
        if (
          po.calloutId === callout.id ||
          (po.calloutRef && normalizeStr(po.calloutRef) === normalizeStr(callout.referenceNumber))
        ) {
          addPo(po, 'direct', true);
        }
      }

      attachCostCodesAndDocsFromPos(outPos.map((x) => x.po));

      for (const doc of scopedDocuments) {
        if (doc.entityType === 'callout' && doc.entityId === callout.id) {
          addDocument(doc, 'direct');
        }
      }
    }
  } else if (entityType === 'reactive') {
    const job = scopedReactives.find((j) => j.id === entityId);
    if (job) {
      found = true;
      label = job.referenceNumber || job.id;
      sublabel = `${job.site}${job.location ? ` · ${job.location}` : ''}`;

      const linkedAsset = resolveAssetFromFields(scopedAssets, job.assetId, job.assetCode);
      addAsset(linkedAsset, 'direct', true);

      const escalatedCallout = job.escalatedCalloutId
        ? scopedCallouts.find((c) => c.id === job.escalatedCalloutId)
        : scopedCallouts.find((c) => getSyncedReactiveId(c.id) === job.id);
      if (escalatedCallout) {
        addCallout(escalatedCallout, 'escalated', false);
      }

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

      for (const pj of scopedPersonalJobs) {
        if (
          pj.linkedReactiveJobId === job.id ||
          (escalatedCallout && pj.linkedCalloutId === escalatedCallout.id)
        ) {
          addPersonalJob(pj, 'escalated', true);
        }
      }

      for (const q of scopedQuotes) {
        if (q.status === 'superseded') continue;
        if (
          q.reactiveJobId === job.id ||
          (escalatedCallout && q.calloutId === escalatedCallout.id)
        ) {
          addQuote(q, 'direct', false);
        }
      }

      for (const po of scopedPos) {
        if (
          po.reactiveJobId === job.id ||
          (escalatedCallout && po.calloutId === escalatedCallout.id) ||
          (po.reactiveJobRef && normalizeStr(po.reactiveJobRef) === normalizeStr(job.referenceNumber))
        ) {
          addPo(po, 'direct', true);
        }
      }

      attachCostCodesAndDocsFromPos(outPos.map((x) => x.po));
    }
  } else if (entityType === 'personal_job') {
    const pj = scopedPersonalJobs.find((j) => j.id === entityId);
    if (pj) {
      found = true;
      label = pj.title;
      sublabel = `In-House · ${pj.stage.toUpperCase()} · ${pj.ownerName}${
        pj.linkedBuilding ? ` · ${pj.linkedBuilding}` : ''
      }`;

      const linkedAsset = resolveAssetFromFields(scopedAssets, pj.linkedAssetId, pj.linkedAssetCode);
      addAsset(linkedAsset, 'direct', true);

      if (linkedAsset) {
        for (const r of scopedPpms) {
          if (r.assetId === linkedAsset.id) addPpm(r, 'asset_schedule', false);
        }
      }

      // Escalated Call-Out
      const linkedCallout = pj.linkedCalloutId
        ? scopedCallouts.find((c) => c.id === pj.linkedCalloutId)
        : pj.linkedCalloutRef
        ? scopedCallouts.find((c) => normalizeStr(c.referenceNumber) === normalizeStr(pj.linkedCalloutRef))
        : undefined;
      addCallout(linkedCallout, 'escalated', true);

      // Escalated Reactive Job
      const linkedReactive = pj.linkedReactiveJobId
        ? scopedReactives.find((r) => r.id === pj.linkedReactiveJobId)
        : undefined;
      addReactive(linkedReactive, 'escalated', true);

      // Linked Purchase Orders
      for (const po of scopedPos) {
        if (
          po.id === pj.linkedPoId ||
          po.personalJobId === pj.id ||
          (linkedCallout && po.calloutId === linkedCallout.id) ||
          (linkedReactive && po.reactiveJobId === linkedReactive.id)
        ) {
          addPo(po, po.id === pj.linkedPoId || po.personalJobId === pj.id ? 'direct' : 'inherited', true);
        }
      }

      // Linked Quotes
      for (const q of scopedQuotes) {
        if (q.status === 'superseded') continue;
        if (
          q.id === pj.linkedQuoteId ||
          (linkedCallout && q.calloutId === linkedCallout.id) ||
          (q.linkedPoId && seenPos.has(q.linkedPoId))
        ) {
          addQuote(q, q.id === pj.linkedQuoteId ? 'direct' : 'inherited', false);
        }
      }

      // Linked Contractor
      const linkedContractor =
        resolveContractorFromFields(scopedContractors, pj.linkedContractorId, pj.linkedContractorName) ||
        (linkedCallout && linkedCallout.assignmentType !== 'in_house'
          ? resolveContractorFromFields(scopedContractors, linkedCallout.contractorId, linkedCallout.contractorName)
          : undefined) ||
        (outPos[0]
          ? resolveContractorFromFields(scopedContractors, outPos[0].po.contractorId, outPos[0].po.contractorName)
          : undefined) ||
        (linkedAsset
          ? resolveContractorFromFields(scopedContractors, linkedAsset.contractorId, linkedAsset.assignedTo)
          : undefined);
      addContractor(linkedContractor, 'primary', false);

      attachCostCodesAndDocsFromPos(outPos.map((x) => x.po));

      if (linkedAsset) {
        for (const doc of scopedDocuments) {
          if (doc.assetId === linkedAsset.id) addDocument(doc, 'inherited');
        }
      }
    }
  } else if (entityType === 'quote') {
    const quote = scopedQuotes.find((q) => q.id === entityId);
    if (quote) {
      found = true;
      label = `${quote.quoteNumber} v${quote.version}`;
      sublabel = `${quote.contractorName} · ${quote.title}`;

      addContractor(
        resolveContractorFromFields(scopedContractors, quote.contractorId, quote.contractorName),
        'primary',
        false
      );

      addAsset(resolveAssetFromFields(scopedAssets, quote.assetId, quote.assetCode), 'direct', false);
      if (Array.isArray(quote.additionalAssetIds)) {
        for (const extraId of quote.additionalAssetIds) {
          addAsset(assetMap.get(extraId), 'direct', false);
        }
      }

      const linkedCallout = quote.calloutId
        ? scopedCallouts.find((c) => c.id === quote.calloutId)
        : undefined;
      addCallout(linkedCallout, 'direct', false);

      const linkedReactive = quote.reactiveJobId
        ? scopedReactives.find((r) => r.id === quote.reactiveJobId)
        : undefined;
      addReactive(linkedReactive, 'direct', false);

      if (quote.ppmRegimeId) {
        addPpm(
          resolvePpmRegimeById(quote.ppmRegimeId, scopedPpms, scopedAssets, tenantId),
          'direct',
          false
        );
      }

      for (const po of scopedPos) {
        if (po.id === quote.linkedPoId || po.quoteId === quote.id) {
          addPo(po, 'direct', false);
        }
      }

      for (const pj of scopedPersonalJobs) {
        if (
          pj.linkedQuoteId === quote.id ||
          (linkedCallout && pj.linkedCalloutId === linkedCallout.id) ||
          (pj.linkedPoId && seenPos.has(pj.linkedPoId))
        ) {
          addPersonalJob(pj, 'escalated', false);
        }
      }

      attachCostCodesAndDocsFromPos(outPos.map((x) => x.po));
      if (quote.quoteDocumentId) addDocument(documentMap.get(quote.quoteDocumentId), 'quote_attachment');
      if (quote.ramsDocumentId) addDocument(documentMap.get(quote.ramsDocumentId), 'quote_attachment');
    }
  } else if (entityType === 'po') {
    const po = scopedPos.find((p) => p.id === entityId);
    if (po) {
      found = true;
      label = po.poNumber;
      sublabel = po.title;
      costCodeLabel = po.costCodeLabel;

      addContractor(
        resolveContractorFromFields(scopedContractors, po.contractorId, po.contractorName),
        'primary',
        true
      );

      const linkedCallout = po.calloutId
        ? scopedCallouts.find((c) => c.id === po.calloutId)
        : po.calloutRef
        ? scopedCallouts.find((c) => normalizeStr(c.referenceNumber) === normalizeStr(po.calloutRef))
        : undefined;
      addCallout(linkedCallout, 'direct', true);

      const linkedReactive = po.reactiveJobId
        ? scopedReactives.find((j) => j.id === po.reactiveJobId)
        : po.reactiveJobRef
        ? scopedReactives.find((j) => normalizeStr(j.referenceNumber) === normalizeStr(po.reactiveJobRef))
        : undefined;
      addReactive(linkedReactive, 'direct', true);

      const linkedPpm = po.ppmRegimeId
        ? resolvePpmRegimeById(po.ppmRegimeId, scopedPpms, scopedAssets, tenantId)
        : undefined;
      addPpm(linkedPpm, 'direct', true);

      // In-House Personal Jobs linked to this PO
      for (const pj of scopedPersonalJobs) {
        if (
          pj.id === po.personalJobId ||
          pj.linkedPoId === po.id ||
          (linkedCallout && pj.linkedCalloutId === linkedCallout.id)
        ) {
          addPersonalJob(pj, pj.id === po.personalJobId || pj.linkedPoId === po.id ? 'direct' : 'escalated', true);
        }
      }

      // Quotes linked to this PO
      for (const q of scopedQuotes) {
        if (q.id === po.quoteId || q.linkedPoId === po.id) {
          addQuote(q, 'converted_po', false);
        }
      }

      // Direct Assets (primary + additionalAssetIds + explicit assetCostAllocations)
      const primaryAsset = resolveAssetFromFields(scopedAssets, po.assetId, po.assetCode);
      if (primaryAsset) {
        addAsset(
          primaryAsset,
          'direct',
          true,
          getPoAllocatedAmountForAsset(po, primaryAsset.id, primaryAsset.assetCode)
        );
      }
      if (Array.isArray(po.assetCostAllocations)) {
        for (const alloc of po.assetCostAllocations) {
          const matched = resolveAssetFromFields(scopedAssets, alloc.assetId, alloc.assetCode);
          if (matched) {
            addAsset(matched, 'direct', true, {
              amountGbp: alloc.amountGbp,
              percent: alloc.percent,
            });
          }
        }
      }
      if (Array.isArray(po.additionalAssetIds)) {
        for (const extraId of po.additionalAssetIds) {
          const extra = assetMap.get(extraId);
          if (extra) {
            addAsset(extra, 'direct', true, getPoAllocatedAmountForAsset(po, extra.id, extra.assetCode));
          }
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

      // Cost Code Budget & Attached Compliance Documents
      addCostCode(resolveCostCodeFromPo(po));
      if (po.poDocumentId) addDocument(documentMap.get(po.poDocumentId), 'po_attachment');
      if (po.quoteDocumentId) addDocument(documentMap.get(po.quoteDocumentId), 'po_attachment');
      if (po.invoiceDocumentId) addDocument(documentMap.get(po.invoiceDocumentId), 'po_attachment');
      for (const doc of scopedDocuments) {
        if (doc.entityType === 'purchase_order' && doc.entityId === po.id) {
          addDocument(doc, 'direct');
        }
      }
      // Also surface valid statutory certificates on the primary asset for quick compliance context
      if (primaryAsset) {
        for (const doc of scopedDocuments) {
          if (doc.assetId === primaryAsset.id && outDocuments.length < 6) {
            addDocument(doc, 'inherited');
          }
        }
      }

      outPos.push({ po, relationship: 'direct', canUnlink: false });
      seenPos.add(po.id);
    }
  } else if (entityType === 'cost_code') {
    const cc = scopedCostCodes.find((c) => c.id === entityId);
    if (cc) {
      found = true;
      label = `${cc.code} · ${cc.name}`;
      sublabel = `Annual Budget £${cc.annualBudget.toLocaleString('en-GB')}${
        cc.building ? ` · ${cc.building}` : ''
      }`;
      costCodeLabel = `${cc.code} — ${cc.name}`;
      const codePrefix = normalizeStr(cc.code);

      for (const po of scopedPos) {
        const match =
          po.costCodeId === cc.id ||
          (codePrefix && normalizeStr(po.costCodeLabel).startsWith(codePrefix));
        if (!match) continue;
        addPo(po, 'direct', false);
        addContractor(
          resolveContractorFromFields(scopedContractors, po.contractorId, po.contractorName),
          'po_supplier',
          false
        );
        const primaryAsset = resolveAssetFromFields(scopedAssets, po.assetId, po.assetCode);
        if (primaryAsset) {
          addAsset(
            primaryAsset,
            'inherited',
            false,
            getPoAllocatedAmountForAsset(po, primaryAsset.id, primaryAsset.assetCode)
          );
        }
        if (Array.isArray(po.assetCostAllocations)) {
          for (const alloc of po.assetCostAllocations) {
            const extra = resolveAssetFromFields(scopedAssets, alloc.assetId, alloc.assetCode);
            if (extra) addAsset(extra, 'inherited', false, { amountGbp: alloc.amountGbp, percent: alloc.percent });
          }
        }
        if (po.quoteId) {
          addQuote(scopedQuotes.find((q) => q.id === po.quoteId), 'converted_po', false);
        }
        if (po.calloutId) {
          addCallout(scopedCallouts.find((c) => c.id === po.calloutId), 'direct', false);
        }
        if (po.reactiveJobId) {
          addReactive(scopedReactives.find((r) => r.id === po.reactiveJobId), 'direct', false);
        }
        if (po.personalJobId) {
          addPersonalJob(scopedPersonalJobs.find((pj) => pj.id === po.personalJobId), 'direct', false);
        }
        if (po.poDocumentId) addDocument(documentMap.get(po.poDocumentId), 'po_attachment');
      }
      addCostCode(cc);
    }
  } else if (entityType === 'document') {
    const doc = scopedDocuments.find((d) => d.id === entityId);
    if (doc) {
      found = true;
      label = doc.title || doc.fileName;
      sublabel = `${doc.category.replace(/_/g, ' ')}${doc.expiryDate ? ` · Exp ${doc.expiryDate}` : ''}`;

      const linkedAsset = resolveAssetFromFields(scopedAssets, doc.assetId, doc.assetCode);
      addAsset(linkedAsset, 'direct', false);

      const linkedContractor = resolveContractorFromFields(
        scopedContractors,
        doc.contractorId,
        doc.contractorName
      );
      addContractor(linkedContractor, 'primary', false);

      if (doc.entityType === 'callout') {
        addCallout(scopedCallouts.find((c) => c.id === doc.entityId), 'direct', false);
      }

      if (linkedAsset) {
        for (const r of scopedPpms) {
          if (r.assetId === linkedAsset.id) addPpm(r, 'asset_schedule', false);
        }
      }

      for (const po of scopedPos) {
        if (
          po.poDocumentId === doc.id ||
          po.quoteDocumentId === doc.id ||
          po.invoiceDocumentId === doc.id ||
          (doc.entityType === 'purchase_order' && doc.entityId === po.id)
        ) {
          addPo(po, 'direct', false);
        } else if (
          linkedAsset &&
          (po.assetId === linkedAsset.id ||
            (po.additionalAssetIds || []).includes(linkedAsset.id))
        ) {
          addPo(po, 'inherited', false);
        }
      }

      for (const q of scopedQuotes) {
        if (q.quoteDocumentId === doc.id || q.ramsDocumentId === doc.id) {
          addQuote(q, 'direct', false);
        }
      }

      attachCostCodesAndDocsFromPos(outPos.map((x) => x.po));
    }
  }

  const posForCost = outPos.map((x) => x.po);
  const costSummary = summarizeCost(posForCost, costCodeLabel, scopedAssetForCost);
  const workOrdersCount = outCallouts.length + outReactives.length;
  const visiblePoCount = entityType === 'po' ? 0 : outPos.length;
  const visibleCostCodes = entityType === 'cost_code' ? [] : outCostCodes;
  const visibleDocuments = entityType === 'document' ? [] : outDocuments;
  const visiblePersonalJobs = entityType === 'personal_job' ? [] : outPersonalJobs;
  const visibleQuotes = entityType === 'quote' ? [] : outQuotes;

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
    personalJobs: visiblePersonalJobs,
    quotes: visibleQuotes,
    purchaseOrders: entityType === 'po' ? [] : outPos,
    costCodes: visibleCostCodes,
    documents: visibleDocuments,
    primaryContract,
    costSummary,
    counts: {
      assets: outAssets.length,
      contractors: outContractors.length,
      ppms: outPpms.length,
      workOrders: workOrdersCount,
      callouts: outCallouts.length,
      reactiveJobs: outReactives.length,
      personalJobs: visiblePersonalJobs.length,
      quotes: visibleQuotes.length,
      purchaseOrders: visiblePoCount,
      costCodes: visibleCostCodes.length,
      documents: visibleDocuments.length,
      total:
        outAssets.length +
        outContractors.length +
        outPpms.length +
        workOrdersCount +
        visiblePersonalJobs.length +
        visibleQuotes.length +
        visiblePoCount +
        visibleCostCodes.length +
        visibleDocuments.length,
    },
  };
}
