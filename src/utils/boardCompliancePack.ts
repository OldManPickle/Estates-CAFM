import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  ContractorSupplier,
  CostCodeBudget,
  PurchaseOrderRecord,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import {
  getDocumentExpiryStatus,
  summarizeDocumentCompliance,
} from '../services/documentVaultService';
import { isAssetInactiveForPpm } from './ppmCompletion';

export type BoardRagStatus = 'GREEN' | 'AMBER' | 'RED';

export type BoardSlideId =
  | 'executive_summary'
  | 'building_health'
  | 'ppm_statutory'
  | 'certificate_vault'
  | 'reactive_operations'
  | 'financial_governance'
  | 'risks_decisions';

export const ALL_BOARD_SLIDE_IDS: BoardSlideId[] = [
  'executive_summary',
  'building_health',
  'ppm_statutory',
  'certificate_vault',
  'reactive_operations',
  'financial_governance',
  'risks_decisions',
];

export interface BoardSlideMeta {
  id: BoardSlideId;
  shortTitle: string;
  title: string;
  subtitle: string;
}

export const BOARD_SLIDE_CATALOG: BoardSlideMeta[] = [
  {
    id: 'executive_summary',
    shortTitle: 'Executive Summary',
    title: 'Executive Summary & Board Assurance',
    subtitle: 'Headline compliance posture, key operational KPIs, and Director commentary',
  },
  {
    id: 'building_health',
    shortTitle: 'Building Health',
    title: 'Estate Compliance & Building Health',
    subtitle: 'Per-building compliance scores, overdue schedules, open faults, and cert alerts',
  },
  {
    id: 'ppm_statutory',
    shortTitle: 'Statutory PPM',
    title: 'Statutory PPM & SFG20 Performance',
    subtitle: 'Scheduled preventive maintenance posture, statutory tiers, and 30-day lookahead',
  },
  {
    id: 'certificate_vault',
    shortTitle: 'Certificate Vault',
    title: 'Statutory Certificate Vault Assurance',
    subtitle: 'UK statutory certification status, category coverage, and urgent renewals',
  },
  {
    id: 'reactive_operations',
    shortTitle: 'Reactive & SLA',
    title: 'Reactive Maintenance & Operational Demand',
    subtitle: 'Monthly fault volume, priority mix, in-house vs contractor split, and open urgent work',
  },
  {
    id: 'financial_governance',
    shortTitle: 'Financial Control',
    title: 'Financial Governance, Budgets & PO Spend',
    subtitle: 'Cost code budget utilisation, monthly PO commitments, and 3-way match variance',
  },
  {
    id: 'risks_decisions',
    shortTitle: 'Risks & Decisions',
    title: 'Key Risks, Priorities & Decisions for the Board',
    subtitle: 'Auto-surfaced compliance risks, capital requests, and formal governance sign-off',
  },
];

export type BoardReportPeriodType = 'monthly' | 'annual';

export interface BoardPackConfig {
  periodType: BoardReportPeriodType;
  reportMonth: string; // YYYY-MM (used when periodType === 'monthly')
  reportYear: string; // YYYY (used when periodType === 'annual')
  buildingScope: string; // 'ALL' or specific building name
  committeeName: string;
  preparedBy: string;
  meetingDate: string; // YYYY-MM-DD
  slaTargetPct: number;
  executiveCommentary: string;
  boardDecisions: string[];
  includedSlides: BoardSlideId[];
}

export interface BoardMonthlyBreakdownRow {
  month: string; // YYYY-MM
  shortLabel: string; // Jan..Dec
  reactiveReported: number;
  reactiveCompleted: number;
  poSpendGross: number;
  poCount: number;
}

export interface BuildingBoardScorecard {
  building: string;
  assetCount: number;
  scheduledCount: number;
  overdueCount: number;
  overdueStatutoryCount: number;
  compliancePct: number;
  openFaultsCount: number;
  urgentOpenCount: number;
  certExpiredCount: number;
  certExpiring30dCount: number;
  rag: BoardRagStatus;
}

export interface StatutoryCategorySummary {
  category: string;
  total: number;
  valid: number;
  expiring30d: number;
  expired: number;
  rag: BoardRagStatus;
}

export interface CostCodeBoardSummary {
  id: string;
  code: string;
  name: string;
  building?: string;
  annualBudget: number;
  committedGross: number;
  monthGross: number;
  periodGross: number;
  remaining: number;
  utilizationPct: number;
  rag: BoardRagStatus;
}

export interface BoardRiskItem {
  id: string;
  severity: 'critical' | 'warning';
  domain: 'Statutory PPM' | 'Certificate Vault' | 'Reactive Safety' | 'Budget Control';
  title: string;
  detail: string;
  recommendedAction: string;
}

