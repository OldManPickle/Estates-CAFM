import React from 'react';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import type { PpmSlaStatus } from '../../utils/ppmSlaUtils';

interface PpmSlaIndicatorProps {
  sla: PpmSlaStatus;
  className?: string;
}

/**
 * Clean, unboxed tabular-nums SLA status indicator for PPM schedule rows and sign-off cards.
 * Uses semantic color + explicit text + functional icon (never hue-only, never pill clutter).
 */
export const PpmSlaIndicator: React.FC<PpmSlaIndicatorProps> = React.memo(
  ({ sla, className = '' }) => {
    if (sla.state === 'unscheduled') return null;

    const toneClass =
      sla.state === 'breached'
        ? 'text-rose-700 dark:text-rose-400 font-semibold'
        : sla.state === 'due_today' || sla.state === 'at_risk'
        ? 'text-amber-700 dark:text-amber-400 font-semibold'
        : sla.state === 'completed_on_time'
        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
        : sla.state === 'completed_late'
        ? 'text-amber-700 dark:text-amber-400 font-medium'
        : 'text-slate-500 dark:text-slate-400 font-medium';

    const Icon =
      sla.state === 'breached'
        ? AlertTriangle
        : sla.state === 'completed_on_time'
        ? CheckCircle2
        : Clock;

    return (
      <span
        title={sla.detailLabel}
        className={`inline-flex items-center gap-1 text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 ${toneClass} ${className}`}
      >
        <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>{sla.shortLabel}</span>
      </span>
    );
  }
);

PpmSlaIndicator.displayName = 'PpmSlaIndicator';
