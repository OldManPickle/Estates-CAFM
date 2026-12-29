import React from 'react';
import { ArrowLeft, ChevronRight, X } from 'lucide-react';
import type { DrawerStackEntry } from '../../hooks/useDrawerStack';
import type { RelationalEntityType } from '../../utils/relationalGraph';

interface DrawerBreadcrumbBarProps {
  stack: DrawerStackEntry[];
  onBack: () => void;
  onJumpTo: (index: number) => void;
  onCloseAll: () => void;
}

const TYPE_SHORT_LABEL: Record<RelationalEntityType, string> = {
  asset: 'Asset',
  contractor: 'Contractor',
  ppm: 'PPM',
  callout: 'Call-Out',
  reactive: 'Breakdown',
  personal_job: 'In-House Job',
  quote: 'Quote',
  po: 'PO',
  cost_code: 'Cost Code',
  document: 'Document',
};

/**
 * Compact high-contrast breadcrumb bar displayed at the top of any stacked entity drawer.
 * Lets users return to the parent record, jump to any ancestor, or close the entire stack.
 */
export const DrawerBreadcrumbBar: React.FC<DrawerBreadcrumbBarProps> = ({
  stack,
  onBack,
  onJumpTo,
  onCloseAll,
}) => {
  if (stack.length <= 1) return null;

  const parent = stack[stack.length - 2];

  return (
    <div
      id="drawer-breadcrumb-bar"
      className="shrink-0 px-4 sm:px-5 py-2 bg-[#F8F9FA] dark:bg-slate-900/95 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          id="drawer-stack-back-btn"
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold transition-colors cursor-pointer shrink-0"
          title={`Return to ${TYPE_SHORT_LABEL[parent.type]}: ${parent.label}`}
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#6B7280] dark:text-slate-400" />
          <span className="truncate max-w-[180px] sm:max-w-[220px]">
            Back to {TYPE_SHORT_LABEL[parent.type]}: {parent.label}
          </span>
        </button>

        {/* Full Clickable Trail */}
        <nav
          aria-label="Drawer record trail"
          className="hidden md:flex items-center gap-1 min-w-0 overflow-x-auto text-[11px]"
        >
          {stack.map((entry, idx) => {
            const isCurrent = idx === stack.length - 1;
            return (
              <React.Fragment key={`${entry.type}:${entry.id}:${idx}`}>
                {idx > 0 && (
                  <ChevronRight className="w-3 h-3 text-[#6B7280] dark:text-slate-500 shrink-0" />
                )}
                {isCurrent ? (
                  <span
                    className="font-semibold text-[#111827] dark:text-slate-100 truncate max-w-[160px]"
                    title={`${TYPE_SHORT_LABEL[entry.type]}: ${entry.label}`}
                  >
                    {entry.label}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onJumpTo(idx)}
                    className="text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-100 hover:underline truncate max-w-[130px] cursor-pointer"
                    title={`Jump to ${TYPE_SHORT_LABEL[entry.type]}: ${entry.label}`}
                  >
                    {entry.label}
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      <button
        id="drawer-stack-close-all-btn"
        type="button"
        onClick={onCloseAll}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        title="Close all open record drawers"
      >
        <X className="w-3 h-3" />
        <span>Close All</span>
      </button>
    </div>
  );
};
