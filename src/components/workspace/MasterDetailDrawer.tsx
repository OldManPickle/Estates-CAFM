import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  FileCheck2,
  MapPin,
  Pause,
  Play,
  QrCode,
  Receipt,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import {
  AssetItem,
  CalloutRecord,
  ContractorSupplier,
  ManagedTeamMember,
  PPMTaskRecord,
} from '../../types';
import {
  EngineerActor,
  PAUSE_REASON_PRESETS,
  ReactiveBreakdownJob,
} from '../../types/reactiveJob';
import { PurchaseOrderRecord, PurchaseOrderStatus } from '../../types/purchaseOrder';
import {
  computeElapsedWorkSeconds,
  formatWorkDurationClock,
} from '../../services/reactiveJobsService';
import { getSFG20Code, getSFG20Meaning } from '../../utils/sfg20Codes';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

export interface PpmWeekJobPack {
  asset: AssetItem;
  task: PPMTaskRecord;
  weekNumber: number; // 1..52
  year: number;
  status: 'overdue' | 'due_soon' | 'completed' | 'scheduled';
}

export type DrawerSelection =
  | { kind: 'work_order'; jobId: string }
  | { kind: 'callout'; calloutId: string }
  | { kind: 'asset'; assetId: string }
  | { kind: 'po'; poId: string }
  | { kind: 'ppm_week'; pack: PpmWeekJobPack };

type DrawerTab = 'overview' | 'compliance' | 'activity';

interface MasterDetailDrawerProps {
  selection: DrawerSelection | null;
  onClose: () => void;
  // Live state lookups so drawer always reflects latest updates
  reactiveJobs: ReactiveBreakdownJob[];
  callouts: CalloutRecord[];
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  purchaseOrders: PurchaseOrderRecord[];
  teamMembers: ManagedTeamMember[];
  currentActor: EngineerActor;
  canManageJobs: boolean;
  // Work Order handlers
  onAssignJob: (
    job: ReactiveBreakdownJob,
    engineer: { id?: string; username?: string; name: string } | null
  ) => Promise<void>;
  onStartJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onPauseJob: (job: ReactiveBreakdownJob, reason: string, detail: string) => Promise<void>;
  onResumeJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onAddJobNote: (job: ReactiveBreakdownJob, text: string) => Promise<void>;
  onCompleteJob: (job: ReactiveBreakdownJob, summary: string) => Promise<void>;
  onReopenJob: (job: ReactiveBreakdownJob, reason: string) => Promise<void>;
  onDeleteJob?: (job: ReactiveBreakdownJob) => Promise<void>;
  // Callout handlers
  onOpenUpdateCallout: (callout: CalloutRecord) => void;
  // Asset & PPM handlers
  onEditAsset: (asset: AssetItem) => void;
  onCompletePpmAsset: (asset: AssetItem, defaultPerformedBy?: string, scheduledMonth?: string) => void;
  onOpenQRSticker: (asset: AssetItem) => void;
  onLogBreakdownForAsset: (asset: AssetItem) => void;
  onSelectAsset: (assetId: string) => void;
  // PO handlers
  onTransitionPo: (po: PurchaseOrderRecord, nextStatus: PurchaseOrderStatus, note?: string) => void;
  onRaisePoForWorkOrder?: (ref: string, assetCode?: string, building?: string) => void;
}

function formatIsoShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatGbp(amount: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
  }).format(amount);
}

function computeSlaCountdown(job: ReactiveBreakdownJob, nowMs: number): {
  label: string;
  breached: boolean;
} {
  if (job.status === 'completed') {
    return { label: 'SLA Met · Closed', breached: false };
  }
  const targetHours = job.urgency === 'Emergency' ? 4 : job.urgency === 'Urgent' ? 24 : 72;
  const createdMs = Date.parse(job.createdAt);
  if (Number.isNaN(createdMs)) return { label: `${targetHours}h SLA`, breached: false };
  const deadlineMs = createdMs + targetHours * 3600 * 1000;
  const diffMin = Math.round((deadlineMs - nowMs) / 60000);
  if (diffMin < 0) {
    const overHrs = Math.floor(Math.abs(diffMin) / 60);
    const overMins = Math.abs(diffMin) % 60;
    return {
      label: `BREACHED -${overHrs}h ${String(overMins).padStart(2, '0')}m`,
      breached: true,
    };
  }
  const remHrs = Math.floor(diffMin / 60);
  const remMins = diffMin % 60;
  return {
    label: `SLA ${remHrs}h ${String(remMins).padStart(2, '0')}m left`,
    breached: false,
  };
}

