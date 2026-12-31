import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Building2,
  ExternalLink,
  FileBadge2,
  FileCheck2,
  Network,
  Receipt,
  Wrench,
  X,
} from 'lucide-react';
import {
  formatGbpCompact,
  getConnectorHighlightSet,
  type ConnectorBoardData,
  type ConnectorColumnKey,
  type ConnectorNode,
} from '../../utils/connectedHubEngine';
import type { RelationalEntityType } from '../../utils/relationalGraph';
import { ExceptionDot } from '../shared/StatusHairline';

export interface ConnectedModuleConnectorMapProps {
  board: ConnectorBoardData;
  canViewCommercial: boolean;
  onNavigateEntity: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenAsset360?: (assetId: string) => void;
  onOpenPaperworkGateForThreadId?: (threadId: string) => void;
}

interface ComputedSvgPath {
  id: string;
  d: string;
  tone: 'default' | 'ok' | 'warning' | 'critical';
  isHighlighted: boolean;
  hasActiveFocus: boolean;
  endX: number;
  endY: number;
}

const COLUMN_META: Array<{
  key: ConnectorColumnKey;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'assets', title: 'Assets & Groups', icon: Box },
  { key: 'work', title: 'PPMs & Reactives', icon: Wrench },
  { key: 'contractors', title: 'Contractors', icon: Building2 },
  { key: 'commercial', title: 'POs & Paperwork', icon: Receipt },
];