export interface BoardCompliancePackData {
  companyName: string;
  periodType: BoardReportPeriodType;
  periodKey: string; // e.g., "2026-12" or "annual-2026"
  reportMonth: string; // YYYY-MM
  reportYear: string; // YYYY
  reportMonthLabel: string; // e.g., "December 2026" or "2026 Annual Review"
  periodShortLabel: string; // e.g., "December 2026" or "Full Year 2026"
  buildingScope: string;
  generatedAtIso: string;
  todayIso: string;
  slaTargetPct: number;
  overallRag: BoardRagStatus;
  overallRagReason: string;
  headlines: {
    compliancePct: number;
    totalPhysicalAssets: number;
    scheduledAssetsCount: number;
    activeRegimesCount: number;
    overdueTotal: number;
    overdueStatutory: number;
    dueNext30Days: number;
    statutoryAssetsCount: number;
    mandatoryAssetsCount: number;
    discretionaryAssetsCount: number;
    certTotal: number;
    certValidPct: number;
    certExpiredCount: number;
    certExpiring30dCount: number;
    reactiveReportedInMonth: number;
    reactiveCompletedInMonth: number;
    reactiveReportedInPeriod: number;
    reactiveCompletedInPeriod: number;
    reactiveOpenNow: number;
    reactiveEmergencyOpen: number;
    reactiveUrgentOpen: number;
    inHouseSharePct: number;
    contractorSharePct: number;
    totalAnnualBudget: number;
    ytdCommittedGross: number;
    monthSpendGross: number;
    periodSpendGross: number;
    periodPoCount: number;
    budgetUtilizationPct: number;
    pendingApprovalPosCount: number;
    pendingApprovalGross: number;
    threeWayVarianceGross: number;
  };
  monthlyBreakdown: BoardMonthlyBreakdownRow[];
  buildingScorecards: BuildingBoardScorecard[];
  overdueStatutoryAssets: AssetItem[];
  upcomingStatutory30d: AssetItem[];
  statutoryCategories: StatutoryCategorySummary[];
  urgentCertificateActions: Array<{
    id: string;
    title: string;
    category: string;
    building: string;
    assetCode?: string;
    expiryDate?: string;
    status: 'expired' | 'expiring_30d';
  }>;
  reactivePriorityMix: {
    emergency: number;
    urgent: number;
    routine: number;
  };
  openHighPriorityFaults: Array<{
    id: string;
    referenceNumber: string;
    priority: string;
    description: string;
    building: string;
    location: string;
    assignee: string;
    source: 'In-House' | 'Contractor';
    createdAt: string;
  }>;
  topContractors: Array<{
    name: string;
    trade: string;
    openJobs: number;
    totalJobs: number;
    spendGross: number;
  }>;
  costCodeSummaries: CostCodeBoardSummary[];
  topPurchaseOrders: Array<{
    id: string;
    poNumber: string;
    title: string;
    contractorName: string;
    building: string;
    status: string;
    grossAmount: number;
  }>;
  autoRisks: BoardRiskItem[];
  autoExecutiveCommentary: string;
  autoBoardDecisions: string[];
}

export interface BuildBoardCompliancePackInput {
  companyName: string;
  periodType?: BoardReportPeriodType;
  reportMonth: string; // YYYY-MM
  reportYear?: string; // YYYY (defaults to reportMonth.slice(0, 4))
  buildingScope?: string; // 'ALL' or building name
  slaTargetPct?: number;
  todayIso?: string;
  assets: AssetItem[];
  ppmRegimes?: AssetPpmRegime[];
  callouts: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  documents?: ComplianceDocument[];
  contractors?: ContractorSupplier[];
  purchaseOrders?: PurchaseOrderRecord[];
  costCodes?: CostCodeBudget[];
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTH_NAMES = [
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

export function formatReportMonthLabel(ym: string): string {
  const [yStr, mStr] = (ym || '').split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  if (!Number.isFinite(year) || monthIdx < 0 || monthIdx > 11) {
    return ym || 'Current Month';
  }
  return `${MONTH_NAMES[monthIdx]} ${year}`;
}

export function formatReportPeriodLabel(
  periodType: BoardReportPeriodType,
  reportMonth: string,
  reportYear?: string
): { longLabel: string; shortLabel: string; periodKey: string; resolvedYear: string } {
  const resolvedYear =
    (reportYear && /^\d{4}$/.test(reportYear.trim()) ? reportYear.trim() : '') ||
    (reportMonth && /^\d{4}/.test(reportMonth.trim()) ? reportMonth.trim().slice(0, 4) : '') ||
    String(new Date().getFullYear());

  if (periodType === 'annual') {
    return {
      longLabel: `${resolvedYear} Annual Review`,
      shortLabel: `Full Year ${resolvedYear}`,
      periodKey: `annual-${resolvedYear}`,
      resolvedYear,
    };
  }
  const monthLabel = formatReportMonthLabel(reportMonth);
  return {
    longLabel: monthLabel,
    shortLabel: monthLabel,
    periodKey: reportMonth || `${resolvedYear}-01`,
    resolvedYear,
  };
}

export function getRecentReportMonths(todayIso: string, count = 12): Array<{ value: string; label: string }> {
  const [yStr, mStr] = todayIso.split('-');
  const baseYear = Number(yStr) || new Date().getFullYear();
  const baseMonthIdx = (Number(mStr) || new Date().getMonth() + 1) - 1;
  const result: Array<{ value: string; label: string }> = [];
  for (let i = 0; i < count; i += 1) {
    const d = new Date(Date.UTC(baseYear, baseMonthIdx - i, 1));
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    result.push({ value: ym, label: formatReportMonthLabel(ym) });
  }
  return result;
}

export function getRecentReportYears(todayIso: string, count = 4): Array<{ value: string; label: string }> {
  const [yStr] = todayIso.split('-');
  const baseYear = Number(yStr) || new Date().getFullYear();
  const result: Array<{ value: string; label: string }> = [];
  for (let i = 0; i < count; i += 1) {
    const y = String(baseYear - i);
    result.push({
      value: y,
      label: `${y} Annual Review (Jan – Dec ${y})`,
    });
  }
  return result;
}

export function formatGbpCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: Math.abs(safe) >= 1000 ? 0 : 2,
  }).format(safe);
}

function addDaysIso(isoDate: string, days: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ms)) return isoDate;
  return new Date(ms + days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
}