export const MasterDetailDrawer: React.FC<MasterDetailDrawerProps> = ({
  selection,
  onClose,
  reactiveJobs,
  callouts,
  assets,
  contractors,
  purchaseOrders,
  teamMembers,
  canManageJobs,
  onAssignJob,
  onStartJob,
  onPauseJob,
  onResumeJob,
  onAddJobNote,
  onCompleteJob,
  onReopenJob,
  onDeleteJob,
  onOpenUpdateCallout,
  onEditAsset,
  onCompletePpmAsset,
  onOpenQRSticker,
  onLogBreakdownForAsset,
  onSelectAsset,
  onTransitionPo,
  onRaisePoForWorkOrder,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('overview');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Inline action panels for Work Orders
  const [showPauseForm, setShowPauseForm] = useState(false);
  const [pauseReason, setPauseReason] = useState<string>(PAUSE_REASON_PRESETS[0]);
  const [pauseDetail, setPauseDetail] = useState('');
  const [showCompleteForm, setShowCompleteForm] = useState(false);
  const [completeSummary, setCompleteSummary] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [checkedChecklist, setCheckedChecklist] = useState<Record<string, boolean>>({});

  useBodyScrollLock(Boolean(selection));

  // Reset sub-state when switching selection
  const selectionKey = selection
    ? selection.kind === 'work_order'
      ? `wo:${selection.jobId}`
      : selection.kind === 'callout'
      ? `cal:${selection.calloutId}`
      : selection.kind === 'asset'
      ? `ast:${selection.assetId}`
      : selection.kind === 'po'
      ? `po:${selection.poId}`
      : `ppm:${selection.pack.asset.id}:${selection.pack.weekNumber}`
    : '';

  useEffect(() => {
    setActiveTab('overview');
    setShowPauseForm(false);
    setShowCompleteForm(false);
    setPauseDetail('');
    setCompleteSummary('');
    setNoteInput('');
    setErrorMsg(null);
    setCheckedChecklist({});
  }, [selectionKey]);

  // Close on Escape
  useEffect(() => {
    if (!selection) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selection, onClose]);

  const activeWorkOrder = useMemo(
    () =>
      selection?.kind === 'work_order'
        ? reactiveJobs.find((j) => j.id === selection.jobId) || null
        : null,
    [selection, reactiveJobs]
  );

  const activeCallout = useMemo(
    () =>
      selection?.kind === 'callout'
        ? callouts.find((c) => c.id === selection.calloutId) || null
        : null,
    [selection, callouts]
  );

  const activeAsset = useMemo(() => {
    if (!selection) return null;
    if (selection.kind === 'asset') {
      return assets.find((a) => a.id === selection.assetId) || null;
    }
    if (selection.kind === 'ppm_week') {
      return assets.find((a) => a.id === selection.pack.asset.id) || selection.pack.asset;
    }
    if (selection.kind === 'work_order' && activeWorkOrder?.assetId) {
      return (
        assets.find(
          (a) =>
            a.id === activeWorkOrder.assetId ||
            (activeWorkOrder.assetCode &&
              a.assetCode.toLowerCase() === activeWorkOrder.assetCode.toLowerCase())
        ) || null
      );
    }
    if (selection.kind === 'callout' && activeCallout?.assetId) {
      return assets.find((a) => a.id === activeCallout.assetId) || null;
    }
    if (selection.kind === 'po') {
      const po = purchaseOrders.find((p) => p.id === selection.poId);
      if (po?.linkedAssetId || po?.linkedAssetCode) {
        return (
          assets.find(
            (a) =>
              (po.linkedAssetId && a.id === po.linkedAssetId) ||
              (po.linkedAssetCode && a.assetCode.toLowerCase() === po.linkedAssetCode.toLowerCase())
          ) || null
        );
      }
    }
    return null;
  }, [selection, assets, activeWorkOrder, activeCallout, purchaseOrders]);

  const activePo = useMemo(
    () =>
      selection?.kind === 'po'
        ? purchaseOrders.find((p) => p.id === selection.poId) || null
        : null,
    [selection, purchaseOrders]
  );

  const activePpmPack = selection?.kind === 'ppm_week' ? selection.pack : null;

  // Live timer tick for open Work Order
  useEffect(() => {
    if (!activeWorkOrder || activeWorkOrder.status === 'completed') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeWorkOrder?.id, activeWorkOrder?.status, activeWorkOrder?.isPaused]);

  const activeMembers = useMemo(
    () =>
      teamMembers
        .filter((m) => m.status !== 'suspended')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [teamMembers]
  );

  if (!selection) return null;

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setErrorMsg(null);
    setBusyAction(key);
    try {
      await fn();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action could not be completed.');
    } finally {
      setBusyAction(null);
    }
  };

  // Compute drawer accent edge & header metadata
  let accentColor = '#64748B';
  let kickerCode = '';
  let headline = '';
  let subline = '';

  if (selection.kind === 'work_order' && activeWorkOrder) {
    const sla = computeSlaCountdown(activeWorkOrder, nowMs);
    accentColor =
      activeWorkOrder.status === 'completed'
        ? '#059669'
        : activeWorkOrder.urgency === 'Emergency' || sla.breached
        ? '#DC2626'
        : activeWorkOrder.isPaused
        ? '#D97706'
        : '#64748B';
    kickerCode = activeWorkOrder.referenceNumber;
    headline = `${activeWorkOrder.category} · ${activeWorkOrder.site}`;
    subline = activeWorkOrder.location;
  } else if (selection.kind === 'callout' && activeCallout) {
    accentColor =
      activeCallout.status === 'closed'
        ? '#059669'
        : activeCallout.priority === 'Emergency'
        ? '#DC2626'
        : activeCallout.partsRequired
        ? '#D97706'
        : '#64748B';
    kickerCode = activeCallout.referenceNumber;
    headline = activeCallout.assetDescription || activeCallout.tradeCategory;
    subline = `${activeCallout.building} · ${activeCallout.location}`;
  } else if (selection.kind === 'asset' && activeAsset) {
    const isOverdue =
      Boolean(activeAsset.nextDueDate && activeAsset.nextDueDate !== 'Unscheduled') &&
      new Date(activeAsset.nextDueDate!).getTime() < Date.now();
    accentColor =
      isOverdue && activeAsset.sfg20Tier === 'Statutory'
        ? '#DC2626'
        : isOverdue
        ? '#D97706'
        : activeAsset.assetStatus === 'Active'
        ? '#059669'
        : '#64748B';
    kickerCode = activeAsset.assetCode;
    headline = activeAsset.assetDescription;
    subline = `${activeAsset.building} · ${activeAsset.location}`;
  } else if (selection.kind === 'po' && activePo) {
    accentColor =
      activePo.status === 'invoiced_matched' || activePo.status === 'goods_received'
        ? '#059669'
        : activePo.status === 'awaiting_approval' || activePo.status === 'on_hold'
        ? '#D97706'
        : '#64748B';
    kickerCode = activePo.poNumber;
    headline = activePo.title;
    subline = `${activePo.vendorName} · ${activePo.building}`;
  } else if (selection.kind === 'ppm_week' && activePpmPack) {
    accentColor =
      activePpmPack.status === 'overdue'
        ? '#DC2626'
        : activePpmPack.status === 'due_soon'
        ? '#D97706'
        : activePpmPack.status === 'completed'
        ? '#059669'
        : '#64748B';
    kickerCode = `W${String(activePpmPack.weekNumber).padStart(2, '0')} · ${activePpmPack.asset.assetCode}`;
    headline = activePpmPack.asset.assetDescription;
    subline = `${activePpmPack.task.task_frequency} PPM · Target ${activePpmPack.task.target_date}`;
  } else {
    return null;
  }

  const sfgCode = activeAsset ? getSFG20Code(activeAsset) : undefined;
  const sfgMeaning = sfgCode ? getSFG20Meaning(sfgCode) : undefined;

  const sfgChecklistItems = [
    {
      id: 'chk-isolation',
      label: 'Verify safe isolation, lock-out/tag-out, and permit-to-work clearance',
      detail: activeAsset?.permitRequired || 'Standard Safe System of Work',
    },
    {
      id: 'chk-sfg',
      label: `Execute SFG20 (${sfgCode || 'STD'}) ${activeAsset?.sfg20Tier || 'Statutory'} inspection protocol`,
      detail: sfgMeaning || 'Inspect mechanical/electrical safety interlocks and operational tolerances',
    },
    {
      id: 'chk-evidence',
      label: 'Record test readings, certificate reference, and return plant to normal auto state',
      detail: 'Required for immutable compliance audit trail',
    },
  ];

  const linkedPosForEntity = purchaseOrders.filter((p) => {
    if (activeWorkOrder && p.linkedWorkOrderRef === activeWorkOrder.referenceNumber) return true;
    if (activeCallout && p.linkedWorkOrderRef === activeCallout.referenceNumber) return true;
    if (activeAsset && (p.linkedAssetId === activeAsset.id || p.linkedAssetCode === activeAsset.assetCode))
      return true;
    return false;
  });

  const matchedContractor = activePo?.vendorId
    ? contractors.find((c) => c.id === activePo.vendorId)
    : activeAsset?.assignedTo
    ? contractors.find((c) => c.companyName === activeAsset.assignedTo)
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 transition-opacity"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Detail slide-over drawer"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        style={{ borderLeft: `4px solid ${accentColor}` }}
        className="w-full sm:w-[520px] max-w-full h-full bg-white border-l border-[#E2E8F0] m3-elevated-overlay flex flex-col animate-drawer-slide-in"
      >
        {/* Sticky Drawer Header */}
        <div className="px-5 pt-4 pb-3 border-b border-[#E2E8F0] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-900">{kickerCode}</span>
                {activeWorkOrder && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-mono font-semibold ${
                        computeSlaCountdown(activeWorkOrder, nowMs).breached
                          ? 'text-red-700'
                          : 'text-[#0F766E]'
                      }`}
                    >
                      {computeSlaCountdown(activeWorkOrder, nowMs).label}
                    </span>
                  </>
                )}
                {activePo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatGbp(activePo.amountGbp)}
                    </span>
                  </>
                )}
              </div>
              <h3 className="text-base font-semibold text-slate-900 mt-1 leading-snug">
                {headline}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                <span className="truncate">{subline}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
              aria-label="Close detail drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3-Tab Segmented Bar */}
          <div className="mt-3 flex items-center gap-1 border-t border-[#E2E8F0] pt-2.5">
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'compliance', label: 'Compliance / SFG20' },
                { id: 'activity', label: 'Activity & Parts Log' },
              ] as Array<{ id: DrawerTab; label: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#F0FDFA] text-[#0F766E] font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-2">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-red-600 hover:text-red-900 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* WORK ORDER OVERVIEW */}
              {selection.kind === 'work_order' && activeWorkOrder && (
                <>
                  <div className="grid grid-cols-2 gap-3 p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs">
                    <div>
                      <div className="text-slate-500">Status</div>
                      <div className="font-semibold text-slate-900 mt-0.5 capitalize">
                        {activeWorkOrder.isPaused
                          ? `Paused · ${activeWorkOrder.pauseReason || 'Hold'}`
                          : activeWorkOrder.status}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Priority</div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {activeWorkOrder.urgency}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Work Timer</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5">
                        {formatWorkDurationClock(computeElapsedWorkSeconds(activeWorkOrder, nowMs))}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Logged</div>
                      <div className="font-mono text-slate-700 mt-0.5">
                        {formatIsoShort(activeWorkOrder.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-500 mb-1">Fault Description</div>
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {activeWorkOrder.description}
                    </p>
                  </div>

                  {/* Inline Engineer Assignment */}
                  <div className="pt-3 border-t border-[#E2E8F0]">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Assigned Engineer
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        disabled={!canManageJobs || busyAction === 'assign'}
                        value={
                          activeMembers.find(
                            (m) =>
                              (activeWorkOrder.assignedEngineerId &&
                                m.id === activeWorkOrder.assignedEngineerId) ||
                              (activeWorkOrder.assignedEngineerUsername &&
                                m.username.toLowerCase() ===
                                  activeWorkOrder.assignedEngineerUsername.toLowerCase()) ||
                              (activeWorkOrder.assignedEngineerName &&
                                m.name.toLowerCase() ===
                                  activeWorkOrder.assignedEngineerName.toLowerCase())
                          )?.id || ''
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) {
                            void runAction('assign', () => onAssignJob(activeWorkOrder, null));
                            return;
                          }
                          const member = activeMembers.find((m) => m.id === val);
                          if (!member) return;
                          void runAction('assign', () =>
                            onAssignJob(activeWorkOrder, {
                              id: member.id,
                              username: member.username,
                              name: member.name,
                            })
                          );
                        }}
                        className="flex-1 px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-lg text-slate-900 focus:outline-none focus:border-[#0F766E] disabled:bg-slate-50"
                      >
                        <option value="">Unassigned (Open Queue)</option>
                        {activeMembers.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.role})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {activeAsset && (
                    <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500">Linked Asset</div>
                        <div className="text-xs font-medium text-slate-900 mt-0.5 truncate">
                          <span className="font-mono font-semibold">{activeAsset.assetCode}</span> ·{' '}
                          {activeAsset.assetDescription}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectAsset(activeAsset.id)}
                        className="px-2.5 py-1.5 text-xs font-medium text-[#0F766E] hover:bg-[#F0FDFA] rounded-md cursor-pointer whitespace-nowrap"
                      >
                        Inspect Asset
                      </button>
                    </div>
                  )}

                  {/* Inline Pause Drawer Form */}
                  {showPauseForm && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runAction('pause', async () => {
                          await onPauseJob(activeWorkOrder, pauseReason, pauseDetail);
                          setShowPauseForm(false);
                          setPauseDetail('');
                        });
                      }}
                      className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-lg space-y-2.5"
                    >
                      <div className="text-xs font-semibold text-amber-900">Pause Work Timer</div>
                      <select
                        value={pauseReason}
                        onChange={(e) => setPauseReason(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-amber-300 rounded-md focus:outline-none"
                      >
                        {PAUSE_REASON_PRESETS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={pauseDetail}
                        onChange={(e) => setPauseDetail(e.target.value)}
                        placeholder="Optional parts or access note..."
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-amber-300 rounded-md focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowPauseForm(false)}
                          className="px-2.5 py-1 text-xs text-slate-600 hover:bg-white rounded cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={busyAction === 'pause'}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-md cursor-pointer"
                        >
                          Confirm Pause
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Inline Complete Form */}
                  {showCompleteForm && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runAction('complete', async () => {
                          await onCompleteJob(
                            activeWorkOrder,
                            completeSummary || 'Breakdown resolved and verified.'
                          );
                          setShowCompleteForm(false);
                          setCompleteSummary('');
                        });
                      }}
                      className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-lg space-y-2.5"
                    >
                      <div className="text-xs font-semibold text-emerald-900">
                        Resolution &amp; Sign-Off Summary
                      </div>
                      <textarea
                        rows={3}
                        required
                        value={completeSummary}
                        onChange={(e) => setCompleteSummary(e.target.value)}
                        placeholder="Describe repair performed, parts fitted, and verification tests..."
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-300 rounded-md focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCompleteForm(false)}
                          className="px-2.5 py-1 text-xs text-slate-600 hover:bg-white rounded cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={busyAction === 'complete'}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md cursor-pointer"
                        >
                          Complete &amp; Verify
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}

              {/* CALLOUT OVERVIEW */}
              {selection.kind === 'callout' && activeCallout && (
                <>
                  <div className="grid grid-cols-2 gap-3 p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs">
                    <div>
                      <div className="text-slate-500">Status</div>
                      <div className="font-semibold text-slate-900 mt-0.5 capitalize">
                        {activeCallout.status}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Priority</div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {activeCallout.priority}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Contractor / Team</div>
                      <div className="font-medium text-slate-900 mt-0.5">
                        {activeCallout.assignedEngineerName || activeCallout.contractorName}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Logged</div>
                      <div className="font-mono text-slate-700 mt-0.5">
                        {formatIsoShort(activeCallout.calloutDateTime)}
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500 mb-1">Defect Description</div>
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {activeCallout.defectDescription}
                    </p>
                  </div>
                  {activeCallout.partsRequired && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs">
                      <div className="font-semibold text-amber-900">Parts Required</div>
                      <p className="text-amber-800 mt-0.5">{activeCallout.partsRequired}</p>
                    </div>
                  )}
                  {activeCallout.temporaryMitigations && (
                    <div>
                      <div className="text-xs font-medium text-slate-500 mb-1">
                        Temporary Mitigations
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {activeCallout.temporaryMitigations}
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* ASSET OVERVIEW */}
              {selection.kind === 'asset' && activeAsset && (
                <>
                  <div className="grid grid-cols-2 gap-3 p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs">
                    <div>
                      <div className="text-slate-500">Status</div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {activeAsset.assetStatus}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">System</div>
                      <div className="font-medium text-slate-900 mt-0.5">
                        {activeAsset.assetSystem}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">PPM Frequency</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5">
                        {activeAsset.ppmFrequency}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Next Due Date</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5">
                        {activeAsset.nextDueDate || 'Unscheduled'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Servicing Partner</div>
                      <div className="font-medium text-slate-900 mt-0.5">
                        {activeAsset.assignedTo || 'Unassigned'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Last Completed</div>
                      <div className="font-mono text-slate-700 mt-0.5">
                        {activeAsset.lastCompletedDate || '—'}
                      </div>
                    </div>
                  </div>
                  {activeAsset.maintenanceNotes && (
                    <div>
                      <div className="text-xs font-medium text-slate-500 mb-1">
                        Technical Maintenance Notes
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {activeAsset.maintenanceNotes}
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* PO OVERVIEW */}
              {selection.kind === 'po' && activePo && (
                <>
                  <div className="grid grid-cols-2 gap-3 p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs">
                    <div>
                      <div className="text-slate-500">Status</div>
                      <div className="font-semibold text-slate-900 mt-0.5 capitalize">
                        {activePo.status.replace('_', ' ')}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Total Value</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5">
                        {formatGbp(activePo.amountGbp)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Cost Centre</div>
                      <div className="font-mono text-slate-800 mt-0.5">{activePo.costCentre}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Requested By</div>
                      <div className="font-medium text-slate-800 mt-0.5">{activePo.requestedBy}</div>
                    </div>
                    {activePo.grnNumber && (
                      <div>
                        <div className="text-slate-500">GRN Number</div>
                        <div className="font-mono font-semibold text-emerald-700 mt-0.5">
                          {activePo.grnNumber}
                        </div>
                      </div>
                    )}
                    {activePo.invoiceNumber && (
                      <div>
                        <div className="text-slate-500">Invoice Ref</div>
                        <div className="font-mono font-semibold text-emerald-700 mt-0.5">
                          {activePo.invoiceNumber}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-500 mb-2">PO Line Items</div>
                    <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
                      {activePo.lineItems.map((li) => (
                        <div
                          key={li.id}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-slate-800">{li.description}</div>
                            <div className="font-mono text-[11px] text-slate-400">
                              Qty {li.quantity} × {formatGbp(li.unitPrice)}
                            </div>
                          </div>
                          <div className="font-mono font-semibold text-slate-900 shrink-0">
                            {formatGbp(li.quantity * li.unitPrice)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* 52-WEEK PPM JOB PACK OVERVIEW */}
              {selection.kind === 'ppm_week' && activePpmPack && (
                <>
                  <div className="grid grid-cols-2 gap-3 p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs">
                    <div>
                      <div className="text-slate-500">Schedule Window</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5">
                        W{String(activePpmPack.weekNumber).padStart(2, '0')} · {activePpmPack.year}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Target Date</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5">
                        {activePpmPack.task.target_date}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Frequency</div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {activePpmPack.task.task_frequency}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Estimated Effort</div>
                      <div className="font-mono text-slate-900 mt-0.5">
                        {activePpmPack.task.estimated_hours ?? activePpmPack.asset.estimatedHours ?? 1.5} hrs
                      </div>
                    </div>
                    <div className="col-span-2">
                      <div className="text-slate-500">Assigned Servicing Partner</div>
                      <div className="font-medium text-slate-900 mt-0.5">
                        {activePpmPack.asset.assignedTo || 'In-House Estates'}
                      </div>
                    </div>
                  </div>

                  {activePpmPack.asset.maintenanceNotes && (
                    <div>
                      <div className="text-xs font-medium text-slate-500 mb-1">
                        Job Pack Instructions
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {activePpmPack.asset.maintenanceNotes}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 2: COMPLIANCE / SFG20 CHECKLIST */}
          {activeTab === 'compliance' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2.5 p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs">
                <div>
                  <div className="text-slate-500">SFG20 Tier</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {activeAsset?.sfg20Tier || activePo?.sfg20Tier || 'Mandatory'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">SFG20 Code</div>
                  <div className="font-mono font-semibold text-slate-900 mt-0.5">
                    {sfgCode || 'STD-00'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">BSRIA Risk</div>
                  <div className="font-mono font-semibold text-slate-900 mt-0.5">
                    {activeAsset
                      ? `${activeAsset.bsriaRisk}${activeAsset.bsriaScore ? ` (${activeAsset.bsriaScore})` : ''}`
                      : 'Assessed'}
                  </div>
                </div>
              </div>

              {matchedContractor && (
                <div className="p-3 bg-white border border-[#E2E8F0] rounded-lg text-xs space-y-1">
                  <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                    <span>Contractor Compliance · {matchedContractor.companyName}</span>
                  </div>
                  <div className="text-slate-500 flex items-center gap-2 flex-wrap">
                    <span>SLA: {matchedContractor.slaLevel || 'Standard'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      Insurance: {matchedContractor.insuranceExpiry || 'Verified'}
                    </span>
                  </div>
                </div>
              )}

              <div>
                <div className="text-xs font-semibold text-slate-900 mb-2">
                  SFG20 Compliance &amp; Safety Checklist
                </div>
                <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
                  {sfgChecklistItems.map((item) => {
                    const checked = Boolean(checkedChecklist[item.id]);
                    return (
                      <label
                        key={item.id}
                        className="flex items-start gap-2.5 p-3 hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCheckedChecklist((prev) => ({
                              ...prev,
                              [item.id]: !prev[item.id],
                            }))
                          }
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                        />
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-medium ${
                              checked ? 'line-through text-slate-400' : 'text-slate-800'
                            }`}
                          >
                            {item.label}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{item.detail}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ACTIVITY & PARTS LOG */}
          {activeTab === 'activity' && (
            <div className="space-y-4">
              {/* Linked Purchase Orders */}
              {selection.kind !== 'po' && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-900">
                      Linked Parts &amp; Purchase Orders ({linkedPosForEntity.length})
                    </span>
                    {onRaisePoForWorkOrder && (
                      <button
                        type="button"
                        onClick={() =>
                          onRaisePoForWorkOrder(
                            activeWorkOrder?.referenceNumber ||
                              activeCallout?.referenceNumber ||
                              activeAsset?.assetCode ||
                              '',
                            activeAsset?.assetCode,
                            activeWorkOrder?.site || activeAsset?.building
                          )
                        }
                        className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
                      >
                        + Raise PO
                      </button>
                    )}
                  </div>
                  {linkedPosForEntity.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
                      No purchase orders linked yet.
                    </div>
                  ) : (
                    <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
                      {linkedPosForEntity.map((po) => (
                        <div
                          key={po.id}
                          className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-semibold text-slate-900">
                              {po.poNumber} · {formatGbp(po.amountGbp)}
                            </div>
                            <div className="text-slate-600 truncate">{po.title}</div>
                          </div>
                          <span className="text-[11px] font-medium text-slate-600 capitalize shrink-0">
                            {po.status.replace('_', ' ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Work Order Add Note + Timeline */}
              {selection.kind === 'work_order' && activeWorkOrder && (
                <>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!noteInput.trim()) return;
                      void runAction('note', async () => {
                        await onAddJobNote(activeWorkOrder, noteInput);
                        setNoteInput('');
                      });
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Add engineer log note or parts update..."
                      className="flex-1 px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                    <button
                      type="submit"
                      disabled={busyAction === 'note' || !noteInput.trim()}
                      className="px-3 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg cursor-pointer inline-flex items-center gap-1"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Log</span>
                    </button>
                  </form>

                  <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
                    {activeWorkOrder.notes.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500 text-center">
                        No timeline updates logged yet.
                      </div>
                    ) : (
                      [...activeWorkOrder.notes].reverse().map((note) => (
                        <div key={note.id} className="p-3 text-xs">
                          <div className="flex items-center justify-between gap-2 text-slate-500">
                            <span className="font-semibold text-slate-800">{note.authorName}</span>
                            <span className="font-mono text-[11px]">
                              {formatIsoShort(note.createdAt)}
                            </span>
                          </div>
                          <p className="text-slate-700 mt-1 leading-relaxed">{note.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              {/* Asset / PPM Maintenance History */}
              {(selection.kind === 'asset' || selection.kind === 'ppm_week') && activeAsset && (
                <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
                  {!activeAsset.maintenanceLogs || activeAsset.maintenanceLogs.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      No historical maintenance logs recorded yet.
                    </div>
                  ) : (
                    activeAsset.maintenanceLogs.slice(0, 15).map((log) => (
                      <div key={log.id} className="p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-slate-900">
                            {log.completedDate}
                            {log.workOrderNumber ? ` · ${log.workOrderNumber}` : ''}
                          </span>
                          <span className="text-emerald-700 font-medium">
                            {log.conditionFound || 'Completed'}
                          </span>
                        </div>
                        <p className="text-slate-700 mt-1">{log.notes}</p>
                        {log.performedBy && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            By {log.performedBy}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* PO Audit Trail */}
              {selection.kind === 'po' && activePo && (
                <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
                  {[...activePo.auditLog].reverse().map((entry) => (
                    <div key={entry.id} className="p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{entry.action}</span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {formatIsoShort(entry.timestamp)}
                        </span>
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        {entry.actor}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Primary Action Footer */}
        <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2 shrink-0 flex-wrap">
          {selection.kind === 'work_order' && activeWorkOrder && (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                {activeWorkOrder.status === 'reported' && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void runAction('start', () => onStartJob(activeWorkOrder))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Start Work</span>
                  </button>
                )}

                {activeWorkOrder.status === 'ongoing' && !activeWorkOrder.isPaused && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('overview');
                        setShowCompleteForm(false);
                        setShowPauseForm(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('overview');
                        setShowPauseForm(false);
                        setShowCompleteForm(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Complete &amp; Verify</span>
                    </button>
                  </>
                )}

                {activeWorkOrder.status === 'ongoing' && activeWorkOrder.isPaused && (
                  <>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void runAction('resume', () => onResumeJob(activeWorkOrder))}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Resume Timer</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('overview');
                        setShowCompleteForm(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Complete</span>
                    </button>
                  </>
                )}

                {activeWorkOrder.status === 'completed' && canManageJobs && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runAction('reopen', () =>
                        onReopenJob(activeWorkOrder, 'Reopened from slide-over drawer.')
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-[#E2E8F0] rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reopen</span>
                  </button>
                )}
              </div>

              {onDeleteJob && canManageJobs && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    void runAction('delete', async () => {
                      await onDeleteJob(activeWorkOrder);
                      onClose();
                    })
                  }
                  className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                  title="Delete Work Order"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </>
          )}

          {selection.kind === 'callout' && activeCallout && (
            <div className="flex items-center gap-2 w-full justify-between">
              <button
                type="button"
                onClick={() => onOpenUpdateCallout(activeCallout)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Update Callout Status</span>
              </button>
              {activeAsset && (
                <button
                  type="button"
                  onClick={() => onSelectAsset(activeAsset.id)}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Open Asset
                </button>
              )}
            </div>
          )}

          {selection.kind === 'asset' && activeAsset && (
            <div className="flex items-center gap-2 w-full justify-between flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onCompletePpmAsset(activeAsset, activeAsset.assignedTo)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark PPM Done</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEditAsset(activeAsset)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onLogBreakdownForAsset(activeAsset)}
                  className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Breakdown</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenQRSticker(activeAsset)}
                  className="p-2 text-slate-600 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-lg cursor-pointer"
                  title="Print QR Tag"
                >
                  <QrCode className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {selection.kind === 'po' && activePo && (
            <div className="flex items-center gap-2 w-full justify-between">
              <div className="flex items-center gap-2">
                {activePo.status === 'awaiting_approval' && (
                  <button
                    type="button"
                    disabled={!canManageJobs}
                    onClick={() => onTransitionPo(activePo, 'approved', 'Approved from detail drawer.')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Approve PO</span>
                  </button>
                )}
                {activePo.status === 'approved' && (
                  <button
                    type="button"
                    onClick={() => onTransitionPo(activePo, 'goods_received', 'GRN confirmed on site.')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>Record GRN</span>
                  </button>
                )}
                {activePo.status === 'goods_received' && (
                  <button
                    type="button"
                    onClick={() => onTransitionPo(activePo, 'invoiced_matched', 'Two-way invoice match completed.')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>Match Invoice</span>
                  </button>
                )}
                {activePo.status === 'invoiced_matched' && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Reconciled &amp; Verified</span>
                  </span>
                )}
              </div>
              {activePo.status !== 'invoiced_matched' && activePo.status !== 'on_hold' && (
                <button
                  type="button"
                  onClick={() => onTransitionPo(activePo, 'on_hold', 'Placed on hold from drawer.')}
                  className="px-3 py-2 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer"
                >
                  Place On Hold
                </button>
              )}
            </div>
          )}

          {selection.kind === 'ppm_week' && activePpmPack && (
            <div className="flex items-center gap-2 w-full justify-between">
              <button
                type="button"
                onClick={() => {
                  const monthStr = activePpmPack.task.target_date.slice(0, 7);
                  onCompletePpmAsset(activePpmPack.asset, activePpmPack.asset.assignedTo, monthStr);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Complete W{String(activePpmPack.weekNumber).padStart(2, '0')} PPM</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectAsset(activePpmPack.asset.id)}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Inspect Asset
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
