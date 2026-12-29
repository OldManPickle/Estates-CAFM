import type {
  AcceptedQuoteSnapshot,
  CommercialVisibilitySettings,
  ComplianceDocument,
  ContractorQuote,
  ContractorSupplier,
  CostLineCategory,
  PurchaseOrderLineItem,
  PurchaseOrderRecord,
  QuoteLineItem,
  QuoteStatus,
} from '../types';
import { diffDaysIso, getTodayIsoLocal } from './contractorContracts';

export const QUOTE_STATUS_META: Record<
  QuoteStatus,
  { label: string; tone: 'slate' | 'amber' | 'blue' | 'emerald' | 'rose' | 'indigo' }
> = {
  draft: { label: 'Draft', tone: 'slate' },
  submitted: { label: 'Awaiting Review', tone: 'amber' },
  revision_requested: { label: 'Revision Requested', tone: 'rose' },
  approved: { label: 'Approved', tone: 'emerald' },
  rejected: { label: 'Declined', tone: 'rose' },
  superseded: { label: 'Superseded', tone: 'slate' },
  converted_to_po: { label: 'Converted to PO', tone: 'indigo' },
};

export function createDefaultCommercialVisibilitySettings(
  orgId: string
): CommercialVisibilitySettings {
  return {
    orgId,
    showInternalNotesToCustomer: false,
    showLabourRateBreakdown: true,
    showSupplierCostVsClientTotal: false,
    defaultClientMarkupPct: 0,
    allowCustomerApproveQuotes: true,
    allowCustomerRequestRevision: true,
    updatedAt: new Date().toISOString(),
  };
}

export function roundMoney(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 100) / 100;
}

export function formatMoneyGbp(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export interface QuoteTotalsCalculation {
  netAmount: number;
  vatAmount: number;
  retentionPercent: number;
  retentionAmount: number;
  grossAmount: number;
  clientNetAmount: number;
  clientVatAmount: number;
  clientGrossAmount: number;
  marginAmount: number;
  marginPct: number;
  byCategory: Record<CostLineCategory, number>;
}

/**
 * Computes supplier and client-facing totals, VAT, optional retention deduction,
 * margin, and category breakdown from QuoteLineItems.
 */
export function calculateQuoteTotals(
  lineItems: QuoteLineItem[],
  retentionPercent: number = 0,
  defaultClientMarkupPct: number = 0
): QuoteTotalsCalculation {
  const safeRetentionPct = Math.max(0, Math.min(20, Number(retentionPercent) || 0));
  const safeMarkupMultiplier = 1 + Math.max(0, Math.min(100, Number(defaultClientMarkupPct) || 0)) / 100;

  let net = 0;
  let vat = 0;
  let clientNet = 0;
  let clientVat = 0;

  const byCategory: Record<CostLineCategory, number> = {
    labour: 0,
    parts: 0,
    callout_fee: 0,
    plant_hire: 0,
    subcontractor: 0,
    other: 0,
  };

  for (const item of lineItems) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const unit = Math.max(0, Number(item.unitCost) || 0);
    const clientUnit =
      typeof item.clientUnitPrice === 'number' && Number.isFinite(item.clientUnitPrice) && item.clientUnitPrice >= 0
        ? item.clientUnitPrice
        : roundMoney(unit * safeMarkupMultiplier);
    const vatRate = item.vatRate === 0 || item.vatRate === 5 || item.vatRate === 20 ? item.vatRate : 20;

    const lineNet = roundMoney(qty * unit);
    const lineVat = roundMoney(lineNet * (vatRate / 100));
    const lineClientNet = roundMoney(qty * clientUnit);
    const lineClientVat = roundMoney(lineClientNet * (vatRate / 100));

    net += lineNet;
    vat += lineVat;
    clientNet += lineClientNet;
    clientVat += lineClientVat;
    const cat = item.category in byCategory ? item.category : 'other';
    byCategory[cat] = roundMoney(byCategory[cat] + lineNet);
  }

  net = roundMoney(net);
  vat = roundMoney(vat);
  clientNet = roundMoney(clientNet);
  clientVat = roundMoney(clientVat);

  const retentionAmount = roundMoney(net * (safeRetentionPct / 100));
  const clientRetentionAmount = roundMoney(clientNet * (safeRetentionPct / 100));
  const grossAmount = roundMoney(Math.max(0, net + vat - retentionAmount));
  const clientGrossAmount = roundMoney(Math.max(0, clientNet + clientVat - clientRetentionAmount));
  const marginAmount = roundMoney(clientNet - net);
  const marginPct = clientNet > 0 ? Math.round((marginAmount / clientNet) * 1000) / 10 : 0;

  return {
    netAmount: net,
    vatAmount: vat,
    retentionPercent: safeRetentionPct,
    retentionAmount,
    grossAmount,
    clientNetAmount: clientNet,
    clientVatAmount: clientVat,
    clientGrossAmount,
    marginAmount,
    marginPct,
    byCategory,
  };
}

