import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  ContractorQuote,
  ContractorSupplier,
  PurchaseOrderRecord,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import {
  resolvePrimaryContractorContract,
  type EvaluatedContractorContract,
} from './contractorContracts';
import type { RelationalDataset, RelationalEntityType } from './relationalGraph';
import { doesAssetMatchContractor } from './storage';

export type CompletenessPillState = 'ok' | 'warning' | 'missing' | 'na';

export interface CompletenessSlot {
  key: 'rams' | 'cert' | 'po' | 'inv';
  shortLabel: 'RAMS' | 'CERT' | 'PO' | 'INV';
  state: CompletenessPillState;
  detail: string;
  doc?: ComplianceDocument;
  po?: PurchaseOrderRecord;
  varianceGbp?: number;
  isExpiringSoon?: boolean;
  isExpired?: boolean;
}

export interface RecordCompletenessStatus {
  rams: CompletenessSlot;
  cert: CompletenessSlot;
  po: CompletenessSlot;
  inv: CompletenessSlot;
  completedCount: number;
  requiredCount: number;
  hasMissingPo: boolean;
  hasMissingPaperwork: boolean;
  isReadyToApprove: boolean;
}

export interface ConnectedWorkstreamThread {
  id: string;
  kind: 'callout' | 'reactive' | 'ppm' | 'po';
  reference: string;
  title: string;
  building: string;
  location?: string;
  priority: 'Emergency' | 'Urgent' | 'Routine' | 'Statutory';
  statusLabel: string;
  isCompleted: boolean;
  isOverduePpm: boolean;
  updatedAtMs: number;
  // Stage 1: Asset / Trigger
  asset?: AssetItem;
  additionalAssets: AssetItem[];
  // Stage 2: Work item
  callout?: CalloutRecord;
  reactiveJob?: ReactiveBreakdownJob;
  ppmRegime?: AssetPpmRegime;
  // Stage 3: Contractor & Quotes
  contractor?: ContractorSupplier;
  contractorName?: string;
  contractorContract?: EvaluatedContractorContract | null;
  quotes: ContractorQuote[];
  bestQuote?: ContractorQuote;
  // Stage 4: Purchase Order
  po?: PurchaseOrderRecord;
  missingPoAction?: 'convert_quote' | 'create_po' | null;
  // Stage 5: Paperwork & Completeness
  documents: ComplianceDocument[];
  completeness: RecordCompletenessStatus;
}

export interface ConnectedWorkstreamSummary {
  threads: ConnectedWorkstreamThread[];
  counts: {
    all: number;
    missingPo: number;
    missingPaperwork: number;
    overduePpm: number;
    readyToApprove: number;
    matched3Way: number;
  };
  buildings: string[];
}

export type ConnectorColumnKey = 'assets' | 'work' | 'contractors' | 'commercial';

export interface ConnectorNode {
  id: string;
  column: ConnectorColumnKey;
  entityType: RelationalEntityType;
  entityId: string;
  title: string;
  subtitle: string;
  badge?: string;
  statusDot: 'ok' | 'warning' | 'critical' | 'neutral';
  metaLine?: string;
  amountGbp?: number;
  isExpiringOrOverdue?: boolean;
  /** Group members count if this node represents a plant group */
  groupAssetCount?: number;
  /** Reference back to a workstream thread id if applicable */
  threadId?: string;
}

export interface ConnectorEdge {
  id: string;
  fromColumn: ConnectorColumnKey;
  fromNodeId: string;
  toColumn: ConnectorColumnKey;
  toNodeId: string;
  tone: 'default' | 'ok' | 'warning' | 'critical';
}

export interface ConnectorBoardData {
  columns: {
    assets: ConnectorNode[];
    work: ConnectorNode[];
    contractors: ConnectorNode[];
    commercial: ConnectorNode[];
  };
  edges: ConnectorEdge[];
  buildings: string[];
}

export interface ConnectorHighlightResult {
  nodeIds: Set<string>;
  edgeIds: Set<string>;
  summary: {
    focusTitle: string;
    focusEntityType: RelationalEntityType;
    focusEntityId: string;
    assetCount: number;
    workCount: number;
    contractorCount: number;
    poCommittedGbp: number;
    expiringOrMissingCount: number;
    linkedAssetId?: string;
    linkedThreadId?: string;
  } | null;
}

export interface EntityPeekMetric {
  label: string;
  value: string;
  tone?: 'ok' | 'warning' | 'critical';
}

export interface EntityPeekSummary {
  type: RelationalEntityType;
  id: string;
  typeLabel: string;
  title: string;
  subtitle?: string;
  statusLabel: string;
  statusTone: 'ok' | 'warning' | 'critical' | 'neutral';
  metrics: EntityPeekMetric[];
  completeness?: RecordCompletenessStatus;
  footerHint: string;
}

function norm(value?: string | null): string {
  return String(value || '').trim().toLowerCase();
}

function parseDateMs(value?: string | null): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function formatGbpCompact(amount?: number | null): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function evaluateDocumentExpiry(doc: ComplianceDocument | undefined, todayMs: number): {
  isExpired: boolean;
  isExpiringSoon: boolean;
  daysUntil?: number;
} {
  if (!doc?.expiryDate) return { isExpired: false, isExpiringSoon: false };
  const expMs = parseDateMs(`${doc.expiryDate.slice(0, 10)}T23:59:59Z`);
  if (!expMs) return { isExpired: false, isExpiringSoon: false };
  const days = Math.ceil((expMs - todayMs) / 86400000);
  return {
    isExpired: days < 0,
    isExpiringSoon: days >= 0 && days <= 30,
    daysUntil: days,
  };
}

function findMatchingAsset(
  assets: AssetItem[],
  assetId?: string,
  assetCode?: string
): AssetItem | undefined {
  if (assetId) {
    const byId = assets.find((a) => a.id === assetId);
    if (byId) return byId;
  }
  if (assetCode) {
    const codeNorm = norm(assetCode);
    if (codeNorm) {
      return assets.find((a) => norm(a.assetCode) === codeNorm);
    }
  }
  return undefined;
}

function findMatchingContractor(
  contractors: ContractorSupplier[],
  contractorId?: string,
  contractorName?: string
): ContractorSupplier | undefined {
  if (contractorId) {
    const byId = contractors.find((c) => c.id === contractorId);
    if (byId) return byId;
  }
  if (contractorName) {
    const n = norm(contractorName);
    if (n && n !== 'in-house' && n !== 'unassigned') {
      return contractors.find(
        (c) => norm(c.companyName) === n || norm(c.companyName).includes(n) || n.includes(norm(c.companyName))
      );
    }
  }
  return undefined;
}

function collectDocumentsForScope(
  documents: ComplianceDocument[],
  scope: {
    assetId?: string;
    assetCode?: string;
    contractorId?: string;
    contractorName?: string;
    calloutId?: string;
    reactiveJobId?: string;
    ppmRegimeId?: string;
    po?: PurchaseOrderRecord;
    quotes?: ContractorQuote[];
  }
): ComplianceDocument[] {
  const activeDocs = documents.filter((d) => d.recordStatus !== 'archived' && d.recordStatus !== 'voided');
  const directIds = new Set<string>();
  if (scope.po?.poDocumentId) directIds.add(scope.po.poDocumentId);
  if (scope.po?.quoteDocumentId) directIds.add(scope.po.quoteDocumentId);
  if (scope.po?.invoiceDocumentId) directIds.add(scope.po.invoiceDocumentId);
  for (const q of scope.quotes || []) {
    if (q.ramsDocumentId) directIds.add(q.ramsDocumentId);
    if (q.quoteDocumentId) directIds.add(q.quoteDocumentId);
  }

  const assetCodeNorm = norm(scope.assetCode);
  const contractorNameNorm = norm(scope.contractorName);

  const matched: ComplianceDocument[] = [];
  const seen = new Set<string>();

  for (const doc of activeDocs) {
    const isMatch =
      directIds.has(doc.id) ||
      (scope.calloutId && doc.entityType === 'callout' && doc.entityId === scope.calloutId) ||
      (scope.reactiveJobId && doc.entityType === 'reactive_job' && doc.entityId === scope.reactiveJobId) ||
      (scope.ppmRegimeId && doc.entityType === 'ppm_log' && doc.entityId === scope.ppmRegimeId) ||
      (scope.po && doc.entityType === 'purchase_order' && doc.entityId === scope.po.id) ||
      (scope.assetId && (doc.assetId === scope.assetId || (doc.entityType === 'asset' && doc.entityId === scope.assetId))) ||
      (assetCodeNorm && norm(doc.assetCode) === assetCodeNorm) ||
      (scope.contractorId && (doc.contractorId === scope.contractorId || (doc.entityType === 'contractor' && doc.entityId === scope.contractorId))) ||
      (contractorNameNorm && norm(doc.contractorName) === contractorNameNorm && doc.category === 'rams');

    if (isMatch && !seen.has(doc.id)) {
      seen.add(doc.id);
      matched.push(doc);
    }
  }
  return matched;
}

