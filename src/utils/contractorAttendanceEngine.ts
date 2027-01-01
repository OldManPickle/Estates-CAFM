import type {
  AssetItem,
  ContractorQuote,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  PermitToWorkRecord,
  PurchaseOrderRecord,
} from '../types';
import {
  computePoCostBreakdown,
  type CostBreakdownSummary,
} from '../components/shared/CostBreakdownBar';
import { computeVisitDurationMinutes, formatDurationHm } from './permitToWorkEngine';

export type AttendancePeriodMode = 'month' | 'year';

export type VisitCommercialStatus =
  | 'linked_invoiced'
  | 'linked_po'
  | 'quoted_only'
  | 'unlinked_no_po'
  | 'gate_blocked';

export interface EnrichedContractorVisit {
  visit: ContractorSiteVisitRecord;
  contractor: ContractorSupplier | null;
  asset: AssetItem | null;
  permit: PermitToWorkRecord | null;
  linkedPo: PurchaseOrderRecord | null;
  linkedQuote: ContractorQuote | null;
  durationMinutes: number;
  visitDate: Date;
  year: number;
  monthIndex: number; // 0..11
  dayOfMonth: number; // 1..31
  quotedGbp: number;
  poCommittedGbp: number;
  invoicedGbp: number;
  varianceGbp: number; // poCommitted (or invoiced) - quoted when both > 0
  commercialStatus: VisitCommercialStatus;
}

export interface MonthlyDayBucket {
  day: number; // 1..31
  isoDate: string; // YYYY-MM-DD
  weekdayShort: string;
  visitCount: number;
  onSiteNowCount: number;
  blockedCount: number;
  totalMinutes: number;
  poCommittedGbp: number;
  quotedGbp: number;
  invoicedGbp: number;
  contractorNames: string[];
  buildings: string[];
}

export interface YearlyMonthBucket {
  monthIndex: number; // 0..11
  shortLabel: string; // Jan..Dec
  fullLabel: string;
  visitCount: number;
  uniqueContractors: number;
  onSiteNowCount: number;
  blockedCount: number;
  unlinkedCount: number;
  totalMinutes: number;
  quotedGbp: number;
  poCommittedGbp: number;
  invoicedGbp: number;
}

export interface BuildingPresenceSummary {
  building: string;
  locations: string[];
  visitCount: number;
  onSiteNowCount: number;
  blockedCount: number;
  totalMinutes: number;
  uniqueContractors: number;
  poCommittedGbp: number;
  quotedGbp: number;
  invoicedGbp: number;
  sharePct: number;
}

export interface ContractorAttendanceRollup {
  key: string;
  contractorId?: string;
  contractor: ContractorSupplier | null;
  contractorName: string;
  tradeCategory: string;
  onSiteNowCount: number;
  visitCount: number;
  blockedCount: number;
  unlinkedCount: number;
  totalMinutes: number;
  monthlyVisitCounts: number[]; // length 12 (Jan..Dec for selected year)
  buildingsVisited: string[];
  quoteCount: number;
  quotedGbp: number;
  poCount: number;
  poCommittedGbp: number;
  invoicedGbp: number;
  varianceGbp: number;
  costPerHourGbp: number | null;
  costBreakdown: CostBreakdownSummary;
  lastVisitAt: string | null;
}

export interface ContractorAttendanceSnapshot {
  periodMode: AttendancePeriodMode;
  selectedYear: number;
  selectedMonth: number; // 0..11
  periodLabel: string;
  // Executive KPIs
  onSiteNowCount: number;
  periodVisitCount: number;
  uniqueContractorsCount: number;
  uniqueBuildingsCount: number;
  totalVerifiedMinutes: number;
  avgVisitMinutes: number;
  blockedCount: number;
  unlinkedVisitsCount: number;
  // Commercial totals (deduplicated across linked + period quotes/POs)
  totalQuotedGbp: number;
  totalPoCommittedGbp: number;
  totalInvoicedGbp: number;
  quoteToPoVarianceGbp: number;
  poToInvoiceVarianceGbp: number;
  effectiveCostPerHourGbp: number | null;
  costBreakdown: CostBreakdownSummary;
  // Visual guide datasets
  dailyBuckets: MonthlyDayBucket[];
  monthlyBuckets: YearlyMonthBucket[];
  buildingPresence: BuildingPresenceSummary[];
  contractorRollups: ContractorAttendanceRollup[];
  // Filtered chronological log
  enrichedVisits: EnrichedContractorVisit[];
  allPeriodVisitsCount: number;
  availableYears: number[];
  availableBuildings: string[];
}

export const MONTH_SHORT_LABELS = [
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
] as const;

export const MONTH_FULL_LABELS = [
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
] as const;

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function norm(value?: string | null): string {
  return (value || '').trim().toLowerCase();
}

