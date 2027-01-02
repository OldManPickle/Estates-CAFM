import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  Calendar,
  CalendarRange,
  Check,
  Download,
  ExternalLink,
  FileCheck2,
  Play,
  Plus,
  Presentation,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  ContractorSupplier,
  CostCodeBudget,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import {
  ALL_BOARD_SLIDE_IDS,
  BOARD_SLIDE_CATALOG,
  BoardPackConfig,
  BoardReportPeriodType,
  BoardSlideId,
  buildBoardCompliancePack,
  formatGbpCompact,
  formatReportPeriodLabel,
  getRecentReportMonths,
  getRecentReportYears,
  loadBoardPackDraft,
  saveBoardPackDraft,
} from '../../utils/boardCompliancePack';
import { BoardPackPresentationView } from './BoardPackPresentationView';
import type { ResolvedWorkspaceBranding } from '../../utils/companyBranding';

export interface BoardCompliancePackStudioProps {
  variant?: 'page' | 'drawer';
  isOpen?: boolean;
  onClose?: () => void;
  companyId: string;
  companyName: string;
  resolvedBranding?: ResolvedWorkspaceBranding;
  userDisplayName: string;
  buildings: string[];
  assets: AssetItem[];
  ppmRegimes?: AssetPpmRegime[];
  callouts: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  documents?: ComplianceDocument[];
  contractors?: ContractorSupplier[];
  purchaseOrders?: PurchaseOrderRecord[];
  costCodes?: CostCodeBudget[];
  onLogReportActivity?: (action: 'presented' | 'exported_pdf', summary: string) => void;
}

export type BoardCompliancePackDrawerProps = BoardCompliancePackStudioProps & {
  isOpen: boolean;
  onClose: () => void;
};

const MONTHLY_COMMITTEE_PRESETS = [
  'Board of Governors — Monthly Estates Compliance Pack',
  'Resources & Estates Committee Monthly Report',
  'Board of Trustees — Property & Safety Pack',
  'Executive Leadership Monthly Estates Review',
];

const ANNUAL_COMMITTEE_PRESETS = [
  'Board of Governors — Annual Estates Compliance Review',
  'Annual Estates & Statutory Assurance Report',
  'Board of Trustees — Yearly Property & Safety Review',
  'Executive Leadership Annual Estates & Capital Summary',
];

const EMPTY_PPM_REGIMES: AssetPpmRegime[] = [];
const EMPTY_REACTIVE_JOBS: ReactiveBreakdownJob[] = [];
const EMPTY_DOCUMENTS: ComplianceDocument[] = [];
const EMPTY_CONTRACTORS: ContractorSupplier[] = [];
const EMPTY_PURCHASE_ORDERS: PurchaseOrderRecord[] = [];
const EMPTY_COST_CODES: CostCodeBudget[] = [];