function isIsoInMonth(isoOrDate: string | undefined, ym: string): boolean {
  if (!isoOrDate || !ym) return false;
  return isoOrDate.trim().startsWith(ym);
}

function isIsoInPeriod(
  isoOrDate: string | undefined,
  periodType: BoardReportPeriodType,
  reportMonth: string,
  reportYear: string
): boolean {
  if (!isoOrDate) return false;
  const trimmed = isoOrDate.trim();
  if (periodType === 'annual') {
    return Boolean(reportYear) && trimmed.startsWith(`${reportYear}-`);
  }
  return isIsoInMonth(trimmed, reportMonth);
}

function isValidIsoDate(val: string | undefined): boolean {
  return Boolean(val && /^\d{4}-\d{2}-\d{2}$/.test(val.trim()));
}

function getCategoryLabel(cat: string | undefined): string {
  if (!cat) return 'General Compliance';
  const map: Record<string, string> = {
    statutory_certificate: 'Statutory Certificates',
    ppm_service_report: 'PPM Service Reports',
    contractor_insurance: 'Contractor Insurance & Accreditations',
    risk_assessment: 'Risk Assessments & RAMS',
    asbestos_fire_safety: 'Fire & Asbestos Safety',
    om_manual: 'O&M Manuals & Drawings',
    purchase_order: 'Purchase Orders',
    contractor_quote: 'Contractor Quotes',
    contractor_invoice: 'Contractor Invoices',
    other: 'Other Compliance Records',
  };
  return map[cat] || cat;
}