/**
 * Evaluates the 4-slot [RAMS] [CERT] [PO] [INV] paperwork & commercial completeness status
 * for any Callout, Reactive Job, PPM Schedule, or Purchase Order thread.
 */
export function evaluateThreadCompleteness(params: {
  docs: ComplianceDocument[];
  po?: PurchaseOrderRecord;
  quotes?: ContractorQuote[];
  requiresPo?: boolean;
  requiresCert?: boolean;
  canViewCommercial?: boolean;
  todayIso?: string;
}): RecordCompletenessStatus {
  const {
    docs,
    po,
    quotes = [],
    requiresPo = true,
    requiresCert = true,
    canViewCommercial = true,
    todayIso = new Date().toISOString().slice(0, 10),
  } = params;

  const todayMs = parseDateMs(`${todayIso}T00:00:00Z`) || Date.now();

  // 1. RAMS
  const ramsDoc = docs.find(
    (d) => d.category === 'rams' || norm(d.title).includes('rams') || norm(d.title).includes('method statement')
  );
  const quoteWithRams = quotes.find((q) => Boolean(q.ramsDownloadUrl || q.ramsFileName || q.ramsDocumentId));
  let rams: CompletenessSlot;
  if (ramsDoc) {
    const exp = evaluateDocumentExpiry(ramsDoc, todayMs);
    if (exp.isExpired) {
      rams = {
        key: 'rams',
        shortLabel: 'RAMS',
        state: 'warning',
        detail: `RAMS expired (${ramsDoc.expiryDate})`,
        doc: ramsDoc,
        isExpired: true,
      };
    } else {
      rams = {
        key: 'rams',
        shortLabel: 'RAMS',
        state: 'ok',
        detail: ramsDoc.verifiedAt ? `Verified · ${ramsDoc.fileName}` : `Uploaded · ${ramsDoc.fileName}`,
        doc: ramsDoc,
      };
    }
  } else if (quoteWithRams) {
    rams = {
      key: 'rams',
      shortLabel: 'RAMS',
      state: 'ok',
      detail: `Attached to ${quoteWithRams.quoteNumber}`,
    };
  } else {
    rams = {
      key: 'rams',
      shortLabel: 'RAMS',
      state: 'missing',
      detail: 'No RAMS / Method Statement on file',
    };
  }

  // 2. Statutory / Completion Certificate
  const certDoc = docs.find(
    (d) =>
      d.category === 'statutory_certificate' ||
      d.category === 'service_sheet' ||
      norm(d.title).includes('cert') ||
      norm(d.title).includes('cp15') ||
      norm(d.title).includes('cp12') ||
      norm(d.title).includes('bs 5839') ||
      norm(d.title).includes('loler') ||
      norm(d.title).includes('eicr')
  );
  let cert: CompletenessSlot;
  if (certDoc) {
    const exp = evaluateDocumentExpiry(certDoc, todayMs);
    if (exp.isExpired) {
      cert = {
        key: 'cert',
        shortLabel: 'CERT',
        state: 'missing',
        detail: `Expired ${certDoc.expiryDate} · Renewal required`,
        doc: certDoc,
        isExpired: true,
      };
    } else if (exp.isExpiringSoon) {
      cert = {
        key: 'cert',
        shortLabel: 'CERT',
        state: 'warning',
        detail: `Expiring in ${exp.daysUntil}d (${certDoc.expiryDate})`,
        doc: certDoc,
        isExpiringSoon: true,
      };
    } else {
      cert = {
        key: 'cert',
        shortLabel: 'CERT',
        state: 'ok',
        detail: certDoc.verifiedAt
          ? `Verified · ${certDoc.title}`
          : `On file · ${certDoc.title}`,
        doc: certDoc,
      };
    }
  } else if (!requiresCert) {
    cert = {
      key: 'cert',
      shortLabel: 'CERT',
      state: 'na',
      detail: 'Certificate not mandatory',
    };
  } else {
    cert = {
      key: 'cert',
      shortLabel: 'CERT',
      state: 'missing',
      detail: 'Awaiting completion / statutory certificate',
    };
  }

  // 3. Purchase Order (strict RBAC: hide commercial values when !canViewCommercial)
  let poSlot: CompletenessSlot;
  if (!canViewCommercial) {
    poSlot = {
      key: 'po',
      shortLabel: 'PO',
      state: 'na',
      detail: 'Restricted by role',
    };
  } else if (po) {
    const isRejectedOrCancelled = po.status === 'rejected' || po.status === 'cancelled';
    const isDraftOrPending = po.status === 'draft' || po.status === 'pending_approval';
    poSlot = {
      key: 'po',
      shortLabel: 'PO',
      state: isRejectedOrCancelled ? 'missing' : isDraftOrPending ? 'warning' : 'ok',
      detail: `${po.poNumber} · ${formatGbpCompact(po.grossAmount)} (${po.status.replace(/_/g, ' ')})`,
      po,
    };
  } else if (!requiresPo) {
    poSlot = {
      key: 'po',
      shortLabel: 'PO',
      state: 'na',
      detail: 'In-house / no PO required',
    };
  } else {
    const activeQuote = quotes.find(
      (q) => q.status === 'approved' || q.status === 'submitted'
    );
    poSlot = {
      key: 'po',
      shortLabel: 'PO',
      state: 'missing',
      detail: activeQuote
        ? `Quote ${activeQuote.quoteNumber} ready to convert to PO`
        : 'No Purchase Order raised yet',
    };
  }

  // 4. Supplier Invoice / 3-Way Match
  const invoiceDoc = docs.find((d) => d.category === 'invoice' || (po?.invoiceDocumentId && d.id === po.invoiceDocumentId));
  let invSlot: CompletenessSlot;
  if (!canViewCommercial) {
    invSlot = {
      key: 'inv',
      shortLabel: 'INV',
      state: 'na',
      detail: 'Restricted by role',
    };
  } else if (po && (typeof po.invoicedGrossAmount === 'number' || po.status === 'paid' || po.status === 'invoiced' || invoiceDoc)) {
    const invoiced = typeof po.invoicedGrossAmount === 'number' ? po.invoicedGrossAmount : po.grossAmount;
    const variance = Number((invoiced - po.grossAmount).toFixed(2));
    const hasVariance = Math.abs(variance) > 0.01;
    invSlot = {
      key: 'inv',
      shortLabel: 'INV',
      state: hasVariance ? 'warning' : 'ok',
      detail: hasVariance
        ? `Variance ${variance > 0 ? '+' : ''}${formatGbpCompact(variance)} vs PO`
        : `Matched ${formatGbpCompact(invoiced)}${po.invoiceNumber ? ` · ${po.invoiceNumber}` : ''}`,
      doc: invoiceDoc,
      po,
      varianceGbp: variance,
    };
  } else if (!requiresPo && !po) {
    invSlot = {
      key: 'inv',
      shortLabel: 'INV',
      state: 'na',
      detail: 'No supplier invoice expected',
    };
  } else {
    invSlot = {
      key: 'inv',
      shortLabel: 'INV',
      state: 'missing',
      detail: po ? 'Awaiting supplier invoice for 3-way match' : 'Pending PO & invoice',
    };
  }

  const evaluatedSlots = [rams, cert, poSlot, invSlot].filter((s) => s.state !== 'na');
  const completedCount = evaluatedSlots.filter((s) => s.state === 'ok').length;
  const requiredCount = evaluatedSlots.length;
  const hasMissingPo = poSlot.state === 'missing';
  const hasMissingPaperwork =
    rams.state === 'missing' ||
    cert.state === 'missing' ||
    cert.state === 'warning' ||
    invSlot.state === 'missing';
  const isReadyToApprove =
    canViewCommercial &&
    Boolean(po) &&
    poSlot.state !== 'missing' &&
    rams.state === 'ok' &&
    cert.state === 'ok' &&
    invSlot.state === 'ok' &&
    po?.status !== 'paid';

  return {
    rams,
    cert,
    po: poSlot,
    inv: invSlot,
    completedCount,
    requiredCount,
    hasMissingPo,
    hasMissingPaperwork,
    isReadyToApprove,
  };
}

