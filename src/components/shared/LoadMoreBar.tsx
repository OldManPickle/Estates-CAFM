import React from 'react';
import { ChevronDown } from 'lucide-react';

interface LoadMoreBarProps {
  shownCount: number;
  totalCount: number;
  stepSize?: number;
  itemLabel?: string;
  onLoadMore: () => void;
  onShowAll?: () => void;
  className?: string;
}

/**
 * Calm, minimalist pagination footer for list and timeline views.
 * Keeps initial DOM size small (25–50 rows) while letting users expand seamlessly.
 */
export const LoadMoreBar: React.FC<LoadMoreBarProps> = ({
  shownCount,
  totalCount,
  stepSize = 50,
  itemLabel = 'items',
  onLoadMore,
  onShowAll,
  className = '',
}) => {
  if (totalCount <= shownCount) return null;
  const remaining = totalCount - shownCount;
  const nextBatch = Math.min(stepSize, remaining);

  return (
    <div
      className={`px-4 py-3 bg-[#F8F9FA] dark:bg-slate-900/80 border-t border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs ${className}`.trim()}
    >
      <span className="text-[#6B7280] dark:text-slate-400 tabular-nums">
        Showing <strong className="font-semibold text-[#111827] dark:text-white">{shownCount}</strong> of{' '}
        <strong className="font-semibold text-[#111827] dark:text-white">{totalCount}</strong> {itemLabel}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onLoadMore}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
          <span>Load {nextBatch} more</span>
        </button>
        {onShowAll && remaining > stepSize && (
          <button
            type="button"
            onClick={onShowAll}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white transition-colors cursor-pointer"
          >
            Show all ({totalCount})
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * Lightweight layout-matched skeleton displayed immediately on lazy module transitions
 * instead of a blocking blank spinner box.
 */
export const ModuleSkeletonFallback: React.FC<{ label?: string }> = ({ label }) => (
  <div
    aria-label={label ? `Loading ${label}` : 'Loading module'}
    className="space-y-4 animate-pulse"
  >
    <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-5 flex items-center justify-between gap-4">
      <div className="space-y-2 w-1/2 max-w-md">
        <div className="h-5 rounded bg-slate-200 dark:bg-slate-800 w-2/3" />
        <div className="h-3.5 rounded bg-slate-100 dark:bg-slate-800/70 w-full" />
      </div>
      <div className="flex items-center gap-2">
        <div className="h-8 w-24 rounded-lg bg-slate-100 dark:bg-slate-800" />
        <div className="h-8 w-28 rounded-lg bg-slate-200 dark:bg-slate-800" />
      </div>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3"
        >
          <div className="h-3 w-24 rounded bg-slate-100 dark:bg-slate-800" />
          <div className="h-7 w-20 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-2.5 w-32 rounded bg-slate-100 dark:bg-slate-800/70" />
        </div>
      ))}
    </div>

    <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-5 space-y-3">
      {[0, 1, 2, 3, 4].map((row) => (
        <div
          key={row}
          className="h-10 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
        />
      ))}
    </div>
  </div>
);
