import React, { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FileCheck2,
  Scale,
  X,
} from 'lucide-react';
import type { ContractorQuote } from '../../types';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import {
  QUOTE_STATUS_META,
  buildQuoteComparisonMatrix,
  evaluateQuoteValidity,
  formatMoneyGbp,
  isQuoteLockedForEdits,
} from '../../utils/commercialQuotes';

interface QuoteComparisonDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  rfqGroupId: string;
  quotes: ContractorQuote[];
  canAwardAndConvert: boolean;
  onConvertQuoteToPo: (quote: ContractorQuote) => Promise<void> | void;
}

export const QuoteComparisonDrawer: React.FC<QuoteComparisonDrawerProps> = ({
  isOpen,
  onClose,
  rfqGroupId,
  quotes,
  canAwardAndConvert,
  onConvertQuoteToPo,
}) => {
  const matrix = useMemo(() => buildQuoteComparisonMatrix(quotes), [quotes]);

  if (!isOpen) return null;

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
        <div className="bg-white border-b border-[#E5E7EB] px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4 text-[#111827]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#111827] truncate">
                  Multi-Bid Quote Comparison
                </h2>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                  {rfqGroupId}
                </span>
              </div>
              <p className="text-xs text-[#6B7280] truncate">
                Latest revision per contractor · Awarding one bid snapshots the quote to a PO and locks competing bids
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {matrix.length === 0 ? (
            <div className="rounded-xl bg-white border border-[#E5E7EB] p-8 text-center text-xs text-[#6B7280]">
              No active bids found for RFQ group <span className="font-mono font-semibold">{rfqGroupId}</span>.
            </div>
          ) : (
            <>
              {/* Comparison Matrix Table */}
              <div className="rounded-xl bg-white border border-[#E5E7EB] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB]">
                        <th className="px-4 py-3 font-semibold text-[#6B7280] w-40">Metric</th>
                        {matrix.map((col) => (
                          <th
                            key={col.quote.id}
                            className="px-4 py-3 border-l border-[#E5E7EB] align-top min-w-[210px]"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#111827] text-sm">
                                  {col.quote.contractorName}
                                </span>
                                {col.isLowestGross && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB] shrink-0">
                                    <Award className="w-3 h-3" />
                                    Lowest Bid
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-normal text-[#6B7280]">
                                <span className="font-mono font-semibold text-[#111827]">
                                  {col.quote.quoteNumber} v{col.quote.version}
                                </span>
                                <span>·</span>
                                <span>{QUOTE_STATUS_META[col.quote.status]?.label}</span>
                              </div>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">Total Quoted (Gross)</td>
                        {matrix.map((col) => (
                          <td
                            key={col.quote.id}
                            className="px-4 py-2.5 border-l border-[#E5E7EB]"
                          >
                            <div className="text-base font-extrabold font-mono text-[#111827]">
                              {formatMoneyGbp(col.totals.grossAmount)}
                            </div>
                            <div className="text-[11px] text-[#6B7280]">
                              {col.isLowestGross
                                ? 'Baseline lowest bid'
                                : `+${formatMoneyGbp(col.deltaFromLowestGbp)} (+${col.deltaFromLowestPct}%) vs lowest`}
                            </div>
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">Labour</td>
                        {matrix.map((col) => (
                          <td key={col.quote.id} className="px-4 py-2.5 border-l border-[#E5E7EB] font-mono text-[#111827]">
                            {formatMoneyGbp(col.totals.byCategory.labour)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">Parts &amp; Materials</td>
                        {matrix.map((col) => (
                          <td key={col.quote.id} className="px-4 py-2.5 border-l border-[#E5E7EB] font-mono text-[#111827]">
                            {formatMoneyGbp(col.totals.byCategory.parts)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">Call-Out / Attendance</td>
                        {matrix.map((col) => (
                          <td key={col.quote.id} className="px-4 py-2.5 border-l border-[#E5E7EB] font-mono text-[#111827]">
                            {formatMoneyGbp(col.totals.byCategory.callout_fee)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">Subcontractor / Other</td>
                        {matrix.map((col) => (
                          <td key={col.quote.id} className="px-4 py-2.5 border-l border-[#E5E7EB] font-mono text-[#111827]">
                            {formatMoneyGbp(
                              col.totals.byCategory.subcontractor +
                                col.totals.byCategory.plant_hire +
                                col.totals.byCategory.other
                            )}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">Net / VAT / Retention</td>
                        {matrix.map((col) => (
                          <td key={col.quote.id} className="px-4 py-2.5 border-l border-[#E5E7EB] text-[#6B7280]">
                            Net <strong className="text-[#111827] font-mono">{formatMoneyGbp(col.quote.netAmount)}</strong>
                            {' · '}VAT <strong className="text-[#111827] font-mono">{formatMoneyGbp(col.quote.vatAmount)}</strong>
                            {col.quote.retentionPercent ? ` · Ret ${col.quote.retentionPercent}%` : ''}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">Validity Date</td>
                        {matrix.map((col) => (
                          <td key={col.quote.id} className="px-4 py-2.5 border-l border-[#E5E7EB]">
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
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280]">RAMS &amp; Attachments</td>
                        {matrix.map((col) => (
                          <td key={col.quote.id} className="px-4 py-2.5 border-l border-[#E5E7EB] text-[#111827]">
                            <div className="space-y-1">
                              {col.quote.ramsFileName ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#111827]">
                                  <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
                                  RAMS: {col.quote.ramsFileName}
                                </span>
                              ) : (
                                <span className="text-[11px] text-amber-700 font-semibold">
                                  RAMS not attached
                                </span>
                              )}
                              {col.quote.attachmentFileName && (
                                <div className="text-[11px] text-[#6B7280] truncate">
                                  PDF: {col.quote.attachmentFileName}
                                </div>
                              )}
                            </div>
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#6B7280] align-top">
                          Line-Item Breakdown
                        </td>
                        {matrix.map((col) => (
                          <td key={col.quote.id} className="px-4 py-2.5 border-l border-[#E5E7EB] align-top">
                            <ul className="space-y-1 text-[11px] text-[#6B7280]">
                              {col.quote.lineItems.map((li) => (
                                <li key={li.id} className="flex justify-between gap-2">
                                  <span className="text-[#111827] truncate">{li.description}</span>
                                  <span className="font-mono shrink-0">
                                    {formatMoneyGbp(li.quantity * li.unitCost)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-semibold text-[#6B7280]">Award Decision</td>
                        {matrix.map((col) => {
                          const alreadyConverted = col.quote.status === 'converted_to_po';
                          const locked = isQuoteLockedForEdits(col.quote) && col.quote.status !== 'approved';
                          return (
                            <td key={col.quote.id} className="px-4 py-3 border-l border-[#E5E7EB]">
                              {alreadyConverted ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                                  <CheckCircle2 className="w-4 h-4" />
                                  Awarded · {col.quote.linkedPoNumber}
                                </span>
                              ) : canAwardAndConvert && !locked ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    void onConvertQuoteToPo(col.quote);
                                    onClose();
                                  }}
                                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                                >
                                  <span>Award &amp; Convert to PO</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <span className="text-[11px] text-[#6B7280]">
                                  {locked ? 'Locked / Closed' : 'Manager approval required'}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </SlideOverDrawer>
  );
};
