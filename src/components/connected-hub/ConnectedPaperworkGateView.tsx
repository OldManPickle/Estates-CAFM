import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileBadge2,
  FileCheck2,
  FileText,
  Inbox,
  Link2,
  Plus,
  Receipt,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  formatGbpCompact,
  type ConnectedWorkstreamSummary,
  type ConnectedWorkstreamThread,
} from '../../utils/connectedHubEngine';
import type { RelationalEntityType } from '../../utils/relationalGraph';
import { EntityChip } from '../shared/EntityChip';
import { LifecycleChain, type TraceabilityNode } from '../shared/LifecycleChain';
import { PaperworkCompletenessBadges } from '../shared/PaperworkCompletenessBadges';
import { ExceptionDot } from '../shared/StatusHairline';

export interface ConnectedPaperworkGateViewProps {
  summary: ConnectedWorkstreamSummary;
  initialSelectedThreadId?: string | null;
  canViewCommercial: boolean;
  canApprovePos: boolean;
  onNavigateEntity: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenAsset360?: (assetId: string) => void;
  onCreatePoForThread?: (thread: ConnectedWorkstreamThread) => void;
  onReviewQuotesForThread?: (thread: ConnectedWorkstreamThread) => void;
  onUploadPaperworkForThread?: (
    thread: ConnectedWorkstreamThread,
    category: 'rams' | 'certificate' | 'invoice'
  ) => void;
  onRequestCertViaMagicLink?: (thread: ConnectedWorkstreamThread) => void;
  onApprovePoPayment?: (thread: ConnectedWorkstreamThread) => Promise<void> | void;
}

type GateQueueFilter = 'all' | 'missing_paperwork' | 'ready_to_approve';

