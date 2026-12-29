import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Filter,
  Inbox,
  Link2,
  Pencil,
  Plus,
  PoundSterling,
  Receipt,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ComplianceDocument,
  ContractorSupplier,
  CostCodeBudget,
  PurchaseOrderRecord,
  PurchaseOrderStatus,
} from '../../types';
import {
  PURCHASE_ORDER_STATUS_META,
  computeCostCodeSpendSummaries,
  computeInvoiceVariance,
  downloadFinanceLedgerCsv,
  formatGbp,
  summarizeEstateFinance,
} from '../../services/jobCostingService';
import type { PurchaseOrderPrefillContext } from './PurchaseOrderModal';
import { EntityChip } from '../shared/EntityChip';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import {
  resolveContractorFromFields,
  type RelationalEntityType,
} from '../../utils/relationalGraph';

interface JobCostingViewProps {
  purchaseOrders: PurchaseOrderRecord[];
  costCodes: CostCodeBudget[];
  documents: ComplianceDocument[];
  contractors: ContractorSupplier[];
  buildings: string[];
  companyName: string;
  orgId: string;
  approvalThresholdGbp: number;
  canEdit: boolean;
  canApprove: boolean;
  onChangeApprovalThreshold: (amount: number) => void;
  onCreatePo: (prefill?: PurchaseOrderPrefillContext) => void;
  onEditPo: (po: PurchaseOrderRecord) => void;
  onDeletePo: (po: PurchaseOrderRecord) => void;
  onApprovePo: (po: PurchaseOrderRecord) => void;
  onRejectPo: (po: PurchaseOrderRecord, reason: string) => void;
  onDownloadPoPdf: (po: PurchaseOrderRecord) => void;
  onSaveCostCode: (costCode: CostCodeBudget) => void;
  onDeleteCostCode: (costCodeId: string) => void;
  onInspectAssetByCode?: (assetCode: string) => void;
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
  pendingContractorSubmissionsCount?: number;
  onOpenContractorInbox?: () => void;
  onShareContractorLinkForPo?: (po: PurchaseOrderRecord) => void;
}

const STATUS_BADGE_STYLES: Record<string, string> = {
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  teal: 'bg-teal-50 text-teal-700 border-teal-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
};

const STATUS_LEFT_STRIP: Record<PurchaseOrderStatus, string> = {
  draft: 'border-l-slate-300',
  pending_approval: 'border-l-amber-500',
  approved: 'border-l-teal-500',
  issued: 'border-l-blue-500',
  invoiced: 'border-l-indigo-500',
  paid: 'border-l-emerald-500',
  rejected: 'border-l-rose-500',
  cancelled: 'border-l-slate-300',
};

const THRESHOLD_PRESETS = [500, 1000, 2500, 5000, 10000];

