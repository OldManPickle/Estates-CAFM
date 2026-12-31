import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Inbox,
  Link2,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ContractorMagicLink,
  ContractorPortalSubmission,
  PurchaseOrderRecord,
} from '../../types';
import {
  SCOPE_TYPE_LABELS,
  SUBMISSION_TYPE_LABELS,
  buildContractorPortalUrl,
  getContractorLinkEffectiveStatus,
} from '../../services/contractorPortalService';
import { computeInvoiceVariance, formatGbp } from '../../services/jobCostingService';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';

interface ContractorReviewQueueModalProps {
  isOpen: boolean;
  onClose: () => void;
  links: ContractorMagicLink[];
  submissions: ContractorPortalSubmission[];
  purchaseOrders: PurchaseOrderRecord[];
  canReview: boolean;
  onAcceptSubmission: (submission: ContractorPortalSubmission) => Promise<void> | void;
  onAcceptAndConvertQuoteToPo?: (submission: ContractorPortalSubmission) => Promise<void> | void;
  onRejectSubmission: (
    submission: ContractorPortalSubmission,
    reason: string
  ) => Promise<void> | void;
  onRevokeLink: (link: ContractorMagicLink) => Promise<void> | void;
  onPreviewPortal: (link: ContractorMagicLink) => void;
}