/**
 * Fast helper for embedding [RAMS] [CERT] [PO] [INV] micro-badges inside existing
 * Reactive, Callout, PPM, or PO list cards/rows.
 */
export function computeEntityCompleteness(
  entityType: 'callout' | 'reactive' | 'ppm' | 'po',
  entityId: string,
  dataset: RelationalDataset,
  canViewCommercial = true,
  todayIso?: string
): RecordCompletenessStatus {
  const docs = dataset.documents || [];
  const quotes = dataset.quotes || [];
  const pos = dataset.purchaseOrders || [];

  if (entityType === 'callout') {
    const callout = dataset.callouts.find((c) => c.id === entityId);
    const linkedPos = pos.filter((p) => p.calloutId === entityId);
    const linkedQuotes = quotes.filter((q) => q.calloutId === entityId);
    const scopedDocs = collectDocumentsForScope(docs, {
      calloutId: entityId,
      assetId: callout?.assetId,
      assetCode: callout?.assetCode,
      contractorId: callout?.contractorId,
      contractorName: callout?.contractorName,
      po: linkedPos[0],
      quotes: linkedQuotes,
    });
    return evaluateThreadCompleteness({
      docs: scopedDocs,
      po: linkedPos[0],
      quotes: linkedQuotes,
      requiresPo: true,
      requiresCert: true,
      canViewCommercial,
      todayIso,
    });
  }

  if (entityType === 'reactive') {
    const job = dataset.reactiveJobs.find((j) => j.id === entityId);
    const linkedPos = pos.filter(
      (p) => p.reactiveJobId === entityId || (job?.escalatedCalloutId && p.calloutId === job.escalatedCalloutId)
    );
    const linkedQuotes = quotes.filter(
      (q) => q.reactiveJobId === entityId || (job?.escalatedCalloutId && q.calloutId === job.escalatedCalloutId)
    );
    const scopedDocs = collectDocumentsForScope(docs, {
      reactiveJobId: entityId,
      calloutId: job?.escalatedCalloutId,
      assetId: job?.assetId,
      assetCode: job?.assetCode,
      po: linkedPos[0],
      quotes: linkedQuotes,
    });
    const requiresPo = Boolean(job?.escalatedCalloutId || linkedQuotes.length > 0 || linkedPos.length > 0);
    return evaluateThreadCompleteness({
      docs: scopedDocs,
      po: linkedPos[0],
      quotes: linkedQuotes,
      requiresPo,
      requiresCert: Boolean(job?.isStatutory || job?.escalatedCalloutId),
      canViewCommercial,
      todayIso,
    });
  }

  if (entityType === 'ppm') {
    const regime = dataset.ppmRegimes.find((r) => r.id === entityId);
    const asset = findMatchingAsset(dataset.assets, regime?.assetId);
    const linkedPos = pos.filter(
      (p) => p.ppmRegimeId === entityId || (asset && p.assetId === asset.id && p.sourceType === 'ppm')
    );
    const linkedQuotes = quotes.filter((q) => q.ppmRegimeId === entityId);
    const scopedDocs = collectDocumentsForScope(docs, {
      ppmRegimeId: entityId,
      assetId: asset?.id || regime?.assetId,
      assetCode: asset?.assetCode,
      contractorId: regime?.contractorId,
      contractorName: regime?.assignedTo || asset?.assignedTo,
      po: linkedPos[0],
      quotes: linkedQuotes,
    });
    const isExternalContractor = Boolean(
      (regime?.assignedTo || asset?.assignedTo) &&
        norm(regime?.assignedTo || asset?.assignedTo) !== 'in-house'
    );
    return evaluateThreadCompleteness({
      docs: scopedDocs,
      po: linkedPos[0],
      quotes: linkedQuotes,
      requiresPo: isExternalContractor,
      requiresCert: asset?.sfg20Tier === 'Statutory' || asset?.sfg20Tier === 'Mandatory',
      canViewCommercial,
      todayIso,
    });
  }

  // entityType === 'po'
  const po = pos.find((p) => p.id === entityId);
  const linkedQuotes = quotes.filter((q) => q.linkedPoId === entityId || (po?.quoteId && q.id === po.quoteId));
  const scopedDocs = collectDocumentsForScope(docs, {
    po,
    calloutId: po?.calloutId,
    reactiveJobId: po?.reactiveJobId,
    ppmRegimeId: po?.ppmRegimeId,
    assetId: po?.assetId,
    assetCode: po?.assetCode,
    contractorId: po?.contractorId,
    contractorName: po?.contractorName,
    quotes: linkedQuotes,
  });
  return evaluateThreadCompleteness({
    docs: scopedDocs,
    po,
    quotes: linkedQuotes,
    requiresPo: true,
    requiresCert: true,
    canViewCommercial,
    todayIso,
  });
}

/**
 * Builds the unified list of end-to-end Connected Workstream Threads powering both
 * the Workstream Canvas (Tab 1) and the Split-Pane Paperwork Gate (Tab 3).
 */
