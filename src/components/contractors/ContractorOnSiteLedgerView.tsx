import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  MapPin,
  Plus,
  PoundSterling,
  QrCode,
  Receipt,
  Search,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  ContractorQuote,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  PermitToWorkRecord,
  PurchaseOrderRecord,
} from '../../types';
import {
  MONTH_FULL_LABELS,
  MONTH_SHORT_LABELS,
  buildAttendanceLedgerCsv,
  buildContractorAttendanceSnapshot,
  exportAttendanceLedgerPdf,
  type AttendancePeriodMode,
  type EnrichedContractorVisit,
} from '../../utils/contractorAttendanceEngine';
import { formatDurationHm } from '../../utils/permitToWorkEngine';
import { formatGbp } from '../../services/jobCostingService';
import { CostBreakdownBar } from '../shared/CostBreakdownBar';
import type { PurchaseOrderPrefillContext } from '../finance/PurchaseOrderModal';

export interface ContractorOnSiteLedgerViewProps {
  companyName: string;
  canAccess: boolean;
  canCreatePo?: boolean;
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  permits: PermitToWorkRecord[];
  visits: ContractorSiteVisitRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  quotes: ContractorQuote[];
  initialContractorFilter?: string;
  onOpenContractorPassport?: (contractor: ContractorSupplier) => void;
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onOpenPurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onOpenQuote?: (quote: ContractorQuote) => void;
  onRaisePoForVisit?: (prefill: PurchaseOrderPrefillContext) => void;
  onOpenPermitsGate?: () => void;
  onOpenJobCosting?: (tab: 'pos' | 'quotes') => void;
}