export const ContractorReviewQueueModal: React.FC<ContractorReviewQueueModalProps> = ({
  isOpen,
  onClose,
  links,
  submissions,
  purchaseOrders,
  canReview,
  onAcceptSubmission,
  onAcceptAndConvertQuoteToPo,
  onRejectSubmission,
  onRevokeLink,
  onPreviewPortal,
}) => {
  const [activeTab, setActiveTab] = useState<'pending' | 'all' | 'links'>('pending');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState<string>('');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const poById = useMemo(() => {
    const map = new Map<string, PurchaseOrderRecord>();
    for (const po of purchaseOrders) map.set(po.id, po);
    return map;
  }, [purchaseOrders]);

  const pendingSubmissions = useMemo(
    () => submissions.filter((s) => s.reviewStatus === 'pending_review'),
    [submissions]
  );

  const visibleSubmissions = activeTab === 'pending' ? pendingSubmissions : submissions;

  if (!isOpen) return null;

  const handleCopyUrl = async (token: string) => {
    try {
      await navigator.clipboard.writeText(buildContractorPortalUrl(token));
      setCopiedToken(token);
      window.setTimeout(() => setCopiedToken(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      zIndexClass="z-[65]"
      ariaLabel="Contractor Portal Review Queue"
    >
      <div className="flex flex-col h-full bg-white">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center shrink-0">
              <Inbox className="w-5 h-5 text-teal-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">
                Contractor Portal Inbox &amp; Magic Links
              </h2>
              <p className="text-xs text-slate-300 truncate">
                Review contractor quotes, statutory certs, ETAs &amp; invoices before filing
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'pending'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            Pending Review
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500 text-slate-950 font-extrabold">
              {pendingSubmissions.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            All Submissions ({submissions.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('links')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'links'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            Issued Magic Links ({links.length})
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {activeTab !== 'links' ? (
            visibleSubmissions.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <h3 className="text-sm font-bold text-slate-800">
                  {activeTab === 'pending'
                    ? 'All contractor submissions have been reviewed!'
                    : 'No contractor submissions yet'}
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Share a Magic Link from any Purchase Order, Callout, or Contractor Passport so
                  suppliers can upload quotes, certificates, and invoices directly.
                </p>
              </div>
            ) : (
              visibleSubmissions.map((sub) => {
                const linkedPo = sub.purchaseOrderId ? poById.get(sub.purchaseOrderId) : undefined;
                const invoiceVariance =
                  linkedPo && sub.submissionType === 'invoice' && sub.invoicedGrossAmount
                    ? computeInvoiceVariance({
                        grossAmount: linkedPo.grossAmount,
                        invoicedGrossAmount: sub.invoicedGrossAmount,
                      })
                    : null;
                const isRejecting = rejectingId === sub.id;

                return (
                  <div
                    key={sub.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      sub.reviewStatus === 'pending_review'
                        ? 'border-amber-200 bg-amber-50/20'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-slate-900">
                            {SUBMISSION_TYPE_LABELS[sub.submissionType]}
                          </span>
                          {sub.poNumber && (
                            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                              {sub.poNumber}
                            </span>
                          )}
                          {sub.calloutRef && (
                            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                              {sub.calloutRef}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              sub.reviewStatus === 'accepted'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : sub.reviewStatus === 'rejected'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {sub.reviewStatus === 'accepted'
                              ? 'Accepted & Filed'
                              : sub.reviewStatus === 'rejected'
                              ? 'Revision Requested'
                              : 'Pending Review'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600">
                          <strong className="text-slate-900">{sub.contractorName}</strong> ·
                          Submitted by {sub.submittedByName} ·{' '}
                          {(sub.submittedAt || '').slice(0, 16).replace('T', ' ')}
                          {sub.assetCode ? ` · Asset ${sub.assetCode}` : ''}
                        </p>
                      </div>

                      {typeof sub.invoicedGrossAmount === 'number' && (
                        <div className="text-right shrink-0">
                          <div className="text-base font-extrabold text-slate-900">
                            {formatGbp(sub.invoicedGrossAmount)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Inv #{sub.invoiceNumber || '—'}
                          </div>
                        </div>
                      )}

                      {typeof sub.quotedGrossAmount === 'number' && (
                        <div className="text-right shrink-0">
                          <div className="text-base font-extrabold text-slate-900">
                            {formatGbp(sub.quotedGrossAmount)}
                          </div>
                          <div className="text-[11px] text-slate-500">Quoted Gross</div>
                        </div>
                      )}
                    </div>

                    {/* Specific Payload Highlights */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {sub.attendanceStatus && (
                        <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-semibold">
                          Status: {sub.attendanceStatus}
                          {sub.engineerName ? ` · Eng: ${sub.engineerName}` : ''}
                          {sub.scheduledEta ? ` · ETA: ${sub.scheduledEta.replace('T', ' ')}` : ''}
                        </span>
                      )}

                      {sub.submissionType === 'ppm_completion' && (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 font-semibold">
                          PPM Sign-Off{sub.ppmRegimeName ? ` · ${sub.ppmRegimeName}` : ''}
                          {sub.ppmCompletedDate ? ` · ${sub.ppmCompletedDate}` : ''}
                          {Array.isArray(sub.ppmChecklistResults) && sub.ppmChecklistResults.length > 0
                            ? ` · ${sub.ppmChecklistResults.filter((r) => r.passed).length}/${sub.ppmChecklistResults.length} checks passed`
                            : ''}
                        </span>
                      )}

                      {sub.certificateType && (
                        <span className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
                          {sub.certificateType}
                          {sub.expiryDate ? ` · Exp ${sub.expiryDate}` : ''}
                          {sub.outcome ? ` · ${sub.outcome}` : ''}
                        </span>
                      )}

                      {invoiceVariance && (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-bold ${
                            invoiceVariance.status === 'over_critical'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : invoiceVariance.status === 'over_warning'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {invoiceVariance.status === 'over_critical' ||
                          invoiceVariance.status === 'over_warning' ? (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          3-Way Match vs PO ({formatGbp(invoiceVariance.baselineGross)}):{' '}
                          {invoiceVariance.varianceAmount === 0
                            ? 'Exact Match'
                            : `${invoiceVariance.varianceAmount > 0 ? '+' : ''}${formatGbp(
                                invoiceVariance.varianceAmount
                              )} (${invoiceVariance.variancePct > 0 ? '+' : ''}${
                                invoiceVariance.variancePct
                              }%)`}
                        </span>
                      )}

                      {sub.fileName && (
                        <a
                          href={sub.downloadUrl || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold"
                        >
                          <FileText className="w-3.5 h-3.5 text-teal-600" />
                          {sub.fileName}
                          {sub.downloadUrl && <ExternalLink className="w-3 h-3 opacity-60" />}
                        </a>
                      )}

                      {sub.ramsFileName && (
                        <a
                          href={sub.ramsDownloadUrl || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold"
                        >
                          <FileCheck2 className="w-3.5 h-3.5 text-slate-600" />
                          RAMS: {sub.ramsFileName}
                          {sub.ramsDownloadUrl && <ExternalLink className="w-3 h-3 opacity-60" />}
                        </a>
                      )}

                      {sub.submissionType === 'quote' && sub.quoteVersion && (
                        <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 font-mono font-bold">
                          v{sub.quoteVersion}
                        </span>
                      )}

                      {sub.submissionType === 'quote' && sub.rfqGroupId && (
                        <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 font-mono font-semibold">
                          RFQ: {sub.rfqGroupId}
                        </span>
                      )}

                      {sub.submissionType === 'quote' && sub.quoteValidUntil && (
                        <span className="px-2 py-1 rounded-lg bg-white text-slate-700 border border-slate-200 font-semibold">
                          Valid until {sub.quoteValidUntil}
                        </span>
                      )}

                      {sub.submissionType === 'quote' &&
                        typeof sub.quoteRetentionPercent === 'number' &&
                        sub.quoteRetentionPercent > 0 && (
                          <span className="px-2 py-1 rounded-lg bg-white text-slate-700 border border-slate-200 font-semibold">
                            Retention {sub.quoteRetentionPercent}%
                          </span>
                        )}
                    </div>

                    {sub.submissionType === 'quote' &&
                      Array.isArray(sub.quoteLineItems) &&
                      sub.quoteLineItems.length > 0 && (
                        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                          <table className="w-full text-[11px] text-left">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                              <tr>
                                <th className="px-2.5 py-1.5 font-semibold">Item / SKU</th>
                                <th className="px-2.5 py-1.5 font-semibold">Category</th>
                                <th className="px-2.5 py-1.5 font-semibold text-right">Qty × Rate</th>
                                <th className="px-2.5 py-1.5 font-semibold text-right">Net</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {sub.quoteLineItems.map((line) => (
                                <tr key={line.id}>
                                  <td className="px-2.5 py-1.5 text-slate-800 font-medium">
                                    {line.description}
                                    {line.consumableId && (
                                      <span className="ml-1.5 text-[10px] font-mono text-slate-500">
                                        [{line.consumableId}]
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-2.5 py-1.5 text-slate-500 capitalize">
                                    {line.category.replace('_', ' ')}
                                  </td>
                                  <td className="px-2.5 py-1.5 text-right text-slate-600 font-mono">
                                    {line.quantity} × {formatGbp(line.unitCost)}
                                  </td>
                                  <td className="px-2.5 py-1.5 text-right text-slate-900 font-semibold font-mono">
                                    {formatGbp(line.quantity * line.unitCost)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                    {sub.notes && (
                      <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        {sub.notes}
                      </p>
                    )}

                    {sub.reviewNotes && sub.reviewStatus !== 'pending_review' && (
                      <p className="text-xs text-slate-600 italic">
                        Review note ({sub.reviewedBy}): {sub.reviewNotes}
                      </p>
                    )}

                    {/* Staff Review Controls */}
                    {canReview && sub.reviewStatus === 'pending_review' && (
                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          {sub.submissionType === 'quote'
                            ? 'Accepting files this structured quote into the Quotes ledger (or converts straight to a PO).'
                            : 'Accepting will automatically file any document into Document Vault & update the linked PO / Callout.'}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void onAcceptSubmission(sub)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {sub.submissionType === 'quote' ? 'Accept Quote' : 'Accept & File'}
                          </button>
                          {sub.submissionType === 'quote' && onAcceptAndConvertQuoteToPo && (
                            <button
                              type="button"
                              onClick={() => void onAcceptAndConvertQuoteToPo(sub)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm cursor-pointer"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" />
                              Accept &amp; Convert to PO
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(isRejecting ? null : sub.id);
                              setRejectNote('');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Request Revision
                          </button>
                        </div>
                      </div>
                    )}

                    {isRejecting && (
                      <div className="pt-2 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={rejectNote}
                          onChange={(e) => setRejectNote(e.target.value)}
                          placeholder="Explain what needs correcting (visible on contractor's link)..."
                          className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-rose-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            void onRejectSubmission(
                              sub,
                              rejectNote.trim() || 'Please check details and re-upload.'
                            );
                            setRejectingId(null);
                            setRejectNote('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Send Feedback
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )
          ) : links.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No contractor magic links issued yet. Click &ldquo;Contractor Link&rdquo; on any PO,
              Callout, or Contractor Passport to create one.
            </div>
          ) : (
            links.map((link) => {
              const st = getContractorLinkEffectiveStatus(link);
              const subCount = submissions.filter((s) => s.token === link.token).length;
              return (
                <div
                  key={link.token}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900">
                          {link.contractorName}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          {SCOPE_TYPE_LABELS[link.scopeType]}
                        </span>
                        {link.poNumber && (
                          <span className="text-[11px] font-mono font-bold text-teal-700">
                            {link.poNumber}
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            st.isUsable
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {st.isUsable ? `Active · ${st.daysRemaining}d left` : st.effectiveStatus}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-700">{link.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {subCount} {subCount === 1 ? 'submission' : 'submissions'} · Created{' '}
                        {(link.createdAt || '').slice(0, 10)} by {link.createdBy}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPreviewPortal(link)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyUrl(link.token)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        {copiedToken === link.token ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedToken === link.token ? 'Copied' : 'Copy URL'}
                      </button>
                      {canReview && st.isUsable && (
                        <button
                          type="button"
                          onClick={() => void onRevokeLink(link)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Revoke link"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </SlideOverDrawer>
  );
};