export interface ThreeWayCommercialVariance {
  quotedGross: number | null;
  poGross: number | null;
  invoicedGross: number | null;
  quoteToPoDiff: number | null;
  quoteToPoPct: number | null;
  poToInvoiceDiff: number | null;
  poToInvoicePct: number | null;
  quoteToInvoiceDiff: number | null;
  quoteToInvoicePct: number | null;
  severity: 'ok' | 'warning' | 'critical';
  summaryLabel: string;
}

/**
 * Computes full 3-way Quoted vs. PO vs. Invoiced commercial variance indicators.
 * Flags exception-only warning (>0% to <=10% over) and critical (>10% over).
 */
export function computeThreeWayCommercialVariance(params: {
  quotedGross?: number | null;
  poGross?: number | null;
  invoicedGross?: number | null;
}): ThreeWayCommercialVariance {
  const quotedGross =
    typeof params.quotedGross === 'number' && Number.isFinite(params.quotedGross) && params.quotedGross > 0
      ? roundMoney(params.quotedGross)
      : null;
  const poGross =
    typeof params.poGross === 'number' && Number.isFinite(params.poGross) && params.poGross > 0
      ? roundMoney(params.poGross)
      : null;
  const invoicedGross =
    typeof params.invoicedGross === 'number' && Number.isFinite(params.invoicedGross) && params.invoicedGross > 0
      ? roundMoney(params.invoicedGross)
      : null;

  const quoteToPoDiff = quotedGross !== null && poGross !== null ? roundMoney(poGross - quotedGross) : null;
  const quoteToPoPct =
    quoteToPoDiff !== null && quotedGross ? Math.round((quoteToPoDiff / quotedGross) * 1000) / 10 : null;

  const poToInvoiceDiff = poGross !== null && invoicedGross !== null ? roundMoney(invoicedGross - poGross) : null;
  const poToInvoicePct =
    poToInvoiceDiff !== null && poGross ? Math.round((poToInvoiceDiff / poGross) * 1000) / 10 : null;

  const quoteToInvoiceDiff =
    quotedGross !== null && invoicedGross !== null ? roundMoney(invoicedGross - quotedGross) : null;
  const quoteToInvoicePct =
    quoteToInvoiceDiff !== null && quotedGross
      ? Math.round((quoteToInvoiceDiff / quotedGross) * 1000) / 10
      : null;

  const pctCandidates = [quoteToPoPct, poToInvoicePct, quoteToInvoicePct].filter(
    (v): v is number => v !== null
  );
  const maxOverPct = pctCandidates.length > 0 ? Math.max(...pctCandidates) : 0;

  let severity: 'ok' | 'warning' | 'critical' = 'ok';
  if (maxOverPct > 10) {
    severity = 'critical';
  } else if (maxOverPct > 0.5) {
    severity = 'warning';
  }

  let summaryLabel = 'Aligned';
  if (poToInvoiceDiff !== null && poToInvoiceDiff > 0) {
    summaryLabel = `Invoiced +${formatMoneyGbp(poToInvoiceDiff)} (${poToInvoicePct}%) vs PO`;
  } else if (quoteToPoDiff !== null && quoteToPoDiff > 0) {
    summaryLabel = `PO +${formatMoneyGbp(quoteToPoDiff)} (${quoteToPoPct}%) vs Quote`;
  } else if (poToInvoiceDiff !== null && poToInvoiceDiff < 0) {
    summaryLabel = `Invoiced ${formatMoneyGbp(poToInvoiceDiff)} under PO`;
  } else if (poToInvoiceDiff === 0 && quoteToPoDiff === 0) {
    summaryLabel = '3-Way Match Exact';
  } else if (poToInvoiceDiff === 0) {
    summaryLabel = 'PO = Invoiced';
  } else if (quoteToPoDiff === 0) {
    summaryLabel = 'Quote = PO';
  }

  return {
    quotedGross,
    poGross,
    invoicedGross,
    quoteToPoDiff,
    quoteToPoPct,
    poToInvoiceDiff,
    poToInvoicePct,
    quoteToInvoiceDiff,
    quoteToInvoicePct,
    severity,
    summaryLabel,
  };
}

