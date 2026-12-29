import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  FileCheck2,
  Maximize2,
  Minimize2,
  PhoneCall,
  Receipt,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AssetItem, AssetPpmRegime } from '../../types';
import type { DrawerStackEntry } from '../../hooks/useDrawerStack';
import { useConnectedRecords } from '../../hooks/useConnectedRecords';
import { formatGbp } from '../../services/jobCostingService';
import type {
  RelationalDataset,
  RelationalEntityType,
} from '../../utils/relationalGraph';
import type { PurchaseOrderPrefillContext } from '../finance/PurchaseOrderModal';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import { DrawerBreadcrumbBar } from '../shared/DrawerBreadcrumbBar';
import {
  LifecycleTraceabilityStrip,
  type TraceabilityNode,
} from '../shared/LifecycleTraceabilityStrip';
import {
  ConnectedRecordsPanel,
  type EntityLinkActionPayload,
} from '../shared/ConnectedRecordsPanel';

interface PpmScheduleDetailDrawerProps {
  isOpen: boolean;
  ppm: AssetPpmRegime | null;
  dataset: RelationalDataset;
  tenantId?: string;
  drawerStack?: DrawerStackEntry[];
  onStackBack?: () => void;
  onStackJumpTo?: (index: number) => void;
  onStackCloseAll?: () => void;
  onClose: () => void;
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenConnectionMap?: (type: RelationalEntityType, id: string, label?: string) => void;
  canLinkRecords?: boolean;
  onLinkRecord?: (payload: EntityLinkActionPayload) => void | Promise<void>;
  onUnlinkRecord?: (payload: EntityLinkActionPayload) => void | Promise<void>;
  onCompletePpm?: (asset: AssetItem, ppm: AssetPpmRegime) => void;
  onLogCalloutForPpm?: (asset: AssetItem, ppm: AssetPpmRegime) => void;
  onCreatePoForPpm?: (prefill: PurchaseOrderPrefillContext) => void;
}

