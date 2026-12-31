import {
  fetchPurchaseOrdersFromCloud,
  savePurchaseOrderToCloud,
  deletePurchaseOrderFromCloud,
  fetchCostCodesFromCloud,
  saveCostCodeToCloud,
  deleteCostCodeFromCloud,
  isFirestoreQuotaError,
  isQuotaCooldownActive,
  markQuotaExceededNow,
} from '../firebase';
import type {
  ContractorSupplier,
  CostCodeBudget,
  CostLineCategory,
  PurchaseOrderLineItem,
  PurchaseOrderRecord,
  PurchaseOrderStatus,
  VatRate,
} from '../types';
import { getActiveCompanyId, sanitizeCompanyId, scopedStorageKey } from '../utils/companyContext';

export const PURCHASE_ORDERS_STORAGE_KEY_BASE = 'estates_cafm_purchase_orders_v1';
export const COST_CODES_STORAGE_KEY_BASE = 'estates_cafm_cost_codes_v1';
export const APPROVAL_THRESHOLD_STORAGE_KEY_BASE = 'estates_cafm_po_approval_threshold_v1';

export const DEFAULT_APPROVAL_THRESHOLD_GBP = 1000;

export const COST_LINE_CATEGORY_LABELS: Record<CostLineCategory, string> = {
  labour: 'Labour / Engineer Time',
  parts: 'Parts & Materials',
  callout_fee: 'Callout / Attendance Fee',
  plant_hire: 'Access / Plant Hire',
  subcontractor: 'Specialist Subcontractor',
  other: 'Other / Sundries',
};

export const PURCHASE_ORDER_STATUS_META: Record<
  PurchaseOrderStatus,
  { label: string; tone: 'slate' | 'amber' | 'teal' | 'blue' | 'emerald' | 'rose' }
> = {
  draft: { label: 'Draft', tone: 'slate' },
  pending_approval: { label: 'Pending Approval', tone: 'amber' },
  approved: { label: 'Approved', tone: 'teal' },
  issued: { label: 'Issued to Supplier', tone: 'blue' },
  invoiced: { label: 'Invoiced', tone: 'teal' },
  paid: { label: 'Paid / Reconciled', tone: 'emerald' },
  rejected: { label: 'Rejected', tone: 'rose' },
  cancelled: { label: 'Cancelled', tone: 'slate' },
};

export const VAT_RATE_OPTIONS: VatRate[] = [20, 5, 0];

export function createDefaultUkCostCodes(orgId: string): CostCodeBudget[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'cc-6100',
      orgId,
      code: '6100',
      name: 'Statutory PPM Contracts',
      annualBudget: 48000,
      notes: 'Annual & 6-monthly SFG20 statutory compliance servicing',
      updatedAt: nowIso,
    },
    {
      id: 'cc-6200',
      orgId,
      code: '6200',
      name: 'Reactive Repairs & Callouts',
      annualBudget: 32000,
      notes: 'Unplanned breakdowns, emergency callouts, and parts',
      updatedAt: nowIso,
    },
    {
      id: 'cc-6300',
      orgId,
      code: '6300',
      name: 'Heating, Boilers & HVAC',
      annualBudget: 25000,
      notes: 'Commercial boilers, AHUs, chillers, and F-Gas servicing',
      updatedAt: nowIso,
    },
    {
      id: 'cc-6400',
      orgId,
      code: '6400',
      name: 'Fire & Life Safety Systems',
      annualBudget: 18000,
      notes: 'BS 5839 alarms, BS 5266 emergency lighting, extinguishers',
      updatedAt: nowIso,
    },
    {
      id: 'cc-6500',
      orgId,
      code: '6500',
      name: 'Water Hygiene & L8 Legionella',
      annualBudget: 14000,
      notes: 'Calorifiers, CWST cleans, TMV3 servicing, and lab sampling',
      updatedAt: nowIso,
    },
    {
      id: 'cc-6600',
      orgId,
      code: '6600',
      name: 'CapEx & Lifecycle Replacement',
      annualBudget: 60000,
      notes: 'Major plant replacements and end-of-life upgrades',
      updatedAt: nowIso,
    },
  ];
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatGbp(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function calculateLineTotals(lineItems: PurchaseOrderLineItem[]): {
  netAmount: number;
  vatAmount: number;
  grossAmount: number;
} {
  let net = 0;
  let vat = 0;
  for (const item of lineItems) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const unit = Math.max(0, Number(item.unitCost) || 0);
    const lineNet = roundCurrency(qty * unit);
    const lineVat = roundCurrency(lineNet * ((Number(item.vatRate) || 0) / 100));
    net += lineNet;
    vat += lineVat;
  }
  const netAmount = roundCurrency(net);
  const vatAmount = roundCurrency(vat);
  const grossAmount = roundCurrency(netAmount + vatAmount);
  return { netAmount, vatAmount, grossAmount };
}

