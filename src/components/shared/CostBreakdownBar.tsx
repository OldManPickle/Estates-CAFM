import React from 'react';
import type { PurchaseOrderRecord } from '../../types';
import { formatGbp } from '../../services/jobCostingService';

export interface CostBreakdownSegment {
  key: 'ppm_maintenance' | 'reactive_repairs' | 'spares_parts';
  label: string;
  amountGbp: number;
  pct: number;
}

export interface CostBreakdownSummary {
  ppmMaintenance: CostBreakdownSegment;
  reactiveRepairs: CostBreakdownSegment;
  sparesAndParts: CostBreakdownSegment;
  totalAllocatedGbp: number;
}

/**
 * Classifies a list of Purchase Orders into PPM Maintenance, Reactive Repairs, and Spares & Parts.
 * Works identically for Asset 360, Grouped Plant, and Contractor Profile PO spend breakdowns.
 */
export function computePoCostBreakdown(
  purchaseOrders: Pick<
    PurchaseOrderRecord,
    'status' | 'sourceType' | 'title' | 'costCodeLabel' | 'grossAmount' | 'lineItems'
  >[]
): CostBreakdownSummary {
  let ppm = 0;
  let reactive = 0;
  let spares = 0;

  for (const po of purchaseOrders) {
    if (po.status === 'cancelled' || po.status === 'rejected') continue;
    const gross = Math.max(0, Number(po.grossAmount) || 0);
    if (gross <= 0) continue;

    // If line items explicitly carry parts/materials, split them into spares_parts proportionally
    const items = Array.isArray(po.lineItems) ? po.lineItems : [];
    const totalLineNet = items.reduce((s, li) => s + Math.max(0, (li.quantity || 0) * (li.unitCost || 0)), 0);
    const partsNet = items
      .filter((li) => li.category === 'parts')
      .reduce((s, li) => s + Math.max(0, (li.quantity || 0) * (li.unitCost || 0)), 0);

    const lowerMeta = `${po.title || ''} ${po.costCodeLabel || ''}`.toLowerCase();
    const isPpm =
      po.sourceType === 'ppm' ||
      lowerMeta.includes('ppm') ||
      lowerMeta.includes('statutory') ||
      lowerMeta.includes('service') ||
      lowerMeta.includes('inspection');
    const isSparesOnly =
      lowerMeta.includes('spare') ||
      lowerMeta.includes('parts') ||
      lowerMeta.includes('consumable') ||
      lowerMeta.includes('filter');

    if (totalLineNet > 0 && partsNet > 0 && partsNet < totalLineNet) {
      const partsShare = (partsNet / totalLineNet) * gross;
      const remainder = gross - partsShare;
      spares += partsShare;
      if (isPpm) ppm += remainder;
      else reactive += remainder;
    } else if (isSparesOnly && !isPpm) {
      spares += gross;
    } else if (isPpm) {
      ppm += gross;
    } else {
      reactive += gross;
    }
  }

  const total = Math.round((ppm + reactive + spares) * 100) / 100;
  const toPct = (v: number) => (total > 0 ? Math.round((v / total) * 1000) / 10 : 0);

  return {
    ppmMaintenance: {
      key: 'ppm_maintenance',
      label: 'PPM Maintenance',
      amountGbp: Math.round(ppm * 100) / 100,
      pct: toPct(ppm),
    },
    reactiveRepairs: {
      key: 'reactive_repairs',
      label: 'Reactive Repairs',
      amountGbp: Math.round(reactive * 100) / 100,
      pct: toPct(reactive),
    },
    sparesAndParts: {
      key: 'spares_parts',
      label: 'Spares & Parts',
      amountGbp: Math.round(spares * 100) / 100,
      pct: toPct(spares),
    },
    totalAllocatedGbp: total,
  };
}

