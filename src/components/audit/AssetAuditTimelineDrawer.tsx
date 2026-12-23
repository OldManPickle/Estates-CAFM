import React, { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  FileText,
  Flag,
  Loader2,
  PhoneCall,
  Save,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { AssetAuditReviewStatus, AssetItem, CalloutRecord } from '../../types';
import {
  AUDIT_REVIEW_STATUS_OPTIONS,
  AssetAuditSummary,
  formatDurationCompact,
  formatShortUkDate,
} from '../../utils/maintenanceAuditTrail';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import { VisualWorkHistoryTimeline } from './VisualWorkHistoryTimeline';

interface AssetAuditTimelineDrawerProps {
  summary: AssetAuditSummary | null;
  companyName?: string;
  onClose: () => void;
  onSaveReview: (asset: AssetItem, status: AssetAuditReviewStatus, note: string) => void;
  onLogCalloutForAsset: (asset: AssetItem) => void;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onOpenCalloutDetail?: (callout: CalloutRecord) => void;
}

function getSeverityTextClass(band: AssetAuditSummary['severityBand']): string {
  switch (band) {
    case 'Critical':
      return 'text-red-700 dark:text-rose-400';
    case 'High':
      return 'text-amber-700 dark:text-amber-400';
    case 'Elevated':
      return 'text-blue-700 dark:text-blue-400';
    default:
      return 'text-emerald-700 dark:text-emerald-400';
  }
}

function getSeverityBarClass(band: AssetAuditSummary['severityBand']): string {
  switch (band) {
    case 'Critical':
      return 'bg-red-600 dark:bg-rose-500';
    case 'High':
      return 'bg-amber-500 dark:bg-amber-400';
    case 'Elevated':
      return 'bg-blue-600 dark:bg-blue-500';
    default:
      return 'bg-emerald-600 dark:bg-emerald-500';
  }
}

export const AssetAuditTimelineDrawer: React.FC<AssetAuditTimelineDrawerProps> = ({
  summary,
  companyName = 'Estates CAFM',
  onClose,
  onSaveReview,
  onLogCalloutForAsset,
  onOpenAssetPassport,
  onOpenCalloutDetail,
}) => {
  const [reviewStatusDraft, setReviewStatusDraft] = useState<AssetAuditReviewStatus>('none');
  const [reviewNoteDraft, setReviewNoteDraft] = useState<string>('');
  const [justSaved, setJustSaved] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  useEffect(() => {
    if (!summary) return;
    setReviewStatusDraft(summary.reviewStatus);
    setReviewNoteDraft(summary.reviewNote);
    setJustSaved(false);
  }, [summary?.asset.id, summary?.reviewStatus, summary?.reviewNote]);

  if (!summary) return null;

  const { asset } = summary;
  const isDirty =
    reviewStatusDraft !== summary.reviewStatus ||
    reviewNoteDraft.trim() !== summary.reviewNote.trim();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveReview(asset, reviewStatusDraft, reviewNoteDraft.trim().slice(0, 1000));
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2200);
  };

  const handleExportAssetPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const { generateSingleAssetAuditPdf } = await import('../../utils/auditTrailPdfGenerator');
      generateSingleAssetAuditPdf(summary, companyName);
    } catch (err) {
      console.error('Failed to generate single-asset audit PDF:', err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <SlideOverDrawer
      id="audit-asset-drawer-backdrop"
      panelId="audit-asset-drawer-panel"
      size="2xl"
      ariaLabel={`Maintenance Audit Trail for ${asset.assetCode}`}
      onClose={onClose}
    >
        {/* Unified Dark Drawer Header */}
        <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-600/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-slate-400">
                <span className="font-semibold text-amber-300">
                  {asset.assetCode}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-sans text-slate-300">{asset.building || 'Unassigned'}</span>
                {asset.location && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="font-sans truncate">{asset.location}</span>
                  </>
                )}
              </div>
              <h2 className="text-base font-bold text-white tracking-tight leading-snug mt-0.5">
                {asset.assetDescription}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                <span>{asset.assetSystem}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>SFG20 {asset.sfg20Tier}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>BSRIA {asset.bsriaRisk}</span>
                {asset.assignedTo && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-300">{asset.assignedTo}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit trail drawer"
            title="Close"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Quick Actions + Score Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
            <div className="sm:col-span-7 border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Problem Score
                </span>
                <span className={`text-xs font-semibold ${getSeverityTextClass(summary.severityBand)}`}>
                  {summary.severityBand} Priority
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {summary.problemScore}
                </span>
                <span className="text-xs font-mono text-slate-400 dark:text-slate-500">/ 100</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 ml-auto font-mono tabular-nums">
                  {summary.totalWorkCount} total work event{summary.totalWorkCount === 1 ? '' : 's'}
                </span>
              </div>
              <div className="mt-2.5 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${getSeverityBarClass(summary.severityBand)}`}
                  style={{ width: `${Math.max(4, summary.problemScore)}%` }}
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums">
                <span className="text-red-700 dark:text-rose-400 font-semibold">
                  {summary.calloutCount} Callout{summary.calloutCount === 1 ? '' : 's'}
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-amber-700 dark:text-amber-400 font-semibold">
                  {summary.reactiveCount} Reactive{summary.reactiveCount === 1 ? '' : 's'}
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  {summary.ppmLogCount} PPM
                </span>
                {summary.reactiveWorkSeconds > 0 && (
                  <>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {formatDurationCompact(summary.reactiveWorkSeconds)} repair time
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="sm:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-2.5 bg-slate-50/60 dark:bg-slate-950/40">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Direct Asset Actions
              </div>
              <div className="flex flex-col gap-2">
                <button
                  id="audit-drawer-log-callout-btn"
                  type="button"
                  onClick={() => onLogCalloutForAsset(asset)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition cursor-pointer whitespace-nowrap"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Log Contractor Callout</span>
                </button>
                <button
                  id="audit-drawer-export-pdf-btn"
                  type="button"
                  onClick={handleExportAssetPdf}
                  disabled={isExportingPdf}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-slate-200 rounded-lg transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {isExportingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileText className="w-3.5 h-3.5" />
                  )}
                  <span>{isExportingPdf ? 'Generating PDF…' : 'Export Audit PDF'}</span>
                </button>
                <button
                  id="audit-drawer-open-passport-btn"
                  type="button"
                  onClick={() => onOpenAssetPassport(asset)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Full Asset Passport</span>
                </button>
              </div>
            </div>
          </div>

          {/* Transparent Problem Score Breakdown */}
          {summary.scoreFactors.length > 0 && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Why This Asset Ranks Here</span>
                </h4>
                <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  Deterministic score factors
                </span>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {summary.scoreFactors.map((factor, idx) => (
                  <li key={idx} className="py-1.5 flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-700 dark:text-slate-300">{factor.label}</span>
                    <span
                      className={`font-mono tabular-nums font-semibold shrink-0 ${
                        factor.tone === 'crimson'
                          ? 'text-red-700 dark:text-rose-400'
                          : factor.tone === 'amber'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      +{factor.points} pts
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Manager Review & Capital Replacement Flagging Form */}
          <form
            onSubmit={handleSave}
            className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 bg-slate-50/50 dark:bg-slate-950/30"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-[#EA580C] dark:text-orange-400" />
                <span>Estates Review & Escalation Status</span>
              </h4>
              {asset.auditReviewedAt && (
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Last reviewed {formatShortUkDate(asset.auditReviewedAt)}
                  {asset.auditReviewedBy ? ` · ${asset.auditReviewedBy}` : ''}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {AUDIT_REVIEW_STATUS_OPTIONS.map((opt) => {
                const isSelected = reviewStatusDraft === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setReviewStatusDraft(opt.value)}
                    title={opt.description}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer text-center ${
                      isSelected
                        ? opt.value === 'replace_planned'
                          ? 'bg-red-600 text-white border-red-600'
                          : opt.value === 'under_review'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : opt.value === 'watchlist'
                          ? 'bg-orange-600 text-white border-orange-600'
                          : opt.value === 'resolved'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="audit-review-note-input"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Manager Review Note / CapEx Recommendation
              </label>
              <textarea
                id="audit-review-note-input"
                rows={2}
                maxLength={1000}
                value={reviewNoteDraft}
                onChange={(e) => setReviewNoteDraft(e.target.value)}
                placeholder="e.g., 3 compressor callouts in 60 days — obtain capital replacement quote for next committee meeting..."
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600 resize-y"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {reviewNoteDraft.length}/1000 chars
              </span>
              <div className="flex items-center gap-2">
                {justSaved && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <Check className="w-3.5 h-3.5" />
                    Saved
                  </span>
                )}
                <button
                  id="audit-drawer-save-review-btn"
                  type="submit"
                  disabled={!isDirty}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-slate-200 rounded-lg transition cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Review</span>
                </button>
              </div>
            </div>
          </form>

          {/* Visual Chronological Work History */}
          <VisualWorkHistoryTimeline
            summary={summary}
            onOpenCalloutDetail={onOpenCalloutDetail}
          />
        </div>
    </SlideOverDrawer>
  );
};
