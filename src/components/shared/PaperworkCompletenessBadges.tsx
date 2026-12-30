import React from 'react';
import { Check, AlertTriangle, Minus } from 'lucide-react';
import {
  computeEntityCompleteness,
  type CompletenessSlot,
  type RecordCompletenessStatus,
} from '../../utils/connectedHubEngine';
import { useEntityPeekContext } from './EntityPeekContext';

export interface PaperworkCompletenessBadgesProps {
  completeness: RecordCompletenessStatus;
  compact?: boolean;
  hideNa?: boolean;
  onSlotClick?: (slot: CompletenessSlot) => void;
  className?: string;
}

/**
 * Ultra-calm, scannable 4-pill paperwork & commercial completeness strip:
 * [RAMS] [CERT] [PO] [INV]
 * Pure minimalist light-mode surfaces with exception-only emerald/amber/red indicators.
 */
export const PaperworkCompletenessBadges: React.FC<PaperworkCompletenessBadgesProps> = ({
  completeness,
  compact = false,
  hideNa = true,
  onSlotClick,
  className = '',
}) => {
  const slots = [
    completeness.rams,
    completeness.cert,
    completeness.po,
    completeness.inv,
  ].filter((s) => !(hideNa && s.state === 'na'));

  if (slots.length === 0) return null;

  return (
    <div
      data-completeness-strip="true"
      className={`inline-flex flex-wrap items-center gap-1 ${className}`.trim()}
    >
      {slots.map((slot) => {
        const toneClasses =
          slot.state === 'ok'
            ? 'bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200/90 dark:border-emerald-800/70'
            : slot.state === 'warning'
            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70'
            : slot.state === 'missing'
            ? 'bg-rose-50/80 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/90 dark:border-rose-800/70 border-dashed'
            : 'bg-[#F3F4F6] dark:bg-slate-800 text-[#6B7280] dark:text-slate-400 border-[#E5E7EB] dark:border-slate-700';

        const icon =
          slot.state === 'ok' ? (
            <Check className={compact ? 'w-2.5 h-2.5 text-emerald-600' : 'w-3 h-3 text-emerald-600'} />
          ) : slot.state === 'warning' || slot.state === 'missing' ? (
            <AlertTriangle
              className={
                compact
                  ? `w-2.5 h-2.5 ${slot.state === 'missing' ? 'text-rose-600' : 'text-amber-600'}`
                  : `w-3 h-3 ${slot.state === 'missing' ? 'text-rose-600' : 'text-amber-600'}`
              }
            />
          ) : (
            <Minus className="w-2.5 h-2.5 text-[#6B7280]" />
          );

        const sizeClass = compact
          ? 'px-1.5 py-0.5 text-[10px] gap-0.5'
          : 'px-2 py-0.5 text-[11px] gap-1';

        const commonClass = `inline-flex items-center rounded border font-semibold tracking-tight leading-none transition-colors ${sizeClass} ${toneClasses} ${
          onSlotClick ? 'cursor-pointer hover:brightness-95' : ''
        }`.trim();

        if (onSlotClick) {
          return (
            <button
              key={slot.key}
              type="button"
              title={`${slot.shortLabel}: ${slot.detail}`}
              onClick={(e) => {
                e.stopPropagation();
                onSlotClick(slot);
              }}
              className={commonClass}
            >
              {icon}
              <span>{slot.shortLabel}</span>
            </button>
          );
        }

        return (
          <span
            key={slot.key}
            title={`${slot.shortLabel}: ${slot.detail}`}
            className={commonClass}
          >
            {icon}
            <span>{slot.shortLabel}</span>
          </span>
        );
      })}
    </div>
  );
};

export interface EntityCompletenessBadgesProps {
  entityType: 'callout' | 'reactive' | 'ppm' | 'po';
  entityId: string;
  compact?: boolean;
  hideNa?: boolean;
  className?: string;
}

/**
 * Context-powered drop-in [RAMS][CERT][PO][INV] badge strip that automatically reads
 * the live tenant RelationalDataset & RBAC commercial visibility from EntityPeekContext.
 */
export const EntityCompletenessBadges: React.FC<EntityCompletenessBadgesProps> = ({
  entityType,
  entityId,
  compact = true,
  hideNa = true,
  className = '',
}) => {
  const { dataset, canViewCommercial } = useEntityPeekContext();
  const completeness = React.useMemo(() => {
    if (!dataset || !entityId) return null;
    return computeEntityCompleteness(entityType, entityId, dataset, canViewCommercial);
  }, [dataset, canViewCommercial, entityType, entityId]);

  if (!completeness) return null;
  return (
    <PaperworkCompletenessBadges
      completeness={completeness}
      compact={compact}
      hideNa={hideNa}
      className={className}
    />
  );
};
