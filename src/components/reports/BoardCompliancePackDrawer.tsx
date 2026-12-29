import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Check,
  Download,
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
  BoardSlideId,
  buildBoardCompliancePack,
  formatGbpCompact,
  getRecentReportMonths,
  loadBoardPackDraft,
  saveBoardPackDraft,
} from '../../utils/boardCompliancePack';
import { BoardPackPresentationView } from './BoardPackPresentationView';

export interface BoardCompliancePackDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  companyId: string;
  companyName: string;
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

const COMMITTEE_PRESETS = [
  'Board of Governors — Estates Compliance Pack',
  'Resources & Estates Committee Report',
  'Board of Trustees — Property & Safety Pack',
  'Executive Leadership Monthly Estates Review',
];

export const BoardCompliancePackDrawer: React.FC<BoardCompliancePackDrawerProps> = ({
  isOpen,
  onClose,
  companyId,
  companyName,
  userDisplayName,
  buildings,
  assets,
  ppmRegimes = [],
  callouts,
  reactiveJobs = [],
  documents = [],
  contractors = [],
  purchaseOrders = [],
  costCodes = [],
  onLogReportActivity,
}) => {
  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);
  const defaultMonth = todayIso.slice(0, 7);
  const recentMonths = useMemo(() => getRecentReportMonths(todayIso, 12), [todayIso]);

  const [reportMonth, setReportMonth] = useState<string>(defaultMonth);
  const [buildingScope, setBuildingScope] = useState<string>('ALL');
  const [committeeName, setCommitteeName] = useState<string>(COMMITTEE_PRESETS[0]);
  const [preparedBy, setPreparedBy] = useState<string>(userDisplayName || 'Estates Director');
  const [meetingDate, setMeetingDate] = useState<string>(todayIso);
  const [slaTargetPct, setSlaTargetPct] = useState<number>(95);
  const [includedSlides, setIncludedSlides] = useState<BoardSlideId[]>([...ALL_BOARD_SLIDE_IDS]);
  const [executiveCommentary, setExecutiveCommentary] = useState<string>('');
  const [boardDecisions, setBoardDecisions] = useState<string[]>([]);
  const [hasCustomNarrative, setHasCustomNarrative] = useState<boolean>(false);
  const [isPresenting, setIsPresenting] = useState<boolean>(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  // Build live Board Pack dataset
  const packData = useMemo(
    () =>
      buildBoardCompliancePack({
        companyName,
        reportMonth,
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
      reportMonth,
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

  // Load saved draft for company + reporting month when opened or month changes
  useEffect(() => {
    if (!isOpen) return;
    const draft = loadBoardPackDraft(companyId || 'default', reportMonth);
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
      setExecutiveCommentary(packData.autoExecutiveCommentary);
      setBoardDecisions(packData.autoBoardDecisions);
      setHasCustomNarrative(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, companyId, reportMonth]);

  // Keep auto commentary synced when building scope changes if user hasn't customised narrative
  useEffect(() => {
    if (!isOpen || hasCustomNarrative) return;
    setExecutiveCommentary(packData.autoExecutiveCommentary);
    setBoardDecisions(packData.autoBoardDecisions);
  }, [isOpen, hasCustomNarrative, packData.autoExecutiveCommentary, packData.autoBoardDecisions]);

  const currentConfig: BoardPackConfig = useMemo(
    () => ({
      reportMonth,
      buildingScope,
      committeeName: committeeName.trim() || COMMITTEE_PRESETS[0],
      preparedBy: preparedBy.trim() || userDisplayName || 'Estates Admin',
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
      reportMonth,
      buildingScope,
      committeeName,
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

  // Persist draft automatically
  useEffect(() => {
    if (!isOpen) return;
    saveBoardPackDraft(companyId || 'default', reportMonth, currentConfig);
  }, [isOpen, companyId, reportMonth, currentConfig]);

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

  const handleLaunchPresentation = () => {
    setIsPresenting(true);
    onLogReportActivity?.(
      'presented',
      `Launched live ${packData.reportMonthLabel} Board Compliance Pack presentation (${currentConfig.includedSlides.length} slides · ${buildingScope === 'ALL' ? 'Entire Estate' : buildingScope})`
    );
  };

  const handleDownloadPdf = async () => {
    setExportStatus('Preparing Board Compliance Pack PDF...');
    try {
      const { generateBoardCompliancePackPdf } = await import('../../utils/boardPackPdfGenerator');
      generateBoardCompliancePackPdf(packData, currentConfig);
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

  if (isPresenting) {
    return (
      <BoardPackPresentationView
        data={packData}
        config={currentConfig}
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

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      ariaLabel="Monthly Governor & Board Compliance Pack Studio"
    >
      {/* Header */}
      <header className="bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 py-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-orange-600/20 border border-orange-500/40 text-orange-300 flex items-center justify-center shrink-0">
            <Presentation className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-orange-400">
              Admin Executive Reporting · {companyName}
            </div>
            <h2 className="text-base font-bold text-white tracking-tight truncate">
              Monthly Governor / Board Compliance Pack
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
            onClick={handleLaunchPresentation}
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

        {/* Live Executive Assurance Preview Card */}
        <section className={`rounded-2xl border p-4 space-y-3 ${ragToneClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                Live Board Assurance Status: {packData.overallRag} ({packData.reportMonthLabel})
              </span>
            </div>
            <span className="text-[11px] font-semibold opacity-80">
              {packData.buildingScope === 'ALL' ? 'Entire Estate' : packData.buildingScope}
            </span>
          </div>
          <p className="text-xs leading-relaxed opacity-90">{packData.overallRagReason}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-black/5 dark:border-white/10 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase text-slate-500">PPM Compliance</div>
              <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                {packData.headlines.compliancePct}%
              </div>
            </div>
            <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-black/5 dark:border-white/10 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase text-slate-500 flex items-center gap-1">
                <FileCheck2 className="w-3 h-3" /> Cert Vault
              </div>
              <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                {packData.headlines.certValidPct}%
              </div>
            </div>
            <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-black/5 dark:border-white/10 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase text-slate-500 flex items-center gap-1">
                <Wrench className="w-3 h-3" /> Open Faults
              </div>
              <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                {packData.headlines.reactiveOpenNow}
              </div>
            </div>
            <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-black/5 dark:border-white/10 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase text-slate-500 flex items-center gap-1">
                <Receipt className="w-3 h-3" /> YTD Committed
              </div>
              <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                {formatGbpCompact(packData.headlines.ytdCommittedGross)}
              </div>
            </div>
          </div>
        </section>

        {/* Report Scope & Meeting Details */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            1. Reporting Period, Scope &amp; Committee Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                Reporting Month
              </span>
              <select
                id="board-pack-month-select"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white"
              >
                {recentMonths.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>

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
                placeholder="e.g. Board of Governors — Estates Compliance Pack"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Meeting Date
              </span>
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
            <span className="text-[11px] font-medium text-slate-500 mr-1">Presets:</span>
            {COMMITTEE_PRESETS.map((preset) => (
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

        {/* Slides Included Selector */}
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

        {/* Editable Executive Commentary & Governor Decisions */}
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
              Executive Summary Narrative (Slide 1)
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
      </div>
    </SlideOverDrawer>
  );
};