export function buildConnectedWorkstreams(
  dataset: RelationalDataset,
  options: {
    building?: string;
    filter?: 'all' | 'missing_po' | 'missing_paperwork' | 'overdue_ppm' | 'ready_to_approve';
    searchQuery?: string;
    canViewCommercial?: boolean;
    todayIso?: string;
  } = {}
): ConnectedWorkstreamSummary {
  const {
    building = 'ALL',
    filter = 'all',
    searchQuery = '',
    canViewCommercial = true,
    todayIso = new Date().toISOString().slice(0, 10),
  } = options;

  const todayMs = parseDateMs(`${todayIso}T00:00:00Z`) || Date.now();
  const docs = dataset.documents || [];
  const quotes = dataset.quotes || [];
  const pos = canViewCommercial
    ? (dataset.purchaseOrders || []).filter((p) => !p.voidedAt && !p.archivedAt)
    : [];

  const allThreads: ConnectedWorkstreamThread[] = [];
  const consumedPoIds = new Set<string>();
  const consumedCalloutIds = new Set<string>();

  const buildingsSet = new Set<string>();
  for (const a of dataset.assets) {
    if (a.building) buildingsSet.add(a.building);
  }

  // 1. Contractor Callouts (highest cross-module density: Asset -> Callout -> Contractor/Quote -> PO -> Paperwork)
  for (const callout of dataset.callouts) {
    consumedCalloutIds.add(callout.id);
    const asset = findMatchingAsset(dataset.assets, callout.assetId, callout.assetCode);
    const contractor = findMatchingContractor(
      dataset.contractors,
      callout.contractorId,
      callout.contractorName
    );
    const linkedQuotes = quotes.filter((q) => q.calloutId === callout.id);
    const linkedPo = pos.find(
      (p) =>
        p.calloutId === callout.id ||
        linkedQuotes.some((q) => q.linkedPoId === p.id)
    );
    if (linkedPo) consumedPoIds.add(linkedPo.id);

    const additionalAssets = (linkedPo?.additionalAssetIds || [])
      .map((aid) => dataset.assets.find((a) => a.id === aid))
      .filter((a): a is AssetItem => Boolean(a && a.id !== asset?.id));

    const scopedDocs = collectDocumentsForScope(docs, {
      calloutId: callout.id,
      assetId: asset?.id || callout.assetId,
      assetCode: asset?.assetCode || callout.assetCode,
      contractorId: contractor?.id || callout.contractorId,
      contractorName: contractor?.companyName || callout.contractorName,
      po: linkedPo,
      quotes: linkedQuotes,
    });

    const completeness = evaluateThreadCompleteness({
      docs: scopedDocs,
      po: linkedPo,
      quotes: linkedQuotes,
      requiresPo: true,
      requiresCert: true,
      canViewCommercial,
      todayIso,
    });

    const bestQuote =
      linkedQuotes.find((q) => q.status === 'approved' || q.status === 'converted_to_po') ||
      linkedQuotes.find((q) => q.status === 'submitted') ||
      linkedQuotes[0];

    const missingPoAction: 'convert_quote' | 'create_po' | null =
      !canViewCommercial || linkedPo
        ? null
        : bestQuote
        ? 'convert_quote'
        : 'create_po';

    const bld = callout.building || asset?.building || 'Unassigned';
    buildingsSet.add(bld);

    allThreads.push({
      id: `thread:callout:${callout.id}`,
      kind: 'callout',
      reference: callout.referenceNumber || callout.id,
      title: callout.defectDescription || `${callout.assetCode} Contractor Callout`,
      building: bld,
      location: callout.location || asset?.location,
      priority:
        callout.priority === 'Emergency'
          ? 'Emergency'
          : callout.priority === 'Urgent'
          ? 'Urgent'
          : 'Routine',
      statusLabel: callout.isResolved ? 'Completed' : callout.status || 'Open',
      isCompleted: Boolean(callout.isResolved || callout.status === 'closed'),
      isOverduePpm: false,
      updatedAtMs: parseDateMs(callout.updatedAt || callout.calloutDateTime),
      asset,
      additionalAssets,
      callout,
      contractor,
      contractorName: contractor?.companyName || callout.contractorName,
      contractorContract: contractor ? resolvePrimaryContractorContract(contractor, { todayIso }) : null,
      quotes: canViewCommercial ? linkedQuotes : [],
      bestQuote: canViewCommercial ? bestQuote : undefined,
      po: linkedPo,
      missingPoAction,
      documents: scopedDocs,
      completeness,
    });
  }

  // 2. Reactive Breakdown Jobs (deduplicated if escalated to a Callout already included above)
  for (const job of dataset.reactiveJobs) {
    if (job.escalatedCalloutId && consumedCalloutIds.has(job.escalatedCalloutId)) {
      continue;
    }
    const asset = findMatchingAsset(dataset.assets, job.assetId, job.assetCode);
    const linkedQuotes = quotes.filter((q) => q.reactiveJobId === job.id);
    const linkedPo = pos.find(
      (p) =>
        p.reactiveJobId === job.id ||
        linkedQuotes.some((q) => q.linkedPoId === p.id)
    );
    if (linkedPo) consumedPoIds.add(linkedPo.id);

    const contractor = findMatchingContractor(
      dataset.contractors,
      linkedPo?.contractorId || linkedQuotes[0]?.contractorId,
      linkedPo?.contractorName || linkedQuotes[0]?.contractorName || asset?.assignedTo
    );

    const additionalAssets = (linkedPo?.additionalAssetIds || [])
      .map((aid) => dataset.assets.find((a) => a.id === aid))
      .filter((a): a is AssetItem => Boolean(a && a.id !== asset?.id));

    const scopedDocs = collectDocumentsForScope(docs, {
      reactiveJobId: job.id,
      assetId: asset?.id || job.assetId,
      assetCode: asset?.assetCode || job.assetCode,
      contractorId: contractor?.id,
      contractorName: contractor?.companyName,
      po: linkedPo,
      quotes: linkedQuotes,
    });

    const requiresPo = Boolean(linkedQuotes.length > 0 || linkedPo || job.urgency === 'Emergency');
    const completeness = evaluateThreadCompleteness({
      docs: scopedDocs,
      po: linkedPo,
      quotes: linkedQuotes,
      requiresPo,
      requiresCert: Boolean(job.isStatutory || linkedPo),
      canViewCommercial,
      todayIso,
    });

    const bestQuote =
      linkedQuotes.find((q) => q.status === 'approved' || q.status === 'converted_to_po') ||
      linkedQuotes.find((q) => q.status === 'submitted') ||
      linkedQuotes[0];

    const missingPoAction: 'convert_quote' | 'create_po' | null =
      !canViewCommercial || linkedPo || !requiresPo
        ? null
        : bestQuote
        ? 'convert_quote'
        : 'create_po';

    const bld = job.site || asset?.building || 'Unassigned';
    buildingsSet.add(bld);

    allThreads.push({
      id: `thread:reactive:${job.id}`,
      kind: 'reactive',
      reference: job.referenceNumber,
      title: job.description,
      building: bld,
      location: job.location || asset?.location,
      priority:
        job.urgency === 'Emergency'
          ? 'Emergency'
          : job.urgency === 'Urgent'
          ? 'Urgent'
          : 'Routine',
      statusLabel:
        job.status === 'completed'
          ? 'Completed'
          : job.isPaused
          ? 'On Hold'
          : job.status === 'ongoing'
          ? 'In Progress'
          : 'Reported',
      isCompleted: job.status === 'completed',
      isOverduePpm: false,
      updatedAtMs: parseDateMs(job.updatedAt || job.createdAt),
      asset,
      additionalAssets,
      reactiveJob: job,
      contractor,
      contractorName: contractor?.companyName || job.assignedEngineerName || 'In-House Estates',
      contractorContract: contractor ? resolvePrimaryContractorContract(contractor, { todayIso }) : null,
      quotes: canViewCommercial ? linkedQuotes : [],
      bestQuote: canViewCommercial ? bestQuote : undefined,
      po: linkedPo,
      missingPoAction,
      documents: scopedDocs,
      completeness,
    });
  }

  // 3. Key PPM Schedules (Statutory / Overdue / Due within 45 days or linked to POs/Quotes)
  const ppmCandidates = dataset.ppmRegimes.filter((r) => {
    const dueMs = parseDateMs(r.nextDueDate);
    const isOverdue = dueMs > 0 && dueMs < todayMs;
    const isDueSoon = dueMs >= todayMs && dueMs <= todayMs + 45 * 86400000;
    const hasCommercial =
      pos.some((p) => p.ppmRegimeId === r.id) || quotes.some((q) => q.ppmRegimeId === r.id);
    return isOverdue || isDueSoon || hasCommercial;
  });

  // Also ensure Statutory assets without explicit sub-regimes still appear if overdue
  const coveredPpmAssetIds = new Set(ppmCandidates.map((r) => r.assetId));

  for (const regime of ppmCandidates.slice(0, 24)) {
    const asset = findMatchingAsset(dataset.assets, regime.assetId);
    const contractor = findMatchingContractor(
      dataset.contractors,
      regime.contractorId,
      regime.assignedTo || asset?.assignedTo
    );
    const linkedQuotes = quotes.filter((q) => q.ppmRegimeId === regime.id);
    const linkedPo = pos.find(
      (p) =>
        p.ppmRegimeId === regime.id ||
        (asset && p.assetId === asset.id && p.sourceType === 'ppm' && !consumedPoIds.has(p.id))
    );
    if (linkedPo) consumedPoIds.add(linkedPo.id);

    const scopedDocs = collectDocumentsForScope(docs, {
      ppmRegimeId: regime.id,
      assetId: asset?.id || regime.assetId,
      assetCode: asset?.assetCode,
      contractorId: contractor?.id || regime.contractorId,
      contractorName: contractor?.companyName || regime.assignedTo,
      po: linkedPo,
      quotes: linkedQuotes,
    });

    const dueMs = parseDateMs(regime.nextDueDate);
    const isOverduePpm = dueMs > 0 && dueMs < todayMs;
    const isExternal = Boolean(contractor || (regime.assignedTo && norm(regime.assignedTo) !== 'in-house'));

    const completeness = evaluateThreadCompleteness({
      docs: scopedDocs,
      po: linkedPo,
      quotes: linkedQuotes,
      requiresPo: isExternal,
      requiresCert: true,
      canViewCommercial,
      todayIso,
    });

    const bestQuote = linkedQuotes[0];
    const missingPoAction: 'convert_quote' | 'create_po' | null =
      !canViewCommercial || linkedPo || !isExternal
        ? null
        : bestQuote
        ? 'convert_quote'
        : 'create_po';

    const bld = asset?.building || 'Unassigned';
    buildingsSet.add(bld);

    allThreads.push({
      id: `thread:ppm:${regime.id}`,
      kind: 'ppm',
      reference: `PPM · ${asset?.assetCode || regime.frequency}`,
      title: `${regime.regimeName} (${regime.frequency})`,
      building: bld,
      location: asset?.location,
      priority: isOverduePpm || asset?.sfg20Tier === 'Statutory' ? 'Statutory' : 'Routine',
      statusLabel: isOverduePpm
        ? `Overdue (${regime.nextDueDate})`
        : `Due ${regime.nextDueDate || 'Scheduled'}`,
      isCompleted: false,
      isOverduePpm,
      updatedAtMs: dueMs || Date.now(),
      asset,
      additionalAssets: [],
      ppmRegime: regime,
      contractor,
      contractorName: contractor?.companyName || regime.assignedTo || 'In-House Estates',
      contractorContract: contractor ? resolvePrimaryContractorContract(contractor, { todayIso }) : null,
      quotes: canViewCommercial ? linkedQuotes : [],
      bestQuote: canViewCommercial ? bestQuote : undefined,
      po: linkedPo,
      missingPoAction,
      documents: scopedDocs,
      completeness,
    });
  }

  // Fallback: if no ppmRegimes exist yet, surface overdue Statutory assets as PPM threads
  if (ppmCandidates.length === 0) {
    for (const asset of dataset.assets) {
      if (coveredPpmAssetIds.has(asset.id)) continue;
      const dueMs = parseDateMs(asset.nextDueDate);
      const isOverduePpm = dueMs > 0 && dueMs < todayMs;
      if (!isOverduePpm && asset.sfg20Tier !== 'Statutory') continue;

      const contractor = findMatchingContractor(dataset.contractors, undefined, asset.assignedTo);
      const linkedPo = pos.find((p) => p.assetId === asset.id && !consumedPoIds.has(p.id));
      if (linkedPo) consumedPoIds.add(linkedPo.id);
      const scopedDocs = collectDocumentsForScope(docs, {
        assetId: asset.id,
        assetCode: asset.assetCode,
        contractorId: contractor?.id,
        contractorName: contractor?.companyName || asset.assignedTo,
        po: linkedPo,
      });
      const completeness = evaluateThreadCompleteness({
        docs: scopedDocs,
        po: linkedPo,
        requiresPo: Boolean(contractor),
        requiresCert: true,
        canViewCommercial,
        todayIso,
      });
      const bld = asset.building || 'Unassigned';
      buildingsSet.add(bld);

      allThreads.push({
        id: `thread:ppm-asset:${asset.id}`,
        kind: 'ppm',
        reference: `PPM · ${asset.assetCode}`,
        title: `${asset.assetDescription} (${asset.ppmFrequency})`,
        building: bld,
        location: asset.location,
        priority: 'Statutory',
        statusLabel: isOverduePpm ? `Overdue (${asset.nextDueDate})` : `Due ${asset.nextDueDate}`,
        isCompleted: false,
        isOverduePpm,
        updatedAtMs: dueMs || Date.now(),
        asset,
        additionalAssets: [],
        contractor,
        contractorName: contractor?.companyName || asset.assignedTo || 'In-House Estates',
        contractorContract: contractor ? resolvePrimaryContractorContract(contractor, { todayIso }) : null,
        quotes: [],
        po: linkedPo,
        missingPoAction: !canViewCommercial || linkedPo || !contractor ? null : 'create_po',
        documents: scopedDocs,
        completeness,
      });
      if (allThreads.length >= 28) break;
    }
  }

  // 4. Standalone Purchase Orders not yet represented in Callout/Reactive/PPM threads
  for (const po of pos) {
    if (consumedPoIds.has(po.id)) continue;
    const asset = findMatchingAsset(dataset.assets, po.assetId, po.assetCode);
    const additionalAssets = (po.additionalAssetIds || [])
      .map((aid) => dataset.assets.find((a) => a.id === aid))
      .filter((a): a is AssetItem => Boolean(a && a.id !== asset?.id));
    const contractor = findMatchingContractor(dataset.contractors, po.contractorId, po.contractorName);
    const linkedQuotes = quotes.filter((q) => q.linkedPoId === po.id || (po.quoteId && q.id === po.quoteId));
    const scopedDocs = collectDocumentsForScope(docs, {
      po,
      assetId: asset?.id || po.assetId,
      assetCode: asset?.assetCode || po.assetCode,
      contractorId: contractor?.id || po.contractorId,
      contractorName: contractor?.companyName || po.contractorName,
      quotes: linkedQuotes,
    });
    const completeness = evaluateThreadCompleteness({
      docs: scopedDocs,
      po,
      quotes: linkedQuotes,
      requiresPo: true,
      requiresCert: true,
      canViewCommercial,
      todayIso,
    });
    const bld = po.building || asset?.building || 'Unassigned';
    buildingsSet.add(bld);

    allThreads.push({
      id: `thread:po:${po.id}`,
      kind: 'po',
      reference: po.poNumber,
      title: po.title,
      building: bld,
      location: asset?.location,
      priority: 'Routine',
      statusLabel: po.status.replace(/_/g, ' '),
      isCompleted: po.status === 'paid',
      isOverduePpm: false,
      updatedAtMs: parseDateMs(po.updatedAt || po.requestedAt),
      asset,
      additionalAssets,
      contractor,
      contractorName: contractor?.companyName || po.contractorName,
      contractorContract: contractor ? resolvePrimaryContractorContract(contractor, { todayIso }) : null,
      quotes: linkedQuotes,
      bestQuote: linkedQuotes[0],
      po,
      missingPoAction: null,
      documents: scopedDocs,
      completeness,
    });
  }

  // Sort: Actionable exceptions first (Emergency/Overdue -> Missing PO/Paperwork -> Most recent)
  const priorityScore = (t: ConnectedWorkstreamThread): number => {
    let score = 0;
    if (t.isOverduePpm) score += 120;
    if (t.priority === 'Emergency') score += 100;
    else if (t.priority === 'Urgent') score += 70;
    else if (t.priority === 'Statutory') score += 60;
    if (t.completeness.hasMissingPo) score += 45;
    if (t.completeness.hasMissingPaperwork) score += 35;
    if (t.completeness.isReadyToApprove) score += 25;
    if (!t.isCompleted) score += 20;
    return score;
  };

  allThreads.sort((a, b) => priorityScore(b) - priorityScore(a) || b.updatedAtMs - a.updatedAtMs);

  // Scope by building & search first so counts reflect active building/search scope
  const qNorm = norm(searchQuery);
  const scopedThreads = allThreads.filter((t) => {
    if (building && building !== 'ALL' && t.building !== building) return false;
    if (qNorm) {
      const hay = `${t.reference} ${t.title} ${t.building} ${t.asset?.assetCode || ''} ${t.asset?.assetDescription || ''} ${t.contractorName || ''} ${t.po?.poNumber || ''}`.toLowerCase();
      if (!hay.includes(qNorm)) return false;
    }
    return true;
  });

  const counts = {
    all: scopedThreads.length,
    missingPo: scopedThreads.filter((t) => t.completeness.hasMissingPo).length,
    missingPaperwork: scopedThreads.filter((t) => t.completeness.hasMissingPaperwork).length,
    overduePpm: scopedThreads.filter((t) => t.isOverduePpm).length,
    readyToApprove: scopedThreads.filter((t) => t.completeness.isReadyToApprove).length,
    matched3Way: scopedThreads.filter(
      (t) => t.completeness.po.state === 'ok' && t.completeness.inv.state === 'ok'
    ).length,
  };

  const filtered = scopedThreads.filter((t) => {
    if (filter === 'missing_po') return t.completeness.hasMissingPo;
    if (filter === 'missing_paperwork') return t.completeness.hasMissingPaperwork;
    if (filter === 'overdue_ppm') return t.isOverduePpm;
    if (filter === 'ready_to_approve') return t.completeness.isReadyToApprove;
    return true;
  });

  return {
    threads: filtered,
    counts,
    buildings: Array.from(buildingsSet).sort((a, b) => a.localeCompare(b)),
  };
}

