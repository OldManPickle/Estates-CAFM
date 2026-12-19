import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  Check,
  Clock,
  ExternalLink,
  Flag,
  PhoneCall,
  Save,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import type { AssetAuditReviewStatus, AssetItem, CalloutRecord } from '../../types';
import {
  AUDIT_REVIEW_STATUS_OPTIONS,
  AssetAuditSummary,
  formatDurationCompact,
  formatShortUkDate,
} from '../../utils/maintenanceAuditTrail';

interface AssetAuditTimelineDrawerProps {
  summary: AssetAuditSummary | null;
  onClose: () => void;
  onSaveReview: (asset: AssetItem, status: AssetAuditReviewStatus, note: string) => void;
  onLogCalloutForAsset: (asset: AssetItem) => void;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onOpenCalloutDetail?: (callout: CalloutRecord) => void;
}

type TimelineFilter = 'all' | 'callout' | 'reactive' | 'ppm';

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
  onClose,
  onSaveReview,
  onLogCalloutForAsset,
  onOpenAssetPassport,
  onOpenCalloutDetail,
}) => {
  const [reviewStatusDraft, setReviewStatusDraft] = useState<AssetAuditReviewStatus>('none');
  const [reviewNoteDraft, setReviewNoteDraft] = useState<string>('');
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilter>('all');
  const [justSaved, setJustSaved] = useState<boolean>(false);

  useEffect(() => {
    if (!summary) return;
    setReviewStatusDraft(summary.reviewStatus);
    setReviewNoteDraft(summary.reviewNote);
    setTimelineFilter('all');
    setJustSaved(false);
  }, [summary?.asset.id, summary?.reviewStatus, summary?.reviewNote]);

  useEffect(() => {
    if (!summary) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [summary, onClose]);

  const filteredTimeline = useMemo(() => {
    if (!summary) return [];
    if (timelineFilter === 'all') return summary.timeline;
    return summary.timeline.filter((ev) => ev.source === timelineFilter);
  }, [summary, timelineFilter]);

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

  return (
    <div
      id="audit-asset-drawer-backdrop"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex justify-end animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label={`Maintenance Audit Trail for ${asset.assetCode}`}
      onClick={onClose}
    >
      <div
        id="audit-asset-drawer-panel"
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-2xl overflow-hidden animate-drawer-slide-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {asset.assetCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{asset.building || 'Unassigned'}</span>
              {asset.location && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{asset.location}</span>
                </>
              )}
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight mt-1">
              {asset.assetDescription}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              <span>{asset.assetSystem}</span>
              <span aria-hidden="true">·</span>
              <span>SFG20 {asset.sfg20Tier}</span>
              <span aria-hidden="true">·</span>
              <span>BSRIA {asset.bsriaRisk}</span>
              {asset.assignedTo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{asset.assignedTo}</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit trail drawer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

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

          {/* Chronological Unified Audit Timeline */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Chronological Work History ({summary.timeline.length})
              </h4>

              <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                {(
                  [
                    { id: 'all', label: `All (${summary.timeline.length})` },
                    { id: 'callout', label: `Callouts (${summary.calloutCount})` },
                    { id: 'reactive', label: `Reactives (${summary.reactiveCount})` },
                    { id: 'ppm', label: `PPM (${summary.ppmLogCount})` },
                  ] as Array<{ id: TimelineFilter; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTimelineFilter(tab.id)}
                    className={`px-2 py-1 rounded-md transition cursor-pointer whitespace-nowrap ${
                      timelineFilter === tab.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredTimeline.length === 0 ? (
              <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No recorded events in this category for the selected time window.
              </div>
            ) : (
              <ol className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                {filteredTimeline.map((ev) => {
                  const sourceMeta =
                    ev.source === 'callout'
                      ? {
                          label: 'Contractor Callout',
                          icon: <PhoneCall className="w-3.5 h-3.5 text-red-600 dark:text-rose-400" />,
                          textClass: 'text-red-700 dark:text-rose-400',
                        }
                      : ev.source === 'reactive'
                      ? {
                          label: 'In-House Reactive',
                          icon: <Wrench className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />,
                          textClass: 'text-amber-700 dark:text-amber-400',
                        }
                      : {
                          label: 'PPM Maintenance',
                          icon: <CalendarRange className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />,
                          textClass: 'text-emerald-700 dark:text-emerald-400',
                        };

                  return (
                    <li key={ev.id} className="p-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="mt-0.5 shrink-0">{sourceMeta.icon}</div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                              <span className={`font-semibold ${sourceMeta.textClass}`}>
                                {sourceMeta.label}
                              </span>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                                {ev.reference}
                              </span>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="text-slate-600 dark:text-slate-400">
                                {ev.severityLabel}
                              </span>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span
                                className={
                                  ev.isOpenFault
                                    ? 'font-semibold text-red-700 dark:text-rose-400'
                                    : 'text-slate-600 dark:text-slate-400'
                                }
                              >
                                {ev.statusLabel}
                              </span>
                            </div>

                            <p className="text-xs font-semibold text-slate-900 dark:text-white mt-1 leading-snug">
                              {ev.title}
                            </p>
                            {ev.summary && (
                              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                                {ev.summary}
                              </p>
                            )}

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span>{ev.performer}</span>
                              {ev.workDurationSeconds && ev.workDurationSeconds > 0 ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                    <Clock className="w-3 h-3" />
                                    {formatDurationCompact(ev.workDurationSeconds)}
                                  </span>
                                </>
                              ) : null}
                              {ev.rawCallout && onOpenCalloutDetail && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <button
                                    type="button"
                                    onClick={() => onOpenCalloutDetail(ev.rawCallout!)}
                                    className="text-blue-700 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                                  >
                                    Inspect Callout
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 flex items-center gap-1">
                          {ev.isOpenFault && (
                            <AlertTriangle className="w-3 h-3 text-red-600 dark:text-rose-400 shrink-0" />
                          )}
                          <span>{ev.displayDate}</span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