function parseSafeDate(iso?: string | null): Date | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function roundMoney(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function getPoGross(po: PurchaseOrderRecord): number {
  return Math.max(0, Number(po.grossAmount ?? po.netAmount ?? 0) || 0);
}

function getPoInvoiced(po: PurchaseOrderRecord): number {
  if (po.invoicedGrossAmount != null && Number(po.invoicedGrossAmount) > 0) {
    return Number(po.invoicedGrossAmount);
  }
  if (po.invoicedNetAmount != null && Number(po.invoicedNetAmount) > 0) {
    return Number(po.invoicedNetAmount);
  }
  if (po.status === 'invoiced' || po.status === 'paid') {
    return getPoGross(po);
  }
  return 0;
}

function getQuoteGross(quote: ContractorQuote): number {
  return Math.max(0, Number(quote.grossAmount ?? quote.netAmount ?? 0) || 0);
}

function resolveContractorForVisit(
  visit: ContractorSiteVisitRecord,
  contractorById: Map<string, ContractorSupplier>,
  contractorByName: Map<string, ContractorSupplier>
): ContractorSupplier | null {
  if (visit.contractorId && contractorById.has(visit.contractorId)) {
    return contractorById.get(visit.contractorId) || null;
  }
  const key = norm(visit.contractorName);
  if (key && contractorByName.has(key)) {
    return contractorByName.get(key) || null;
  }
  return null;
}

function matchesSameContractor(
  visit: ContractorSiteVisitRecord,
  contractorId?: string,
  contractorName?: string
): boolean {
  if (visit.contractorId && contractorId && visit.contractorId === contractorId) return true;
  const vn = norm(visit.contractorName);
  const cn = norm(contractorName);
  return Boolean(vn && cn && (vn === cn || vn.includes(cn) || cn.includes(vn)));
}

function resolveLinkedPo(
  visit: ContractorSiteVisitRecord,
  purchaseOrders: PurchaseOrderRecord[],
  poById: Map<string, PurchaseOrderRecord>,
  poByNumber: Map<string, PurchaseOrderRecord>,
  permit?: PermitToWorkRecord | null
): PurchaseOrderRecord | null {
  if (visit.purchaseOrderId && poById.has(visit.purchaseOrderId)) {
    return poById.get(visit.purchaseOrderId) || null;
  }
  if (visit.purchaseOrderNumber && poByNumber.has(norm(visit.purchaseOrderNumber))) {
    return poByNumber.get(norm(visit.purchaseOrderNumber)) || null;
  }
  if (permit?.purchaseOrderId && poById.has(permit.purchaseOrderId)) {
    return poById.get(permit.purchaseOrderId) || null;
  }
  if (permit?.purchaseOrderNumber && poByNumber.has(norm(permit.purchaseOrderNumber))) {
    return poByNumber.get(norm(permit.purchaseOrderNumber)) || null;
  }
  // Fallback: match by reactive job / callout / asset + contractor
  const activePos = purchaseOrders.filter(
    (po) => po.status !== 'cancelled' && po.status !== 'rejected'
  );
  if (visit.reactiveJobId) {
    const byJob = activePos.find(
      (po) =>
        po.reactiveJobId === visit.reactiveJobId &&
        matchesSameContractor(visit, po.contractorId, po.contractorName)
    );
    if (byJob) return byJob;
  }
  if (visit.calloutId) {
    const byCallout = activePos.find(
      (po) =>
        po.calloutId === visit.calloutId &&
        matchesSameContractor(visit, po.contractorId, po.contractorName)
    );
    if (byCallout) return byCallout;
  }
  if (visit.assetId) {
    const visitDate = parseSafeDate(visit.signedInAt);
    const byAsset = activePos.find((po) => {
      const sameAsset =
        po.assetId === visit.assetId ||
        (Array.isArray(po.additionalAssetIds) && po.additionalAssetIds.includes(visit.assetId!));
      if (!sameAsset || !matchesSameContractor(visit, po.contractorId, po.contractorName)) {
        return false;
      }
      if (!visitDate) return true;
      const poDate = parseSafeDate(po.requestedAt || po.invoiceDate || po.updatedAt);
      if (!poDate) return true;
      const diffDays = Math.abs(visitDate.getTime() - poDate.getTime()) / (1000 * 60 * 60 * 24);
      return diffDays <= 45;
    });
    if (byAsset) return byAsset;
  }
  return null;
}

function resolveLinkedQuote(
  visit: ContractorSiteVisitRecord,
  linkedPo: PurchaseOrderRecord | null,
  quotes: ContractorQuote[],
  quoteById: Map<string, ContractorQuote>
): ContractorQuote | null {
  if (linkedPo?.quoteId && quoteById.has(linkedPo.quoteId)) {
    return quoteById.get(linkedPo.quoteId) || null;
  }
  if (linkedPo) {
    const reverseMatch = quotes.find((q) => q.linkedPoId === linkedPo.id);
    if (reverseMatch) return reverseMatch;
  }
  const activeQuotes = quotes.filter((q) => q.status !== 'superseded' && q.status !== 'rejected');
  if (visit.reactiveJobId) {
    const byJob = activeQuotes.find(
      (q) =>
        q.reactiveJobId === visit.reactiveJobId &&
        matchesSameContractor(visit, q.contractorId, q.contractorName)
    );
    if (byJob) return byJob;
  }
  if (visit.calloutId) {
    const byCallout = activeQuotes.find(
      (q) =>
        q.calloutId === visit.calloutId &&
        matchesSameContractor(visit, q.contractorId, q.contractorName)
    );
    if (byCallout) return byCallout;
  }
  if (visit.assetId) {
    const byAsset = activeQuotes.find(
      (q) =>
        (q.assetId === visit.assetId ||
          (Array.isArray(q.additionalAssetIds) && q.additionalAssetIds.includes(visit.assetId!))) &&
        matchesSameContractor(visit, q.contractorId, q.contractorName)
    );
    if (byAsset) return byAsset;
  }
  return null;
}

/**
 * Enriches all site visits with resolved contractor, asset, permit, quote, PO, duration, and cost metrics.
 */
export function enrichContractorVisits(input: {
  visits: ContractorSiteVisitRecord[];
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  permits: PermitToWorkRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  quotes: ContractorQuote[];
  now?: Date;
}): EnrichedContractorVisit[] {
  const now = input.now || new Date();
  const contractorById = new Map(input.contractors.map((c) => [c.id, c]));
  const contractorByName = new Map(input.contractors.map((c) => [norm(c.companyName), c]));
  const assetById = new Map(input.assets.map((a) => [a.id, a]));
  const assetByCode = new Map(input.assets.map((a) => [norm(a.assetCode), a]));
  const permitById = new Map(input.permits.map((p) => [p.id, p]));
  const poById = new Map(input.purchaseOrders.map((po) => [po.id, po]));
  const poByNumber = new Map(input.purchaseOrders.map((po) => [norm(po.poNumber), po]));
  const quoteById = new Map(input.quotes.map((q) => [q.id, q]));

  return input.visits
    .map((visit): EnrichedContractorVisit => {
      const visitDate = parseSafeDate(visit.signedInAt) || now;
      const contractor = resolveContractorForVisit(visit, contractorById, contractorByName);
      const asset =
        (visit.assetId ? assetById.get(visit.assetId) : undefined) ||
        (visit.assetCode ? assetByCode.get(norm(visit.assetCode)) : undefined) ||
        null;
      const permit = visit.permitId ? permitById.get(visit.permitId) || null : null;
      const linkedPo = resolveLinkedPo(visit, input.purchaseOrders, poById, poByNumber, permit);
      const linkedQuote = resolveLinkedQuote(visit, linkedPo, input.quotes, quoteById);

      const durationMinutes =
        visit.gateStatus === 'blocked'
          ? 0
          : visit.durationMinutes != null && visit.durationMinutes > 0
          ? visit.durationMinutes
          : computeVisitDurationMinutes(visit.signedInAt, visit.signedOutAt, now);

      const poCommittedGbp = linkedPo ? getPoGross(linkedPo) : 0;
      const invoicedGbp = linkedPo ? getPoInvoiced(linkedPo) : 0;
      const quotedGbp = linkedQuote
        ? getQuoteGross(linkedQuote)
        : linkedPo?.quotedAmount
        ? Math.max(0, Number(linkedPo.quotedAmount))
        : 0;
      const compareTarget = invoicedGbp > 0 ? invoicedGbp : poCommittedGbp;
      const varianceGbp =
        quotedGbp > 0 && compareTarget > 0 ? roundMoney(compareTarget - quotedGbp) : 0;

      let commercialStatus: VisitCommercialStatus = 'unlinked_no_po';
      if (visit.gateStatus === 'blocked') {
        commercialStatus = 'gate_blocked';
      } else if (linkedPo && invoicedGbp > 0) {
        commercialStatus = 'linked_invoiced';
      } else if (linkedPo) {
        commercialStatus = 'linked_po';
      } else if (linkedQuote) {
        commercialStatus = 'quoted_only';
      }

      return {
        visit,
        contractor,
        asset,
        permit,
        linkedPo,
        linkedQuote,
        durationMinutes,
        visitDate,
        year: visitDate.getUTCFullYear(),
        monthIndex: visitDate.getUTCMonth(),
        dayOfMonth: visitDate.getUTCDate(),
        quotedGbp: roundMoney(quotedGbp),
        poCommittedGbp: roundMoney(poCommittedGbp),
        invoicedGbp: roundMoney(invoicedGbp),
        varianceGbp,
        commercialStatus,
      };
    })
    .sort((a, b) => b.visitDate.getTime() - a.visitDate.getTime());
}

/**
 * Computes the complete Admin & Manager On-Site Attendance + Commercial Guide snapshot
 * for either a single Month (day-by-day visual guide) or a full Year (12-month visual guide).
 */
export function buildContractorAttendanceSnapshot(input: {
  visits: ContractorSiteVisitRecord[];
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  permits: PermitToWorkRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  quotes: ContractorQuote[];
  periodMode: AttendancePeriodMode;
  selectedYear: number;
  selectedMonth: number; // 0..11
  contractorFilter?: string; // 'all' or contractorId or normalized name
  buildingFilter?: string; // 'all' or building name
  statusFilter?: 'all' | 'on_site' | 'signed_out' | 'blocked' | 'unlinked_no_po';
  dayFilter?: number | null; // 1..31 optional day drilldown in monthly view
  searchQuery?: string;
  now?: Date;
}): ContractorAttendanceSnapshot {
  const now = input.now || new Date();
  const allEnriched = enrichContractorVisits({
    visits: input.visits,
    contractors: input.contractors,
    assets: input.assets,
    permits: input.permits,
    purchaseOrders: input.purchaseOrders,
    quotes: input.quotes,
    now,
  });

  // Available years & buildings across entire tenant
  const yearSet = new Set<number>([now.getUTCFullYear(), input.selectedYear]);
  const buildingSet = new Set<string>();
  for (const e of allEnriched) {
    yearSet.add(e.year);
    if (e.visit.building) buildingSet.add(e.visit.building);
  }
  const availableYears = Array.from(yearSet).sort((a, b) => b - a);
  const availableBuildings = Array.from(buildingSet).sort();

  const matchesContractorFilter = (e: EnrichedContractorVisit): boolean => {
    if (!input.contractorFilter || input.contractorFilter === 'all') return true;
    const f = norm(input.contractorFilter);
    return (
      norm(e.visit.contractorId) === f ||
      norm(e.contractor?.id) === f ||
      norm(e.visit.contractorName) === f
    );
  };

  const matchesBuildingFilter = (e: EnrichedContractorVisit): boolean => {
    if (!input.buildingFilter || input.buildingFilter === 'all') return true;
    return e.visit.building === input.buildingFilter;
  };

  // Scope visits to selected year (for 12-month visual chart & contractor yearly heatmap)
  const yearScopedVisits = allEnriched.filter(
    (e) => e.year === input.selectedYear && matchesContractorFilter(e) && matchesBuildingFilter(e)
  );

  // Scope visits to active period (Month or Year)
  const periodScopedVisits =
    input.periodMode === 'month'
      ? yearScopedVisits.filter((e) => e.monthIndex === input.selectedMonth)
      : yearScopedVisits;

  // Apply search / status / day drilldown to chronological table
  const q = norm(input.searchQuery);
  const filteredLogVisits = periodScopedVisits.filter((e) => {
    if (input.periodMode === 'month' && input.dayFilter && e.dayOfMonth !== input.dayFilter) {
      return false;
    }
    if (input.statusFilter && input.statusFilter !== 'all') {
      if (input.statusFilter === 'unlinked_no_po') {
        if (e.commercialStatus !== 'unlinked_no_po' && e.commercialStatus !== 'quoted_only') {
          return false;
        }
      } else if (e.visit.gateStatus !== input.statusFilter) {
        return false;
      }
    }
    if (!q) return true;
    return [
      e.visit.contractorName,
      e.visit.engineerName,
      e.visit.badgeCode,
      e.visit.building,
      e.visit.location,
      e.visit.purpose,
      e.visit.assetCode,
      e.visit.reactiveJobRef,
      e.visit.permitNumber,
      e.linkedPo?.poNumber,
      e.linkedQuote?.quoteNumber,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  // Deduplicated commercial POs & Quotes for the active period
  // Include POs/Quotes directly linked to visits in the period, plus POs/Quotes dated in the period
  // for the filtered contractor/building so commercial numbers accurately tie into Cost, Quotes & POs.
  const periodPoMap = new Map<string, PurchaseOrderRecord>();
  const periodQuoteMap = new Map<string, ContractorQuote>();

  for (const e of periodScopedVisits) {
    if (e.linkedPo && e.linkedPo.status !== 'cancelled' && e.linkedPo.status !== 'rejected') {
      periodPoMap.set(e.linkedPo.id, e.linkedPo);
    }
    if (
      e.linkedQuote &&
      e.linkedQuote.status !== 'superseded' &&
      e.linkedQuote.status !== 'rejected'
    ) {
      periodQuoteMap.set(e.linkedQuote.id, e.linkedQuote);
    }
  }

  // Also include contractor POs/Quotes dated in the selected period when matching contractor/building filter
  const matchesCommercialDate = (iso?: string): boolean => {
    const d = parseSafeDate(iso);
    if (!d) return false;
    if (d.getUTCFullYear() !== input.selectedYear) return false;
    if (input.periodMode === 'month' && d.getUTCMonth() !== input.selectedMonth) return false;
    return true;
  };

  for (const po of input.purchaseOrders) {
    if (po.status === 'cancelled' || po.status === 'rejected') continue;
    if (!matchesCommercialDate(po.requestedAt || po.invoiceDate || po.updatedAt)) continue;
    if (
      input.contractorFilter &&
      input.contractorFilter !== 'all' &&
      norm(po.contractorId) !== norm(input.contractorFilter) &&
      norm(po.contractorName) !== norm(input.contractorFilter)
    ) {
      continue;
    }
    if (
      input.buildingFilter &&
      input.buildingFilter !== 'all' &&
      po.building &&
      po.building !== input.buildingFilter
    ) {
      continue;
    }
    periodPoMap.set(po.id, po);
  }

  for (const quote of input.quotes) {
    if (quote.status === 'superseded' || quote.status === 'rejected') continue;
    if (!matchesCommercialDate(quote.submittedAt || quote.updatedAt)) continue;
    if (
      input.contractorFilter &&
      input.contractorFilter !== 'all' &&
      norm(quote.contractorId) !== norm(input.contractorFilter) &&
      norm(quote.contractorName) !== norm(input.contractorFilter)
    ) {
      continue;
    }
    if (
      input.buildingFilter &&
      input.buildingFilter !== 'all' &&
      quote.building &&
      quote.building !== input.buildingFilter
    ) {
      continue;
    }
    periodQuoteMap.set(quote.id, quote);
  }

  const periodPos = Array.from(periodPoMap.values());
  const periodQuotes = Array.from(periodQuoteMap.values());

  const totalPoCommittedGbp = roundMoney(periodPos.reduce((s, po) => s + getPoGross(po), 0));
  const totalInvoicedGbp = roundMoney(periodPos.reduce((s, po) => s + getPoInvoiced(po), 0));
  const totalQuotedFromQuotes = periodQuotes.reduce((s, qt) => s + getQuoteGross(qt), 0);
  const quotedFromPosWithoutQuote = periodPos
    .filter((po) => !po.quoteId || !periodQuoteMap.has(po.quoteId))
    .reduce((s, po) => s + Math.max(0, Number(po.quotedAmount || 0)), 0);
  const totalQuotedGbp = roundMoney(totalQuotedFromQuotes + quotedFromPosWithoutQuote);

  const quoteToPoVarianceGbp =
    totalQuotedGbp > 0 && totalPoCommittedGbp > 0
      ? roundMoney(totalPoCommittedGbp - totalQuotedGbp)
      : 0;
  const poToInvoiceVarianceGbp =
    totalPoCommittedGbp > 0 && totalInvoicedGbp > 0
      ? roundMoney(totalInvoicedGbp - totalPoCommittedGbp)
      : 0;

  const costBreakdown = computePoCostBreakdown(periodPos);

  // KPI counts
  const onSiteNowCount = allEnriched.filter((e) => e.visit.gateStatus === 'on_site').length;
  const periodVisitCount = periodScopedVisits.length;
  const nonBlockedVisits = periodScopedVisits.filter((e) => e.visit.gateStatus !== 'blocked');
  const totalVerifiedMinutes = nonBlockedVisits.reduce((s, e) => s + e.durationMinutes, 0);
  const avgVisitMinutes =
    nonBlockedVisits.length > 0 ? Math.round(totalVerifiedMinutes / nonBlockedVisits.length) : 0;
  const blockedCount = periodScopedVisits.filter((e) => e.visit.gateStatus === 'blocked').length;
  const unlinkedVisitsCount = periodScopedVisits.filter(
    (e) => e.commercialStatus === 'unlinked_no_po' || e.commercialStatus === 'quoted_only'
  ).length;
  const uniqueContractorsCount = new Set(
    periodScopedVisits.map((e) => norm(e.visit.contractorName))
  ).size;
  const uniqueBuildingsCount = new Set(
    periodScopedVisits.map((e) => e.visit.building).filter(Boolean)
  ).size;

  const effectiveCostPerHourGbp =
    totalVerifiedMinutes > 0 && totalPoCommittedGbp > 0
      ? roundMoney(totalPoCommittedGbp / (totalVerifiedMinutes / 60))
      : null;

  // 1. Daily Buckets for Selected Month (1..daysInMonth)
  const daysInMonth = new Date(Date.UTC(input.selectedYear, input.selectedMonth + 1, 0)).getUTCDate();
  const dailyBuckets: MonthlyDayBucket[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(Date.UTC(input.selectedYear, input.selectedMonth, day));
    const dayVisits = yearScopedVisits.filter(
      (e) => e.monthIndex === input.selectedMonth && e.dayOfMonth === day
    );
    const dayPoIds = new Set<string>();
    let dayPoGbp = 0;
    let dayInvGbp = 0;
    let dayQuoteGbp = 0;
    const dayQuoteIds = new Set<string>();
    for (const v of dayVisits) {
      if (v.linkedPo && !dayPoIds.has(v.linkedPo.id)) {
        dayPoIds.add(v.linkedPo.id);
        dayPoGbp += getPoGross(v.linkedPo);
        dayInvGbp += getPoInvoiced(v.linkedPo);
      }
      if (v.linkedQuote && !dayQuoteIds.has(v.linkedQuote.id)) {
        dayQuoteIds.add(v.linkedQuote.id);
        dayQuoteGbp += getQuoteGross(v.linkedQuote);
      }
    }
    dailyBuckets.push({
      day,
      isoDate: dt.toISOString().slice(0, 10),
      weekdayShort: WEEKDAY_SHORT[dt.getUTCDay()],
      visitCount: dayVisits.length,
      onSiteNowCount: dayVisits.filter((v) => v.visit.gateStatus === 'on_site').length,
      blockedCount: dayVisits.filter((v) => v.visit.gateStatus === 'blocked').length,
      totalMinutes: dayVisits.reduce((s, v) => s + v.durationMinutes, 0),
      poCommittedGbp: roundMoney(dayPoGbp),
      quotedGbp: roundMoney(dayQuoteGbp),
      invoicedGbp: roundMoney(dayInvGbp),
      contractorNames: Array.from(new Set(dayVisits.map((v) => v.visit.contractorName))),
      buildings: Array.from(new Set(dayVisits.map((v) => v.visit.building).filter(Boolean))),
    });
  }

  // 2. 12-Month Yearly Buckets (Jan..Dec for selectedYear)
  const monthlyBuckets: YearlyMonthBucket[] = MONTH_SHORT_LABELS.map((shortLabel, monthIndex) => {
    const mVisits = yearScopedVisits.filter((e) => e.monthIndex === monthIndex);
    const mPoMap = new Map<string, PurchaseOrderRecord>();
    const mQuoteMap = new Map<string, ContractorQuote>();
    for (const e of mVisits) {
      if (e.linkedPo && e.linkedPo.status !== 'cancelled' && e.linkedPo.status !== 'rejected') {
        mPoMap.set(e.linkedPo.id, e.linkedPo);
      }
      if (
        e.linkedQuote &&
        e.linkedQuote.status !== 'superseded' &&
        e.linkedQuote.status !== 'rejected'
      ) {
        mQuoteMap.set(e.linkedQuote.id, e.linkedQuote);
      }
    }
    // Include POs/Quotes dated in this month (matching filters)
    for (const po of input.purchaseOrders) {
      if (po.status === 'cancelled' || po.status === 'rejected') continue;
      const d = parseSafeDate(po.requestedAt || po.invoiceDate || po.updatedAt);
      if (!d || d.getUTCFullYear() !== input.selectedYear || d.getUTCMonth() !== monthIndex) {
        continue;
      }
      if (
        input.contractorFilter &&
        input.contractorFilter !== 'all' &&
        norm(po.contractorId) !== norm(input.contractorFilter) &&
        norm(po.contractorName) !== norm(input.contractorFilter)
      ) {
        continue;
      }
      if (
        input.buildingFilter &&
        input.buildingFilter !== 'all' &&
        po.building &&
        po.building !== input.buildingFilter
      ) {
        continue;
      }
      mPoMap.set(po.id, po);
    }
    for (const qt of input.quotes) {
      if (qt.status === 'superseded' || qt.status === 'rejected') continue;
      const d = parseSafeDate(qt.submittedAt || qt.updatedAt);
      if (!d || d.getUTCFullYear() !== input.selectedYear || d.getUTCMonth() !== monthIndex) {
        continue;
      }
      if (
        input.contractorFilter &&
        input.contractorFilter !== 'all' &&
        norm(qt.contractorId) !== norm(input.contractorFilter) &&
        norm(qt.contractorName) !== norm(input.contractorFilter)
      ) {
        continue;
      }
      if (
        input.buildingFilter &&
        input.buildingFilter !== 'all' &&
        qt.building &&
        qt.building !== input.buildingFilter
      ) {
        continue;
      }
      mQuoteMap.set(qt.id, qt);
    }

    const mPos = Array.from(mPoMap.values());
    const mQuotes = Array.from(mQuoteMap.values());
    const poGbp = roundMoney(mPos.reduce((s, po) => s + getPoGross(po), 0));
    const invGbp = roundMoney(mPos.reduce((s, po) => s + getPoInvoiced(po), 0));
    const qtGbp = roundMoney(
      mQuotes.reduce((s, qt) => s + getQuoteGross(qt), 0) +
        mPos
          .filter((po) => !po.quoteId || !mQuoteMap.has(po.quoteId))
          .reduce((s, po) => s + Math.max(0, Number(po.quotedAmount || 0)), 0)
    );

    return {
      monthIndex,
      shortLabel,
      fullLabel: MONTH_FULL_LABELS[monthIndex],
      visitCount: mVisits.length,
      uniqueContractors: new Set(mVisits.map((v) => norm(v.visit.contractorName))).size,
      onSiteNowCount: mVisits.filter((v) => v.visit.gateStatus === 'on_site').length,
      blockedCount: mVisits.filter((v) => v.visit.gateStatus === 'blocked').length,
      unlinkedCount: mVisits.filter(
        (v) => v.commercialStatus === 'unlinked_no_po' || v.commercialStatus === 'quoted_only'
      ).length,
      totalMinutes: mVisits.reduce((s, v) => s + v.durationMinutes, 0),
      quotedGbp: qtGbp,
      poCommittedGbp: poGbp,
      invoicedGbp: invGbp,
    };
  });

  // 3. Building / Location Presence Breakdown ("Where they were onsite")
  const buildingMap = new Map<string, EnrichedContractorVisit[]>();
  for (const e of periodScopedVisits) {
    const b = e.visit.building || 'Unassigned Site';
    const arr = buildingMap.get(b) || [];
    arr.push(e);
    buildingMap.set(b, arr);
  }
  const buildingPresence: BuildingPresenceSummary[] = Array.from(buildingMap.entries())
    .map(([building, bVisits]) => {
      const poIds = new Set<string>();
      const quoteIds = new Set<string>();
      let poGbp = 0;
      let invGbp = 0;
      let qtGbp = 0;
      for (const e of bVisits) {
        if (e.linkedPo && !poIds.has(e.linkedPo.id)) {
          poIds.add(e.linkedPo.id);
          poGbp += getPoGross(e.linkedPo);
          invGbp += getPoInvoiced(e.linkedPo);
        }
        if (e.linkedQuote && !quoteIds.has(e.linkedQuote.id)) {
          quoteIds.add(e.linkedQuote.id);
          qtGbp += getQuoteGross(e.linkedQuote);
        }
      }
      return {
        building,
        locations: Array.from(
          new Set(bVisits.map((e) => e.visit.location).filter(Boolean) as string[])
        ).slice(0, 6),
        visitCount: bVisits.length,
        onSiteNowCount: bVisits.filter((e) => e.visit.gateStatus === 'on_site').length,
        blockedCount: bVisits.filter((e) => e.visit.gateStatus === 'blocked').length,
        totalMinutes: bVisits.reduce((s, e) => s + e.durationMinutes, 0),
        uniqueContractors: new Set(bVisits.map((e) => norm(e.visit.contractorName))).size,
        poCommittedGbp: roundMoney(poGbp),
        quotedGbp: roundMoney(qtGbp),
        invoicedGbp: roundMoney(invGbp),
        sharePct:
          periodVisitCount > 0 ? Math.round((bVisits.length / periodVisitCount) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.visitCount - a.visitCount || b.poCommittedGbp - a.poCommittedGbp);

  // 4. Contractor Rollup Matrix (Jan-Dec dots + Attendance + Quotes + POs + Cost)
  const contractorGroups = new Map<
    string,
    {
      contractor: ContractorSupplier | null;
      contractorId?: string;
      contractorName: string;
      periodVisits: EnrichedContractorVisit[];
      yearVisits: EnrichedContractorVisit[];
    }
  >();

  for (const e of yearScopedVisits) {
    const key = e.contractor?.id || e.visit.contractorId || norm(e.visit.contractorName);
    const existing = contractorGroups.get(key) || {
      contractor: e.contractor,
      contractorId: e.contractor?.id || e.visit.contractorId,
      contractorName: e.contractor?.companyName || e.visit.contractorName,
      periodVisits: [],
      yearVisits: [],
    };
    existing.yearVisits.push(e);
    if (input.periodMode === 'year' || e.monthIndex === input.selectedMonth) {
      existing.periodVisits.push(e);
    }
    contractorGroups.set(key, existing);
  }

  const contractorRollups: ContractorAttendanceRollup[] = Array.from(contractorGroups.entries())
    .map(([key, g]) => {
      const monthlyVisitCounts = new Array<number>(12).fill(0);
      for (const yv of g.yearVisits) {
        monthlyVisitCounts[yv.monthIndex] += 1;
      }

      const cPoMap = new Map<string, PurchaseOrderRecord>();
      const cQuoteMap = new Map<string, ContractorQuote>();
      for (const pv of g.periodVisits) {
        if (pv.linkedPo && pv.linkedPo.status !== 'cancelled' && pv.linkedPo.status !== 'rejected') {
          cPoMap.set(pv.linkedPo.id, pv.linkedPo);
        }
        if (
          pv.linkedQuote &&
          pv.linkedQuote.status !== 'superseded' &&
          pv.linkedQuote.status !== 'rejected'
        ) {
          cQuoteMap.set(pv.linkedQuote.id, pv.linkedQuote);
        }
      }
      // Include period POs/Quotes for this contractor
      for (const po of periodPos) {
        if (
          (g.contractorId && po.contractorId === g.contractorId) ||
          norm(po.contractorName) === norm(g.contractorName)
        ) {
          cPoMap.set(po.id, po);
        }
      }
      for (const qt of periodQuotes) {
        if (
          (g.contractorId && qt.contractorId === g.contractorId) ||
          norm(qt.contractorName) === norm(g.contractorName)
        ) {
          cQuoteMap.set(qt.id, qt);
        }
      }

      const cPos = Array.from(cPoMap.values());
      const cQuotes = Array.from(cQuoteMap.values());
      const poCommittedGbp = roundMoney(cPos.reduce((s, po) => s + getPoGross(po), 0));
      const invoicedGbp = roundMoney(cPos.reduce((s, po) => s + getPoInvoiced(po), 0));
      const quotedGbp = roundMoney(
        cQuotes.reduce((s, qt) => s + getQuoteGross(qt), 0) +
          cPos
            .filter((po) => !po.quoteId || !cQuoteMap.has(po.quoteId))
            .reduce((s, po) => s + Math.max(0, Number(po.quotedAmount || 0)), 0)
      );
      const totalMinutes = g.periodVisits.reduce((s, e) => s + e.durationMinutes, 0);
      const costPerHourGbp =
        totalMinutes > 0 && poCommittedGbp > 0
          ? roundMoney(poCommittedGbp / (totalMinutes / 60))
          : null;
      const varianceGbp =
        quotedGbp > 0 && poCommittedGbp > 0 ? roundMoney(poCommittedGbp - quotedGbp) : 0;

      return {
        key,
        contractorId: g.contractorId,
        contractor: g.contractor,
        contractorName: g.contractorName,
        tradeCategory: g.contractor?.tradeCategory || 'Approved Contractor',
        onSiteNowCount: g.yearVisits.filter((v) => v.visit.gateStatus === 'on_site').length,
        visitCount: g.periodVisits.length,
        blockedCount: g.periodVisits.filter((v) => v.visit.gateStatus === 'blocked').length,
        unlinkedCount: g.periodVisits.filter(
          (v) => v.commercialStatus === 'unlinked_no_po' || v.commercialStatus === 'quoted_only'
        ).length,
        totalMinutes,
        monthlyVisitCounts,
        buildingsVisited: Array.from(
          new Set(g.periodVisits.map((v) => v.visit.building).filter(Boolean))
        ),
        quoteCount: cQuotes.length,
        quotedGbp,
        poCount: cPos.length,
        poCommittedGbp,
        invoicedGbp,
        varianceGbp,
        costPerHourGbp,
        costBreakdown: computePoCostBreakdown(cPos),
        lastVisitAt: g.yearVisits[0]?.visit.signedInAt || null,
      };
    })
    .filter((r) => (input.periodMode === 'month' ? r.visitCount > 0 || r.poCount > 0 : true))
    .sort((a, b) => b.onSiteNowCount - a.onSiteNowCount || b.poCommittedGbp - a.poCommittedGbp || b.visitCount - a.visitCount);

  const periodLabel =
    input.periodMode === 'month'
      ? `${MONTH_FULL_LABELS[input.selectedMonth]} ${input.selectedYear}`
      : `Full Year ${input.selectedYear}`;

  return {
    periodMode: input.periodMode,
    selectedYear: input.selectedYear,
    selectedMonth: input.selectedMonth,
    periodLabel,
    onSiteNowCount,
    periodVisitCount,
    uniqueContractorsCount,
    uniqueBuildingsCount,
    totalVerifiedMinutes,
    avgVisitMinutes,
    blockedCount,
    unlinkedVisitsCount,
    totalQuotedGbp,
    totalPoCommittedGbp,
    totalInvoicedGbp,
    quoteToPoVarianceGbp,
    poToInvoiceVarianceGbp,
    effectiveCostPerHourGbp,
    costBreakdown,
    dailyBuckets,
    monthlyBuckets,
    buildingPresence,
    contractorRollups,
    enrichedVisits: filteredLogVisits,
    allPeriodVisitsCount: periodScopedVisits.length,
    availableYears,
    availableBuildings,
  };
}

/**
 * Computes a quick attendance summary for a single contractor (used in Vendor Directory & Contractor Passport).
 */
export function computeSingleContractorAttendanceSummary(input: {
  contractor: ContractorSupplier;
  visits: ContractorSiteVisitRecord[];
  year: number;
  now?: Date;
}): {
  onSiteNowCount: number;
  yearVisitCount: number;
  yearTotalMinutes: number;
  blockedCount: number;
  monthlyCounts: number[];
  buildingsVisited: string[];
  recentVisits: ContractorSiteVisitRecord[];
} {
  const now = input.now || new Date();
  const cKey = norm(input.contractor.companyName);
  const matched = input.visits
    .filter(
      (v) =>
        (v.contractorId && v.contractorId === input.contractor.id) ||
        norm(v.contractorName) === cKey
    )
    .sort((a, b) => (b.signedInAt || '').localeCompare(a.signedInAt || ''));

  const monthlyCounts = new Array<number>(12).fill(0);
  let yearVisitCount = 0;
  let yearTotalMinutes = 0;
  let blockedCount = 0;
  const buildings = new Set<string>();

  for (const v of matched) {
    const dt = parseSafeDate(v.signedInAt);
    if (!dt || dt.getUTCFullYear() !== input.year) continue;
    yearVisitCount += 1;
    monthlyCounts[dt.getUTCMonth()] += 1;
    if (v.building) buildings.add(v.building);
    if (v.gateStatus === 'blocked') {
      blockedCount += 1;
    } else {
      yearTotalMinutes +=
        v.durationMinutes != null && v.durationMinutes > 0
          ? v.durationMinutes
          : computeVisitDurationMinutes(v.signedInAt, v.signedOutAt, now);
    }
  }

  return {
    onSiteNowCount: matched.filter((v) => v.gateStatus === 'on_site').length,
    yearVisitCount,
    yearTotalMinutes,
    blockedCount,
    monthlyCounts,
    buildingsVisited: Array.from(buildings),
    recentVisits: matched.slice(0, 8),
  };
}

/**
 * Generates an RFC 4180 CSV export of the Contractor On-Site Log & Commercial Ledger.
 */
export function buildAttendanceLedgerCsv(snapshot: ContractorAttendanceSnapshot): string {
  const headers = [
    'Date',
    'Badge Code',
    'Contractor',
    'Engineer',
    'Gate Status',
    'Building',
    'Location',
    'Linked Asset',
    'Purpose',
    'Time In',
    'Time Out',
    'Verified Duration',
    'Permit Ref',
    'Quote Ref',
    'Quoted (GBP)',
    'PO Ref',
    'PO Committed (GBP)',
    'Invoiced (GBP)',
    'Variance (GBP)',
  ];
  const esc = (v: string | number | undefined | null) => {
    const str = String(v ?? '');
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const rows = snapshot.enrichedVisits.map((e) =>
    [
      e.visitDate.toISOString().slice(0, 10),
      e.visit.badgeCode,
      e.visit.contractorName,
      e.visit.engineerName,
      e.visit.gateStatus === 'on_site'
        ? 'On Site Now'
        : e.visit.gateStatus === 'blocked'
        ? 'Blocked at Gate'
        : 'Signed Out',
      e.visit.building,
      e.visit.location || '',
      e.visit.assetCode || '',
      e.visit.purpose,
      e.visit.signedInAt.slice(11, 16),
      e.visit.signedOutAt ? e.visit.signedOutAt.slice(11, 16) : e.visit.gateStatus === 'on_site' ? 'Still On Site' : '',
      e.visit.gateStatus === 'blocked' ? '0m' : formatDurationHm(e.durationMinutes),
      e.permit?.permitNumber || e.visit.permitNumber || '',
      e.linkedQuote?.quoteNumber || '',
      e.quotedGbp > 0 ? e.quotedGbp.toFixed(2) : '',
      e.linkedPo?.poNumber || e.visit.purchaseOrderNumber || '',
      e.poCommittedGbp > 0 ? e.poCommittedGbp.toFixed(2) : '',
      e.invoicedGbp > 0 ? e.invoicedGbp.toFixed(2) : '',
      e.varianceGbp !== 0 ? e.varianceGbp.toFixed(2) : '',
    ]
      .map(esc)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

/**
 * Generates an executive A4 Landscape PDF report of Contractor On-Site Attendance & Commercial Spend.
 */
export async function exportAttendanceLedgerPdf(
  snapshot: ContractorAttendanceSnapshot,
  companyName: string
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const autoTableMod = await import('jspdf-autotable');
  const autoTable = autoTableMod.default || (autoTableMod as unknown as (...args: unknown[]) => void);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const fmtGbp = (v: number) =>
    `£${(Number(v) || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, 297, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`CONTRACTOR ON-SITE LOG & COMMERCIAL LEDGER — ${snapshot.periodLabel.toUpperCase()}`, 14, 11);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `${companyName}  |  Generated ${new Date().toLocaleString('en-GB')}  |  Estates CAFM Admin & Manager Report`,
    14,
    18
  );

  doc.setTextColor(17, 24, 39);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Visits: ${snapshot.periodVisitCount}   |   Verified On-Site Time: ${formatDurationHm(snapshot.totalVerifiedMinutes)}   |   Quoted: ${fmtGbp(snapshot.totalQuotedGbp)}   |   PO Committed: ${fmtGbp(snapshot.totalPoCommittedGbp)}   |   Invoiced: ${fmtGbp(snapshot.totalInvoicedGbp)}`,
    14,
    32
  );

  autoTable(doc, {
    startY: 37,
    head: [[
      'Date',
      'Contractor & Engineer',
      'Building & Location',
      'Time / Duration',
      'Status',
      'Permit / Asset',
      'Quote',
      'PO & Cost',
    ]],
    body: snapshot.enrichedVisits.slice(0, 120).map((e) => [
      e.visitDate.toISOString().slice(0, 10),
      `${e.visit.contractorName}\n${e.visit.engineerName} (${e.visit.badgeCode})`,
      `${e.visit.building}${e.visit.location ? `\n${e.visit.location}` : ''}`,
      `${e.visit.signedInAt.slice(11, 16)}${e.visit.signedOutAt ? `–${e.visit.signedOutAt.slice(11, 16)}` : '–Now'}\n${e.visit.gateStatus === 'blocked' ? 'Blocked' : formatDurationHm(e.durationMinutes)}`,
      e.visit.gateStatus === 'on_site'
        ? 'On Site'
        : e.visit.gateStatus === 'blocked'
        ? 'Blocked'
        : 'Signed Out',
      `${e.permit?.permitNumber || e.visit.permitNumber || 'Standard'}\n${e.visit.assetCode || '—'}`,
      e.linkedQuote ? `${e.linkedQuote.quoteNumber}\n${fmtGbp(e.quotedGbp)}` : '—',
      e.linkedPo
        ? `${e.linkedPo.poNumber}\nPO ${fmtGbp(e.poCommittedGbp)}${e.invoicedGbp > 0 ? ` / Inv ${fmtGbp(e.invoicedGbp)}` : ''}`
        : 'No PO Linked',
    ]),
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    headStyles: { fillColor: [17, 24, 39], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 249, 250] },
  });

  doc.save(
    `${companyName.replace(/[^a-zA-Z0-9]+/g, '_')}_Contractor_OnSite_Ledger_${snapshot.periodLabel.replace(/\s+/g, '_')}.pdf`
  );
}