export const ConnectedModuleConnectorMap: React.FC<ConnectedModuleConnectorMapProps> = ({
  board,
  canViewCommercial,
  onNavigateEntity,
  onOpenAsset360,
  onOpenPaperworkGateForThreadId,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Map<string, HTMLElement>>(new Map());

  const [pinnedNodeId, setPinnedNodeId] = useState<string | null>(
    () => board.columns.assets[0]?.id || board.columns.work[0]?.id || null
  );
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [svgSize, setSvgSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [paths, setPaths] = useState<ComputedSvgPath[]>([]);

  // Reset pinned node cleanly if filtered board no longer contains it
  useEffect(() => {
    const validIds = new Set<string>();
    const allCols: ConnectorNode[][] = [
      board.columns.assets,
      board.columns.work,
      board.columns.contractors,
      board.columns.commercial,
    ];
    for (const col of allCols) {
      for (const n of col) validIds.add(n.id);
    }
    if (pinnedNodeId && !validIds.has(pinnedNodeId)) {
      setPinnedNodeId(board.columns.assets[0]?.id || board.columns.work[0]?.id || null);
    }
  }, [board, pinnedNodeId]);

  const activeFocusId = hoveredNodeId || pinnedNodeId;

  const highlight = useMemo(
    () => getConnectorHighlightSet(board, activeFocusId),
    [board, activeFocusId]
  );

  const registerNodeRef = useCallback((id: string, el: HTMLElement | null) => {
    if (el) nodeRefs.current.set(id, el);
    else nodeRefs.current.delete(id);
  }, []);

  const lastPathsSigRef = useRef<string>('');

  const recomputePaths = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const cRect = container.getBoundingClientRect();
    const nextWidth = container.scrollWidth;
    const nextHeight = container.scrollHeight;
    setSvgSize((prev) =>
      prev.width === nextWidth && prev.height === nextHeight
        ? prev
        : { width: nextWidth, height: nextHeight }
    );

    const nextPaths: ComputedSvgPath[] = [];
    const hasActiveFocus = Boolean(activeFocusId);

    for (const edge of board.edges) {
      const fromEl = nodeRefs.current.get(edge.fromNodeId);
      const toEl = nodeRefs.current.get(edge.toNodeId);
      if (!fromEl || !toEl) continue;

      const fRect = fromEl.getBoundingClientRect();
      const tRect = toEl.getBoundingClientRect();

      const startX = fRect.right - cRect.left + container.scrollLeft;
      const startY = fRect.top - cRect.top + fRect.height / 2 + container.scrollTop;
      const endX = tRect.left - cRect.left + container.scrollLeft - 2;
      const endY = tRect.top - cRect.top + tRect.height / 2 + container.scrollTop;

      const dx = Math.max(28, (endX - startX) * 0.45);
      const d = `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`;

      nextPaths.push({
        id: edge.id,
        d,
        tone: edge.tone,
        isHighlighted: highlight.edgeIds.has(edge.id),
        hasActiveFocus,
        endX,
        endY,
      });
    }
    const nextSig = nextPaths
      .map((p) => `${p.id}|${p.d}|${p.isHighlighted ? 1 : 0}|${p.hasActiveFocus ? 1 : 0}`)
      .join(';');
    if (lastPathsSigRef.current !== nextSig) {
      lastPathsSigRef.current = nextSig;
      setPaths(nextPaths);
    }
  }, [board.edges, highlight.edgeIds, activeFocusId]);

  useLayoutEffect(() => {
    recomputePaths();
    const raf = window.requestAnimationFrame(recomputePaths);
    return () => window.cancelAnimationFrame(raf);
  }, [recomputePaths, board]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    let rafId: number | null = null;
    const scheduleRecompute = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        recomputePaths();
      });
    };
    const ro = new ResizeObserver(scheduleRecompute);
    ro.observe(container);
    window.addEventListener('resize', scheduleRecompute);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', scheduleRecompute);
    };
  }, [recomputePaths]);

  const totalNodes =
    board.columns.assets.length +
    board.columns.work.length +
    board.columns.contractors.length +
    board.columns.commercial.length;

  if (totalNodes === 0) {
    return (
      <div
        id="connector-map-empty"
        className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-12 text-center space-y-2"
      >
        <Network className="w-8 h-8 text-[#6B7280] mx-auto opacity-60" />
        <h3 className="text-sm font-semibold text-[#111827] dark:text-white">
          No connected records to map in this building scope
        </h3>
        <p className="text-xs text-[#6B7280] dark:text-slate-400">
          Select &ldquo;All Buildings&rdquo; or clear the search filter to visualize relationships across Assets, PPMs, Reactives, Contractors, POs, and Paperwork.
        </p>
      </div>
    );
  }

  const renderCard = (node: ConnectorNode) => {
    const isFocused = activeFocusId === node.id;
    const isPinned = pinnedNodeId === node.id;
    const isIlluminated = !activeFocusId || highlight.nodeIds.has(node.id);

    return (
      <button
        key={node.id}
        ref={(el) => registerNodeRef(node.id, el)}
        type="button"
        data-connector-node={node.id}
        data-illuminated={isIlluminated ? 'true' : 'false'}
        onMouseEnter={() => setHoveredNodeId(node.id)}
        onMouseLeave={() => setHoveredNodeId(null)}
        onClick={() => setPinnedNodeId((prev) => (prev === node.id ? null : node.id))}
        onDoubleClick={() => onNavigateEntity(node.entityType, node.entityId, node.title)}
        className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer relative z-10 ${
          isFocused
            ? 'bg-white dark:bg-slate-900 border-[#111827] dark:border-white ring-2 ring-[#111827]/10 dark:ring-white/20 shadow-md opacity-100'
            : isIlluminated
            ? 'bg-white dark:bg-slate-900 border-[#111827]/70 dark:border-slate-500 shadow-xs opacity-100'
            : 'bg-white/75 dark:bg-slate-900/60 border-[#E5E7EB] dark:border-slate-800 opacity-40 hover:opacity-85'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-bold text-[#111827] dark:text-white leading-snug line-clamp-2">
            {node.title}
          </p>
          <ExceptionDot status={node.statusDot} size="sm" className="mt-0.5" />
        </div>
        <p className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate mt-1">
          {node.subtitle}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-1.5 mt-2">
          {node.badge && (
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                node.statusDot === 'critical'
                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                  : node.statusDot === 'warning'
                  ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                  : 'bg-[#F3F4F6] text-[#111827] border-[#E5E7EB] dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
              }`}
            >
              {node.badge}
            </span>
          )}
          {isPinned && (
            <span className="text-[10px] font-semibold text-[#111827] dark:text-slate-200">
              Pinned
            </span>
          )}
        </div>
        {node.metaLine && (
          <p className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate mt-1.5">
            {node.metaLine}
          </p>
        )}
      </button>
    );
  };

  return (
    <div id="connected-module-connector-map" className="space-y-4">
      {/* Hint Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 text-xs">
        <div className="flex items-center gap-2 text-[#6B7280] dark:text-slate-400">
          <Network className="w-4 h-4 text-[#111827] dark:text-white shrink-0" />
          <span>
            <strong className="text-[#111827] dark:text-white">Hover any card</strong> to illuminate its connected thread across all 4 modules ·{' '}
            <strong className="text-[#111827] dark:text-white">Click</strong> to pin ·{' '}
            <strong className="text-[#111827] dark:text-white">Double-click</strong> to open full drawer
          </span>
        </div>
        {pinnedNodeId && (
          <button
            type="button"
            onClick={() => setPinnedNodeId(null)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-200 hover:bg-[#F8F9FA] dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-3 h-3" />
            Clear Pin
          </button>
        )}
      </div>

      {/* 4-Column SVG Relationship Board */}
      <div
        ref={containerRef}
        className="relative overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 sm:p-5"
      >
        {/* Dynamic Curved SVG Bezier Connector Layer */}
        {svgSize.width > 0 && svgSize.height > 0 && (
          <svg
            aria-hidden="true"
            width={svgSize.width}
            height={svgSize.height}
            className="pointer-events-none absolute inset-0 z-0 hidden lg:block"
          >
            {paths.map((p) => {
              const stroke = p.isHighlighted
                ? p.tone === 'critical'
                  ? '#DC2626'
                  : p.tone === 'warning'
                  ? '#D97706'
                  : '#111827'
                : '#D1D5DB';
              const strokeOpacity = p.hasActiveFocus ? (p.isHighlighted ? 0.92 : 0.2) : 0.45;
              const strokeWidth = p.isHighlighted ? 2 : 1.25;
              return (
                <g key={p.id}>
                  <path
                    d={p.d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeOpacity={strokeOpacity}
                    strokeDasharray={p.isHighlighted ? undefined : '4 4'}
                  />
                  {p.isHighlighted && (
                    <circle cx={p.endX} cy={p.endY} r={3} fill={stroke} opacity={0.92} />
                  )}
                </g>
              );
            })}
          </svg>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-10 min-w-0 lg:min-w-[920px] relative z-10">
          {COLUMN_META.map((col) => {
            const Icon = col.icon;
            const nodes = board.columns[col.key];
            const colTitle =
              col.key === 'commercial' && !canViewCommercial ? 'Paperwork & Certs' : col.title;

            return (
              <div
                key={col.key}
                data-connector-column={col.key}
                className="rounded-xl bg-[#F8F9FA]/85 dark:bg-slate-950/60 border border-[#E5E7EB] dark:border-slate-800 p-3 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2 px-1 pb-1 border-b border-[#E5E7EB] dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{colTitle}</span>
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-[#6B7280]">
                    {nodes.length}
                  </span>
                </div>

                {nodes.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#E5E7EB] dark:border-slate-800 p-4 text-center text-[11px] text-[#6B7280]">
                    None linked in scope
                  </div>
                ) : (
                  <div className="space-y-2.5">{nodes.map(renderCard)}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Illuminated Thread Bottom Summary Strip */}
      {highlight.summary && (
        <div
          id="connector-map-summary-bar"
          className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280] dark:text-slate-400">
            <span className="w-2 h-2 rounded-full bg-[#111827] dark:bg-white shrink-0" />
            <span>
              Selected Thread:{' '}
              <strong className="text-[#111827] dark:text-white">
                {highlight.summary.focusTitle}
              </strong>
            </span>
            <span>·</span>
            <span>
              <strong className="text-[#111827] dark:text-white">
                {highlight.summary.workCount}
              </strong>{' '}
              Job{highlight.summary.workCount === 1 ? '' : 's'} / PPM
            </span>
            <span>·</span>
            <span>
              <strong className="text-[#111827] dark:text-white">
                {highlight.summary.contractorCount}
              </strong>{' '}
              Contractor{highlight.summary.contractorCount === 1 ? '' : 's'}
            </span>
            {canViewCommercial && (
              <>
                <span>·</span>
                <span className="font-mono font-semibold text-[#111827] dark:text-white">
                  {formatGbpCompact(highlight.summary.poCommittedGbp)} PO Committed
                </span>
              </>
            )}
            {highlight.summary.expiringOrMissingCount > 0 && (
              <>
                <span>·</span>
                <span className="text-amber-700 dark:text-amber-400 font-semibold">
                  {highlight.summary.expiringOrMissingCount} Exception
                  {highlight.summary.expiringOrMissingCount === 1 ? '' : 's'}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {highlight.summary.linkedAssetId && onOpenAsset360 && (
              <button
                type="button"
                onClick={() => onOpenAsset360(highlight.summary!.linkedAssetId!)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#111827] dark:text-white hover:bg-[#F8F9FA] cursor-pointer"
              >
                <Box className="w-3.5 h-3.5" />
                Open Asset 360°
              </button>
            )}
            {highlight.summary.linkedThreadId && onOpenPaperworkGateForThreadId && (
              <button
                type="button"
                onClick={() => onOpenPaperworkGateForThreadId(highlight.summary!.linkedThreadId!)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#111827] dark:text-white hover:bg-[#F8F9FA] cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                Paperwork Gate
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onNavigateEntity(
                  highlight.summary!.focusEntityType,
                  highlight.summary!.focusEntityId,
                  highlight.summary!.focusTitle
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] text-white hover:bg-black dark:bg-white dark:text-[#111827] cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Full Drawer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