/**
 * Builds the 4-column interactive Hover-to-Illuminate Visual Module Connector board:
 * Column 1: Assets & Groups
 * Column 2: PPMs & Reactives / Callouts
 * Column 3: Contractors
 * Column 4: POs & Paperwork
 */
export function buildConnectorBoardData(
  dataset: RelationalDataset,
  options: {
    building?: string;
    searchQuery?: string;
    canViewCommercial?: boolean;
    todayIso?: string;
  } = {}
): ConnectorBoardData {
  const {
    building = 'ALL',
    searchQuery = '',
    canViewCommercial = true,
    todayIso = new Date().toISOString().slice(0, 10),
  } = options;

  const todayMs = parseDateMs(`${todayIso}T00:00:00Z`) || Date.now();
  const workstream = buildConnectedWorkstreams(dataset, {
    building,
    searchQuery,
    canViewCommercial,
    todayIso,
  });

  const assetNodesMap = new Map<string, ConnectorNode>();
  const workNodesMap = new Map<string, ConnectorNode>();
  const contractorNodesMap = new Map<string, ConnectorNode>();
  const commercialNodesMap = new Map<string, ConnectorNode>();
  const edgeMap = new Map<string, ConnectorEdge>();

  const addEdge = (
    fromColumn: ConnectorColumnKey,
    fromNodeId: string,
    toColumn: ConnectorColumnKey,
    toNodeId: string,
    tone: 'default' | 'ok' | 'warning' | 'critical' = 'default'
  ) => {
    const id = `${fromNodeId}->${toNodeId}`;
    if (!edgeMap.has(id)) {
      edgeMap.set(id, { id, fromColumn, fromNodeId, toColumn, toNodeId, tone });
    }
  };

  // Seed up to 14 highest-signal threads so the 4-column SVG board stays crisp and scannable
  const activeThreads = workstream.threads.slice(0, 14);

  for (const thread of activeThreads) {
    // Column 1: Asset or Plant Group
    let assetNodeId: string | null = null;
    if (thread.asset) {
      const a = thread.asset;
      assetNodeId = `asset:${a.id}`;
      if (!assetNodesMap.has(assetNodeId)) {
        const dueMs = parseDateMs(a.nextDueDate);
        const isOverdue = dueMs > 0 && dueMs < todayMs;
        assetNodesMap.set(assetNodeId, {
          id: assetNodeId,
          column: 'assets',
          entityType: 'asset',
          entityId: a.id,
          title: a.parentGroupName || a.assetCode,
          subtitle: `${a.assetDescription}`,
          badge: a.sfg20Tier === 'Statutory' ? 'SFG20 Red' : a.assetSystem,
          statusDot: isOverdue ? 'critical' : a.sfg20Tier === 'Statutory' ? 'warning' : 'ok',
          metaLine: `${a.building}${a.location ? ` · ${a.location}` : ''}`,
          isExpiringOrOverdue: isOverdue,
          threadId: thread.id,
        });
      }
    }

    // Column 2: Work item (Callout / Reactive / PPM)
    let workNodeId: string | null = null;
    if (thread.callout || thread.reactiveJob || thread.ppmRegime || thread.kind === 'ppm') {
      const entityType: RelationalEntityType = thread.callout
        ? 'callout'
        : thread.reactiveJob
        ? 'reactive'
        : thread.ppmRegime
        ? 'ppm'
        : 'asset';
      const entityId =
        thread.callout?.id || thread.reactiveJob?.id || thread.ppmRegime?.id || thread.asset?.id || thread.id;
      workNodeId = `work:${thread.id}`;
      const isCrit = thread.priority === 'Emergency' || thread.isOverduePpm;
      const isWarn = !thread.isCompleted && (thread.priority === 'Urgent' || thread.completeness.hasMissingPaperwork);
      workNodesMap.set(workNodeId, {
        id: workNodeId,
        column: 'work',
        entityType,
        entityId,
        title: `${thread.reference} · ${thread.title.slice(0, 44)}${thread.title.length > 44 ? '…' : ''}`,
        subtitle: thread.statusLabel,
        badge: thread.kind === 'ppm' ? 'Planned PPM' : thread.kind === 'callout' ? 'Callout' : 'Reactive',
        statusDot: isCrit ? 'critical' : isWarn ? 'warning' : thread.isCompleted ? 'ok' : 'neutral',
        metaLine: thread.building,
        isExpiringOrOverdue: isCrit,
        threadId: thread.id,
      });

      if (assetNodeId) {
        addEdge(
          'assets',
          assetNodeId,
          'work',
          workNodeId,
          isCrit ? 'critical' : isWarn ? 'warning' : 'default'
        );
      }
    }

    // Column 3: Contractor
    let contractorNodeId: string | null = null;
    if (thread.contractor) {
      const c = thread.contractor;
      contractorNodeId = `contractor:${c.id}`;
      if (!contractorNodesMap.has(contractorNodeId)) {
        const contractStatus = thread.contractorContract?.computedStatus || 'Active';
        const isWarn = contractStatus === 'Expiring Soon';
        const isCrit = contractStatus === 'Expired';
        contractorNodesMap.set(contractorNodeId, {
          id: contractorNodeId,
          column: 'contractors',
          entityType: 'contractor',
          entityId: c.id,
          title: c.companyName,
          subtitle: c.tradeCategory || 'Servicing Partner',
          badge: contractStatus === 'Active' ? 'Contract Active' : contractStatus,
          statusDot: isCrit ? 'critical' : isWarn ? 'warning' : 'ok',
          metaLine: c.email || c.officePhone || 'Verified Supplier',
          isExpiringOrOverdue: isCrit || isWarn,
        });
      }
      if (workNodeId) {
        addEdge('work', workNodeId, 'contractors', contractorNodeId, 'default');
      } else if (assetNodeId) {
        addEdge('assets', assetNodeId, 'contractors', contractorNodeId, 'default');
      }
    }

    // Column 4: Purchase Orders & Key Paperwork Docs
    const sourceCol: ConnectorColumnKey | null = contractorNodeId
      ? 'contractors'
      : workNodeId
      ? 'work'
      : assetNodeId
      ? 'assets'
      : null;
    const sourceId = contractorNodeId || workNodeId || assetNodeId;

    if (canViewCommercial && thread.po) {
      const po = thread.po;
      const poNodeId = `po:${po.id}`;
      if (!commercialNodesMap.has(poNodeId)) {
        const splitCount = po.assetCostAllocations?.length || (po.additionalAssetIds?.length ? po.additionalAssetIds.length + 1 : 1);
        commercialNodesMap.set(poNodeId, {
          id: poNodeId,
          column: 'commercial',
          entityType: 'po',
          entityId: po.id,
          title: `${po.poNumber} · ${formatGbpCompact(po.grossAmount)}`,
          subtitle: po.title,
          badge: splitCount > 1 ? `PO · ${splitCount}-Asset Split` : `PO · ${po.status.replace(/_/g, ' ')}`,
          statusDot:
            thread.completeness.inv.state === 'warning'
              ? 'warning'
              : po.status === 'paid' || po.status === 'approved' || po.status === 'issued'
              ? 'ok'
              : 'neutral',
          metaLine: thread.completeness.inv.detail,
          amountGbp: po.grossAmount,
          threadId: thread.id,
        });
      }
      if (sourceCol && sourceId) {
        addEdge(
          sourceCol,
          sourceId,
          'commercial',
          poNodeId,
          thread.completeness.inv.state === 'warning' ? 'warning' : 'ok'
        );
      }
    }

    // Also include RAMS & Certificate docs in Column 4
    const keyDocs = [thread.completeness.rams.doc, thread.completeness.cert.doc].filter(
      (d): d is ComplianceDocument => Boolean(d)
    );
    for (const doc of keyDocs) {
      const docNodeId = `doc:${doc.id}`;
      if (!commercialNodesMap.has(docNodeId)) {
        const exp = evaluateDocumentExpiry(doc, todayMs);
        commercialNodesMap.set(docNodeId, {
          id: docNodeId,
          column: 'commercial',
          entityType: 'document',
          entityId: doc.id,
          title: doc.title,
          subtitle: doc.fileName,
          badge: doc.category === 'rams' ? 'RAMS PDF' : 'Certificate',
          statusDot: exp.isExpired ? 'critical' : exp.isExpiringSoon ? 'warning' : 'ok',
          metaLine: exp.isExpired
            ? `Expired ${doc.expiryDate}`
            : exp.isExpiringSoon
            ? `Expiring in ${exp.daysUntil}d`
            : doc.verifiedAt
            ? 'Verified'
            : 'On File',
          isExpiringOrOverdue: exp.isExpired || exp.isExpiringSoon,
          threadId: thread.id,
        });
      }
      if (sourceCol && sourceId) {
        const docNode = commercialNodesMap.get(docNodeId)!;
        addEdge(
          sourceCol,
          sourceId,
          'commercial',
          docNodeId,
          docNode.statusDot === 'critical'
            ? 'critical'
            : docNode.statusDot === 'warning'
            ? 'warning'
            : 'ok'
        );
      }
    }
  }

  // Ensure building assets with contractors still populate cleanly even when thread count is small
  if (assetNodesMap.size < 4) {
    for (const a of dataset.assets) {
      if (building !== 'ALL' && a.building !== building) continue;
      const nodeId = `asset:${a.id}`;
      if (assetNodesMap.has(nodeId)) continue;
      assetNodesMap.set(nodeId, {
        id: nodeId,
        column: 'assets',
        entityType: 'asset',
        entityId: a.id,
        title: a.parentGroupName || a.assetCode,
        subtitle: a.assetDescription,
        badge: a.sfg20Tier === 'Statutory' ? 'SFG20 Red' : a.assetSystem,
        statusDot: 'ok',
        metaLine: `${a.building}${a.location ? ` · ${a.location}` : ''}`,
      });
      const matchedCon = dataset.contractors.find((c) =>
        doesAssetMatchContractor(a.assignedTo, c.companyName)
      );
      if (matchedCon) {
        const cId = `contractor:${matchedCon.id}`;
        if (!contractorNodesMap.has(cId)) {
          contractorNodesMap.set(cId, {
            id: cId,
            column: 'contractors',
            entityType: 'contractor',
            entityId: matchedCon.id,
            title: matchedCon.companyName,
            subtitle: matchedCon.tradeCategory || 'Servicing Partner',
            badge: 'Contract Active',
            statusDot: 'ok',
          });
        }
        addEdge('assets', nodeId, 'contractors', cId, 'default');
      }
      if (assetNodesMap.size >= 6) break;
    }
  }

  return {
    columns: {
      assets: Array.from(assetNodesMap.values()).slice(0, 10),
      work: Array.from(workNodesMap.values()).slice(0, 10),
      contractors: Array.from(contractorNodesMap.values()).slice(0, 8),
      commercial: Array.from(commercialNodesMap.values()).slice(0, 10),
    },
    edges: Array.from(edgeMap.values()),
    buildings: workstream.buildings,
  };
}