export const BoardCompliancePackStudio: React.FC<BoardCompliancePackStudioProps> = ({
  variant = 'page',
  isOpen = true,
  onClose,
  companyId,
  companyName,
  resolvedBranding,
  userDisplayName,
  buildings,
  assets,
  ppmRegimes = EMPTY_PPM_REGIMES,
  callouts,
  reactiveJobs = EMPTY_REACTIVE_JOBS,
  documents = EMPTY_DOCUMENTS,
  contractors = EMPTY_CONTRACTORS,
  purchaseOrders = EMPTY_PURCHASE_ORDERS,
  costCodes = EMPTY_COST_CODES,
  onLogReportActivity,
}) => {
  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);
  const defaultMonth = todayIso.slice(0, 7);
  const defaultYear = todayIso.slice(0, 4);
  const recentMonths = useMemo(() => getRecentReportMonths(todayIso, 12), [todayIso]);
  const recentYears = useMemo(() => getRecentReportYears(todayIso, 4), [todayIso]);

  const [periodType, setPeriodType] = useState<BoardReportPeriodType>('monthly');
  const [reportMonth, setReportMonth] = useState<string>(defaultMonth);
  const [reportYear, setReportYear] = useState<string>(defaultYear);
  const [buildingScope, setBuildingScope] = useState<string>('ALL');
  const [committeeName, setCommitteeName] = useState<string>(MONTHLY_COMMITTEE_PRESETS[0]);
  const [preparedBy, setPreparedBy] = useState<string>(userDisplayName || 'Estates Director');
  const [meetingDate, setMeetingDate] = useState<string>(todayIso);
  const [slaTargetPct, setSlaTargetPct] = useState<number>(95);
  const [includedSlides, setIncludedSlides] = useState<BoardSlideId[]>([...ALL_BOARD_SLIDE_IDS]);
  const [executiveCommentary, setExecutiveCommentary] = useState<string>('');
  const [boardDecisions, setBoardDecisions] = useState<string[]>([]);
  const [hasCustomNarrative, setHasCustomNarrative] = useState<boolean>(false);
  const [isPresenting, setIsPresenting] = useState<boolean>(false);
  const [presentationStartIndex, setPresentationStartIndex] = useState<number>(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const isActive = variant === 'page' ? true : isOpen;
  const activePresets =
    periodType === 'annual' ? ANNUAL_COMMITTEE_PRESETS : MONTHLY_COMMITTEE_PRESETS;

  const periodMeta = useMemo(
    () => formatReportPeriodLabel(periodType, reportMonth, reportYear),
    [periodType, reportMonth, reportYear]
  );

  // Build live Board Pack dataset
  const packData = useMemo(
    () =>
      buildBoardCompliancePack({
        companyName,
        periodType,
        reportMonth,
        reportYear,
        buildingScope,
        slaTargetPct,
        todayIso,
        assets,
        ppmRegimes,
        callouts,
        reactiveJobs,
        documents,
        contractors,
        purchaseOrders,
        costCodes,
      }),
    [
      companyName,
      periodType,
      reportMonth,
      reportYear,
      buildingScope,
      slaTargetPct,
      todayIso,
      assets,
      ppmRegimes,
      callouts,
      reactiveJobs,
      documents,
      contractors,
      purchaseOrders,
      costCodes,
    ]
  );

  const handleSwitchPeriodType = (nextType: BoardReportPeriodType) => {
    if (nextType === periodType) return;
    setPeriodType(nextType);
    // Keep default committee title aligned with cadence unless user entered a custom title
    const allDefaultTitles = new Set([...MONTHLY_COMMITTEE_PRESETS, ...ANNUAL_COMMITTEE_PRESETS]);
    if (allDefaultTitles.has(committeeName)) {
      setCommitteeName(
        nextType === 'annual' ? ANNUAL_COMMITTEE_PRESETS[0] : MONTHLY_COMMITTEE_PRESETS[0]
      );
    }
  };

  // Load saved draft for company + periodKey (monthly or annual) when opened or period changes
  useEffect(() => {
    if (!isActive) return;
    const draft = loadBoardPackDraft(companyId || 'default', periodMeta.periodKey);
    if (draft) {
      if (draft.committeeName) setCommitteeName(draft.committeeName);
      if (draft.preparedBy) setPreparedBy(draft.preparedBy);
      if (draft.meetingDate) setMeetingDate(draft.meetingDate);
      if (typeof draft.slaTargetPct === 'number') setSlaTargetPct(draft.slaTargetPct);
      if (Array.isArray(draft.includedSlides) && draft.includedSlides.length > 0) {
        setIncludedSlides(draft.includedSlides);
      }
      if (typeof draft.executiveCommentary === 'string' && draft.executiveCommentary.trim()) {
        setExecutiveCommentary(draft.executiveCommentary);
        setHasCustomNarrative(true);
      } else {
        setExecutiveCommentary(packData.autoExecutiveCommentary);
        setHasCustomNarrative(false);
      }
      if (Array.isArray(draft.boardDecisions) && draft.boardDecisions.length > 0) {
        setBoardDecisions(draft.boardDecisions);
      } else {
        setBoardDecisions(packData.autoBoardDecisions);
      }
    } else {
      setPreparedBy(userDisplayName || 'Estates Director');
      setCommitteeName(
        periodType === 'annual' ? ANNUAL_COMMITTEE_PRESETS[0] : MONTHLY_COMMITTEE_PRESETS[0]
      );
      setExecutiveCommentary(packData.autoExecutiveCommentary);
      setBoardDecisions(packData.autoBoardDecisions);
      setHasCustomNarrative(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, companyId, periodMeta.periodKey]);

  // Keep auto commentary synced when building scope or live metrics change if user hasn't customised narrative
  const autoBoardDecisionsKey = packData.autoBoardDecisions.join('\u0001');
  useEffect(() => {
    if (!isActive || hasCustomNarrative) return;
    setExecutiveCommentary((prev) =>
      prev === packData.autoExecutiveCommentary ? prev : packData.autoExecutiveCommentary
    );
    setBoardDecisions((prev) =>
      prev.join('\u0001') === autoBoardDecisionsKey ? prev : packData.autoBoardDecisions
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, hasCustomNarrative, packData.autoExecutiveCommentary, autoBoardDecisionsKey]);

  const currentConfig: BoardPackConfig = useMemo(
    () => ({
      periodType,
      reportMonth,
      reportYear,
      buildingScope,
      committeeName: committeeName.trim() || activePresets[0],
      preparedBy: preparedBy.trim() || userDisplayName || 'Estates Manager',
      meetingDate: meetingDate || todayIso,
      slaTargetPct,
      executiveCommentary: executiveCommentary.trim() || packData.autoExecutiveCommentary,
      boardDecisions:
        boardDecisions.filter((d) => d.trim()).length > 0
          ? boardDecisions.filter((d) => d.trim())
          : packData.autoBoardDecisions,
      includedSlides:
        includedSlides.length > 0 ? includedSlides : [...ALL_BOARD_SLIDE_IDS],
    }),
    [
      periodType,
      reportMonth,
      reportYear,
      buildingScope,
      committeeName,
      activePresets,
      preparedBy,
      userDisplayName,
      meetingDate,
      todayIso,
      slaTargetPct,
      executiveCommentary,
      packData.autoExecutiveCommentary,
      boardDecisions,
      packData.autoBoardDecisions,
      includedSlides,
    ]
  );

  // Persist draft automatically per company + periodKey
  useEffect(() => {
    if (!isActive) return;
    saveBoardPackDraft(companyId || 'default', periodMeta.periodKey, currentConfig);
  }, [isActive, companyId, periodMeta.periodKey, currentConfig]);

  const handleToggleSlide = (slideId: BoardSlideId) => {
    setIncludedSlides((prev) => {
      if (prev.includes(slideId)) {
        if (prev.length <= 1) return prev; // Keep at least 1 slide
        return prev.filter((id) => id !== slideId);
      }
      // Preserve canonical catalog ordering
      return ALL_BOARD_SLIDE_IDS.filter((id) => id === slideId || prev.includes(id));
    });
  };

  const handleLaunchPresentation = (startIdx = 0) => {
    setPresentationStartIndex(startIdx);
    setIsPresenting(true);
    onLogReportActivity?.(
      'presented',
      `Launched live ${packData.reportMonthLabel} Board Compliance Pack presentation (${currentConfig.includedSlides.length} slides · ${buildingScope === 'ALL' ? 'Entire Estate' : buildingScope})`
    );
  };

  const handleDownloadPdf = async () => {
    setExportStatus(`Preparing ${packData.reportMonthLabel} Board Compliance Pack PDF...`);
    try {
      const { generateBoardCompliancePackPdf } = await import('../../utils/boardPackPdfGenerator');
      generateBoardCompliancePackPdf(packData, currentConfig, resolvedBranding);
      setExportStatus(`Downloaded ${packData.reportMonthLabel} Board Compliance Pack PDF`);
      setTimeout(() => setExportStatus(null), 4000);
      onLogReportActivity?.(
        'exported_pdf',
        `Exported ${packData.reportMonthLabel} Board Compliance Pack PDF (${currentConfig.includedSlides.length} slides · ${buildingScope === 'ALL' ? 'Entire Estate' : buildingScope})`
      );
    } catch (err) {
      console.error('Failed to export Board Compliance Pack PDF:', err);
      setExportStatus('Could not generate PDF right now — please retry.');
      setTimeout(() => setExportStatus(null), 4000);
    }
  };

  const handleResetAutoNarrative = () => {
    setExecutiveCommentary(packData.autoExecutiveCommentary);
    setBoardDecisions(packData.autoBoardDecisions);
    setHasCustomNarrative(false);
  };

  const maxMonthlySpend = useMemo(
    () => Math.max(1, ...packData.monthlyBreakdown.map((m) => m.poSpendGross)),
    [packData.monthlyBreakdown]
  );
  const maxMonthlyFaults = useMemo(
    () => Math.max(1, ...packData.monthlyBreakdown.map((m) => m.reactiveReported)),
    [packData.monthlyBreakdown]
  );
  const totalYearFaults = useMemo(
    () => packData.monthlyBreakdown.reduce((sum, m) => sum + m.reactiveReported, 0),
    [packData.monthlyBreakdown]
  );
  const totalYearSpend = useMemo(
    () => packData.monthlyBreakdown.reduce((sum, m) => sum + m.poSpendGross, 0),
    [packData.monthlyBreakdown]
  );

  if (isPresenting) {
    return (
      <BoardPackPresentationView
        data={packData}
        config={currentConfig}
        initialSlideIndex={presentationStartIndex}
        onExit={() => setIsPresenting(false)}
        onEditSetup={() => setIsPresenting(false)}
        onDownloadPdf={handleDownloadPdf}
      />
    );
  }

  const ragToneClass =
    packData.overallRag === 'RED'
      ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
      : packData.overallRag === 'AMBER'
      ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
      : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200';

  const periodSwitcherSegmented = (
    <div
      role="tablist"
      aria-label="Board report period cadence"
      className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
    >
      <button
        id="board-pack-period-monthly-btn"
        type="button"
        role="tab"
        aria-selected={periodType === 'monthly'}
        onClick={() => handleSwitchPeriodType('monthly')}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
          periodType === 'monthly'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <Calendar className="w-3.5 h-3.5" />
        <span>Monthly</span>
      </button>
      <button
        id="board-pack-period-annual-btn"
        type="button"
        role="tab"
        aria-selected={periodType === 'annual'}
        onClick={() => handleSwitchPeriodType('annual')}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
          periodType === 'annual'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <CalendarRange className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
        <span>Yearly (Annual)</span>
      </button>
    </div>
  );

  const livePreviewCard = (
    <section className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${ragToneClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            Live Board Assurance: {packData.overallRag} ({packData.reportMonthLabel})
          </span>
        </div>
        <span className="text-[11px] font-semibold opacity-80">
          {packData.buildingScope === 'ALL' ? 'Entire Estate' : packData.buildingScope}
        </span>
      </div>
      <p className="text-xs leading-relaxed opacity-90">{packData.overallRagReason}</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2.5 pt-1">
        <div className="rounded-xl bg-white/85 dark:bg-slate-900/70 border border-black/5 dark:border-white/10 px-3 py-2.5">
          <div className="text-[10px] font-semibold uppercase text-slate-500">PPM Compliance</div>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
            {packData.headlines.compliancePct}%
          </div>
          <div className="text-[10px] text-slate-500">
            Target {packData.slaTargetPct}% · {packData.headlines.overdueStatutory} stat. overdue
          </div>
        </div>
        <div className="rounded-xl bg-white/85 dark:bg-slate-900/70 border border-black/5 dark:border-white/10 px-3 py-2.5">
          <div className="text-[10px] font-semibold uppercase text-slate-500 flex items-center gap-1">
            <FileCheck2 className="w-3 h-3" /> Cert Vault
          </div>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
            {packData.headlines.certValidPct}%
          </div>
          <div className="text-[10px] text-slate-500">
            {packData.headlines.certExpiredCount} expired · {packData.headlines.certExpiring30dCount} due ≤30d
          </div>
        </div>
        <div className="rounded-xl bg-white/85 dark:bg-slate-900/70 border border-black/5 dark:border-white/10 px-3 py-2.5">
          <div className="text-[10px] font-semibold uppercase text-slate-500 flex items-center gap-1">
            <Wrench className="w-3 h-3" />{' '}
            {periodType === 'annual' ? `Faults (${packData.reportYear})` : 'Open Faults'}
          </div>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
            {periodType === 'annual'
              ? packData.headlines.reactiveReportedInPeriod
              : packData.headlines.reactiveOpenNow}
          </div>
          <div className="text-[10px] text-slate-500">
            {periodType === 'annual'
              ? `${packData.headlines.reactiveCompletedInPeriod} closed · ${packData.headlines.reactiveOpenNow} open now`
              : `${packData.headlines.reactiveCompletedInPeriod} closed in month`}
          </div>
        </div>
        <div className="rounded-xl bg-white/85 dark:bg-slate-900/70 border border-black/5 dark:border-white/10 px-3 py-2.5">
          <div className="text-[10px] font-semibold uppercase text-slate-500 flex items-center gap-1">
            <Receipt className="w-3 h-3" />{' '}
            {periodType === 'annual' ? `${packData.reportYear} PO Spend` : 'YTD Committed'}
          </div>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
            {formatGbpCompact(
              periodType === 'annual'
                ? packData.headlines.periodSpendGross
                : packData.headlines.ytdCommittedGross
            )}
          </div>
          <div className="text-[10px] text-slate-500">
            {periodType === 'annual'
              ? `${packData.headlines.periodPoCount} POs · ${packData.headlines.budgetUtilizationPct}% budget`
              : `${formatGbpCompact(packData.headlines.periodSpendGross)} in month`}
          </div>
        </div>
      </div>
    </section>
  );

  const annualTrendPreviewCard = (
    <section
      id="board-pack-annual-trend-card"
      className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-orange-600 dark:text-orange-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            {packData.reportYear} 12-Month Trajectory (Jan – Dec)
          </h3>
        </div>
        <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
          {totalYearFaults} faults · {formatGbpCompact(totalYearSpend)}
        </span>
      </div>

      <div className="grid grid-cols-12 gap-1.5 items-end h-28 pt-2 px-1">
        {packData.monthlyBreakdown.map((row) => {
          const isSelectedMonth = periodType === 'monthly' && row.month === reportMonth;
          const spendPct = Math.round((row.poSpendGross / maxMonthlySpend) * 100);
          const faultPct = Math.round((row.reactiveReported / maxMonthlyFaults) * 100);
          const barHeight = Math.max(
            row.poSpendGross > 0 || row.reactiveReported > 0 ? 14 : 6,
            Math.max(spendPct, faultPct)
          );
          return (
            <div
              key={row.month}
              className="flex flex-col items-center gap-1 h-full justify-end group"
              title={`${row.shortLabel} ${packData.reportYear}: ${row.reactiveReported} faults (${row.reactiveCompleted} closed) · ${formatGbpCompact(row.poSpendGross)} (${row.poCount} POs)`}
            >
              <div className="w-full flex-1 flex items-end justify-center gap-0.5">
                <div
                  className={`w-full rounded-t-sm transition-all ${
                    isSelectedMonth
                      ? 'bg-orange-600 dark:bg-orange-500'
                      : periodType === 'annual'
                      ? 'bg-slate-800 dark:bg-slate-200 group-hover:bg-orange-600'
                      : 'bg-slate-300 dark:bg-slate-700 group-hover:bg-slate-500'
                  }`}
                  style={{ height: `${barHeight}%` }}
                />
              </div>
              <span
                className={`text-[10px] font-mono ${
                  isSelectedMonth
                    ? 'font-bold text-orange-700 dark:text-orange-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {row.shortLabel.slice(0, 1)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2.5">
        <span>
          {periodType === 'annual'
            ? 'Full 12-month breakdown is embedded automatically in Live Deck & PDF.'
            : `Highlighted bar: ${packData.reportMonthLabel} within ${packData.reportYear}.`}
        </span>
        {periodType === 'monthly' && (
          <button
            type="button"
            onClick={() => handleSwitchPeriodType('annual')}
            className="font-semibold text-orange-700 dark:text-orange-400 hover:underline cursor-pointer shrink-0 ml-2"
          >
            Switch to Annual →
          </button>
        )}
      </div>
    </section>
  );

  const scopeAndDetailsCard = (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          1. Reporting Period, Scope &amp; Committee Details
        </h3>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
          {periodType === 'annual' ? 'Annual Governance Deck' : 'Monthly Governance Deck'}
        </span>
      </div>

      {/* Period Cadence Row inside Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/90 dark:border-slate-800 px-3.5 py-2.5">
        <div>
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Reporting Cadence
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Choose Monthly for routine governor meetings or Yearly (Annual) for 12-month estate &amp; budget reviews.
          </div>
        </div>
        {periodSwitcherSegmented}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {periodType === 'monthly' ? (
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              Reporting Month
            </span>
            <select
              id="board-pack-month-select"
              value={reportMonth}
              onChange={(e) => {
                setReportMonth(e.target.value);
                setReportYear(e.target.value.slice(0, 4));
              }}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white"
            >
              {recentMonths.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <CalendarRange className="w-3.5 h-3.5 text-orange-500" />
              Reporting Year (Annual)
            </span>
            <select
              id="board-pack-year-select"
              value={reportYear}
              onChange={(e) => setReportYear(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white"
            >
              {recentYears.map((y) => (
                <option key={y.value} value={y.value}>
                  {y.label}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="space-y-1 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            Estate Scope
          </span>
          <select
            id="board-pack-building-select"
            value={buildingScope}
            onChange={(e) => setBuildingScope(e.target.value)}
            className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white"
          >
            <option value="ALL">Entire Estate ({buildings.length} buildings)</option>
            {buildings.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Board PPM SLA Target
          </span>
          <select
            value={slaTargetPct}
            onChange={(e) => setSlaTargetPct(Number(e.target.value))}
            className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white"
          >
            <option value={90}>90% Target</option>
            <option value={95}>95% Target (UK Standard)</option>
            <option value={98}>98% Target</option>
            <option value={100}>100% Zero-Tolerance</option>
          </select>
        </label>

        <label className="space-y-1 text-xs sm:col-span-2">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Committee / Presentation Title
          </span>
          <input
            type="text"
            value={committeeName}
            onChange={(e) => setCommitteeName(e.target.value)}
            placeholder={activePresets[0]}
            className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">Meeting Date</span>
          <input
            type="date"
            value={meetingDate}
            onChange={(e) => setMeetingDate(e.target.value)}
            className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </label>

        <label className="space-y-1 text-xs sm:col-span-3">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Prepared By / Presenter
          </span>
          <input
            type="text"
            value={preparedBy}
            onChange={(e) => setPreparedBy(e.target.value)}
            placeholder="Estates Director / Facilities Manager"
            className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </label>
      </div>

      {/* Committee Title Quick Presets */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="text-[11px] font-medium text-slate-500 mr-1">
          {periodType === 'annual' ? 'Annual Presets:' : 'Monthly Presets:'}
        </span>
        {activePresets.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setCommitteeName(preset)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer ${
              committeeName === preset
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {preset.split('—')[0].trim()}
          </button>
        ))}
      </div>
    </section>
  );

  const slidesSelectorCard = (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          2. Presentation Slides Included ({includedSlides.length} of {BOARD_SLIDE_CATALOG.length})
        </h3>
        <button
          type="button"
          onClick={() => setIncludedSlides([...ALL_BOARD_SLIDE_IDS])}
          className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
        >
          Select All
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {BOARD_SLIDE_CATALOG.map((slide, idx) => {
          const checked = includedSlides.includes(slide.id);
          return (
            <button
              key={slide.id}
              type="button"
              onClick={() => handleToggleSlide(slide.id)}
              className={`text-left rounded-xl p-3 border transition cursor-pointer flex items-start gap-3 ${
                checked
                  ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800'
                  : 'bg-slate-50/70 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 opacity-65'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                  checked
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600'
                }`}
              >
                {checked && <Check className="w-3.5 h-3.5" />}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {idx + 1}. {slide.shortTitle}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  {slide.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );

  const commentaryAndDecisionsCard = (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          3. Director&apos;s Commentary &amp; Board Decisions
        </h3>
        <button
          type="button"
          onClick={handleResetAutoNarrative}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh from Live Data</span>
        </button>
      </div>

      <label className="block space-y-1.5 text-xs">
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          Executive Summary Narrative (Slide 1 · Saved separately per {periodType === 'annual' ? 'year' : 'month'})
        </span>
        <textarea
          rows={4}
          value={executiveCommentary}
          onChange={(e) => {
            setExecutiveCommentary(e.target.value);
            setHasCustomNarrative(true);
          }}
          className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs leading-relaxed text-slate-900 dark:text-white"
        />
      </label>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Decisions / Capital Approvals Requested (Slide 7)
          </span>
          <button
            type="button"
            onClick={() => {
              setBoardDecisions((prev) => [...prev, '']);
              setHasCustomNarrative(true);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Item</span>
          </button>
        </div>
        <div className="space-y-2">
          {boardDecisions.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-slate-400 w-5 shrink-0">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={item}
                onChange={(e) => {
                  const val = e.target.value;
                  setBoardDecisions((prev) => prev.map((d, i) => (i === idx ? val : d)));
                  setHasCustomNarrative(true);
                }}
                placeholder="e.g. Approve £14,500 CapEx replacement of Main Hall AHU..."
                className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  setBoardDecisions((prev) => prev.filter((_, i) => i !== idx));
                  setHasCustomNarrative(true);
                }}
                className="p-2 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                aria-label={`Remove decision ${idx + 1}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );

  const deckOutlineQuickJumpCard = (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Live Deck Preview ({currentConfig.includedSlides.length} Slides)
        </h3>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Click any slide to present
        </span>
      </div>
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {currentConfig.includedSlides.map((slideId, idx) => {
          const meta =
            BOARD_SLIDE_CATALOG.find((s) => s.id === slideId) || BOARD_SLIDE_CATALOG[0];
          return (
            <button
              key={slideId}
              type="button"
              onClick={() => handleLaunchPresentation(idx)}
              className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 -mx-2 px-2 rounded-lg transition cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {meta.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {meta.shortTitle}
                  </div>
                </div>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-orange-600 shrink-0" />
            </button>
          );
        })}
      </div>
    </section>
  );

  // Full-Page Manager Section View
  if (variant === 'page') {
    return (
      <div
        id="board-compliance-pack-studio-page"
        className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5"
      >
        {/* Executive Page Header Bar */}
        <header className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 dark:bg-orange-500/20 border border-slate-800 dark:border-orange-500/30 text-orange-400 flex items-center justify-center shrink-0">
              <Presentation className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-orange-700 dark:text-orange-400">
                  Managers &amp; Directors · {companyName}
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {packData.reportMonthLabel}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Board Compliance Pack Studio
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Auto-compiled live from Assets, SFG20 PPMs, Certificate Vault, Reactive Dispatch &amp; PO Budgets for Monthly and Yearly (Annual) board presentations.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              id="board-pack-download-pdf-btn"
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition cursor-pointer shadow-2xs"
            >
              <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>
                Download {periodType === 'annual' ? 'Annual' : 'Monthly'} PDF
              </span>
            </button>
            <button
              id="board-pack-launch-presentation-btn"
              type="button"
              onClick={() => handleLaunchPresentation(0)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition cursor-pointer shadow-xs"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Present Live Deck ({currentConfig.includedSlides.length} Slides)</span>
            </button>
          </div>
        </header>

        {exportStatus && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{exportStatus}</span>
          </div>
        )}

        {/* Two-Column Manager Studio Workspace */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-5">
            {scopeAndDetailsCard}
            {slidesSelectorCard}
            {commentaryAndDecisionsCard}
          </div>

          <aside className="xl:col-span-5 space-y-5 xl:sticky xl:top-20">
            {livePreviewCard}
            {annualTrendPreviewCard}
            {deckOutlineQuickJumpCard}
          </aside>
        </div>
      </div>
    );
  }

  // Slide-Over Drawer fallback variant (preserved for backwards compatibility)
  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose || (() => {})}
      size="xl"
      ariaLabel="Governor & Board Compliance Pack Studio"
    >
      {/* Header */}
      <header className="bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 py-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-orange-600/20 border border-orange-500/40 text-orange-300 flex items-center justify-center shrink-0">
            <Presentation className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-orange-400">
              Managers &amp; Directors · {companyName}
            </div>
            <h2 className="text-base font-bold text-white tracking-tight truncate">
              {periodType === 'annual'
                ? 'Annual Governor / Board Compliance Pack'
                : 'Monthly Governor / Board Compliance Pack'}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer shrink-0"
          aria-label="Close Board Compliance Pack Studio"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Primary Action Strip */}
      <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          Auto-compiled live from Assets, SFG20 PPMs, Certificate Vault, Reactive Dispatch &amp; PO Budgets.
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            id="board-pack-download-pdf-btn"
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition cursor-pointer shadow-2xs"
          >
            <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Download Board Pack PDF</span>
          </button>
          <button
            id="board-pack-launch-presentation-btn"
            type="button"
            onClick={() => handleLaunchPresentation(0)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition cursor-pointer shadow-xs"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Present Live Deck ({currentConfig.includedSlides.length} Slides)</span>
          </button>
        </div>
      </div>

      {/* Scrollable Studio Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {exportStatus && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{exportStatus}</span>
          </div>
        )}

        {livePreviewCard}
        {scopeAndDetailsCard}
        {annualTrendPreviewCard}
        {slidesSelectorCard}
        {commentaryAndDecisionsCard}
      </div>
    </SlideOverDrawer>
  );
};

export const BoardCompliancePackDrawer: React.FC<BoardCompliancePackDrawerProps> = (props) => (
  <BoardCompliancePackStudio {...props} variant="drawer" />
);
