import React from 'react';
import { Briefcase, Wrench } from 'lucide-react';

interface AssignedTeamBadgeProps {
  assignedTo?: string;
  fallbackName?: string;
  isInHouseGroup?: boolean;
  compact?: boolean;
}

const UNASSIGNED_PATTERN = /^(unassigned|none|tbc|tbd|n\/a|-|unknown)$/i;
const IN_HOUSE_PATTERN =
  /^(in[\s-]?house|internal|estates(\s+team|\s+maintenance|\s+staff|\s+department|\s+plant|\s+safety|\s+compliance)?|facilities\s+team)/i;

export function isInHouseAssignment(label: string): boolean {
  return IN_HOUSE_PATTERN.test(label.trim());
}

export const AssignedTeamBadge: React.FC<AssignedTeamBadgeProps> = ({
  assignedTo,
  fallbackName,
  isInHouseGroup = false,
  compact = false,
}) => {
  const raw = (assignedTo || '').trim();
  const hasRaw = Boolean(raw && !UNASSIGNED_PATTERN.test(raw));
  const fallback = (fallbackName || '').trim();
  const hasFallback = Boolean(fallback && !UNASSIGNED_PATTERN.test(fallback));
  const label = hasRaw ? raw : hasFallback ? fallback : '';

  if (!label) {
    return (
      <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 italic">
        Unassigned
      </span>
    );
  }

  const lower = label.toLowerCase();
  const isCatering =
    lower.includes('catering') || lower.includes('hobart') || lower.includes('rational');
  const isInHouse = isInHouseGroup || isInHouseAssignment(label);

  const toneClass = isCatering
    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-800/80 ring-1 ring-amber-400/20'
    : isInHouse
    ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700'
    : 'bg-blue-50 dark:bg-blue-950/60 text-blue-950 dark:text-blue-200 border border-blue-200 dark:border-blue-800/80';

  const sizeClass = compact
    ? 'px-2 py-0.5 text-[11px] max-w-[200px]'
    : 'px-2.5 py-1 text-xs max-w-[220px]';

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-md font-semibold truncate ${sizeClass} ${toneClass}`}
      title={isInHouse ? `In-House Team: ${label}` : `Assigned Contractor: ${label}`}
    >
      {isInHouse ? (
        <Wrench className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
      ) : (
        <Briefcase className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0" />
      )}
      <span className="truncate">{label}</span>
    </div>
  );
};
