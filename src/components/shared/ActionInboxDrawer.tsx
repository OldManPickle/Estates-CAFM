import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  Package,
  Receipt,
  Send,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  AssetPpmRegime,
  ComplianceDocument,
  ContractorSupplier,
  InventorySkuItem,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import type { PurchaseOrderPrefillContext } from '../finance/PurchaseOrderModal';
import { SlideOverDrawer } from './SlideOverDrawer';
import {
  type ActionInboxFilter,
  type ActionInboxSummary,
  type ActionTriageItem,
  filterActionInboxItems,
} from '../../utils/actionInboxEngine';

export interface ActionInboxDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  summary: ActionInboxSummary;
  canApprovePo?: boolean;
  onApprovePo?: (po: PurchaseOrderRecord) => Promise<void> | void;
  onInspectPo?: (po: PurchaseOrderRecord) => void;
  onOpenContractorReviewQueue?: () => void;
  onOpenReactiveJob?: (job: ReactiveBreakdownJob) => void;
  onCompletePpm?: (asset: AssetItem, regime?: AssetPpmRegime) => void;
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onSendRenewalLink?: (contractor: ContractorSupplier) => void;
  onOpenDocumentVault?: (doc?: ComplianceDocument) => void;
  onCreateRestockPo?: (prefill: PurchaseOrderPrefillContext) => void;
  onMarkNotificationRead?: (notificationId: string) => void;
  onMarkAllNotificationsRead?: () => void;
}

