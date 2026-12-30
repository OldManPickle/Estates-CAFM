import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCheck2,
  Grid2X2,
  Maximize2,
  Minimize2,
  Presentation,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Wrench,
  X,
} from 'lucide-react';
import {
  BOARD_SLIDE_CATALOG,
  BoardCompliancePackData,
  BoardPackConfig,
  BoardRagStatus,
  BoardSlideId,
  formatGbpCompact,
} from '../../utils/boardCompliancePack';
import { ComplianceRing } from '../home/HomeDashboardCharts';
import { formatDateUk } from '../ppm/ppmScheduleTypes';

export interface BoardPackPresentationViewProps {
  data: BoardCompliancePackData;
  config: BoardPackConfig;
  initialSlideIndex?: number;
  onExit: () => void;
  onEditSetup: () => void;
  onDownloadPdf: () => void;
}

function getRagBadgeProps(rag: BoardRagStatus): {
  label: string;
  pillClass: string;
  dotClass: string;
} {
  if (rag === 'RED') {
    return {
      label: 'RED · Action Required',
      pillClass: 'bg-rose-50 text-rose-700 border-rose-200',
      dotClass: 'bg-rose-600',
    };
  }
  if (rag === 'AMBER') {
    return {
      label: 'AMBER · Monitor',
      pillClass: 'bg-amber-50 text-amber-800 border-amber-200',
      dotClass: 'bg-amber-500',
    };
  }
  return {
    label: 'GREEN · On Target',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  };
}