/**
 * Bidirectional graph traversal from any focused node on the 4-column Connector Board:
 * walks BOTH upstream (left) and downstream (right) without jumping sideways through hubs.
 */
export function getConnectorHighlightSet(
  board: ConnectorBoardData,
  focusedNodeId: string | null
): ConnectorHighlightResult {
  if (!focusedNodeId) {
    return { nodeIds: new Set(), edgeIds: new Set(), summary: null };
  }

  const allNodes = new Map<string, ConnectorNode>();
  for (const col of Object.values(board.columns)) {
    for (const node of col) allNodes.set(node.id, node);
  }
  const focusNode = allNodes.get(focusedNodeId);
  if (!focusNode) {
    return { nodeIds: new Set(), edgeIds: new Set(), summary: null };
  }

  const highlightedNodes = new Set<string>([focusedNodeId]);
  const highlightedEdges = new Set<string>();

  // Walk downstream (left -> right)
  const downQueue = [focusedNodeId];
  const downVisited = new Set<string>([focusedNodeId]);
  while (downQueue.length > 0) {
    const cur = downQueue.shift()!;
    for (const edge of board.edges) {
      if (edge.fromNodeId === cur) {
        highlightedEdges.add(edge.id);
        highlightedNodes.add(edge.toNodeId);
        if (!downVisited.has(edge.toNodeId)) {
          downVisited.add(edge.toNodeId);
          downQueue.push(edge.toNodeId);
        }
      }
    }
  }

  // Walk upstream (right -> left)
  const upQueue = [focusedNodeId];
  const upVisited = new Set<string>([focusedNodeId]);
  while (upQueue.length > 0) {
    const cur = upQueue.shift()!;
    for (const edge of board.edges) {
      if (edge.toNodeId === cur) {
        highlightedEdges.add(edge.id);
        highlightedNodes.add(edge.fromNodeId);
        if (!upVisited.has(edge.fromNodeId)) {
          upVisited.add(edge.fromNodeId);
          upQueue.push(edge.fromNodeId);
        }
      }
    }
  }

  let assetCount = 0;
  let workCount = 0;
  let contractorCount = 0;
  let poCommittedGbp = 0;
  let expiringOrMissingCount = 0;
  let linkedAssetId: string | undefined;
  let linkedThreadId: string | undefined = focusNode.threadId;

  for (const nid of highlightedNodes) {
    const n = allNodes.get(nid);
    if (!n) continue;
    if (n.column === 'assets') {
      assetCount += 1;
      if (!linkedAssetId) linkedAssetId = n.entityId;
    } else if (n.column === 'work') {
      workCount += 1;
      if (!linkedThreadId && n.threadId) linkedThreadId = n.threadId;
    } else if (n.column === 'contractors') {
      contractorCount += 1;
    } else if (n.column === 'commercial' && typeof n.amountGbp === 'number') {
      poCommittedGbp += n.amountGbp;
    }
    if (n.isExpiringOrOverdue) expiringOrMissingCount += 1;
  }

  return {
    nodeIds: highlightedNodes,
    edgeIds: highlightedEdges,
    summary: {
      focusTitle: focusNode.title,
      focusEntityType: focusNode.entityType,
      focusEntityId: focusNode.entityId,
      assetCount,
      workCount,
      contractorCount,
      poCommittedGbp,
      expiringOrMissingCount,
      linkedAssetId,
      linkedThreadId,
    },
  };
}

