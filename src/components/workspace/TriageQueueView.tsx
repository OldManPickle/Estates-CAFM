import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  Pause,
  Play,
  Plus,
  Receipt,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import {
  AssetItem,
  CalloutRecord,
  ManagedTeamMember,
} from '../../types';
import { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { PurchaseOrderRecord, PurchaseOrderStatus } from '../../types/purchaseOrder';
import { PulseFilterKey } from './PulseExceptionStrip';
import { DrawerSelection } from './MasterDetailDrawer';
import {
  computeElapsedWorkSeconds,
  formatWorkDurationClock,
} from '../../services/reactiveJobsService';

type TriageCategory = 'all' | 'breakdowns' | 'statutory_ppm' | 'po_approvals' | 'completed';

interface TriageQueueViewProps {
  reactiveJobs: ReactiveBreakdownJob[];
  callouts: CalloutRecord[];
  assets: AssetItem[];
  purchaseOrders: PurchaseOrderRecord[];
  teamMembers: ManagedTeamMember[];
  activeCompanyName: string;
  canManageJobs: boolean;
  globalSearchQuery: string;
  activeSiteFilter: string;
  pulseFilter: PulseFilterKey;
  onClearPulseFilter: () => void;
  onOpenDrawer: (selection: DrawerSelection) => void;
  onLogBreakdown: () => void;
  // Inline quick-triage actions
  onAssignJob: (
    job: ReactiveBreakdownJob,
    engineer: { id?: string; username?: string; name: string } | null
  ) => Promise<void>;
  onStartJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onResumeJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onCompleteJob: (job: ReactiveBreakdownJob, summary: string) => Promise<void>;
  onCompletePpmAsset: (asset: AssetItem) => void;
  onTransitionPo: (po: PurchaseOrderRecord, nextStatus: PurchaseOrderStatus, note?: string) => void;
}

function formatGbp(amount: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
  }).format(amount);
}

function getSlaInfo(job: ReactiveBreakdownJob, nowMs: number): {
  text: string;
  breached: boolean;
  isUrgent: boolean;
} {
  if (job.status === 'completed') {
    return { text: 'Closed', breached: false, isUrgent: false };
  }
  const createdMs = new Date(job.createdAt).getTime();
  if (Number.isNaN(createdMs)) {
    return { text: 'Active', breached: false, isUrgent: job.urgency !== 'Routine' };
  }
  const targetHours =
    job.urgency === 'Emergency' ? 4 : job.urgency === 'Urgent' ? 24 : 72;
  const dueMs = createdMs + targetHours * 3600 * 1000;
  const diffMs = dueMs - nowMs;
  const absMins = Math.floor(Math.abs(diffMs) / 60000);
  const h = Math.floor(absMins / 60);
  const m = absMins % 60;

  if (diffMs < 0) {
    return {
      text: `-${h}h ${String(m).padStart(2, '0')}m`,
      breached: true,
      isUrgent: true,
    };
  }
  return {
    text: `${h}h ${String(m).padStart(2, '0')}m`,
    breached: false,
    isUrgent: job.urgency === 'Emergency' || job.urgency === 'Urgent' || diffMs < 4 * 3600 * 1000,
  };
}

function isAssetOverdue(asset: AssetItem, todayIso: string): boolean {
  if (asset.isVirtualParent) return false;
  if (asset.assetStatus === 'Decommissioned' || asset.assetStatus === 'Redundant' || asset.assetStatus === 'Inactive') {
    return false;
  }
  if (!asset.nextDueDate || asset.nextDueDate === 'Unscheduled') return false;
  const normalized = asset.nextDueDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return false;
  return normalized < todayIso;
}

function isAssetDueSoon(asset: AssetItem, todayIso: string, cutoffIso: string): boolean {
  if (asset.isVirtualParent) return false;
  if (asset.assetStatus === 'Decommissioned' || asset.assetStatus === 'Redundant' || asset.assetStatus === 'Inactive') {
    return false;
  }
  if (!asset.nextDueDate || asset.nextDueDate === 'Unscheduled') return false;
  const normalized = asset.nextDueDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return false;
  return normalized >= todayIso && normalized <= cutoffIso;
}