export const BoardPackPresentationView: React.FC<BoardPackPresentationViewProps> = ({
  data,
  config,
  initialSlideIndex = 0,
  onExit,
  onEditSetup,
  onDownloadPdf,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const slides = useMemo<BoardSlideId[]>(
    () => (config.includedSlides.length > 0 ? config.includedSlides : ['executive_summary']),
    [config.includedSlides]
  );

  const [currentIndex, setCurrentIndex] = useState(() =>
    Math.min(Math.max(0, initialSlideIndex), Math.max(0, slides.length - 1))
  );
  const [showOverviewGrid, setShowOverviewGrid] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isAnnual = data.periodType === 'annual';
  const periodNoun = isAnnual ? data.reportYear : 'month';
  const safeIndex = Math.min(currentIndex, Math.max(0, slides.length - 1));
  const activeSlideId = slides[safeIndex] || 'executive_summary';
  const activeSlideMeta =
    BOARD_SLIDE_CATALOG.find((s) => s.id === activeSlideId) || BOARD_SLIDE_CATALOG[0];

  const maxMonthlyFaults = useMemo(
    () => Math.max(1, ...data.monthlyBreakdown.map((m) => m.reactiveReported)),
    [data.monthlyBreakdown]
  );
  const maxMonthlySpend = useMemo(
    () => Math.max(1, ...data.monthlyBreakdown.map((m) => m.poSpendGross)),
    [data.monthlyBreakdown]
  );

  const goPrev = useCallback(() => {
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const goNext = useCallback(() => {
    setCurrentIndex((prev) => Math.min(slides.length - 1, prev + 1));
  }, [slides.length]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        if (stageRef.current?.requestFullscreen) {
          await stageRef.current.requestFullscreen();
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        if (showOverviewGrid) setShowOverviewGrid(false);
        else goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        if (showOverviewGrid) setShowOverviewGrid(false);
        else goPrev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (showOverviewGrid) setShowOverviewGrid(false);
        else if (document.fullscreenElement) {
          void document.exitFullscreen?.();
        } else {
          onExit();
        }
      } else if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setShowOverviewGrid((prev) => !prev);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void toggleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [goNext, goPrev, onExit, showOverviewGrid, toggleFullscreen]);

  const ragBadge = getRagBadgeProps(data.overallRag);
  const scopeLabel = data.buildingScope === 'ALL' ? 'Entire Estate' : data.buildingScope;
  const commentaryText = (config.executiveCommentary || data.autoExecutiveCommentary).trim();
  const decisionsList =
    config.boardDecisions.filter((d) => d.trim()).length > 0
      ? config.boardDecisions.filter((d) => d.trim())
      : data.autoBoardDecisions;

  const renderSlideBody = (slideId: BoardSlideId) => {
    switch (slideId) {
      case 'executive_summary':
        return (
          <div className="space-y-6">
            {/* Hero Cover Strip */}
            <div className="rounded-2xl bg-slate-900 text-white p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-400">
                  <Presentation className="w-3.5 h-3.5" />
                  <span>
                    {config.committeeName ||
                      (isAnnual
                        ? 'Annual Governor & Board Compliance Review'
                        : 'Monthly Governor & Board Compliance Pack')}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
                  {data.companyName} — {data.reportMonthLabel} Estates Assurance
                </h1>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {data.overallRagReason}
                </p>
              </div>
              <div className="shrink-0 flex flex-col items-start lg:items-end gap-2">
                <span
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold border ${ragBadge.pillClass}`}
                >
                  <span className={`w-2 h-2 rounded-full ${ragBadge.dotClass}`} />
                  <span>Board Assurance: {ragBadge.label}</span>
                </span>
                <div className="text-xs text-slate-400 flex items-center gap-2">
                  <span>Scope: {scopeLabel}</span>
                  <span>·</span>
                  <span>Meeting: {formatDateUk(config.meetingDate || data.todayIso)}</span>
                </div>
              </div>
            </div>

            {/* 4 Hero KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-white border border-slate-200 p-5 flex items-center gap-4">
                <ComplianceRing percent={data.headlines.compliancePct} size={64} strokeWidth={7} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    PPM Compliance
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    Target {data.slaTargetPct}% · {data.headlines.overdueStatutory} statutory overdue
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Certificate Vault
                  </span>
                  <FileCheck2 className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
                  {data.headlines.certValidPct}%
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {data.headlines.certExpiredCount} expired · {data.headlines.certExpiring30dCount} due ≤30d
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {isAnnual ? `${data.reportYear} Faults` : 'Open Faults'}
                  </span>
                  <Wrench className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
                  {isAnnual ? data.headlines.reactiveReportedInPeriod : data.headlines.reactiveOpenNow}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {isAnnual
                    ? `${data.headlines.reactiveCompletedInPeriod} closed · ${data.headlines.reactiveOpenNow} open now`
                    : `${data.headlines.reactiveEmergencyOpen} emergency · ${data.headlines.reactiveCompletedInPeriod} closed in ${periodNoun}`}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {isAnnual ? `${data.reportYear} Spend` : 'YTD Spend'}
                  </span>
                  <Receipt className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
                  {formatGbpCompact(
                    isAnnual ? data.headlines.periodSpendGross : data.headlines.ytdCommittedGross
                  )}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {data.headlines.totalAnnualBudget > 0
                    ? `${data.headlines.budgetUtilizationPct}% of ${formatGbpCompact(data.headlines.totalAnnualBudget)} budget`
                    : `${formatGbpCompact(data.headlines.periodSpendGross)} in ${data.periodShortLabel}`}
                </div>
              </div>
            </div>

            {/* Director Commentary + Portfolio Snapshot */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Estates Director&apos;s Executive Commentary
                </div>
                <p className="text-sm sm:text-[15px] text-slate-800 leading-relaxed whitespace-pre-line">
                  {commentaryText}
                </p>
              </div>
              <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Portfolio Scope
                </div>
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-500">Physical Assets</span>
                    <span className="font-bold font-mono tabular-nums text-slate-900">
                      {data.headlines.totalPhysicalAssets}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-500">Statutory SFG20 Assets</span>
                    <span className="font-bold font-mono tabular-nums text-rose-700">
                      {data.headlines.statutoryAssetsCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-500">Buildings Covered</span>
                    <span className="font-bold font-mono tabular-nums text-slate-900">
                      {data.buildingScorecards.length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Prepared By</span>
                    <span className="font-semibold text-slate-900 truncate max-w-[160px]">
                      {config.preparedBy || 'Estates Admin'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'building_health':
        return (
          <div className="space-y-5">
            {data.buildingScorecards.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-12 text-center text-sm text-slate-500">
                No buildings found in the selected report scope.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.buildingScorecards.slice(0, 9).map((b) => {
                  const bRag = getRagBadgeProps(b.rag);
                  return (
                    <div
                      key={b.building}
                      className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                            <Building2 className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-base font-bold text-slate-900 truncate">
                              {b.building}
                            </h3>
                            <span
                              className={`mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold border ${bRag.pillClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${bRag.dotClass}`} />
                              <span>{b.rag}</span>
                            </span>
                          </div>
                        </div>
                        <ComplianceRing percent={b.compliancePct} size={52} strokeWidth={5.5} />
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs">
                        <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                          <div className="text-slate-500">Assets</div>
                          <div className="font-bold font-mono text-slate-900 mt-0.5">
                            {b.assetCount}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                          <div className="text-slate-500">Overdue PPMs</div>
                          <div
                            className={`font-bold font-mono mt-0.5 ${
                              b.overdueCount > 0 ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {b.overdueCount}
                            {b.overdueStatutoryCount > 0 ? ` (${b.overdueStatutoryCount} Stat)` : ''}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                          <div className="text-slate-500">Open Faults</div>
                          <div
                            className={`font-bold font-mono mt-0.5 ${
                              b.openFaultsCount > 0 ? 'text-amber-700' : 'text-slate-900'
                            }`}
                          >
                            {b.openFaultsCount}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                          <div className="text-slate-500">Cert Alerts</div>
                          <div
                            className={`font-bold font-mono mt-0.5 ${
                              b.certExpiredCount > 0
                                ? 'text-rose-700'
                                : b.certExpiring30dCount > 0
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {b.certExpiredCount + b.certExpiring30dCount}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );

      case 'ppm_statutory':
        return (
          <div className="space-y-5">
            {/* SLA Bar + Tier Mix */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      On-Time PPM Compliance vs Board SLA Target ({data.slaTargetPct}%)
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {data.headlines.scheduledAssetsCount} scheduled physical assets ·{' '}
                      {data.headlines.activeRegimesCount} active multi-frequency regimes
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-sm font-bold font-mono tabular-nums ${
                      data.headlines.compliancePct >= data.slaTargetPct
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {data.headlines.compliancePct}%
                  </span>
                </div>
                <div className="h-3.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      data.headlines.compliancePct >= data.slaTargetPct
                        ? 'bg-emerald-500'
                        : data.headlines.compliancePct >= 85
                        ? 'bg-amber-500'
                        : 'bg-rose-600'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, data.headlines.compliancePct))}%` }}
                  />
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-rose-50/70 border border-rose-200 p-4">
                  <div className="text-[11px] font-bold uppercase text-rose-700">Statutory</div>
                  <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                    {data.headlines.statutoryAssetsCount}
                  </div>
                  <div className="text-[11px] text-rose-700 mt-0.5">
                    {data.headlines.overdueStatutory} overdue
                  </div>
                </div>
                <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4">
                  <div className="text-[11px] font-bold uppercase text-amber-800">Mandatory</div>
                  <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                    {data.headlines.mandatoryAssetsCount}
                  </div>
                  <div className="text-[11px] text-amber-800 mt-0.5">SFG20 Tier</div>
                </div>
                <div className="rounded-2xl bg-blue-50/70 border border-blue-200 p-4">
                  <div className="text-[11px] font-bold uppercase text-blue-800">Due ≤30d</div>
                  <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                    {data.headlines.dueNext30Days}
                  </div>
                  <div className="text-[11px] text-blue-800 mt-0.5">
                    {data.upcomingStatutory30d.length} statutory
                  </div>
                </div>
              </div>
            </div>

            {/* Overdue Statutory & 30-Day Lookahead Columns */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Overdue Statutory Plant ({data.overdueStatutoryAssets.length})
                    </h3>
                  </div>
                </div>
                {data.overdueStatutoryAssets.length === 0 ? (
                  <div className="py-8 text-center space-y-1.5">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                    <p className="text-sm font-semibold text-slate-800">
                      Zero overdue statutory SFG20 assets
                    </p>
                    <p className="text-xs text-slate-500">
                      All legal compliance visits are currently within schedule.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {data.overdueStatutoryAssets.slice(0, 5).map((a) => (
                      <div
                        key={a.id}
                        className="rounded-xl bg-rose-50/50 border border-rose-200/80 px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {a.assetDescription}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {a.assetCode} · {a.building || 'Campus'} · {a.assignedTo || 'Unassigned'}
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold text-rose-700 shrink-0">
                          {formatDateUk(a.nextDueDate)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Upcoming 30-Day Statutory Visits ({data.upcomingStatutory30d.length})
                    </h3>
                  </div>
                </div>
                {data.upcomingStatutory30d.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    No statutory plant inspections falling due in the next 30 days.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {data.upcomingStatutory30d.slice(0, 5).map((a) => (
                      <div
                        key={a.id}
                        className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {a.assetDescription}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {a.assetCode} · {a.building || 'Campus'} · {a.ppmFrequency}
                          </div>
                        </div>
                        <span className="text-xs font-mono font-semibold text-blue-700 shrink-0">
                          {formatDateUk(a.nextDueDate)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );

      case 'certificate_vault':
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Category Breakdown */}
              <div className="lg:col-span-5 rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Statutory Stream Coverage
                  </h3>
                  <span className="text-xs font-mono font-semibold text-slate-500">
                    {data.headlines.certTotal} records
                  </span>
                </div>
                {data.statutoryCategories.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No statutory documents uploaded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.statutoryCategories.slice(0, 7).map((cat) => {
                      const cRag = getRagBadgeProps(cat.rag);
                      return (
                        <div
                          key={cat.category}
                          className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {cat.category}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {cat.valid} valid · {cat.expiring30d} ≤30d · {cat.expired} expired
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${cRag.pillClass}`}
                          >
                            {cat.rag}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right: Urgent Certificate Action List */}
              <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h3 className="text-sm font-bold text-slate-900">
                    Expired &amp; 30-Day Renewal Action Register
                  </h3>
                  <span className="text-xs font-semibold text-slate-500">
                    {data.urgentCertificateActions.length} item
                    {data.urgentCertificateActions.length === 1 ? '' : 's'}
                  </span>
                </div>
                {data.urgentCertificateActions.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <ShieldCheck className="w-10 h-10 text-emerald-500 mx-auto" />
                    <p className="text-sm font-bold text-slate-900">
                      100% of statutory certificates are in date
                    </p>
                    <p className="text-xs text-slate-500">
                      No expired records or urgent 30-day renewals detected across {scopeLabel}.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 pr-3">Certificate / Document</th>
                          <th className="py-2 pr-3">Building</th>
                          <th className="py-2 text-right">Expiry</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.urgentCertificateActions.slice(0, 8).map((doc) => (
                          <tr key={doc.id}>
                            <td className="py-2.5 pr-3 whitespace-nowrap">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  doc.status === 'expired'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {doc.status === 'expired' ? 'EXPIRED' : 'DUE ≤30D'}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3">
                              <div className="font-semibold text-slate-900">{doc.title}</div>
                              <div className="text-[11px] text-slate-500">{doc.category}</div>
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600">{doc.building}</td>
                            <td className="py-2.5 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                              {formatDateUk(doc.expiryDate)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        );

      case 'reactive_operations':
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">
                  Logged in {data.periodShortLabel}
                </div>
                <div className="text-3xl font-bold font-mono text-slate-900 mt-1">
                  {data.headlines.reactiveReportedInPeriod}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {data.headlines.reactiveCompletedInPeriod} closed in {periodNoun}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">Active Open Queue</div>
                <div className="text-3xl font-bold font-mono text-slate-900 mt-1">
                  {data.headlines.reactiveOpenNow}
                </div>
                <div className="text-xs text-rose-700 mt-0.5">
                  {data.headlines.reactiveEmergencyOpen} Emergency · {data.headlines.reactiveUrgentOpen} Urgent
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">In-House Delivery</div>
                <div className="text-3xl font-bold font-mono text-teal-700 mt-1">
                  {data.headlines.inHouseSharePct}%
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {data.headlines.contractorSharePct}% specialist contractors
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">
                  Priority Mix ({isAnnual ? data.reportYear : 'All'})
                </div>
                <div className="text-sm font-bold text-slate-900 mt-2 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-rose-700">Emergency</span>
                    <span className="font-mono">{data.reactivePriorityMix.emergency}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-amber-700">Urgent</span>
                    <span className="font-mono">{data.reactivePriorityMix.urgent}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-blue-700">Routine</span>
                    <span className="font-mono">{data.reactivePriorityMix.routine}</span>
                  </div>
                </div>
              </div>
            </div>

            {isAnnual && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">
                    {data.reportYear} Monthly Reactive Volume (Jan – Dec)
                  </span>
                  <span className="text-slate-500 font-mono">
                    {data.headlines.reactiveReportedInPeriod} logged ·{' '}
                    {data.headlines.reactiveCompletedInPeriod} closed
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 items-end h-24 pt-2">
                  {data.monthlyBreakdown.map((m) => {
                    const heightPct = Math.max(
                      m.reactiveReported > 0 ? 18 : 6,
                      Math.round((m.reactiveReported / maxMonthlyFaults) * 100)
                    );
                    return (
                      <div key={m.month} className="flex flex-col items-center gap-1 h-full justify-end">
                        <span className="text-[10px] font-mono font-bold text-slate-700">
                          {m.reactiveReported > 0 ? m.reactiveReported : ''}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-md ${
                              m.reactiveReported > 0 ? 'bg-slate-800' : 'bg-slate-200'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-slate-500">{m.shortLabel}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Open High-Priority Faults Table */}
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Active High-Priority Faults &amp; Specialist Callouts
              </h3>
              {data.openHighPriorityFaults.length === 0 ? (
                <div className="py-10 text-center text-sm text-emerald-700 font-semibold">
                  Zero open reactive breakdowns across {scopeLabel}.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                        <th className="py-2 pr-3">Ref</th>
                        <th className="py-2 pr-3">Priority</th>
                        <th className="py-2 pr-3">Fault Description</th>
                        <th className="py-2 pr-3">Building</th>
                        <th className="py-2 text-right">Assigned Team</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.openHighPriorityFaults.slice(0, isAnnual ? 4 : 6).map((f) => (
                        <tr key={f.id}>
                          <td className="py-2.5 pr-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                            {f.referenceNumber}
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                f.priority === 'Emergency'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : f.priority === 'Urgent'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}
                            >
                              {f.priority}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 text-slate-800 max-w-md truncate">
                            {f.description}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600 whitespace-nowrap">
                            {f.building}
                          </td>
                          <td className="py-2.5 text-right font-medium text-slate-700 whitespace-nowrap">
                            {f.assignee}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        );

      case 'financial_governance':
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">Annual Estates Budget</div>
                <div className="text-2xl sm:text-3xl font-bold font-mono text-slate-900 mt-1">
                  {formatGbpCompact(data.headlines.totalAnnualBudget)}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {data.costCodeSummaries.length} cost codes tracked
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">
                  {isAnnual ? `${data.reportYear} Committed Spend` : 'YTD Committed Spend'}
                </div>
                <div className="text-2xl sm:text-3xl font-bold font-mono text-slate-900 mt-1">
                  {formatGbpCompact(data.headlines.ytdCommittedGross)}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {data.headlines.budgetUtilizationPct}% budget utilisation
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">
                  {isAnnual ? `${data.reportYear} Purchase Orders` : `${data.periodShortLabel} Spend`}
                </div>
                <div className="text-2xl sm:text-3xl font-bold font-mono text-slate-900 mt-1">
                  {isAnnual
                    ? data.headlines.periodPoCount
                    : formatGbpCompact(data.headlines.periodSpendGross)}
                </div>
                <div className="text-xs text-amber-700 mt-0.5">
                  {data.headlines.pendingApprovalPosCount} POs awaiting approval
                  {data.headlines.pendingApprovalGross > 0
                    ? ` (${formatGbpCompact(data.headlines.pendingApprovalGross)})`
                    : ''}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">3-Way Match Variance</div>
                <div
                  className={`text-2xl sm:text-3xl font-bold font-mono mt-1 ${
                    Math.abs(data.headlines.threeWayVarianceGross) > 500
                      ? 'text-rose-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {data.headlines.threeWayVarianceGross >= 0 ? '+' : ''}
                  {formatGbpCompact(data.headlines.threeWayVarianceGross)}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">Invoiced vs PO approved</div>
              </div>
            </div>

            {isAnnual && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">
                    {data.reportYear} Monthly PO Expenditure Profile (Jan – Dec)
                  </span>
                  <span className="text-slate-500 font-mono font-semibold">
                    Total: {formatGbpCompact(data.headlines.periodSpendGross)} ({data.headlines.periodPoCount} POs)
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 items-end h-24 pt-2">
                  {data.monthlyBreakdown.map((m) => {
                    const heightPct = Math.max(
                      m.poSpendGross > 0 ? 18 : 6,
                      Math.round((m.poSpendGross / maxMonthlySpend) * 100)
                    );
                    return (
                      <div
                        key={m.month}
                        className="flex flex-col items-center gap-1 h-full justify-end"
                        title={`${m.shortLabel} ${data.reportYear}: ${formatGbpCompact(m.poSpendGross)} (${m.poCount} POs)`}
                      >
                        <span className="text-[9px] font-mono font-bold text-slate-600 truncate max-w-full">
                          {m.poSpendGross > 0 ? formatGbpCompact(m.poSpendGross) : ''}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-md ${
                              m.poSpendGross > 0 ? 'bg-orange-600' : 'bg-slate-200'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-slate-500">{m.shortLabel}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Cost Code Budget Utilisation Bars */}
              <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-3.5">
                <h3 className="text-sm font-bold text-slate-900">
                  Budget Utilisation by Cost Code
                </h3>
                {data.costCodeSummaries.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No cost code budgets configured for this workspace yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.costCodeSummaries.slice(0, 6).map((cc) => (
                      <div key={cc.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800 truncate">
                            <span className="font-mono text-slate-500 mr-1.5">{cc.code}</span>
                            {cc.name}
                          </span>
                          <span className="font-mono font-bold text-slate-900 shrink-0">
                            {formatGbpCompact(cc.committedGross)} / {formatGbpCompact(cc.annualBudget)} ({cc.utilizationPct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              cc.rag === 'RED'
                                ? 'bg-rose-600'
                                : cc.rag === 'AMBER'
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(2, cc.utilizationPct))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Top Purchase Orders Spotlight */}
              <div className="lg:col-span-5 rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Highest-Value Works Orders
                </h3>
                {data.topPurchaseOrders.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No purchase orders recorded in scope.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.topPurchaseOrders.slice(0, 5).map((po) => (
                      <div
                        key={po.id}
                        className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {po.title}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {po.poNumber} · {po.contractorName}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-900 shrink-0">
                          {formatGbpCompact(po.grossAmount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );

      case 'risks_decisions':
      default:
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Auto-Surfaced Risks */}
            <div className="lg:col-span-6 rounded-2xl bg-white border border-slate-200 p-5 space-y-3.5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Key Statutory &amp; Operational Risks
                </h3>
              </div>
              {data.autoRisks.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-900">
                    No critical risks escalated for {data.reportMonthLabel}
                  </p>
                  <p className="text-xs text-slate-500">
                    Statutory PPMs, certificates, reactive safety, and budgets are all within board tolerance.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.autoRisks.slice(0, 5).map((risk) => (
                    <div
                      key={risk.id}
                      className={`rounded-xl border p-3.5 space-y-1 ${
                        risk.severity === 'critical'
                          ? 'bg-rose-50/60 border-rose-200'
                          : 'bg-amber-50/60 border-amber-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <AlertTriangle
                            className={`w-3.5 h-3.5 shrink-0 ${
                              risk.severity === 'critical' ? 'text-rose-600' : 'text-amber-600'
                            }`}
                          />
                          <span>{risk.title}</span>
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          {risk.domain}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{risk.detail}</p>
                      <p className="text-xs font-medium text-slate-800 pt-0.5">
                        Action: {risk.recommendedAction}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Board Decisions & Sign-Off */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3.5 flex-1">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
                  <Calendar className="w-4 h-4 text-blue-700" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Decisions &amp; Approvals Requested from Governors
                  </h3>
                </div>
                <ol className="space-y-3">
                  {decisionsList.map((dec, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-slate-800">
                      <span className="w-6 h-6 rounded-full bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{dec}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-2xl bg-slate-900 text-white p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-sm text-white">
                    {config.committeeName || 'Board of Governors'}
                  </div>
                  <div className="text-slate-300">
                    Prepared by {config.preparedBy || 'Estates Admin'} · Meeting Date{' '}
                    {formatDateUk(config.meetingDate || data.todayIso)}
                  </div>
                </div>
                <div className="text-right text-xs text-slate-400">
                  <div>Estates CAFM Live Governance Pack</div>
                  <div className="font-mono text-slate-300">{data.reportMonthLabel}</div>
                </div>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div
      ref={stageRef}
      id="board-pack-presentation-stage"
      role="dialog"
      aria-modal="true"
      aria-label="Board Compliance Pack Live Presentation"
      className="fixed inset-0 z-[100] bg-slate-950 text-slate-900 flex flex-col select-none"
    >
      {/* Top Minimal Presenter Header */}
      <header className="h-14 px-4 sm:px-6 bg-slate-950 border-b border-slate-800/90 text-white flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-orange-600/20 border border-orange-500/40 text-orange-400 flex items-center justify-center shrink-0">
            <Presentation className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-white truncate">
              {data.companyName} · {data.reportMonthLabel} Board Pack
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {activeSlideMeta.title} ({safeIndex + 1} / {slides.length})
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowOverviewGrid((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              showOverviewGrid
                ? 'bg-blue-600 text-white border-blue-500'
                : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
            }`}
            title="Slide overview grid (G)"
          >
            <Grid2X2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Slides</span>
          </button>

          <button
            type="button"
            onClick={onEditSetup}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-slate-200 border border-slate-700 hover:bg-slate-800 transition cursor-pointer"
            title="Edit commentary, month, or slides"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Configure</span>
          </button>

          <button
            id="board-pres-download-pdf-btn"
            type="button"
            onClick={onDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export PDF</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="p-2 rounded-lg bg-slate-900 text-slate-200 border border-slate-700 hover:bg-slate-800 transition cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen (F)' : 'Enter Fullscreen (F)'}
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            id="board-pres-exit-btn"
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-rose-700 text-white transition cursor-pointer"
            title="Exit presentation (Esc)"
          >
            <X className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>
        </div>
      </header>

      {/* Main Centered 16:9 Slide Stage (Crisp White Executive Deck Surface) */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-5 sm:py-6 flex items-start justify-center">
        {showOverviewGrid ? (
          <div className="w-full max-w-6xl space-y-4 my-auto">
            <div className="flex items-center justify-between text-white">
              <h2 className="text-lg font-bold">Jump to Slide ({slides.length} slides in pack)</h2>
              <button
                type="button"
                onClick={() => setShowOverviewGrid(false)}
                className="text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Close Grid (Esc)
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {slides.map((sId, idx) => {
                const meta = BOARD_SLIDE_CATALOG.find((m) => m.id === sId) || BOARD_SLIDE_CATALOG[0];
                const isCurrent = idx === safeIndex;
                return (
                  <button
                    key={sId}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setShowOverviewGrid(false);
                    }}
                    className={`text-left rounded-2xl p-5 border transition cursor-pointer ${
                      isCurrent
                        ? 'bg-white border-blue-500 ring-2 ring-blue-500/40'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-600 text-white'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-mono font-bold uppercase ${
                        isCurrent ? 'text-blue-700' : 'text-orange-400'
                      }`}
                    >
                      Slide {idx + 1} · {meta.shortTitle}
                    </div>
                    <div
                      className={`text-sm font-bold mt-1 ${
                        isCurrent ? 'text-slate-900' : 'text-white'
                      }`}
                    >
                      {meta.title}
                    </div>
                    <div
                      className={`text-xs mt-1.5 leading-relaxed ${
                        isCurrent ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      {meta.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <article
            id={`board-slide-${activeSlideId}`}
            className="w-full max-w-[1280px] min-h-[640px] my-auto rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col justify-between"
          >
            {/* Slide Header */}
            <div className="px-7 sm:px-9 pt-7 pb-5 border-b border-slate-100 flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-orange-600">
                  Slide {safeIndex + 1} of {slides.length} · {activeSlideMeta.shortTitle}
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight mt-0.5">
                  {activeSlideMeta.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  {activeSlideMeta.subtitle}
                </p>
              </div>
              <div className="text-right text-xs text-slate-500">
                <div className="font-bold text-slate-800">{data.companyName}</div>
                <div>
                  {data.reportMonthLabel} · {scopeLabel}
                </div>
              </div>
            </div>

            {/* Slide Body */}
            <div className="flex-1 px-7 sm:px-9 py-6 select-text">
              {renderSlideBody(activeSlideId)}
            </div>

            {/* Slide Footer */}
            <div className="px-7 sm:px-9 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>
                {config.committeeName || 'Monthly Governor & Board Compliance Pack'} · Confidential
              </span>
              <span className="font-mono font-semibold text-slate-700">
                {safeIndex + 1} / {slides.length}
              </span>
            </div>
          </article>
        )}
      </main>

      {/* Bottom Presenter Navigation Dock */}
      <footer className="h-16 px-4 sm:px-6 bg-slate-950 border-t border-slate-800/90 text-white flex items-center justify-between gap-3 shrink-0">
        <button
          id="board-pres-prev-btn"
          type="button"
          onClick={goPrev}
          disabled={safeIndex === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>

        {/* Clickable Slide Pill Navigator */}
        <div className="hidden md:flex items-center justify-center gap-1 flex-1 min-w-0 max-w-5xl overflow-x-auto">
          {slides.map((sId, idx) => {
            const meta = BOARD_SLIDE_CATALOG.find((m) => m.id === sId) || BOARD_SLIDE_CATALOG[0];
            const active = idx === safeIndex;
            return (
              <button
                key={sId}
                type="button"
                onClick={() => {
                  setShowOverviewGrid(false);
                  setCurrentIndex(idx);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                {idx + 1}. {meta.shortTitle}
              </button>
            );
          })}
        </div>

        <button
          id="board-pres-next-btn"
          type="button"
          onClick={goNext}
          disabled={safeIndex >= slides.length - 1}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-orange-600 hover:bg-orange-500 text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
        >
          <span>Next Slide</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </footer>
    </div>
  );
};
