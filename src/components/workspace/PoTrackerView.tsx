import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  PauseCircle,
  Plus,
  Receipt,
  Search,
  X,
} from 'lucide-react';
import { AssetItem, ContractorSupplier } from '../../types';
import {
  CreatePurchaseOrderInput,
  PurchaseOrderRecord,
  PurchaseOrderStatus,
} from '../../types/purchaseOrder';

interface PoTrackerViewProps {
  companyId: string;
  purchaseOrders: PurchaseOrderRecord[];
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  buildings: string[];
  currentUserName: string;
  canApprove: boolean;
  globalSearchQuery?: string;
  pulseFilter?: 'awaiting_po' | null;
  onSelectPo: (po: PurchaseOrderRecord) => void;
  onCreatePo: (input: CreatePurchaseOrderInput) => void;
  onTransitionPo: (po: PurchaseOrderRecord, nextStatus: PurchaseOrderStatus, note?: string) => void;
}

const STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
  awaiting_approval: 'Awaiting Approval',
  approved: 'Approved · Ordered',
  goods_received: 'GRN Verified',
  invoiced_matched: 'Invoice Matched',
  on_hold: 'On Hold',
};

function getLeftEdgeColor(po: PurchaseOrderRecord): string {
  if (po.status === 'invoiced_matched' || po.status === 'goods_received') return '#059669';
  if (po.status === 'awaiting_approval' || po.status === 'on_hold') return '#D97706';
  if (po.urgency === 'Emergency') return '#DC2626';
  return '#64748B';
}

function formatGbp(amount: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
  }).format(amount);
}