/**
 * Builds rich, RBAC-safe Hover-Peek Card content for any <EntityChip /> across the entire CAFM platform.
 */
export function buildEntityPeekSummary(
  type: RelationalEntityType,
  id: string,
  dataset: RelationalDataset,
  canViewCommercial = true,
  todayIso = new Date().toISOString().slice(0, 10)
): EntityPeekSummary | null {
  const todayMs = parseDateMs(`${todayIso}T00:00:00Z`) || Date.now();
  const docs = dataset.documents || [];

  if (type === 'asset') {
    const asset = dataset.assets.find((a) => a.id === id);
    if (!asset) return null;
    const dueMs = parseDateMs(asset.nextDueDate);
    const isOverdue = dueMs > 0 && dueMs < todayMs;
    const linkedPos = canViewCommercial
      ? dataset.purchaseOrders.filter(
          (p) =>
            !p.voidedAt &&
            !p.archivedAt &&
            (p.assetId === asset.id || p.additionalAssetIds?.includes(asset.id))
        )
      : [];
    const totalSpend = linkedPos.reduce((acc, p) => acc + (p.grossAmount || 0), 0);
    const openJobs =
      dataset.callouts.filter((c) => c.assetId === asset.id && !c.isResolved).length +
      dataset.reactiveJobs.filter((j) => j.assetId === asset.id && j.status !== 'completed').length;

    const metrics: EntityPeekMetric[] = [
      { label: 'Building', value: asset.building || 'Unassigned' },
      {
        label: 'Next PPM',
        value: asset.nextDueDate || 'Not scheduled',
        tone: isOverdue ? 'critical' : 'ok',
      },
      {
        label: 'Open Jobs',
        value: `${openJobs}`,
        tone: openJobs > 0 ? 'warning' : 'ok',
      },
    ];
    if (canViewCommercial) {
      metrics.push({
        label: 'PO Spend',
        value: totalSpend > 0 ? formatGbpCompact(totalSpend) : '£0',
      });
    } else {
      metrics.push({ label: 'SFG20 Tier', value: asset.sfg20Tier });
    }

    return {
      type,
      id,
      typeLabel: asset.sfg20Tier === 'Statutory' ? 'Asset · SFG20 Red' : 'Asset',
      title: `${asset.assetCode} · ${asset.assetDescription}`,
      subtitle: `${asset.assetSystem}${asset.location ? ` · ${asset.location}` : ''}`,
      statusLabel: isOverdue ? 'PPM Overdue' : asset.assetStatus || 'Active',
      statusTone: isOverdue ? 'critical' : 'ok',
      metrics,
      footerHint: 'Click to open Asset Passport & 360° lifecycle',
    };
  }

  if (type === 'contractor') {
    const contractor = dataset.contractors.find((c) => c.id === id);
    if (!contractor) return null;
    const contract = resolvePrimaryContractorContract(contractor, { todayIso });
    const activeCallouts = dataset.callouts.filter(
      (c) => (c.contractorId === contractor.id || norm(c.contractorName) === norm(contractor.companyName)) && !c.isResolved
    ).length;
    const linkedPos = canViewCommercial
      ? dataset.purchaseOrders.filter(
          (p) =>
            !p.voidedAt &&
            !p.archivedAt &&
            (p.contractorId === contractor.id || norm(p.contractorName) === norm(contractor.companyName))
        )
      : [];
    const totalPoSpend = linkedPos.reduce((acc, p) => acc + (p.grossAmount || 0), 0);

    const status = contract?.computedStatus || 'Active';
    const statusTone: 'ok' | 'warning' | 'critical' =
      status === 'Expired' ? 'critical' : status === 'Expiring Soon' ? 'warning' : 'ok';

    const metrics: EntityPeekMetric[] = [
      { label: 'Contract', value: status, tone: statusTone },
      { label: 'Open Callouts', value: `${activeCallouts}`, tone: activeCallouts > 0 ? 'warning' : 'ok' },
      { label: 'Trade', value: contractor.tradeCategory || 'General' },
    ];
    if (canViewCommercial) {
      metrics.push({ label: 'PO Spend', value: formatGbpCompact(totalPoSpend) });
    }

    return {
      type,
      id,
      typeLabel: 'Contractor & Supplier',
      title: contractor.companyName,
      subtitle: contractor.email || contractor.officePhone || contractor.emergencyPhone,
      statusLabel: status,
      statusTone,
      metrics,
      footerHint: 'Click to open Contractor Profile, Contracts & History',
    };
  }

  if (type === 'po') {
    if (!canViewCommercial) return null;
    const po = dataset.purchaseOrders.find((p) => p.id === id);
    if (!po) return null;
    const completeness = computeEntityCompleteness('po', po.id, dataset, true, todayIso);
    const splitCount = po.assetCostAllocations?.length || (po.additionalAssetIds?.length ? po.additionalAssetIds.length + 1 : 1);
    return {
      type,
      id,
      typeLabel: splitCount > 1 ? `Purchase Order · ${splitCount}-Asset Split` : 'Purchase Order',
      title: `${po.poNumber} · ${po.title}`,
      subtitle: po.contractorName,
      statusLabel: po.status.replace(/_/g, ' '),
      statusTone:
        po.status === 'rejected' || po.status === 'cancelled'
          ? 'critical'
          : po.status === 'pending_approval' || completeness.inv.state === 'warning'
          ? 'warning'
          : 'ok',
      metrics: [
        { label: 'Total (Inc VAT)', value: formatGbpCompact(po.grossAmount) },
        { label: '3-Way Match', value: completeness.inv.state === 'ok' ? 'Matched' : completeness.inv.state === 'warning' ? 'Variance' : 'Pending', tone: completeness.inv.state === 'ok' ? 'ok' : 'warning' },
        { label: 'Cost Code', value: po.costCodeLabel || 'Unassigned' },
        { label: 'Building', value: po.building || 'Estate-wide' },
      ],
      completeness,
      footerHint: 'Click to inspect PO, Quote snapshot & multi-asset split',
    };
  }

  if (type === 'callout') {
    const callout = dataset.callouts.find((c) => c.id === id);
    if (!callout) return null;
    const completeness = computeEntityCompleteness('callout', callout.id, dataset, canViewCommercial, todayIso);
    return {
      type,
      id,
      typeLabel: `Contractor Callout · ${callout.priority}`,
      title: `${callout.referenceNumber} · ${callout.assetCode || callout.building}`,
      subtitle: callout.defectDescription,
      statusLabel: callout.isResolved ? 'Resolved' : callout.status || 'Open',
      statusTone:
        callout.priority === 'Emergency' && !callout.isResolved
          ? 'critical'
          : !callout.isResolved
          ? 'warning'
          : 'ok',
      metrics: [
        { label: 'Contractor', value: callout.contractorName || 'Unassigned' },
        { label: 'Building', value: callout.building || 'Unassigned' },
      ],
      completeness,
      footerHint: 'Click to open Callout drawer & linked paperwork',
    };
  }

  if (type === 'reactive') {
    const job = dataset.reactiveJobs.find((j) => j.id === id);
    if (!job) return null;
    const completeness = computeEntityCompleteness('reactive', job.id, dataset, canViewCommercial, todayIso);
    return {
      type,
      id,
      typeLabel: `Reactive Breakdown · ${job.urgency}`,
      title: `${job.referenceNumber} · ${job.category}`,
      subtitle: job.description,
      statusLabel: job.status === 'completed' ? 'Completed' : job.isPaused ? 'On Hold' : job.status,
      statusTone:
        job.urgency === 'Emergency' && job.status !== 'completed'
          ? 'critical'
          : job.status === 'completed'
          ? 'ok'
          : 'warning',
      metrics: [
        { label: 'Site', value: job.site },
        { label: 'Assignee', value: job.assignedEngineerName || 'Unassigned', tone: job.assignedEngineerName ? 'ok' : 'warning' },
      ],
      completeness,
      footerHint: 'Click to open Reactive Breakdown drawer',
    };
  }

  if (type === 'ppm') {
    const regime = dataset.ppmRegimes.find((r) => r.id === id);
    if (!regime) return null;
    const asset = findMatchingAsset(dataset.assets, regime.assetId);
    const dueMs = parseDateMs(regime.nextDueDate);
    const isOverdue = dueMs > 0 && dueMs < todayMs;
    const completeness = computeEntityCompleteness('ppm', regime.id, dataset, canViewCommercial, todayIso);
    return {
      type,
      id,
      typeLabel: `PPM Regime · ${regime.frequency}`,
      title: regime.regimeName,
      subtitle: asset?.assetCode || asset?.assetDescription,
      statusLabel: isOverdue ? 'Overdue' : 'Scheduled',
      statusTone: isOverdue ? 'critical' : 'ok',
      metrics: [
        { label: 'Next Due', value: regime.nextDueDate || 'TBD', tone: isOverdue ? 'critical' : 'ok' },
        { label: 'Assigned To', value: regime.assignedTo || 'In-House' },
      ],
      completeness,
      footerHint: 'Click to open PPM Schedule & SFG20 checklist',
    };
  }

  if (type === 'quote') {
    if (!canViewCommercial) return null;
    const quote = (dataset.quotes || []).find((q) => q.id === id);
    if (!quote) return null;
    return {
      type,
      id,
      typeLabel: `Contractor Quote · v${quote.version}`,
      title: `${quote.quoteNumber} · ${quote.title}`,
      subtitle: quote.contractorName,
      statusLabel: quote.status.replace(/_/g, ' '),
      statusTone:
        quote.status === 'approved' || quote.status === 'converted_to_po'
          ? 'ok'
          : quote.status === 'rejected'
          ? 'critical'
          : 'warning',
      metrics: [
        { label: 'Total (Inc VAT)', value: formatGbpCompact(quote.grossAmount) },
        { label: 'Lead Time', value: quote.leadTime || 'Standard' },
        { label: 'Valid Until', value: quote.validUntil || '—' },
        { label: 'RAMS', value: quote.ramsFileName || quote.ramsDocumentId ? 'Attached' : 'Missing', tone: quote.ramsFileName || quote.ramsDocumentId ? 'ok' : 'warning' },
      ],
      footerHint: 'Click to open Side-by-Side Quote Comparison',
    };
  }

  if (type === 'document') {
    const doc = docs.find((d) => d.id === id);
    if (!doc) return null;
    const exp = evaluateDocumentExpiry(doc, todayMs);
    return {
      type,
      id,
      typeLabel: `Paperwork · ${doc.category.replace(/_/g, ' ')}`,
      title: doc.title,
      subtitle: doc.fileName,
      statusLabel: exp.isExpired
        ? 'Expired'
        : exp.isExpiringSoon
        ? `Expiring in ${exp.daysUntil}d`
        : doc.verifiedAt
        ? 'Verified'
        : 'On File',
      statusTone: exp.isExpired ? 'critical' : exp.isExpiringSoon ? 'warning' : 'ok',
      metrics: [
        { label: 'Expiry', value: doc.expiryDate || 'No expiry', tone: exp.isExpired ? 'critical' : exp.isExpiringSoon ? 'warning' : 'ok' },
        { label: 'Uploaded By', value: doc.uploadedBy || 'Team' },
      ],
      footerHint: 'Click to open in Certificate & Paperwork Vault',
    };
  }

  return null;
}
