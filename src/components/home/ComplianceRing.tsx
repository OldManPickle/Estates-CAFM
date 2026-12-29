import React from 'react';

export interface ComplianceRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
}

/**
 * Zero-dependency SVG compliance ring extracted from HomeDashboardCharts so
 * the default Visual Home page renders without eagerly downloading `recharts`.
 */
export const ComplianceRing: React.FC<ComplianceRingProps> = ({
  percent,
  size = 64,
  strokeWidth = 6,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 95
      ? '#16A34A'
      : clamped >= 85
      ? '#D97706'
      : '#DC2626';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 250ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <span className="absolute text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white">
        {Math.round(clamped)}%
      </span>
    </div>
  );
};