export const ActionInboxDrawer: React.FC<ActionInboxDrawerProps> = ({
  isOpen,
  onClose,
  summary,
  canApprovePo = false,
  onApprovePo,
  onInspectPo,
  onOpenContractorReviewQueue,
  onOpenReactiveJob,
  onCompletePpm,
  onOpenAssetPassport,
  onSendRenewalLink,
  onOpenDocumentVault,
  onCreateRestockPo,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}) => {
  const [activeFilter, setActiveFilter] = useState<ActionInboxFilter>('all');
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const visibleItems = useMemo(
    () => filterActionInboxItems(summary.items, activeFilter),
    [summary.items, activeFilter]
  );

  const handleInlineApprovePo = async (item: ActionTriageItem) => {
    if (!item.purchaseOrder || !onApprovePo) return;
    setBusyItemId(item.id);
    setFeedback(null);
    try {
      await onApprovePo(item.purchaseOrder);
      setFeedback({
        tone: 'success',
        message: `${item.purchaseOrder.poNumber} approved cleanly.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Unable to approve purchase order.',
      });
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRestock = (sku: InventorySkuItem) => {
    if (!onCreateRestockPo) return;
    const reorderQty = Math.max(sku.reorderLevel * 2 - sku.quantityOnHand, 5);
    onClose();
    onCreateRestockPo({
      sourceType: 'general',
      title: `Spares Restock: ${sku.skuCode} — ${sku.name} (${reorderQty} ${sku.unit})`,
      contractorName: sku.preferredSupplierName,
      suggestedLineItems: [
        {
          id: `li-restock-${sku.id}`,
          description: `${sku.skuCode} · ${sku.name} (${sku.unit})`,
          category: 'materials',
          consumableId: sku.id,
          quantity: reorderQty,
          unitCost: sku.unitCostGbp,
          vatRate: 20,
        },
      ],
    });
  };

  const dotClassForSeverity = (severity: ActionTriageItem['severity']) => {
    if (severity === 'critical') return 'bg-rose-500';
    if (severity === 'warning') return 'bg-amber-500';
    return 'bg-blue-500';
  };

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      id="action-inbox-backdrop"
      panelId="action-inbox-drawer"
      ariaLabel="Action Inbox"
      panelClassName="bg-[#F8F9FA] dark:bg-slate-950"
    >
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="bg-white dark:bg-slate-900 border-b border-[#E5E7EB] dark:border-slate-800 px-5 py-4 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#111827] text-white flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#111827] dark:text-white tracking-tight">
                  Action Inbox
                </h2>
                <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  Live approvals, urgent alerts &amp; workflow notifications
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {summary.counts.unreadNotifications > 0 && onMarkAllNotificationsRead && (
                <button
                  id="action-inbox-mark-all-read-btn"
                  type="button"
                  onClick={onMarkAllNotificationsRead}
                  className="text-[11px] font-semibold text-[#6B7280] hover:text-[#111827] dark:text-slate-400 dark:hover:text-white px-2 py-1 rounded-md hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Action Inbox"
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: 'All', count: summary.counts.all },
                { id: 'approvals', label: 'Approvals', count: summary.counts.approvals },
                { id: 'alerts', label: 'Alerts', count: summary.counts.alerts },
                { id: 'notifications', label: 'Feed', count: summary.counts.notifications },
              ] as const
            ).map((pill) => {
              const active = activeFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  id={`action-inbox-filter-${pill.id}`}
                  type="button"
                  onClick={() => setActiveFilter(pill.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#111827] text-white dark:bg-white dark:text-slate-900'
                      : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`font-mono text-[10px] ${
                      active ? 'text-white/80 dark:text-slate-600' : 'text-[#6B7280]'
                    }`}
                  >
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              role="status"
              className={`rounded-lg px-3 py-2 text-xs font-medium flex items-center gap-2 border ${
                feedback.tone === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {feedback.tone === 'success' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="leading-snug">{feedback.message}</span>
            </div>
          )}
        </div>

        {/* Scrollable Action Cards */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {visibleItems.length === 0 ? (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-8 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-[#111827] dark:text-white">
                All caught up
              </p>
              <p className="text-xs text-[#6B7280] dark:text-slate-400">
                Zero pending approvals or urgent items in this view.
              </p>
            </div>
          ) : (
            visibleItems.map((item) => {
              const isBusy = busyItemId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-3.5 space-y-2.5 hover:border-[#D1D5DB] transition"
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${dotClassForSeverity(item.severity)}`}
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[10px] font-mono font-semibold text-[#111827] dark:text-slate-200 border border-[#E5E7EB] dark:border-slate-700">
                          {item.codeChip}
                        </span>
                        {item.notification && !item.notification.read && (
                          <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                            Unread
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-[#111827] dark:text-white leading-snug">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#6B7280] dark:text-slate-400 leading-snug">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Contextual 1-Click Actions */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F3F4F6] dark:border-slate-800">
                    <div className="flex items-center gap-2 flex-wrap">
                      {item.kind === 'pending_po' && item.purchaseOrder && (
                        <>
                          {canApprovePo && onApprovePo && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleInlineApprovePo(item)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                            >
                              <Receipt className="w-3 h-3" />
                              <span>{isBusy ? 'Approving...' : 'Approve PO'}</span>
                            </button>
                          )}
                          {onInspectPo && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onInspectPo(item.purchaseOrder!);
                              }}
                              className="text-[11px] font-semibold text-[#6B7280] hover:text-[#111827] px-2 py-1 rounded-md hover:bg-[#F3F4F6] transition cursor-pointer"
                            >
                              Inspect
                            </button>
                          )}
                        </>
                      )}

                      {item.kind === 'contractor_submission' && onOpenContractorReviewQueue && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenContractorReviewQueue();
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-[11px] font-semibold transition cursor-pointer"
                        >
                          <FileCheck2 className="w-3 h-3" />
                          <span>Review Upload</span>
                        </button>
                      )}

                      {item.kind === 'unassigned_fault' && item.reactiveJob && onOpenReactiveJob && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenReactiveJob(item.reactiveJob!);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-[11px] font-semibold transition cursor-pointer"
                        >
                          <Wrench className="w-3 h-3" />
                          <span>Assign Now</span>
                        </button>
                      )}

                      {item.kind === 'overdue_ppm' && item.asset && (
                        <>
                          {onCompletePpm && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onCompletePpm(item.asset!, item.ppmRegime);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-[11px] font-semibold transition cursor-pointer"
                            >
                              <ClipboardCheck className="w-3 h-3" />
                              <span>Sign Off PPM</span>
                            </button>
                          )}
                          {onOpenAssetPassport && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenAssetPassport(item.asset!);
                              }}
                              className="text-[11px] font-semibold text-[#6B7280] hover:text-[#111827] px-2 py-1 rounded-md hover:bg-[#F3F4F6] transition cursor-pointer"
                            >
                              Asset
                            </button>
                          )}
                        </>
                      )}

                      {item.kind === 'expiring_insurance' && item.contractor && onSendRenewalLink && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSendRenewalLink(item.contractor!);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F3F4F6] border border-[#E5E7EB] text-[#111827] text-[11px] font-semibold transition cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>Send Renewal Link</span>
                        </button>
                      )}

                      {item.kind === 'expiring_cert' && onOpenDocumentVault && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenDocumentVault(item.document);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F3F4F6] border border-[#E5E7EB] text-[#111827] text-[11px] font-semibold transition cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Open Vault</span>
                        </button>
                      )}

                      {item.kind === 'low_stock' && item.sku && onCreateRestockPo && (
                        <button
                          type="button"
                          onClick={() => handleRestock(item.sku!)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-[11px] font-semibold transition cursor-pointer"
                        >
                          <Package className="w-3 h-3" />
                          <span>Restock PO</span>
                        </button>
                      )}

                      {item.kind === 'notification' && item.notification && !item.notification.read && onMarkNotificationRead && (
                        <button
                          type="button"
                          onClick={() => onMarkNotificationRead(item.notification!.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] transition cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>Mark read</span>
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
