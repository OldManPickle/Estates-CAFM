import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  Loader2,
  Lock,
  MessageSquareWarning,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  CommercialVisibilitySettings,
  ContractorQuote,
  PurchaseOrderRecord,
} from '../../types';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import {
  QUOTE_STATUS_META,
  computeThreeWayCommercialVariance,
  evaluateQuoteValidity,
  formatMoneyGbp,
  projectQuoteForCustomerView,
} from '../../utils/commercialQuotes';
import { PURCHASE_ORDER_STATUS_META } from '../../services/jobCostingService';
import { triggerCommercialCsvDownload } from '../../services/quotesService';

export interface CustomerCommercialPanelProps {
  companyName: string;
  scopeTitle: string;
  quotes: ContractorQuote[];
  purchaseOrders: PurchaseOrderRecord[];
  visibilitySettings: CommercialVisibilitySettings;
  canConfigureVisibility: boolean;
  canConvertToPo?: boolean;
  onUpdateVisibilitySettings: (
    next: CommercialVisibilitySettings
  ) => Promise<void> | void;
  onCustomerApproveQuote: (
    quote: ContractorQuote,
    notes?: string
  ) => Promise<void> | void;
  onCustomerRequestRevision: (
    quote: ContractorQuote,
    reason: string
  ) => Promise<void> | void;
  onConvertQuoteToPo?: (quote: ContractorQuote) => Promise<void> | void;
  onOpenPo?: (po: PurchaseOrderRecord) => void;
}

