import React from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarCheck2,
  Clock,
  Flag,
  PhoneCall,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import {
  AUDIT_REVIEW_STATUS_OPTIONS,
  AssetAuditSummary,
  ProblemSeverityBand,
  formatWorkDuration,
} from '../../utils/maintenanceAuditTrail';

interface AssetBreakdownAuditCardProps {
  summary: AssetAuditSummary;
  onLogNewCallout?: () => void;
  compact?: boolean;
}

function getBandAccent(band: ProblemSeverityBand): {
  text: string;
  bar: string;
  border: string;
  bg: string;
} {
  switch (band) {
    case 'Critical':
      return {
        text: 'text-rose-700 dark:text-rose-400',
        bar: 'bg-rose-600 dark:bg-rose-500',
        border: 'border-rose-200 dark:border-rose-900/70',
        bg: 'bg-rose-50/60 dark:bg-rose-950/20',
      };
    case 'High':
      return {
        text: 'text-orange-700 dark:text-orange-400',
        bar: 'bg-orange-600 dark:bg-orange-500',
        border: 'border-orange-200 dark:border-orange-900/70',
        bg: 'bg-orange-50/50 dark:bg-orange-950/20',
      };
    case 'Elevated':
      return {
        text: 'text-amber-700 dark:text-amber-400',
        bar: 'bg-amber-500 dark:bg-amber-400',
        border: 'border-amber-200 dark:border-amber-900/70',
        bg: 'bg-amber-50/50 dark:bg-amber-950/20',
      };
    default:
      return {
        text: 'text-emerald-700 dark:text-emerald-400',
        bar: 'bg-emerald-600 dark:bg-emerald-500',
        border: 'border-slate-200 dark:border-slate-800',
        bg: 'bg-slate-50/70 dark:bg-slate-800/30',
      };
  }
}

export const AssetBreakdownAuditCard: React.FC<AssetBreakdownAuditCardProps> = ({
  summary,
  onLogNewCallout,
}) => {
  const accent = getBandAccent(summary.severityBand);
  const reviewMeta = AUDIT_REVIEW_STATUS_OPTIONS.find((opt) => opt.value === summary.reviewStatus);
  const scorePct = Math.max(0, Math.min(100, summary.problemScore));

  return (
    <div
      className={`passport-print-section rounded-xl border ${accent.border} ${accent.bg} p-4 space-y-3.5`}
    >
      {/* Top Header: Breakdown & Callout Audit Score */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Activity className={`w-4 h-4 shrink-0 ${accent.text}`} />
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-800 dark:text-slate-100">
              Breakdown &amp; Callout Audit
            </h4>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className={`text-xs font-semibold ${accent.text}`}>
              {summary.severityBand} Reliability Profile
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Combined reliability audit across contractor callouts, in-house reactive breakdowns, and PPM service history.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-left sm:text-right">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Problem Score
            </div>
            <div className="flex items-baseline gap-1">
              <span className={`text-xl font-bold font-mono tabular-nums ${accent.text}`}>
                {summary.problemScore}
              </span>
              <span className="text-xs font-mono text-slate-400 dark:text-slate-500">/ 100</span>
            </div>
          </div>

          {onLogNewCallout && (
            <button
              type="button"
              onClick={onLogNewCallout}
              className="no-print px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Log Breakdown</span>
            </button>
          )}
        </div>
      </div>

      {/* Problem Score Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${accent.bar}`}
          style={{ width: `${scorePct}%` }}
        />
      </div>

      {/* 4-Column Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <PhoneCall className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span>Callouts</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {summary.calloutCount}
            </span>
            {summary.openCalloutCount > 0 && (
              <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                {summary.openCalloutCount} open
              </span>
            )}
          </div>
        </div>

        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <Wrench className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span>In-House Reactives</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {summary.reactiveCount}
            </span>
            {summary.openReactiveCount > 0 && (
              <span className="text-[11px] font-semibold text-orange-700 dark:text-orange-400">
                {summary.openReactiveCount} open
              </span>
            )}
          </div>
        </div>

        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <CalendarCheck2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span>PPM Logs</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {summary.ppmLogCount}
            </span>
            {summary.ppmRemedialCount > 0 && (
              <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                {summary.ppmRemedialCount} remedial
              </span>
            )}
          </div>
        </div>

        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{summary.reactiveWorkSeconds > 0 ? 'Repair Time' : 'Last Work'}</span>
          </div>
          <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
            {summary.reactiveWorkSeconds > 0
              ? formatWorkDuration(summary.reactiveWorkSeconds)
              : summary.lastWorkDisplay}
          </div>
        </div>
      </div>

      {/* Audit Flag / Manager Review Note (if set) */}
      {summary.reviewStatus !== 'none' && reviewMeta && (
        <div className="flex items-start gap-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/70 px-3 py-2 text-xs">
          <Flag className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              Audit Flag: {reviewMeta.label}
              {summary.asset.auditReviewedBy && (
                <span className="font-normal text-slate-500 dark:text-slate-400 ml-1.5">
                  by {summary.asset.auditReviewedBy}
                </span>
              )}
            </div>
            {summary.reviewNote && (
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {summary.reviewNote}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Problem Score Drivers (shown when any score factors exist) */}
      {summary.scoreFactors.length > 0 && (
        <div className="pt-1 border-t border-slate-200/80 dark:border-slate-800/80 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
            {summary.problemScore >= 40 ? (
              <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            )}
            <span>Audit Score Factors</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
            {summary.scoreFactors.map((factor, idx) => (
              <div
                key={`${factor.label}-${idx}`}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-slate-700 dark:text-slate-300 truncate">{factor.label}</span>
                <span
                  className={`font-mono tabular-nums font-semibold shrink-0 ${
                    factor.tone === 'rose'
                      ? 'text-rose-700 dark:text-rose-400'
                      : factor.tone === 'amber'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  +{factor.points} pts
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