export const PpmScheduleDetailDrawer: React.FC<PpmScheduleDetailDrawerProps> = ({
  isOpen,
  ppm,
  dataset,
  tenantId,
  drawerStack = [],
  onStackBack,
  onStackJumpTo,
  onStackCloseAll,
  onClose,
  onNavigateEntity,
  onOpenConnectionMap,
  canLinkRecords = false,
  onLinkRecord,
  onUnlinkRecord,
  onCompletePpm,
  onLogCalloutForPpm,
  onCreatePoForPpm,
}) => {
  const [isMaximized, setIsMaximized] = useState(false);
  const [linkTargetRequest, setLinkTargetRequest] = useState<RelationalEntityType | null>(null);

  const connected = useConnectedRecords('ppm', ppm?.id, dataset, { tenantId });

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  if (!isOpen || !ppm) return null;

  const targetAsset = connected.assets[0]?.asset;
  const primaryContractor = connected.contractors[0]?.contractor;
  const primaryPo = connected.purchaseOrders[0]?.po;
  const isOverdue = Boolean(ppm.nextDueDate && ppm.nextDueDate < todayIso);

  const traceabilityNodes: TraceabilityNode[] = [
    {
      slot: 'asset',
      title: 'Asset',
      entityType: 'asset',
      entityId: targetAsset?.id,
      label: targetAsset ? targetAsset.assetCode : undefined,
      sublabel: targetAsset?.building,
    },
    {
      slot: 'work',
      title: 'PPM Schedule',
      entityType: 'ppm',
      entityId: ppm.id,
      label: ppm.regimeName,
      sublabel: ppm.frequency,
      isCurrent: true,
    },
    {
      slot: 'contractor',
      title: 'Contractor',
      entityType: 'contractor',
      entityId: primaryContractor?.id,
      label: primaryContractor?.companyName,
      missingLabel: 'Link Contractor',
      onLinkMissing: canLinkRecords ? () => setLinkTargetRequest('contractor') : undefined,
    },
    {
      slot: 'po',
      title: 'Purchase Order',
      entityType: 'po',
      entityId: primaryPo?.id,
      label: primaryPo?.poNumber,
      sublabel: primaryPo ? formatGbp(primaryPo.grossAmount) : undefined,
      missingLabel: onCreatePoForPpm ? 'Create PO' : 'Link PO',
      onLinkMissing: onCreatePoForPpm
        ? () =>
            onCreatePoForPpm({
              sourceType: 'ppm',
              title: `${ppm.regimeName} (${ppm.frequency})`,
              assetId: targetAsset?.id,
              assetCode: targetAsset?.assetCode,
              building: targetAsset?.building,
              contractorId: primaryContractor?.id,
              contractorName: primaryContractor?.companyName || ppm.assignedTo,
              ppmRegimeId: ppm.id,
              ppmRegimeName: ppm.regimeName,
            })
        : canLinkRecords
        ? () => setLinkTargetRequest('po')
        : undefined,
    },
  ];

  return (
    <SlideOverDrawer
      id="ppm-schedule-detail-drawer-backdrop"
      panelId="ppm-schedule-detail-drawer"
      size="3xl"
      isMaximized={isMaximized}
      ariaLabelledBy="ppm-schedule-drawer-title"
      onClose={onClose}
    >
      {/* Breadcrumb Stack Bar */}
      {drawerStack.length > 1 && onStackBack && onStackJumpTo && onStackCloseAll && (
        <DrawerBreadcrumbBar
          stack={drawerStack}
          onBack={onStackBack}
          onJumpTo={onStackJumpTo}
          onCloseAll={onStackCloseAll}
        />
      )}

      {/* Unified Dark Drawer Header */}
      <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 sm:px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0 mt-0.5">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] font-mono text-slate-400">
                <span className="font-semibold text-blue-300">{ppm.frequency}</span>
                <span className="text-slate-600">·</span>
                <span className="font-sans font-medium text-slate-300">{ppm.sfg20Tier}</span>
                {ppm.sfg20ScheduleCode && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span>SFG20 {ppm.sfg20ScheduleCode}</span>
                  </>
                )}
                <span className="text-slate-600">·</span>
                <span className={isOverdue ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                  {isOverdue ? `Overdue (${ppm.nextDueDate})` : `Due ${ppm.nextDueDate || 'TBC'}`}
                </span>
              </div>
              <h2
                id="ppm-schedule-drawer-title"
                className="text-base font-bold tracking-tight text-white leading-snug break-words"
              >
                {ppm.regimeName}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsMaximized(!isMaximized)}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
              aria-label={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              id="close-ppm-schedule-drawer-btn"
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Close"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-5 bg-[#F8F9FA] dark:bg-slate-900 text-[#111827] dark:text-slate-200">
        {/* Mini Lifecycle Traceability Strip */}
        <LifecycleTraceabilityStrip nodes={traceabilityNodes} onNavigate={onNavigateEntity} />

        {/* Schedule Specification Card */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700/80 p-4 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <span className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400 block">
                Next Due Date
              </span>
              <span
                className={`font-mono text-sm font-semibold mt-0.5 block ${
                  isOverdue ? 'text-rose-700 dark:text-rose-400' : 'text-[#111827] dark:text-white'
                }`}
              >
                {ppm.nextDueDate || 'Unscheduled'}
              </span>
            </div>

            <div>
              <span className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400 block">
                Last Completed
              </span>
              <span className="font-mono text-sm font-semibold text-[#111827] dark:text-white mt-0.5 block">
                {ppm.lastCompletedDate || '—'}
              </span>
            </div>

            <div>
              <span className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400 block">
                Estimated Effort
              </span>
              <span className="font-mono text-sm font-semibold text-[#111827] dark:text-white mt-0.5 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#6B7280]" />
                {ppm.estimatedHours}h
              </span>
            </div>

            <div>
              <span className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400 block">
                Certificate Required
              </span>
              <span className="text-sm font-semibold text-[#111827] dark:text-white mt-0.5 inline-flex items-center gap-1">
                {ppm.requiresCertificate ? (
                  <>
                    <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Yes</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-[#6B7280]" />
                    <span>Optional</span>
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5E7EB] dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[#6B7280] dark:text-slate-400 block">Assigned Provider</span>
              <span className="font-semibold text-[#111827] dark:text-slate-100 mt-0.5 block">
                {primaryContractor?.companyName || ppm.assignedTo || 'Unassigned'}
              </span>
            </div>
            <div>
              <span className="text-[#6B7280] dark:text-slate-400 block">Scheduling Anchor</span>
              <span className="font-medium text-[#111827] dark:text-slate-100 mt-0.5 block">
                {ppm.anchorMode === 'fixed_schedule'
                  ? 'Fixed Statutory Calendar'
                  : 'Rolling from Last Completion'}
              </span>
            </div>
          </div>

          {ppm.notes && (
            <div className="pt-3 border-t border-[#E5E7EB] dark:border-slate-800 text-xs">
              <span className="text-[#6B7280] dark:text-slate-400 block font-medium">
                Task &amp; Compliance Notes
              </span>
              <p className="mt-1 text-[#111827] dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                {ppm.notes}
              </p>
            </div>
          )}
        </div>

        {/* Standardised Connected Records Panel */}
        <ConnectedRecordsPanel
          entityType="ppm"
          entityId={ppm.id}
          dataset={dataset}
          tenantId={tenantId}
          canLinkRecords={canLinkRecords}
          onNavigate={onNavigateEntity}
          onOpenConnectionMap={onOpenConnectionMap}
          onLinkRecord={onLinkRecord}
          onUnlinkRecord={onUnlinkRecord}
          initialLinkTargetType={linkTargetRequest}
          onClearInitialLinkTarget={() => setLinkTargetRequest(null)}
        />
      </div>

      {/* Footer */}
      <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-950/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {targetAsset && onCompletePpm && (
            <button
              type="button"
              onClick={() => onCompletePpm(targetAsset, ppm)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Complete PPM</span>
            </button>
          )}
          {targetAsset && onLogCalloutForPpm && (
            <button
              type="button"
              onClick={() => onLogCalloutForPpm(targetAsset, ppm)}
              className="px-3 py-2 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-200 border border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[#6B7280]" />
              <span>Raise Work Order</span>
            </button>
          )}
          {onCreatePoForPpm && (
            <button
              type="button"
              onClick={() =>
                onCreatePoForPpm({
                  sourceType: 'ppm',
                  title: `${ppm.regimeName} (${ppm.frequency})`,
                  assetId: targetAsset?.id,
                  assetCode: targetAsset?.assetCode,
                  building: targetAsset?.building,
                  contractorId: primaryContractor?.id,
                  contractorName: primaryContractor?.companyName || ppm.assignedTo,
                  ppmRegimeId: ppm.id,
                  ppmRegimeName: ppm.regimeName,
                })
              }
              className="px-3 py-2 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-200 border border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5 text-[#6B7280]" />
              <span>Create PO</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-2 text-xs font-medium text-[#111827] dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
        >
          Close
        </button>
      </footer>
    </SlideOverDrawer>
  );
};
