import React from 'react';
import {
  ArrowRight,
  Box,
  Building2,
  CalendarClock,
  ClipboardCheck,
  FileBadge2,
  FileText,
  PhoneCall,
  Plus,
  PoundSterling,
  Receipt,
  Wrench,
} from 'lucide-react';
import type { RelationalEntityType } from '../../utils/relationalGraph';
import { ExceptionDot, type ExceptionSeverity } from './StatusHairline';

export interface TraceabilityNode {
  slot: 'asset' | 'work' | 'quotes' | 'contractor' | 'po' | 'certificate' | 'invoice';
  title: string;
  entityType: RelationalEntityType;
  entityId?: string;
  label?: string;
  sublabel?: string;
  statusDot?: ExceptionSeverity;
  hoverSummary?: string;
  isCurrent?: boolean;
  missingLabel?: string;
  onClick?: () => void;
  onLinkMissing?: () => void;
}

export interface LifecycleTraceabilityStripProps {
  nodes: TraceabilityNode[];
  heading?: string;
  onNavigate?: (type: RelationalEntityType, id: string, label: string) => void;
  className?: string;
}

function getSlotIcon(node: Pick<TraceabilityNode, 'slot' | 'entityType'>) {
  if (node.slot === 'quotes') return FileText;
  if (node.slot === 'certificate' || node.slot === 'invoice') return FileBadge2;
  switch (node.entityType) {
    case 'asset':
      return Box;
    case 'contractor':
      return Building2;
    case 'ppm':
      return CalendarClock;
    case 'callout':
      return PhoneCall;
    case 'reactive':
      return Wrench;
    case 'personal_job':
      return ClipboardCheck;
    case 'quote':
      return FileText;
    case 'po':
      return Receipt;
    case 'cost_code':
      return PoundSterling;
    case 'document':
      return FileBadge2;
  }
}

/**
 * Compact horizontal lifecycle chain for Assets, Jobs, PPMs, Quotes, POs, and Certificates:
 * Site / Asset -> PPM / Breakdown -> Quote -> PO -> Invoice / Cert
 * Every linked node pivots the drawer stack; missing relationships show a calm "+ Link" trigger.
 */
export const LifecycleTraceabilityStrip: React.FC<LifecycleTraceabilityStripProps> = ({
  nodes,
  heading = 'Lifecycle Chain',
  onNavigate,
  className = '',
}) => {
  return (
    <div
      id="lifecycle-traceability-strip"
      data-lifecycle-chain="true"
      className={`p-3 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/40 border border-[#E5E7EB] dark:border-slate-700/80 ${className}`.trim()}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400">
          {heading}
        </span>
        <span className="text-[10px] text-[#6B7280] dark:text-slate-500">
          Click any linked node to inspect
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5 pb-0.5">
        {nodes.map((node, idx) => {
          const Icon = getSlotIcon(node);
          const isLinked = Boolean(
            (node.entityId && node.label) ||
              ((node.slot === 'quotes' || node.slot === 'certificate' || node.slot === 'invoice') &&
                node.label)
          );
          const canClick =
            !node.isCurrent &&
            Boolean(node.onClick || (node.entityId && node.label && onNavigate));

          return (
            <React.Fragment key={`${node.slot}-${idx}`}>
              {idx > 0 && (
                <ArrowRight className="w-3 h-3 text-[#9CA3AF] dark:text-slate-600 shrink-0" />
              )}

              {isLinked ? (
                <button
                  type="button"
                  disabled={!canClick}
                  onClick={() => {
                    if (node.isCurrent) return;
                    if (node.onClick) {
                      node.onClick();
                    } else if (node.entityId && node.label && onNavigate) {
                      onNavigate(node.entityType, node.entityId, node.label);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-left transition-colors shrink-0 max-w-[186px] ${
                    node.isCurrent
                      ? 'bg-[#111827] dark:bg-slate-100 text-white dark:text-slate-900 border-[#111827] dark:border-slate-100 cursor-default'
                      : canClick
                      ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100 border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 cursor-pointer'
                      : 'bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100 border-[#E5E7EB] dark:border-slate-700 cursor-default'
                  }`}
                  title={
                    node.hoverSummary ||
                    (node.isCurrent
                      ? `Viewing ${node.title}: ${node.label}`
                      : `Open ${node.title}: ${node.label}`)
                  }
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      node.isCurrent
                        ? 'text-slate-300 dark:text-slate-600'
                        : 'text-[#6B7280] dark:text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-[10px] leading-none flex items-center gap-1 ${
                        node.isCurrent
                          ? 'text-slate-300 dark:text-slate-600'
                          : 'text-[#6B7280] dark:text-slate-400'
                      }`}
                    >
                      <span>{node.title}</span>
                      {node.statusDot && <ExceptionDot status={node.statusDot} size="xs" />}
                    </div>
                    <div className="text-[11px] font-semibold truncate mt-0.5">
                      {node.label}
                      {node.sublabel ? (
                        <span
                          className={`font-mono font-normal ml-1 ${
                            node.isCurrent
                              ? 'text-slate-200 dark:text-slate-700'
                              : 'text-[#6B7280] dark:text-slate-400'
                          }`}
                        >
                          ({node.sublabel})
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              ) : node.onLinkMissing ? (
                <button
                  type="button"
                  onClick={node.onLinkMissing}
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 bg-white/70 dark:bg-slate-900/50 text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-100 hover:border-slate-400 text-[11px] font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Plus className="w-3 h-3 shrink-0" />
                  <span>{node.missingLabel || `Link ${node.title}`}</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-dashed border-[#E5E7EB] dark:border-slate-700 text-[#9CA3AF] dark:text-slate-500 text-[11px] shrink-0 whitespace-nowrap">
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>No {node.title}</span>
                </span>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

export const LifecycleChain = LifecycleTraceabilityStrip;