export interface CostBreakdownBarProps {
  ppmAmount: number;
  ppmPct: number;
  reactiveAmount: number;
  reactivePct: number;
  sparesAmount: number;
  sparesPct: number;
  totalAmount?: number;
  heading?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Standardized horizontal stacked spend bar splitting costs across
 * PPM Maintenance, Reactive Repairs, and Spares & Parts with exact GBP totals and percentages.
 */
export const CostBreakdownBar: React.FC<CostBreakdownBarProps> = ({
  ppmAmount,
  ppmPct,
  reactiveAmount,
  reactivePct,
  sparesAmount,
  sparesPct,
  totalAmount,
  heading,
  compact = false,
  className = '',
}) => {
  const computedTotal =
    typeof totalAmount === 'number'
      ? totalAmount
      : Math.round((ppmAmount + reactiveAmount + sparesAmount) * 100) / 100;

  const segments = [
    {
      key: 'ppm',
      label: 'PPM Maintenance',
      amount: ppmAmount,
      pct: ppmPct,
      barClass: 'bg-[#111827] dark:bg-slate-100',
      dotClass: 'bg-[#111827] dark:bg-slate-100',
    },
    {
      key: 'reactive',
      label: 'Reactive Repairs',
      amount: reactiveAmount,
      pct: reactivePct,
      barClass: 'bg-amber-500',
      dotClass: 'bg-amber-500',
    },
    {
      key: 'spares',
      label: 'Spares & Parts',
      amount: sparesAmount,
      pct: sparesPct,
      barClass: 'bg-slate-400 dark:bg-slate-500',
      dotClass: 'bg-slate-400 dark:bg-slate-500',
    },
  ];

  return (
    <div className={`space-y-2.5 ${className}`.trim()}>
      {heading && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#111827] dark:text-white">{heading}</span>
          <span className="text-xs font-mono font-bold tabular-nums text-[#111827] dark:text-white">
            {formatGbp(computedTotal)}
          </span>
        </div>
      )}

      {/* Horizontal Stacked Bar */}
      <div
        className={`w-full ${
          compact ? 'h-2' : 'h-2.5'
        } rounded-full bg-[#F3F4F6] dark:bg-slate-800 overflow-hidden flex border border-[#E5E7EB] dark:border-slate-700`}
        role="img"
        aria-label={`Spend breakdown: PPM Maintenance ${ppmPct}%, Reactive Repairs ${reactivePct}%, Spares & Parts ${sparesPct}%`}
      >
        {computedTotal > 0 ? (
          segments.map(
            (seg) =>
              seg.pct > 0 && (
                <div
                  key={seg.key}
                  style={{ width: `${Math.max(2, seg.pct)}%` }}
                  className={`h-full transition-all duration-300 ${seg.barClass}`}
                  title={`${seg.label}: ${formatGbp(seg.amount)} (${seg.pct.toFixed(1)}%)`}
                />
              )
          )
        ) : (
          <div className="w-full h-full bg-[#E5E7EB]/60 dark:bg-slate-800" />
        )}
      </div>

      {/* Exact Totals & Percentages */}
      <div className={compact ? 'grid grid-cols-1 gap-1.5' : 'grid grid-cols-1 sm:grid-cols-3 gap-2'}>
        {segments.map((seg) => (
          <div
            key={seg.key}
            className={`rounded-lg border border-[#E5E7EB] dark:border-slate-800 bg-[#F8F9FA] dark:bg-slate-900/60 ${
              compact ? 'px-2.5 py-1.5 flex items-center justify-between gap-2' : 'px-3 py-2'
            }`}
          >
            {compact ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6B7280] dark:text-slate-400 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${seg.dotClass}`} />
                  <span className="truncate">{seg.label}</span>
                </span>
                <span className="inline-flex items-center gap-2 font-mono text-[11px] tabular-nums shrink-0">
                  <span className="text-[#6B7280] dark:text-slate-400">{seg.pct.toFixed(0)}%</span>
                  <span className="font-bold text-[#111827] dark:text-white">{formatGbp(seg.amount)}</span>
                </span>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-1.5 text-[11px] text-[#6B7280] dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${seg.dotClass}`} />
                    <span className="truncate">{seg.label}</span>
                  </span>
                  <span className="font-mono font-semibold text-[#111827] dark:text-slate-200 tabular-nums shrink-0">
                    {seg.pct.toFixed(0)}%
                  </span>
                </div>
                <div className="mt-0.5 text-xs font-mono font-bold tabular-nums text-[#111827] dark:text-white">
                  {formatGbp(seg.amount)}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