export interface InvoiceVarianceResult {
  hasInvoice: boolean;
  baselineGross: number;
  invoicedGross: number;
  varianceAmount: number;
  variancePct: number;
  status: 'none' | 'on_budget' | 'under_budget' | 'over_warning' | 'over_critical';
}

/**
 * 3-Way Match Variance Check: compares contractor final invoiced gross against approved PO gross.
 * - > 10% or > £250 over approved PO => over_critical (rose)
 * - > 0% over approved PO => over_warning (amber)
 * - < -1% under approved PO => under_budget (emerald saving)
 */
export function computeInvoiceVariance(po: Pick<PurchaseOrderRecord, 'grossAmount' | 'invoicedGrossAmount'>): InvoiceVarianceResult {
  if (typeof po.invoicedGrossAmount !== 'number' || !Number.isFinite(po.invoicedGrossAmount) || po.invoicedGrossAmount <= 0) {
    return {
      hasInvoice: false,
      baselineGross: roundCurrency(po.grossAmount || 0),
      invoicedGross: 0,
      varianceAmount: 0,
      variancePct: 0,
      status: 'none',
    };
  }
  const baseline = roundCurrency(po.grossAmount || 0);
  const invoiced = roundCurrency(po.invoicedGrossAmount);
  const varianceAmount = roundCurrency(invoiced - baseline);
  const variancePct =
    baseline > 0 ? roundCurrency((varianceAmount / baseline) * 100) : invoiced > 0 ? 100 : 0;

  let status: InvoiceVarianceResult['status'] = 'on_budget';
  if (varianceAmount > 0) {
    status = variancePct > 10 || varianceAmount > 250 ? 'over_critical' : 'over_warning';
  } else if (varianceAmount < -0.01) {
    status = 'under_budget';
  }

  return {
    hasInvoice: true,
    baselineGross: baseline,
    invoicedGross: invoiced,
    varianceAmount,
    variancePct,
    status,
  };
}

export function evaluateApprovalRequirement(params: {
  grossAmount: number;
  approvalThresholdGbp?: number;
  isAdminOrDirector?: boolean;
}): {
  requiresApproval: boolean;
  recommendedStatus: PurchaseOrderStatus;
} {
  const threshold =
    typeof params.approvalThresholdGbp === 'number' && params.approvalThresholdGbp >= 0
      ? params.approvalThresholdGbp
      : DEFAULT_APPROVAL_THRESHOLD_GBP;
  const exceeds = roundCurrency(params.grossAmount) > threshold;
  if (exceeds && !params.isAdminOrDirector) {
    return { requiresApproval: true, recommendedStatus: 'pending_approval' };
  }
  return { requiresApproval: false, recommendedStatus: 'approved' };
}

