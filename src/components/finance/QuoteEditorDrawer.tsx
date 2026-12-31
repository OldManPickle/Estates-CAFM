import React, { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  FileText,
  GitBranch,
  Lock,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  CommercialVisibilitySettings,
  ContractorQuote,
  ContractorSupplier,
  CostLineCategory,
  PurchaseOrderRecord,
  PurchaseOrderSourceType,
  QuoteLineItem,
  VatRate,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import {
  LifecycleTraceabilityStrip,
  type TraceabilityNode,
} from '../shared/LifecycleTraceabilityStrip';
import type { RelationalEntityType } from '../../utils/relationalGraph';
import {
  COST_LINE_CATEGORY_LABELS,
  PURCHASE_ORDER_STATUS_META,
  VAT_RATE_OPTIONS,
  formatGbp,
  roundCurrency,
} from '../../services/jobCostingService';
import {
  calculateQuoteTotals,
  createDefaultCommercialVisibilitySettings,
  createNextQuoteVersion,
  generateNextQuoteNumber,
  isQuoteLockedForEdits,
} from '../../utils/commercialQuotes';

export interface QuoteEditorSeed {
  sourceType?: PurchaseOrderSourceType;
  title?: string;
  rfqGroupId?: string;
  assetId?: string;
  assetCode?: string;
  building?: string;
  location?: string;
  calloutId?: string;
  calloutRef?: string;
  reactiveJobId?: string;
  reactiveJobRef?: string;
  ppmRegimeId?: string;
  ppmRegimeName?: string;
  contractorId?: string;
  contractorName?: string;
}

interface QuoteEditorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  currentUserName: string;
  defaultClientMarkupPct: number;
  existingQuotes: ContractorQuote[];
  purchaseOrders?: PurchaseOrderRecord[];
  visibilitySettings?: CommercialVisibilitySettings;
  editingQuote?: ContractorQuote | null;
  revisionBaseQuote?: ContractorQuote | null;
  seed?: QuoteEditorSeed | null;
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
  ppmRegimes: AssetPpmRegime[];
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
  onCompareRfqGroup?: (rfqGroupId: string) => void;
  onOpenPo?: (po: PurchaseOrderRecord) => void;
  onSaveQuote: (
    quote: ContractorQuote,
    supersededPrevious?: ContractorQuote | null
  ) => Promise<void> | void;
}

