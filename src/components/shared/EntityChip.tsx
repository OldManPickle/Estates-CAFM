import React from 'react';
import {
  Box,
  Building2,
  CalendarClock,
  ClipboardCheck,
  FileBadge2,
  FileText,
  PhoneCall,
  PoundSterling,
  Receipt,
  Wrench,
} from 'lucide-react';
import type { RelationalEntityType } from '../../utils/relationalGraph';
import { ExceptionDot, type ExceptionSeverity } from './StatusHairline';

export interface EntityChipProps {
  type: RelationalEntityType;
  id: string;
  label: string;
  sublabel?: string;
  statusDot?: ExceptionSeverity;
  hoverSummary?: string;
  size?: 'xs' | 'sm';
  maxWidthClass?: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  title?: string;
  className?: string;
}

const TYPE_META: Record<
  RelationalEntityType,
  { prefix: string; icon: React.ComponentType<{ className?: string }> }
> = {
  asset: { prefix: 'Asset', icon: Box },
  contractor: { prefix: 'Contractor', icon: Building2 },
  ppm: { prefix: 'PPM', icon: CalendarClock },
  callout: { prefix: 'Call-Out', icon: PhoneCall },
  reactive: { prefix: 'Breakdown', icon: Wrench },
  personal_job: { prefix: 'In-House Job', icon: ClipboardCheck },
  quote: { prefix: 'Quote', icon: FileText },
  po: { prefix: 'PO', icon: Receipt },
  cost_code: { prefix: 'Cost Code', icon: PoundSterling },
  document: { prefix: 'Certificate', icon: FileBadge2 },
};

/**
 * Calm, scannable inline reference chip for cross-entity navigation across all 10 CAFM modules.
 * Uses muted neutral surfaces (#F3F4F6 with #111827 text, subtle icon, optional exception status dot, crisp hover).
 */
export const EntityChip: React.FC<EntityChipProps> = ({
  type,
  id,
  label,
  sublabel,
  statusDot,
  hoverSummary,
  size = 'sm',
  maxWidthClass = 'max-w-[220px]',
  onClick,
  title,
  className = '',
}) => {
  const meta = TYPE_META[type];
  const Icon = meta.icon;

  const sizeClasses =
    size === 'xs'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : 'px-2.5 py-1 text-xs gap-1.5';

  const baseClasses = `inline-flex items-center rounded-md border border-[#E5E7EB] dark:border-slate-700 bg-[#F3F4F6] dark:bg-slate-800/90 text-[#111827] dark:text-slate-100 font-medium leading-tight transition-colors ${sizeClasses} ${maxWidthClass} ${
    onClick
      ? 'hover:bg-[#E5E7EB]/85 dark:hover:bg-slate-700 hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer'
      : ''
  } ${className}`.trim();

  const content = (
    <>
      <Icon
        className={`${
          size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5'
        } text-[#6B7280] dark:text-slate-400 shrink-0`}
      />
      {statusDot && <ExceptionDot status={statusDot} size="xs" />}
      <span className="truncate">{label}</span>
      {sublabel && (
        <span className="text-[#6B7280] dark:text-slate-400 font-normal truncate hidden sm:inline">
          · {sublabel}
        </span>
      )}
    </>
  );

  const tooltip =
    hoverSummary || title || `${meta.prefix}: ${label}${sublabel ? ` (${sublabel})` : ''}`;

  if (onClick) {
    return (
      <button
        type="button"
        data-entity-chip={`${type}:${id}`}
        onClick={(e) => {
          e.stopPropagation();
          onClick(e);
        }}
        title={tooltip}
        className={baseClasses}
      >
        {content}
      </button>
    );
  }

  return (
    <span data-entity-chip={`${type}:${id}`} title={tooltip} className={baseClasses}>
      {content}
    </span>
  );
};
