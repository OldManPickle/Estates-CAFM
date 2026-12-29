import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  Pencil,
  Plus,
  PoundSterling,
  Receipt,
} from 'lucide-react';
import type {
  ComplianceDocument,
  ContractorQuote,
  PurchaseOrderRecord,
} from '../../types';
import {
  PURCHASE_ORDER_STATUS_META,
  computeAssetSpendSummary,
  formatGbp,
  roundCurrency,
} from '../../services/jobCostingService';
import {
  QUOTE_STATUS_META,
  computeThreeWayCommercialVariance,
  evaluateQuoteValidity,
  isQuoteLockedForEdits,
} from '../../utils/commercialQuotes';
import type { PurchaseOrderPrefillContext } from './PurchaseOrderModal';
import type { QuoteEditorSeed } from './QuoteEditorDrawer';

interface EntityCostingPanelProps {
  title?: string;
  subtitle?: string;
  purchaseOrders: PurchaseOrderRecord[];
  quotes?: ContractorQuote[];
  documents: ComplianceDocument[];
  assetId?: string;
  assetCode?: string;
  building?: string;
  calloutId?: string;
  reactiveJobId?: string;
  contractorId?: string;
  contractorName?: string;
  prefill: PurchaseOrderPrefillContext;
  canEdit?: boolean;
  canApprove?: boolean;
  onCreatePo: (prefill: PurchaseOrderPrefillContext) => void;
  onEditPo: (po: PurchaseOrderRecord) => void;
  onDownloadPoPdf?: (po: PurchaseOrderRecord) => void;
  onApprovePo?: (po: PurchaseOrderRecord) => void;
  onCreateQuote?: (seed: QuoteEditorSeed) => void;
  onRequestContractorQuote?: () => void;
  onConvertQuoteToPo?: (quote: ContractorQuote) => void;
  onOpenCustomerCommercialView?: (scope: {
    title: string;
    quotes: ContractorQuote[];
    purchaseOrders: PurchaseOrderRecord[];
  }) => void;
}