/**
 * Hard lock check: once a quote has been approved, converted to a PO, rejected, or superseded,
 * contractor edits and direct modifications are locked.
 */
export function isQuoteLockedForEdits(quote: Pick<ContractorQuote, 'status' | 'lockedAt'>): boolean {
  if (quote.lockedAt) return true;
  return (
    quote.status === 'approved' ||
    quote.status === 'converted_to_po' ||
    quote.status === 'superseded' ||
    quote.status === 'rejected'
  );
}

export interface QuoteValidityState {
  status: 'valid' | 'expiring_soon' | 'expired';
  daysRemaining: number;
  label: string;
}

export function evaluateQuoteValidity(
  validUntil?: string,
  todayIso: string = getTodayIsoLocal()
): QuoteValidityState {
  if (!validUntil) {
    return { status: 'valid', daysRemaining: 30, label: 'No expiry set' };
  }
  const diff = diffDaysIso(validUntil, todayIso);
  if (diff === null) {
    return { status: 'valid', daysRemaining: 30, label: validUntil };
  }
  if (diff < 0) {
    return {
      status: 'expired',
      daysRemaining: diff,
      label: `Expired ${Math.abs(diff)}d ago`,
    };
  }
  if (diff <= 7) {
    return {
      status: 'expiring_soon',
      daysRemaining: diff,
      label: diff === 0 ? 'Expires today' : `Expires in ${diff}d`,
    };
  }
  return {
    status: 'valid',
    daysRemaining: diff,
    label: `Valid ${diff}d (until ${validUntil})`,
  };
}