export const ConnectedPaperworkGateView: React.FC<ConnectedPaperworkGateViewProps> = ({
  summary,
  initialSelectedThreadId,
  canViewCommercial,
  canApprovePos,
  onNavigateEntity,
  onOpenAsset360,
  onCreatePoForThread,
  onReviewQuotesForThread,
  onUploadPaperworkForThread,
  onRequestCertViaMagicLink,
  onApprovePoPayment,
}) => {
  const [queueFilter, setQueueFilter] = useState<GateQueueFilter>('all');
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    initialSelectedThreadId || summary.threads[0]?.id || null
  );
  const [isApproving, setIsApproving] = useState(false);

  useEffect(() => {
    if (initialSelectedThreadId) {
      setSelectedThreadId(initialSelectedThreadId);
    }
  }, [initialSelectedThreadId]);

  const queueItems = useMemo(() => {
    return summary.threads.filter((t) => {
      if (queueFilter === 'missing_paperwork') return t.completeness.hasMissingPaperwork;
      if (queueFilter === 'ready_to_approve') return t.completeness.isReadyToApprove;
      return true;
    });
  }, [summary.threads, queueFilter]);

  useEffect(() => {
    if (queueItems.length === 0) {
      setSelectedThreadId(null);
      return;
    }
    if (!selectedThreadId || !queueItems.some((i) => i.id === selectedThreadId)) {
      setSelectedThreadId(queueItems[0].id);
    }
  }, [queueItems, selectedThreadId]);

  // Keyboard ↑ / ↓ triage navigation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (queueItems.length === 0) return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        const idx = queueItems.findIndex((i) => i.id === selectedThreadId);
        const nextIdx = idx < 0 ? 0 : Math.min(queueItems.length - 1, idx + 1);
        setSelectedThreadId(queueItems[nextIdx].id);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        const idx = queueItems.findIndex((i) => i.id === selectedThreadId);
        const prevIdx = idx <= 0 ? 0 : idx - 1;
        setSelectedThreadId(queueItems[prevIdx].id);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [queueItems, selectedThreadId]);

  const activeThread = useMemo(
    () => queueItems.find((t) => t.id === selectedThreadId) || queueItems[0] || null,
    [queueItems, selectedThreadId]
  );

  if (queueItems.length === 0 || !activeThread) {
    return (
      <div
        id="paperwork-gate-empty"
        className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-12 text-center space-y-2"
      >
        <Inbox className="w-8 h-8 text-[#6B7280] mx-auto opacity-60" />
        <h3 className="text-sm font-semibold text-[#111827] dark:text-white">
          Paperwork gate clear
        </h3>
        <p className="text-xs text-[#6B7280] dark:text-slate-400">
          No threads match the active filter. Switch to &ldquo;All&rdquo; to inspect completed records and verified certificates.
        </p>
        {queueFilter !== 'all' && (
          <button
            type="button"
            onClick={() => setQueueFilter('all')}
            className="mt-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] text-white cursor-pointer"
          >
            Show All Threads
          </button>
        )}
      </div>
    );
  }

  const workEntityType: RelationalEntityType = activeThread.callout
    ? 'callout'
    : activeThread.reactiveJob
    ? 'reactive'
    : activeThread.ppmRegime
    ? 'ppm'
    : 'po';
  const workEntityId =
    activeThread.callout?.id ||
    activeThread.reactiveJob?.id ||
    activeThread.ppmRegime?.id ||
    activeThread.po?.id ||
    activeThread.id;

  const chainNodes: TraceabilityNode[] = [
    {
      slot: 'asset',
      title: 'Asset',
      entityType: 'asset',
      entityId: activeThread.asset?.id,
      label: activeThread.asset
        ? activeThread.asset.assetCode
        : undefined,
      sublabel: activeThread.building,
      statusDot: activeThread.asset ? 'ok' : undefined,
      missingLabel: 'Site-level',
    },
    {
      slot: 'work',
      title:
        activeThread.kind === 'ppm'
          ? 'PPM'
          : activeThread.kind === 'callout'
          ? 'Callout'
          : activeThread.kind === 'reactive'
          ? 'Breakdown'
          : 'Work',
      entityType: workEntityType,
      entityId: workEntityId,
      label: activeThread.reference,
      sublabel: activeThread.statusLabel,
      isCurrent: true,
      statusDot:
        activeThread.isOverduePpm || activeThread.priority === 'Emergency'
          ? 'critical'
          : activeThread.isCompleted
          ? 'ok'
          : 'warning',
    },
    {
      slot: 'contractor',
      title: 'Contractor',
      entityType: 'contractor',
      entityId: activeThread.contractor?.id,
      label: activeThread.contractor?.companyName,
      sublabel: activeThread.contractorContract?.computedStatus,
      statusDot:
        activeThread.contractorContract?.computedStatus === 'Expired'
          ? 'critical'
          : activeThread.contractorContract?.computedStatus === 'Expiring Soon'
          ? 'warning'
          : activeThread.contractor
          ? 'ok'
          : undefined,
      missingLabel: activeThread.contractorName || 'In-House',
    },
  ];

  if (canViewCommercial) {
    chainNodes.push({
      slot: 'po',
      title: 'PO',
      entityType: 'po',
      entityId: activeThread.po?.id,
      label: activeThread.po
        ? `${activeThread.po.poNumber} (${formatGbpCompact(activeThread.po.grossAmount)})`
        : undefined,
      statusDot:
        activeThread.completeness.po.state === 'ok'
          ? 'ok'
          : activeThread.completeness.po.state === 'warning'
          ? 'warning'
          : undefined,
      missingLabel: activeThread.quotes.length > 0 ? 'Convert Quote' : 'Raise PO',
      onLinkMissing: () =>
        activeThread.quotes.length > 0 && onReviewQuotesForThread
          ? onReviewQuotesForThread(activeThread)
          : onCreatePoForThread?.(activeThread),
    });
  }

  chainNodes.push({
    slot: 'certificate',
    title: 'Paperwork',
    entityType: 'document',
    entityId: activeThread.completeness.cert.doc?.id || activeThread.completeness.rams.doc?.id,
    label: `${activeThread.completeness.completedCount}/${activeThread.completeness.requiredCount} Matched`,
    statusDot: activeThread.completeness.hasMissingPaperwork ? 'warning' : 'ok',
    missingLabel: 'Upload Cert',
    onLinkMissing: () => onUploadPaperworkForThread?.(activeThread, 'certificate'),
  });

  const { rams, cert, po: poSlot, inv } = activeThread.completeness;

  return (
    <div
      id="connected-paperwork-gate"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
    >
      {/* LEFT PANE (35%): Active Work & Commercial Queue */}
      <div className="lg:col-span-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden">
        <div className="p-3.5 border-b border-[#E5E7EB] dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827] dark:text-white">
              Active Work &amp; Commercial Queue
            </h3>
            <span className="text-[11px] font-mono text-[#6B7280]">
              {queueItems.length} · ↑ / ↓
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'all', label: `All (${summary.counts.all})` },
                {
                  key: 'missing_paperwork',
                  label: `Missing Paperwork (${summary.counts.missingPaperwork})`,
                },
                ...(canViewCommercial
                  ? [
                      {
                        key: 'ready_to_approve' as const,
                        label: `Ready (${summary.counts.readyToApprove})`,
                      },
                    ]
                  : []),
              ] as Array<{ key: GateQueueFilter; label: string }>
            ).map((tab) => {
              const active = queueFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setQueueFilter(tab.key)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#111827] text-white dark:bg-white dark:text-[#111827]'
                      : 'bg-[#F8F9FA] dark:bg-slate-800 text-[#6B7280] dark:text-slate-300 hover:text-[#111827]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800 max-h-[640px] overflow-y-auto">
          {queueItems.slice(0, 40).map((item) => {
            const isSelected = item.id === activeThread.id;
            return (
              <button
                key={item.id}
                type="button"
                data-gate-queue-item={item.id}
                onClick={() => setSelectedThreadId(item.id)}
                className={`w-full text-left p-3.5 transition-colors cursor-pointer relative ${
                  isSelected
                    ? 'bg-[#F8F9FA] dark:bg-slate-800/80 border-l-[3px] border-l-[#111827] dark:border-l-white'
                    : 'hover:bg-[#F8F9FA]/70 dark:hover:bg-slate-800/40 border-l-[3px] border-l-transparent'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold font-mono text-[#111827] dark:text-white truncate">
                    {item.reference}
                  </span>
                  <span className="text-[10px] font-medium text-[#6B7280] shrink-0">
                    {item.building}
                  </span>
                </div>
                <p className="text-xs font-medium text-[#111827] dark:text-slate-200 line-clamp-1 mt-0.5">
                  {item.title}
                </p>
                <p className="text-[11px] text-[#6B7280] truncate mt-0.5">
                  {item.contractorName || 'In-House Estates'}
                  {canViewCommercial && item.po
                    ? ` · ${item.po.poNumber} (${formatGbpCompact(item.po.grossAmount)})`
                    : ''}
                </p>
                <div className="mt-2">
                  <PaperworkCompletenessBadges completeness={item.completeness} compact />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* RIGHT PANE (65%): Connected Thread & 3-Way Match Paperwork Gate */}
      <div
        id="paperwork-gate-inspector"
        className="lg:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-5 space-y-5"
      >
        {/* Top Inspector Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5E7EB] dark:border-slate-800">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200 border border-[#E5E7EB] dark:border-slate-700">
                {activeThread.completeness.completedCount}/{activeThread.completeness.requiredCount}{' '}
                Paperwork &amp; Commercial Checks Passed
              </span>
              {activeThread.completeness.hasMissingPaperwork ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <ExceptionDot status="warning" size="xs" />
                  Action Required
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <ExceptionDot status="ok" size="xs" />
                  Audit Ready
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#111827] dark:text-white leading-snug">
              Connected Thread &amp; Paperwork Gate — {activeThread.reference}
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-slate-400">
              {activeThread.title} · {activeThread.building}
              {activeThread.location ? ` (${activeThread.location})` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeThread.asset && onOpenAsset360 && (
              <button
                type="button"
                onClick={() => onOpenAsset360(activeThread.asset!.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#111827] dark:text-white hover:bg-[#F8F9FA] cursor-pointer"
              >
                Asset 360°
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateEntity(workEntityType, workEntityId, activeThread.reference)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] text-white hover:bg-black dark:bg-white dark:text-[#111827] cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Full Record
            </button>
          </div>
        </div>

        {/* Clickable Lifecycle Stepper */}
        <LifecycleChain
          nodes={chainNodes}
          heading="Connected Lifecycle Chain"
          onNavigate={onNavigateEntity}
        />

        {/* 3-Card Paperwork & 3-Way Match Gate */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
            Paperwork &amp; 3-Way Match Gate
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* CARD 1: RAMS & Method Statement */}
            <div
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                rams.state === 'ok'
                  ? 'bg-white dark:bg-slate-950/60 border-[#E5E7EB] dark:border-slate-700'
                  : 'bg-amber-50/50 dark:bg-amber-950/20 border-dashed border-amber-400 dark:border-amber-600/80'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-[#111827] dark:text-white">
                    RAMS &amp; Method Statement
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                      rams.state === 'ok'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-100/80 text-amber-900 border-amber-300'
                    }`}
                  >
                    {rams.state === 'ok' ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Verified
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3 h-3 text-amber-600" />
                        Missing
                      </>
                    )}
                  </span>
                </div>

                {/* Miniature PDF Document Surface */}
                <div className="rounded-lg bg-[#F8F9FA] dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-3 flex flex-col items-center justify-center text-center min-h-[84px]">
                  {rams.state === 'ok' ? (
                    <>
                      <ShieldCheck className="w-6 h-6 text-emerald-600 mb-1" />
                      <p className="text-[11px] font-semibold text-[#111827] dark:text-white truncate max-w-full">
                        {rams.doc?.fileName || 'RAMS_Verified.pdf'}
                      </p>
                      <p className="text-[10px] text-[#6B7280] mt-0.5 truncate max-w-full">
                        {rams.detail}
                      </p>
                    </>
                  ) : (
                    <>
                      <FileText className="w-6 h-6 text-amber-500 mb-1" />
                      <p className="text-[11px] text-[#6B7280]">
                        Required before contractor starts high-risk plant works.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {rams.doc ? (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateEntity('document', rams.doc!.id, rams.doc!.title)
                    }
                    className="w-full py-1.5 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8F9FA] text-xs font-semibold text-[#111827] dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>View PDF</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onUploadPaperworkForThread?.(activeThread, 'rams')}
                    className="w-full py-1.5 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8F9FA] text-xs font-semibold text-[#111827] dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>+ Upload RAMS</span>
                  </button>
                )}
              </div>
            </div>

            {/* CARD 2: Statutory / Completion Certificate */}
            <div
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                cert.state === 'ok'
                  ? 'bg-white dark:bg-slate-950/60 border-[#E5E7EB] dark:border-slate-700'
                  : 'bg-amber-50/50 dark:bg-amber-950/20 border-dashed border-amber-400 dark:border-amber-600/80'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-[#111827] dark:text-white">
                    Statutory / Completion Cert
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                      cert.state === 'ok'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : cert.state === 'warning'
                        ? 'bg-amber-100/80 text-amber-900 border-amber-300'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {cert.state === 'ok' ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        On File
                      </>
                    ) : cert.state === 'warning' ? (
                      <>
                        <AlertTriangle className="w-3 h-3 text-amber-600" />
                        Expiring
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3 h-3 text-rose-600" />
                        Missing
                      </>
                    )}
                  </span>
                </div>

                <div className="rounded-lg bg-[#F8F9FA] dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-3 flex flex-col items-center justify-center text-center min-h-[84px]">
                  {cert.doc ? (
                    <>
                      <FileBadge2
                        className={`w-6 h-6 mb-1 ${
                          cert.state === 'ok' ? 'text-emerald-600' : 'text-amber-500'
                        }`}
                      />
                      <p className="text-[11px] font-semibold text-[#111827] dark:text-white truncate max-w-full">
                        {cert.doc.title}
                      </p>
                      <p className="text-[10px] text-[#6B7280] mt-0.5 truncate max-w-full">
                        {cert.detail}
                      </p>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-6 h-6 text-amber-500 mb-1" />
                      <p className="text-[11px] text-[#6B7280]">
                        Required for compliance before final invoice sign-off.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {cert.doc && cert.state === 'ok' ? (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateEntity('document', cert.doc!.id, cert.doc!.title)
                    }
                    className="w-full py-1.5 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8F9FA] text-xs font-semibold text-[#111827] dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>View Certificate</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onUploadPaperworkForThread?.(activeThread, 'certificate')}
                      className="flex-1 py-1.5 px-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8F9FA] text-[11px] font-semibold text-[#111827] dark:text-white inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Upload PDF</span>
                    </button>
                    {onRequestCertViaMagicLink && (
                      <button
                        type="button"
                        onClick={() => onRequestCertViaMagicLink(activeThread)}
                        className="flex-1 py-1.5 px-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8F9FA] text-[11px] font-semibold text-[#111827] dark:text-white inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Link2 className="w-3 h-3" />
                        <span>Magic Link</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* CARD 3: Supplier Invoice vs PO (3-Way Match) */}
            <div
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                !canViewCommercial
                  ? 'bg-[#F8F9FA] dark:bg-slate-950/40 border-[#E5E7EB] dark:border-slate-800'
                  : inv.state === 'ok' && poSlot.state === 'ok'
                  ? 'bg-white dark:bg-slate-950/60 border-[#E5E7EB] dark:border-slate-700'
                  : 'bg-amber-50/50 dark:bg-amber-950/20 border-dashed border-amber-400 dark:border-amber-600/80'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-[#111827] dark:text-white">
                    {canViewCommercial
                      ? activeThread.po
                        ? `Invoice vs ${activeThread.po.poNumber}`
                        : 'Purchase Order & Invoice'
                      : 'Commercial Sign-Off'}
                  </p>
                  {canViewCommercial && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                        inv.state === 'ok'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : inv.state === 'warning'
                          ? 'bg-amber-100/80 text-amber-900 border-amber-300'
                          : 'bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB]'
                      }`}
                    >
                      {inv.state === 'ok'
                        ? `Matched ${formatGbpCompact(activeThread.po?.invoicedGrossAmount ?? activeThread.po?.grossAmount)}`
                        : inv.state === 'warning'
                        ? 'Variance'
                        : activeThread.po
                        ? 'Awaiting Inv'
                        : 'No PO'}
                    </span>
                  )}
                </div>

                <div className="rounded-lg bg-[#F8F9FA] dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-3 flex flex-col items-center justify-center text-center min-h-[84px]">
                  {!canViewCommercial ? (
                    <>
                      <Receipt className="w-6 h-6 text-[#6B7280] mb-1 opacity-60" />
                      <p className="text-[11px] text-[#6B7280]">
                        Commercial totals &amp; PO approvals are restricted to Admin / Approver roles.
                      </p>
                    </>
                  ) : activeThread.po ? (
                    <>
                      <FileCheck2
                        className={`w-6 h-6 mb-1 ${
                          inv.state === 'ok' ? 'text-emerald-600' : 'text-[#6B7280]'
                        }`}
                      />
                      <p className="text-[11px] font-mono font-bold text-[#111827] dark:text-white">
                        PO: {formatGbpCompact(activeThread.po.grossAmount)}
                        {typeof activeThread.po.invoicedGrossAmount === 'number'
                          ? ` · Inv: ${formatGbpCompact(activeThread.po.invoicedGrossAmount)}`
                          : ''}
                      </p>
                      <p className="text-[10px] text-[#6B7280] mt-0.5 truncate max-w-full">
                        {inv.detail}
                      </p>
                    </>
                  ) : (
                    <>
                      <Receipt className="w-6 h-6 text-amber-500 mb-1" />
                      <p className="text-[11px] text-[#6B7280]">
                        {activeThread.quotes.length > 0
                          ? `${activeThread.quotes.length} contractor quote(s) ready to review & convert to PO.`
                          : 'Raise a PO to track spend and 3-way invoice matching.'}
                      </p>
                    </>
                  )}
                </div>
              </div>

              {canViewCommercial && (
                <div className="flex items-center gap-2">
                  {activeThread.po ? (
                    activeThread.po.status !== 'paid' && canApprovePos && onApprovePoPayment ? (
                      <button
                        type="button"
                        disabled={isApproving}
                        onClick={async () => {
                          setIsApproving(true);
                          try {
                            await onApprovePoPayment(activeThread);
                          } finally {
                            setIsApproving(false);
                          }
                        }}
                        className="w-full py-1.5 px-2.5 rounded-lg bg-[#111827] hover:bg-black text-white dark:bg-white dark:text-[#111827] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {isApproving
                            ? 'Updating…'
                            : activeThread.po.status === 'pending_approval' ||
                              activeThread.po.status === 'draft'
                            ? 'Approve PO'
                            : 'Approve Payment'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateEntity('po', activeThread.po!.id, activeThread.po!.poNumber)
                        }
                        className="w-full py-1.5 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8F9FA] text-xs font-semibold text-[#111827] dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>Inspect {activeThread.po.poNumber}</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )
                  ) : activeThread.quotes.length > 0 && onReviewQuotesForThread ? (
                    <button
                      type="button"
                      onClick={() => onReviewQuotesForThread(activeThread)}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-[#111827] hover:bg-black text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Compare Quotes &amp; Convert</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onCreatePoForThread?.(activeThread)}
                      className="w-full py-1.5 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8F9FA] text-xs font-semibold text-[#111827] dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Raise PO</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Linked Records Strip (Every EntityChip has live Hover-Peek Cards!) */}
        <div className="pt-3 border-t border-[#E5E7EB] dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
              Linked Records (Hover any chip to peek · Click to open drawer)
            </h4>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeThread.asset && (
              <EntityChip
                type="asset"
                id={activeThread.asset.id}
                label={activeThread.asset.assetCode}
                sublabel={activeThread.asset.assetDescription}
                statusDot={activeThread.asset.sfg20Tier === 'Statutory' ? 'sfg20_red' : 'ok'}
                onClick={() =>
                  onNavigateEntity('asset', activeThread.asset!.id, activeThread.asset!.assetCode)
                }
              />
            )}
            {activeThread.additionalAssets.map((extra) => (
              <EntityChip
                key={extra.id}
                type="asset"
                id={extra.id}
                label={extra.assetCode}
                sublabel="Split Asset"
                onClick={() => onNavigateEntity('asset', extra.id, extra.assetCode)}
              />
            ))}
            {activeThread.ppmRegime && (
              <EntityChip
                type="ppm"
                id={activeThread.ppmRegime.id}
                label={activeThread.ppmRegime.regimeName}
                sublabel={activeThread.ppmRegime.frequency}
                statusDot={activeThread.isOverduePpm ? 'critical' : 'ok'}
                onClick={() =>
                  onNavigateEntity('ppm', activeThread.ppmRegime!.id, activeThread.ppmRegime!.regimeName)
                }
              />
            )}
            {activeThread.contractor && (
              <EntityChip
                type="contractor"
                id={activeThread.contractor.id}
                label={activeThread.contractor.companyName}
                sublabel={activeThread.contractor.tradeCategory}
                statusDot={
                  activeThread.contractorContract?.computedStatus === 'Expired'
                    ? 'critical'
                    : activeThread.contractorContract?.computedStatus === 'Expiring Soon'
                    ? 'warning'
                    : 'ok'
                }
                onClick={() =>
                  onNavigateEntity(
                    'contractor',
                    activeThread.contractor!.id,
                    activeThread.contractor!.companyName
                  )
                }
              />
            )}
            {canViewCommercial &&
              activeThread.quotes.map((q) => (
                <EntityChip
                  key={q.id}
                  type="quote"
                  id={q.id}
                  label={`${q.quoteNumber} (${formatGbpCompact(q.grossAmount)})`}
                  statusDot={q.status === 'approved' || q.status === 'converted_to_po' ? 'ok' : 'warning'}
                  onClick={() => onNavigateEntity('quote', q.id, q.quoteNumber)}
                />
              ))}
            {canViewCommercial && activeThread.po && (
              <EntityChip
                type="po"
                id={activeThread.po.id}
                label={`${activeThread.po.poNumber} (${formatGbpCompact(activeThread.po.grossAmount)})`}
                statusDot={inv.state === 'ok' ? 'ok' : 'warning'}
                onClick={() =>
                  onNavigateEntity('po', activeThread.po!.id, activeThread.po!.poNumber)
                }
              />
            )}
            {activeThread.documents.slice(0, 3).map((d) => (
              <EntityChip
                key={d.id}
                type="document"
                id={d.id}
                label={d.title}
                onClick={() => onNavigateEntity('document', d.id, d.title)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
