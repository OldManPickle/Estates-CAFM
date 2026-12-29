import React, { useState } from 'react';
import {
  X,
  PhoneCall,
  Wrench,
  Building2,
  MapPin,
  Calendar,
  AlertTriangle,
  Printer,
  User,
  Users,
  ShieldCheck,
  Package,
  Edit3,
  ExternalLink,
  History,
  Link2,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { AssetItem, CalloutRecord, ComplianceDocument, ContractorQuote, PurchaseOrderRecord } from '../../types';
import { isInHouseCallout } from '../../utils/calloutStorage';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import { EntityCostingPanel } from '../finance/EntityCostingPanel';
import type { PurchaseOrderPrefillContext } from '../finance/PurchaseOrderModal';
import type { QuoteEditorSeed } from '../finance/QuoteEditorDrawer';
import {
  JobStatusStepper,
  getCalloutStepperStatus,
  isReactiveJobSlaOverdue,
} from '../shared/JobStatusStepper';
import { DrawerBreadcrumbBar } from '../shared/DrawerBreadcrumbBar';
import {
  LifecycleTraceabilityStrip,
  type TraceabilityNode,
} from '../shared/LifecycleTraceabilityStrip';
import {
  ConnectedRecordsPanel,
  type EntityLinkActionPayload,
} from '../shared/ConnectedRecordsPanel';
import type { DrawerStackEntry } from '../../hooks/useDrawerStack';
import { useConnectedRecords } from '../../hooks/useConnectedRecords';
import { formatGbp } from '../../services/jobCostingService';
import type {
  RelationalDataset,
  RelationalEntityType,
} from '../../utils/relationalGraph';

interface CalloutDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  callout: CalloutRecord | null;
  onOpenUpdateModal: (callout: CalloutRecord) => void;
  linkedAsset?: AssetItem | null;
  onOpenAssetCard?: (asset: AssetItem) => void;
  onOpenAssetMaintenanceLog?: (asset: AssetItem, callout: CalloutRecord) => void;
  purchaseOrders?: PurchaseOrderRecord[];
  quotes?: ContractorQuote[];
  documents?: ComplianceDocument[];
  relationalDataset?: RelationalDataset;
  tenantId?: string;
  drawerStack?: DrawerStackEntry[];
  onStackBack?: () => void;
  onStackJumpTo?: (index: number) => void;
  onStackCloseAll?: () => void;
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenConnectionMap?: (type: RelationalEntityType, id: string, label: string) => void;
  canLinkRecords?: boolean;
  onLinkRecord?: (payload: EntityLinkActionPayload) => void | Promise<void>;
  onUnlinkRecord?: (payload: EntityLinkActionPayload) => void | Promise<void>;
  canEditPurchaseOrders?: boolean;
  canApprovePurchaseOrders?: boolean;
  onCreatePurchaseOrder?: (prefill: PurchaseOrderPrefillContext) => void;
  onEditPurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onDownloadPurchaseOrderPdf?: (po: PurchaseOrderRecord) => void;
  onApprovePurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onCreateQuote?: (seed: QuoteEditorSeed) => void;
  onRequestContractorQuote?: (callout: CalloutRecord) => void;
  onConvertQuoteToPo?: (quote: ContractorQuote) => void;
  onOpenCustomerCommercialView?: (scope: {
    title: string;
    quotes: ContractorQuote[];
    purchaseOrders: PurchaseOrderRecord[];
  }) => void;
  onShareContractorLink?: (callout: CalloutRecord) => void;
}

const EMPTY_DATASET: RelationalDataset = {
  assets: [],
  contractors: [],
  ppmRegimes: [],
  callouts: [],
  reactiveJobs: [],
  purchaseOrders: [],
};