function makeLine(idx = 1): QuoteLineItem {
  return {
    id: `qli-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    description: '',
    category: 'labour',
    quantity: 1,
    unitCost: 0,
    vatRate: 20,
  };
}

function defaultValidDate(): string {
  return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export const QuoteEditorDrawer: React.FC<QuoteEditorDrawerProps> = ({
  isOpen,
  onClose,
  orgId,
  currentUserName,
  defaultClientMarkupPct,
  existingQuotes,
  purchaseOrders = [],
  visibilitySettings,
  editingQuote,
  revisionBaseQuote,
  seed,
  assets,
  contractors,
  callouts,
  reactiveJobs,
  ppmRegimes,
  onNavigateEntity,
  onCompareRfqGroup,
  onOpenPo,
  onSaveQuote,
}) => {
  const isRevisionMode = Boolean(revisionBaseQuote);
  const locked = Boolean(editingQuote && !isRevisionMode && isQuoteLockedForEdits(editingQuote));

  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState<PurchaseOrderSourceType>('asset');
  const [rfqGroupId, setRfqGroupId] = useState('');
  const [contractorId, setContractorId] = useState('');
  const [contractorName, setContractorName] = useState('');
  const [assetId, setAssetId] = useState('');
  const [calloutId, setCalloutId] = useState('');
  const [reactiveJobId, setReactiveJobId] = useState('');
  const [ppmRegimeId, setPpmRegimeId] = useState('');
  const [building, setBuilding] = useState('');
  const [validUntil, setValidUntil] = useState(defaultValidDate());
  const [leadTime, setLeadTime] = useState('');
  const [warrantyPeriod, setWarrantyPeriod] = useState('');
  const [retentionPercent, setRetentionPercent] = useState<number>(0);
  const [clientMarkupPct, setClientMarkupPct] = useState<number>(defaultClientMarkupPct || 0);
  const [scopeSummary, setScopeSummary] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [lineItems, setLineItems] = useState<QuoteLineItem[]>([makeLine(1)]);
  const [showClientFacingView, setShowClientFacingView] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const resolvedVisibility = useMemo(
    () => visibilitySettings || createDefaultCommercialVisibilitySettings(orgId),
    [visibilitySettings, orgId]
  );

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setShowClientFacingView(false);
    const base = revisionBaseQuote || editingQuote;
    if (base) {
      setTitle(base.title || '');
      setSourceType(base.sourceType || 'asset');
      setRfqGroupId(base.rfqGroupId || '');
      setContractorId(base.contractorId || '');
      setContractorName(base.contractorName || '');
      setAssetId(base.assetId || '');
      setCalloutId(base.calloutId || '');
      setReactiveJobId(base.reactiveJobId || '');
      setPpmRegimeId(base.ppmRegimeId || '');
      setBuilding(base.building || '');
      setValidUntil(base.validUntil || defaultValidDate());
      setLeadTime(base.leadTime || '');
      setWarrantyPeriod(base.warrantyPeriod || '');
      setRetentionPercent(base.retentionPercent || 0);
      setClientMarkupPct(defaultClientMarkupPct || 0);
      setScopeSummary(base.scopeSummary || '');
      setInternalNotes(base.internalNotes || '');
      setLineItems(
        base.lineItems.length > 0
          ? base.lineItems.map((li, i) => ({
              ...li,
              id: isRevisionMode ? `qli-v-${Date.now()}-${i}` : li.id,
            }))
          : [makeLine(1)]
      );
      return;
    }

    setTitle(seed?.title || '');
    setSourceType(seed?.sourceType || 'asset');
    setRfqGroupId(seed?.rfqGroupId || '');
    setContractorId(seed?.contractorId || '');
    setContractorName(seed?.contractorName || '');
    setAssetId(seed?.assetId || '');
    setCalloutId(seed?.calloutId || '');
    setReactiveJobId(seed?.reactiveJobId || '');
    setPpmRegimeId(seed?.ppmRegimeId || '');
    setBuilding(seed?.building || '');
    setValidUntil(defaultValidDate());
    setLeadTime('');
    setWarrantyPeriod('');
    setRetentionPercent(0);
    setClientMarkupPct(defaultClientMarkupPct || 0);
    setScopeSummary('');
    setInternalNotes('');
    setLineItems([makeLine(1)]);
  }, [isOpen, editingQuote, revisionBaseQuote, isRevisionMode, seed, defaultClientMarkupPct]);

  const validLines = useMemo(
    () =>
      lineItems.filter(
        (li) => li.description.trim().length > 0 && Number(li.quantity) > 0 && Number(li.unitCost) >= 0
      ),
    [lineItems]
  );

  const totals = useMemo(
    () => calculateQuoteTotals(validLines, retentionPercent, clientMarkupPct),
    [validLines, retentionPercent, clientMarkupPct]
  );

  const quoteLifecycleNodes: TraceabilityNode[] = useMemo(() => {
    const linkedAsset = assets.find((a) => a.id === assetId);
    const linkedCallout = callouts.find((c) => c.id === calloutId);
    const linkedReactive = reactiveJobs.find((r) => r.id === reactiveJobId);
    const linkedPpm = ppmRegimes.find((p) => p.id === ppmRegimeId);

    const relatedQuotesCount = rfqGroupId.trim()
      ? existingQuotes.filter(
          (q) => q.rfqGroupId === rfqGroupId.trim() && q.status !== 'superseded'
        ).length
      : existingQuotes.filter(
          (q) =>
            q.status !== 'superseded' &&
            ((calloutId && q.calloutId === calloutId) ||
              (reactiveJobId && q.reactiveJobId === reactiveJobId) ||
              (ppmRegimeId && q.ppmRegimeId === ppmRegimeId) ||
              (assetId && q.assetId === assetId))
        ).length;

    const linkedPo =
      (editingQuote?.linkedPoId
        ? purchaseOrders.find((p) => p.id === editingQuote.linkedPoId)
        : undefined) ||
      (editingQuote?.id
        ? purchaseOrders.find((p) => p.quoteId === editingQuote.id)
        : undefined) ||
      (calloutId ? purchaseOrders.find((p) => p.calloutId === calloutId) : undefined) ||
      (reactiveJobId ? purchaseOrders.find((p) => p.reactiveJobId === reactiveJobId) : undefined);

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
        label: linkedAsset?.assetCode || editingQuote?.assetCode,
        sublabel: linkedAsset?.building || building || undefined,
      },
      workNode,
      {
        slot: 'quotes',
        title: 'Quotes',
        entityType: 'po',
        label: `${Math.max(1, relatedQuotesCount)} ${Math.max(1, relatedQuotesCount) === 1 ? 'Quote' : 'Quotes'}`,
        sublabel: editingQuote
          ? `${editingQuote.quoteNumber} v${editingQuote.version}`
          : rfqGroupId.trim() || 'Draft',
        isCurrent: !(rfqGroupId.trim() && relatedQuotesCount >= 2 && onCompareRfqGroup),
        onClick:
          rfqGroupId.trim() && relatedQuotesCount >= 2 && onCompareRfqGroup
            ? () => {
                onClose();
                onCompareRfqGroup(rfqGroupId.trim());
              }
            : undefined,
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
    assets,
    assetId,
    callouts,
    calloutId,
    reactiveJobs,
    reactiveJobId,
    ppmRegimes,
    ppmRegimeId,
    rfqGroupId,
    existingQuotes,
    editingQuote,
    purchaseOrders,
    building,
    onCompareRfqGroup,
    onOpenPo,
    onClose,
  ]);

  if (!isOpen) return null;

  const updateLine = (id: string, patch: Partial<QuoteLineItem>) => {
    setLineItems((prev) => prev.map((li) => (li.id === id ? { ...li, ...patch } : li)));
  };

  const handleContractorSelect = (cid: string) => {
    setContractorId(cid);
    const found = contractors.find((c) => c.id === cid);
    if (found) setContractorName(found.companyName);
  };

  const handleAssetSelect = (aid: string) => {
    setAssetId(aid);
    const found = assets.find((a) => a.id === aid);
    if (found) setBuilding(found.building || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;
    setError('');
    if (!title.trim()) {
      setError('Please enter a clear quote title.');
      return;
    }
    if (!contractorName.trim()) {
      setError('Please select or enter a contractor name.');
      return;
    }
    if (validLines.length === 0) {
      setError('Please enter at least one valid line item with a description and quantity.');
      return;
    }

    const selectedAsset = assets.find((a) => a.id === assetId);
    const selectedCallout = callouts.find((c) => c.id === calloutId);
    const selectedReactive = reactiveJobs.find((r) => r.id === reactiveJobId);
    const selectedPpm = ppmRegimes.find((p) => p.id === ppmRegimeId);
    const selectedContractor = contractors.find((c) => c.id === contractorId);

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      if (revisionBaseQuote) {
        const { nextRevision, supersededPrevious } = createNextQuoteVersion({
          previousQuote: revisionBaseQuote,
          nextLineItems: validLines,
          retentionPercent,
          defaultClientMarkupPct: clientMarkupPct,
          validUntil,
          leadTime: leadTime.trim() || undefined,
          warrantyPeriod: warrantyPeriod.trim() || undefined,
          scopeSummary: scopeSummary.trim() || undefined,
          internalNotes: internalNotes.trim() || undefined,
          submittedBy: currentUserName,
        });
        await onSaveQuote(
          {
            ...nextRevision,
            title: title.trim(),
            rfqGroupId: rfqGroupId.trim() || undefined,
            contractorId: contractorId || undefined,
            contractorName: contractorName.trim(),
            contractorEmail: selectedContractor?.email || revisionBaseQuote.contractorEmail,
            assetId: assetId || undefined,
            assetCode: selectedAsset?.assetCode || revisionBaseQuote.assetCode,
            building: building.trim() || selectedAsset?.building || revisionBaseQuote.building,
            calloutId: calloutId || undefined,
            calloutRef: selectedCallout?.referenceNumber || revisionBaseQuote.calloutRef,
            reactiveJobId: reactiveJobId || undefined,
            reactiveJobRef: selectedReactive?.referenceNumber || revisionBaseQuote.reactiveJobRef,
            ppmRegimeId: ppmRegimeId || undefined,
            ppmRegimeName: selectedPpm?.regimeName || revisionBaseQuote.ppmRegimeName,
          },
          supersededPrevious
        );
      } else {
        const quoteNumber =
          editingQuote?.quoteNumber || generateNextQuoteNumber(existingQuotes);
        const quoteId = editingQuote?.id || `QT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const quote: ContractorQuote = {
          ...(editingQuote || {}),
          id: quoteId,
          orgId,
          quoteNumber,
          quoteGroupId: editingQuote?.quoteGroupId || `QG-${quoteId}`,
          version: editingQuote?.version || 1,
          rfqGroupId: rfqGroupId.trim() || undefined,
          title: title.trim(),
          scopeSummary: scopeSummary.trim() || undefined,
          internalNotes: internalNotes.trim() || undefined,
          status: editingQuote?.status || 'submitted',
          sourceType,
          contractorId: contractorId || undefined,
          contractorName: contractorName.trim(),
          contractorEmail: selectedContractor?.email || editingQuote?.contractorEmail,
          assetId: assetId || undefined,
          assetCode: selectedAsset?.assetCode || seed?.assetCode,
          building: building.trim() || selectedAsset?.building || seed?.building,
          location: selectedAsset?.location || seed?.location,
          calloutId: calloutId || undefined,
          calloutRef: selectedCallout?.referenceNumber || seed?.calloutRef,
          reactiveJobId: reactiveJobId || undefined,
          reactiveJobRef: selectedReactive?.referenceNumber || seed?.reactiveJobRef,
          ppmRegimeId: ppmRegimeId || undefined,
          ppmRegimeName: selectedPpm?.regimeName || seed?.ppmRegimeName,
          lineItems: validLines,
          netAmount: totals.netAmount,
          vatAmount: totals.vatAmount,
          retentionPercent: retentionPercent > 0 ? retentionPercent : undefined,
          retentionAmount: totals.retentionAmount > 0 ? totals.retentionAmount : undefined,
          grossAmount: totals.grossAmount,
          clientNetAmount: totals.clientNetAmount,
          clientVatAmount: totals.clientVatAmount,
          clientGrossAmount: totals.clientGrossAmount,
          validUntil,
          leadTime: leadTime.trim() || undefined,
          warrantyPeriod: warrantyPeriod.trim() || undefined,
          submittedBy: editingQuote?.submittedBy || currentUserName,
          submittedAt: editingQuote?.submittedAt || nowIso,
          updatedAt: nowIso,
        };
        await onSaveQuote(quote, null);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      zIndexClass="z-[72]"
      ariaLabel={isRevisionMode ? 'Create Quote Revision' : editingQuote ? 'Edit Quote' : 'New Contractor Quote'}
    >
      <div className="flex flex-col h-full bg-[#F8F9FA]">
        {/* Header */}
        <div className="bg-white border-b border-[#E5E7EB] px-6 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center shrink-0">
              {isRevisionMode ? (
                <GitBranch className="w-4 h-4 text-[#111827]" />
              ) : (
                <FileText className="w-4 h-4 text-[#111827]" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#111827] truncate">
                {isRevisionMode && revisionBaseQuote
                  ? `New Revision: ${revisionBaseQuote.quoteNumber} v${revisionBaseQuote.version + 1}`
                  : editingQuote
                  ? `${editingQuote.quoteNumber} v${editingQuote.version} — ${editingQuote.title}`
                  : 'Log Contractor Quote'}
              </h2>
              <p className="text-xs text-[#6B7280] truncate">
                {isRevisionMode
                  ? `Supersedes v${revisionBaseQuote?.version} and locks prior version for audit traceability`
                  : 'Structured labour, parts/SKU, lead time, warranty, retention, VAT & client markup'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Inline Customer Visibility Toggle */}
            <button
              type="button"
              id="quote-drawer-client-view-toggle"
              onClick={() => setShowClientFacingView((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                showClientFacingView
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
              }`}
              title="Preview exact client-facing quote with internal margins, notes & labour rates hidden"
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
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form / Preview Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Horizontal Lifecycle Chain: Asset -> Breakdown / PPM -> Quotes (count) -> PO (status) */}
          <LifecycleTraceabilityStrip
            nodes={quoteLifecycleNodes}
            onNavigate={
              onNavigateEntity
                ? (type, id, label) => {
                    onClose();
                    onNavigateEntity(type, id, label);
                  }
                : undefined
            }
          />

          {showClientFacingView ? (
            <section className="rounded-xl bg-white border border-[#E5E7EB] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                    Client-Facing Preview · Internal Margins &amp; Labour Rates Hidden
                  </div>
                  <h3 className="text-base font-bold text-[#111827] mt-1">
                    {title || 'Untitled Commercial Quote'}
                  </h3>
                  <p className="text-xs text-[#6B7280]">
                    {contractorName || 'Selected Contractor'}
                    {building ? ` · ${building}` : ''}
                    {leadTime ? ` · Lead Time: ${leadTime}` : ''}
                    {warrantyPeriod ? ` · Warranty: ${warrantyPeriod}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                    Client Total (inc. VAT)
                  </div>
                  <div className="text-xl font-extrabold font-mono text-[#111827]">
                    {formatGbp(totals.clientGrossAmount)}
                  </div>
                  <div className="text-[11px] text-[#6B7280]">
                    Ex VAT {formatGbp(totals.clientNetAmount)} · VAT {formatGbp(totals.clientVatAmount)}
                  </div>
                </div>
              </div>

              {scopeSummary && (
                <div className="rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] px-3.5 py-2.5 text-xs text-[#111827]">
                  <div className="text-[10px] font-bold uppercase text-[#6B7280] mb-0.5">
                    Scope of Works
                  </div>
                  {scopeSummary}
                </div>
              )}

              <div className="overflow-x-auto border border-[#E5E7EB] rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[#6B7280]">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Line Item</th>
                      <th className="px-3 py-2 font-semibold">Category</th>
                      <th className="px-3 py-2 font-semibold text-right">Qty / Rate</th>
                      <th className="px-3 py-2 font-semibold text-right">VAT</th>
                      <th className="px-3 py-2 font-semibold text-right">Client Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {validLines.map((li) => {
                      const effectiveClientUnit =
                        typeof li.clientUnitPrice === 'number'
                          ? li.clientUnitPrice
                          : roundCurrency(li.unitCost * (1 + (clientMarkupPct || 0) / 100));
                      const hideLabourRate =
                        li.category === 'labour' && !resolvedVisibility.showLabourRateBreakdown;
                      return (
                        <tr key={li.id}>
                          <td className="px-3 py-2 font-medium text-[#111827]">{li.description}</td>
                          <td className="px-3 py-2 text-[#6B7280]">
                            {COST_LINE_CATEGORY_LABELS[li.category]}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-[#6B7280]">
                            {hideLabourRate
                              ? 'Consolidated'
                              : `${li.quantity} × ${formatGbp(effectiveClientUnit)}`}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-[#6B7280]">
                            {li.vatRate}%
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-[#111827]">
                            {formatGbp(roundCurrency(li.quantity * effectiveClientUnit))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B7280] pt-1">
                <span>
                  Valid until <strong className="text-[#111827]">{validUntil}</strong>
                  {retentionPercent > 0 ? ` · Defects Retention ${retentionPercent}%` : ''}
                </span>
                <span>Internal commercial notes &amp; supplier cost breakdown are hidden in client view.</span>
              </div>
            </section>
          ) : (
            <>
              {locked && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Read-Only Quote (Locked)</div>
                    <p>
                      This quote is marked <strong>{editingQuote?.status.replace('_', ' ')}</strong> and
                      cannot be overwritten. Use &ldquo;Create Revision&rdquo; on open quotes or inspect
                      the linked PO snapshot instead.
                    </p>
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
                  {error}
                </div>
              )}

              {/* Core Scope & Relational Linking */}
              <section className="rounded-xl bg-white border border-[#E5E7EB] p-4 space-y-4">
                <div className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                  Commercial Scope &amp; Record Links
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-8">
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Quote Title *
                    </label>
                    <input
                      type="text"
                      disabled={locked}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Commercial Boiler #1 Burner Control PCB Overhaul"
                      className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-lg bg-white disabled:bg-[#F8F9FA]"
                      required
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Multi-Bid RFQ Group Ref
                    </label>
                    <input
                      type="text"
                      disabled={locked}
                      value={rfqGroupId}
                      onChange={(e) => setRfqGroupId(e.target.value)}
                      placeholder="e.g. RFQ-BLR-2026-01"
                      className="w-full px-3 py-2 text-sm font-mono border border-[#E5E7EB] rounded-lg bg-white disabled:bg-[#F8F9FA]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Contractor *
                    </label>
                    <select
                      disabled={locked}
                      value={contractorId}
                      onChange={(e) => handleContractorSelect(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white disabled:bg-[#F8F9FA]"
                    >
                      <option value="">Select approved contractor...</option>
                      {contractors.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.companyName} ({c.tradeCategory})
                        </option>
                      ))}
                    </select>
                    {!contractorId && (
                      <input
                        type="text"
                        disabled={locked}
                        value={contractorName}
                        onChange={(e) => setContractorName(e.target.value)}
                        placeholder="Or type supplier name..."
                        className="mt-1.5 w-full px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Linked Asset
                    </label>
                    <select
                      disabled={locked}
                      value={assetId}
                      onChange={(e) => handleAssetSelect(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white disabled:bg-[#F8F9FA]"
                    >
                      <option value="">None / General Estate</option>
                      {assets
                        .filter((a) => !a.isVirtualParent)
                        .slice(0, 200)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.assetCode || a.id} — {(a.assetDescription || 'Unnamed asset').slice(0, 38)}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Source Type
                    </label>
                    <select
                      disabled={locked}
                      value={sourceType}
                      onChange={(e) => setSourceType(e.target.value as PurchaseOrderSourceType)}
                      className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white disabled:bg-[#F8F9FA]"
                    >
                      <option value="asset">Asset Remedial / Upgrade</option>
                      <option value="callout">Contractor Callout</option>
                      <option value="reactive">Reactive Breakdown</option>
                      <option value="ppm">PPM Schedule / Compliance</option>
                      <option value="general">General Estate Works</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Linked Callout (Optional)
                    </label>
                    <select
                      disabled={locked}
                      value={calloutId}
                      onChange={(e) => setCalloutId(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white disabled:bg-[#F8F9FA]"
                    >
                      <option value="">None</option>
                      {callouts.slice(0, 60).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.referenceNumber || c.id} · {c.assetCode || 'Site'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Linked Reactive Job (Optional)
                    </label>
                    <select
                      disabled={locked}
                      value={reactiveJobId}
                      onChange={(e) => setReactiveJobId(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white disabled:bg-[#F8F9FA]"
                    >
                      <option value="">None</option>
                      {reactiveJobs.slice(0, 60).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.referenceNumber || r.jobNumber || r.id} · {(r.title || r.description || 'Reactive Job').slice(0, 30)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Linked PPM Regime (Optional)
                    </label>
                    <select
                      disabled={locked}
                      value={ppmRegimeId}
                      onChange={(e) => setPpmRegimeId(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white disabled:bg-[#F8F9FA]"
                    >
                      <option value="">None</option>
                      {ppmRegimes.slice(0, 60).map((p) => (
                        <option key={p.id} value={p.id}>
                          {(p.regimeName || p.id).slice(0, 42)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>

              {/* Line Items */}
              <section className="rounded-xl bg-white border border-[#E5E7EB] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                    Line Items (Labour, Parts / Consumable SKU, Call-Out, VAT)
                  </div>
                  {!locked && (
                    <button
                      type="button"
                      onClick={() => setLineItems((prev) => [...prev, makeLine(prev.length + 1)])}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] hover:bg-[#F3F4F6] text-xs font-semibold text-[#111827] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Line
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {lineItems.map((line, idx) => (
                    <div
                      key={line.id}
                      className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] p-3 space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <div className="sm:col-span-6">
                          <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                            Description #{idx + 1} *
                          </label>
                          <input
                            type="text"
                            disabled={locked}
                            value={line.description}
                            onChange={(e) => updateLine(line.id, { description: e.target.value })}
                            placeholder="Labour hours, part specification, or attendance fee"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                            Category
                          </label>
                          <select
                            disabled={locked}
                            value={line.category}
                            onChange={(e) =>
                              updateLine(line.id, { category: e.target.value as CostLineCategory })
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg"
                          >
                            {(Object.keys(COST_LINE_CATEGORY_LABELS) as CostLineCategory[]).map((c) => (
                              <option key={c} value={c}>
                                {COST_LINE_CATEGORY_LABELS[c]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                            Consumable / Part SKU
                          </label>
                          <input
                            type="text"
                            disabled={locked}
                            value={line.consumableId || ''}
                            onChange={(e) =>
                              updateLine(line.id, { consumableId: e.target.value || undefined })
                            }
                            placeholder="e.g. SKU-BLR-PCB-500"
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#E5E7EB] rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                            Qty
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            disabled={locked}
                            value={line.quantity}
                            onChange={(e) =>
                              updateLine(line.id, {
                                quantity: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                            Supplier Cost (£)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            disabled={locked}
                            value={line.unitCost}
                            onChange={(e) =>
                              updateLine(line.id, {
                                unitCost: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#E5E7EB] rounded-lg"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                            Client Price (£, opt)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            disabled={locked}
                            value={line.clientUnitPrice ?? ''}
                            onChange={(e) =>
                              updateLine(line.id, {
                                clientUnitPrice:
                                  e.target.value === ''
                                    ? undefined
                                    : Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            placeholder={`+${clientMarkupPct}% default`}
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#E5E7EB] rounded-lg"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                            VAT
                          </label>
                          <select
                            disabled={locked}
                            value={line.vatRate}
                            onChange={(e) =>
                              updateLine(line.id, { vatRate: Number(e.target.value) as VatRate })
                            }
                            className="w-full px-2 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg"
                          >
                            {VAT_RATE_OPTIONS.map((r) => (
                              <option key={r} value={r}>
                                {r}%
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-1 text-right">
                          <div className="text-[10px] text-[#6B7280]">Net</div>
                          <div className="text-xs font-bold font-mono text-[#111827] py-1">
                            {formatGbp(roundCurrency(line.quantity * line.unitCost))}
                          </div>
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          {!locked && (
                            <button
                              type="button"
                              onClick={() =>
                                setLineItems((prev) =>
                                  prev.length > 1 ? prev.filter((x) => x.id !== line.id) : prev
                                )
                              }
                              disabled={lineItems.length <= 1}
                              className="p-1.5 text-[#6B7280] hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Commercial Terms: Validity, Lead Time, Warranty, Retention, Client Markup */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Valid Until *
                    </label>
                    <input
                      type="date"
                      disabled={locked}
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Lead Time
                    </label>
                    <input
                      type="text"
                      disabled={locked}
                      value={leadTime}
                      onChange={(e) => setLeadTime(e.target.value)}
                      placeholder="e.g. 3–5 working days"
                      className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Warranty
                    </label>
                    <input
                      type="text"
                      disabled={locked}
                      value={warrantyPeriod}
                      onChange={(e) => setWarrantyPeriod(e.target.value)}
                      placeholder="e.g. 12 months P&L"
                      className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Defects Retention (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      step="0.5"
                      disabled={locked}
                      value={retentionPercent}
                      onChange={(e) =>
                        setRetentionPercent(Math.max(0, Math.min(20, Number(e.target.value) || 0)))
                      }
                      className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Client Markup (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="200"
                      step="1"
                      disabled={locked}
                      value={clientMarkupPct}
                      onChange={(e) =>
                        setClientMarkupPct(Math.max(0, Math.min(200, Number(e.target.value) || 0)))
                      }
                      className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E5E7EB]">
                  <div className="rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] px-3 py-2.5">
                    <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                      Supplier Total (inc. VAT{totals.retentionAmount > 0 ? ' - Ret.' : ''})
                    </div>
                    <div className="text-base font-extrabold font-mono text-[#111827] mt-0.5">
                      {formatGbp(totals.grossAmount)}
                    </div>
                    <div className="text-[11px] text-[#6B7280]">
                      Net {formatGbp(totals.netAmount)} · VAT {formatGbp(totals.vatAmount)}
                      {totals.retentionAmount > 0 ? ` · Ret -${formatGbp(totals.retentionAmount)}` : ''}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] px-3 py-2.5">
                    <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                      Client-Facing Total
                    </div>
                    <div className="text-base font-extrabold font-mono text-[#111827] mt-0.5">
                      {formatGbp(totals.clientGrossAmount)}
                    </div>
                    <div className="text-[11px] text-[#6B7280]">
                      Net {formatGbp(totals.clientNetAmount)} · VAT {formatGbp(totals.clientVatAmount)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] px-3 py-2.5">
                    <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                      Commercial Margin
                    </div>
                    <div className="text-base font-extrabold font-mono text-[#111827] mt-0.5">
                      {formatGbp(totals.marginAmount)}
                    </div>
                    <div className="text-[11px] text-[#6B7280]">
                      {totals.marginPct}% net margin on client price
                    </div>
                  </div>
                </div>
              </section>

              {/* Scope Summary & Internal Notes */}
              <section className="rounded-xl bg-white border border-[#E5E7EB] p-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    Scope Summary (Visible to Customer)
                  </label>
                  <textarea
                    rows={2}
                    disabled={locked}
                    value={scopeSummary}
                    onChange={(e) => setScopeSummary(e.target.value)}
                    placeholder="Deliverables, warranty period, testing certificates included..."
                    className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#111827]">
                      Internal Commercial Notes
                    </label>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#F3F4F6] text-[#6B7280] border border-[#E5E7EB]">
                      Hidden from Customer View by default
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    disabled={locked}
                    value={internalNotes}
                    onChange={(e) => setInternalNotes(e.target.value)}
                    placeholder="Negotiation notes, supplier discount terms, internal margin commentary..."
                    className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white"
                  />
                </div>
              </section>
            </>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-xs font-semibold text-[#111827] cursor-pointer"
            >
              Cancel
            </button>
            {!locked && !showClientFacingView && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving
                  ? 'Saving...'
                  : isRevisionMode
                  ? `Publish Quote v${(revisionBaseQuote?.version || 1) + 1}`
                  : editingQuote
                  ? 'Save Quote Changes'
                  : 'Save Contractor Quote'}
              </button>
            )}
          </div>
        </form>
      </div>
    </SlideOverDrawer>
  );
};