function formatUkDateShort(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatCompactGbp(value: number): string {
  if (value >= 10000) return `£${(value / 1000).toFixed(1)}k`;
  if (value >= 1000) return `£${(value / 1000).toFixed(2)}k`;
  return `£${Math.round(value)}`;
}

export const ContractorOnSiteLedgerView: React.FC<ContractorOnSiteLedgerViewProps> = ({
  companyName,
  canAccess,
  canCreatePo = false,
  contractors,
  assets,
  permits,
  visits,
  purchaseOrders,
  quotes,
  initialContractorFilter = 'all',
  onOpenContractorPassport,
  onOpenAssetPassport,
  onOpenPurchaseOrder,
  onOpenQuote,
  onRaisePoForVisit,
  onOpenPermitsGate,
  onOpenJobCosting,
}) => {
  const now = useMemo(() => new Date(), []);
  const [periodMode, setPeriodMode] = useState<AttendancePeriodMode>('year');
  const [selectedYear, setSelectedYear] = useState<number>(() => now.getUTCFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => now.getUTCMonth());
  const [contractorFilter, setContractorFilter] = useState<string>(initialContractorFilter);
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'on_site' | 'signed_out' | 'blocked' | 'unlinked_no_po'
  >('all');
  const [dayFilter, setDayFilter] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Sync external contractor filter changes (e.g. "View in On-Site Log" from Contractor Passport)
  React.useEffect(() => {
    if (initialContractorFilter) {
      setContractorFilter(initialContractorFilter);
    }
  }, [initialContractorFilter]);

  const snapshot = useMemo(
    () =>
      buildContractorAttendanceSnapshot({
        visits,
        contractors,
        assets,
        permits,
        purchaseOrders,
        quotes,
        periodMode,
        selectedYear,
        selectedMonth,
        contractorFilter,
        buildingFilter,
        statusFilter,
        dayFilter,
        searchQuery,
        now,
      }),
    [
      visits,
      contractors,
      assets,
      permits,
      purchaseOrders,
      quotes,
      periodMode,
      selectedYear,
      selectedMonth,
      contractorFilter,
      buildingFilter,
      statusFilter,
      dayFilter,
      searchQuery,
      now,
    ]
  );

  // RBAC Gate — Admin & Manager only
  if (!canAccess) {
    return (
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-10 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="text-base font-bold text-[#111827] dark:text-white">
          Admin &amp; Manager Access Required
        </h2>
        <p className="text-xs text-[#6B7280] dark:text-slate-400 max-w-md mx-auto">
          The Contractor On-Site Log &amp; Commercial Cost Guide contains supplier quotes, Purchase Orders, and verified attendance spend and is restricted to Estates Administrators and Managers.
        </p>
      </div>
    );
  }

  const handleStepPeriod = (delta: -1 | 1) => {
    setDayFilter(null);
    if (periodMode === 'year') {
      setSelectedYear((y) => y + delta);
    } else {
      const next = selectedMonth + delta;
      if (next < 0) {
        setSelectedMonth(11);
        setSelectedYear((y) => y - 1);
      } else if (next > 11) {
        setSelectedMonth(0);
        setSelectedYear((y) => y + 1);
      } else {
        setSelectedMonth(next);
      }
    }
  };

  const handleResetToCurrent = () => {
    setSelectedYear(now.getUTCFullYear());
    setSelectedMonth(now.getUTCMonth());
    setDayFilter(null);
  };

  const handleExportCsv = () => {
    const csv = buildAttendanceLedgerCsv(snapshot);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${companyName.replace(/[^a-zA-Z0-9]+/g, '_')}_Contractor_OnSite_Log_${snapshot.periodLabel.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = async () => {
    try {
      setIsExportingPdf(true);
      await exportAttendanceLedgerPdf(snapshot, companyName);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleRaisePoClick = (entry: EnrichedContractorVisit) => {
    if (!onRaisePoForVisit) return;
    onRaisePoForVisit({
      sourceType: entry.visit.reactiveJobId ? 'reactive' : 'general',
      title: `${entry.visit.contractorName} — ${entry.visit.purpose}`.slice(0, 120),
      description: `Raised from Contractor Sign-In Log (${entry.visit.badgeCode}, ${formatUkDateShort(entry.visitDate)}, ${entry.visit.building}${entry.visit.location ? ` · ${entry.visit.location}` : ''}, verified on-site time: ${formatDurationHm(entry.durationMinutes)}).`,
      contractorId: entry.contractor?.id || entry.visit.contractorId,
      contractorName: entry.visit.contractorName,
      assetId: entry.asset?.id || entry.visit.assetId,
      assetCode: entry.asset?.assetCode || entry.visit.assetCode,
      building: entry.visit.building,
      reactiveJobId: entry.visit.reactiveJobId,
      reactiveJobRef: entry.visit.reactiveJobRef,
      calloutId: entry.visit.calloutId,
      calloutRef: entry.visit.calloutRef,
    });
  };

  // Visual chart maxima
  const maxDailyVisits = Math.max(1, ...snapshot.dailyBuckets.map((d) => d.visitCount));
  const maxMonthlyVisits = Math.max(1, ...snapshot.monthlyBuckets.map((m) => m.visitCount));
  const maxMonthlySpend = Math.max(
    1,
    ...snapshot.monthlyBuckets.map((m) => Math.max(m.poCommittedGbp, m.quotedGbp, m.invoicedGbp))
  );
  const maxCommercialFunnel = Math.max(
    1,
    snapshot.totalQuotedGbp,
    snapshot.totalPoCommittedGbp,
    snapshot.totalInvoicedGbp
  );

  const peakVisitMonth = useMemo(() => {
    const sorted = [...snapshot.monthlyBuckets].sort((a, b) => b.visitCount - a.visitCount);
    return sorted[0]?.visitCount > 0 ? sorted[0] : null;
  }, [snapshot.monthlyBuckets]);

  const peakSpendMonth = useMemo(() => {
    const sorted = [...snapshot.monthlyBuckets].sort((a, b) => b.poCommittedGbp - a.poCommittedGbp);
    return sorted[0]?.poCommittedGbp > 0 ? sorted[0] : null;
  }, [snapshot.monthlyBuckets]);

  const hasActiveFilters =
    contractorFilter !== 'all' ||
    buildingFilter !== 'all' ||
    statusFilter !== 'all' ||
    dayFilter !== null ||
    searchQuery.trim().length > 0;

  return (
    <div id="contractor-onsite-ledger-view" className="space-y-4">
      {/* Header Bar */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 px-5 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold tracking-tight text-[#111827] dark:text-white">
              Contractor On-Site Log &amp; Commercial Guide
            </h1>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-[#111827] dark:text-slate-200 border border-[#E5E7EB] dark:border-slate-700">
              Admin &amp; Manager
            </span>
            {snapshot.onSiteNowCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{snapshot.onSiteNowCount} On Site Now</span>
              </span>
            )}
          </div>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
            Who is on site, when they attended, where they worked, and how every visit connects to Quotes, Purchase Orders, and Invoiced Costs.
          </p>
        </div>

        {/* Period Switcher + Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Monthly / Yearly Toggle */}
          <div
            className="inline-flex items-center rounded-lg bg-[#F3F4F6] dark:bg-slate-950 p-1 border border-[#E5E7EB] dark:border-slate-800"
            role="group"
            aria-label="Select attendance reporting period"
          >
            <button
              type="button"
              id="ledger-mode-month"
              onClick={() => {
                setPeriodMode('month');
                setDayFilter(null);
              }}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                periodMode === 'month'
                  ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-xs'
                  : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              id="ledger-mode-year"
              onClick={() => {
                setPeriodMode('year');
                setDayFilter(null);
              }}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                periodMode === 'year'
                  ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-xs'
                  : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
              }`}
            >
              Yearly
            </button>
          </div>

          {/* Date Stepper */}
          <div className="inline-flex items-center rounded-lg bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 overflow-hidden">
            <button
              type="button"
              onClick={() => handleStepPeriod(-1)}
              className="px-2 py-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Previous period"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {periodMode === 'month' ? (
              <select
                aria-label="Select month"
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(Number(e.target.value));
                  setDayFilter(null);
                }}
                className="px-2 py-1.5 text-xs font-semibold bg-transparent text-[#111827] dark:text-white outline-none cursor-pointer"
              >
                {MONTH_FULL_LABELS.map((label, idx) => (
                  <option key={label} value={idx}>
                    {label}
                  </option>
                ))}
              </select>
            ) : null}
            <select
              aria-label="Select year"
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(Number(e.target.value));
                setDayFilter(null);
              }}
              className="px-2 py-1.5 text-xs font-semibold bg-transparent text-[#111827] dark:text-white outline-none cursor-pointer border-l border-[#E5E7EB] dark:border-slate-800"
            >
              {snapshot.availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleStepPeriod(1)}
              className="px-2 py-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800 border-l border-[#E5E7EB] dark:border-slate-800 cursor-pointer"
              aria-label="Next period"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetToCurrent}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#6B7280] dark:text-slate-300 cursor-pointer"
          >
            Current
          </button>

          <button
            type="button"
            id="ledger-export-csv-btn"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            id="ledger-export-pdf-btn"
            disabled={isExportingPdf}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <span>{isExportingPdf ? 'Exporting…' : 'PDF Report'}</span>
          </button>

          {onOpenPermitsGate && (
            <button
              type="button"
              onClick={onOpenPermitsGate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Live Gate</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Strip Executive KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Visits & Coverage */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              Sign-Ins ({snapshot.periodLabel})
            </span>
            <Users className="w-3.5 h-3.5 text-[#6B7280]" />
          </div>
          <div className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white tabular-nums">
            {snapshot.periodVisitCount}
          </div>
          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
            {snapshot.uniqueContractorsCount} contractors across {snapshot.uniqueBuildingsCount}{' '}
            {snapshot.uniqueBuildingsCount === 1 ? 'building' : 'buildings'}
          </div>
        </div>

        {/* Card 2: Verified On-Site Hours */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              Verified On-Site Time
            </span>
            <Clock className="w-3.5 h-3.5 text-[#6B7280]" />
          </div>
          <div className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white tabular-nums">
            {formatDurationHm(snapshot.totalVerifiedMinutes)}
          </div>
          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
            Avg {formatDurationHm(snapshot.avgVisitMinutes)}/visit
            {snapshot.effectiveCostPerHourGbp != null
              ? ` · ${formatGbp(snapshot.effectiveCostPerHourGbp)}/hr`
              : ''}
          </div>
        </div>

        {/* Card 3: Linked Commercial Spend (Quotes -> POs -> Invoiced) */}
        <div
          className={`p-4 rounded-xl bg-white dark:bg-slate-900 border space-y-1 ${
            snapshot.quoteToPoVarianceGbp > 0
              ? 'border-amber-300 dark:border-amber-800 border-t-4 border-t-amber-500'
              : 'border-[#E5E7EB] dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              PO Spend Tied to Visits
            </span>
            <PoundSterling className="w-3.5 h-3.5 text-[#6B7280]" />
          </div>
          <div className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white tabular-nums font-mono">
            {formatGbp(snapshot.totalPoCommittedGbp)}
          </div>
          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
            <span>Quoted {formatCompactGbp(snapshot.totalQuotedGbp)}</span>
            <span>·</span>
            <span>Inv {formatCompactGbp(snapshot.totalInvoicedGbp)}</span>
            {snapshot.quoteToPoVarianceGbp > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                +{formatCompactGbp(snapshot.quoteToPoVarianceGbp)} vs quote
              </span>
            )}
          </div>
        </div>

        {/* Card 4: Commercial & Compliance Exceptions */}
        <button
          type="button"
          onClick={() =>
            setStatusFilter(
              snapshot.unlinkedVisitsCount > 0
                ? 'unlinked_no_po'
                : snapshot.blockedCount > 0
                ? 'blocked'
                : 'all'
            )
          }
          className={`text-left p-4 rounded-xl bg-white dark:bg-slate-900 border transition-colors cursor-pointer space-y-1 ${
            snapshot.blockedCount > 0
              ? 'border-rose-300 dark:border-rose-800 border-t-4 border-t-rose-600'
              : snapshot.unlinkedVisitsCount > 0
              ? 'border-amber-300 dark:border-amber-800 border-t-4 border-t-amber-500'
              : 'border-[#E5E7EB] dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              Unlinked Visits / Gate Alerts
            </span>
            {(snapshot.unlinkedVisitsCount > 0 || snapshot.blockedCount > 0) && (
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  snapshot.blockedCount > 0
                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                }`}
              >
                Review
              </span>
            )}
          </div>
          <div className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white tabular-nums">
            {snapshot.unlinkedVisitsCount + snapshot.blockedCount}
          </div>
          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
            {snapshot.unlinkedVisitsCount} without PO · {snapshot.blockedCount} blocked at gate
          </div>
        </button>
      </div>

      {/* VISUAL GUIDE ROW: Monthly Day-by-Day OR Yearly 12-Month Chart + Where On Site */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left 8 Cols: Monthly / Yearly Visual Attendance & Cost Chart */}
        <section
          id="contractor-visual-attendance-guide"
          className="xl:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 flex flex-col justify-between space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#111827] dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#6B7280]" />
                <span>
                  {periodMode === 'year'
                    ? `${selectedYear} Yearly Visual Guide — On-Site Attendance vs. PO & Quote Spend`
                    : `${MONTH_FULL_LABELS[selectedMonth]} ${selectedYear} Daily On-Site Attendance & Spend`}
                </span>
              </h2>
              <p className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5">
                {periodMode === 'year'
                  ? 'Click any month column to drill into day-by-day sign-ins, locations, and linked Purchase Orders.'
                  : 'Click any day bar to filter the Who / When / Where log below to that exact date.'}
              </p>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-[#6B7280] dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#111827] dark:bg-slate-200" />
                <span>Visits</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 dark:bg-teal-400" />
                <span>PO Spend (£)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
                <span>Blocked</span>
              </span>
            </div>
          </div>

          {periodMode === 'year' ? (
            /* YEARLY 12-MONTH VISUAL GUIDE (JAN - DEC) */
            <div className="space-y-3">
              <div className="grid grid-cols-12 gap-1.5 sm:gap-2 items-end h-48 pt-6 pb-1 px-1 border-b border-[#E5E7EB] dark:border-slate-800">
                {snapshot.monthlyBuckets.map((m) => {
                  const visitHeightPct =
                    m.visitCount > 0 ? Math.max(12, Math.round((m.visitCount / maxMonthlyVisits) * 100)) : 0;
                  const spendHeightPct =
                    m.poCommittedGbp > 0
                      ? Math.max(10, Math.round((m.poCommittedGbp / maxMonthlySpend) * 100))
                      : 0;
                  const isCurrentMonth =
                    selectedYear === now.getUTCFullYear() && m.monthIndex === now.getUTCMonth();

                  return (
                    <button
                      key={m.shortLabel}
                      type="button"
                      onClick={() => {
                        setSelectedMonth(m.monthIndex);
                        setPeriodMode('month');
                        setDayFilter(null);
                      }}
                      title={`${m.fullLabel} ${selectedYear}: ${m.visitCount} visits (${formatDurationHm(m.totalMinutes)}), Quoted ${formatGbp(m.quotedGbp)}, PO ${formatGbp(m.poCommittedGbp)}, Invoiced ${formatGbp(m.invoicedGbp)}`}
                      className={`group flex flex-col items-center justify-end h-full rounded-t-lg px-0.5 transition-colors cursor-pointer ${
                        isCurrentMonth
                          ? 'bg-slate-50 dark:bg-slate-800/50 ring-1 ring-[#E5E7EB] dark:ring-slate-700'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Top value label */}
                      <div className="text-[9px] font-mono font-semibold text-[#6B7280] dark:text-slate-400 mb-1 truncate max-w-full">
                        {m.poCommittedGbp > 0
                          ? formatCompactGbp(m.poCommittedGbp)
                          : m.visitCount > 0
                          ? `${m.visitCount}v`
                          : ''}
                      </div>

                      {/* Paired Bars: Visits + PO Spend */}
                      <div className="w-full flex items-end justify-center gap-1 h-32">
                        <div
                          className={`w-2.5 sm:w-3 rounded-t-sm transition-all ${
                            m.blockedCount > 0
                              ? 'bg-rose-600'
                              : m.visitCount > 0
                              ? 'bg-[#111827] dark:bg-slate-200 group-hover:bg-slate-700'
                              : 'bg-slate-100 dark:bg-slate-800'
                          }`}
                          style={{ height: m.visitCount > 0 ? `${visitHeightPct}%` : '4px' }}
                        />
                        <div
                          className={`w-2.5 sm:w-3 rounded-t-sm transition-all ${
                            m.poCommittedGbp > 0
                              ? 'bg-teal-600 dark:bg-teal-400 group-hover:bg-teal-500'
                              : 'bg-slate-100 dark:bg-slate-800'
                          }`}
                          style={{ height: m.poCommittedGbp > 0 ? `${spendHeightPct}%` : '4px' }}
                        />
                      </div>

                      {/* Month label + visit count */}
                      <div className="mt-1.5 text-center">
                        <div
                          className={`text-[10px] font-bold ${
                            isCurrentMonth
                              ? 'text-[#111827] dark:text-teal-300'
                              : 'text-[#6B7280] dark:text-slate-400'
                          }`}
                        >
                          {m.shortLabel}
                        </div>
                        <div className="text-[9px] text-[#6B7280] dark:text-slate-500 tabular-nums">
                          {m.visitCount > 0 ? `${m.visitCount}v` : '—'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Yearly Insights Footer Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B7280] dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>
                    Peak attendance:{' '}
                    <strong className="text-[#111827] dark:text-white">
                      {peakVisitMonth
                        ? `${peakVisitMonth.fullLabel} (${peakVisitMonth.visitCount} visits · ${formatDurationHm(peakVisitMonth.totalMinutes)})`
                        : 'No visits logged'}
                    </strong>
                  </span>
                  <span>
                    Highest PO spend:{' '}
                    <strong className="text-[#111827] dark:text-white">
                      {peakSpendMonth
                        ? `${peakSpendMonth.fullLabel} (${formatGbp(peakSpendMonth.poCommittedGbp)})`
                        : '£0.00'}
                    </strong>
                  </span>
                </div>
                <span className="font-mono text-[10px]">Click any month to view daily log →</span>
              </div>
            </div>
          ) : (
            /* MONTHLY DAY-BY-DAY VISUAL GUIDE (DAYS 1..31) */
            <div className="space-y-3">
              <div className="overflow-x-auto pb-1">
                <div
                  className="grid gap-1 items-end h-44 pt-5 pb-1 border-b border-[#E5E7EB] dark:border-slate-800 min-w-[620px]"
                  style={{
                    gridTemplateColumns: `repeat(${snapshot.dailyBuckets.length}, minmax(0, 1fr))`,
                  }}
                >
                  {snapshot.dailyBuckets.map((d) => {
                    const heightPct =
                      d.visitCount > 0 ? Math.max(18, Math.round((d.visitCount / maxDailyVisits) * 100)) : 0;
                    const isSelected = dayFilter === d.day;
                    const isToday = d.isoDate === now.toISOString().slice(0, 10);

                    return (
                      <button
                        key={d.day}
                        type="button"
                        onClick={() => setDayFilter((prev) => (prev === d.day ? null : d.day))}
                        title={`${d.weekdayShort} ${d.day} ${MONTH_SHORT_LABELS[selectedMonth]}: ${d.visitCount} visits (${formatDurationHm(d.totalMinutes)})${d.poCommittedGbp > 0 ? ` · PO ${formatGbp(d.poCommittedGbp)}` : ''}${d.buildings.length ? ` · ${d.buildings.join(', ')}` : ''}`}
                        className={`flex flex-col items-center justify-end h-full rounded-t px-0.5 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-teal-50 dark:bg-teal-950/60 ring-1 ring-teal-500'
                            : isToday
                            ? 'bg-slate-50 dark:bg-slate-800/60'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        {d.visitCount > 0 && (
                          <span className="text-[9px] font-bold text-[#111827] dark:text-slate-200 mb-1 tabular-nums">
                            {d.visitCount}
                          </span>
                        )}
                        <div className="w-full flex items-end justify-center h-28">
                          <div
                            className={`w-full max-w-[14px] rounded-t-sm transition-all ${
                              d.blockedCount > 0
                                ? 'bg-rose-600'
                                : d.onSiteNowCount > 0
                                ? 'bg-emerald-600'
                                : d.poCommittedGbp > 0
                                ? 'bg-teal-600 dark:bg-teal-400'
                                : d.visitCount > 0
                                ? 'bg-[#111827] dark:bg-slate-300'
                                : 'bg-slate-100 dark:bg-slate-800'
                            }`}
                            style={{ height: d.visitCount > 0 ? `${heightPct}%` : '4px' }}
                          />
                        </div>
                        <span
                          className={`mt-1 text-[9px] font-mono ${
                            isSelected || isToday
                              ? 'font-bold text-[#111827] dark:text-teal-300'
                              : 'text-[#6B7280] dark:text-slate-500'
                          }`}
                        >
                          {d.day}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Days Quick Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 mr-1">
                  Active days:
                </span>
                {snapshot.dailyBuckets.filter((d) => d.visitCount > 0).length === 0 ? (
                  <span className="text-[11px] text-[#6B7280] dark:text-slate-400">
                    No contractor sign-ins logged in {MONTH_FULL_LABELS[selectedMonth]} {selectedYear}.
                  </span>
                ) : (
                  snapshot.dailyBuckets
                    .filter((d) => d.visitCount > 0)
                    .map((d) => (
                      <button
                        key={d.day}
                        type="button"
                        onClick={() => setDayFilter((prev) => (prev === d.day ? null : d.day))}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                          dayFilter === d.day
                            ? 'bg-[#111827] text-white border-[#111827] dark:bg-teal-600 dark:border-teal-600'
                            : 'bg-[#F8F9FA] dark:bg-slate-800 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <span>
                          {d.day} {MONTH_SHORT_LABELS[selectedMonth]}
                        </span>
                        <span className="opacity-70">
                          ({d.visitCount}v{d.poCommittedGbp > 0 ? ` · ${formatCompactGbp(d.poCommittedGbp)}` : ''})
                        </span>
                      </button>
                    ))
                )}
              </div>
            </div>
          )}
        </section>

        {/* Right 4 Cols: WHERE Contractors Were On Site (Building & Zone Presence) */}
        <section
          id="contractor-building-presence-card"
          className="xl:col-span-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#111827] dark:text-white flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#6B7280]" />
                <span>Where Contractors Were On Site</span>
              </h2>
              <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                Click any building to filter visits &amp; spend
              </p>
            </div>
            {buildingFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setBuildingFilter('all')}
                className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                All sites
              </button>
            )}
          </div>

          {snapshot.buildingPresence.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#6B7280] dark:text-slate-400">
              No building activity recorded for {snapshot.periodLabel}.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[250px] overflow-y-auto pr-1">
              {snapshot.buildingPresence.map((b) => {
                const isSelected = buildingFilter === b.building;
                return (
                  <button
                    key={b.building}
                    type="button"
                    onClick={() =>
                      setBuildingFilter((prev) => (prev === b.building ? 'all' : b.building))
                    }
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-slate-50 dark:bg-slate-800/80 border-[#111827] dark:border-teal-500'
                        : 'bg-[#F8F9FA]/70 dark:bg-slate-950/50 border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Building2 className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                        <span className="text-xs font-bold text-[#111827] dark:text-white truncate">
                          {b.building}
                        </span>
                        {b.onSiteNowCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 shrink-0">
                            {b.onSiteNowCount} live
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs font-bold text-[#111827] dark:text-white shrink-0">
                        {formatGbp(b.poCommittedGbp)}
                      </span>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-[#111827] dark:bg-teal-400 rounded-full"
                        style={{ width: `${Math.max(6, b.sharePct)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-[#6B7280] dark:text-slate-400">
                      <span>
                        {b.visitCount} visits · {formatDurationHm(b.totalMinutes)} ·{' '}
                        {b.uniqueContractors} contractors
                      </span>
                      <span className="font-mono">{b.sharePct}%</span>
                    </div>

                    {b.locations.length > 0 && (
                      <div className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate">
                        Zones: {b.locations.join(' · ')}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* COMMERCIAL GUIDE ROW: Cost Breakdown Bar + Quote -> PO -> Invoiced Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 flex flex-col justify-between gap-3">
          <CostBreakdownBar
            heading={`Work-Type Cost Split (${snapshot.periodLabel})`}
            ppmAmount={snapshot.costBreakdown.ppmMaintenance.amountGbp}
            ppmPct={snapshot.costBreakdown.ppmMaintenance.pct}
            reactiveAmount={snapshot.costBreakdown.reactiveRepairs.amountGbp}
            reactivePct={snapshot.costBreakdown.reactiveRepairs.pct}
            sparesAmount={snapshot.costBreakdown.sparesAndParts.amountGbp}
            sparesPct={snapshot.costBreakdown.sparesAndParts.pct}
            totalAmount={snapshot.costBreakdown.totalAllocatedGbp}
          />
          {onOpenJobCosting && (
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB] dark:border-slate-800">
              <button
                type="button"
                onClick={() => onOpenJobCosting('quotes')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#111827] dark:text-slate-200 hover:underline cursor-pointer"
              >
                <span>Open Quotes &amp; RFQs</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <button
                type="button"
                onClick={() => onOpenJobCosting('pos')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#111827] dark:text-slate-200 hover:underline cursor-pointer"
              >
                <span>Open Purchase Orders</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Quote -> PO -> Invoiced Visual Comparison Funnel */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                Quote → PO → Invoiced Commercial Tracker
              </h3>
              <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                3-way financial alignment for contractor visits in {snapshot.periodLabel}
              </p>
            </div>
            {snapshot.quoteToPoVarianceGbp > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                <AlertTriangle className="w-3 h-3" />
                <span>+{formatGbp(snapshot.quoteToPoVarianceGbp)} over quote</span>
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                Within Quoted Budget
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {[
              {
                label: '1. Contractor Quotes',
                amount: snapshot.totalQuotedGbp,
                barClass: 'bg-slate-400 dark:bg-slate-500',
                sub: 'Approved & active quotations',
              },
              {
                label: '2. Purchase Orders Committed',
                amount: snapshot.totalPoCommittedGbp,
                barClass: 'bg-[#111827] dark:bg-slate-200',
                sub: 'Authorised PO commitments tied to visits',
              },
              {
                label: '3. Invoiced / Paid',
                amount: snapshot.totalInvoicedGbp,
                barClass: 'bg-teal-600 dark:bg-teal-400',
                sub: 'Matched supplier invoices',
              },
            ].map((row) => {
              const pct =
                row.amount > 0 ? Math.max(4, Math.round((row.amount / maxCommercialFunnel) * 100)) : 0;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#111827] dark:text-slate-200">
                      {row.label}
                    </span>
                    <span className="font-mono font-bold text-[#111827] dark:text-white tabular-nums">
                      {formatGbp(row.amount)}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#F3F4F6] dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${row.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* CONTRACTOR ATTENDANCE & COMMERCIAL MATRIX (12-Month Heatmap + Quotes + POs + £/hr) */}
      <section
        id="contractor-yearly-matrix-card"
        className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#111827] dark:text-white">
              Contractor Presence &amp; Commercial Spend Matrix ({selectedYear})
            </h2>
            <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
              Month-by-month on-site presence (Jan–Dec) tied directly to Contractor Profiles, Quotes, Purchase Orders, and hourly spend.
            </p>
          </div>
          <span className="text-[11px] text-[#6B7280] dark:text-slate-400">
            {snapshot.contractorRollups.length} active{' '}
            {snapshot.contractorRollups.length === 1 ? 'contractor' : 'contractors'}
          </span>
        </div>

        {snapshot.contractorRollups.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#6B7280] dark:text-slate-400">
            No contractor attendance records found for {snapshot.periodLabel}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F9FA] dark:bg-slate-950/70 border-b border-[#E5E7EB] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Contractor &amp; Trade</th>
                  <th className="px-3 py-2.5 font-semibold">
                    {selectedYear} On-Site Months (J–D)
                  </th>
                  <th className="px-3 py-2.5 font-semibold">Visits &amp; Hours</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Quoted</th>
                  <th className="px-3 py-2.5 font-semibold text-right">PO Committed</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Invoiced</th>
                  <th className="px-3 py-2.5 font-semibold text-right">£ / Hr</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {snapshot.contractorRollups.map((row) => {
                  const isFiltered =
                    contractorFilter !== 'all' &&
                    (contractorFilter === row.contractorId ||
                      contractorFilter.toLowerCase() === row.contractorName.toLowerCase());

                  return (
                    <tr
                      key={row.key}
                      className={`transition-colors ${
                        isFiltered
                          ? 'bg-teal-50/50 dark:bg-teal-950/20'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="px-3.5 py-2.5 max-w-[230px]">
                        <div className="flex items-center gap-1.5">
                          {row.onSiteNowCount > 0 && (
                            <span
                              className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"
                              title="Currently signed in on site"
                            />
                          )}
                          {row.contractor && onOpenContractorPassport ? (
                            <button
                              type="button"
                              onClick={() => onOpenContractorPassport(row.contractor!)}
                              className="font-bold text-[#111827] dark:text-white hover:underline text-left truncate cursor-pointer"
                            >
                              {row.contractorName}
                            </button>
                          ) : (
                            <span className="font-bold text-[#111827] dark:text-white truncate">
                              {row.contractorName}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate">
                          {row.tradeCategory}
                          {row.buildingsVisited.length > 0
                            ? ` · ${row.buildingsVisited.slice(0, 2).join(', ')}`
                            : ''}
                        </div>
                      </td>

                      {/* 12-Month Heat Grid */}
                      <td className="px-3 py-2.5">
                        <div className="inline-flex items-center gap-0.5">
                          {row.monthlyVisitCounts.map((count, mIdx) => (
                            <button
                              key={mIdx}
                              type="button"
                              onClick={() => {
                                setContractorFilter(row.contractorId || row.contractorName);
                                setSelectedMonth(mIdx);
                                setPeriodMode('month');
                                setDayFilter(null);
                              }}
                              title={`${row.contractorName} — ${MONTH_FULL_LABELS[mIdx]} ${selectedYear}: ${count} ${count === 1 ? 'visit' : 'visits'}`}
                              className={`w-5 h-5 rounded-xs text-[9px] font-mono font-bold flex items-center justify-center transition-colors cursor-pointer ${
                                count >= 3
                                  ? 'bg-[#111827] text-white dark:bg-teal-500 dark:text-slate-950'
                                  : count === 2
                                  ? 'bg-teal-600 text-white dark:bg-teal-700'
                                  : count === 1
                                  ? 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
                                  : 'bg-[#F3F4F6] text-slate-400 dark:bg-slate-800/70 dark:text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {count > 0 ? count : MONTH_SHORT_LABELS[mIdx][0]}
                            </button>
                          ))}
                        </div>
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="font-semibold text-[#111827] dark:text-white tabular-nums">
                          {row.visitCount} {row.visitCount === 1 ? 'visit' : 'visits'}
                        </div>
                        <div className="text-[10px] text-[#6B7280] dark:text-slate-400 font-mono">
                          {formatDurationHm(row.totalMinutes)}
                          {row.unlinkedCount > 0 && (
                            <span className="ml-1 text-amber-700 dark:text-amber-400 font-semibold">
                              · {row.unlinkedCount} no PO
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#6B7280] dark:text-slate-300 whitespace-nowrap">
                        {row.quotedGbp > 0 ? formatGbp(row.quotedGbp) : '—'}
                      </td>

                      <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-[#111827] dark:text-white whitespace-nowrap">
                        {row.poCommittedGbp > 0 ? formatGbp(row.poCommittedGbp) : '—'}
                        {row.poCount > 0 && (
                          <div className="text-[10px] font-sans font-normal text-[#6B7280]">
                            {row.poCount} {row.poCount === 1 ? 'PO' : 'POs'}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#111827] dark:text-slate-200 whitespace-nowrap">
                        {row.invoicedGbp > 0 ? formatGbp(row.invoicedGbp) : '—'}
                      </td>

                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#6B7280] dark:text-slate-400 whitespace-nowrap">
                        {row.costPerHourGbp != null ? `${formatGbp(row.costPerHourGbp)}/h` : '—'}
                      </td>

                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setContractorFilter((prev) =>
                                prev === (row.contractorId || row.contractorName)
                                  ? 'all'
                                  : row.contractorId || row.contractorName
                              )
                            }
                            className={`px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                              isFiltered
                                ? 'bg-[#111827] text-white border-[#111827]'
                                : 'bg-white dark:bg-slate-950 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {isFiltered ? 'Showing' : 'Filter'}
                          </button>
                          {row.contractor && onOpenContractorPassport && (
                            <button
                              type="button"
                              onClick={() => onOpenContractorPassport(row.contractor!)}
                              className="px-2 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-950 text-[#6B7280] hover:text-[#111827] border border-[#E5E7EB] dark:border-slate-700 cursor-pointer"
                            >
                              Passport
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* CHRONOLOGICAL WHO / WHEN / WHERE + QUOTES & POs LOG */}
      <section
        id="contractor-chronological-log"
        className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#111827] dark:text-white">
              Detailed Sign-In Log — Who, When, Where &amp; Linked Commercials
            </h2>
            <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
              Showing {snapshot.enrichedVisits.length} of {snapshot.allPeriodVisitsCount} visits in{' '}
              {snapshot.periodLabel}
              {dayFilter != null ? ` (Day ${dayFilter} ${MONTH_SHORT_LABELS[selectedMonth]})` : ''}
            </p>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setContractorFilter('all');
                setBuildingFilter('all');
                setStatusFilter('all');
                setDayFilter(null);
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-[#111827] dark:text-slate-200 hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="px-4 py-2.5 bg-[#F8F9FA]/70 dark:bg-slate-950/50 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center gap-2">
          <div className="relative w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search contractor, engineer, PO, quote…"
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-white outline-none focus:border-slate-400"
            />
          </div>

          <select
            aria-label="Filter by contractor"
            value={contractorFilter}
            onChange={(e) => setContractorFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-200"
          >
            <option value="all">All Contractors</option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.companyName}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by building"
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-200"
          >
            <option value="all">All Buildings</option>
            {snapshot.availableBuildings.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by attendance or commercial status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="on_site">On Site Right Now</option>
            <option value="signed_out">Signed Out (Completed)</option>
            <option value="blocked">Blocked at Gate</option>
            <option value="unlinked_no_po">No PO Linked (Action Needed)</option>
          </select>

          {dayFilter != null && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#111827] text-white">
              <Filter className="w-3 h-3" />
              <span>
                {dayFilter} {MONTH_SHORT_LABELS[selectedMonth]}
              </span>
              <button
                type="button"
                onClick={() => setDayFilter(null)}
                className="ml-0.5 hover:text-slate-300 cursor-pointer"
                aria-label="Clear day filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
        </div>

        {/* Table */}
        {snapshot.enrichedVisits.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <UserCheck className="w-8 h-8 text-emerald-600 mx-auto" />
            <div className="text-sm font-bold text-[#111827] dark:text-white">
              No contractor sign-in visits match your filters
            </div>
            <p className="text-xs text-[#6B7280] dark:text-slate-400">
              Try switching between Monthly and Yearly views or clearing active filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F9FA] dark:bg-slate-950/70 border-b border-[#E5E7EB] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Who (Contractor &amp; Engineer)</th>
                  <th className="px-3 py-2.5 font-semibold">When (Date &amp; Hours)</th>
                  <th className="px-3 py-2.5 font-semibold">Where (Site, Zone &amp; Asset)</th>
                  <th className="px-3 py-2.5 font-semibold">Work Scope &amp; Permit</th>
                  <th className="px-3.5 py-2.5 font-semibold">Quotes, POs &amp; Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {snapshot.enrichedVisits.map((entry) => {
                  const { visit, contractor, asset, permit, linkedPo, linkedQuote } = entry;
                  const isBlocked = visit.gateStatus === 'blocked';
                  const isOnSite = visit.gateStatus === 'on_site';

                  return (
                    <tr
                      key={visit.id}
                      className={`transition-colors ${
                        isBlocked
                          ? 'bg-rose-50/60 dark:bg-rose-950/25 border-l-4 border-l-rose-600'
                          : isOnSite
                          ? 'bg-emerald-50/30 dark:bg-emerald-950/15'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {/* WHO */}
                      <td className="px-3.5 py-3 max-w-[220px]">
                        <div className="font-bold text-[#111827] dark:text-white truncate">
                          {contractor && onOpenContractorPassport ? (
                            <button
                              type="button"
                              onClick={() => onOpenContractorPassport(contractor)}
                              className="hover:underline text-left cursor-pointer truncate max-w-full block"
                            >
                              {visit.contractorName}
                            </button>
                          ) : (
                            visit.contractorName
                          )}
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                          {visit.engineerName} · <span className="font-mono">{visit.badgeCode}</span>
                        </div>
                        <div className="mt-1">
                          {isBlocked ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 text-[10px] font-bold">
                              Blocked at Gate
                            </span>
                          ) : isOnSite ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              On Site Now
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                              Signed Out
                            </span>
                          )}
                        </div>
                      </td>

                      {/* WHEN */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-semibold text-[#111827] dark:text-white">
                          {formatUkDateShort(entry.visitDate)}
                        </div>
                        <div className="text-[11px] font-mono text-[#6B7280] dark:text-slate-400">
                          {visit.signedInAt.slice(11, 16)} →{' '}
                          {visit.signedOutAt
                            ? visit.signedOutAt.slice(11, 16)
                            : isOnSite
                            ? 'Live'
                            : '—'}
                        </div>
                        <div className="text-[10px] font-semibold text-[#111827] dark:text-slate-300 mt-0.5">
                          {isBlocked ? '0m (denied)' : formatDurationHm(entry.durationMinutes)}
                        </div>
                      </td>

                      {/* WHERE */}
                      <td className="px-3 py-3 max-w-[215px]">
                        <div className="font-semibold text-[#111827] dark:text-white truncate">
                          {visit.building}
                        </div>
                        {visit.location && (
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate">
                            {visit.location}
                          </div>
                        )}
                        {visit.assetCode && (
                          <button
                            type="button"
                            disabled={!asset || !onOpenAssetPassport}
                            onClick={() => asset && onOpenAssetPassport?.(asset)}
                            className="mt-1 inline-flex items-center font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200 hover:bg-slate-200 cursor-pointer disabled:cursor-default"
                          >
                            {visit.assetCode}
                          </button>
                        )}
                      </td>

                      {/* WORK & PERMIT */}
                      <td className="px-3 py-3 max-w-[225px]">
                        <div className="text-[#111827] dark:text-slate-200 font-medium line-clamp-2">
                          {visit.purpose}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                          {permit || visit.permitNumber ? (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 font-mono text-[10px] font-semibold">
                              {permit?.permitNumber || visit.permitNumber}
                            </span>
                          ) : (
                            <span className="text-[10px] text-[#6B7280] dark:text-slate-400">
                              Standard Access
                            </span>
                          )}
                          {visit.reactiveJobRef && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {visit.reactiveJobRef}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* QUOTES, POs & COST */}
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          {linkedQuote && (
                            <button
                              type="button"
                              onClick={() => onOpenQuote?.(linkedQuote)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F8F9FA] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[10px] font-semibold text-[#111827] dark:text-slate-200 hover:border-slate-400 cursor-pointer"
                            >
                              <FileText className="w-3 h-3 text-[#6B7280]" />
                              <span className="font-mono">{linkedQuote.quoteNumber}</span>
                              <span>· {formatGbp(entry.quotedGbp)}</span>
                            </button>
                          )}

                          {linkedPo ? (
                            <button
                              type="button"
                              onClick={() => onOpenPurchaseOrder?.(linkedPo)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[11px] font-bold text-[#111827] dark:text-white hover:border-teal-500 cursor-pointer"
                            >
                              <Receipt className="w-3 h-3 text-teal-600" />
                              <span className="font-mono">{linkedPo.poNumber}</span>
                              <span className="font-mono">· {formatGbp(entry.poCommittedGbp)}</span>
                            </button>
                          ) : !isBlocked ? (
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                                No PO Linked
                              </span>
                              {canCreatePo && onRaisePoForVisit && (
                                <button
                                  type="button"
                                  onClick={() => handleRaisePoClick(entry)}
                                  className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 text-white text-[10px] font-semibold cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Raise PO</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-[10px] text-rose-700 dark:text-rose-400 font-semibold">
                              Access Denied — £0.00
                            </span>
                          )}

                          {entry.invoicedGbp > 0 && (
                            <div className="text-[10px] text-[#6B7280] dark:text-slate-400 font-mono">
                              Invoiced: <strong className="text-[#111827] dark:text-slate-200">{formatGbp(entry.invoicedGbp)}</strong>
                              {entry.varianceGbp > 0 && (
                                <span className="ml-1.5 text-amber-700 dark:text-amber-400 font-bold">
                                  (+{formatGbp(entry.varianceGbp)})
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