export function generateNextPoNumber(
  existingPos: Pick<PurchaseOrderRecord, 'poNumber'>[],
  year = new Date().getFullYear()
): string {
  const prefix = `PO-${year}-`;
  let maxSeq = 0;
  for (const po of existingPos) {
    const raw = (po.poNumber || '').trim().toUpperCase();
    if (raw.startsWith(prefix)) {
      const seq = Number(raw.slice(prefix.length));
      if (Number.isInteger(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export interface CostCodeSpendSummary {
  costCode: CostCodeBudget;
  committedGross: number; // Open POs (pending_approval, approved, issued)
  actualGross: number; // Invoiced or paid (uses invoicedGrossAmount if present)
  totalExposureGross: number;
  remainingBudget: number;
  utilisationPct: number;
  poCount: number;
}

export function computeCostCodeSpendSummaries(
  purchaseOrders: PurchaseOrderRecord[],
  costCodes: CostCodeBudget[]
): CostCodeSpendSummary[] {
  return costCodes.map((cc) => {
    const matching = purchaseOrders.filter(
      (po) =>
        po.status !== 'cancelled' &&
        po.status !== 'rejected' &&
        (po.costCodeId === cc.id ||
          (po.costCodeLabel && po.costCodeLabel.startsWith(cc.code)))
    );

    let committedGross = 0;
    let actualGross = 0;

    for (const po of matching) {
      if (po.status === 'invoiced' || po.status === 'paid') {
        actualGross +=
          typeof po.invoicedGrossAmount === 'number' && po.invoicedGrossAmount > 0
            ? po.invoicedGrossAmount
            : po.grossAmount;
      } else if (
        po.status === 'pending_approval' ||
        po.status === 'approved' ||
        po.status === 'issued'
      ) {
        committedGross += po.grossAmount;
      }
    }

    committedGross = roundCurrency(committedGross);
    actualGross = roundCurrency(actualGross);
    const totalExposureGross = roundCurrency(committedGross + actualGross);
    const remainingBudget = roundCurrency((cc.annualBudget || 0) - totalExposureGross);
    const utilisationPct =
      cc.annualBudget > 0 ? roundCurrency((totalExposureGross / cc.annualBudget) * 100) : 0;

    return {
      costCode: cc,
      committedGross,
      actualGross,
      totalExposureGross,
      remainingBudget,
      utilisationPct,
      poCount: matching.length,
    };
  });
}

export interface AssetSpendSummary {
  lifetimeSpendGross: number;
  last12MonthsSpendGross: number;
  openCommittedGross: number;
  poCount: number;
  overBudgetCount: number;
  records: PurchaseOrderRecord[];
}

export function computeAssetSpendSummary(
  purchaseOrders: PurchaseOrderRecord[],
  assetId: string,
  assetCode?: string,
  referenceDate = new Date()
): AssetSpendSummary {
  const normCode = (assetCode || '').trim().toLowerCase();
  const twelveMonthsAgoMs = referenceDate.getTime() - 365 * 24 * 60 * 60 * 1000;

  const records = purchaseOrders
    .filter((po) => {
      if (po.status === 'draft' || po.status === 'cancelled' || po.status === 'rejected') {
        return false;
      }
      if (po.assetId && po.assetId === assetId) return true;
      if (normCode && po.assetCode && po.assetCode.trim().toLowerCase() === normCode) return true;
      if (po.additionalAssetIds?.includes(assetId)) return true;
      if (
        po.assetCostAllocations?.some(
          (a) =>
            a.assetId === assetId ||
            (normCode && a.assetCode && a.assetCode.trim().toLowerCase() === normCode)
        )
      ) {
        return true;
      }
      return false;
    })
    .sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || ''));

  let lifetimeSpendGross = 0;
  let last12MonthsSpendGross = 0;
  let openCommittedGross = 0;
  let overBudgetCount = 0;

  for (const po of records) {
    const baseGross =
      (po.status === 'invoiced' || po.status === 'paid') &&
      typeof po.invoicedGrossAmount === 'number' &&
      po.invoicedGrossAmount > 0
        ? po.invoicedGrossAmount
        : po.grossAmount;

    let factor = 1;
    if (Array.isArray(po.assetCostAllocations) && po.assetCostAllocations.length > 0) {
      const matched = po.assetCostAllocations.filter(
        (a) =>
          a.assetId === assetId ||
          (normCode && a.assetCode && a.assetCode.trim().toLowerCase() === normCode)
      );
      if (matched.length > 0) {
        const allocated = matched.reduce((s, a) => s + (Number(a.amountGbp) || 0), 0);
        const pool = po.assetCostAllocations.reduce(
          (s, a) => s + (Number(a.amountGbp) || 0),
          0
        );
        const denom = pool > 0 ? pool : po.grossAmount;
        if (denom > 0) factor = Math.min(1, Math.max(0, allocated / denom));
      }
    }

    const effectiveGross = roundCurrency(baseGross * factor);

    if (po.status === 'invoiced' || po.status === 'paid') {
      lifetimeSpendGross += effectiveGross;
      const dateMs = Date.parse(po.invoiceDate || po.paidAt || po.requestedAt);
      if (Number.isFinite(dateMs) && dateMs >= twelveMonthsAgoMs) {
        last12MonthsSpendGross += effectiveGross;
      }
    } else if (
      po.status === 'pending_approval' ||
      po.status === 'approved' ||
      po.status === 'issued'
    ) {
      const committedShare = roundCurrency(po.grossAmount * factor);
      openCommittedGross += committedShare;
      lifetimeSpendGross += committedShare;
      const dateMs = Date.parse(po.requestedAt);
      if (Number.isFinite(dateMs) && dateMs >= twelveMonthsAgoMs) {
        last12MonthsSpendGross += committedShare;
      }
    }

    const v = computeInvoiceVariance(po);
    if (v.status === 'over_warning' || v.status === 'over_critical') {
      overBudgetCount += 1;
    }
  }

  return {
    lifetimeSpendGross: roundCurrency(lifetimeSpendGross),
    last12MonthsSpendGross: roundCurrency(last12MonthsSpendGross),
    openCommittedGross: roundCurrency(openCommittedGross),
    poCount: records.length,
    overBudgetCount,
    records,
  };
}

export interface EstateFinanceSummary {
  totalCommittedGross: number;
  totalActualGross: number;
  totalAnnualBudget: number;
  pendingApprovalCount: number;
  varianceAlertCount: number;
  totalPoCount: number;
}

export function summarizeEstateFinance(
  purchaseOrders: PurchaseOrderRecord[],
  costCodes: CostCodeBudget[]
): EstateFinanceSummary {
  let totalCommittedGross = 0;
  let totalActualGross = 0;
  let pendingApprovalCount = 0;
  let varianceAlertCount = 0;

  for (const po of purchaseOrders) {
    if (po.status === 'cancelled' || po.status === 'rejected') continue;
    if (po.status === 'pending_approval') pendingApprovalCount += 1;
    if (po.status === 'invoiced' || po.status === 'paid') {
      totalActualGross +=
        typeof po.invoicedGrossAmount === 'number' && po.invoicedGrossAmount > 0
          ? po.invoicedGrossAmount
          : po.grossAmount;
    } else if (
      po.status === 'pending_approval' ||
      po.status === 'approved' ||
      po.status === 'issued'
    ) {
      totalCommittedGross += po.grossAmount;
    }
    const variance = computeInvoiceVariance(po);
    if (variance.status === 'over_warning' || variance.status === 'over_critical') {
      varianceAlertCount += 1;
    }
  }

  const totalAnnualBudget = roundCurrency(
    costCodes.reduce((sum, cc) => sum + (Number(cc.annualBudget) || 0), 0)
  );

  return {
    totalCommittedGross: roundCurrency(totalCommittedGross),
    totalActualGross: roundCurrency(totalActualGross),
    totalAnnualBudget,
    pendingApprovalCount,
    varianceAlertCount,
    totalPoCount: purchaseOrders.filter((p) => p.status !== 'cancelled').length,
  };
}

function escapeCsvField(value: string | number | undefined): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates a Finance-ready CSV ledger (compatible with Sage, Xero, and QuickBooks imports).
 */
export function buildFinanceLedgerCsv(
  purchaseOrders: PurchaseOrderRecord[],
  contractors: ContractorSupplier[] = []
): string {
  const contractorById = new Map<string, ContractorSupplier>();
  const contractorByName = new Map<string, ContractorSupplier>();
  for (const c of contractors) {
    contractorById.set(c.id, c);
    contractorByName.set(c.companyName.trim().toLowerCase(), c);
  }

  const headers = [
    'PO Number',
    'External PO Ref',
    'Status',
    'Requested Date',
    'Supplier Name',
    'Supplier Account No',
    'Title',
    'Building',
    'Asset Code',
    'Cost Code',
    'Quoted Gross (GBP)',
    'PO Net (GBP)',
    'PO VAT (GBP)',
    'PO Gross (GBP)',
    'Invoice Number',
    'Invoice Date',
    'Invoiced Gross (GBP)',
    'Variance (GBP)',
    'Requested By',
    'Approved By',
  ];

  const rows = purchaseOrders.map((po) => {
    const matchedSupplier =
      (po.contractorId ? contractorById.get(po.contractorId) : undefined) ||
      contractorByName.get((po.contractorName || '').trim().toLowerCase());
    const variance = computeInvoiceVariance(po);
    return [
      po.poNumber,
      po.externalPoReference || '',
      PURCHASE_ORDER_STATUS_META[po.status]?.label || po.status,
      (po.requestedAt || '').slice(0, 10),
      po.contractorName,
      matchedSupplier?.accountNumber || '',
      po.title,
      po.building || '',
      po.assetCode || '',
      po.costCodeLabel || '',
      po.quotedAmount !== undefined ? po.quotedAmount.toFixed(2) : '',
      po.netAmount.toFixed(2),
      po.vatAmount.toFixed(2),
      po.grossAmount.toFixed(2),
      po.invoiceNumber || '',
      po.invoiceDate || '',
      po.invoicedGrossAmount !== undefined ? po.invoicedGrossAmount.toFixed(2) : '',
      variance.hasInvoice ? variance.varianceAmount.toFixed(2) : '',
      po.requestedBy,
      po.approvedBy || '',
    ]
      .map(escapeCsvField)
      .join(',');
  });

  return [headers.map(escapeCsvField).join(','), ...rows].join('\n');
}

export function downloadFinanceLedgerCsv(
  purchaseOrders: PurchaseOrderRecord[],
  contractors: ContractorSupplier[] = [],
  companyName = 'Estates'
): void {
  const csv = buildFinanceLedgerCsv(purchaseOrders, contractors);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safeName = companyName.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const today = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}_Job_Costing_PO_Ledger_${today}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================================
// LocalStorage + Firestore Persistence
// ============================================================================
export function loadLocalPurchaseOrders(companyId?: string): PurchaseOrderRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    const raw = localStorage.getItem(scopedStorageKey(PURCHASE_ORDERS_STORAGE_KEY_BASE, cid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PurchaseOrderRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalPurchaseOrders(
  purchaseOrders: PurchaseOrderRecord[],
  companyId?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    localStorage.setItem(
      scopedStorageKey(PURCHASE_ORDERS_STORAGE_KEY_BASE, cid),
      JSON.stringify(purchaseOrders)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalCostCodes(companyId?: string): CostCodeBudget[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    const raw = localStorage.getItem(scopedStorageKey(COST_CODES_STORAGE_KEY_BASE, cid));
    if (!raw) return createDefaultUkCostCodes(cid);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as CostCodeBudget[])
      : createDefaultUkCostCodes(cid);
  } catch {
    return createDefaultUkCostCodes(sanitizeCompanyId(companyId || getActiveCompanyId()));
  }
}

export function saveLocalCostCodes(costCodes: CostCodeBudget[], companyId?: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    localStorage.setItem(
      scopedStorageKey(COST_CODES_STORAGE_KEY_BASE, cid),
      JSON.stringify(costCodes)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadApprovalThresholdGbp(companyId?: string): number {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_APPROVAL_THRESHOLD_GBP;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    const stored = localStorage.getItem(
      scopedStorageKey(APPROVAL_THRESHOLD_STORAGE_KEY_BASE, cid)
    );
    if (stored === null || stored.trim() === '') return DEFAULT_APPROVAL_THRESHOLD_GBP;
    const raw = Number(stored);
    return Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_APPROVAL_THRESHOLD_GBP;
  } catch {
    return DEFAULT_APPROVAL_THRESHOLD_GBP;
  }
}

export function saveApprovalThresholdGbp(amount: number, companyId?: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    localStorage.setItem(
      scopedStorageKey(APPROVAL_THRESHOLD_STORAGE_KEY_BASE, cid),
      String(Math.max(0, roundCurrency(amount)))
    );
  } catch {
    // ignore
  }
}

export async function fetchAllCompanyPurchaseOrders(
  companyId?: string,
  actor?: import('../utils/rbac').RbacActorContext
): Promise<PurchaseOrderRecord[]> {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  const local = loadLocalPurchaseOrders(cid);
  let records = local;
  if (!isQuotaCooldownActive()) {
    try {
      const cloud = await fetchPurchaseOrdersFromCloud(cid);
      saveLocalPurchaseOrders(cloud, cid);
      records = cloud;
    } catch (err) {
      if (isFirestoreQuotaError(err)) markQuotaExceededNow();
      records = local;
    }
  }
  if (actor) {
    const { scopePurchaseOrdersForActor } = await import('../utils/rbac');
    return scopePurchaseOrdersForActor(records, actor);
  }
  return records;
}

export async function upsertCompanyPurchaseOrder(
  po: PurchaseOrderRecord,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<PurchaseOrderRecord> {
  const cid = sanitizeCompanyId(options?.companyId || po.orgId || getActiveCompanyId());
  const normalized: PurchaseOrderRecord = {
    ...po,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  if (!options?.isDemoMode) {
    const existing = loadLocalPurchaseOrders(cid).filter((item) => item.id !== normalized.id);
    saveLocalPurchaseOrders([normalized, ...existing], cid);
    if (!isQuotaCooldownActive()) {
      try {
        await savePurchaseOrderToCloud(normalized, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Purchase order cloud sync warning:', err);
      }
    }
  }
  return normalized;
}

/**
 * Audit Guardrail: Void / Archive an approved, issued, invoiced, or paid Purchase Order
 * with a mandatory reason instead of hard-deleting it.
 */
export async function voidOrArchivePurchaseOrder(
  po: PurchaseOrderRecord,
  reason: string,
  actorName: string,
  options?: { isDemoMode?: boolean; companyId?: string; mode?: 'void' | 'archive' }
): Promise<PurchaseOrderRecord> {
  const { validateVoidArchiveReason } = await import('../utils/rbac');
  const check = validateVoidArchiveReason(reason);
  if (!check.valid) {
    throw new Error(check.error || 'A valid audit reason is required.');
  }
  const nowIso = new Date().toISOString();
  const mode = options?.mode || 'void';
  const cleanedReason = reason.trim().slice(0, 500);
  const updated: PurchaseOrderRecord = {
    ...po,
    status: 'cancelled',
    ...(mode === 'void'
      ? { voidedAt: nowIso, voidedBy: actorName, voidReason: cleanedReason }
      : { archivedAt: nowIso, archivedBy: actorName, archiveReason: cleanedReason }),
    updatedAt: nowIso,
  };
  return upsertCompanyPurchaseOrder(updated, options);
}

export async function removeCompanyPurchaseOrder(
  poId: string,
  options?: { isDemoMode?: boolean; companyId?: string; existingStatus?: PurchaseOrderRecord['status'] }
): Promise<void> {
  const cid = sanitizeCompanyId(options?.companyId || getActiveCompanyId());
  const localExisting = loadLocalPurchaseOrders(cid).find((item) => item.id === poId);
  const statusToCheck = options?.existingStatus || localExisting?.status;
  if (statusToCheck) {
    const { canHardDeleteRecord } = await import('../utils/rbac');
    const guard = canHardDeleteRecord('purchase_order', { status: statusToCheck });
    if (!guard.allowed) {
      throw new Error(guard.reason || 'Approved Purchase Orders cannot be hard-deleted; void or archive with a reason instead.');
    }
  }
  if (!options?.isDemoMode) {
    const remaining = loadLocalPurchaseOrders(cid).filter((item) => item.id !== poId);
    saveLocalPurchaseOrders(remaining, cid);
    if (!isQuotaCooldownActive()) {
      try {
        await deletePurchaseOrderFromCloud(poId, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Purchase order cloud delete warning:', err);
      }
    }
  }
}

export async function fetchAllCompanyCostCodes(companyId?: string): Promise<CostCodeBudget[]> {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  const local = loadLocalCostCodes(cid);
  if (isQuotaCooldownActive()) return local;
  try {
    const cloud = await fetchCostCodesFromCloud(cid);
    if (cloud.length > 0) {
      saveLocalCostCodes(cloud, cid);
      return cloud;
    }
    return local;
  } catch (err) {
    if (isFirestoreQuotaError(err)) markQuotaExceededNow();
    return local;
  }
}

export async function upsertCompanyCostCode(
  costCode: CostCodeBudget,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<CostCodeBudget> {
  const cid = sanitizeCompanyId(options?.companyId || costCode.orgId || getActiveCompanyId());
  const normalized: CostCodeBudget = {
    ...costCode,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  if (!options?.isDemoMode) {
    const existing = loadLocalCostCodes(cid).filter((item) => item.id !== normalized.id);
    saveLocalCostCodes([...existing, normalized].sort((a, b) => a.code.localeCompare(b.code)), cid);
    if (!isQuotaCooldownActive()) {
      try {
        await saveCostCodeToCloud(normalized, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Cost code cloud sync warning:', err);
      }
    }
  }
  return normalized;
}

export async function removeCompanyCostCode(
  costCodeId: string,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<void> {
  const cid = sanitizeCompanyId(options?.companyId || getActiveCompanyId());
  if (!options?.isDemoMode) {
    const remaining = loadLocalCostCodes(cid).filter((item) => item.id !== costCodeId);
    saveLocalCostCodes(remaining, cid);
    if (!isQuotaCooldownActive()) {
      try {
        await deleteCostCodeFromCloud(costCodeId, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Cost code cloud delete warning:', err);
      }
    }
  }
}
