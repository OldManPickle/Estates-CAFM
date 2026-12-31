import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  MessageSquareWarning,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  CommercialVisibilitySettings,
  ComplianceDocument,
  ContractorQuote,
  ContractorSupplier,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import {
  LifecycleTraceabilityStrip,
  type TraceabilityNode,
} from '../shared/LifecycleTraceabilityStrip';
import type { RelationalEntityType } from '../../utils/relationalGraph';
import { PURCHASE_ORDER_STATUS_META } from '../../services/jobCostingService';
import {
  QUOTE_STATUS_META,
  buildQuoteComparisonMatrix,
  computeThreeWayCommercialVariance,
  createDefaultCommercialVisibilitySettings,
  formatMoneyGbp,
  isQuoteLockedForEdits,
  projectQuoteForCustomerView,
} from '../../utils/commercialQuotes';

interface QuoteComparisonDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orgId?: string;
  rfqGroupId: string;
  quotes: ContractorQuote[];
  contractors?: ContractorSupplier[];
  documents?: ComplianceDocument[];
  purchaseOrders?: PurchaseOrderRecord[];
  assets?: AssetItem[];
  callouts?: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  ppmRegimes?: AssetPpmRegime[];
  visibilitySettings?: CommercialVisibilitySettings;
  canAwardAndConvert: boolean;
  onConvertQuoteToPo: (quote: ContractorQuote) => Promise<void> | void;
  onRequestRevision?: (quote: ContractorQuote, reason: string) => Promise<void> | void;
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenPo?: (po: PurchaseOrderRecord) => void;
}