export function buildBoardCompliancePack(
  input: BuildBoardCompliancePackInput
): BoardCompliancePackData {
  const {
    companyName,
    periodType = 'monthly',
    reportMonth,
    reportYear: inputReportYear,
    buildingScope = 'ALL',
    slaTargetPct = 95,
    todayIso = new Date().toISOString().split('T')[0],
    assets,
    ppmRegimes = [],
    callouts,
    reactiveJobs = [],
    documents = [],
    contractors = [],
    purchaseOrders = [],
    costCodes = [],
  } = input;

  const periodMeta = formatReportPeriodLabel(periodType, reportMonth, inputReportYear);
  const reportYear = periodMeta.resolvedYear;
  const periodKey = periodMeta.periodKey;
  const reportMonthLabel = periodMeta.longLabel;
  const periodShortLabel = periodMeta.shortLabel;

  const in30DaysIso = addDaysIso(todayIso, 30);
  const scopeAll = !buildingScope || buildingScope === 'ALL';
  const matchesBuilding = (b?: string) =>
    scopeAll || (b || '').trim().toLowerCase() === buildingScope.trim().toLowerCase();

  // 1. Scope physical assets
  const physicalAssets = assets.filter((a) => !a.isVirtualParent && matchesBuilding(a.building));
  const physicalAssetIds = new Set(physicalAssets.map((a) => a.id));
  const activeAssets = physicalAssets.filter((a) => !isAssetInactiveForPpm(a));

  const scheduledAssets = activeAssets.filter((a) => isValidIsoDate(a.nextDueDate));
  const overdueAssets = scheduledAssets.filter((a) => (a.nextDueDate || '') < todayIso);
  const overdueStatutoryAssets = overdueAssets
    .filter((a) => a.sfg20Tier === 'Statutory')
    .sort((a, b) => (a.nextDueDate || '').localeCompare(b.nextDueDate || ''));
  const dueNext30DaysAssets = scheduledAssets.filter((a) => {
    const d = a.nextDueDate || '';
    return d >= todayIso && d <= in30DaysIso;
  });
  const upcomingStatutory30d = dueNext30DaysAssets
    .filter((a) => a.sfg20Tier === 'Statutory')
    .sort((a, b) => (a.nextDueDate || '').localeCompare(b.nextDueDate || ''));

  const onTimeCount = Math.max(0, scheduledAssets.length - overdueAssets.length);
  const compliancePct =
    scheduledAssets.length > 0 ? Math.round((onTimeCount / scheduledAssets.length) * 100) : 100;

  const activeRegimes = ppmRegimes.filter(
    (r) => r.active && physicalAssetIds.has(r.assetId)
  );

  const statutoryAssetsCount = activeAssets.filter((a) => a.sfg20Tier === 'Statutory').length;
  const mandatoryAssetsCount = activeAssets.filter((a) => a.sfg20Tier === 'Mandatory').length;
  const discretionaryAssetsCount = activeAssets.filter(
    (a) => a.sfg20Tier === 'Discretionary'
  ).length;

  // 2. Scope compliance documents (focus on statutory & operational certs, exclude financial PO/invoice docs)
  const todayDate = new Date(`${todayIso}T00:00:00Z`);
  const scopedDocs = documents.filter((d) => {
    if (!scopeAll && d.building && !matchesBuilding(d.building)) return false;
    return true;
  });
  const statutoryVaultDocs = scopedDocs.filter(
    (d) =>
      d.category !== 'purchase_order' &&
      d.category !== 'contractor_quote' &&
      d.category !== 'quote_or_invoice' &&
      d.category !== 'invoice'
  );
  const docSummary = summarizeDocumentCompliance(statutoryVaultDocs, todayDate);
  const expiring30dDocs = statutoryVaultDocs.filter(
    (d) => getDocumentExpiryStatus(d.expiryDate, todayDate) === 'expiring_30d'
  );
  const expiredDocs = statutoryVaultDocs.filter(
    (d) => getDocumentExpiryStatus(d.expiryDate, todayDate) === 'expired'
  );
  const certValidPct =
    statutoryVaultDocs.length > 0
      ? Math.round(
          ((statutoryVaultDocs.length - expiredDocs.length) / statutoryVaultDocs.length) * 100
        )
      : 100;

  // Group certificates by category or certificateType
  const certCatMap = new Map<
    string,
    { category: string; total: number; valid: number; expiring30d: number; expired: number }
  >();
  for (const doc of statutoryVaultDocs) {
    const label = doc.certificateType?.trim() || getCategoryLabel(doc.category);
    const status = getDocumentExpiryStatus(doc.expiryDate, todayDate);
    const cur = certCatMap.get(label) || {
      category: label,
      total: 0,
      valid: 0,
      expiring30d: 0,
      expired: 0,
    };
    cur.total += 1;
    if (status === 'expired') cur.expired += 1;
    else if (status === 'expiring_30d') cur.expiring30d += 1;
    else cur.valid += 1;
    certCatMap.set(label, cur);
  }
  const statutoryCategories: StatutoryCategorySummary[] = Array.from(certCatMap.values())
    .map((c) => ({
      ...c,
      rag: (c.expired > 0 ? 'RED' : c.expiring30d > 0 ? 'AMBER' : 'GREEN') as BoardRagStatus,
    }))
    .sort((a, b) => b.expired - a.expired || b.expiring30d - a.expiring30d || b.total - a.total);

  const urgentCertificateActions = [...expiredDocs, ...expiring30dDocs]
    .sort((a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999'))
    .slice(0, 12)
    .map((d) => ({
      id: d.id,
      title: d.title || d.fileName,
      category: d.certificateType?.trim() || getCategoryLabel(d.category),
      building: d.building || 'Estate-wide',
      assetCode: d.assetCode,
      expiryDate: d.expiryDate,
      status: (getDocumentExpiryStatus(d.expiryDate, todayDate) === 'expired'
        ? 'expired'
        : 'expiring_30d') as 'expired' | 'expiring_30d',
    }));

  // 3. Reactive & Contractor Operations (deduplicated across reactiveJobs and callouts)
  const scopedCallouts = callouts.filter((c) => matchesBuilding(c.building));
  const calloutIds = new Set(scopedCallouts.map((c) => c.id));
  const scopedReactive = reactiveJobs.filter((j) => {
    if (!matchesBuilding(j.site)) return false;
    if (j.escalatedCalloutId && calloutIds.has(j.escalatedCalloutId)) return false;
    if (j.id.startsWith('callout-') && calloutIds.has(j.id.slice('callout-'.length))) return false;
    return true;
  });

  const unifiedFaults = [
    ...scopedReactive.map((j) => ({
      id: j.id,
      referenceNumber: j.referenceNumber,
      priority: j.urgency,
      description: j.description,
      building: j.site || 'General Campus',
      location: j.location || 'Site Area',
      assignee: j.assignedEngineerName || 'Unassigned',
      source: 'In-House' as const,
      isOpen: j.status !== 'completed',
      createdAt: j.createdAt,
      completedAt: j.completedAt,
    })),
    ...scopedCallouts.map((c) => ({
      id: c.id,
      referenceNumber: c.referenceNumber,
      priority: c.priority,
      description: c.defectDescription,
      building: c.building || 'General Campus',
      location: c.location || 'Site Area',
      assignee: c.contractorName || 'External Contractor',
      source:
        c.assignmentType === 'in_house' ? ('In-House' as const) : ('Contractor' as const),
      isOpen: c.status !== 'closed' && !c.isResolved,
      createdAt: c.calloutDateTime || c.updatedAt || '',
      completedAt: c.status === 'closed' || c.isResolved ? c.updatedAt : undefined,
    })),
  ];

  const reactiveReportedInPeriod = unifiedFaults.filter((f) =>
    isIsoInPeriod(f.createdAt, periodType, reportMonth, reportYear)
  ).length;
  const reactiveCompletedInPeriod = unifiedFaults.filter(
    (f) => !f.isOpen && isIsoInPeriod(f.completedAt || f.createdAt, periodType, reportMonth, reportYear)
  ).length;
  const reactiveReportedInMonth = reactiveReportedInPeriod;
  const reactiveCompletedInMonth = reactiveCompletedInPeriod;
  const openFaults = unifiedFaults.filter((f) => f.isOpen);
  const reactiveEmergencyOpen = openFaults.filter((f) => f.priority === 'Emergency').length;
  const reactiveUrgentOpen = openFaults.filter((f) => f.priority === 'Urgent').length;

  const periodScopedFaults =
    periodType === 'annual'
      ? unifiedFaults.filter((f) => isIsoInPeriod(f.createdAt, 'annual', reportMonth, reportYear))
      : unifiedFaults;
  const mixSourceFaults = periodScopedFaults.length > 0 ? periodScopedFaults : unifiedFaults;

  const inHouseCount = mixSourceFaults.filter((f) => f.source === 'In-House').length;
  const totalFaultsCount = mixSourceFaults.length;
  const inHouseSharePct =
    totalFaultsCount > 0 ? Math.round((inHouseCount / totalFaultsCount) * 100) : 50;
  const contractorSharePct = totalFaultsCount > 0 ? 100 - inHouseSharePct : 50;

  const reactivePriorityMix = {
    emergency: mixSourceFaults.filter((f) => f.priority === 'Emergency').length,
    urgent: mixSourceFaults.filter((f) => f.priority === 'Urgent').length,
    routine: mixSourceFaults.filter((f) => f.priority !== 'Emergency' && f.priority !== 'Urgent')
      .length,
  };

  const priorityRank = (p: string) => (p === 'Emergency' ? 0 : p === 'Urgent' ? 1 : 2);
  const openHighPriorityFaults = [...openFaults]
    .sort(
      (a, b) =>
        priorityRank(a.priority) - priorityRank(b.priority) ||
        b.createdAt.localeCompare(a.createdAt)
    )
    .slice(0, 8)
    .map((f) => ({
      id: f.id,
      referenceNumber: f.referenceNumber,
      priority: f.priority,
      description: f.description,
      building: f.building,
      location: f.location,
      assignee: f.assignee,
      source: f.source,
      createdAt: f.createdAt,
    }));

  // 4. Financial Governance & Purchase Orders
  const scopedPos = purchaseOrders.filter(
    (po) =>
      po.status !== 'draft' &&
      po.status !== 'cancelled' &&
      po.status !== 'rejected' &&
      matchesBuilding(po.building)
  );
  const scopedCostCodes = costCodes.filter(
    (cc) => !cc.building || matchesBuilding(cc.building)
  );

  const totalAnnualBudget = scopedCostCodes.reduce(
    (sum, cc) => sum + (Number(cc.annualBudget) || 0),
    0
  );
  const effectivePoAmount = (po: PurchaseOrderRecord) =>
    Number(
      (po.status === 'invoiced' || po.status === 'paid') &&
        typeof po.invoicedGrossAmount === 'number' &&
        po.invoicedGrossAmount > 0
        ? po.invoicedGrossAmount
        : po.grossAmount
    ) || 0;

  const poDateIso = (po: PurchaseOrderRecord) => po.invoiceDate || po.issuedAt || po.requestedAt;

  const yearScopedPos = scopedPos.filter((po) =>
    isIsoInPeriod(poDateIso(po), 'annual', reportMonth, reportYear)
  );
  const periodMatchedPos = scopedPos.filter((po) =>
    isIsoInPeriod(poDateIso(po), periodType, reportMonth, reportYear)
  );
  const ytdCommittedGross = yearScopedPos.reduce(
    (sum, po) => sum + effectivePoAmount(po),
    0
  );
  const periodSpendGross = periodMatchedPos.reduce(
    (sum, po) => sum + effectivePoAmount(po),
    0
  );
  const monthSpendGross = periodSpendGross;
  const periodPoCount = periodMatchedPos.length;

  // 12-Month Breakdown for reportYear (used in Annual Review & trend insights)
  const monthlyBreakdown: BoardMonthlyBreakdownRow[] = SHORT_MONTH_NAMES.map((shortLabel, idx) => {
    const ym = `${reportYear}-${String(idx + 1).padStart(2, '0')}`;
    const reactiveReported = unifiedFaults.filter((f) => isIsoInMonth(f.createdAt, ym)).length;
    const reactiveCompleted = unifiedFaults.filter(
      (f) => !f.isOpen && isIsoInMonth(f.completedAt || f.createdAt, ym)
    ).length;
    const monthPos = scopedPos.filter((po) => isIsoInMonth(poDateIso(po), ym));
    const poSpendGross = monthPos.reduce((sum, po) => sum + effectivePoAmount(po), 0);
    return {
      month: ym,
      shortLabel,
      reactiveReported,
      reactiveCompleted,
      poSpendGross,
      poCount: monthPos.length,
    };
  });

  const budgetUtilizationPct =
    totalAnnualBudget > 0 ? Math.round((ytdCommittedGross / totalAnnualBudget) * 100) : 0;

  const pendingApprovalPos = scopedPos.filter((po) => po.status === 'pending_approval');
  const pendingApprovalGross = pendingApprovalPos.reduce(
    (sum, po) => sum + (Number(po.grossAmount) || 0),
    0
  );

  const varianceSourcePos = periodType === 'annual' ? yearScopedPos : scopedPos;
  const threeWayVarianceGross = varianceSourcePos.reduce((sum, po) => {
    if (po.invoicedGrossAmount == null) return sum;
    return sum + (Number(po.invoicedGrossAmount) - Number(po.grossAmount || 0));
  }, 0);

  const costCodePosBase = periodType === 'annual' ? yearScopedPos : scopedPos;
  const costCodeSummaries: CostCodeBoardSummary[] = scopedCostCodes
    .map((cc) => {
      const matched = costCodePosBase.filter(
        (po) =>
          po.costCodeId === cc.id ||
          (po.costCodeLabel &&
            cc.code &&
            po.costCodeLabel.toLowerCase().includes(cc.code.toLowerCase()))
      );
      const committed = matched.reduce((sum, po) => sum + effectivePoAmount(po), 0);
      const periodGross = matched
        .filter((po) => isIsoInPeriod(poDateIso(po), periodType, reportMonth, reportYear))
        .reduce((sum, po) => sum + effectivePoAmount(po), 0);
      const budget = Number(cc.annualBudget) || 0;
      const pct = budget > 0 ? Math.round((committed / budget) * 100) : 0;
      const rag: BoardRagStatus = pct > 100 ? 'RED' : pct >= 85 ? 'AMBER' : 'GREEN';
      return {
        id: cc.id,
        code: cc.code,
        name: cc.name,
        building: cc.building,
        annualBudget: budget,
        committedGross: committed,
        monthGross: periodGross,
        periodGross,
        remaining: budget - committed,
        utilizationPct: pct,
        rag,
      };
    })
    .sort((a, b) => b.utilizationPct - a.utilizationPct || b.committedGross - a.committedGross);

  const topPurchaseOrders = [...scopedPos]
    .sort((a, b) => effectivePoAmount(b) - effectivePoAmount(a))
    .slice(0, 6)
    .map((po) => ({
      id: po.id,
      poNumber: po.poNumber,
      title: po.title,
      contractorName: po.contractorName || 'Supplier',
      building: po.building || 'Estate-wide',
      status: po.status,
      grossAmount: effectivePoAmount(po),
    }));

  // Top contractors rollup
  const contractorStatsMap = new Map<
    string,
    { name: string; trade: string; openJobs: number; totalJobs: number; spendGross: number }
  >();
  const tradeLookup = new Map<string, string>();
  for (const c of contractors) {
    tradeLookup.set(c.companyName.trim().toLowerCase(), c.tradeCategory || 'Specialist Trade');
  }
  for (const c of scopedCallouts) {
    if (c.assignmentType === 'in_house') continue;
    const name = (c.contractorName || 'External Contractor').trim();
    const key = name.toLowerCase();
    const cur = contractorStatsMap.get(key) || {
      name,
      trade: c.tradeCategory || tradeLookup.get(key) || 'Specialist Trade',
      openJobs: 0,
      totalJobs: 0,
      spendGross: 0,
    };
    cur.totalJobs += 1;
    if (c.status !== 'closed' && !c.isResolved) cur.openJobs += 1;
    contractorStatsMap.set(key, cur);
  }
  for (const po of scopedPos) {
    const name = (po.contractorName || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const cur = contractorStatsMap.get(key) || {
      name,
      trade: tradeLookup.get(key) || 'Approved Supplier',
      openJobs: 0,
      totalJobs: 0,
      spendGross: 0,
    };
    cur.spendGross += effectivePoAmount(po);
    contractorStatsMap.set(key, cur);
  }
  const topContractors = Array.from(contractorStatsMap.values())
    .sort((a, b) => b.spendGross - a.spendGross || b.totalJobs - a.totalJobs)
    .slice(0, 5);

  // 5. Per-Building Compliance Scorecards
  const buildingMap = new Map<
    string,
    {
      assetCount: number;
      scheduledCount: number;
      overdueCount: number;
      overdueStatutoryCount: number;
      openFaultsCount: number;
      urgentOpenCount: number;
      certExpiredCount: number;
      certExpiring30dCount: number;
    }
  >();
  const ensureBuilding = (name: string) => {
    const key = name.trim() || 'General Campus';
    let entry = buildingMap.get(key);
    if (!entry) {
      entry = {
        assetCount: 0,
        scheduledCount: 0,
        overdueCount: 0,
        overdueStatutoryCount: 0,
        openFaultsCount: 0,
        urgentOpenCount: 0,
        certExpiredCount: 0,
        certExpiring30dCount: 0,
      };
      buildingMap.set(key, entry);
    }
    return entry;
  };

  for (const asset of activeAssets) {
    const b = ensureBuilding(asset.building || 'General Campus');
    b.assetCount += 1;
    if (isValidIsoDate(asset.nextDueDate)) {
      b.scheduledCount += 1;
      if ((asset.nextDueDate || '') < todayIso) {
        b.overdueCount += 1;
        if (asset.sfg20Tier === 'Statutory') b.overdueStatutoryCount += 1;
      }
    }
  }
  for (const f of openFaults) {
    const b = ensureBuilding(f.building || 'General Campus');
    b.openFaultsCount += 1;
    if (f.priority === 'Emergency' || f.priority === 'Urgent') b.urgentOpenCount += 1;
  }
  for (const doc of statutoryVaultDocs) {
    if (!doc.building) continue;
    const status = getDocumentExpiryStatus(doc.expiryDate, todayDate);
    if (status === 'expired' || status === 'expiring_30d') {
      const b = ensureBuilding(doc.building);
      if (status === 'expired') b.certExpiredCount += 1;
      else b.certExpiring30dCount += 1;
    }
  }

  const buildingScorecards: BuildingBoardScorecard[] = Array.from(buildingMap.entries())
    .map(([building, stats]) => {
      const bPct =
        stats.scheduledCount > 0
          ? Math.round(
              ((stats.scheduledCount - stats.overdueCount) / stats.scheduledCount) * 100
            )
          : 100;
      const rag: BoardRagStatus =
        stats.overdueStatutoryCount > 0 || stats.certExpiredCount > 0 || bPct < 85
          ? 'RED'
          : stats.overdueCount > 0 ||
            stats.certExpiring30dCount > 0 ||
            stats.urgentOpenCount > 0 ||
            bPct < slaTargetPct
          ? 'AMBER'
          : 'GREEN';
      return {
        building,
        ...stats,
        compliancePct: bPct,
        rag,
      };
    })
    .sort((a, b) => {
      const rank = (r: BoardRagStatus) => (r === 'RED' ? 0 : r === 'AMBER' ? 1 : 2);
      return rank(a.rag) - rank(b.rag) || b.assetCount - a.assetCount;
    });

  // 6. Overall Estate RAG Status
  let overallRag: BoardRagStatus = 'GREEN';
  let overallRagReason = `Estate compliance is on target (${compliancePct}% vs ${slaTargetPct}% SLA) with zero expired statutory certificates.`;

  if (overdueStatutoryAssets.length > 0 || expiredDocs.length > 0 || compliancePct < 85) {
    overallRag = 'RED';
    const reasons: string[] = [];
    if (overdueStatutoryAssets.length > 0) {
      reasons.push(`${overdueStatutoryAssets.length} overdue statutory PPM${overdueStatutoryAssets.length === 1 ? '' : 's'}`);
    }
    if (expiredDocs.length > 0) {
      reasons.push(`${expiredDocs.length} expired compliance certificate${expiredDocs.length === 1 ? '' : 's'}`);
    }
    if (compliancePct < 85) {
      reasons.push(`PPM compliance at ${compliancePct}% (below 85% floor)`);
    }
    overallRagReason = `Immediate board visibility required: ${reasons.join(' · ')}.`;
  } else if (
    overdueAssets.length > 0 ||
    expiring30dDocs.length > 0 ||
    reactiveEmergencyOpen > 0 ||
    compliancePct < slaTargetPct ||
    budgetUtilizationPct > 95
  ) {
    overallRag = 'AMBER';
    const reasons: string[] = [];
    if (overdueAssets.length > 0) reasons.push(`${overdueAssets.length} overdue routine PPMs`);
    if (expiring30dDocs.length > 0) reasons.push(`${expiring30dDocs.length} certs renewing within 30 days`);
    if (reactiveEmergencyOpen > 0) reasons.push(`${reactiveEmergencyOpen} open emergency fault${reactiveEmergencyOpen === 1 ? '' : 's'}`);
    if (budgetUtilizationPct > 95) reasons.push(`annual budget at ${budgetUtilizationPct}%`);
    overallRagReason = `Substantial assurance with active items to monitor: ${reasons.join(' · ')}.`;
  }

  // 7. Auto-Surfaced Risks & Intelligent Executive Narrative
  const autoRisks: BoardRiskItem[] = [];
  if (overdueStatutoryAssets.length > 0) {
    autoRisks.push({
      id: 'risk-overdue-statutory',
      severity: 'critical',
      domain: 'Statutory PPM',
      title: `${overdueStatutoryAssets.length} Statutory SFG20 Asset${overdueStatutoryAssets.length === 1 ? '' : 's'} Overdue`,
      detail: overdueStatutoryAssets
        .slice(0, 3)
        .map((a) => `${a.assetCode} (${a.building || 'Campus'})`)
        .join(', '),
      recommendedAction: 'Confirm specialist contractor attendance dates and upload sign-off certificates within 7 days.',
    });
  }
  if (expiredDocs.length > 0) {
    autoRisks.push({
      id: 'risk-expired-certs',
      severity: 'critical',
      domain: 'Certificate Vault',
      title: `${expiredDocs.length} Expired Statutory Certificate${expiredDocs.length === 1 ? '' : 's'} in Vault`,
      detail: expiredDocs
        .slice(0, 3)
        .map((d) => `${d.title} (${d.building || 'Estate'})`)
        .join(', '),
      recommendedAction: 'Chase contractor compliance uploads via Magic-Link Portal and verify valid replacement dates.',
    });
  }
  if (reactiveEmergencyOpen > 0) {
    autoRisks.push({
      id: 'risk-open-emergencies',
      severity: 'critical',
      domain: 'Reactive Safety',
      title: `${reactiveEmergencyOpen} Open Emergency Breakdown${reactiveEmergencyOpen === 1 ? '' : 's'}`,
      detail: openHighPriorityFaults
        .filter((f) => f.priority === 'Emergency')
        .slice(0, 2)
        .map((f) => `${f.referenceNumber} — ${f.building}`)
        .join('; '),
      recommendedAction: 'Monitor live engineer attendance and confirm safe make-good or temporary mitigation.',
    });
  }
  if (expiring30dDocs.length > 0) {
    autoRisks.push({
      id: 'risk-expiring-certs',
      severity: 'warning',
      domain: 'Certificate Vault',
      title: `${expiring30dDocs.length} Statutory Certificate${expiring30dDocs.length === 1 ? '' : 's'} Expiring Within 30 Days`,
      detail: expiring30dDocs
        .slice(0, 3)
        .map((d) => `${d.title} (exp. ${d.expiryDate || 'soon'})`)
        .join(', '),
      recommendedAction: 'Pre-book statutory inspection visits ahead of expiry to maintain uninterrupted audit compliance.',
    });
  }
  const overBudgetCodes = costCodeSummaries.filter((c) => c.utilizationPct >= 90);
  if (overBudgetCodes.length > 0) {
    autoRisks.push({
      id: 'risk-budget-pressure',
      severity: overBudgetCodes.some((c) => c.utilizationPct > 100) ? 'critical' : 'warning',
      domain: 'Budget Control',
      title: `${overBudgetCodes.length} Cost Code${overBudgetCodes.length === 1 ? '' : 's'} at ≥90% Annual Budget`,
      detail: overBudgetCodes
        .slice(0, 3)
        .map((c) => `${c.code} ${c.name} (${c.utilizationPct}%)`)
        .join(', '),
      recommendedAction: 'Review reactive spend profile and approve virement or contingency allocation if required.',
    });
  }
  if (pendingApprovalPos.length > 0) {
    autoRisks.push({
      id: 'risk-pending-pos',
      severity: 'warning',
      domain: 'Budget Control',
      title: `${pendingApprovalPos.length} Purchase Order${pendingApprovalPos.length === 1 ? '' : 's'} Awaiting Sign-Off (${formatGbpCompact(pendingApprovalGross)})`,
      detail: pendingApprovalPos
        .slice(0, 2)
        .map((p) => `${p.poNumber} — ${p.contractorName}`)
        .join('; '),
      recommendedAction: 'Approve pending works orders to avoid delaying statutory remedial repairs.',
    });
  }

  const scopeLabel = scopeAll ? 'the estate' : buildingScope;
  const periodPhrase =
    periodType === 'annual' ? `the ${reportYear} annual review period (Jan–Dec ${reportYear})` : reportMonthLabel;
  const autoExecutiveCommentary = [
    `For ${periodPhrase}, statutory PPM compliance across ${scopeLabel} stands at ${compliancePct}% (${onTimeCount} of ${scheduledAssets.length} scheduled assets on time against our ${slaTargetPct}% board target).`,
    statutoryVaultDocs.length > 0
      ? `The Compliance Certificate Vault tracks ${statutoryVaultDocs.length} active statutory records (${certValidPct}% in date; ${expiredDocs.length} expired, ${expiring30dDocs.length} due for renewal within 30 days).`
      : `All key statutory assets (${statutoryAssetsCount} SFG20 Statutory) are registered with active PPM schedules.`,
    periodType === 'annual'
      ? `Across ${reportYear}, operations logged ${reactiveReportedInPeriod} reactive fault${reactiveReportedInPeriod === 1 ? '' : 's'} and closed ${reactiveCompletedInPeriod}, with ${openFaults.length} currently open (${reactiveEmergencyOpen} emergency, ${reactiveUrgentOpen} urgent).`
      : `Operations currently manage ${openFaults.length} open reactive fault${openFaults.length === 1 ? '' : 's'} (${reactiveEmergencyOpen} emergency, ${reactiveUrgentOpen} urgent), with ${reactiveCompletedInPeriod} job${reactiveCompletedInPeriod === 1 ? '' : 's'} closed during ${reportMonthLabel}.`,
    totalAnnualBudget > 0
      ? `Estate expenditure stands at ${formatGbpCompact(ytdCommittedGross)} committed against ${formatGbpCompact(totalAnnualBudget)} annual budgets (${budgetUtilizationPct}% utilisation)${periodType === 'annual' ? ` across ${periodPoCount} purchase order${periodPoCount === 1 ? '' : 's'} in ${reportYear}` : ''}.`
      : `Committed purchase orders across the estate total ${formatGbpCompact(ytdCommittedGross)}.`,
  ].join(' ');

  const autoBoardDecisions: string[] = [];
  if (expiredDocs.length > 0 || overdueStatutoryAssets.length > 0) {
    autoBoardDecisions.push(
      `Note recovery plan for ${overdueStatutoryAssets.length} overdue statutory PPMs and ${expiredDocs.length} expired compliance certificates.`
    );
  }
  if (pendingApprovalPos.length > 0) {
    autoBoardDecisions.push(
      `Approve ${pendingApprovalPos.length} pending Purchase Order${pendingApprovalPos.length === 1 ? '' : 's'} totalling ${formatGbpCompact(pendingApprovalGross)} for remedial works.`
    );
  }
  if (upcomingStatutory30d.length > 0) {
    autoBoardDecisions.push(
      `Confirm site access windows for ${upcomingStatutory30d.length} statutory SFG20 inspections scheduled in the next 30 days.`
    );
  }
  if (autoBoardDecisions.length === 0) {
    autoBoardDecisions.push(
      `Note full statutory compliance (${compliancePct}%) across ${scopeLabel} for ${reportMonthLabel} with no escalated capital exceptions.`
    );
  }

  return {
    companyName,
    periodType,
    periodKey,
    reportMonth,
    reportYear,
    reportMonthLabel,
    periodShortLabel,
    buildingScope: scopeAll ? 'ALL' : buildingScope,
    generatedAtIso: new Date().toISOString(),
    todayIso,
    slaTargetPct,
    overallRag,
    overallRagReason,
    headlines: {
      compliancePct,
      totalPhysicalAssets: physicalAssets.length,
      scheduledAssetsCount: scheduledAssets.length,
      activeRegimesCount: activeRegimes.length,
      overdueTotal: overdueAssets.length,
      overdueStatutory: overdueStatutoryAssets.length,
      dueNext30Days: dueNext30DaysAssets.length,
      statutoryAssetsCount,
      mandatoryAssetsCount,
      discretionaryAssetsCount,
      certTotal: statutoryVaultDocs.length,
      certValidPct,
      certExpiredCount: docSummary.expiredCount,
      certExpiring30dCount: expiring30dDocs.length,
      reactiveReportedInMonth,
      reactiveCompletedInMonth,
      reactiveReportedInPeriod,
      reactiveCompletedInPeriod,
      reactiveOpenNow: openFaults.length,
      reactiveEmergencyOpen,
      reactiveUrgentOpen,
      inHouseSharePct,
      contractorSharePct,
      totalAnnualBudget,
      ytdCommittedGross,
      monthSpendGross,
      periodSpendGross,
      periodPoCount,
      budgetUtilizationPct,
      pendingApprovalPosCount: pendingApprovalPos.length,
      pendingApprovalGross,
      threeWayVarianceGross,
    },
    monthlyBreakdown,
    buildingScorecards,
    overdueStatutoryAssets,
    upcomingStatutory30d,
    statutoryCategories,
    urgentCertificateActions,
    reactivePriorityMix,
    openHighPriorityFaults,
    topContractors,
    costCodeSummaries,
    topPurchaseOrders,
    autoRisks,
    autoExecutiveCommentary,
    autoBoardDecisions,
  };
}

const BOARD_PACK_DRAFT_PREFIX = 'estates_cafm_board_pack_draft_v1';

export function loadBoardPackDraft(
  companyId: string,
  periodKey: string
): Partial<BoardPackConfig> | null {
  try {
    const raw = localStorage.getItem(`${BOARD_PACK_DRAFT_PREFIX}:${companyId}:${periodKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveBoardPackDraft(
  companyId: string,
  periodKey: string,
  config: BoardPackConfig
): void {
  try {
    localStorage.setItem(
      `${BOARD_PACK_DRAFT_PREFIX}:${companyId}:${periodKey}`,
      JSON.stringify(config)
    );
  } catch {
    // ignore storage quota errors
  }
}