const STATUS_BADGE_CLASSES: Record<string, string> = {
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  teal: 'bg-teal-50 text-teal-700 border-teal-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const EntityCostingPanel: React.FC<EntityCostingPanelProps> = ({
  title = 'Quotes, Purchase Orders & Job Costings',
  subtitle = 'Quotes, POs, 3-way invoice variance & Customer Commercial View',
  purchaseOrders,
  quotes = [],
  documents,
  assetId,
  assetCode,
  building,
  calloutId,
  reactiveJobId,
  contractorId,
  contractorName,
  prefill,
  canEdit = true,
  canApprove = false,
  onCreatePo,
  onEditPo,
  onDownloadPoPdf,
  onApprovePo,
  onCreateQuote,
  onRequestContractorQuote,
  onConvertQuoteToPo,
  onOpenCustomerCommercialView,
}) => {
  const docMap = useMemo(() => {
    const m = new Map<string, ComplianceDocument>();
    for (const d of documents) m.set(d.id, d);
    return m;
  }, [documents]);

  const assetTco = useMemo(() => {
    if (!assetId && !assetCode) return null;
    return computeAssetSpendSummary(purchaseOrders, assetId || '', assetCode);
  }, [purchaseOrders, assetId, assetCode]);

  const filteredPos = useMemo(() => {
    const normCode = (assetCode || '').trim().toLowerCase();
    const normContractor = (contractorName || '').trim().toLowerCase();
    const normBuilding = (building || '').trim().toLowerCase();
    return purchaseOrders
      .filter((po) => {
        if (calloutId) return po.calloutId === calloutId;
        if (reactiveJobId) return po.reactiveJobId === reactiveJobId;
        if (assetId || normCode) {
          return (
            (assetId && po.assetId === assetId) ||
            (assetId && po.additionalAssetIds?.includes(assetId)) ||
            (normCode && (po.assetCode || '').trim().toLowerCase() === normCode)
          );
        }
        if (contractorId || normContractor) {
          return (
            (contractorId && po.contractorId === contractorId) ||
            (normContractor && (po.contractorName || '').trim().toLowerCase() === normContractor)
          );
        }
        if (normBuilding) {
          return (po.building || '').trim().toLowerCase() === normBuilding;
        }
        return false;
      })
      .sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || ''));
  }, [
    purchaseOrders,
    assetId,
    assetCode,
    building,
    calloutId,
    reactiveJobId,
    contractorId,
    contractorName,
  ]);

  const filteredQuotes = useMemo(() => {
    const normCode = (assetCode || '').trim().toLowerCase();
    const normContractor = (contractorName || '').trim().toLowerCase();
    const normBuilding = (building || '').trim().toLowerCase();
    return quotes
      .filter((q) => {
        if (calloutId) return q.calloutId === calloutId;
        if (reactiveJobId) return q.reactiveJobId === reactiveJobId;
        if (assetId || normCode) {
          return (
            (assetId && q.assetId === assetId) ||
            (assetId && q.additionalAssetIds?.includes(assetId)) ||
            (normCode && (q.assetCode || '').trim().toLowerCase() === normCode)
          );
        }
        if (contractorId || normContractor) {
          return (
            (contractorId && q.contractorId === contractorId) ||
            (normContractor && (q.contractorName || '').trim().toLowerCase() === normContractor)
          );
        }
        if (normBuilding) {
          return (q.building || '').trim().toLowerCase() === normBuilding;
        }
        return false;
      })
      .sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
  }, [
    quotes,
    assetId,
    assetCode,
    building,
    calloutId,
    reactiveJobId,
    contractorId,
    contractorName,
  ]);

  const activeQuotes = useMemo(
    () => filteredQuotes.filter((q) => q.status !== 'superseded'),
    [filteredQuotes]
  );

  const totalEntitySpend = useMemo(() => {
    return roundCurrency(
      filteredPos
        .filter((po) => po.status !== 'cancelled' && po.status !== 'rejected')
        .reduce((sum, po) => {
          const val =
            (po.status === 'invoiced' || po.status === 'paid') &&
            typeof po.invoicedGrossAmount === 'number' &&
            po.invoicedGrossAmount > 0
              ? po.invoicedGrossAmount
              : po.grossAmount;
          return sum + val;
        }, 0)
    );
  }, [filteredPos]);

  const scopeLabel =
    assetCode
      ? `Asset ${assetCode}`
      : prefill.calloutRef
      ? `Call-Out ${prefill.calloutRef}`
      : prefill.reactiveJobRef
      ? `Reactive Job ${prefill.reactiveJobRef}`
      : contractorName || building || title;

  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white overflow-hidden">
      {/* Section Header */}
      <div className="px-4 py-3 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white border border-[#E5E7EB] flex items-center justify-center shrink-0">
            <PoundSterling className="w-4 h-4 text-[#111827]" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-[#111827] flex items-center gap-2">
              {title}
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-[#E5E7EB] text-[#6B7280]">
                {activeQuotes.length}Q · {filteredPos.length}PO
              </span>
            </h4>
            <p className="text-[11px] text-[#6B7280] truncate">{subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenCustomerCommercialView && (
            <button
              type="button"
              onClick={() =>
                onOpenCustomerCommercialView({
                  title: scopeLabel,
                  quotes: filteredQuotes,
                  purchaseOrders: filteredPos,
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-[#111827] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#6B7280]" />
              Customer View
            </button>
          )}
          {canEdit && onRequestContractorQuote && (
            <button
              type="button"
              onClick={onRequestContractorQuote}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-[#111827] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5 text-[#6B7280]" />
              Request Quote
            </button>
          )}
          {canEdit && onCreateQuote && (
            <button
              type="button"
              onClick={() =>
                onCreateQuote({
                  sourceType: prefill.sourceType,
                  title: prefill.title,
                  assetId: prefill.assetId || assetId,
                  assetCode: prefill.assetCode || assetCode,
                  building: prefill.building || building,
                  calloutId: prefill.calloutId || calloutId,
                  calloutRef: prefill.calloutRef,
                  reactiveJobId: prefill.reactiveJobId || reactiveJobId,
                  reactiveJobRef: prefill.reactiveJobRef,
                  contractorId: prefill.contractorId || contractorId,
                  contractorName: prefill.contractorName || contractorName,
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-[#111827] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Quote
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => onCreatePo(prefill)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-bold transition-colors shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Raise PO
            </button>
          )}
        </div>
      </div>

      {/* Asset Total Cost of Ownership (TCO) Strip */}
      {assetTco && (
        <div className="grid grid-cols-3 gap-2.5 p-3.5 bg-[#F8F9FA]/70 border-b border-[#E5E7EB]">
          <div className="rounded-lg bg-white border border-[#E5E7EB] px-3 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
              12-Month TCO
            </div>
            <div className="text-base font-extrabold font-mono text-[#111827] mt-0.5">
              {formatGbp(assetTco.last12MonthsSpendGross)}
            </div>
          </div>
          <div className="rounded-lg bg-white border border-[#E5E7EB] px-3 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
              Lifetime Spend
            </div>
            <div className="text-base font-extrabold font-mono text-[#111827] mt-0.5">
              {formatGbp(assetTco.lifetimeSpendGross)}
            </div>
          </div>
          <div className="rounded-lg bg-white border border-[#E5E7EB] px-3 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
              Open Committed
            </div>
            <div className="text-base font-extrabold font-mono text-[#111827] mt-0.5">
              {formatGbp(assetTco.openCommittedGross)}
            </div>
          </div>
        </div>
      )}

      {/* Non-Asset Compact Total Bar */}
      {!assetTco && filteredPos.length > 0 && (
        <div className="px-4 py-2 bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center justify-between text-xs">
          <span className="font-semibold text-[#6B7280]">Total Linked PO Spend (inc. VAT)</span>
          <span className="font-extrabold font-mono text-[#111827]">
            {formatGbp(totalEntitySpend)}
          </span>
        </div>
      )}

      {/* Linked Contractor Quotes */}
      {activeQuotes.length > 0 && (
        <div className="border-b border-[#E5E7EB] bg-white">
          <div className="px-4 py-2 bg-[#F8F9FA] border-b border-[#E5E7EB] text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
            Linked Contractor Quotes ({activeQuotes.length})
          </div>
          <div className="divide-y divide-[#E5E7EB]">
            {activeQuotes.map((quote) => {
              const st = QUOTE_STATUS_META[quote.status];
              const validity = evaluateQuoteValidity(quote.validUntil);
              const canConvert =
                canApprove &&
                onConvertQuoteToPo &&
                quote.status !== 'converted_to_po' &&
                (!isQuoteLockedForEdits(quote) || quote.status === 'approved');
              return (
                <div
                  key={quote.id}
                  className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-[#111827]">
                        {quote.quoteNumber} v{quote.version}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                          st.tone === 'amber'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : st.tone === 'rose'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-[#F3F4F6] text-[#111827] border-[#E5E7EB]'
                        }`}
                      >
                        {st.label}
                      </span>
                      {quote.linkedPoNumber && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[#6B7280] border border-[#E5E7EB]">
                          → {quote.linkedPoNumber}
                        </span>
                      )}
                      {(validity.status === 'expired' || validity.status === 'expiring_soon') && (
                        <span
                          className={`text-[10px] font-semibold ${
                            validity.status === 'expired' ? 'text-rose-700' : 'text-amber-700'
                          }`}
                        >
                          {validity.label}
                        </span>
                      )}
                    </div>
                    <div className="text-[#111827] font-medium truncate">{quote.title}</div>
                    <div className="text-[11px] text-[#6B7280]">
                      {quote.contractorName} · {quote.lineItems.length} line items
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="font-extrabold font-mono text-[#111827]">
                        {formatGbp(quote.grossAmount)}
                      </div>
                      <div className="text-[10px] text-[#6B7280]">
                        Valid {quote.validUntil}
                      </div>
                    </div>
                    {canConvert && (
                      <button
                        type="button"
                        onClick={() => onConvertQuoteToPo?.(quote)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#111827] hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Convert to PO
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Linked PO List */}
      {filteredPos.length === 0 ? (
        <div className="px-4 py-6 text-center">
          <Receipt className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
          <p className="text-xs font-semibold text-[#6B7280]">
            No purchase orders logged for this record yet.
          </p>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            Request a contractor quote, convert an accepted quote to a PO, or raise a PO directly.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E5E7EB]">
          {filteredPos.map((po) => {
            const meta = PURCHASE_ORDER_STATUS_META[po.status];
            const threeWay = computeThreeWayCommercialVariance({
              quotedGross: po.quotedAmount,
              poGross: po.grossAmount,
              invoicedGross: po.invoicedGrossAmount,
            });
            const attachedDocs = [
              { label: 'PO PDF', doc: po.poDocumentId ? docMap.get(po.poDocumentId) : undefined },
              { label: 'Quote', doc: po.quoteDocumentId ? docMap.get(po.quoteDocumentId) : undefined },
              { label: 'Invoice', doc: po.invoiceDocumentId ? docMap.get(po.invoiceDocumentId) : undefined },
            ].filter((x) => Boolean(x.doc));

            return (
              <div
                key={po.id}
                className="px-4 py-3 hover:bg-[#F8F9FA] transition-colors flex flex-col gap-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-mono font-bold text-[#111827]">
                        {po.poNumber}
                      </span>
                      {po.quoteNumber && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[#6B7280] border border-[#E5E7EB]">
                          from {po.quoteNumber} v{po.quoteVersion || 1}
                        </span>
                      )}
                      {po.isExternalPo && po.externalPoReference && (
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                          Ext: {po.externalPoReference}
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          STATUS_BADGE_CLASSES[meta.tone] || STATUS_BADGE_CLASSES.slate
                        }`}
                      >
                        {meta.label}
                      </span>
                      {(threeWay.severity === 'warning' || threeWay.severity === 'critical') && (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            threeWay.severity === 'critical'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          <AlertTriangle className="w-3 h-3" />
                          {threeWay.summaryLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[#111827] mt-1">{po.title}</p>
                    <p className="text-[11px] text-[#6B7280]">
                      {po.contractorName}
                      {po.costCodeLabel ? ` · ${po.costCodeLabel}` : ''}
                      {po.requestedAt ? ` · ${po.requestedAt.slice(0, 10)}` : ''}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold font-mono text-[#111827]">
                      {formatGbp(po.grossAmount)}
                    </div>
                    <div className="text-[10px] text-[#6B7280] space-x-1.5 font-mono">
                      {typeof po.quotedAmount === 'number' && (
                        <span>Q: {formatGbp(po.quotedAmount)}</span>
                      )}
                      {typeof po.invoicedGrossAmount === 'number' && po.invoicedGrossAmount > 0 && (
                        <span className="font-bold text-[#111827]">
                          Inv: {formatGbp(po.invoicedGrossAmount)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Attached Docs + Quick Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {attachedDocs.map(({ label, doc }) =>
                      doc ? (
                        <a
                          key={doc.id}
                          href={doc.downloadUrl || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB] hover:bg-slate-200 transition-colors"
                          title={doc.fileName}
                        >
                          <FileText className="w-3 h-3" />
                          {label}
                          <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                        </a>
                      ) : null
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canApprove && po.status === 'pending_approval' && onApprovePo && (
                      <button
                        type="button"
                        onClick={() => onApprovePo(po)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Approve
                      </button>
                    )}
                    {onDownloadPoPdf && (
                      <button
                        type="button"
                        onClick={() => onDownloadPoPdf(po)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] text-[#111827] text-[11px] font-semibold transition-colors cursor-pointer"
                        title="Download branded Purchase Order PDF"
                      >
                        <Download className="w-3 h-3" />
                        PDF
                      </button>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onEditPo(po)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] text-[#111827] text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Manage
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
