import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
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
import { useEntityPeekContext, useEntityPeekSummary } from './EntityPeekContext';
import { PaperworkCompletenessBadges } from './PaperworkCompletenessBadges';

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
  /** Disable Hover-Peek popover for ultra-dense nested contexts */
  disablePeek?: boolean;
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
 * Includes a viewport-clamped Hover-Peek Card powered by EntityPeekContext showing status,
 * key metrics, [RAMS][CERT][PO][INV] completeness badges, and 1-click navigation.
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
  disablePeek = false,
}) => {
  const meta = TYPE_META[type];
  const Icon = meta.icon;

  const anchorRef = useRef<HTMLElement | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [isPeekOpen, setIsPeekOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placement: 'top' | 'bottom' }>({
    top: 0,
    left: 0,
    placement: 'bottom',
  });

  const { dataset, onNavigateEntity } = useEntityPeekContext();
  const peekData = useEntityPeekSummary(type, id, isPeekOpen && !disablePeek);

  const clearTimers = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const updatePosition = () => {
    const el = anchorRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const cardWidth = 304;
    const estimatedHeight = 205;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: 'top' | 'bottom' =
      spaceBelow < estimatedHeight && rect.top > estimatedHeight ? 'top' : 'bottom';
    const rawLeft = rect.left;
    const clampedLeft = Math.max(12, Math.min(window.innerWidth - cardWidth - 12, rawLeft));
    const top = placement === 'bottom' ? rect.bottom + 6 : rect.top - 6;
    setCoords({ top, left: clampedLeft, placement });
  };

  const handleOpenSchedule = () => {
    if (disablePeek || !dataset || !id) return;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (isPeekOpen) return;
    openTimerRef.current = window.setTimeout(() => {
      updatePosition();
      setIsPeekOpen(true);
    }, 180);
  };

  const handleCloseSchedule = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    closeTimerRef.current = window.setTimeout(() => {
      setIsPeekOpen(false);
    }, 130);
  };

  const handleCardEnter = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleCardLeave = () => {
    handleCloseSchedule();
  };

  const sizeClasses =
    size === 'xs' ? 'px-2 py-0.5 text-[11px] gap-1' : 'px-2.5 py-1 text-xs gap-1.5';

  const interactiveHandler =
    onClick ||
    (onNavigateEntity
      ? (e: React.MouseEvent<HTMLButtonElement>) => {
          e.stopPropagation();
          onNavigateEntity(type, id, label);
        }
      : undefined);

  const baseClasses = `inline-flex items-center rounded-md border border-[#E5E7EB] dark:border-slate-700 bg-[#F3F4F6] dark:bg-slate-800/90 text-[#111827] dark:text-slate-100 font-medium leading-tight transition-colors ${sizeClasses} ${maxWidthClass} ${
    interactiveHandler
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
    !dataset || disablePeek
      ? hoverSummary || title || `${meta.prefix}: ${label}${sublabel ? ` (${sublabel})` : ''}`
      : undefined;

  const peekPortal =
    isPeekOpen && peekData && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="tooltip"
            data-entity-peek-card={`${type}:${id}`}
            onMouseEnter={handleCardEnter}
            onMouseLeave={handleCardLeave}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              transform: coords.placement === 'top' ? 'translateY(-100%)' : 'none',
              zIndex: 9999,
            }}
            className="w-[304px] rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 shadow-xl p-3.5 text-left space-y-2.5 animate-in fade-in duration-100"
          >
            {/* Header row */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{peekData.typeLabel}</span>
                </div>
                <p className="text-xs font-bold text-[#111827] dark:text-white leading-snug mt-0.5 line-clamp-2">
                  {peekData.title}
                </p>
                {peekData.subtitle && (
                  <p className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate mt-0.5">
                    {peekData.subtitle}
                  </p>
                )}
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 capitalize ${
                  peekData.statusTone === 'critical'
                    ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                    : peekData.statusTone === 'warning'
                    ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                    : peekData.statusTone === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB]'
                }`}
              >
                <ExceptionDot status={peekData.statusTone} size="xs" />
                {peekData.statusLabel}
              </span>
            </div>

            {/* Compact 2x2 metric grid */}
            {peekData.metrics.length > 0 && (
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#E5E7EB] dark:border-slate-800">
                {peekData.metrics.slice(0, 4).map((m) => (
                  <div
                    key={m.label}
                    className="rounded-lg bg-[#F8F9FA] dark:bg-slate-950/60 border border-[#E5E7EB]/80 dark:border-slate-800 px-2 py-1.5 min-w-0"
                  >
                    <p className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate">
                      {m.label}
                    </p>
                    <p
                      className={`text-[11px] font-semibold truncate mt-0.5 ${
                        m.tone === 'critical'
                          ? 'text-rose-700 dark:text-rose-400'
                          : m.tone === 'warning'
                          ? 'text-amber-700 dark:text-amber-400'
                          : m.tone === 'ok'
                          ? 'text-[#111827] dark:text-white'
                          : 'text-[#111827] dark:text-white'
                      }`}
                    >
                      {m.value}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Inline [RAMS][CERT][PO][INV] completeness strip */}
            {peekData.completeness && (
              <div className="pt-1 border-t border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[10px] font-medium text-[#6B7280]">Paperwork</span>
                <PaperworkCompletenessBadges completeness={peekData.completeness} compact />
              </div>
            )}

            {/* Footer action */}
            <div className="pt-1.5 border-t border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-[10px] text-[#6B7280] truncate">{peekData.footerHint}</span>
              {interactiveHandler && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsPeekOpen(false);
                    interactiveHandler(e);
                  }}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#111827] dark:text-white hover:underline shrink-0 cursor-pointer"
                >
                  <span>Open</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  if (interactiveHandler) {
    return (
      <>
        <button
          ref={(el) => {
            anchorRef.current = el;
          }}
          type="button"
          data-entity-chip={`${type}:${id}`}
          onMouseEnter={handleOpenSchedule}
          onMouseLeave={handleCloseSchedule}
          onFocus={handleOpenSchedule}
          onBlur={handleCloseSchedule}
          onClick={(e) => {
            e.stopPropagation();
            setIsPeekOpen(false);
            interactiveHandler(e);
          }}
          title={tooltip}
          className={baseClasses}
        >
          {content}
        </button>
        {peekPortal}
      </>
    );
  }

  return (
    <>
      <span
        ref={(el) => {
          anchorRef.current = el;
        }}
        data-entity-chip={`${type}:${id}`}
        onMouseEnter={handleOpenSchedule}
        onMouseLeave={handleCloseSchedule}
        title={tooltip}
        className={baseClasses}
      >
        {content}
      </span>
      {peekPortal}
    </>
  );
};