export const CalloutDetailModal: React.FC<CalloutDetailModalProps> = ({
  isOpen,
  onClose,
  callout,
  onOpenUpdateModal,
  linkedAsset,
  onOpenAssetCard,
  onOpenAssetMaintenanceLog,
  purchaseOrders = [],
  quotes = [],
  documents = [],
  relationalDataset,
  tenantId,
  drawerStack = [],
  onStackBack,
  onStackJumpTo,
  onStackCloseAll,
  onNavigateEntity,
  onOpenConnectionMap,
  canLinkRecords = false,
  onLinkRecord,
  onUnlinkRecord,
  canEditPurchaseOrders = true,
  canApprovePurchaseOrders = false,
  onCreatePurchaseOrder,
  onEditPurchaseOrder,
  onDownloadPurchaseOrderPdf,
  onApprovePurchaseOrder,
  onCreateQuote,
  onRequestContractorQuote,
  onConvertQuoteToPo,
  onOpenCustomerCommercialView,
  onShareContractorLink,
}) => {
  const [isMaximized, setIsMaximized] = useState(false);
  const [linkTargetRequest, setLinkTargetRequest] = useState<RelationalEntityType | null>(null);

  const connected = useConnectedRecords(
    'callout',
    callout?.id,
    relationalDataset || EMPTY_DATASET,
    { tenantId }
  );

  if (!isOpen || !callout) return null;

  const inHouse = isInHouseCallout(callout);

  const handlePrint = () => {
    window.print();
  };

  const stepperStatus = getCalloutStepperStatus(callout);
  const isOverdue = isReactiveJobSlaOverdue({
    status: callout.status,
    urgency: callout.priority,
    createdAt: callout.calloutDateTime,
  });
  const stepperHint =
    callout.status === 'ongoing'
      ? callout.partsRequired?.trim() || callout.unresolvedReason?.trim() || undefined
      : undefined;

  const priorityTextClass =
    callout.priority === 'Emergency'
      ? 'text-rose-400 print:text-rose-700'
      : callout.priority === 'Urgent'
      ? 'text-amber-300 print:text-amber-700'
      : 'text-blue-300 print:text-blue-700';

  const statusTextClass =
    callout.status === 'closed'
      ? 'text-emerald-400 print:text-emerald-700'
      : callout.status === 'ongoing'
      ? 'text-amber-300 print:text-amber-700'
      : 'text-blue-300 print:text-blue-700';

  const statusLabel =
    callout.status === 'closed'
      ? 'Closed'
      : callout.status === 'ongoing'
      ? 'Ongoing Defect'
      : 'Dispatched';

  const resolvedAsset = connected.assets[0]?.asset || linkedAsset || undefined;
  const resolvedContractor = connected.contractors[0]?.contractor;
  const primaryPo = connected.purchaseOrders[0]?.po;

  const traceabilityNodes: TraceabilityNode[] = [
    {
      slot: 'asset',
      title: 'Asset',
      entityType: 'asset',
      entityId: resolvedAsset?.id,
      label: resolvedAsset?.assetCode,
      sublabel: resolvedAsset?.building,
      missingLabel: 'Link Asset',
      onLinkMissing: canLinkRecords ? () => setLinkTargetRequest('asset') : undefined,
    },
    {
      slot: 'work',
      title: 'Call-Out',
      entityType: 'callout',
      entityId: callout.id,
      label: callout.referenceNumber,
      sublabel: statusLabel,
      isCurrent: true,
    },
    {
      slot: 'contractor',
      title: 'Contractor',
      entityType: 'contractor',
      entityId: resolvedContractor?.id,
      label: resolvedContractor?.companyName,
      missingLabel: inHouse ? undefined : 'Link Contractor',
      onLinkMissing: !inHouse && canLinkRecords ? () => setLinkTargetRequest('contractor') : undefined,
    },
    {
      slot: 'po',
      title: 'Purchase Order',
      entityType: 'po',
      entityId: primaryPo?.id,
      label: primaryPo?.poNumber,
      sublabel: primaryPo ? formatGbp(primaryPo.grossAmount) : undefined,
      missingLabel: onCreatePurchaseOrder ? 'Create PO' : 'Link PO',
      onLinkMissing: onCreatePurchaseOrder
        ? () =>
            onCreatePurchaseOrder({
              sourceType: 'callout',
              title: `${callout.referenceNumber}: ${callout.defectDescription.slice(0, 72)}`,
              assetId: resolvedAsset?.id || callout.assetId || undefined,
              assetCode: resolvedAsset?.assetCode || callout.assetCode || undefined,
              building: callout.building || resolvedAsset?.building || undefined,
              contractorId: resolvedContractor?.id || callout.contractorId || undefined,
              contractorName: resolvedContractor?.companyName || callout.contractorName || undefined,
              calloutId: callout.id,
              calloutRef: callout.referenceNumber,
            })
        : canLinkRecords
        ? () => setLinkTargetRequest('po')
        : undefined,
    },
  ];

  return (
    <SlideOverDrawer
      size="3xl"
      isMaximized={isMaximized}
      ariaLabel={`Job Record ${callout.referenceNumber}`}
      backdropClassName="print:bg-white print:static"
      panelClassName="print:border-none print:shadow-none print:max-w-full print:h-auto"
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
      <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 sm:px-6 py-4 print:bg-white print:text-black print:border-slate-200">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border mt-0.5 print:hidden ${
                inHouse
                  ? 'bg-teal-600/20 border-teal-500/40 text-teal-300'
                  : 'bg-blue-600/20 border-blue-500/40 text-blue-300'
              }`}
            >
              {inHouse ? <Wrench className="w-4 h-4" /> : <PhoneCall className="w-4 h-4" />}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              {/* Quiet metadata kicker */}
              <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] font-mono text-slate-400 print:text-slate-600">
                <span className="font-semibold text-blue-300 print:text-black">
                  {callout.referenceNumber}
                </span>
                <span className="text-slate-600 print:text-slate-300">·</span>
                <span className={`font-semibold ${priorityTextClass}`}>
                  {callout.priority} Priority
                </span>
                <span className="text-slate-600 print:text-slate-300">·</span>
                <span className={`font-semibold ${statusTextClass}`}>{statusLabel}</span>
                <span className="text-slate-600 print:text-slate-300">·</span>
                <span className="font-sans font-medium text-slate-300 print:text-slate-700">
                  {inHouse ? 'In-House Reactive' : 'External Contractor'}
                </span>
              </div>

              {/* Primary Title */}
              <div className="flex items-start flex-wrap gap-2">
                <h2 className="text-base font-bold tracking-tight text-white leading-snug break-words print:text-black">
                  {callout.assetDescription || 'Maintenance Job Record & Lifecycle'}
                </h2>
                {isOverdue && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 print:text-rose-700 shrink-0 mt-0.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>SLA Overdue</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Header Utility Actions */}
          <div className="flex items-center gap-1.5 shrink-0 print:hidden">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Print Job Slip"
            >
              <Printer className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden sm:inline">Print Slip</span>
            </button>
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
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Content Body */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-6 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 print:overflow-visible">
        {/* Mini Lifecycle Traceability Strip */}
        {relationalDataset && (
          <div className="print:hidden">
            <LifecycleTraceabilityStrip
              nodes={traceabilityNodes}
              onNavigate={onNavigateEntity}
            />
          </div>
        )}

        {/* Full Labeled Horizontal Job Status Stepper */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/40 px-4 py-3.5 space-y-2.5">
          <JobStatusStepper
            status={stepperStatus}
            jobType="reactive"
            isOverdue={isOverdue}
            statusHint={stepperHint}
          />
          <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Logged by{' '}
              <strong className="font-medium text-slate-800 dark:text-slate-200">
                {callout.loggedBy}
              </strong>
            </span>
            <span className="font-mono tabular-nums">
              {new Date(callout.calloutDateTime).toLocaleString('en-GB')}
            </span>
          </div>
        </div>

        {/* Asset & Dispatch Team Two-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Linked Asset */}
          <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Linked Equipment Asset</span>
              </div>

              {linkedAsset && onOpenAssetCard ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAssetCard(linkedAsset);
                  }}
                  className="group text-left block w-full cursor-pointer space-y-0.5"
                  title="Open Asset Passport"
                >
                  <div className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 group-hover:underline inline-flex items-center gap-1">
                    <span>{linkedAsset.assetCode || callout.assetCode}</span>
                    <ExternalLink className="w-3 h-3 opacity-75" />
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors">
                    {linkedAsset.assetDescription || callout.assetDescription}
                  </div>
                </button>
              ) : (
                <div className="space-y-0.5">
                  <div className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                    {callout.assetCode}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {callout.assetDescription}
                  </div>
                </div>
              )}

              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 pt-1">
                <p className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    Building:{' '}
                    <strong className="font-medium text-slate-800 dark:text-slate-200">
                      {callout.building}
                    </strong>
                  </span>
                </p>
                {callout.location && (
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      Location:{' '}
                      <strong className="font-medium text-slate-800 dark:text-slate-200">
                        {callout.location}
                      </strong>
                    </span>
                  </p>
                )}
                {callout.assetSystem && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    System: {callout.assetSystem}
                  </p>
                )}
              </div>
            </div>

            {linkedAsset && (onOpenAssetCard || onOpenAssetMaintenanceLog) && (
              <div className="print:hidden flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-200/80 dark:border-slate-700/80">
                {onOpenAssetCard && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAssetCard(linkedAsset);
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Asset Passport</span>
                  </button>
                )}
                {onOpenAssetMaintenanceLog && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAssetMaintenanceLog(linkedAsset, callout);
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>Maintenance Log</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Linked Contractor or In-House Team */}
          <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-2">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              {inHouse ? (
                <>
                  <Users className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>In-House Engineer Team</span>
                </>
              ) : (
                <>
                  <PhoneCall className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Assigned Contractor</span>
                </>
              )}
            </div>

            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {callout.contractorName}
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 pt-1">
              {inHouse && callout.assignedEngineerName && (
                <p>
                  Assigned Engineer:{' '}
                  <strong className="font-medium text-slate-900 dark:text-slate-100">
                    {callout.assignedEngineerName}
                  </strong>
                </p>
              )}
              {!inHouse && callout.contractorPhone && (
                <p>
                  Telephone:{' '}
                  <a
                    href={`tel:${callout.contractorPhone.replace(/\s+/g, '')}`}
                    className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    {callout.contractorPhone}
                  </a>
                </p>
              )}
              {callout.tradeCategory && (
                <p>
                  {inHouse ? 'Discipline' : 'Trade'}:{' '}
                  <strong className="font-medium text-slate-800 dark:text-slate-200">
                    {callout.tradeCategory}
                  </strong>
                </p>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                {inHouse
                  ? 'Dispatch Type: Internal Estates Team'
                  : `Contractor Ref: ${callout.contractorId}`}
              </p>
            </div>
          </div>
        </div>

        {/* Reported Defect */}
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span>Initial Defect / Fault Logged</span>
          </h3>
          <div className="p-3.5 rounded-xl bg-rose-50/60 dark:bg-rose-950/25 border border-rose-200/80 dark:border-rose-900/60 text-sm text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
            {callout.defectDescription}
          </div>
        </div>

        {/* Engineer Attendance & Diagnostic Notes */}
        <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>
                {inHouse
                  ? 'In-House Engineer Attendance & Diagnostic'
                  : 'Contractor Engineer Attendance & Diagnostic'}
              </span>
            </h3>
            <span
              className={`text-xs font-semibold ${
                callout.contractorAttended
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {callout.contractorAttended ? 'Attended on site' : 'Pending attendance'}
            </span>
          </div>

          {callout.contractorAttended ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-400 pb-3 border-b border-slate-200/80 dark:border-slate-700/80">
                <div>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Attending Engineer
                  </span>
                  <strong className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {callout.attendingEngineerName || 'Unspecified'}
                  </strong>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Arrival Date &amp; Time
                  </span>
                  <strong className="text-sm font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {callout.attendedDateTime
                      ? new Date(callout.attendedDateTime).toLocaleString('en-GB')
                      : 'Recorded'}
                  </strong>
                </div>
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Engineer Findings &amp; Work Completed
                </span>
                <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                  {callout.engineerNotes || 'No additional notes provided by engineer.'}
                </p>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {inHouse
                ? `In-house engineer${
                    callout.assignedEngineerName ? ` (${callout.assignedEngineerName})` : ''
                  } has not yet recorded site attendance. Dispatched with ${callout.priority} priority SLA.`
                : `Contractor engineer has not yet arrived on site. Dispatched with ${callout.priority} priority SLA.`}
            </p>
          )}
        </div>

        {/* Ongoing Defect Tracking */}
        {callout.status === 'ongoing' && (
          <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/80 space-y-3">
            <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>Ongoing Defect &amp; Follow-Up Requirements</span>
            </h3>

            {callout.unresolvedReason && (
              <div className="space-y-1">
                <span className="text-xs font-semibold text-amber-900 dark:text-amber-200 block">
                  Reason Unresolved
                </span>
                <p className="text-sm text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 p-3 rounded-lg border border-amber-200 dark:border-amber-800/70">
                  {callout.unresolvedReason}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {callout.partsRequired && (
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1">
                    <Package className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Parts / Spares Required</span>
                  </span>
                  <p className="text-sm text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800/70">
                    {callout.partsRequired}
                  </p>
                </div>
              )}

              {callout.nextScheduledVisit && (
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Next Return Visit ETA</span>
                  </span>
                  <p className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800/70">
                    {callout.nextScheduledVisit}
                  </p>
                </div>
              )}
            </div>

            {callout.temporaryMitigations && (
              <div className="space-y-1">
                <span className="text-xs font-semibold text-amber-900 dark:text-amber-200 block">
                  Temporary Mitigations / Isolations
                </span>
                <p className="text-sm text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 p-3 rounded-lg border border-amber-200 dark:border-amber-800/70">
                  {callout.temporaryMitigations}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Resolution & Sign-Off */}
        {callout.status === 'closed' && (
          <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 space-y-3">
            <h3 className="text-sm font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Job Completion &amp; Estates Sign-Off</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700 dark:text-slate-300">
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Resolved On
                </span>
                <strong className="text-sm font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                  {callout.resolvedDateTime
                    ? new Date(callout.resolvedDateTime).toLocaleString('en-GB')
                    : 'Recorded'}
                </strong>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Signed Off By
                </span>
                <strong className="text-sm font-medium text-slate-900 dark:text-white">
                  {callout.signedOffBy || 'Estates Staff'}
                </strong>
              </div>
            </div>
            {callout.resolutionNotes && (
              <div className="space-y-1">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                  Resolution Verification &amp; Tests
                </span>
                <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed bg-white dark:bg-slate-900 p-3 rounded-lg border border-emerald-200 dark:border-emerald-800/70">
                  {callout.resolutionNotes}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Linked Purchase Orders & Uploaded Contractor Costings */}
        {(onCreatePurchaseOrder || purchaseOrders.some((po) => po.calloutId === callout.id)) && (
          <div className="print:hidden">
            <EntityCostingPanel
              title="Callout Quotes, Purchase Orders & Costings"
              subtitle="Quotes, POs, 3-way invoice variance & Customer Commercial View"
              purchaseOrders={purchaseOrders}
              quotes={quotes}
              documents={documents}
              calloutId={callout.id}
              building={callout.building || linkedAsset?.building || undefined}
              prefill={{
                sourceType: 'callout',
                title: `${callout.referenceNumber}: ${callout.defectDescription.slice(0, 72)}`,
                assetId: linkedAsset?.id || callout.assetId || undefined,
                assetCode: linkedAsset?.assetCode || callout.assetCode || undefined,
                building: callout.building || linkedAsset?.building || undefined,
                contractorId: callout.contractorId || undefined,
                contractorName: callout.contractorName || undefined,
                calloutId: callout.id,
                calloutRef: callout.referenceNumber,
              }}
              canEdit={canEditPurchaseOrders && Boolean(onCreatePurchaseOrder)}
              canApprove={canApprovePurchaseOrders}
              onCreatePo={(pf) => onCreatePurchaseOrder?.(pf)}
              onEditPo={(po) => onEditPurchaseOrder?.(po)}
              onDownloadPoPdf={onDownloadPurchaseOrderPdf}
              onApprovePo={onApprovePurchaseOrder}
              onCreateQuote={onCreateQuote}
              onRequestContractorQuote={
                onRequestContractorQuote ? () => onRequestContractorQuote(callout) : undefined
              }
              onConvertQuoteToPo={onConvertQuoteToPo}
              onOpenCustomerCommercialView={onOpenCustomerCommercialView}
            />
          </div>
        )}

        {/* Standardised Connected Records Panel */}
        {relationalDataset && (
          <div className="print:hidden">
            <ConnectedRecordsPanel
              entityType="callout"
              entityId={callout.id}
              dataset={relationalDataset}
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
        )}
      </div>

      {/* Sticky Bottom Action Footer — matching CAFM Editor */}
      <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handlePrint}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Print Slip</span>
            </button>
            {onShareContractorLink && !inHouse && (
              <button
                type="button"
                onClick={() => onShareContractorLink(callout)}
                className="px-2.5 py-1.5 text-xs font-bold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 border border-teal-200 dark:border-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Generate a zero-login magic link for this contractor to confirm ETA and upload certs or invoices"
              >
                <Link2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Contractor Magic Link</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUpdateModal(callout);
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Update / Log Attendance</span>
            </button>
          </div>
        </div>
      </footer>
    </SlideOverDrawer>
  );
};
