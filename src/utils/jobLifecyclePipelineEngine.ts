import type {
  AssetItem,
  CalloutRecord,
  ComplianceDocument,
  ContractorQuote,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  PermitToWorkRecord,
  PersonalJob,
  PurchaseOrderRecord,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import { computeFireWatchState } from './permitToWorkEngine';

export type PipelineStageNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type PipelineStageVisualState =
  | 'completed'
  | 'active'
  | 'warning'
  | 'blocked'
  | 'pending'
  | 'skipped_inhouse';

export interface PipelineStageNode {
  stage: PipelineStageNumber;
  shortLabel: string;
  label: string;
  sublabel: string;
  state: PipelineStageVisualState;
  badgeText?: string;
}

export type PipelineNextActionKind =
  | 'resolve_block'
  | 'view_ptw'
  | 'approve_quote'
  | 'approve_po'
  | 'raise_po'
  | 'sign_off_cert'
  | 'review_invoice'
  | 'assign_triage'
  | 'inspect_job';

export interface PipelineNextAction {
  kind: PipelineNextActionKind;
  label: string;
  tone: 'danger' | 'amber' | 'emerald' | 'primary' | 'neutral';
}

export interface PipelinePaperworkSummary {
  ramsLabel: string;
  ramsState: 'ok' | 'warn' | 'bad' | 'na';
  ptwLabel: string;
  ptwState: 'ok' | 'warn' | 'bad' | 'na';
  certLabel: string;
  certState: 'ok' | 'warn' | 'na';
  poLabel: string;
  poState: 'ok' | 'warn' | 'bad' | 'na';
}

export interface UnifiedPipelineJobRow {
  id: string;
  sourceKind: 'reactive' | 'callout' | 'personal' | 'visit_only';
  reference: string;
  title: string;
  building: string;
  location: string;
  urgency: 'Critical' | 'High' | 'Medium' | 'Low';
  ownershipType: 'in_house' | 'contractor';
  ownerLabel: string;
  ownerSubLabel: string;
  isCompleted: boolean;
  hasException: boolean;
  exceptionSummary: string | null;
  currentStage: PipelineStageNumber;
  currentStageCaption: string;
  stages: PipelineStageNode[];
  paperwork: PipelinePaperworkSummary;
  valueGbp: number;
  hasCommercialValue: boolean;
  nextAction: PipelineNextAction;
  updatedAt: string;
  // Live linked domain objects for 1-click drill-through
  reactiveJob: ReactiveBreakdownJob | null;
  callout: CalloutRecord | null;
  personalJob: PersonalJob | null;
  asset: AssetItem | null;
  assetCode: string | null;
  contractor: ContractorSupplier | null;
  quotes: ContractorQuote[];
  primaryQuote: ContractorQuote | null;
  purchaseOrder: PurchaseOrderRecord | null;
  permit: PermitToWorkRecord | null;
  siteVisit: ContractorSiteVisitRecord | null;
  documents: ComplianceDocument[];
}

export interface JobLifecyclePipelineSnapshot {
  rows: UnifiedPipelineJobRow[];
  counts: {
    all: number;
    inHouse: number;
    contractor: number;
    exceptions: number;
    completed: number;
    byStage: Record<PipelineStageNumber, number>;
  };
  totalValueGbp: number;
}

export const PIPELINE_STAGE_DEFINITIONS: {
  stage: PipelineStageNumber;
  shortLabel: string;
  title: string;
}[] = [
  { stage: 1, shortLabel: 'Reported', title: 'Reported (QR)' },
  { stage: 2, shortLabel: 'Triage', title: 'In-House Triage' },
  { stage: 3, shortLabel: 'Quotes', title: 'Quotes Compared' },
  { stage: 4, shortLabel: 'PO', title: 'PO Approved' },
  { stage: 5, shortLabel: 'Gate & PTW', title: 'Gate & PTW' },
  { stage: 6, shortLabel: 'Cert & Vault', title: 'Cert & Vault' },
  { stage: 7, shortLabel: 'Invoiced', title: 'Invoiced & Paid' },
];

function norm(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function formatHmOrDate(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const now = new Date();
  const sameDay =
    dt.getUTCFullYear() === now.getUTCFullYear() &&
    dt.getUTCMonth() === now.getUTCMonth() &&
    dt.getUTCDate() === now.getUTCDate();
  if (sameDay) {
    return dt.toISOString().slice(11, 16);
  }
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
}

function formatCompactGbp(value: number): string {
  return `£${Math.round(value).toLocaleString('en-GB')}`;
}

function normalizeUrgency(raw?: string): 'Critical' | 'High' | 'Medium' | 'Low' {
  const s = norm(raw);
  if (s.includes('emergency') || s.includes('critical') || s.includes('p1')) return 'Critical';
  if (s.includes('urgent') || s.includes('high') || s.includes('p2')) return 'High';
  if (s.includes('low') || s.includes('p4')) return 'Low';
  return 'Medium';
}

function matchesContractor(
  aId?: string,
  aName?: string,
  bId?: string,
  bName?: string
): boolean {
  if (aId && bId && aId === bId) return true;
  const an = norm(aName);
  const bn = norm(bName);
  return Boolean(an && bn && (an === bn || an.includes(bn) || bn.includes(an)));
}

function isCertificateDoc(doc: ComplianceDocument): boolean {
  const cat = norm(doc.category);
  const title = norm(doc.title);
  return (
    cat.includes('cert') ||
    cat.includes('gas') ||
    cat.includes('eicr') ||
    cat.includes('loler') ||
    cat.includes('fire') ||
    cat.includes('legionella') ||
    cat.includes('f_gas') ||
    cat.includes('inspection') ||
    cat.includes('service') ||
    title.includes('cert') ||
    title.includes('cp12') ||
    title.includes('cp15') ||
    title.includes('eicr') ||
    title.includes('loler') ||
    title.includes('report')
  );
}

function isRamsDoc(doc: ComplianceDocument): boolean {
  const cat = norm(doc.category);
  const title = norm(doc.title);
  return (
    cat.includes('rams') ||
    cat.includes('risk') ||
    cat.includes('method') ||
    title.includes('rams') ||
    title.includes('method statement') ||
    title.includes('risk assessment')
  );
}

/**
 * Joins all live Estates CAFM collections (Reactive Jobs, Contractor Call-Outs, In-House Personal Jobs,
 * Quotes, Purchase Orders, Permits-to-Work, Reception Sign-In Gate Visits, Vault Documents, Assets & Contractors)
 * into one unified, deduplicated 7-stage end-to-end visual job lifecycle pipeline.
 */
export function buildJobLifecyclePipeline(input: {
  reactiveJobs: ReactiveBreakdownJob[];
  callouts: CalloutRecord[];
  personalJobs?: PersonalJob[];
  quotes: ContractorQuote[];
  purchaseOrders: PurchaseOrderRecord[];
  permitsToWork: PermitToWorkRecord[];
  siteVisits: ContractorSiteVisitRecord[];
  documents: ComplianceDocument[];
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  now?: Date;
}): JobLifecyclePipelineSnapshot {
  const now = input.now || new Date();
  const assetById = new Map(input.assets.map((a) => [a.id, a]));
  const assetByCode = new Map(input.assets.map((a) => [norm(a.assetCode), a]));
  const contractorById = new Map(input.contractors.map((c) => [c.id, c]));
  const contractorByName = new Map(input.contractors.map((c) => [norm(c.companyName), c]));

  const resolveAsset = (assetId?: string, assetCode?: string): AssetItem | null => {
    if (assetId && assetById.has(assetId)) return assetById.get(assetId) || null;
    if (assetCode && assetByCode.has(norm(assetCode))) return assetByCode.get(norm(assetCode)) || null;
    return null;
  };

  const resolveContractor = (contractorId?: string, contractorName?: string): ContractorSupplier | null => {
    if (contractorId && contractorById.has(contractorId)) return contractorById.get(contractorId) || null;
    if (contractorName && contractorByName.has(norm(contractorName))) {
      return contractorByName.get(norm(contractorName)) || null;
    }
    return null;
  };

  const consumedCalloutIds = new Set<string>();
  const consumedVisitIds = new Set<string>();
  const consumedPermitIds = new Set<string>();

  const buildRow = (params: {
    id: string;
    sourceKind: UnifiedPipelineJobRow['sourceKind'];
    reference: string;
    title: string;
    building: string;
    location: string;
    urgency: 'Critical' | 'High' | 'Medium' | 'Low';
    reportedAt: string;
    updatedAt: string;
    reactiveJob: ReactiveBreakdownJob | null;
    callout: CalloutRecord | null;
    personalJob: PersonalJob | null;
    asset: AssetItem | null;
    assetCode: string | null;
    contractor: ContractorSupplier | null;
    contractorNameFallback?: string;
    engineerNameFallback?: string;
    linkedQuotes: ContractorQuote[];
    linkedPo: PurchaseOrderRecord | null;
    linkedPermit: PermitToWorkRecord | null;
    linkedVisit: ContractorSiteVisitRecord | null;
    linkedDocs: ComplianceDocument[];
    isJobStartedOrAssigned: boolean;
    isJobInProgress: boolean;
    isJobCompleted: boolean;
    triageAt?: string;
    completedAt?: string;
  }): UnifiedPipelineJobRow => {
    const activeQuotes = params.linkedQuotes.filter(
      (q) => q.status !== 'superseded' && q.status !== 'rejected'
    );
    const primaryQuote =
      activeQuotes.find((q) => q.status === 'approved' || q.status === 'converted_to_po') ||
      activeQuotes[0] ||
      null;
    const po = params.linkedPo;
    const permit = params.linkedPermit;
    const visit = params.linkedVisit;

    const isContractorJob = Boolean(
      params.contractor ||
        params.contractorNameFallback ||
        params.callout?.assignmentType === 'contractor' ||
        activeQuotes.length > 0 ||
        po ||
        permit ||
        visit
    );
    const ownershipType: 'in_house' | 'contractor' = isContractorJob ? 'contractor' : 'in_house';

    const ownerLabel = isContractorJob
      ? `${params.contractor?.companyName || params.contractorNameFallback || po?.contractorName || visit?.contractorName || 'Contractor'} (Contr.)`
      : `${params.engineerNameFallback || 'Unassigned'} (In-House)`;
    const ownerSubLabel = isContractorJob
      ? visit?.engineerName || permit?.engineerName || params.contractor?.tradeCategory || 'Approved Contractor'
      : params.engineerNameFallback
      ? 'In-House Engineer'
      : 'Awaiting Triage';

    const poGross = po ? Math.max(0, Number(po.grossAmount ?? po.netAmount ?? 0) || 0) : 0;
    const quoteGross = primaryQuote
      ? Math.max(0, Number(primaryQuote.grossAmount ?? primaryQuote.netAmount ?? 0) || 0)
      : 0;
    const valueGbp = poGross > 0 ? poGross : quoteGross;
    const hasCommercialValue = valueGbp > 0;

    // Evaluate fire watch & gate blocks
    const fwState = permit ? computeFireWatchState(permit, now) : null;
    const isGateBlocked = Boolean(
      visit?.gateStatus === 'blocked' ||
        permit?.status === 'suspended' ||
        permit?.status === 'expired'
    );
    const gateBlockedReason =
      visit?.gateStatus === 'blocked'
        ? visit.pliStatusLabel
          ? `Blocked at Gate: ${visit.pliStatusLabel}`
          : visit.blockedReasons[0] || 'Blocked at Gate: Compliance Fail'
        : permit?.status === 'suspended'
        ? `Permit Suspended${permit.suspendedReason ? `: ${permit.suspendedReason}` : ''}`
        : permit?.status === 'expired'
        ? 'Permit Expired — Renewal Required'
        : null;

    const hasCertDoc = params.linkedDocs.some(isCertificateDoc);
    const hasRamsDoc = Boolean(
      visit?.ramsCheckPassed ||
        params.linkedDocs.some(isRamsDoc) ||
        activeQuotes.some((q) => Boolean(q.ramsDocumentId))
    );

    // ---- STAGE 1: Reported (QR) ----
    const stage1: PipelineStageNode = {
      stage: 1,
      shortLabel: 'Reported',
      label: 'Reported (QR)',
      sublabel: params.reportedAt ? `Completed · ${formatHmOrDate(params.reportedAt)}` : 'Logged',
      state: 'completed',
    };

    // ---- STAGE 2: In-House Triage ----
    const stage2Done = Boolean(
      params.isJobStartedOrAssigned ||
        isContractorJob ||
        params.isJobCompleted
    );
    const stage2: PipelineStageNode = {
      stage: 2,
      shortLabel: 'Triage',
      label: 'In-House Triage',
      sublabel: stage2Done
        ? `Completed${params.triageAt ? ` · ${formatHmOrDate(params.triageAt)}` : ''}`
        : 'Awaiting Triage',
      state: stage2Done ? 'completed' : 'active',
    };

    // ---- STAGE 3: Quotes Compared ----
    let stage3: PipelineStageNode;
    if (!isContractorJob) {
      stage3 = {
        stage: 3,
        shortLabel: 'Quotes',
        label: 'In-House Direct',
        sublabel: 'No quote needed',
        state: stage2Done ? 'skipped_inhouse' : 'pending',
      };
    } else if (
      po ||
      activeQuotes.some((q) => q.status === 'approved' || q.status === 'converted_to_po')
    ) {
      const qCount = activeQuotes.length;
      stage3 = {
        stage: 3,
        shortLabel: 'Quotes',
        label: qCount > 1 ? `${qCount} Quotes Compared` : primaryQuote ? `${primaryQuote.quoteNumber} Approved` : 'Contractor Scope Set',
        sublabel: primaryQuote?.updatedAt || primaryQuote?.submittedAt
          ? `Completed · ${formatHmOrDate(primaryQuote.updatedAt || primaryQuote.submittedAt)}`
          : 'Completed',
        state: 'completed',
      };
    } else if (activeQuotes.length > 0) {
      stage3 = {
        stage: 3,
        shortLabel: 'Quotes',
        label: `${activeQuotes.length} ${activeQuotes.length === 1 ? 'Quote' : 'Quotes'} Received`,
        sublabel: 'Awaiting approval',
        state: 'active',
        badgeText: `${activeQuotes.length} ${activeQuotes.length === 1 ? 'Quote' : 'Quotes'} Ready`,
      };
    } else if (visit || permit || params.isJobCompleted) {
      stage3 = {
        stage: 3,
        shortLabel: 'Quotes',
        label: 'Direct Call-Out',
        sublabel: 'Contract rate',
        state: 'completed',
      };
    } else {
      stage3 = {
        stage: 3,
        shortLabel: 'Quotes',
        label: 'Awaiting Quotes',
        sublabel: 'Pending RFQ',
        state: stage2Done ? 'active' : 'pending',
      };
    }

    // ---- STAGE 4: PO Approved (£) ----
    let stage4: PipelineStageNode;
    const poApprovedOrBeyond = Boolean(
      po && (po.status === 'approved' || po.status === 'issued' || po.status === 'invoiced' || po.status === 'paid')
    );
    if (!isContractorJob) {
      stage4 = {
        stage: 4,
        shortLabel: 'PO',
        label: 'In-House Costing',
        sublabel: 'No PO required',
        state: stage2Done ? 'skipped_inhouse' : 'pending',
      };
    } else if (poApprovedOrBeyond && po) {
      stage4 = {
        stage: 4,
        shortLabel: 'PO',
        label: `${po.poNumber} Approved (${formatCompactGbp(poGross)})`,
        sublabel: po.approvedAt ? `Approved · ${formatHmOrDate(po.approvedAt)}` : `Approved · ${po.status}`,
        state: 'completed',
      };
    } else if (po && po.status === 'rejected') {
      stage4 = {
        stage: 4,
        shortLabel: 'PO',
        label: `${po.poNumber} Rejected`,
        sublabel: 'Revision required',
        state: 'blocked',
        badgeText: 'PO Rejected',
      };
    } else if (po) {
      stage4 = {
        stage: 4,
        shortLabel: 'PO',
        label: `${po.poNumber} (${formatCompactGbp(poGross)})`,
        sublabel: 'Awaiting PO approval',
        state: 'warning',
        badgeText: 'PO Pending Approval',
      };
    } else if (stage3.state === 'completed' && !params.isJobCompleted) {
      stage4 = {
        stage: 4,
        shortLabel: 'PO',
        label: 'PO Not Raised',
        sublabel: 'Raise Purchase Order',
        state: 'active',
        badgeText: 'Raise PO',
      };
    } else if (stage3.state === 'completed' && params.isJobCompleted) {
      stage4 = {
        stage: 4,
        shortLabel: 'PO',
        label: 'No PO Linked',
        sublabel: 'Commercial gap',
        state: 'warning',
        badgeText: 'No PO Linked',
      };
    } else {
      stage4 = {
        stage: 4,
        shortLabel: 'PO',
        label: 'PO Approval',
        sublabel: 'Pending',
        state: 'pending',
      };
    }

    // ---- STAGE 5: Gate & PTW / On-Site Execution ----
    let stage5: PipelineStageNode;
    if (isGateBlocked) {
      stage5 = {
        stage: 5,
        shortLabel: 'Gate & PTW',
        label: 'Gate & PTW Blocked',
        sublabel: gateBlockedReason || 'Blocked at Gate',
        state: 'blocked',
        badgeText: gateBlockedReason || 'Blocked at Gate',
      };
    } else if (fwState?.isActive && permit) {
      stage5 = {
        stage: 5,
        shortLabel: 'Gate & PTW',
        label: `Gate & ${permit.permitType === 'hot_works' ? 'Hot Works PTW' : 'Active PTW'}`,
        sublabel: `${fwState.remainingFormatted} Fire Watch`,
        state: 'warning',
        badgeText: `${fwState.remainingFormatted} Fire Watch`,
      };
    } else if (
      permit?.status === 'active' ||
      visit?.gateStatus === 'on_site' ||
      params.isJobInProgress
    ) {
      stage5 = {
        stage: 5,
        shortLabel: 'Gate & PTW',
        label: permit ? `${permit.permitNumber} Active` : visit ? `On Site (${visit.badgeCode})` : 'In-House Working',
        sublabel: visit ? `Signed In · ${formatHmOrDate(visit.signedInAt)}` : 'Work in progress',
        state: 'active',
        badgeText: permit ? 'PTW Active' : visit ? 'On Site Now' : 'In Progress',
      };
    } else if (
      permit?.status === 'closed' ||
      visit?.gateStatus === 'signed_out' ||
      params.isJobCompleted
    ) {
      stage5 = {
        stage: 5,
        shortLabel: 'Gate & PTW',
        label: permit ? `${permit.permitNumber} Closed` : visit ? `Signed Out (${visit.badgeCode})` : 'Work Completed',
        sublabel: params.completedAt
          ? `Completed · ${formatHmOrDate(params.completedAt)}`
          : visit?.signedOutAt
          ? `Signed Out · ${formatHmOrDate(visit.signedOutAt)}`
          : 'Completed',
        state: 'completed',
      };
    } else {
      stage5 = {
        stage: 5,
        shortLabel: 'Gate & PTW',
        label: isContractorJob ? 'Gate & PTW' : 'Engineer Execution',
        sublabel: 'Pending arrival',
        state: 'pending',
      };
    }

    // ---- STAGE 6: Cert & Vault ----
    let stage6: PipelineStageNode;
    const workFinished = stage5.state === 'completed';
    if (workFinished && (hasCertDoc || (!isContractorJob && params.isJobCompleted))) {
      stage6 = {
        stage: 6,
        shortLabel: 'Cert & Vault',
        label: 'Cert & Vault',
        sublabel: hasCertDoc ? `${params.linkedDocs.length} Vault Doc${params.linkedDocs.length === 1 ? '' : 's'}` : 'Signed Off',
        state: 'completed',
      };
    } else if (workFinished) {
      stage6 = {
        stage: 6,
        shortLabel: 'Cert & Vault',
        label: 'Cert & Vault',
        sublabel: 'Awaiting cert sign-off',
        state: 'active',
        badgeText: 'Cert & Vault',
      };
    } else {
      stage6 = {
        stage: 6,
        shortLabel: 'Cert & Vault',
        label: 'Cert & Vault',
        sublabel: 'Pending',
        state: 'pending',
      };
    }

    // ---- STAGE 7: Invoiced & Paid ----
    let stage7: PipelineStageNode;
    if (
      workFinished &&
      (po?.status === 'paid' ||
        (!isContractorJob && params.isJobCompleted) ||
        (isContractorJob && params.isJobCompleted && !po))
    ) {
      stage7 = {
        stage: 7,
        shortLabel: 'Invoiced',
        label: !isContractorJob ? 'Closed & Verified' : po ? 'Invoiced & Paid' : 'Closed (Contract)',
        sublabel: po?.paidDate ? `Paid · ${po.paidDate}` : 'Completed',
        state: 'completed',
      };
    } else if (workFinished && po?.status === 'invoiced') {
      stage7 = {
        stage: 7,
        shortLabel: 'Invoiced',
        label: `Invoiced (${formatCompactGbp(po.invoicedGrossAmount ?? poGross)})`,
        sublabel: 'Awaiting payment',
        state: 'active',
        badgeText: 'Invoice Matched',
      };
    } else if (workFinished && stage6.state === 'completed' && isContractorJob) {
      stage7 = {
        stage: 7,
        shortLabel: 'Invoiced',
        label: 'Invoiced & Paid',
        sublabel: 'Awaiting invoice',
        state: 'active',
        badgeText: 'Awaiting Invoice',
      };
    } else {
      stage7 = {
        stage: 7,
        shortLabel: 'Invoiced',
        label: 'Invoiced & Paid',
        sublabel: 'Pending',
        state: 'pending',
      };
    }

    const stages: PipelineStageNode[] = [stage1, stage2, stage3, stage4, stage5, stage6, stage7];

    // Determine current stage & caption (prioritise blocked -> fire-watch -> warning -> active -> stage 7)
    const blockedNode = stages.find((s) => s.state === 'blocked');
    const fireWatchNode = fwState?.isActive ? stage5 : undefined;
    const warningNode = stages.find((s) => s.state === 'warning');
    const activeNode = stages.find((s) => s.state === 'active');
    const focusNode = blockedNode || fireWatchNode || warningNode || activeNode || stage7;
    const currentStage = focusNode.stage;
    const currentStageCaption =
      focusNode.badgeText ||
      (focusNode.state === 'completed' && currentStage === 7 ? 'Completed & Closed' : focusNode.label);

    const isCompleted = stage7.state === 'completed';
    const hasException = Boolean(
      blockedNode ||
        fwState?.isActive ||
        (!isCompleted && po && (po.status === 'pending_approval' || po.status === 'rejected'))
    );
    const exceptionSummary = blockedNode
      ? gateBlockedReason || blockedNode.label
      : fwState?.isActive
      ? `Hot Works Fire Watch: ${fwState.remainingFormatted} remaining`
      : !isCompleted && po?.status === 'pending_approval'
      ? `${po.poNumber} awaiting approval (${formatCompactGbp(poGross)})`
      : !isCompleted && po?.status === 'rejected'
      ? `${po.poNumber} rejected — revision required`
      : null;

    // Paperwork readiness badges
    const paperwork: PipelinePaperworkSummary = {
      ramsLabel: !isContractorJob ? 'RAMS: N/A' : hasRamsDoc ? 'RAMS: Verified' : 'RAMS: Pending',
      ramsState: !isContractorJob ? 'na' : hasRamsDoc ? 'ok' : 'warn',
      ptwLabel: isGateBlocked
        ? 'PTW: Blocked'
        : fwState?.isActive
        ? 'PTW: Fire Watch'
        : permit?.status === 'active'
        ? 'PTW: Active'
        : permit?.status === 'closed'
        ? 'PTW: Closed'
        : 'PTW: N/A',
      ptwState: isGateBlocked
        ? 'bad'
        : fwState?.isActive || permit?.status === 'active'
        ? 'warn'
        : permit?.status === 'closed'
        ? 'ok'
        : 'na',
      certLabel: hasCertDoc ? 'CERT: Uploaded' : workFinished ? 'CERT: Pending' : 'CERT: Pending',
      certState: hasCertDoc ? 'ok' : workFinished ? 'warn' : 'na',
      poLabel: !isContractorJob
        ? 'PO: In-House'
        : po
        ? `PO: ${formatCompactGbp(poGross)}`
        : 'PO: None',
      poState: !isContractorJob
        ? 'na'
        : poApprovedOrBeyond
        ? 'ok'
        : po
        ? 'warn'
        : 'bad',
    };

    // Context-aware 1-click Next Action
    let nextAction: PipelineNextAction;
    if (isGateBlocked) {
      nextAction = { kind: 'resolve_block', label: 'Resolve Block', tone: 'danger' };
    } else if (fwState?.isActive || permit?.status === 'active') {
      nextAction = { kind: 'view_ptw', label: 'View PTW Permit', tone: 'amber' };
    } else if (stage3.state === 'active' && activeQuotes.length > 0) {
      nextAction = { kind: 'approve_quote', label: 'Approve Quote', tone: 'emerald' };
    } else if (po && (po.status === 'pending_approval' || po.status === 'draft')) {
      nextAction = { kind: 'approve_po', label: 'Approve PO', tone: 'amber' };
    } else if (stage4.state === 'active' || (stage4.state === 'warning' && !po)) {
      nextAction = { kind: 'raise_po', label: 'Raise PO', tone: 'primary' };
    } else if (stage6.state === 'active') {
      nextAction = { kind: 'sign_off_cert', label: 'Sign Off Cert', tone: 'emerald' };
    } else if (stage7.state === 'active' && po) {
      nextAction = { kind: 'review_invoice', label: 'Review Invoice', tone: 'neutral' };
    } else if (stage2.state === 'active') {
      nextAction = { kind: 'assign_triage', label: 'Assign / Triage', tone: 'primary' };
    } else {
      nextAction = { kind: 'inspect_job', label: 'Inspect Job', tone: 'neutral' };
    }

    return {
      id: params.id,
      sourceKind: params.sourceKind,
      reference: params.reference,
      title: params.title,
      building: params.building,
      location: params.location,
      urgency: params.urgency,
      ownershipType,
      ownerLabel,
      ownerSubLabel,
      isCompleted,
      hasException,
      exceptionSummary,
      currentStage,
      currentStageCaption,
      stages,
      paperwork,
      valueGbp,
      hasCommercialValue,
      nextAction,
      updatedAt: params.updatedAt,
      reactiveJob: params.reactiveJob,
      callout: params.callout,
      personalJob: params.personalJob,
      asset: params.asset,
      assetCode: params.assetCode,
      contractor: params.contractor,
      quotes: activeQuotes,
      primaryQuote,
      purchaseOrder: po,
      permit,
      siteVisit: visit,
      documents: params.linkedDocs,
    };
  };

  const rows: UnifiedPipelineJobRow[] = [];

  // 1. Ingest Reactive Breakdown Jobs (joining linked Callout, Quotes, PO, PTW, Site Visit & Docs)
  const reactiveJobIds = new Set(input.reactiveJobs.map((j) => j.id));
  for (const job of input.reactiveJobs) {
    const asset = resolveAsset(job.assetId, job.assetCode);
    const linkedCallout =
      input.callouts.find(
        (c) =>
          (c.referenceNumber && job.referenceNumber && norm(c.referenceNumber) === norm(job.referenceNumber)) ||
          (job.assetId && c.assetId === job.assetId && norm(c.defectDescription) === norm(job.description))
      ) || null;
    if (linkedCallout) consumedCalloutIds.add(linkedCallout.id);

    const linkedVisit =
      input.siteVisits.find(
        (v) =>
          v.reactiveJobId === job.id ||
          (v.reactiveJobRef && norm(v.reactiveJobRef) === norm(job.referenceNumber)) ||
          (linkedCallout && v.calloutId === linkedCallout.id)
      ) || null;
    if (linkedVisit) consumedVisitIds.add(linkedVisit.id);

    const linkedPermit =
      input.permitsToWork.find(
        (p) =>
          p.reactiveJobId === job.id ||
          (p.reactiveJobRef && norm(p.reactiveJobRef) === norm(job.referenceNumber)) ||
          (linkedVisit?.permitId && p.id === linkedVisit.permitId)
      ) || null;
    if (linkedPermit) consumedPermitIds.add(linkedPermit.id);

    const linkedQuotes = input.quotes.filter(
      (q) =>
        q.reactiveJobId === job.id ||
        (q.reactiveJobRef && norm(q.reactiveJobRef) === norm(job.referenceNumber)) ||
        (linkedCallout && q.calloutId === linkedCallout.id)
    );

    const linkedPo =
      input.purchaseOrders.find(
        (po) =>
          po.status !== 'cancelled' &&
          (po.reactiveJobId === job.id ||
            (po.reactiveJobRef && norm(po.reactiveJobRef) === norm(job.referenceNumber)) ||
            (linkedCallout && po.calloutId === linkedCallout.id) ||
            (linkedVisit?.purchaseOrderId && po.id === linkedVisit.purchaseOrderId) ||
            (linkedPermit?.purchaseOrderId && po.id === linkedPermit.purchaseOrderId) ||
            linkedQuotes.some((q) => q.linkedPoId === po.id))
      ) || null;

    const contractor = resolveContractor(
      linkedCallout?.contractorId || linkedPermit?.contractorId || linkedVisit?.contractorId || linkedPo?.contractorId || linkedQuotes[0]?.contractorId,
      linkedCallout?.contractorName || linkedPermit?.contractorName || linkedVisit?.contractorName || linkedPo?.contractorName || linkedQuotes[0]?.contractorName
    );

    const linkedDocs = input.documents.filter(
      (d) =>
        d.entityId === job.id ||
        (linkedCallout && d.entityId === linkedCallout.id) ||
        (linkedPermit?.vaultDocumentId && d.id === linkedPermit.vaultDocumentId) ||
        (asset && d.assetId === asset.id && isCertificateDoc(d))
    );

    const status = norm(job.status);
    const isCompleted = status === 'completed' || status === 'closed' || status === 'resolved';
    const isInProgress = status === 'in_progress' || status === 'on_hold';
    const isStartedOrAssigned = Boolean(
      job.assignedEngineerName || isInProgress || isCompleted || linkedCallout || linkedVisit || linkedPermit
    );

    rows.push(
      buildRow({
        id: `pipe-rx-${job.id}`,
        sourceKind: 'reactive',
        reference: job.referenceNumber,
        title: job.description,
        building: job.site || asset?.building || 'Main Estate',
        location: job.location || asset?.location || '',
        urgency: normalizeUrgency(job.urgency),
        reportedAt: job.createdAt,
        updatedAt: linkedVisit?.updatedAt || linkedPermit?.updatedAt || job.updatedAt || job.createdAt,
        reactiveJob: job,
        callout: linkedCallout,
        personalJob: null,
        asset,
        assetCode: job.assetCode || asset?.assetCode || null,
        contractor,
        contractorNameFallback:
          linkedCallout?.contractorName || linkedPermit?.contractorName || linkedVisit?.contractorName || linkedPo?.contractorName,
        engineerNameFallback: job.assignedEngineerName || linkedCallout?.assignedEngineerName,
        linkedQuotes,
        linkedPo,
        linkedPermit,
        linkedVisit,
        linkedDocs,
        isJobStartedOrAssigned: isStartedOrAssigned,
        isJobInProgress: isInProgress,
        isJobCompleted: isCompleted,
        triageAt: job.assignedAt || job.startedAt,
        completedAt: job.completedAt,
      })
    );
  }

  // 2. Ingest Standalone Contractor Call-Outs not already merged into a Reactive Job
  for (const callout of input.callouts) {
    if (consumedCalloutIds.has(callout.id)) continue;
    const asset = resolveAsset(callout.assetId, callout.assetCode);
    const linkedVisit =
      input.siteVisits.find(
        (v) =>
          !consumedVisitIds.has(v.id) &&
          (v.calloutId === callout.id ||
            (v.calloutRef && norm(v.calloutRef) === norm(callout.referenceNumber)))
      ) || null;
    if (linkedVisit) consumedVisitIds.add(linkedVisit.id);

    const linkedPermit =
      input.permitsToWork.find(
        (p) =>
          !consumedPermitIds.has(p.id) &&
          ((linkedVisit?.permitId && p.id === linkedVisit.permitId) ||
            (asset && p.assetId === asset.id && matchesContractor(p.contractorId, p.contractorName, callout.contractorId, callout.contractorName)))
      ) || null;
    if (linkedPermit) consumedPermitIds.add(linkedPermit.id);

    const linkedQuotes = input.quotes.filter(
      (q) =>
        q.calloutId === callout.id ||
        (q.calloutRef && norm(q.calloutRef) === norm(callout.referenceNumber))
    );

    const linkedPo =
      input.purchaseOrders.find(
        (po) =>
          po.status !== 'cancelled' &&
          (po.calloutId === callout.id ||
            (po.calloutRef && norm(po.calloutRef) === norm(callout.referenceNumber)) ||
            linkedQuotes.some((q) => q.linkedPoId === po.id))
      ) || null;

    const contractor = resolveContractor(callout.contractorId, callout.contractorName);
    const linkedDocs = input.documents.filter(
      (d) =>
        d.entityId === callout.id ||
        (linkedPermit?.vaultDocumentId && d.id === linkedPermit.vaultDocumentId) ||
        (asset && d.assetId === asset.id && isCertificateDoc(d))
    );

    const st = norm(callout.status);
    const isCompleted = callout.isResolved || st === 'completed' || st === 'closed' || st === 'resolved';
    const isInProgress = st === 'in progress' || st === 'in_progress' || st === 'on site' || st === 'scheduled' || st === 'dispatched' || st === 'awaiting parts' || callout.contractorAttended;

    rows.push(
      buildRow({
        id: `pipe-co-${callout.id}`,
        sourceKind: 'callout',
        reference: callout.referenceNumber,
        title: callout.defectDescription || callout.assetDescription,
        building: callout.building || asset?.building || 'Main Estate',
        location: callout.location || asset?.location || '',
        urgency: normalizeUrgency(callout.priority),
        reportedAt: callout.calloutDateTime || callout.updatedAt,
        updatedAt: callout.updatedAt || callout.calloutDateTime,
        reactiveJob: null,
        callout,
        personalJob: null,
        asset,
        assetCode: callout.assetCode || asset?.assetCode || null,
        contractor,
        contractorNameFallback: callout.assignmentType === 'contractor' ? callout.contractorName : undefined,
        engineerNameFallback: callout.assignedEngineerName || callout.attendingEngineerName,
        linkedQuotes,
        linkedPo,
        linkedPermit,
        linkedVisit,
        linkedDocs,
        isJobStartedOrAssigned: Boolean(callout.contractorName || callout.assignedEngineerName || isInProgress || isCompleted),
        isJobInProgress: isInProgress,
        isJobCompleted: isCompleted,
        triageAt: callout.attendedDateTime || callout.nextScheduledVisit,
        completedAt: callout.resolvedDateTime,
      })
    );
  }

  // 3. Ingest Active / Blocked Reception Sign-In Visits & Permits not linked to an existing Reactive/Callout row
  //    (so Blocked at Gate: PLI Expired and Active Hot Works Fire-Watch visits ALWAYS surface in the pipeline!)
  for (const visit of input.siteVisits) {
    if (consumedVisitIds.has(visit.id)) continue;
    // Surface live on-site and blocked visits (skip older archived signed_out visits unless they have an active permit)
    const linkedPermit = visit.permitId
      ? input.permitsToWork.find((p) => p.id === visit.permitId) || null
      : null;
    if (visit.gateStatus === 'signed_out' && (!linkedPermit || linkedPermit.status === 'closed')) {
      continue;
    }
    if (linkedPermit) consumedPermitIds.add(linkedPermit.id);

    const asset = resolveAsset(visit.assetId, visit.assetCode);
    const contractor = resolveContractor(visit.contractorId, visit.contractorName);
    const linkedPo =
      input.purchaseOrders.find(
        (po) =>
          po.status !== 'cancelled' &&
          ((visit.purchaseOrderId && po.id === visit.purchaseOrderId) ||
            (visit.purchaseOrderNumber && norm(po.poNumber) === norm(visit.purchaseOrderNumber)) ||
            (linkedPermit?.purchaseOrderId && po.id === linkedPermit.purchaseOrderId))
      ) || null;
    const linkedQuotes = input.quotes.filter(
      (q) =>
        (linkedPo?.quoteId && q.id === linkedPo.quoteId) ||
        (linkedPo && q.linkedPoId === linkedPo.id) ||
        (asset && q.assetId === asset.id && matchesContractor(q.contractorId, q.contractorName, visit.contractorId, visit.contractorName))
    );
    const linkedDocs = input.documents.filter(
      (d) =>
        (linkedPermit?.vaultDocumentId && d.id === linkedPermit.vaultDocumentId) ||
        (contractor && d.contractorId === contractor.id)
    );

    rows.push(
      buildRow({
        id: `pipe-vis-${visit.id}`,
        sourceKind: 'visit_only',
        reference: visit.reactiveJobRef || linkedPermit?.permitNumber || visit.badgeCode,
        title: visit.purpose,
        building: visit.building || asset?.building || 'Main Estate',
        location: visit.location || asset?.location || '',
        urgency: visit.gateStatus === 'blocked' ? 'Critical' : linkedPermit?.status === 'fire_watch' ? 'High' : 'Medium',
        reportedAt: visit.signedInAt,
        updatedAt: visit.updatedAt || visit.signedInAt,
        reactiveJob: null,
        callout: null,
        personalJob: null,
        asset,
        assetCode: visit.assetCode || asset?.assetCode || null,
        contractor,
        contractorNameFallback: visit.contractorName,
        engineerNameFallback: visit.engineerName,
        linkedQuotes,
        linkedPo,
        linkedPermit,
        linkedVisit: visit,
        linkedDocs,
        isJobStartedOrAssigned: true,
        isJobInProgress: visit.gateStatus === 'on_site',
        isJobCompleted: visit.gateStatus === 'signed_out',
        triageAt: visit.signedInAt,
        completedAt: visit.signedOutAt,
      })
    );
  }

  // 4. Ingest Active In-House Personal Jobs (excluding ones already linked to a Reactive Job or Callout)
  for (const pj of input.personalJobs || []) {
    if (pj.linkedReactiveJobId && reactiveJobIds.has(pj.linkedReactiveJobId)) continue;
    if (pj.linkedCalloutId && consumedCalloutIds.has(pj.linkedCalloutId)) continue;

    const linkedPo =
      input.purchaseOrders.find(
        (po) =>
          po.status !== 'cancelled' &&
          (po.personalJobId === pj.id || (pj.linkedPoId && po.id === pj.linkedPoId))
      ) || null;
    const isCompleted = pj.stage === 'completed';
    if (isCompleted && !linkedPo) continue;

    const asset = resolveAsset(pj.linkedAssetId, pj.linkedAssetCode);
    const contractor = resolveContractor(
      pj.linkedContractorId || linkedPo?.contractorId,
      pj.linkedContractorName || linkedPo?.contractorName
    );
    const linkedQuotes = input.quotes.filter(
      (q) =>
        (pj.linkedQuoteId && q.id === pj.linkedQuoteId) ||
        (linkedPo?.quoteId && q.id === linkedPo.quoteId) ||
        (linkedPo && q.linkedPoId === linkedPo.id)
    );
    const linkedDocs = asset ? input.documents.filter((d) => d.assetId === asset.id) : [];

    rows.push(
      buildRow({
        id: `pipe-pj-${pj.id}`,
        sourceKind: 'personal',
        reference: `IH-${pj.id.slice(-4).toUpperCase()}`,
        title: pj.title,
        building: pj.linkedBuilding || asset?.building || 'Main Estate',
        location: asset?.location || '',
        urgency: normalizeUrgency(pj.priority),
        reportedAt: pj.createdAt,
        updatedAt: pj.updatedAt || pj.createdAt,
        reactiveJob: null,
        callout: null,
        personalJob: pj,
        asset,
        assetCode: pj.linkedAssetCode || asset?.assetCode || null,
        contractor,
        contractorNameFallback: pj.linkedContractorName || linkedPo?.contractorName,
        engineerNameFallback: pj.ownerName || pj.ownerUsername,
        linkedQuotes,
        linkedPo,
        linkedPermit: null,
        linkedVisit: null,
        linkedDocs,
        isJobStartedOrAssigned: pj.stage !== 'aware' || Boolean(pj.ownerName),
        isJobInProgress: pj.stage === 'started',
        isJobCompleted: isCompleted,
        triageAt: pj.updatedAt,
        completedAt: pj.completedAt,
      })
    );
  }

  // Sort exception-first: Blocked/Fire-Watch exceptions at top, then active jobs by recency, then completed
  rows.sort((a, b) => {
    const aBlocked = a.stages.some((s) => s.state === 'blocked') ? 1 : 0;
    const bBlocked = b.stages.some((s) => s.state === 'blocked') ? 1 : 0;
    if (aBlocked !== bBlocked) return bBlocked - aBlocked;
    const aFw = a.permit?.status === 'fire_watch' ? 1 : 0;
    const bFw = b.permit?.status === 'fire_watch' ? 1 : 0;
    if (aFw !== bFw) return bFw - aFw;
    if (a.hasException !== b.hasException) return a.hasException ? -1 : 1;
    if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
    return (b.updatedAt || '').localeCompare(a.updatedAt || '');
  });

  const byStage: Record<PipelineStageNumber, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
    7: 0,
  };
  let totalValueGbp = 0;
  for (const r of rows) {
    byStage[r.currentStage] += 1;
    totalValueGbp += r.valueGbp;
  }

  return {
    rows,
    counts: {
      all: rows.length,
      inHouse: rows.filter((r) => r.ownershipType === 'in_house').length,
      contractor: rows.filter((r) => r.ownershipType === 'contractor').length,
      exceptions: rows.filter((r) => r.hasException).length,
      completed: rows.filter((r) => r.isCompleted).length,
      byStage,
    },
    totalValueGbp: Math.round(totalValueGbp * 100) / 100,
  };
}

/**
 * Generates an RFC 4180 CSV export of the Visual Job Lifecycle Pipeline.
 */
export function buildJobLifecyclePipelineCsv(rows: UnifiedPipelineJobRow[]): string {
  const headers = [
    'Reference',
    'Title',
    'Building',
    'Location',
    'Asset Code',
    'Ownership',
    'Owner',
    'Current Stage (1-7)',
    'Stage Status',
    'Exception',
    'RAMS',
    'PTW',
    'Cert',
    'PO',
    'Value (GBP)',
    'Next Action',
  ];
  const esc = (v: string | number | null | undefined) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.map((r) =>
    [
      r.reference,
      r.title,
      r.building,
      r.location,
      r.assetCode || '',
      r.ownershipType === 'contractor' ? 'Contractor' : 'In-House',
      r.ownerLabel,
      `Stage ${r.currentStage} of 7`,
      r.currentStageCaption,
      r.exceptionSummary || '',
      r.paperwork.ramsLabel,
      r.paperwork.ptwLabel,
      r.paperwork.certLabel,
      r.paperwork.poLabel,
      r.hasCommercialValue ? r.valueGbp.toFixed(2) : '',
      r.nextAction.label,
    ]
      .map(esc)
      .join(',')
  );
  return [headers.join(','), ...lines].join('\n');
}