export const CustomerCommercialPanel: React.FC<CustomerCommercialPanelProps> = ({
  companyName,
  scopeTitle,
  quotes,
  purchaseOrders,
  visibilitySettings,
  canConfigureVisibility,
  canConvertToPo = false,
  onUpdateVisibilitySettings,
  onCustomerApproveQuote,
  onCustomerRequestRevision,
  onConvertQuoteToPo,
  onOpenPo,
}) => {
  const [showControls, setShowControls] = useState(false);
  const [revisingQuoteId, setRevisingQuoteId] = useState<string | null>(null);
  const [revisionReason, setRevisionReason] = useState('');
  const [approvalNotesById, setApprovalNotesById] = useState<Record<string, string>>({});
  const [exportingPdf, setExportingPdf] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Exclude superseded quotes from main customer review cards unless user expands history
  const [showSuperseded, setShowSuperseded] = useState(false);

  const visibleQuotes = useMemo(() => {
    const filtered = showSuperseded
      ? quotes
      : quotes.filter((q) => q.status !== 'superseded');
    return [...filtered].sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
  }, [quotes, showSuperseded]);

  const supersededCount = useMemo(
    () => quotes.filter((q) => q.status === 'superseded').length,
    [quotes]
  );

  const summary = useMemo(() => {
    let awaitingDecisionCount = 0;
    let totalQuotedClient = 0;
    let totalPoValue = 0;
    let totalInvoicedValue = 0;
    let varianceAlertCount = 0;

    for (const q of visibleQuotes) {
      if (q.status === 'submitted' || q.status === 'revision_requested') {
        awaitingDecisionCount += 1;
      }
      if (q.status !== 'rejected' && q.status !== 'superseded') {
        const proj = projectQuoteForCustomerView(q, visibilitySettings);
        totalQuotedClient += proj.displayGross;
      }
    }

    for (const po of purchaseOrders) {
      if (po.status === 'draft' || po.status === 'cancelled' || po.status === 'rejected') continue;
      const isClientOnlyMode =
        !visibilitySettings.showSupplierCostVsClientTotal &&
        typeof po.clientGrossAmount === 'number' &&
        po.clientGrossAmount > 0;
      const markupRatio =
        isClientOnlyMode && po.grossAmount > 0 ? po.clientGrossAmount! / po.grossAmount : 1;
      const poDisplay = isClientOnlyMode ? po.clientGrossAmount! : po.grossAmount;
      totalPoValue += poDisplay;
      if (typeof po.invoicedGrossAmount === 'number' && po.invoicedGrossAmount > 0) {
        totalInvoicedValue += Math.round(po.invoicedGrossAmount * markupRatio * 100) / 100;
      }
      const v = computeThreeWayCommercialVariance({
        quotedGross: po.quotedAmount,
        poGross: po.grossAmount,
        invoicedGross: po.invoicedGrossAmount,
      });
      if (v.severity === 'warning' || v.severity === 'critical') {
        varianceAlertCount += 1;
      }
    }

    return {
      awaitingDecisionCount,
      totalQuotedClient,
      totalPoValue,
      totalInvoicedValue,
      varianceAlertCount,
    };
  }, [visibleQuotes, purchaseOrders, visibilitySettings]);

  const handleToggle = (
    key: keyof Pick<
      CommercialVisibilitySettings,
      | 'showInternalNotesToCustomer'
      | 'showLabourRateBreakdown'
      | 'showSupplierCostVsClientTotal'
      | 'allowCustomerApproveQuotes'
      | 'allowCustomerRequestRevision'
    >
  ) => {
    void onUpdateVisibilitySettings({
      ...visibilitySettings,
      [key]: !visibilitySettings[key],
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const { exportCustomerCommercialPdf } = await import('../../utils/commercialPdfExport');
      exportCustomerCommercialPdf({
        companyName,
        scopeTitle,
        quotes: visibleQuotes,
        purchaseOrders,
        settings: visibilitySettings,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportCsv = () => {
    triggerCommercialCsvDownload({
      quotes: visibleQuotes,
      purchaseOrders,
      settings: visibilitySettings,
      fileNamePrefix: scopeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 32) || 'commercial',
    });
  };

  return (
    <div className="space-y-5">
      {/* Top Action & Visibility Policy Bar */}
      <div className="rounded-xl bg-white border border-[#E5E7EB] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#111827]">
              Customer Commercial View — {scopeTitle}
            </h3>
            <span className="text-[11px] px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB] font-medium">
              {visibilitySettings.showSupplierCostVsClientTotal
                ? 'Supplier + Client Totals'
                : 'Client Totals Only'}
            </span>
            {!visibilitySettings.showLabourRateBreakdown && (
              <span className="text-[11px] px-2 py-0.5 rounded bg-[#F3F4F6] text-[#6B7280] border border-[#E5E7EB]">
                Labour Rates Masked
              </span>
            )}
            {!visibilitySettings.showInternalNotesToCustomer && (
              <span className="text-[11px] px-2 py-0.5 rounded bg-[#F3F4F6] text-[#6B7280] border border-[#E5E7EB]">
                Internal Notes Hidden
              </span>
            )}
          </div>
          <p className="text-xs text-[#6B7280]">
            Review quotes, approve or request revisions with full audit logging, and track Quoted vs. PO vs. Invoiced variance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canConfigureVisibility && (
            <button
              type="button"
              onClick={() => setShowControls((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                showControls
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F8F9FA]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Visibility Controls
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] text-xs font-semibold text-[#111827] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#6B7280]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {exportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5" />
            )}
            Export PDF
          </button>
        </div>
      </div>

      {/* Admin Visibility Controls Drawer/Panel */}
      {canConfigureVisibility && showControls && (
        <div className="rounded-xl bg-white border border-[#E5E7EB] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[#111827]">
                Tenant Customer Visibility Policy (Saved Per Organisation)
              </div>
              <div className="text-[11px] text-[#6B7280]">
                Controls apply immediately to Customer View cards, CSV exports, and PDF commercial packs.
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <label className="text-[#6B7280] font-semibold">Default Markup %</label>
              <input
                type="number"
                min="0"
                max="200"
                step="1"
                value={visibilitySettings.defaultClientMarkupPct}
                onChange={(e) =>
                  void onUpdateVisibilitySettings({
                    ...visibilitySettings,
                    defaultClientMarkupPct: Math.max(0, Math.min(200, Number(e.target.value) || 0)),
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="w-16 px-2 py-1 text-xs font-mono border border-[#E5E7EB] rounded-md bg-[#F8F9FA]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {[
              {
                key: 'showInternalNotesToCustomer' as const,
                label: 'Show Internal Commercial Notes',
                desc: 'Reveal internal negotiation & margin notes',
              },
              {
                key: 'showLabourRateBreakdown' as const,
                label: 'Show Labour Rate Breakdown',
                desc: 'Show hourly labour qty × rate vs. consolidated line total',
              },
              {
                key: 'showSupplierCostVsClientTotal' as const,
                label: 'Show Supplier Cost vs. Client Total',
                desc: 'Expose underlying supplier cost & margin alongside client total',
              },
              {
                key: 'allowCustomerApproveQuotes' as const,
                label: 'Allow Customer Quote Approval',
                desc: 'Enable 1-click Approve button with audit logging',
              },
              {
                key: 'allowCustomerRequestRevision' as const,
                label: 'Allow Revision Requests',
                desc: 'Enable Request Revision feedback workflow',
              },
            ].map((item) => {
              const active = visibilitySettings[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleToggle(item.key)}
                  className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F8F9FA] border-[#111827]'
                      : 'bg-white border-[#E5E7EB] hover:bg-[#F8F9FA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#111827]">{item.label}</span>
                    {active ? (
                      <Eye className="w-3.5 h-3.5 text-[#111827] shrink-0" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-[#6B7280] mt-1">{item.desc}</p>
                  <div className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-[#111827]">
                    {active ? 'Visible / Enabled' : 'Hidden / Restricted'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4-Card Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white border border-[#E5E7EB] p-3.5">
          <div className="text-[11px] font-semibold text-[#6B7280]">Quotes Awaiting Decision</div>
          <div className="text-xl font-extrabold text-[#111827] mt-1">
            {summary.awaitingDecisionCount}
          </div>
          <div className="text-[11px] text-[#6B7280] mt-0.5">
            {visibleQuotes.length} active {visibleQuotes.length === 1 ? 'quote' : 'quotes'}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-[#E5E7EB] p-3.5">
          <div className="text-[11px] font-semibold text-[#6B7280]">Quoted Value</div>
          <div className="text-xl font-extrabold font-mono text-[#111827] mt-1">
            {formatMoneyGbp(summary.totalQuotedClient)}
          </div>
          <div className="text-[11px] text-[#6B7280] mt-0.5">
            {visibilitySettings.showSupplierCostVsClientTotal ? 'Client-facing gross' : 'Client total inc. VAT'}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-[#E5E7EB] p-3.5">
          <div className="text-[11px] font-semibold text-[#6B7280]">Committed PO Value</div>
          <div className="text-xl font-extrabold font-mono text-[#111827] mt-1">
            {formatMoneyGbp(summary.totalPoValue)}
          </div>
          <div className="text-[11px] text-[#6B7280] mt-0.5">
            {purchaseOrders.length} linked {purchaseOrders.length === 1 ? 'PO' : 'POs'}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-[#E5E7EB] p-3.5">
          <div className="text-[11px] font-semibold text-[#6B7280]">Invoiced &amp; Variance</div>
          <div className="text-xl font-extrabold font-mono text-[#111827] mt-1">
            {formatMoneyGbp(summary.totalInvoicedValue)}
          </div>
          <div
            className={`text-[11px] mt-0.5 font-semibold ${
              summary.varianceAlertCount > 0 ? 'text-amber-700' : 'text-[#6B7280]'
            }`}
          >
            {summary.varianceAlertCount > 0
              ? `${summary.varianceAlertCount} PO variance alert${summary.varianceAlertCount === 1 ? '' : 's'}`
              : 'All invoices within PO'}
          </div>
        </div>
      </div>

      {/* Quotes Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
            Contractor Quotes ({visibleQuotes.length})
          </h4>
          {supersededCount > 0 && (
            <button
              type="button"
              onClick={() => setShowSuperseded((p) => !p)}
              className="text-xs font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              {showSuperseded
                ? 'Hide superseded revisions'
                : `Show ${supersededCount} superseded revision${supersededCount === 1 ? '' : 's'}`}
            </button>
          )}
        </div>

        {visibleQuotes.length === 0 ? (
          <div className="rounded-xl bg-white border border-[#E5E7EB] p-8 text-center text-xs text-[#6B7280]">
            No contractor quotes are linked to this scope yet.
          </div>
        ) : (
          <div className="space-y-3">
            {visibleQuotes.map((quote) => {
              const projected = projectQuoteForCustomerView(quote, visibilitySettings);
              const validity = evaluateQuoteValidity(quote.validUntil);
              const statusMeta = QUOTE_STATUS_META[quote.status];
              const canDecide =
                quote.status === 'submitted' || quote.status === 'revision_requested';
              const isRevising = revisingQuoteId === quote.id;
              const busy = actionBusyId === quote.id;

              return (
                <div
                  key={quote.id}
                  className="rounded-xl bg-white border border-[#E5E7EB] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                          {quote.quoteNumber} v{quote.version}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                            statusMeta.tone === 'amber'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : statusMeta.tone === 'rose'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-[#F3F4F6] text-[#111827] border-[#E5E7EB]'
                          }`}
                        >
                          {statusMeta.label}
                        </span>
                        {quote.linkedPoNumber && (
                          <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                            PO: {quote.linkedPoNumber}
                          </span>
                        )}
                        {quote.lockedAt && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#6B7280]">
                            <Lock className="w-3 h-3" />
                            Locked
                          </span>
                        )}
                      </div>
                      <h5 className="text-sm font-bold text-[#111827]">{quote.title}</h5>
                      <div className="text-xs text-[#6B7280] flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#111827]">{quote.contractorName}</span>
                        {quote.assetCode && <span>· Asset {quote.assetCode}</span>}
                        {quote.building && <span>· {quote.building}</span>}
                        <span
                          className={
                            validity.status === 'expired'
                              ? 'text-rose-700 font-semibold'
                              : validity.status === 'expiring_soon'
                              ? 'text-amber-700 font-semibold'
                              : ''
                          }
                        >
                          · Valid until {quote.validUntil} ({validity.label})
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-lg font-extrabold font-mono text-[#111827]">
                        {formatMoneyGbp(projected.displayGross)}
                      </div>
                      <div className="text-[11px] text-[#6B7280]">
                        Net {formatMoneyGbp(projected.displayNet)} + VAT{' '}
                        {formatMoneyGbp(projected.displayVat)}
                        {quote.retentionPercent ? ` (−${quote.retentionPercent}% ret.)` : ''}
                      </div>
                      {projected.supplierGross !== null && (
                        <div className="text-[11px] font-mono text-[#6B7280] mt-0.5">
                          Supplier cost: {formatMoneyGbp(projected.supplierGross)} (Margin{' '}
                          {formatMoneyGbp(projected.marginAmount || 0)})
                        </div>
                      )}
                    </div>
                  </div>

                  {quote.scopeSummary && (
                    <p className="text-xs text-[#6B7280] leading-relaxed">{quote.scopeSummary}</p>
                  )}

                  {/* Line Items Table (strictly filtered by visibility policy) */}
                  <div className="rounded-lg border border-[#E5E7EB] overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[#6B7280]">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Line Item</th>
                          <th className="px-3 py-2 font-semibold">Category</th>
                          <th className="px-3 py-2 font-semibold text-right">Qty / Rate</th>
                          <th className="px-3 py-2 font-semibold text-right">Net Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {projected.visibleLineItems.map((line) => (
                          <tr key={line.id}>
                            <td className="px-3 py-2 text-[#111827] font-medium">
                              {line.description}
                              {line.consumableId && (
                                <span className="ml-1.5 text-[10px] font-mono text-[#6B7280]">
                                  [{line.consumableId}]
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-[#6B7280] capitalize">
                              {line.category.replace('_', ' ')}
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-[#6B7280]">
                              {line.quantity === null || line.unitPrice === null
                                ? 'Consolidated'
                                : `${line.quantity} × ${formatMoneyGbp(line.unitPrice)}`}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-semibold text-[#111827]">
                              {formatMoneyGbp(line.lineTotalExVat)}
                              <span className="ml-1 text-[10px] text-[#6B7280]">
                                ({line.vatRate}% VAT)
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Internal notes only shown when visibility toggle is enabled */}
                  {projected.visibleInternalNotes && (
                    <div className="rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] px-3 py-2 text-xs text-[#6B7280]">
                      <span className="font-semibold text-[#111827]">Internal Note: </span>
                      {projected.visibleInternalNotes}
                    </div>
                  )}

                  {quote.revisionRequestReason && (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                      <span className="font-bold">Revision Requested: </span>
                      {quote.revisionRequestReason}
                    </div>
                  )}

                  {quote.customerDecisionBy && quote.status === 'approved' && (
                    <div className="text-xs text-[#6B7280] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Approved by <strong className="text-[#111827]">{quote.customerDecisionBy}</strong>
                      {quote.customerDecisionAt ? ` on ${quote.customerDecisionAt.slice(0, 10)}` : ''}
                      {quote.customerDecisionNotes ? ` — "${quote.customerDecisionNotes}"` : ''}
                    </div>
                  )}

                  {/* Customer Decision Actions */}
                  <div className="pt-2 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6B7280]">
                      {quote.attachmentFileName && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111827]">
                          <FileText className="w-3 h-3" />
                          {quote.attachmentFileName}
                        </span>
                      )}
                      {quote.ramsFileName && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111827]">
                          RAMS: {quote.ramsFileName}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canDecide && visibilitySettings.allowCustomerApproveQuotes && (
                        <>
                          <input
                            type="text"
                            value={approvalNotesById[quote.id] || ''}
                            onChange={(e) =>
                              setApprovalNotesById((prev) => ({
                                ...prev,
                                [quote.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional approval note..."
                            className="px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-[#F8F9FA] w-44"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setActionBusyId(quote.id);
                              try {
                                await onCustomerApproveQuote(quote, approvalNotesById[quote.id]);
                              } finally {
                                setActionBusyId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve Quote
                          </button>
                        </>
                      )}

                      {canDecide && visibilitySettings.allowCustomerRequestRevision && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setRevisingQuoteId(isRevising ? null : quote.id);
                            setRevisionReason('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] text-xs font-semibold text-[#111827] cursor-pointer"
                        >
                          <MessageSquareWarning className="w-3.5 h-3.5 text-amber-600" />
                          Request Revision
                        </button>
                      )}

                      {quote.status === 'approved' && canConvertToPo && onConvertQuoteToPo && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setActionBusyId(quote.id);
                            try {
                              await onConvertQuoteToPo(quote);
                            } finally {
                              setActionBusyId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          <span>Convert to PO</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isRevising && (
                    <div className="pt-2 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={revisionReason}
                        onChange={(e) => setRevisionReason(e.target.value)}
                        placeholder="Specify requested pricing/scope revision (logged to audit trail)..."
                        className="flex-1 min-w-[220px] px-3 py-1.5 text-xs border border-amber-300 rounded-lg bg-white"
                      />
                      <button
                        type="button"
                        disabled={!revisionReason.trim() || busy}
                        onClick={async () => {
                          setActionBusyId(quote.id);
                          try {
                            await onCustomerRequestRevision(quote, revisionReason.trim());
                            setRevisingQuoteId(null);
                            setRevisionReason('');
                          } finally {
                            setActionBusyId(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        Send Revision Request
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Linked Purchase Orders & 3-Way Commercial Variance */}
      <section className="space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
          Purchase Orders &amp; Quoted vs. PO vs. Invoiced Variance ({purchaseOrders.length})
        </h4>
        {purchaseOrders.length === 0 ? (
          <div className="rounded-xl bg-white border border-[#E5E7EB] p-6 text-center text-xs text-[#6B7280]">
            No Purchase Orders linked to this scope yet.
          </div>
        ) : (
          <div className="rounded-xl bg-white border border-[#E5E7EB] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[#6B7280]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">PO Ref &amp; Scope</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Quoted</th>
                    <th className="px-4 py-2.5 font-semibold text-right">PO Value</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Invoiced</th>
                    <th className="px-4 py-2.5 font-semibold text-right">3-Way Variance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {purchaseOrders.map((po) => {
                    const poGross =
                      !visibilitySettings.showSupplierCostVsClientTotal &&
                      typeof po.clientGrossAmount === 'number'
                        ? po.clientGrossAmount
                        : po.grossAmount;
                    const v = computeThreeWayCommercialVariance({
                      quotedGross: po.quotedAmount,
                      poGross,
                      invoicedGross: po.invoicedGrossAmount,
                    });
                    const st = PURCHASE_ORDER_STATUS_META[po.status];
                    return (
                      <tr
                        key={po.id}
                        onClick={() => onOpenPo?.(po)}
                        className={onOpenPo ? 'hover:bg-[#F8F9FA] cursor-pointer' : ''}
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-[#111827]">{po.poNumber}</span>
                            {po.quoteNumber && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[#6B7280] border border-[#E5E7EB]">
                                from {po.quoteNumber} v{po.quoteVersion || 1}
                              </span>
                            )}
                          </div>
                          <div className="text-[#111827] font-medium truncate max-w-xs">
                            {po.title}
                          </div>
                          <div className="text-[11px] text-[#6B7280]">{po.contractorName}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                            {st?.label || po.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[#6B7280]">
                          {v.quotedGross !== null ? formatMoneyGbp(v.quotedGross) : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#111827]">
                          {formatMoneyGbp(poGross)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[#111827]">
                          {v.invoicedGross !== null ? formatMoneyGbp(v.invoicedGross) : 'Pending'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded border ${
                              v.severity === 'critical'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : v.severity === 'warning'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-[#F3F4F6] text-[#111827] border-[#E5E7EB]'
                            }`}
                          >
                            {(v.severity === 'critical' || v.severity === 'warning') && (
                              <AlertTriangle className="w-3 h-3" />
                            )}
                            {v.summaryLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

interface CustomerCommercialDrawerProps extends CustomerCommercialPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CustomerCommercialDrawer: React.FC<CustomerCommercialDrawerProps> = ({
  isOpen,
  onClose,
  ...panelProps
}) => {
  if (!isOpen) return null;
  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      zIndexClass="z-[72]"
      ariaLabel={`Customer Commercial View — ${panelProps.scopeTitle}`}
    >
      <div className="flex flex-col h-full bg-[#F8F9FA]">
        <div className="bg-white border-b border-[#E5E7EB] px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#111827] truncate">
              Customer Commercial View
            </h2>
            <p className="text-xs text-[#6B7280] truncate">{panelProps.scopeTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <CustomerCommercialPanel {...panelProps} />
        </div>
      </div>
    </SlideOverDrawer>
  );
};
