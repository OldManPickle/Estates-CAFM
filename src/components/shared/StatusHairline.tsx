import React from 'react';

export type ExceptionSeverity =
  | 'ok'
  | 'warning'
  | 'critical'
  | 'neutral'
  | 'sfg20_red'
  | 'sfg20_pink'
  | 'sfg20_amber'
  | 'sfg20_green';

export interface ExceptionDotProps {
  status: ExceptionSeverity;
  size?: 'xs' | 'sm' | 'md';
  pulse?: boolean;
  title?: string;
  className?: string;
}

const DOT_COLOR_MAP: Record<ExceptionSeverity, string> = {
  ok: 'bg-emerald-500',
  warning: 'bg-amber-500',
  critical: 'bg-rose-600',
  neutral: 'bg-slate-300 dark:bg-slate-600',
  sfg20_red: 'bg-rose-600',
  sfg20_pink: 'bg-pink-500',
  sfg20_amber: 'bg-amber-500',
  sfg20_green: 'bg-emerald-500',
};

const DOT_SIZE_MAP: Record<'xs' | 'sm' | 'md', string> = {
  xs: 'w-1.5 h-1.5',
  sm: 'w-2 h-2',
  md: 'w-2.5 h-2.5',
};

/**
 * Consistent status & SFG20 criticality indicator dot across all CAFM modules.
 * Exception-only colour philosophy: neutral for normal states, amber/red for warnings/breaches,
 * and exact SFG20 Red / Pink / Amber / Green dots for statutory compliance views.
 */
export const ExceptionDot: React.FC<ExceptionDotProps> = ({
  status,
  size = 'sm',
  pulse = false,
  title,
  className = '',
}) => {
  return (
    <span
      title={title}
      aria-label={title}
      className={`inline-block rounded-full shrink-0 ${DOT_SIZE_MAP[size]} ${DOT_COLOR_MAP[status]} ${
        pulse ? 'animate-pulse' : ''
      } ${className}`.trim()}
    />
  );
};

/**
 * Maps an SFG20 tier string into its canonical visual dot severity and display metadata.
 */
export function getSfg20CriticalityMeta(tier?: string): {
  code: 'Red' | 'Pink' | 'Amber' | 'Green';
  severity: ExceptionSeverity;
  label: string;
  badgeClass: string;
} {
  const norm = (tier || '').trim().toLowerCase();
  if (norm === 'statutory' || norm === 'red') {
    return {
      code: 'Red',
      severity: 'sfg20_red',
      label: 'SFG20 Red · Statutory',
      badgeClass:
        'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800/70',
    };
  }
  if (norm === 'mandatory' || norm === 'pink' || norm === 'business critical') {
    return {
      code: 'Pink',
      severity: 'sfg20_pink',
      label: 'SFG20 Pink · Mandatory',
      badgeClass:
        'bg-pink-50 dark:bg-pink-950/50 text-pink-800 dark:text-pink-200 border-pink-200 dark:border-pink-800/70',
    };
  }
  if (norm === 'optimal' || norm === 'amber' || norm === 'function critical') {
    return {
      code: 'Amber',
      severity: 'sfg20_amber',
      label: 'SFG20 Amber · Optimal',
      badgeClass:
        'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800/70',
    };
  }
  return {
    code: 'Green',
    severity: 'sfg20_green',
    label: 'SFG20 Green · Discretionary',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/70',
  };
}

export interface StatusHairlineMarker {
  pct: number;
  label: string;
  tone?: 'neutral' | 'warning' | 'critical';
}

export interface StatusHairlineProps {
  /** Progress percentage 0–100 */
  valuePct: number;
  /** Optional threshold at which the hairline turns amber (default 75) */
  warningThresholdPct?: number;
  /** Force breached/expired red styling */
  isBreached?: boolean;
  /** Force warning amber styling */
  isWarning?: boolean;
  /** Optional override tone */
  tone?: 'auto' | 'neutral' | 'ok' | 'warning' | 'critical';
  /** Optional slim height: 2px ('2px') or 4px ('4px') */
  thickness?: '2px' | '4px';
  labelLeft?: string;
  labelRight?: string;
  markers?: StatusHairlineMarker[];
  title?: string;
  className?: string;
}

/**
 * Slim 2px precision progress hairline for SLA timers (Triage vs. Fix), Engineer Capacity load,
 * and Asset Lifespan bars (Installed -> Expected End). Turns amber near threshold and red on breach/expiry.
 */
export const StatusHairline: React.FC<StatusHairlineProps> = ({
  valuePct,
  warningThresholdPct = 75,
  isBreached = false,
  isWarning = false,
  tone = 'auto',
  thickness = '2px',
  labelLeft,
  labelRight,
  markers = [],
  title,
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(valuePct) ? valuePct : 0));

  let resolvedTone: 'neutral' | 'ok' | 'warning' | 'critical';
  if (tone === 'neutral' || tone === 'ok' || tone === 'warning' || tone === 'critical') {
    resolvedTone = tone;
  } else if (isBreached || clamped >= 100) {
    resolvedTone = 'critical';
  } else if (isWarning || clamped >= warningThresholdPct) {
    resolvedTone = 'warning';
  } else {
    resolvedTone = 'neutral';
  }

  const barFillClass =
    resolvedTone === 'critical'
      ? 'bg-rose-600'
      : resolvedTone === 'warning'
      ? 'bg-amber-500'
      : resolvedTone === 'ok'
      ? 'bg-emerald-500'
      : 'bg-[#111827] dark:bg-slate-200';

  const rightTextClass =
    resolvedTone === 'critical'
      ? 'text-rose-700 dark:text-rose-400 font-semibold'
      : resolvedTone === 'warning'
      ? 'text-amber-700 dark:text-amber-400 font-semibold'
      : 'text-[#6B7280] dark:text-slate-400';

  const heightClass = thickness === '4px' ? 'h-1' : 'h-[2px]';

  return (
    <div className={`w-full space-y-1 ${className}`.trim()} title={title}>
      {(labelLeft || labelRight) && (
        <div className="flex items-center justify-between gap-2 text-[10px] leading-tight">
          <span className="text-[#6B7280] dark:text-slate-400 font-medium truncate">
            {labelLeft}
          </span>
          {labelRight && (
            <span className={`font-mono tabular-nums shrink-0 ${rightTextClass}`}>
              {labelRight}
            </span>
          )}
        </div>
      )}

      <div
        className={`relative w-full ${heightClass} rounded-full bg-[#E5E7EB] dark:bg-slate-800 overflow-visible`}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${barFillClass}`}
          style={{ width: `${clamped}%` }}
        />
        {markers.map((m, idx) => {
          const left = Math.max(2, Math.min(98, m.pct));
          const markerColor =
            m.tone === 'critical'
              ? 'bg-rose-600'
              : m.tone === 'warning'
              ? 'bg-amber-500'
              : 'bg-[#111827] dark:bg-slate-300';
          return (
            <span
              key={`${m.label}-${idx}`}
              title={m.label}
              style={{ left: `${left}%` }}
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1.5 h-2.5 rounded-xs ring-1 ring-white dark:ring-slate-900 ${markerColor}`}
            />
          );
        })}
      </div>
    </div>
  );
};