export const PoTrackerView: React.FC<PoTrackerViewProps> = ({
  companyId,
  purchaseOrders,
  contractors,
  assets,
  buildings,
  currentUserName,
  canApprove,
  globalSearchQuery = '',
  pulseFilter = null,
  onSelectPo,
  onCreatePo,
  onTransitionPo,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | PurchaseOrderStatus>('all');
  const [localQuery, setLocalQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);

  // New PO form state
  const [title, setTitle] = useState('');
  const [vendorName, setVendorName] = useState(contractors[0]?.companyName || '');
  const [tradeCategory, setTradeCategory] = useState(contractors[0]?.tradeCategory || 'HVAC');
  const [building, setBuilding] = useState(buildings[0] || 'Main Site');
  const [linkedWorkOrderRef, setLinkedWorkOrderRef] = useState('');
  const [linkedAssetCode, setLinkedAssetCode] = useState('');
  const [costCentre, setCostCentre] = useState('EST-REAC-402');
  const [amountGbp, setAmountGbp] = useState('450');
  const [urgency, setUrgency] = useState<'Emergency' | 'Urgent' | 'Routine'>('Urgent');

  const effectiveStatusFilter = pulseFilter === 'awaiting_po' ? 'awaiting_approval' : statusFilter;

  const stats = useMemo(() => {
    let awaitingCount = 0;
    let awaitingValue = 0;
    let approvedValue = 0;
    let matchedCount = 0;

    for (const po of purchaseOrders) {
      if (po.status === 'awaiting_approval') {
        awaitingCount += 1;
        awaitingValue += po.amountGbp;
      } else if (po.status === 'approved' || po.status === 'goods_received') {
        approvedValue += po.amountGbp;
      } else if (po.status === 'invoiced_matched') {
        matchedCount += 1;
      }
    }
    return { awaitingCount, awaitingValue, approvedValue, matchedCount };
  }, [purchaseOrders]);

  const filteredOrders = useMemo(() => {
    const q = (localQuery.trim() || globalSearchQuery.trim()).toLowerCase();
    return purchaseOrders.filter((po) => {
      if (effectiveStatusFilter !== 'all' && po.status !== effectiveStatusFilter) return false;
      if (!q) return true;
      const haystack = [
        po.poNumber,
        po.title,
        po.vendorName,
        po.tradeCategory,
        po.linkedWorkOrderRef,
        po.linkedAssetCode,
        po.building,
        po.location,
        po.costCentre,
        po.grnNumber,
        po.invoiceNumber,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [purchaseOrders, effectiveStatusFilter, localQuery, globalSearchQuery]);

  const handleSubmitNewPo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const matchedVendor = contractors.find((c) => c.companyName === vendorName);
    const matchedAsset = assets.find(
      (a) => a.assetCode.toLowerCase() === linkedAssetCode.trim().toLowerCase()
    );
    onCreatePo({
      companyId,
      title: title.trim(),
      vendorId: matchedVendor?.id,
      vendorName: vendorName.trim() || 'Approved Trade Supplier',
      tradeCategory: matchedVendor?.tradeCategory || tradeCategory || 'General Building Services',
      linkedWorkOrderRef: linkedWorkOrderRef.trim() || undefined,
      linkedAssetId: matchedAsset?.id,
      linkedAssetCode: matchedAsset?.assetCode || linkedAssetCode.trim() || undefined,
      building: matchedAsset?.building || building || 'Main Site',
      location: matchedAsset?.location,
      costCentre: costCentre.trim() || 'EST-REAC-402',
      amountGbp: Number(amountGbp) || 0,
      urgency,
      requestedBy: currentUserName,
    });
    setTitle('');
    setLinkedWorkOrderRef('');
    setLinkedAssetCode('');
    setAmountGbp('450');
    setIsNewModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Compact Header & KPI Summary Row */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
              Purchase Orders, GRN &amp; Two-Way Invoice Reconciliation
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Approve spend inline, log Goods Receipt Notes (GRN), and reconcile supplier invoices without leaving the queue.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Raise Purchase Order</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
          <div>
            <div className="text-xs text-slate-500">Awaiting Approval</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-semibold font-mono text-amber-700 tabular-nums">
                {stats.awaitingCount}
              </span>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {formatGbp(stats.awaitingValue)}
              </span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Committed Open Spend</div>
            <div className="mt-1 text-xl font-semibold font-mono text-slate-900 tabular-nums">
              {formatGbp(stats.approvedValue)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Two-Way Matched</div>
            <div className="mt-1 text-xl font-semibold font-mono text-emerald-700 tabular-nums">
              {stats.matchedCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Total Active POs</div>
            <div className="mt-1 text-xl font-semibold font-mono text-slate-900 tabular-nums">
              {purchaseOrders.length}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All POs' },
              { id: 'awaiting_approval', label: 'Awaiting Approval' },
              { id: 'approved', label: 'Approved' },
              { id: 'goods_received', label: 'GRN Verified' },
              { id: 'invoiced_matched', label: 'Matched' },
            ] as Array<{ id: 'all' | PurchaseOrderStatus; label: string }>
          ).map((tab) => {
            const active = effectiveStatusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F766E] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="Filter PO #, vendor, WO, asset..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E] focus:bg-white"
          />
        </div>
      </div>

      {/* High-Velocity PO Feed with 4px Left-Edge Signifiers & Inline Triage */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden divide-y divide-[#E2E8F0]">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center">
            <Receipt className="w-7 h-7 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900">No purchase orders match this view</p>
            <p className="text-xs text-slate-500 mt-1">
              Clear active filters or raise a new Purchase Order against a work order or PPM task.
            </p>
          </div>
        ) : (
          filteredOrders.map((po) => {
            const edgeColor = getLeftEdgeColor(po);
            return (
              <div
                key={po.id}
                onClick={() => onSelectPo(po)}
                style={{ borderLeft: `4px solid ${edgeColor}` }}
                className="px-4 py-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {po.poNumber}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {po.title}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 flex-wrap text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{po.vendorName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{po.building}</span>
                    {po.linkedWorkOrderRef && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-700">{po.linkedWorkOrderRef}</span>
                      </>
                    )}
                    {po.linkedAssetCode && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-600">{po.linkedAssetCode}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{po.costCentre}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-medium ${
                        po.status === 'awaiting_approval'
                          ? 'text-amber-700'
                          : po.status === 'invoiced_matched' || po.status === 'goods_received'
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {STATUS_LABELS[po.status]}
                    </span>
                  </div>
                </div>

                {/* Amount + Inline Quick-Triage Controls */}
                <div
                  className="flex items-center gap-3 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="text-right min-w-[96px]">
                    <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {formatGbp(po.amountGbp)}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {po.invoiceNumber || po.grnNumber || po.urgency}
                    </div>
                  </div>

                  {po.status === 'awaiting_approval' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!canApprove}
                        onClick={() => onTransitionPo(po, 'approved', 'Approved inline from PO Tracker.')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        title={canApprove ? 'Approve Purchase Order' : 'Manager or Admin role required'}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve PO</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onTransitionPo(po, 'on_hold', 'Placed on hold pending quote clarification.')}
                        className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 border border-[#E2E8F0] rounded-md transition-colors cursor-pointer"
                        title="Hold PO"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {po.status === 'approved' && (
                    <button
                      type="button"
                      onClick={() => onTransitionPo(po, 'goods_received', 'Goods & works verified on site.')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-[#E2E8F0] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>Record GRN</span>
                    </button>
                  )}

                  {po.status === 'goods_received' && (
                    <button
                      type="button"
                      onClick={() => onTransitionPo(po, 'invoiced_matched', 'Invoice reconciled with GRN.')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      <span>Match Invoice</span>
                    </button>
                  )}

                  {po.status === 'invoiced_matched' && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap px-2">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Verified</span>
                    </span>
                  )}

                  {po.status === 'on_hold' && (
                    <button
                      type="button"
                      onClick={() => onTransitionPo(po, 'awaiting_approval', 'Released from hold.')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Resume Review</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Raise PO Modal */}
      {isNewModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4"
          onClick={() => setIsNewModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-lg m3-elevated-overlay overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Raise Purchase Order</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Links spend to a work order, asset tag, and cost centre.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitNewPo} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Order Summary / Parts Description
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Replacement 3-port actuator & gasket kit for AHU-02"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Supplier / Contractor
                  </label>
                  <input
                    type="text"
                    list="po-contractor-list"
                    required
                    value={vendorName}
                    onChange={(e) => {
                      setVendorName(e.target.value);
                      const found = contractors.find((c) => c.companyName === e.target.value);
                      if (found) setTradeCategory(found.tradeCategory);
                    }}
                    placeholder="Select or enter vendor"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                  <datalist id="po-contractor-list">
                    {contractors.map((c) => (
                      <option key={c.id} value={c.companyName} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Amount (GBP)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={amountGbp}
                    onChange={(e) => setAmountGbp(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Linked WO Ref
                  </label>
                  <input
                    type="text"
                    value={linkedWorkOrderRef}
                    onChange={(e) => setLinkedWorkOrderRef(e.target.value)}
                    placeholder="BRK-3104"
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Asset Tag
                  </label>
                  <input
                    type="text"
                    value={linkedAssetCode}
                    onChange={(e) => setLinkedAssetCode(e.target.value)}
                    placeholder="AHU-LH-02"
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Cost Centre
                  </label>
                  <input
                    type="text"
                    value={costCentre}
                    onChange={(e) => setCostCentre(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Site / Building</label>
                  <select
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  >
                    {(buildings.length > 0 ? buildings : ['Main Site']).map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Urgency</label>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as 'Emergency' | 'Urgent' | 'Routine')}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  >
                    <option value="Routine">Routine</option>
                    <option value="Urgent">Urgent</option>
                    <option value="Emergency">Emergency</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
                >
                  Submit PO for Approval
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
