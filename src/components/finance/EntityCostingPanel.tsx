import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  PoundSterling,
  Receipt,
} from 'lucide-react';
import type { ComplianceDocument, PurchaseOrderRecord } from '../../types';
import {
  PURCHASE_ORDER_STATUS_META,
  computeAssetSpendSummary,
  computeInvoiceVariance,
  formatGbp,
  roundCurrency,
} from '../../services/jobCostingService';
import type { PurchaseOrderPrefillContext } from './PurchaseOrderModal';

interface EntityCostingPanelProps {
  title?: string;
  subtitle?: string;
  purchaseOrders: PurchaseOrderRecord[];
  documents: ComplianceDocument[];
  assetId?: string;
  assetCode?: string;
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
  title = 'Purchase Orders & Job Costings',
  subtitle = 'POs, contractor quotes, final invoices & uploaded cost documents',
  purchaseOrders,
  documents,
  assetId,
  assetCode,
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
    return purchaseOrders
      .filter((po) => {
        if (calloutId) return po.calloutId === calloutId;
        if (reactiveJobId) return po.reactiveJobId === reactiveJobId;
        if (assetId || normCode) {
          return (
            (assetId && po.assetId === assetId) ||
            (normCode && (po.assetCode || '').trim().toLowerCase() === normCode)
          );
        }
        if (contractorId || normContractor) {
          return (
            (contractorId && po.contractorId === contractorId) ||
            (normContractor && (po.contractorName || '').trim().toLowerCase() === normContractor)
          );
        }
        return false;
      })
      .sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || ''));
  }, [purchaseOrders, assetId, assetCode, calloutId, reactiveJobId, contractorId, contractorName]);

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

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Section Header */}
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
            <PoundSterling className="w-4 h-4 text-teal-700" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              {title}
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                {filteredPos.length}
              </span>
            </h4>
            <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>
          </div>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => onCreatePo(prefill)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 text-teal-300" />
            Add PO / Upload Costing
          </button>
        )}
      </div>

      {/* Asset Total Cost of Ownership (TCO) Strip */}
      {assetTco && (
        <div className="grid grid-cols-3 gap-2.5 p-3.5 bg-slate-50/50 border-b border-slate-100">
          <div className="rounded-lg bg-white border border-slate-200 px-3 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              12-Month TCO
            </div>
            <div className="text-base font-extrabold text-slate-900 mt-0.5">
              {formatGbp(assetTco.last12MonthsSpendGross)}
            </div>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 px-3 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Lifetime Spend
            </div>
            <div className="text-base font-extrabold text-teal-700 mt-0.5">
              {formatGbp(assetTco.lifetimeSpendGross)}
            </div>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 px-3 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Open Committed
            </div>
            <div className="text-base font-extrabold text-blue-700 mt-0.5">
              {formatGbp(assetTco.openCommittedGross)}
            </div>
          </div>
        </div>
      )}

      {/* Non-Asset Compact Total Bar */}
      {!assetTco && filteredPos.length > 0 && (
        <div className="px-4 py-2 bg-teal-50/40 border-b border-slate-100 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-600">Total Linked Spend (inc. VAT)</span>
          <span className="font-extrabold text-slate-900">{formatGbp(totalEntitySpend)}</span>
        </div>
      )}

      {/* Linked PO List */}
      {filteredPos.length === 0 ? (
        <div className="px-4 py-6 text-center">
          <Receipt className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
          <p className="text-xs font-semibold text-slate-600">
            No purchase orders or contractor costings logged yet.
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Raise an in-app PO or upload a Finance PO, contractor quote, or invoice PDF.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {filteredPos.map((po) => {
            const meta = PURCHASE_ORDER_STATUS_META[po.status];
            const variance = computeInvoiceVariance(po);
            const attachedDocs = [
              { label: 'PO PDF', doc: po.poDocumentId ? docMap.get(po.poDocumentId) : undefined },
              { label: 'Quote', doc: po.quoteDocumentId ? docMap.get(po.quoteDocumentId) : undefined },
              { label: 'Invoice', doc: po.invoiceDocumentId ? docMap.get(po.invoiceDocumentId) : undefined },
            ].filter((x) => Boolean(x.doc));

            return (
              <div
                key={po.id}
                className="px-4 py-3 hover:bg-slate-50/70 transition-colors flex flex-col gap-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-mono font-bold text-slate-900">
                        {po.poNumber}
                      </span>
                      {po.isExternalPo && po.externalPoReference && (
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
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
                      {variance.hasInvoice &&
                        (variance.status === 'over_warning' ||
                          variance.status === 'over_critical') && (
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              variance.status === 'over_critical'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            <AlertTriangle className="w-3 h-3" />+
                            {formatGbp(variance.varianceAmount)} ({variance.variancePct}%)
                          </span>
                        )}
                    </div>
                    <p className="text-xs font-semibold text-slate-800 mt-1">{po.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {po.contractorName}
                      {po.costCodeLabel ? ` · ${po.costCodeLabel}` : ''}
                      {po.requestedAt ? ` · ${po.requestedAt.slice(0, 10)}` : ''}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-slate-900">
                      {formatGbp(po.grossAmount)}
                    </div>
                    {typeof po.invoicedGrossAmount === 'number' && po.invoicedGrossAmount > 0 && (
                      <div className="text-[11px] font-semibold text-slate-500">
                        Invoiced: {formatGbp(po.invoicedGrossAmount)}
                      </div>
                    )}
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
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 transition-colors"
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
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Approve
                      </button>
                    )}
                    {onDownloadPoPdf && (
                      <button
                        type="button"
                        onClick={() => onDownloadPoPdf(po)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold transition-colors"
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
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold transition-colors"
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