export const JobCostingView: React.FC<JobCostingViewProps> = ({
  purchaseOrders,
  costCodes,
  documents,
  contractors,
  buildings,
  companyName,
  orgId,
  approvalThresholdGbp,
  canEdit,
  canApprove,
  onChangeApprovalThreshold,
  onCreatePo,
  onEditPo,
  onDeletePo,
  onApprovePo,
  onRejectPo,
  onDownloadPoPdf,
  onSaveCostCode,
  onDeleteCostCode,
  onInspectAssetByCode,
  onNavigateEntity,
  pendingContractorSubmissionsCount = 0,
  onOpenContractorInbox,
  onShareContractorLinkForPo,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [costCodeFilter, setCostCodeFilter] = useState<string>('all');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [varianceOnly, setVarianceOnly] = useState<boolean>(false);
  const [externalOnly, setExternalOnly] = useState<boolean>(false);

  // Cost Code Budget Manager UI state
  const [showBudgetManager, setShowBudgetManager] = useState<boolean>(false);
  const [editingCodeId, setEditingCodeId] = useState<string | null>(null);
  const [ccCode, setCcCode] = useState('');
  const [ccName, setCcName] = useState('');
  const [ccBudget, setCcBudget] = useState('');
  const [ccNotes, setCcNotes] = useState('');

  // Reject reason inline state
  const [rejectingPoId, setRejectingPoId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const docById = useMemo(() => {
    const map = new Map<string, ComplianceDocument>();
    for (const d of documents) map.set(d.id, d);
    return map;
  }, [documents]);

  const financeSummary = useMemo(
    () => summarizeEstateFinance(purchaseOrders, costCodes),
    [purchaseOrders, costCodes]
  );

  const budgetSummaries = useMemo(
    () => computeCostCodeSpendSummaries(purchaseOrders, costCodes),
    [purchaseOrders, costCodes]
  );

  const filteredPos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return purchaseOrders
      .filter((po) => {
        if (statusFilter !== 'all' && po.status !== statusFilter) return false;
        if (costCodeFilter !== 'all' && po.costCodeId !== costCodeFilter) return false;
        if (buildingFilter !== 'all' && (po.building || '') !== buildingFilter) return false;
        if (externalOnly && !po.isExternalPo) return false;
        if (varianceOnly) {
          const v = computeInvoiceVariance(po);
          if (v.status !== 'over_warning' && v.status !== 'over_critical') return false;
        }
        if (q) {
          const haystack = [
            po.poNumber,
            po.externalPoReference,
            po.title,
            po.contractorName,
            po.assetCode,
            po.building,
            po.costCodeLabel,
            po.invoiceNumber,
            po.calloutRef,
            po.reactiveJobRef,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || ''));
  }, [
    purchaseOrders,
    searchQuery,
    statusFilter,
    costCodeFilter,
    buildingFilter,
    varianceOnly,
    externalOnly,
  ]);

  const [visibleLimit, setVisibleLimit] = useState<number>(30);

  useEffect(() => {
    setVisibleLimit(30);
  }, [searchQuery, statusFilter, costCodeFilter, buildingFilter, varianceOnly, externalOnly]);

  const visiblePos = useMemo(
    () => filteredPos.slice(0, visibleLimit),
    [filteredPos, visibleLimit]
  );

  const totalExposure = financeSummary.totalCommittedGross + financeSummary.totalActualGross;
  const estateBudgetPct =
    financeSummary.totalAnnualBudget > 0
      ? Math.round((totalExposure / financeSummary.totalAnnualBudget) * 100)
      : 0;

  const startNewCostCode = () => {
    setEditingCodeId('new');
    setCcCode('');
    setCcName('');
    setCcBudget('15000');
    setCcNotes('');
  };

  const startEditCostCode = (cc: CostCodeBudget) => {
    setEditingCodeId(cc.id);
    setCcCode(cc.code);
    setCcName(cc.name);
    setCcBudget(String(cc.annualBudget));
    setCcNotes(cc.notes || '');
  };

  const handleSaveCostCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ccCode.trim() || !ccName.trim()) return;
    const budgetNum = Math.max(0, Number(ccBudget) || 0);
    onSaveCostCode({
      id: editingCodeId && editingCodeId !== 'new' ? editingCodeId : `cc-${ccCode.trim().replace(/[^a-zA-Z0-9]/g, '')}-${Date.now()}`,
      orgId,
      code: ccCode.trim(),
      name: ccName.trim(),
      annualBudget: budgetNum,
      notes: ccNotes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    setEditingCodeId(null);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCostCodeFilter('all');
    setBuildingFilter('all');
    setVarianceOnly(false);
    setExternalOnly(false);
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'all' ||
    costCodeFilter !== 'all' ||
    buildingFilter !== 'all' ||
    varianceOnly ||
    externalOnly;

  return (
    <div className="space-y-6">
      {/* Dark Executive Header Band */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 shadow-lg border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-300">
              <PoundSterling className="w-4 h-4" />
              Estates Commercial Control · UK VAT & 3-Way Match
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              Job Costing, Purchase Orders & Budgets
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Raise auto-numbered POs, upload external Finance POs, attach contractor quotes &
              invoices, track nominal cost code budgets, and export Sage / Xero ledgers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={() => onCreatePo()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm shadow-sm transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Raise PO / Job Costing
                </button>
                <button
                  type="button"
                  onClick={() => onCreatePo({ isExternalPo: true })}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold text-sm transition-colors"
                >
                  <UploadCloud className="w-4 h-4 text-blue-300" />
                  Upload External PO
                </button>
              </>
            )}
            {onOpenContractorInbox && (
              <button
                type="button"
                onClick={onOpenContractorInbox}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold text-sm transition-colors cursor-pointer"
                title="Review contractor quotes, statutory certificates, ETAs, and invoices submitted via Magic Links"
              >
                <Inbox className="w-4 h-4 text-teal-300" />
                <span>Contractor Inbox</span>
                {pendingContractorSubmissionsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold leading-none">
                    {pendingContractorSubmissionsCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => downloadFinanceLedgerCsv(filteredPos, contractors, companyName)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-sm transition-colors"
              title="Download CSV compatible with Sage, Xero, and QuickBooks"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Delegated Approval Limit Control Strip */}
        <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
            <span>
              Delegated Approval Limit:{' '}
              <strong className="text-white">{formatGbp(approvalThresholdGbp)}</strong> (POs above
              this require Manager / Admin sign-off)
            </span>
          </div>
          {canApprove && (
            <div className="flex items-center gap-2">
              <span className="text-slate-400 font-semibold">Limit:</span>
              <select
                value={approvalThresholdGbp}
                onChange={(e) => onChangeApprovalThreshold(Number(e.target.value))}
                className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {THRESHOLD_PRESETS.map((amt) => (
                  <option key={amt} value={amt}>
                    {formatGbp(amt)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Committed (Open POs)
          </div>
          <div className="text-2xl font-extrabold text-blue-700 mt-1">
            {formatGbp(financeSummary.totalCommittedGross)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Pending, Approved & Issued orders inc. VAT
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Actual Spend (Invoiced / Paid)
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            {formatGbp(financeSummary.totalActualGross)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {estateBudgetPct}% of {formatGbp(financeSummary.totalAnnualBudget)} estate budget committed
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === 'pending_approval' ? 'all' : 'pending_approval');
            setVarianceOnly(false);
          }}
          className={`rounded-xl bg-white border p-4 shadow-sm text-left transition-all ${
            statusFilter === 'pending_approval'
              ? 'border-amber-400 ring-2 ring-amber-400/20'
              : 'border-slate-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Pending Approval
            </span>
            <span className="text-[11px] font-bold text-amber-700">Filter</span>
          </div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">
            {financeSummary.pendingApprovalCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Orders exceeding {formatGbp(approvalThresholdGbp)} limit
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setVarianceOnly(!varianceOnly);
            if (!varianceOnly) setStatusFilter('all');
          }}
          className={`rounded-xl bg-white border p-4 shadow-sm text-left transition-all ${
            varianceOnly
              ? 'border-rose-400 ring-2 ring-rose-400/20'
              : 'border-slate-200 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Invoice Variance Alerts
            </span>
            <span className="text-[11px] font-bold text-rose-700">Filter</span>
          </div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">
            {financeSummary.varianceAlertCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Invoices exceeding approved PO gross
          </div>
        </button>
      </div>

      {/* Cost Code Annual Budgets Panel */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              UK Nominal Cost Codes & Annual Budgets
            </h2>
            <p className="text-xs text-slate-500">
              Click any cost code to filter the ledger · Emerald = Actual Invoiced · Blue = Committed Open POs
            </p>
          </div>
          {canApprove && (
            <button
              type="button"
              onClick={() => {
                setShowBudgetManager((prev) => !prev);
                setEditingCodeId(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors"
            >
              <Settings2 className="w-3.5 h-3.5" />
              {showBudgetManager ? 'Done Editing Budgets' : 'Manage Budgets'}
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {budgetSummaries.map((summary) => {
              const cc = summary.costCode;
              const isSelected = costCodeFilter === cc.id;
              const actualPct =
                cc.annualBudget > 0
                  ? Math.min(100, (summary.actualGross / cc.annualBudget) * 100)
                  : 0;
              const committedPct =
                cc.annualBudget > 0
                  ? Math.min(100 - actualPct, (summary.committedGross / cc.annualBudget) * 100)
                  : 0;
              const isOverBudget = summary.remainingBudget < 0;

              return (
                <div
                  key={cc.id}
                  onClick={() => {
                    if (!showBudgetManager) {
                      setCostCodeFilter(isSelected ? 'all' : cc.id);
                    }
                  }}
                  className={`rounded-xl border p-3.5 transition-all ${
                    !showBudgetManager ? 'cursor-pointer' : ''
                  } ${
                    isSelected
                      ? 'border-teal-500 bg-teal-50/40 ring-1 ring-teal-500/30'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                          {cc.code}
                        </span>
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {cc.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {summary.poCount} {summary.poCount === 1 ? 'order' : 'orders'} · Annual:{' '}
                        <span className="font-semibold text-slate-700">
                          {formatGbp(cc.annualBudget)}
                        </span>
                      </div>
                    </div>

                    {showBudgetManager ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditCostCode(cc);
                          }}
                          className="p-1 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded"
                          title="Edit cost code budget"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCostCode(cc.id);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                          title="Delete cost code"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`text-xs font-extrabold shrink-0 ${
                          isOverBudget
                            ? 'text-rose-600'
                            : summary.utilisationPct >= 80
                            ? 'text-amber-600'
                            : 'text-slate-700'
                        }`}
                      >
                        {Math.round(summary.utilisationPct)}%
                      </span>
                    )}
                  </div>

                  {/* Stacked Progress Bar */}
                  <div className="mt-2.5 h-2 rounded-full bg-slate-100 overflow-hidden flex">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${actualPct}%` }}
                      title={`Actual: ${formatGbp(summary.actualGross)}`}
                    />
                    <div
                      className="h-full bg-blue-400 transition-all"
                      style={{ width: `${committedPct}%` }}
                      title={`Committed: ${formatGbp(summary.committedGross)}`}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">
                      Spent/Comm:{' '}
                      <strong className="text-slate-800">
                        {formatGbp(summary.totalExposureGross)}
                      </strong>
                    </span>
                    <span
                      className={`font-bold ${
                        isOverBudget ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {isOverBudget ? 'Over: ' : 'Left: '}
                      {formatGbp(Math.abs(summary.remainingBudget))}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inline Add / Edit Cost Code Form */}
          {showBudgetManager && (
            <div className="pt-3 border-t border-slate-100">
              {editingCodeId ? (
                <form
                  onSubmit={handleSaveCostCodeSubmit}
                  className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                >
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Nominal Code *
                    </label>
                    <input
                      type="text"
                      value={ccCode}
                      onChange={(e) => setCcCode(e.target.value)}
                      placeholder="6700"
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-lg bg-white"
                      required
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Budget Name *
                    </label>
                    <input
                      type="text"
                      value={ccName}
                      onChange={(e) => setCcName(e.target.value)}
                      placeholder="e.g. Lifts & Vertical Transport"
                      className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                      required
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Annual Budget (£)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={ccBudget}
                      onChange={(e) => setCcBudget(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-sm font-semibold border border-slate-300 rounded-lg bg-white"
                      required
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-2">
                    <button
                      type="submit"
                      className="flex-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
                    >
                      Save Budget
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCodeId(null)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={startNewCostCode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5 text-teal-300" />
                  Add Nominal Cost Code
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Filter Bar + Purchase Orders Ledger */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PO #, External Ref, contractor, asset code, invoice #..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white"
            >
              <option value="all">All Statuses</option>
              {(Object.keys(PURCHASE_ORDER_STATUS_META) as PurchaseOrderStatus[]).map((st) => (
                <option key={st} value={st}>
                  {PURCHASE_ORDER_STATUS_META[st].label}
                </option>
              ))}
            </select>

            <select
              value={costCodeFilter}
              onChange={(e) => setCostCodeFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white"
            >
              <option value="all">All Cost Codes</option>
              {costCodes.map((cc) => (
                <option key={cc.id} value={cc.id}>
                  {cc.code} — {cc.name}
                </option>
              ))}
            </select>

            <select
              value={buildingFilter}
              onChange={(e) => setBuildingFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white"
            >
              <option value="all">All Buildings</option>
              {buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setExternalOnly((p) => !p)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                externalOnly
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
              }`}
            >
              External POs
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl"
              >
                <X className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Ledger Rows */}
        {filteredPos.length === 0 ? (
          <div className="p-12 text-center">
            <Receipt className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-800">
              {purchaseOrders.length === 0
                ? 'No purchase orders or job costings yet'
                : 'No purchase orders match these filters'}
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Raise a new Estates PO or upload an external Finance PO alongside contractor quotes
              and final invoices to start tracking spend.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={() => onCreatePo()}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                <Plus className="w-4 h-4 text-teal-300" />
                Create First Purchase Order
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visiblePos.map((po) => {
              const meta = PURCHASE_ORDER_STATUS_META[po.status];
              const variance = computeInvoiceVariance(po);
              const poDoc = po.poDocumentId ? docById.get(po.poDocumentId) : undefined;
              const quoteDoc = po.quoteDocumentId ? docById.get(po.quoteDocumentId) : undefined;
              const invoiceDoc = po.invoiceDocumentId ? docById.get(po.invoiceDocumentId) : undefined;
              const isRejecting = rejectingPoId === po.id;

              return (
                <div
                  key={po.id}
                  className={`p-4 hover:bg-slate-50/70 transition-colors border-l-4 ${
                    STATUS_LEFT_STRIP[po.status] || 'border-l-slate-300'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Left: Identity & Scope */}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-mono font-extrabold text-slate-900">
                          {po.poNumber}
                        </span>
                        {po.isExternalPo && (
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                            External PO{po.externalPoReference ? `: ${po.externalPoReference}` : ''}
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                            STATUS_BADGE_STYLES[meta.tone] || STATUS_BADGE_STYLES.slate
                          }`}
                        >
                          {meta.label}
                        </span>
                        {variance.hasInvoice && (
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                              variance.status === 'over_critical'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : variance.status === 'over_warning'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : variance.status === 'under_budget'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-teal-50 text-teal-700 border-teal-200'
                            }`}
                          >
                            {variance.status === 'over_critical' ||
                            variance.status === 'over_warning' ? (
                              <AlertTriangle className="w-3 h-3" />
                            ) : (
                              <CheckCircle2 className="w-3 h-3" />
                            )}
                            {variance.varianceAmount === 0
                              ? '3-Way Match OK'
                              : `${variance.varianceAmount > 0 ? '+' : ''}${formatGbp(
                                  variance.varianceAmount
                                )} (${variance.variancePct > 0 ? '+' : ''}${variance.variancePct}%)`}
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-slate-900">{po.title}</h3>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {(() => {
                          const matchedContractor = resolveContractorFromFields(
                            contractors,
                            po.contractorId,
                            po.contractorName
                          );
                          return (
                            <EntityChip
                              type="contractor"
                              id={matchedContractor?.id || po.contractorId || po.contractorName}
                              label={po.contractorName}
                              size="xs"
                              onClick={
                                matchedContractor && onNavigateEntity
                                  ? () =>
                                      onNavigateEntity(
                                        'contractor',
                                        matchedContractor.id,
                                        matchedContractor.companyName
                                      )
                                  : undefined
                              }
                            />
                          );
                        })()}
                        {po.assetCode && (
                          <EntityChip
                            type="asset"
                            id={po.assetId || po.assetCode}
                            label={po.assetCode}
                            size="xs"
                            onClick={() => {
                              if (po.assetId && onNavigateEntity) {
                                onNavigateEntity('asset', po.assetId, po.assetCode!);
                              } else {
                                onInspectAssetByCode?.(po.assetCode!);
                              }
                            }}
                          />
                        )}
                        {po.calloutRef && (
                          <EntityChip
                            type="callout"
                            id={po.calloutId || po.calloutRef}
                            label={po.calloutRef}
                            size="xs"
                            onClick={
                              po.calloutId && onNavigateEntity
                                ? () => onNavigateEntity('callout', po.calloutId!, po.calloutRef!)
                                : undefined
                            }
                          />
                        )}
                        {po.reactiveJobRef && (
                          <EntityChip
                            type="reactive"
                            id={po.reactiveJobId || po.reactiveJobRef}
                            label={po.reactiveJobRef}
                            size="xs"
                            onClick={
                              po.reactiveJobId && onNavigateEntity
                                ? () =>
                                    onNavigateEntity(
                                      'reactive',
                                      po.reactiveJobId!,
                                      po.reactiveJobRef!
                                    )
                                : undefined
                            }
                          />
                        )}
                        {po.ppmRegimeId && (
                          <EntityChip
                            type="ppm"
                            id={po.ppmRegimeId}
                            label={po.ppmRegimeName || 'PPM Schedule'}
                            size="xs"
                            onClick={
                              onNavigateEntity
                                ? () =>
                                    onNavigateEntity(
                                      'ppm',
                                      po.ppmRegimeId!,
                                      po.ppmRegimeName || 'PPM Schedule'
                                    )
                                : undefined
                            }
                          />
                        )}
                        {po.costCodeLabel && (
                          <span className="inline-flex items-center gap-1 text-slate-600">
                            <Filter className="w-3 h-3 text-slate-400" />
                            {po.costCodeLabel}
                          </span>
                        )}
                        {po.building && (
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-slate-400" />
                            {po.building}
                          </span>
                        )}
                        <span>Requested {(po.requestedAt || '').slice(0, 10)} by {po.requestedBy}</span>
                        {po.approvedBy && (
                          <span className="text-emerald-700 font-medium">
                            · Approved by {po.approvedBy}
                          </span>
                        )}
                      </div>

                      {po.rejectedReason && po.status === 'rejected' && (
                        <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5 inline-block">
                          Rejection note: {po.rejectedReason}
                        </div>
                      )}

                      {/* Attached Vault Documents */}
                      {(poDoc || quoteDoc || invoiceDoc) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {[
                            { label: 'Uploaded PO', doc: poDoc },
                            { label: 'Contractor Quote', doc: quoteDoc },
                            { label: po.invoiceNumber ? `Invoice ${po.invoiceNumber}` : 'Final Invoice', doc: invoiceDoc },
                          ].map(({ label, doc }) =>
                            doc ? (
                              <a
                                key={doc.id}
                                href={doc.downloadUrl || '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 transition-colors"
                                title={doc.fileName}
                              >
                                <FileText className="w-3 h-3" />
                                {label}
                                <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                              </a>
                            ) : null
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right: Financial Figures & Actions */}
                    <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0">
                      <div className="text-left lg:text-right">
                        <div className="text-lg font-extrabold text-slate-900">
                          {formatGbp(po.grossAmount)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Net {formatGbp(po.netAmount)} + VAT {formatGbp(po.vatAmount)}
                        </div>
                        {(typeof po.quotedAmount === 'number' ||
                          typeof po.invoicedGrossAmount === 'number') && (
                          <div className="text-[11px] text-slate-600 mt-0.5 space-x-2">
                            {typeof po.quotedAmount === 'number' && (
                              <span>Quoted: {formatGbp(po.quotedAmount)}</span>
                            )}
                            {typeof po.invoicedGrossAmount === 'number' && (
                              <span className="font-bold text-slate-800">
                                Invoiced: {formatGbp(po.invoicedGrossAmount)}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {canApprove && po.status === 'pending_approval' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onApprovePo(po)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingPoId(isRejecting ? null : po.id);
                                setRejectReason('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </>
                        )}

                        {onShareContractorLinkForPo && (
                          <button
                            type="button"
                            onClick={() => onShareContractorLinkForPo(po)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold transition-colors cursor-pointer"
                            title="Generate or preview a zero-login Magic Link for this supplier to upload quotes, certificates, or invoices"
                          >
                            <Link2 className="w-3.5 h-3.5 text-teal-600" />
                            Contractor Link
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onDownloadPoPdf(po)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
                          title="Download branded Purchase Order PDF"
                        >
                          <Download className="w-3.5 h-3.5 text-teal-600" />
                          PO PDF
                        </button>

                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditPo(po)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit / Docs
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePo(po)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Delete purchase order"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Inline Rejection Reason Drawer */}
                  {isRejecting && (
                    <div className="mt-3 pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Reason for rejecting this PO (e.g. obtain second competitive quote)..."
                        className="flex-1 min-w-[220px] px-3 py-1.5 text-xs border border-rose-300 rounded-lg bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onRejectPo(po, rejectReason.trim() || 'Rejected by Estates Manager');
                          setRejectingPoId(null);
                          setRejectReason('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                      >
                        Confirm Rejection
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectingPoId(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {filteredPos.length > 0 && (
          <LoadMoreBar
            shownCount={visiblePos.length}
            totalCount={filteredPos.length}
            itemLabel="purchase orders"
            stepSize={30}
            onLoadMore={() => setVisibleLimit((prev) => prev + 30)}
            onShowAll={() => setVisibleLimit(filteredPos.length)}
          />
        )}
      </div>
    </div>
  );
};