export const QuoteComparisonDrawer: React.FC<QuoteComparisonDrawerProps> = ({
  isOpen,
  onClose,
  orgId = '',
  rfqGroupId,
  quotes,
  contractors = [],
  documents = [],
  purchaseOrders = [],
  assets = [],
  callouts = [],
  reactiveJobs = [],
  ppmRegimes = [],
  visibilitySettings,
  canAwardAndConvert,
  onConvertQuoteToPo,
  onRequestRevision,
  onNavigateEntity,
  onOpenPo,
}) => {
  const [selectedQuoteId, setSelectedQuoteId] = useState<string>('');
  const [showClientFacingView, setShowClientFacingView] = useState<boolean>(false);
  const [showRevisionForm, setShowRevisionForm] = useState<boolean>(false);
  const [revisionReason, setRevisionReason] = useState<string>('');
  const [busyAction, setBusyAction] = useState<'convert' | 'revision' | null>(null);

  const resolvedVisibility = useMemo(
    () => visibilitySettings || createDefaultCommercialVisibilitySettings(orgId),
    [visibilitySettings, orgId]
  );

  const matrix = useMemo(
    () => buildQuoteComparisonMatrix(quotes, { contractors, documents }),
    [quotes, contractors, documents]
  );

  useEffect(() => {
    if (!isOpen) return;
    setShowClientFacingView(false);
    setShowRevisionForm(false);
    setRevisionReason('');
  }, [isOpen, rfqGroupId]);

  useEffect(() => {
    if (!isOpen) return;
    const stillValid = selectedQuoteId && matrix.some((c) => c.quote.id === selectedQuoteId);
    if (stillValid) return;
    const awarded = matrix.find((c) => c.quote.status === 'converted_to_po');
    const recommended = matrix.find((c) => c.isRecommended);
    const initial = awarded || recommended || matrix[0];
    const nextId = initial ? initial.quote.id : '';
    if (nextId !== selectedQuoteId) {
      setSelectedQuoteId(nextId);
    }
  }, [isOpen, rfqGroupId, matrix, selectedQuoteId]);

  const selectedCol = useMemo(
    () => matrix.find((c) => c.quote.id === selectedQuoteId) || matrix[0] || null,
    [matrix, selectedQuoteId]
  );

  const linkedPo = useMemo(() => {
    const primaryQuote = selectedCol?.quote || matrix[0]?.quote;
    if (!primaryQuote) return undefined;
    const direct =
      (primaryQuote.linkedPoId
        ? purchaseOrders.find((p) => p.id === primaryQuote.linkedPoId)
        : undefined) ||
      purchaseOrders.find((p) => p.quoteId === primaryQuote.id);
    if (direct) return direct;
    // Check if any bid in this RFQ group was converted to a PO
    for (const col of matrix) {
      if (col.quote.linkedPoId) {
        const found = purchaseOrders.find((p) => p.id === col.quote.linkedPoId);
        if (found) return found;
      }
    }
    return undefined;
  }, [selectedCol, matrix, purchaseOrders]);

  const lifecycleNodes: TraceabilityNode[] = useMemo(() => {
    const primary = selectedCol?.quote || matrix[0]?.quote;
    if (!primary) return [];

    const linkedAsset = primary.assetId
      ? assets.find((a) => a.id === primary.assetId)
      : primary.assetCode
      ? assets.find((a) => a.assetCode === primary.assetCode)
      : undefined;
    const linkedReactive = primary.reactiveJobId
      ? reactiveJobs.find((r) => r.id === primary.reactiveJobId)
      : undefined;
    const linkedCallout = primary.calloutId
      ? callouts.find((c) => c.id === primary.calloutId)
      : undefined;
    const linkedPpm = primary.ppmRegimeId
      ? ppmRegimes.find((p) => p.id === primary.ppmRegimeId)
      : undefined;

    const workNode: TraceabilityNode = linkedReactive
      ? {
          slot: 'work',
          title: 'Breakdown',
          entityType: 'reactive',
          entityId: linkedReactive.id,
          label: linkedReactive.jobNumber,
          sublabel: linkedReactive.status,
        }
      : linkedCallout
      ? {
          slot: 'work',
          title: 'Call-Out',
          entityType: 'callout',
          entityId: linkedCallout.id,
          label: linkedCallout.referenceNumber,
          sublabel: linkedCallout.status,
        }
      : linkedPpm
      ? {
          slot: 'work',
          title: 'PPM Schedule',
          entityType: 'ppm',
          entityId: linkedPpm.id,
          label: linkedPpm.regimeName,
          sublabel: linkedPpm.frequency,
        }
      : {
          slot: 'work',
          title: 'Breakdown / PPM',
          entityType: 'reactive',
        };

    const poStatusLabel = linkedPo
      ? PURCHASE_ORDER_STATUS_META[linkedPo.status]?.label || linkedPo.status
      : undefined;

    return [
      {
        slot: 'asset',
        title: 'Asset',
        entityType: 'asset',
        entityId: linkedAsset?.id,
        label: linkedAsset?.assetCode || primary.assetCode,
        sublabel: linkedAsset?.building || primary.building,
      },
      workNode,
      {
        slot: 'quotes',
        title: 'Quotes',
        entityType: 'po',
        label: `${matrix.length} ${matrix.length === 1 ? 'Quote' : 'Quotes'}`,
        sublabel: rfqGroupId,
        isCurrent: true,
      },
      {
        slot: 'po',
        title: 'Purchase Order',
        entityType: 'po',
        entityId: linkedPo?.id,
        label: linkedPo?.poNumber,
        sublabel: poStatusLabel,
        onClick:
          linkedPo && onOpenPo
            ? () => {
                onClose();
                onOpenPo(linkedPo);
              }
            : undefined,
      },
    ];
  }, [
    selectedCol,
    matrix,
    assets,
    reactiveJobs,
    callouts,
    ppmRegimes,
    linkedPo,
    rfqGroupId,
    onOpenPo,
    onClose,
  ]);

  const threeWayVariance = useMemo(() => {
    if (!selectedCol) return null;
    const selectedDisplayGross = showClientFacingView
      ? projectQuoteForCustomerView(selectedCol.quote, resolvedVisibility).displayGross
      : selectedCol.totals.grossAmount;
    return computeThreeWayCommercialVariance({
      quotedGross: selectedDisplayGross,
      poGross: linkedPo
        ? showClientFacingView
          ? linkedPo.clientGrossAmount ?? linkedPo.grossAmount
          : linkedPo.grossAmount
        : null,
      invoicedGross: linkedPo?.invoicedGrossAmount ?? null,
    });
  }, [selectedCol, linkedPo, showClientFacingView, resolvedVisibility]);

  if (!isOpen) return null;

  const selectedQuote = selectedCol?.quote || null;
  const selectedAlreadyConverted = selectedQuote?.status === 'converted_to_po';
  const selectedLocked = Boolean(
    selectedQuote && isQuoteLockedForEdits(selectedQuote) && selectedQuote.status !== 'approved'
  );
  const canConvertSelected = Boolean(
    selectedQuote && canAwardAndConvert && !selectedAlreadyConverted && !selectedLocked
  );
  const canRequestRevisionSelected = Boolean(
    selectedQuote &&
      onRequestRevision &&
      !selectedAlreadyConverted &&
      selectedQuote.status !== 'rejected' &&
      selectedQuote.status !== 'superseded'
  );

  const handleConvertSelected = async () => {
    if (!selectedQuote || !canConvertSelected) return;
    setBusyAction('convert');
    try {
      await onConvertQuoteToPo(selectedQuote);
      onClose();
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmRevision = async () => {
    if (!selectedQuote || !onRequestRevision || !revisionReason.trim()) return;
    setBusyAction('revision');
    try {
      await onRequestRevision(selectedQuote, revisionReason.trim());
      setShowRevisionForm(false);
      setRevisionReason('');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      zIndexClass="z-[72]"
      ariaLabel={`Side-by-Side Quote Comparison — ${rfqGroupId}`}
    >
      <div className="flex flex-col h-full bg-[#F8F9FA]">
        {/* Header */}
        <div className="bg-white border-b border-[#E5E7EB] px-6 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4 text-[#111827]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-[#111827] truncate">
                  Side-by-Side Quote Comparison
                </h2>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                  {rfqGroupId}
                </span>
              </div>
              <p className="text-xs text-[#6B7280] truncate">
                Select a contractor bid to compare value, compliance, RAMS, lead time &amp; warranty before converting to PO
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Inline Customer Visibility Toggle */}
            <button
              type="button"
              id="comparison-client-view-toggle"
              onClick={() => setShowClientFacingView((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                showClientFacingView
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
              }`}
              title="Toggle client-facing view (hides internal margins & masks labour rates per visibility policy)"
            >
              {showClientFacingView ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5 text-[#6B7280]" />
              )}
              <span>
                {showClientFacingView
                  ? 'Client-Facing View (Margins Hidden)'
                  : 'Show Client-Facing View'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg cursor-pointer"
              aria-label="Close comparison drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Clickable Horizontal Lifecycle Chain: Asset -> Breakdown / PPM -> Quotes (count) -> PO (status) */}
          {lifecycleNodes.length > 0 && (
            <LifecycleTraceabilityStrip
              nodes={lifecycleNodes}
              onNavigate={
                onNavigateEntity
                  ? (type, id, label) => {
                      onClose();
                      onNavigateEntity(type, id, label);
                    }
                  : undefined
              }
            />
          )}

          {showClientFacingView && (
            <div className="rounded-xl bg-white border border-[#E5E7EB] px-4 py-2.5 text-xs text-[#6B7280] flex items-center justify-between gap-2">
              <span className="font-semibold text-[#111827]">
                Client-Facing Visibility Active
              </span>
              <span>
                Showing client totals only · Internal notes, supplier margins &amp; restricted labour rates hidden
              </span>
            </div>
          )}

          {matrix.length === 0 ? (
            <div className="rounded-xl bg-white border border-[#E5E7EB] p-8 text-center text-xs text-[#6B7280]">
              No active bids found for RFQ group{' '}
              <span className="font-mono font-semibold">{rfqGroupId}</span>.
            </div>
          ) : (
            <>
              {/* Side-by-Side Comparison Matrix Table */}
              <div className="rounded-xl bg-white border border-[#E5E7EB] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB]">
                        <th className="px-4 py-3 font-semibold text-[#6B7280] w-44 align-middle">
                          Comparison Metric
                        </th>
                        {matrix.map((col) => {
                          const isSelected = selectedQuote?.id === col.quote.id;
                          return (
                            <th
                              key={col.quote.id}
                              onClick={() => setSelectedQuoteId(col.quote.id)}
                              className={`px-4 py-3 border-l border-[#E5E7EB] align-top min-w-[235px] cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-white ring-2 ring-inset ring-[#111827]'
                                  : col.isRecommended
                                  ? 'bg-[#F8F9FA] hover:bg-white'
                                  : 'bg-[#F8F9FA] hover:bg-white'
                              }`}
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <label className="inline-flex items-center gap-2 cursor-pointer min-w-0">
                                    <input
                                      type="radio"
                                      name="selectedComparisonQuote"
                                      checked={isSelected}
                                      onChange={() => setSelectedQuoteId(col.quote.id)}
                                      className="h-3.5 w-3.5 accent-[#111827] cursor-pointer shrink-0"
                                      aria-label={`Select quote ${col.quote.quoteNumber} from ${col.quote.contractorName}`}
                                    />
                                    <span className="font-bold text-[#111827] text-sm truncate">
                                      {col.quote.contractorName}
                                    </span>
                                  </label>
                                  {col.isRecommended && (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-[#111827] text-white shrink-0">
                                      <Award className="w-3 h-3" />
                                      Recommended
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-normal text-[#6B7280] pl-5">
                                  <span className="font-mono font-semibold text-[#111827]">
                                    {col.quote.quoteNumber} v{col.quote.version}
                                  </span>
                                  <span>·</span>
                                  <span>{QUOTE_STATUS_META[col.quote.status]?.label}</span>
                                </div>
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#E5E7EB]">
                      {/* Total Ex VAT */}
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">Total Ex VAT</td>
                        {matrix.map((col) => {
                          const proj = projectQuoteForCustomerView(col.quote, resolvedVisibility);
                          const exVat = showClientFacingView ? proj.displayNet : col.totals.netAmount;
                          const isSelected = selectedQuote?.id === col.quote.id;
                          return (
                            <td
                              key={col.quote.id}
                              onClick={() => setSelectedQuoteId(col.quote.id)}
                              className={`px-4 py-2.5 border-l border-[#E5E7EB] font-mono font-semibold text-[#111827] cursor-pointer ${
                                isSelected ? 'bg-[#F8F9FA]/60' : ''
                              }`}
                            >
                              {formatMoneyGbp(exVat)}
                            </td>
                          );
                        })}
                      </tr>

                      {/* VAT */}
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">VAT</td>
                        {matrix.map((col) => {
                          const proj = projectQuoteForCustomerView(col.quote, resolvedVisibility);
                          const vat = showClientFacingView ? proj.displayVat : col.totals.vatAmount;
                          const isSelected = selectedQuote?.id === col.quote.id;
                          return (
                            <td
                              key={col.quote.id}
                              onClick={() => setSelectedQuoteId(col.quote.id)}
                              className={`px-4 py-2.5 border-l border-[#E5E7EB] font-mono text-[#6B7280] cursor-pointer ${
                                isSelected ? 'bg-[#F8F9FA]/60' : ''
                              }`}
                            >
                              {formatMoneyGbp(vat)}
                              {col.quote.retentionPercent ? (
                                <span className="ml-1.5 text-[10px] text-[#6B7280]">
                                  (Ret {col.quote.retentionPercent}%)
                                </span>
                              ) : null}
                            </td>
                          );
                        })}
                      </tr>

                      {/* Total Inc VAT */}
                      <tr className="bg-[#F8F9FA]/50">
                        <td className="px-4 py-3 font-bold text-[#111827]">
                          {showClientFacingView ? 'Client Total Inc VAT' : 'Total Inc VAT'}
                        </td>
                        {matrix.map((col) => {
                          const proj = projectQuoteForCustomerView(col.quote, resolvedVisibility);
                          const incVat = showClientFacingView
                            ? proj.displayGross
                            : col.totals.grossAmount;
                          const isSelected = selectedQuote?.id === col.quote.id;
                          return (
                            <td
                              key={col.quote.id}
                              onClick={() => setSelectedQuoteId(col.quote.id)}
                              className={`px-4 py-3 border-l border-[#E5E7EB] cursor-pointer ${
                                isSelected ? 'bg-[#F8F9FA]' : ''
                              }`}
                            >
                              <div className="text-base font-extrabold font-mono text-[#111827]">
                                {formatMoneyGbp(incVat)}
                              </div>
                              <div className="text-[11px] text-[#6B7280]">
                                {col.isLowestGross
                                  ? 'Best value baseline'
                                  : `+${formatMoneyGbp(col.deltaFromLowestGbp)} (+${col.deltaFromLowestPct}%) vs lowest`}
                              </div>
                            </td>
                          );
                        })}
                      </tr>

                      {/* Lead Time */}
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">Lead Time</td>
                        {matrix.map((col) => (
                          <td
                            key={col.quote.id}
                            onClick={() => setSelectedQuoteId(col.quote.id)}
                            className="px-4 py-2.5 border-l border-[#E5E7EB] text-[#111827] cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <Clock className="w-3.5 h-3.5 text-[#6B7280]" />
                              {col.quote.leadTime || 'Not specified'}
                            </span>
                          </td>
                        ))}
                      </tr>

                      {/* Labour vs Parts Split */}
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">
                          Labour vs. Parts Split
                        </td>
                        {matrix.map((col) => {
                          const hideLabour =
                            showClientFacingView && !resolvedVisibility.showLabourRateBreakdown;
                          const otherPct = Math.max(
                            0,
                            100 - col.labourSharePct - col.partsSharePct
                          );
                          return (
                            <td
                              key={col.quote.id}
                              onClick={() => setSelectedQuoteId(col.quote.id)}
                              className="px-4 py-2.5 border-l border-[#E5E7EB] cursor-pointer"
                            >
                              {hideLabour ? (
                                <span className="text-[11px] text-[#6B7280]">
                                  Consolidated in client view
                                </span>
                              ) : (
                                <div className="space-y-1.5">
                                  <div className="h-2 w-full rounded-full bg-[#E5E7EB] overflow-hidden flex">
                                    <div
                                      className="h-full bg-[#111827]"
                                      style={{ width: `${col.labourSharePct}%` }}
                                      title={`Labour: ${col.labourSharePct}%`}
                                    />
                                    <div
                                      className="h-full bg-[#6B7280]"
                                      style={{ width: `${col.partsSharePct}%` }}
                                      title={`Parts: ${col.partsSharePct}%`}
                                    />
                                    {otherPct > 0 && (
                                      <div
                                        className="h-full bg-[#D1D5DB]"
                                        style={{ width: `${otherPct}%` }}
                                        title={`Call-out / Other: ${otherPct}%`}
                                      />
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#6B7280] font-mono">
                                    <span>
                                      Labour <strong className="text-[#111827]">{col.labourSharePct}%</strong> ({formatMoneyGbp(col.totals.byCategory.labour)})
                                    </span>
                                    <span>
                                      Parts <strong className="text-[#111827]">{col.partsSharePct}%</strong> ({formatMoneyGbp(col.totals.byCategory.parts)})
                                    </span>
                                  </div>
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>

                      {/* Warranty */}
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">Warranty</td>
                        {matrix.map((col) => (
                          <td
                            key={col.quote.id}
                            onClick={() => setSelectedQuoteId(col.quote.id)}
                            className="px-4 py-2.5 border-l border-[#E5E7EB] text-[#111827] cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <ShieldCheck className="w-3.5 h-3.5 text-[#6B7280]" />
                              {col.quote.warrantyPeriod || 'Standard 12 months'}
                            </span>
                          </td>
                        ))}
                      </tr>

                      {/* Validity Date */}
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">Validity Date</td>
                        {matrix.map((col) => (
                          <td
                            key={col.quote.id}
                            onClick={() => setSelectedQuoteId(col.quote.id)}
                            className="px-4 py-2.5 border-l border-[#E5E7EB] cursor-pointer"
                          >
                            <span
                              className={`font-semibold ${
                                col.validity.status === 'expired'
                                  ? 'text-rose-700'
                                  : col.validity.status === 'expiring_soon'
                                  ? 'text-amber-700'
                                  : 'text-[#111827]'
                              }`}
                            >
                              {col.quote.validUntil} ({col.validity.label})
                            </span>
                          </td>
                        ))}
                      </tr>

                      {/* RAMS PDF Badges */}
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">RAMS PDF</td>
                        {matrix.map((col) => (
                          <td
                            key={col.quote.id}
                            onClick={() => setSelectedQuoteId(col.quote.id)}
                            className="px-4 py-2.5 border-l border-[#E5E7EB] cursor-pointer"
                          >
                            <div className="space-y-1">
                              {col.quote.ramsFileName ? (
                                col.quote.ramsDownloadUrl ? (
                                  <a
                                    href={col.quote.ramsDownloadUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111827] border border-[#E5E7EB] text-[11px] font-semibold max-w-full"
                                  >
                                    <FileCheck2 className="w-3.5 h-3.5 text-[#111827] shrink-0" />
                                    <span className="truncate">{col.quote.ramsFileName}</span>
                                    <ExternalLink className="w-3 h-3 text-[#6B7280] shrink-0" />
                                  </a>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB] text-[11px] font-semibold max-w-full">
                                    <FileCheck2 className="w-3.5 h-3.5 text-[#111827] shrink-0" />
                                    <span className="truncate">{col.quote.ramsFileName}</span>
                                  </span>
                                )
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  RAMS PDF Missing
                                </span>
                              )}
                              {col.quote.attachmentFileName && (
                                <div className="text-[11px] text-[#6B7280] truncate">
                                  Quote PDF: {col.quote.attachmentFileName}
                                </div>
                              )}
                            </div>
                          </td>
                        ))}
                      </tr>

                      {/* Compliance Status Dots */}
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">
                          Compliance Status
                        </td>
                        {matrix.map((col) => {
                          const cs = col.complianceStatus;
                          const dotClass =
                            cs.status === 'expired'
                              ? 'bg-rose-600'
                              : cs.status === 'expiring_soon'
                              ? 'bg-amber-500'
                              : cs.status === 'active'
                              ? 'bg-emerald-600'
                              : 'bg-[#9CA3AF]';
                          const textClass =
                            cs.status === 'expired'
                              ? 'text-rose-700'
                              : cs.status === 'expiring_soon'
                              ? 'text-amber-800'
                              : 'text-[#111827]';
                          return (
                            <td
                              key={col.quote.id}
                              onClick={() => setSelectedQuoteId(col.quote.id)}
                              className="px-4 py-2.5 border-l border-[#E5E7EB] cursor-pointer"
                              title={cs.warnings.join(' · ') || cs.label}
                            >
                              <div className={`inline-flex items-center gap-2 font-semibold ${textClass}`}>
                                <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
                                <span>{cs.label}</span>
                              </div>
                              {cs.warnings.length > 0 && (
                                <div className="text-[10px] text-[#6B7280] mt-0.5 line-clamp-2">
                                  {cs.warnings[0]}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>

                      {/* Line-Item Breakdown */}
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280] align-top">
                          Line-Item Breakdown
                        </td>
                        {matrix.map((col) => {
                          const proj = projectQuoteForCustomerView(col.quote, resolvedVisibility);
                          return (
                            <td
                              key={col.quote.id}
                              onClick={() => setSelectedQuoteId(col.quote.id)}
                              className="px-4 py-2.5 border-l border-[#E5E7EB] align-top cursor-pointer"
                            >
                              <ul className="space-y-1 text-[11px] text-[#6B7280]">
                                {showClientFacingView
                                  ? proj.visibleLineItems.map((li) => (
                                      <li key={li.id} className="flex justify-between gap-2">
                                        <span className="text-[#111827] truncate">
                                          {li.description}
                                        </span>
                                        <span className="font-mono shrink-0">
                                          {formatMoneyGbp(li.lineTotalExVat)}
                                        </span>
                                      </li>
                                    ))
                                  : col.quote.lineItems.map((li) => (
                                      <li key={li.id} className="flex justify-between gap-2">
                                        <span className="text-[#111827] truncate">
                                          {li.description}
                                        </span>
                                        <span className="font-mono shrink-0">
                                          {formatMoneyGbp(li.quantity * li.unitCost)}
                                        </span>
                                      </li>
                                    ))}
                              </ul>
                            </td>
                          );
                        })}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Quoted vs. PO vs. Invoiced 3-Way Variance Summary Strip */}
              {threeWayVariance && selectedQuote && (
                <section
                  id="comparison-three-way-variance-strip"
                  className="rounded-xl bg-white border border-[#E5E7EB] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                      Quoted vs. PO vs. Invoiced Variance Summary ({selectedQuote.quoteNumber} v{selectedQuote.version})
                    </div>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded border ${
                        threeWayVariance.severity === 'critical'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : threeWayVariance.severity === 'warning'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-[#F3F4F6] text-[#111827] border-[#E5E7EB]'
                      }`}
                    >
                      {linkedPo ? threeWayVariance.summaryLabel : 'Awaiting PO Conversion'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] px-3.5 py-2.5">
                      <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                        Selected Quote ({selectedQuote.contractorName})
                      </div>
                      <div className="text-base font-extrabold font-mono text-[#111827] mt-0.5">
                        {threeWayVariance.quotedGross !== null
                          ? formatMoneyGbp(threeWayVariance.quotedGross)
                          : '—'}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] px-3.5 py-2.5">
                      <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                        Purchase Order {linkedPo ? `(${linkedPo.poNumber})` : '(Not Yet Issued)'}
                      </div>
                      <div className="text-base font-extrabold font-mono text-[#111827] mt-0.5">
                        {threeWayVariance.poGross !== null
                          ? formatMoneyGbp(threeWayVariance.poGross)
                          : '—'}
                      </div>
                      {threeWayVariance.quoteToPoDiff !== null && (
                        <div className="text-[11px] text-[#6B7280]">
                          {threeWayVariance.quoteToPoDiff === 0
                            ? 'Exact quote snapshot match'
                            : `${threeWayVariance.quoteToPoDiff > 0 ? '+' : ''}${formatMoneyGbp(threeWayVariance.quoteToPoDiff)} (${threeWayVariance.quoteToPoPct}%) vs quote`}
                        </div>
                      )}
                    </div>
                    <div className="rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] px-3.5 py-2.5">
                      <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                        Invoiced {linkedPo?.invoiceNumber ? `(#${linkedPo.invoiceNumber})` : ''}
                      </div>
                      <div className="text-base font-extrabold font-mono text-[#111827] mt-0.5">
                        {threeWayVariance.invoicedGross !== null
                          ? formatMoneyGbp(threeWayVariance.invoicedGross)
                          : 'Pending'}
                      </div>
                      {threeWayVariance.poToInvoiceDiff !== null && (
                        <div
                          className={`text-[11px] font-semibold ${
                            threeWayVariance.poToInvoiceDiff > 0 ? 'text-amber-700' : 'text-[#6B7280]'
                          }`}
                        >
                          {threeWayVariance.poToInvoiceDiff === 0
                            ? 'Matched to PO'
                            : `${threeWayVariance.poToInvoiceDiff > 0 ? '+' : ''}${formatMoneyGbp(threeWayVariance.poToInvoiceDiff)} (${threeWayVariance.poToInvoicePct}%) vs PO`}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {/* Inline Request Revision Reason Panel */}
              {showRevisionForm && selectedQuote && (
                <div className="rounded-xl bg-white border border-[#E5E7EB] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#111827]">
                      Request Revision from {selectedQuote.contractorName} ({selectedQuote.quoteNumber} v{selectedQuote.version})
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRevisionForm(false)}
                      className="text-xs text-[#6B7280] hover:text-[#111827] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={revisionReason}
                    onChange={(e) => setRevisionReason(e.target.value)}
                    placeholder="Specify requested pricing adjustments, RAMS upload, lead time confirmation, or scope clarification..."
                    className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-[#F8F9FA] focus:bg-white"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={!revisionReason.trim() || busyAction === 'revision'}
                      onClick={() => void handleConfirmRevision()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      <MessageSquareWarning className="w-3.5 h-3.5" />
                      {busyAction === 'revision' ? 'Sending...' : 'Send Revision Request'}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Footer Actions: Request Revision (secondary) & Convert Quote to PO (primary dark) */}
        {selectedQuote && (
          <div className="bg-white border-t border-[#E5E7EB] px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#111827] truncate">
                Selected: {selectedQuote.contractorName} · {selectedQuote.quoteNumber} v{selectedQuote.version}
              </div>
              <div className="text-[11px] text-[#6B7280]">
                {selectedAlreadyConverted ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Converted to {selectedQuote.linkedPoNumber}
                  </span>
                ) : (
                  <>
                    Inc. VAT{' '}
                    <strong className="font-mono text-[#111827]">
                      {formatMoneyGbp(
                        showClientFacingView
                          ? projectQuoteForCustomerView(selectedQuote, resolvedVisibility).displayGross
                          : selectedCol?.totals.grossAmount || selectedQuote.grossAmount
                      )}
                    </strong>
                    {selectedQuote.leadTime ? ` · Lead: ${selectedQuote.leadTime}` : ''}
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {canRequestRevisionSelected && (
                <button
                  type="button"
                  id="comparison-request-revision-btn"
                  onClick={() => setShowRevisionForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
                >
                  <MessageSquareWarning className="w-3.5 h-3.5 text-[#6B7280]" />
                  Request Revision
                </button>
              )}

              {selectedAlreadyConverted && linkedPo && onOpenPo ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPo(linkedPo);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <span>Open {linkedPo.poNumber}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  id="comparison-convert-to-po-btn"
                  disabled={!canConvertSelected || busyAction === 'convert'}
                  onClick={() => void handleConvertSelected()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <span>
                    {busyAction === 'convert' ? 'Converting...' : 'Convert Quote to PO'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </SlideOverDrawer>
  );
};