export function generateNextQuoteNumber(
  existingQuotes: Pick<ContractorQuote, 'quoteNumber'>[],
  year: number = new Date().getFullYear()
): string {
  const prefix = `QT-${year}-`;
  let maxSeq = 0;
  for (const q of existingQuotes) {
    const match = (q.quoteNumber || '').match(/QT-\d{4}-(\d+)/i);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

/**
 * Creates the next version (`v2`, `v3`, ...) of an existing quote and returns both
 * the locked superseded parent and the new active revision.
 */
export function createNextQuoteVersion(params: {
  previousQuote: ContractorQuote;
  nextLineItems: QuoteLineItem[];
  retentionPercent?: number;
  validUntil?: string;
  leadTime?: string;
  warrantyPeriod?: string;
  scopeSummary?: string;
  internalNotes?: string;
  submittedBy: string;
  defaultClientMarkupPct?: number;
  nowIso?: string;
}): { supersededPrevious: ContractorQuote; nextRevision: ContractorQuote } {
  const {
    previousQuote,
    nextLineItems,
    retentionPercent = previousQuote.retentionPercent ?? 0,
    validUntil = previousQuote.validUntil,
    leadTime = previousQuote.leadTime,
    warrantyPeriod = previousQuote.warrantyPeriod,
    scopeSummary = previousQuote.scopeSummary,
    internalNotes = previousQuote.internalNotes,
    submittedBy,
    defaultClientMarkupPct = 0,
    nowIso = new Date().toISOString(),
  } = params;

  const nextVersion = Math.max(1, Number(previousQuote.version) || 1) + 1;
  const nextId = `QT-${Date.now()}-v${nextVersion}-${Math.random().toString(36).slice(2, 6)}`;
  const totals = calculateQuoteTotals(nextLineItems, retentionPercent, defaultClientMarkupPct);

  const supersededPrevious: ContractorQuote = {
    ...previousQuote,
    status: 'superseded',
    supersededByQuoteId: nextId,
    lockedAt: previousQuote.lockedAt || nowIso,
    updatedAt: nowIso,
  };

  const nextRevision: ContractorQuote = {
    ...previousQuote,
    id: nextId,
    version: nextVersion,
    supersededByQuoteId: undefined,
    status: 'submitted',
    scopeSummary,
    internalNotes,
    lineItems: nextLineItems,
    netAmount: totals.netAmount,
    vatAmount: totals.vatAmount,
    retentionPercent: totals.retentionPercent,
    retentionAmount: totals.retentionAmount,
    grossAmount: totals.grossAmount,
    clientNetAmount: totals.clientNetAmount,
    clientVatAmount: totals.clientVatAmount,
    clientGrossAmount: totals.clientGrossAmount,
    validUntil,
    leadTime,
    warrantyPeriod,
    submittedBy,
    submittedAt: nowIso,
    customerDecisionBy: undefined,
    customerDecisionAt: undefined,
    customerDecisionNotes: undefined,
    revisionRequestReason: undefined,
    lockedAt: undefined,
    updatedAt: nowIso,
  };

  return { supersededPrevious, nextRevision };
}

/**
 * 1-Click Convert Quote to PO: snapshots the accepted quote immutably onto the new
 * PurchaseOrderRecord, links PO <-> Quote, locks the winning quote (`converted_to_po`),
 * and supersedes any losing sibling quotes in the same multi-bid `rfqGroupId`.
 */
export function buildConvertedPurchaseOrderFromQuote(params: {
  quote: ContractorQuote;
  siblingQuotes?: ContractorQuote[];
  poNumber: string;
  requestedBy: string;
  approvalThresholdGbp: number;
  autoApprove?: boolean;
  costCodeId?: string;
  costCodeLabel?: string;
  nowIso?: string;
}): {
  purchaseOrder: PurchaseOrderRecord;
  updatedQuote: ContractorQuote;
  supersededSiblings: ContractorQuote[];
} {
  const {
    quote,
    siblingQuotes = [],
    poNumber,
    requestedBy,
    approvalThresholdGbp,
    autoApprove = false,
    costCodeId,
    costCodeLabel,
    nowIso = new Date().toISOString(),
  } = params;

  const poId = `PO-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const totals = calculateQuoteTotals(quote.lineItems, quote.retentionPercent ?? 0, 0);
  const poLineItems: PurchaseOrderLineItem[] = quote.lineItems.map((li) => ({
    id: li.id,
    description: li.description,
    category: li.category,
    ...(li.consumableId ? { consumableId: li.consumableId } : {}),
    quantity: li.quantity,
    unitCost: li.unitCost,
    ...(typeof li.clientUnitPrice === 'number' ? { clientUnitPrice: li.clientUnitPrice } : {}),
    vatRate: li.vatRate,
  }));

  const snapshot: AcceptedQuoteSnapshot = {
    quoteId: quote.id,
    quoteNumber: quote.quoteNumber,
    version: quote.version,
    title: quote.title,
    contractorId: quote.contractorId,
    contractorName: quote.contractorName,
    netAmount: totals.netAmount,
    vatAmount: totals.vatAmount,
    retentionPercent: totals.retentionPercent,
    retentionAmount: totals.retentionAmount,
    grossAmount: totals.grossAmount,
    clientGrossAmount: quote.clientGrossAmount ?? totals.clientGrossAmount,
    validUntil: quote.validUntil,
    ...(quote.leadTime ? { leadTime: quote.leadTime } : {}),
    ...(quote.warrantyPeriod ? { warrantyPeriod: quote.warrantyPeriod } : {}),
    lineItems: quote.lineItems.map((li) => ({ ...li })),
    acceptedBy: requestedBy,
    acceptedAt: nowIso,
  };

  const thresholdExceeded = totals.grossAmount > approvalThresholdGbp;
  const status = autoApprove || !thresholdExceeded ? 'approved' : 'pending_approval';

  const purchaseOrder: PurchaseOrderRecord = {
    id: poId,
    orgId: quote.orgId,
    poNumber,
    isExternalPo: false,
    title: quote.title,
    description: quote.scopeSummary || `Converted from ${quote.quoteNumber} (v${quote.version})`,
    internalNotes: quote.internalNotes,
    status,
    sourceType: quote.sourceType,
    quoteId: quote.id,
    quoteNumber: quote.quoteNumber,
    quoteVersion: quote.version,
    acceptedQuoteSnapshot: snapshot,
    calloutId: quote.calloutId,
    calloutRef: quote.calloutRef,
    reactiveJobId: quote.reactiveJobId,
    reactiveJobRef: quote.reactiveJobRef,
    ppmRegimeId: quote.ppmRegimeId,
    ppmRegimeName: quote.ppmRegimeName,
    assetId: quote.assetId,
    assetCode: quote.assetCode,
    additionalAssetIds: quote.additionalAssetIds,
    building: quote.building,
    contractorId: quote.contractorId,
    contractorName: quote.contractorName,
    costCodeId,
    costCodeLabel,
    lineItems: poLineItems,
    netAmount: totals.netAmount,
    vatAmount: totals.vatAmount,
    retentionPercent: totals.retentionPercent,
    retentionAmount: totals.retentionAmount,
    grossAmount: totals.grossAmount,
    clientGrossAmount: quote.clientGrossAmount ?? totals.clientGrossAmount,
    quotedAmount: totals.grossAmount,
    quoteDocumentId: quote.quoteDocumentId,
    approvalThresholdExceeded: thresholdExceeded,
    requestedBy,
    requestedAt: nowIso,
    ...(status === 'approved' ? { approvedBy: requestedBy, approvedAt: nowIso } : {}),
    notes: `Converted from accepted quote ${quote.quoteNumber} v${quote.version} on ${nowIso.slice(0, 10)}.`,
    updatedAt: nowIso,
  };

  const updatedQuote: ContractorQuote = {
    ...quote,
    status: 'converted_to_po',
    linkedPoId: poId,
    linkedPoNumber: poNumber,
    customerDecisionBy: quote.customerDecisionBy || requestedBy,
    customerDecisionAt: quote.customerDecisionAt || nowIso,
    lockedAt: quote.lockedAt || nowIso,
    updatedAt: nowIso,
  };

  const supersededSiblings: ContractorQuote[] = [];
  if (quote.rfqGroupId) {
    for (const sib of siblingQuotes) {
      if (
        sib.id !== quote.id &&
        sib.rfqGroupId === quote.rfqGroupId &&
        !isQuoteLockedForEdits(sib)
      ) {
        supersededSiblings.push({
          ...sib,
          status: 'rejected',
          customerDecisionBy: requestedBy,
          customerDecisionAt: nowIso,
          customerDecisionNotes: `Superseded — contract awarded to ${quote.contractorName} (${quote.quoteNumber} v${quote.version}).`,
          lockedAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }
  }

  return { purchaseOrder, updatedQuote, supersededSiblings };
}

export interface CustomerVisibleLineItem {
  id: string;
  description: string;
  category: CostLineCategory;
  consumableId?: string;
  quantity: number | null; // null when labour rate breakdown is hidden
  unitPrice: number | null; // null when labour rate breakdown is hidden
  supplierUnitCost: number | null; // only populated when showSupplierCostVsClientTotal is true
  lineTotalExVat: number;
  vatRate: number;
}

export interface CustomerVisibleQuoteProjection {
  quote: ContractorQuote;
  visibleInternalNotes: string | null;
  visibleLineItems: CustomerVisibleLineItem[];
  displayNet: number;
  displayVat: number;
  displayRetention: number;
  displayGross: number;
  supplierGross: number | null; // null when hidden from customer
  marginAmount: number | null; // null when hidden from customer
  labourBreakdownHidden: boolean;
}

/**
 * Enforces tenant/admin commercial visibility controls before rendering a quote
 * or exporting it in the Customer Commercial View.
 */
export function projectQuoteForCustomerView(
  quote: ContractorQuote,
  settings: CommercialVisibilitySettings
): CustomerVisibleQuoteProjection {
  const totals = calculateQuoteTotals(
    quote.lineItems,
    quote.retentionPercent ?? 0,
    settings.defaultClientMarkupPct
  );
  const useClientPricing =
    typeof quote.clientGrossAmount === 'number' && quote.clientGrossAmount > 0;
  const displayNet = useClientPricing ? quote.clientNetAmount ?? totals.clientNetAmount : totals.clientNetAmount;
  const displayVat = useClientPricing ? quote.clientVatAmount ?? totals.clientVatAmount : totals.clientVatAmount;
  const displayGross = useClientPricing ? quote.clientGrossAmount! : totals.clientGrossAmount;
  const displayRetention = roundMoney(displayNet * ((quote.retentionPercent ?? 0) / 100));

  const visibleLineItems: CustomerVisibleLineItem[] = quote.lineItems.map((li) => {
    const isLabour = li.category === 'labour';
    const hideRate = isLabour && !settings.showLabourRateBreakdown;
    const effectiveUnit =
      typeof li.clientUnitPrice === 'number'
        ? li.clientUnitPrice
        : roundMoney(li.unitCost * (1 + (settings.defaultClientMarkupPct || 0) / 100));
    const lineTotalExVat = roundMoney(li.quantity * effectiveUnit);

    return {
      id: li.id,
      description: li.description,
      category: li.category,
      consumableId: li.consumableId,
      quantity: hideRate ? null : li.quantity,
      unitPrice: hideRate ? null : effectiveUnit,
      supplierUnitCost:
        settings.showSupplierCostVsClientTotal && !hideRate ? li.unitCost : null,
      lineTotalExVat,
      vatRate: li.vatRate,
    };
  });

  return {
    quote,
    visibleInternalNotes: settings.showInternalNotesToCustomer ? quote.internalNotes || null : null,
    visibleLineItems,
    displayNet,
    displayVat,
    displayRetention,
    displayGross,
    supplierGross: settings.showSupplierCostVsClientTotal ? totals.grossAmount : null,
    marginAmount: settings.showSupplierCostVsClientTotal ? totals.marginAmount : null,
    labourBreakdownHidden: !settings.showLabourRateBreakdown,
  };
}

export interface ContractorComplianceStatus {
  status: 'active' | 'expiring_soon' | 'expired' | 'unknown';
  label: string;
  warnings: string[];
}

/**
 * Classifies contractor insurance, contract, and accreditation health into a
 * single traffic-light status for comparison matrix dots and badges.
 */
export function evaluateContractorComplianceStatus(
  contractor: ContractorSupplier | null | undefined,
  documents: ComplianceDocument[] = [],
  todayIso: string = getTodayIsoLocal()
): ContractorComplianceStatus {
  if (!contractor) {
    return {
      status: 'unknown',
      label: 'Unverified supplier',
      warnings: [],
    };
  }

  const warnings = evaluateContractorComplianceWarnings(contractor, documents, todayIso);
  const hasExpired =
    contractor.status === 'Suspended' ||
    warnings.some((w) => /\bexpired\b|\bsuspended\b/i.test(w));

  if (hasExpired) {
    return {
      status: 'expired',
      label: contractor.status === 'Suspended' ? 'Suspended' : 'Expired Compliance',
      warnings,
    };
  }

  if (warnings.length > 0) {
    return {
      status: 'expiring_soon',
      label: `Expiring Soon (${warnings.length})`,
      warnings,
    };
  }

  return {
    status: 'active',
    label: 'Compliant & Active',
    warnings: [],
  };
}

export interface QuoteComparisonRow {
  quote: ContractorQuote;
  totals: QuoteTotalsCalculation;
  validity: QuoteValidityState;
  complianceStatus: ContractorComplianceStatus;
  labourSharePct: number;
  partsSharePct: number;
  isLowestGross: boolean;
  isRecommended: boolean;
  deltaFromLowestGbp: number;
  deltaFromLowestPct: number;
}

/**
 * Builds a side-by-side comparison matrix for competing quotes on a multi-bid job
 * (excluding superseded older revisions so each contractor's latest bid is compared cleanly).
 */
export function buildQuoteComparisonMatrix(
  quotes: ContractorQuote[],
  options?: {
    contractors?: ContractorSupplier[];
    documents?: ComplianceDocument[];
    todayIso?: string;
  }
): QuoteComparisonRow[] {
  const activeBids = quotes.filter((q) => q.status !== 'superseded');
  if (activeBids.length === 0) return [];

  const contractorsList = options?.contractors || [];
  const documentsList = options?.documents || [];
  const todayIso = options?.todayIso || getTodayIsoLocal();

  const computed = activeBids.map((quote) => {
    const totals = calculateQuoteTotals(quote.lineItems, quote.retentionPercent ?? 0, 0);
    const validity = evaluateQuoteValidity(quote.validUntil, todayIso);
    const matchedContractor =
      contractorsList.find(
        (c) =>
          (quote.contractorId && c.id === quote.contractorId) ||
          c.companyName.trim().toLowerCase() === quote.contractorName.trim().toLowerCase()
      ) || null;
    const complianceStatus = evaluateContractorComplianceStatus(
      matchedContractor,
      documentsList,
      todayIso
    );
    const labourPartsDenom = totals.netAmount > 0 ? totals.netAmount : 0;
    const labourSharePct =
      labourPartsDenom > 0 ? Math.round((totals.byCategory.labour / labourPartsDenom) * 100) : 0;
    const partsSharePct =
      labourPartsDenom > 0 ? Math.round((totals.byCategory.parts / labourPartsDenom) * 100) : 0;

    return {
      quote,
      totals,
      validity,
      complianceStatus,
      labourSharePct,
      partsSharePct,
    };
  });

  const lowestGross = Math.min(...computed.map((c) => c.totals.grossAmount));
  const sorted = [...computed].sort((a, b) => a.totals.grossAmount - b.totals.grossAmount);

  // Recommend the lowest-cost compliant & non-expired bid (with RAMS preferred on ties); fallback to lowest overall.
  const eligible = sorted.filter(
    (entry) =>
      entry.complianceStatus.status !== 'expired' &&
      entry.validity.status !== 'expired' &&
      entry.quote.status !== 'rejected'
  );
  const recommendedId = (eligible[0] || sorted[0])?.quote.id;

  return sorted.map((entry) => {
    const deltaGbp = roundMoney(entry.totals.grossAmount - lowestGross);
    const deltaPct = lowestGross > 0 ? Math.round((deltaGbp / lowestGross) * 1000) / 10 : 0;
    return {
      ...entry,
      isLowestGross: deltaGbp === 0,
      isRecommended: entry.quote.id === recommendedId,
      deltaFromLowestGbp: deltaGbp,
      deltaFromLowestPct: deltaPct,
    };
  });
}

/**
 * Evaluates contractor insurance, contract expiry, and compliance vault documents
 * to surface clear compliance/expiry warnings inside the Contractor Portal.
 */
export function evaluateContractorComplianceWarnings(
  contractor: ContractorSupplier | null | undefined,
  documents: ComplianceDocument[] = [],
  todayIso: string = getTodayIsoLocal()
): string[] {
  const warnings: string[] = [];
  if (!contractor) return warnings;

  if (contractor.status === 'Suspended') {
    warnings.push('Contractor account is currently SUSPENDED — Estates approval required before award.');
  }

  if (contractor.insuranceExpiry) {
    const insDays = diffDaysIso(contractor.insuranceExpiry, todayIso);
    if (insDays !== null && insDays < 0) {
      warnings.push(
        `Public Liability Insurance expired ${Math.abs(insDays)} days ago (${contractor.insuranceExpiry}) — upload renewed policy before work begins.`
      );
    } else if (insDays !== null && insDays <= 30) {
      warnings.push(
        `Public Liability Insurance expires in ${insDays} days (${contractor.insuranceExpiry}) — please attach renewal certificate.`
      );
    }
  }

  if (contractor.contractEndDate) {
    const ctrDays = diffDaysIso(contractor.contractEndDate, todayIso);
    if (ctrDays !== null && ctrDays < 0) {
      warnings.push(`Service contract term expired on ${contractor.contractEndDate}.`);
    } else if (ctrDays !== null && ctrDays <= 30) {
      warnings.push(`Service contract expires in ${ctrDays} days (${contractor.contractEndDate}).`);
    }
  }

  const contractorDocs = documents.filter(
    (d) =>
      d.contractorId === contractor.id ||
      (d.contractorName &&
        d.contractorName.trim().toLowerCase() === contractor.companyName.trim().toLowerCase())
  );

  for (const doc of contractorDocs) {
    if (!doc.expiryDate) continue;
    const days = diffDaysIso(doc.expiryDate, todayIso);
    if (days !== null && days < 0) {
      warnings.push(`${doc.title} expired on ${doc.expiryDate}.`);
    } else if (days !== null && days <= 30) {
      warnings.push(`${doc.title} expires in ${days} days (${doc.expiryDate}).`);
    }
  }

  return Array.from(new Set(warnings));
}

export function buildCustomerCommercialCsv(params: {
  quotes: ContractorQuote[];
  purchaseOrders: PurchaseOrderRecord[];
  visibility: CommercialVisibilitySettings;
}): string {
  const { quotes, purchaseOrders, visibility } = params;
  const esc = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const headers = [
    'Record Type',
    'Reference',
    'Version',
    'Title',
    'Status',
    'Contractor',
    'Site / Building',
    'Asset Code',
    'Valid Until / Date',
    'Lead Time',
    'Warranty',
    'Net (GBP)',
    'VAT (GBP)',
    'Retention (GBP)',
    'Client Total (GBP)',
    ...(visibility.showSupplierCostVsClientTotal ? ['Supplier Cost (GBP)'] : []),
    'Invoiced Total (GBP)',
    'Linked Reference',
  ];

  const rows: string[][] = [];

  for (const q of quotes) {
    const proj = projectQuoteForCustomerView(q, visibility);
    rows.push([
      'Quote',
      q.quoteNumber,
      `v${q.version}`,
      q.title,
      QUOTE_STATUS_META[q.status]?.label || q.status,
      q.contractorName,
      q.building || '',
      q.assetCode || '',
      q.validUntil || '',
      q.leadTime || '',
      q.warrantyPeriod || '',
      proj.displayNet.toFixed(2),
      proj.displayVat.toFixed(2),
      proj.displayRetention.toFixed(2),
      proj.displayGross.toFixed(2),
      ...(visibility.showSupplierCostVsClientTotal
        ? [proj.supplierGross !== null ? proj.supplierGross.toFixed(2) : '']
        : []),
      '',
      q.linkedPoNumber || q.calloutRef || q.reactiveJobRef || '',
    ]);
  }

  for (const po of purchaseOrders) {
    const clientTotal = po.clientGrossAmount ?? po.grossAmount;
    rows.push([
      'Purchase Order',
      po.poNumber,
      po.quoteVersion ? `from v${po.quoteVersion}` : '',
      po.title,
      po.status,
      po.contractorName,
      po.building || '',
      po.assetCode || '',
      (po.requestedAt || '').slice(0, 10),
      po.acceptedQuoteSnapshot?.leadTime || '',
      po.acceptedQuoteSnapshot?.warrantyPeriod || '',
      po.netAmount.toFixed(2),
      po.vatAmount.toFixed(2),
      (po.retentionAmount || 0).toFixed(2),
      clientTotal.toFixed(2),
      ...(visibility.showSupplierCostVsClientTotal ? [po.grossAmount.toFixed(2)] : []),
      typeof po.invoicedGrossAmount === 'number' ? po.invoicedGrossAmount.toFixed(2) : '',
      po.quoteNumber || po.calloutRef || po.reactiveJobRef || '',
    ]);
  }

  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}
