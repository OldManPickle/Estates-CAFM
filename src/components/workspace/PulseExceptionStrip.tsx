import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Receipt, UserX, X } from 'lucide-react';

export type PulseFilterKey =
  | 'statutory_overdue'
  | 'awaiting_po'
  | 'unassigned_urgent'
  | 'sla_breach'
  | null;

export interface PulseExceptionCounts {
  statutoryOverdue: number;
  awaitingPo: number;
  unassignedUrgent: number;
  slaBreach: number;
}

interface PulseExceptionStripProps {
  counts: PulseExceptionCounts;
  activeFilter: PulseFilterKey;
  onToggleFilter: (filter: Exclude<PulseFilterKey, null>) => void;
  onClearFilter: () => void;
}

export const PulseExceptionStrip: React.FC<PulseExceptionStripProps> = ({
  counts,
  activeFilter,
  onToggleFilter,
  onClearFilter,
}) => {
  const items: Array<{
    key: Exclude<PulseFilterKey, null>;
    label: string;
    count: number;
    tone: 'crimson' | 'amber';
    icon: React.ReactNode;
  }> = [
    {
      key: 'statutory_overdue',
      label: 'Statutory Overdue',
      count: counts.statutoryOverdue,
      tone: 'crimson',
      icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      key: 'awaiting_po',
      label: 'Awaiting PO Approval',
      count: counts.awaitingPo,
      tone: 'amber',
      icon: <Receipt className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      key: 'unassigned_urgent',
      label: 'Unassigned Urgent',
      count: counts.unassignedUrgent,
      tone: 'crimson',
      icon: <UserX className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      key: 'sla_breach',
      label: 'Emergency / SLA Breach',
      count: counts.slaBreach,
      tone: 'crimson',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
  ];

  const actionableItems = items.filter((item) => item.count > 0 || activeFilter === item.key);

  return (
    <div
      id="sla-pulse-exception-strip"
      className="bg-white border-b border-[#E2E8F0] px-4 lg:px-6 py-2 flex items-center justify-between gap-3 overflow-x-auto"
      role="region"
      aria-label="Live SLA Exceptions"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 shrink-0 hidden sm:inline">
          Exceptions
        </span>

        {actionableItems.length === 0 ? (
          <div className="inline-flex items-center gap-1.5 text-xs text-[#059669] font-medium py-0.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>All SLAs &amp; statutory compliance thresholds clear</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            {actionableItems.map((item) => {
              const isActive = activeFilter === item.key;
              const toneClasses =
                item.tone === 'crimson'
                  ? isActive
                    ? 'bg-[#DC2626] text-white border-[#DC2626]'
                    : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA] hover:bg-[#FEE2E2]'
                  : isActive
                  ? 'bg-[#D97706] text-white border-[#D97706]'
                  : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A] hover:bg-[#FEF3C7]';

              return (
                <button
                  key={item.key}
                  id={`pulse-pill-${item.key}`}
                  type="button"
                  onClick={() => onToggleFilter(item.key)}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${toneClasses}`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  <span
                    className={`font-mono text-[11px] font-semibold px-1.5 py-0.2 rounded-full ${
                      isActive ? 'bg-white/20 text-white' : 'bg-white/80 text-current'
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {activeFilter && (
        <button
          type="button"
          onClick={onClearFilter}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>Clear filter</span>
        </button>
      )}
    </div>
  );
};