type FeedRow =
  | {
      kind: 'work_order';
      id: string;
      sortWeight: number;
      timestampMs: number;
      accent: '#DC2626' | '#D97706' | '#059669' | '#64748B';
      job: ReactiveBreakdownJob;
      sla: { text: string; breached: boolean; isUrgent: boolean };
    }
  | {
      kind: 'callout';
      id: string;
      sortWeight: number;
      timestampMs: number;
      accent: '#DC2626' | '#D97706' | '#059669' | '#64748B';
      callout: CalloutRecord;
    }
  | {
      kind: 'ppm_asset';
      id: string;
      sortWeight: number;
      timestampMs: number;
      accent: '#DC2626' | '#D97706' | '#059669' | '#64748B';
      asset: AssetItem;
      overdue: boolean;
    }
  | {
      kind: 'po';
      id: string;
      sortWeight: number;
      timestampMs: number;
      accent: '#DC2626' | '#D97706' | '#059669' | '#64748B';
      po: PurchaseOrderRecord;
    };

export const TriageQueueView: React.FC<TriageQueueViewProps> = ({
  reactiveJobs,
  callouts,
  assets,
  purchaseOrders,
  teamMembers,
  activeCompanyName,
  canManageJobs,
  globalSearchQuery,
  activeSiteFilter,
  pulseFilter,
  onClearPulseFilter,
  onOpenDrawer,
  onLogBreakdown,
  onAssignJob,
  onStartJob,
  onResumeJob,
  onCompleteJob,
  onCompletePpmAsset,
  onTransitionPo,
}) => {
  const [category, setCategory] = useState<TriageCategory>('all');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);
  const soonCutoffIso = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  }, []);

  const assignableEngineers = useMemo(() => {
    return teamMembers.filter((m) => m.status !== 'suspended');
  }, [teamMembers]);

  const query = globalSearchQuery.trim().toLowerCase();

  const { feedRows, counts } = useMemo(() => {
    const rows: FeedRow[] = [];

    const mirroredCalloutIds = new Set<string>();
    const mirroredRefNumbers = new Set<string>();
    for (const j of reactiveJobs) {
      if (j.id.startsWith('callout-')) {
        mirroredCalloutIds.add(j.id.replace('callout-', ''));
      }
      if (j.referenceNumber) mirroredRefNumbers.add(j.referenceNumber.toLowerCase());
    }

    let openBreakdowns = 0;
    let overdueStatutory = 0;
    let pendingPoCount = 0;
    let completedCount = 0;

    // 1. Reactive Jobs
    for (const job of reactiveJobs) {
      if (activeSiteFilter !== 'All' && (job.site || '') !== activeSiteFilter) continue;

      const isClosed = job.status === 'completed';
      if (isClosed) completedCount += 1;
      else openBreakdowns += 1;

      const sla = getSlaInfo(job, nowMs);
      const isEmergencyOrBreach = !isClosed && (sla.breached || job.urgency === 'Emergency');
      const isUnassignedUrgent =
        !isClosed &&
        !job.assignedEngineerId &&
        !job.assignedEngineerName &&
        (job.urgency === 'Emergency' || job.urgency === 'Urgent');
      const isAwaiting = !isClosed && job.isPaused;

      const accent: '#DC2626' | '#D97706' | '#059669' | '#64748B' = isClosed
        ? '#059669'
        : isEmergencyOrBreach || isUnassignedUrgent
        ? '#DC2626'
        : isAwaiting
        ? '#D97706'
        : '#64748B';

      if (pulseFilter === 'statutory_overdue') continue;
      if (pulseFilter === 'awaiting_po') continue;
      if (pulseFilter === 'unassigned_urgent' && !isUnassignedUrgent) continue;
      if (pulseFilter === 'sla_breach' && !isEmergencyOrBreach) continue;

      if (!pulseFilter) {
        if (category === 'completed' && !isClosed) continue;
        if (category === 'all' && isClosed) continue;
        if (category === 'breakdowns' && isClosed) continue;
        if (category === 'statutory_ppm' || category === 'po_approvals') continue;
      }

      if (query) {
        const hay = [
          job.referenceNumber,
          job.description,
          job.assetCode,
          job.assetDescription,
          job.site,
          job.location,
          job.assignedEngineerName,
          job.urgency,
          job.status,
          job.category,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(query)) continue;
      }

      const sortWeight = isClosed
        ? 10
        : sla.breached
        ? 100
        : job.urgency === 'Emergency'
        ? 95
        : isUnassignedUrgent
        ? 90
        : isAwaiting
        ? 70
        : job.urgency === 'Urgent'
        ? 65
        : 50;

      rows.push({
        kind: 'work_order',
        id: `wo-${job.id}`,
        sortWeight,
        timestampMs: new Date(job.updatedAt || job.createdAt).getTime() || 0,
        accent,
        job,
        sla,
      });
    }

    // 2. Non-mirrored Callouts
    for (const c of callouts) {
      if (mirroredCalloutIds.has(c.id)) continue;
      if (c.referenceNumber && mirroredRefNumbers.has(c.referenceNumber.toLowerCase())) continue;
      if (activeSiteFilter !== 'All' && (c.building || '') !== activeSiteFilter) continue;

      const isClosed = c.status === 'closed' || c.isResolved;
      if (isClosed) completedCount += 1;
      else openBreakdowns += 1;

      const isUrgent = !isClosed && (c.priority === 'Emergency' || c.priority === 'Urgent');
      const isUnassignedUrgent =
        !isClosed && isUrgent && !c.contractorName && !c.assignedEngineerName;
      const isEmergency = !isClosed && c.priority === 'Emergency';

      if (pulseFilter === 'statutory_overdue' || pulseFilter === 'awaiting_po') continue;
      if (pulseFilter === 'unassigned_urgent' && !isUnassignedUrgent) continue;
      if (pulseFilter === 'sla_breach' && !isEmergency) continue;

      if (!pulseFilter) {
        if (category === 'completed' && !isClosed) continue;
        if (category === 'all' && isClosed) continue;
        if (category === 'breakdowns' && isClosed) continue;
        if (category === 'statutory_ppm' || category === 'po_approvals') continue;
      }

      if (query) {
        const hay = [
          c.referenceNumber,
          c.defectDescription,
          c.assetCode,
          c.assetDescription,
          c.building,
          c.location,
          c.contractorName,
          c.assignedEngineerName,
          c.status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(query)) continue;
      }

      const accent: '#DC2626' | '#D97706' | '#059669' | '#64748B' = isClosed
        ? '#059669'
        : isEmergency || isUnassignedUrgent
        ? '#DC2626'
        : c.partsRequired
        ? '#D97706'
        : '#64748B';

      rows.push({
        kind: 'callout',
        id: `cal-${c.id}`,
        sortWeight: isClosed ? 10 : isEmergency ? 92 : isUnassignedUrgent ? 88 : 55,
        timestampMs: new Date(c.calloutDateTime).getTime() || 0,
        accent,
        callout: c,
      });
    }

    // 3. Overdue & Due-Soon Statutory / Mandatory PPMs
    for (const asset of assets) {
      if (activeSiteFilter !== 'All' && (asset.building || '') !== activeSiteFilter) continue;
      const overdue = isAssetOverdue(asset, todayIso);
      const dueSoon = !overdue && isAssetDueSoon(asset, todayIso, soonCutoffIso);
      const isStatutoryOverdue = overdue && asset.sfg20Tier === 'Statutory';
      if (isStatutoryOverdue) overdueStatutory += 1;

      if (!overdue && !dueSoon) continue;

      if (
        pulseFilter === 'awaiting_po' ||
        pulseFilter === 'unassigned_urgent' ||
        pulseFilter === 'sla_breach'
      ) {
        continue;
      }
      if (pulseFilter === 'statutory_overdue' && !isStatutoryOverdue) continue;

      if (!pulseFilter) {
        if (category === 'breakdowns' || category === 'po_approvals' || category === 'completed') {
          continue;
        }
        if (category === 'all' && !overdue && asset.sfg20Tier !== 'Statutory') continue;
      }

      if (query) {
        const hay = [
          asset.assetCode,
          asset.assetDescription,
          asset.building,
          asset.location,
          asset.sfg20Code,
          asset.sfg20Tier,
          asset.assignedTo,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(query)) continue;
      }

      const accent: '#DC2626' | '#D97706' | '#059669' | '#64748B' = overdue
        ? '#DC2626'
        : asset.sfg20Tier === 'Statutory'
        ? '#D97706'
        : '#64748B';

      rows.push({
        kind: 'ppm_asset',
        id: `ppm-${asset.id}`,
        sortWeight: isStatutoryOverdue ? 96 : overdue ? 82 : 45,
        timestampMs: asset.nextDueDate ? new Date(asset.nextDueDate).getTime() : 0,
        accent,
        asset,
        overdue,
      });
    }

    // 4. Purchase Orders
    for (const po of purchaseOrders) {
      if (activeSiteFilter !== 'All' && (po.building || '') !== activeSiteFilter) continue;

      const needsApproval = po.status === 'awaiting_approval' || po.status === 'on_hold';
      const isClosedPo = po.status === 'invoiced_matched';
      if (needsApproval) pendingPoCount += 1;

      if (
        pulseFilter === 'statutory_overdue' ||
        pulseFilter === 'unassigned_urgent' ||
        pulseFilter === 'sla_breach'
      ) {
        continue;
      }
      if (pulseFilter === 'awaiting_po' && !needsApproval) continue;

      if (!pulseFilter) {
        if (category === 'breakdowns' || category === 'statutory_ppm') continue;
        if (category === 'po_approvals' && !needsApproval) continue;
        if (category === 'all' && !needsApproval) continue;
        if (category === 'completed' && !isClosedPo) continue;
      }

      if (query) {
        const hay = [
          po.poNumber,
          po.title,
          po.vendorName,
          po.linkedWorkOrderRef,
          po.linkedAssetCode,
          po.building,
          po.costCentre,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(query)) continue;
      }

      rows.push({
        kind: 'po',
        id: `po-${po.id}`,
        sortWeight: needsApproval ? 78 : 15,
        timestampMs: new Date(po.updatedAt || po.createdAt).getTime() || 0,
        accent: isClosedPo ? '#059669' : needsApproval ? '#D97706' : '#64748B',
        po,
      });
    }

    rows.sort((a, b) => {
      if (b.sortWeight !== a.sortWeight) return b.sortWeight - a.sortWeight;
      return b.timestampMs - a.timestampMs;
    });

    return {
      feedRows: rows,
      counts: {
        openBreakdowns,
        overdueStatutory,
        pendingPoCount,
        completedCount,
        totalActionable: openBreakdowns + overdueStatutory + pendingPoCount,
      },
    };
  }, [
    reactiveJobs,
    callouts,
    assets,
    purchaseOrders,
    activeSiteFilter,
    pulseFilter,
    category,
    query,
    nowMs,
    todayIso,
    soonCutoffIso,
  ]);

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  const tabs: Array<{ id: TriageCategory; label: string; count: number }> = [
    { id: 'all', label: 'Actionable Queue', count: counts.totalActionable },
    { id: 'breakdowns', label: 'Breakdowns', count: counts.openBreakdowns },
    { id: 'statutory_ppm', label: 'Statutory PPM', count: counts.overdueStatutory },
    { id: 'po_approvals', label: 'PO Approvals', count: counts.pendingPoCount },
    { id: 'completed', label: 'Completed', count: counts.completedCount },
  ];

  return (
    <div id="triage-queue-view" className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-[#0F766E]">{activeCompanyName} · Operations</div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Triage Queue</h1>
        </div>

        <button
          type="button"
          onClick={onLogBreakdown}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Log Breakdown</span>
        </button>
      </div>

      {/* Compact 4-Metric Operational Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            onClearPulseFilter();
            setCategory('breakdowns');
          }}
          className="text-left bg-white border border-[#E2E8F0] border-l-4 border-l-[#DC2626] rounded-lg px-3.5 py-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-medium text-slate-500">Active Breakdowns</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-mono font-semibold text-slate-900">
              {counts.openBreakdowns}
            </span>
            <Wrench className="w-4 h-4 text-slate-400" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onClearPulseFilter();
            setCategory('statutory_ppm');
          }}
          className="text-left bg-white border border-[#E2E8F0] border-l-4 border-l-[#DC2626] rounded-lg px-3.5 py-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-medium text-slate-500">Statutory Overdue</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-mono font-semibold text-[#DC2626]">
              {counts.overdueStatutory}
            </span>
            <ShieldAlert className="w-4 h-4 text-[#DC2626]" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onClearPulseFilter();
            setCategory('po_approvals');
          }}
          className="text-left bg-white border border-[#E2E8F0] border-l-4 border-l-[#D97706] rounded-lg px-3.5 py-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-medium text-slate-500">POs Awaiting Approval</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-mono font-semibold text-[#D97706]">
              {counts.pendingPoCount}
            </span>
            <Receipt className="w-4 h-4 text-[#D97706]" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onClearPulseFilter();
            setCategory('completed');
          }}
          className="text-left bg-white border border-[#E2E8F0] border-l-4 border-l-[#059669] rounded-lg px-3.5 py-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-medium text-slate-500">Completed / Verified</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-mono font-semibold text-[#059669]">
              {counts.completedCount}
            </span>
            <CheckCircle2 className="w-4 h-4 text-[#059669]" />
          </div>
        </button>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E2E8F0] rounded-lg p-1.5">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = !pulseFilter && category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onClearPulseFilter();
                  setCategory(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#0F766E] text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-[#F8FAFC]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[11px] ${
                    isActive ? 'text-white/90' : 'text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {pulseFilter && (
          <div className="flex items-center gap-2 px-2 text-xs text-slate-600">
            <span>
              Pulse filter active:{' '}
              <strong className="text-slate-900">{pulseFilter.replace('_', ' ')}</strong>
            </span>
            <button
              type="button"
              onClick={onClearPulseFilter}
              className="text-[#0F766E] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              <X className="w-3 h-3" />
              Reset
            </button>
          </div>
        )}
      </div>

      {/* High-Velocity Feed Stream */}
      {feedRows.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-lg py-14 px-6 text-center">
          <CheckCircle2 className="w-8 h-8 text-[#059669] mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-900">Queue is clear</p>
          <p className="text-xs text-slate-500 mt-1">
            No items match your active triage filter. Switch tabs or clear search to inspect other operational records.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {feedRows.map((row) => {
            if (row.kind === 'work_order') {
              const { job, sla } = row;
              const elapsedSec = computeElapsedWorkSeconds(job, nowMs);
              const isClosed = job.status === 'completed';
              const isBusy = busyId === job.id;
              const statusLabel =
                job.status === 'completed'
                  ? 'Completed'
                  : job.status === 'ongoing'
                  ? job.isPaused
                    ? 'Paused'
                    : 'In Progress'
                  : job.assignedEngineerName
                  ? 'Assigned'
                  : 'Reported';

              return (
                <div
                  key={row.id}
                  onClick={() => onOpenDrawer({ kind: 'work_order', jobId: job.id })}
                  className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden hover:border-slate-300 transition-colors cursor-pointer"
                  style={{ borderLeftWidth: '4px', borderLeftColor: row.accent }}
                >
                  <div className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span className="font-mono font-semibold text-slate-900">
                          {job.referenceNumber}
                        </span>
                        {job.assetCode && (
                          <span className="font-mono text-slate-500">· {job.assetCode}</span>
                        )}
                        <span className="text-slate-300">|</span>
                        <span
                          className={`font-medium ${
                            job.urgency === 'Emergency'
                              ? 'text-[#DC2626]'
                              : job.urgency === 'Urgent'
                              ? 'text-[#D97706]'
                              : 'text-slate-600'
                          }`}
                        >
                          {job.urgency}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-600 font-medium">{statusLabel}</span>
                        {!isClosed && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span
                              className={`font-mono inline-flex items-center gap-1 ${
                                sla.breached ? 'text-[#DC2626] font-semibold' : 'text-slate-500'
                              }`}
                            >
                              <Clock className="w-3 h-3" />
                              SLA {sla.text}
                            </span>
                          </>
                        )}
                        {elapsedSec > 0 && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span className="font-mono text-slate-500">
                              Time {formatWorkDurationClock(elapsedSec)}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {job.description}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          {job.site || 'Estate'}
                          {job.location ? ` · ${job.location}` : ''}
                        </span>
                        {job.category && <span>{job.category}</span>}
                        {job.pauseReason && job.isPaused && (
                          <span className="text-[#D97706] font-medium">
                            Paused: {job.pauseReason}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Inline Quick-Triage Controls */}
                    <div
                      className="flex flex-wrap items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {!isClosed && canManageJobs && (
                        <select
                          aria-label={`Assign engineer to ${job.referenceNumber}`}
                          value={job.assignedEngineerId || job.assignedEngineerName || ''}
                          disabled={isBusy}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) {
                              runAction(job.id, () => onAssignJob(job, null));
                              return;
                            }
                            const member = assignableEngineers.find(
                              (m) => m.id === val || m.name === val
                            );
                            if (member) {
                              runAction(job.id, () =>
                                onAssignJob(job, {
                                  id: member.id,
                                  username: member.username,
                                  name: member.name,
                                })
                              );
                            }
                          }}
                          className="px-2 py-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-slate-700 focus:outline-none focus:border-[#0F766E] max-w-[165px]"
                        >
                          <option value="">Unassigned</option>
                          {assignableEngineers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                          {job.assignedEngineerName &&
                            !assignableEngineers.some(
                              (m) =>
                                m.id === job.assignedEngineerId ||
                                m.name === job.assignedEngineerName
                            ) && (
                              <option value={job.assignedEngineerName}>
                                {job.assignedEngineerName}
                              </option>
                            )}
                        </select>
                      )}

                      {!isClosed && !canManageJobs && (
                        <span className="text-xs text-slate-500 px-2">
                          {job.assignedEngineerName || 'Unassigned'}
                        </span>
                      )}

                      {job.status === 'reported' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runAction(job.id, () => onStartJob(job))}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Play className="w-3 h-3" />
                          <span>Start</span>
                        </button>
                      )}

                      {job.status === 'ongoing' && job.isPaused && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runAction(job.id, () => onResumeJob(job))}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#D97706] hover:bg-[#B45309] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Play className="w-3 h-3" />
                          <span>Resume</span>
                        </button>
                      )}

                      {job.status === 'ongoing' && !job.isPaused && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runAction(job.id, () =>
                              onCompleteJob(
                                job,
                                'Resolved and verified via operational triage queue.'
                              )
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3 h-3" />
                          <span>Complete</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            if (row.kind === 'callout') {
              const { callout } = row;
              return (
                <div
                  key={row.id}
                  onClick={() => onOpenDrawer({ kind: 'callout', calloutId: callout.id })}
                  className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden hover:border-slate-300 transition-colors cursor-pointer"
                  style={{ borderLeftWidth: '4px', borderLeftColor: row.accent }}
                >
                  <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-mono font-semibold text-slate-900">
                          {callout.referenceNumber}
                        </span>
                        {callout.assetCode && (
                          <span className="font-mono text-slate-500">· {callout.assetCode}</span>
                        )}
                        <span className="text-slate-300">|</span>
                        <span className="text-slate-600 font-medium">{callout.priority}</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-600 capitalize">{callout.status}</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {callout.defectDescription}
                      </div>
                      <div className="text-xs text-slate-500">
                        {callout.building}
                        {callout.location ? ` · ${callout.location}` : ''}
                        {callout.assignedEngineerName || callout.contractorName
                          ? ` · Assigned: ${callout.assignedEngineerName || callout.contractorName}`
                          : ' · Unassigned'}
                      </div>
                    </div>
                    <div className="text-xs font-medium text-[#0F766E] shrink-0">
                      Open Drawer →
                    </div>
                  </div>
                </div>
              );
            }

            if (row.kind === 'ppm_asset') {
              const { asset, overdue } = row;
              return (
                <div
                  key={row.id}
                  onClick={() => onOpenDrawer({ kind: 'asset', assetId: asset.id })}
                  className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden hover:border-slate-300 transition-colors cursor-pointer"
                  style={{ borderLeftWidth: '4px', borderLeftColor: row.accent }}
                >
                  <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-mono font-semibold text-slate-900">
                          {asset.assetCode}
                        </span>
                        {asset.sfg20Code && (
                          <span className="font-mono text-slate-500">· SFG20 {asset.sfg20Code}</span>
                        )}
                        <span className="text-slate-300">|</span>
                        <span
                          className={`font-semibold ${
                            overdue ? 'text-[#DC2626]' : 'text-[#D97706]'
                          }`}
                        >
                          {overdue ? 'PPM Overdue' : 'PPM Due Soon'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-600">{asset.sfg20Tier || 'Mandatory'}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono text-slate-500">
                          Due {asset.nextDueDate}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {asset.assetDescription}
                      </div>
                      <div className="text-xs text-slate-500">
                        {asset.building || 'Estate'}
                        {asset.location ? ` · ${asset.location}` : ''}
                        {asset.assignedTo ? ` · ${asset.assignedTo}` : ''}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onCompletePpmAsset(asset)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verify PPM</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            // PO Approval Row
            const { po } = row;
            const canApprove = po.status === 'awaiting_approval' || po.status === 'on_hold';
            const poStatusLabel =
              po.status === 'awaiting_approval'
                ? 'Awaiting Approval'
                : po.status === 'approved'
                ? 'Approved'
                : po.status === 'goods_received'
                ? 'GRN Verified'
                : po.status === 'invoiced_matched'
                ? 'Invoice Matched'
                : 'On Hold';

            return (
              <div
                key={row.id}
                onClick={() => onOpenDrawer({ kind: 'po', poId: po.id })}
                className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden hover:border-slate-300 transition-colors cursor-pointer"
                style={{ borderLeftWidth: '4px', borderLeftColor: row.accent }}
              >
                <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-slate-900">
                        {po.poNumber}
                      </span>
                      {po.linkedWorkOrderRef && (
                        <span className="font-mono text-slate-500">
                          · {po.linkedWorkOrderRef}
                        </span>
                      )}
                      {po.linkedAssetCode && (
                        <span className="font-mono text-slate-500">· {po.linkedAssetCode}</span>
                      )}
                      <span className="text-slate-300">|</span>
                      <span className="font-medium text-[#D97706]">{poStatusLabel}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {formatGbp(po.amountGbp)}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {po.title}
                    </div>
                    <div className="text-xs text-slate-500">
                      {po.vendorName} · {po.building || 'Estate'} · Cost Centre{' '}
                      <span className="font-mono">{po.costCentre}</span>
                    </div>
                  </div>

                  {canApprove && (
                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onTransitionPo(po, 'approved', 'Approved via operational triage queue.')
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve PO</span>
                      </button>
                      {po.status !== 'on_hold' && (
                        <button
                          type="button"
                          onClick={() =>
                            onTransitionPo(po, 'on_hold', 'Placed on hold pending commercial query.')
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-lg transition-colors cursor-pointer"
                        >
                          <Pause className="w-3 h-3" />
                          <span>Hold</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
