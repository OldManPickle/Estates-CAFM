import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Play,
  Pause,
  CheckCircle2,
  Clock,
  MapPin,
  UserCheck,
  Send,
  Wrench,
  RotateCcw,
  Trash2,
  PhoneCall,
  Link2,
  AlertTriangle,
  QrCode,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { AssetItem, CompanyMemberRole, ComplianceDocument, ContractorQuote, ManagedTeamMember, PurchaseOrderRecord } from '../../types';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import {
  EngineerActor,
  FAILURE_CAUSE_CODES,
  PAUSE_REASON_PRESETS,
  PermitToWorkRecord,
  PermitToWorkType,
  ReactiveBreakdownJob,
  REMEDY_CODES,
} from '../../types/reactiveJob';
import { getDocumentsForReactiveJob } from '../../services/documentVaultService';
import { EntityDocumentsPanel } from '../documents/EntityDocumentsPanel';
import type { DocumentUploadPayload } from '../documents/DocumentUploadModal';
import { EntityCostingPanel } from '../finance/EntityCostingPanel';
import type { PurchaseOrderPrefillContext } from '../finance/PurchaseOrderModal';
import type { QuoteEditorSeed } from '../finance/QuoteEditorDrawer';
import {
  computeElapsedWorkSeconds,
  doesJobBelongToEngineer,
  formatWorkDurationClock,
  formatWorkDurationShort,
} from '../../services/reactiveJobsService';
import { formatCompanyMemberRoleLabel, normalizeCompanyMemberRole } from '../../utils/userAuth';
import { JobStatusStepper, isReactiveJobSlaOverdue } from '../shared/JobStatusStepper';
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

const EMPTY_RELATIONAL_DATASET: RelationalDataset = {
  assets: [],
  contractors: [],
  ppmRegimes: [],
  callouts: [],
  reactiveJobs: [],
  purchaseOrders: [],
};

const ROLE_SORT_ORDER: Record<CompanyMemberRole, number> = {
  engineer: 0,
  manager: 1,
  company_admin: 2,
  standard: 3,
};

interface ReactiveJobDetailModalProps {
  job: ReactiveBreakdownJob | null;
  onClose: () => void;
  teamMembers: ManagedTeamMember[];
  assets: AssetItem[];
  documents?: ComplianceDocument[];
  purchaseOrders?: PurchaseOrderRecord[];
  quotes?: ContractorQuote[];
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
  onUploadDocument?: (payload: DocumentUploadPayload) => Promise<ComplianceDocument>;
  onDeleteDocument?: (doc: ComplianceDocument) => Promise<void> | void;
  onCreatePurchaseOrder?: (prefill: PurchaseOrderPrefillContext) => void;
  onEditPurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onDownloadPurchaseOrderPdf?: (po: PurchaseOrderRecord) => void;
  onApprovePurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onCreateQuote?: (seed: QuoteEditorSeed) => void;
  onRequestContractorQuote?: (job: ReactiveBreakdownJob) => void;
  onConvertQuoteToPo?: (quote: ContractorQuote) => void;
  onOpenCustomerCommercialView?: (scope: {
    title: string;
    quotes: ContractorQuote[];
    purchaseOrders: PurchaseOrderRecord[];
  }) => void;
  currentActor: EngineerActor;
  isAdmin: boolean;
  canManageJobs: boolean;
  isDemoMode: boolean;
  onAssign: (
    job: ReactiveBreakdownJob,
    engineer: { id?: string; username?: string; name: string } | null
  ) => Promise<void>;
  onClaimAndStart: (job: ReactiveBreakdownJob) => Promise<void>;
  onStart: (job: ReactiveBreakdownJob) => Promise<void>;
  onPause: (job: ReactiveBreakdownJob, reason: string, detail: string) => Promise<void>;
  onResume: (job: ReactiveBreakdownJob) => Promise<void>;
  onAddNote: (job: ReactiveBreakdownJob, text: string) => Promise<void>;
  onAddClientUpdate?: (job: ReactiveBreakdownJob, message: string) => Promise<void>;
  onUpdateInternalNotes?: (job: ReactiveBreakdownJob, internalNotes: string) => Promise<void>;
  onUpdatePermitToWork?: (job: ReactiveBreakdownJob, ptw: PermitToWorkRecord) => Promise<void>;
  onComplete: (
    job: ReactiveBreakdownJob,
    summary: string,
    closureMeta?: {
      failureCauseCode?: string;
      remedyCode?: string;
      customerSignOffName?: string;
    }
  ) => Promise<void>;
  onReopen: (job: ReactiveBreakdownJob, reason: string) => Promise<void>;
  onLinkAsset: (job: ReactiveBreakdownJob, asset: AssetItem) => Promise<void>;
  onDelete?: (job: ReactiveBreakdownJob) => Promise<void>;
  onOpenAsset?: (assetCodeOrId: string) => void;
  onEscalateToCallout?: (job: ReactiveBreakdownJob) => void;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ReactiveJobDetailModal: React.FC<ReactiveJobDetailModalProps> = ({
  job,
  onClose,
  teamMembers,
  assets,
  documents = [],
  purchaseOrders = [],
  quotes = [],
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
  onUploadDocument,
  onDeleteDocument,
  onCreatePurchaseOrder,
  onEditPurchaseOrder,
  onDownloadPurchaseOrderPdf,
  onApprovePurchaseOrder,
  onCreateQuote,
  onRequestContractorQuote,
  onConvertQuoteToPo,
  onOpenCustomerCommercialView,
  currentActor,
  isAdmin,
  canManageJobs,
  onAssign,
  onClaimAndStart,
  onStart,
  onPause,
  onResume,
  onAddNote,
  onAddClientUpdate,
  onUpdateInternalNotes,
  onUpdatePermitToWork,
  onComplete,
  onReopen,
  onLinkAsset,
  onDelete,
  onOpenAsset,
  onEscalateToCallout,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Inline panels for Pause / Complete / Reopen / Asset link
  const [showPausePanel, setShowPausePanel] = useState(false);
  const [pauseReason, setPauseReason] = useState<string>(PAUSE_REASON_PRESETS[0]);
  const [pauseDetail, setPauseDetail] = useState<string>('');

  const [showCompletePanel, setShowCompletePanel] = useState(false);
  const [completionSummary, setCompletionSummary] = useState<string>('');
  const [failureCauseCode, setFailureCauseCode] = useState<string>(FAILURE_CAUSE_CODES[0]);
  const [remedyCode, setRemedyCode] = useState<string>(REMEDY_CODES[0]);
  const [customerSignOffName, setCustomerSignOffName] = useState<string>('');

  // Two-Way Client Updates, Internal Notes, and Digital Permit-to-Work (PTW)
  const [clientUpdateInput, setClientUpdateInput] = useState<string>('');
  const [internalNotesDraft, setInternalNotesDraft] = useState<string>(job?.internalNotes || '');
  const [showPtwPanel, setShowPtwPanel] = useState<boolean>(false);
  const [ptwSelectedTypes, setPtwSelectedTypes] = useState<PermitToWorkType[]>(['Electrical Isolation (LOTO)']);
  const [ptwValidUntil, setPtwValidUntil] = useState<string>('');
  const [ptwIsolationNote, setPtwIsolationNote] = useState<string>('');

  const [showReopenPanel, setShowReopenPanel] = useState(false);
  const [reopenReason, setReopenReason] = useState<string>('');

  const [showAssetLinkPicker, setShowAssetLinkPicker] = useState(false);
  const [assetSearch, setAssetSearch] = useState('');

  const [noteInput, setNoteInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isRunningTimer = Boolean(job && job.status === 'ongoing' && !job.isPaused && job.activeTimerStartedAt);

  useEffect(() => {
    setNowMs(Date.now());
    if (!isRunningTimer) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isRunningTimer, job?.id]);

  // Reset inline drawers when switching jobs
  useEffect(() => {
    setShowPausePanel(false);
    setShowCompletePanel(false);
    setShowReopenPanel(false);
    setShowAssetLinkPicker(false);
    setConfirmDelete(false);
    setActionError(null);
  }, [job?.id]);

  const activeMembers = useMemo(
    () =>
      teamMembers
        .filter((m) => m.status !== 'suspended')
        .sort((a, b) => {
          const roleDiff =
            ROLE_SORT_ORDER[normalizeCompanyMemberRole(a.role)] -
            ROLE_SORT_ORDER[normalizeCompanyMemberRole(b.role)];
          if (roleDiff !== 0) return roleDiff;
          return a.name.localeCompare(b.name, 'en-GB', { sensitivity: 'base' });
        }),
    [teamMembers]
  );

  const filteredAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    if (!q) return assets.slice(0, 25);
    return assets
      .filter(
        (a) =>
          a.assetCode.toLowerCase().includes(q) ||
          a.assetDescription.toLowerCase().includes(q) ||
          a.location.toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [assets, assetSearch]);

  const [linkTargetRequest, setLinkTargetRequest] = useState<RelationalEntityType | null>(null);

  const connected = useConnectedRecords(
    'reactive',
    job?.id,
    relationalDataset || EMPTY_RELATIONAL_DATASET,
    { tenantId }
  );

  if (!job) return null;

  const elapsedSeconds = computeElapsedWorkSeconds(job, nowMs);

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setActionError(null);
    setBusyAction(key);
    try {
      await fn();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed. Please try again.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAssignChange = (memberId: string) => {
    if (!memberId) {
      void runAction('assign', () => onAssign(job, null));
      return;
    }
    const member = activeMembers.find((m) => m.id === memberId);
    if (!member) return;
    void runAction('assign', () =>
      onAssign(job, {
        id: member.id,
        username: member.username,
        name: member.name,
      })
    );
  };

  const handlePauseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction('pause', async () => {
      await onPause(job, pauseReason, pauseDetail);
      setShowPausePanel(false);
      setPauseDetail('');
    });
  };

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction('complete', async () => {
      await onComplete(job, completionSummary);
      setShowCompletePanel(false);
      setCompletionSummary('');
    });
  };

  const handleReopenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction('reopen', async () => {
      await onReopen(job, reopenReason);
      setShowReopenPanel(false);
      setReopenReason('');
    });
  };

  const handleAddNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    await runAction('note', async () => {
      await onAddNote(job, noteInput);
      setNoteInput('');
    });
  };

  const selectedMemberId =
    activeMembers.find(
      (m) =>
        (job.assignedEngineerId && m.id === job.assignedEngineerId) ||
        (job.assignedEngineerUsername &&
          m.username.toLowerCase() === job.assignedEngineerUsername.toLowerCase()) ||
        (job.assignedEngineerName &&
          m.name.toLowerCase() === job.assignedEngineerName.toLowerCase())
    )?.id || '';

  const isOverdue = isReactiveJobSlaOverdue(job);
  const stepperStatus = job.status === 'ongoing' && job.isPaused ? 'paused' : job.status;

  const urgencyColor =
    job.urgency === 'Emergency'
      ? 'text-rose-400'
      : job.urgency === 'Urgent'
      ? 'text-amber-300'
      : 'text-slate-300';

  const sortedNotes = [...(job.notes || [])].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );

  const resolvedAsset = connected.assets[0]?.asset;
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
      title: 'Breakdown',
      entityType: 'reactive',
      entityId: job.id,
      label: job.referenceNumber,
      sublabel: job.status,
      isCurrent: true,
    },
    {
      slot: 'contractor',
      title: 'Contractor',
      entityType: 'contractor',
      entityId: resolvedContractor?.id,
      label: resolvedContractor?.companyName,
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
      missingLabel: onCreatePurchaseOrder ? 'Create PO' : 'Link PO',
      onLinkMissing: onCreatePurchaseOrder
        ? () =>
            onCreatePurchaseOrder({
              sourceType: 'reactive',
              title: `${job.referenceNumber}: ${job.description.slice(0, 72)}`,
              assetId: resolvedAsset?.id || job.assetId || undefined,
              assetCode: resolvedAsset?.assetCode || job.assetCode || undefined,
              building: job.site || resolvedAsset?.building || undefined,
              contractorId: resolvedContractor?.id || job.contractorId || undefined,
              contractorName: resolvedContractor?.companyName || job.contractorName || undefined,
              reactiveJobId: job.id,
              reactiveJobRef: job.referenceNumber,
            })
        : canLinkRecords
        ? () => setLinkTargetRequest('po')
        : undefined,
    },
  ];

  return (
    <SlideOverDrawer
      size="2xl"
      ariaLabelledBy="reactive-job-detail-title"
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
        <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-teal-600/20 border border-teal-500/40 text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
              <Wrench className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-2 text-[11px] font-mono text-slate-400">
                <span className="font-semibold text-teal-300 tabular-nums">
                  {job.referenceNumber}
                </span>
                <span className="text-slate-600">·</span>
                <span className={`font-semibold ${urgencyColor}`}>
                  {job.urgency}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-300 inline-flex items-center gap-1 font-sans">
                  {job.source === 'qr_portal' ? (
                    <>
                      <QrCode className="w-3.5 h-3.5 text-slate-400" />
                      QR Breakdown
                    </>
                  ) : (
                    'Manual Log'
                  )}
                </span>
              </div>
              <h2
                id="reactive-job-detail-title"
                className="text-base font-bold text-white tracking-tight leading-snug mt-0.5 flex items-center gap-1.5 flex-wrap"
              >
                <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                <span>{job.site}</span>
                <span className="text-slate-500 font-normal">·</span>
                <span className="font-medium text-slate-200">{job.location}</span>
                <span className="text-slate-500 font-normal">·</span>
                <span className="text-xs font-medium text-slate-400">{job.category}</span>
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Close job detail"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Mini Lifecycle Traceability Strip */}
          {relationalDataset && (
            <LifecycleTraceabilityStrip
              nodes={traceabilityNodes}
              onNavigate={onNavigateEntity}
            />
          )}

          {/* Full Labeled Horizontal Job Status Stepper */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-3.5">
            <JobStatusStepper
              status={stepperStatus}
              jobType="reactive"
              isOverdue={isOverdue}
              statusHint={job.isPaused ? job.pauseReason || 'On Hold' : undefined}
            />
          </div>

          {/* Live Work Timer & Primary Lifecycle Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  isRunningTimer
                    ? 'bg-teal-600 text-white'
                    : job.status === 'completed'
                    ? 'bg-emerald-600 text-white'
                    : job.isPaused
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {job.status === 'completed'
                    ? 'Total Recorded Work Time'
                    : isRunningTimer
                    ? 'Live Active Work Timer'
                    : job.isPaused
                    ? 'Work Timer Paused'
                    : 'Work Timer Ready'}
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white leading-tight">
                  {formatWorkDurationClock(elapsedSeconds)}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center flex-wrap gap-2">
              {job.status === 'reported' && !job.assignedEngineerName && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void runAction('claim', () => onClaimAndStart(job))}
                  className="h-10 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Claim &amp; Start</span>
                </button>
              )}

              {job.status === 'reported' && job.assignedEngineerName && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void runAction('start', () => onStart(job))}
                  className="h-10 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start Job</span>
                </button>
              )}

              {job.status === 'ongoing' && !job.isPaused && (
                <>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => {
                      setShowCompletePanel(false);
                      setShowPausePanel((v) => !v);
                    }}
                    className="h-10 px-3.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => {
                      setShowPausePanel(false);
                      setShowCompletePanel((v) => !v);
                    }}
                    className="h-10 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Complete</span>
                  </button>
                </>
              )}

              {job.status === 'ongoing' && job.isPaused && (
                <>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void runAction('resume', () => onResume(job))}
                    className="h-10 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Resume Work</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => setShowCompletePanel((v) => !v)}
                    className="h-10 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Complete</span>
                  </button>
                </>
              )}

              {job.status === 'completed' && (isAdmin || canManageJobs) && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => setShowReopenPanel((v) => !v)}
                  className="h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reopen</span>
                </button>
              )}
            </div>
          </div>

          {actionError && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {/* Inline Pause Drawer */}
          {showPausePanel && (
            <form
              onSubmit={handlePauseSubmit}
              className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3"
            >
              <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Pause Job &amp; Record Reason
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PAUSE_REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPauseReason(preset)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      pauseReason === preset
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-amber-200 dark:border-amber-800 text-slate-700 dark:text-slate-200 hover:bg-amber-100/60 dark:hover:bg-amber-950/60'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={pauseDetail}
                onChange={(e) => setPauseDetail(e.target.value)}
                placeholder="Optional detail (e.g., ordered replacement 20A RCBO, ETA tomorrow AM)..."
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPausePanel(false)}
                  className="h-9 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="h-9 px-4 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Pause
                </button>
              </div>
            </form>
          )}

          {/* Inline Complete Drawer with Mandatory Closure Gate */}
          {showCompletePanel && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await runAction('complete', async () => {
                  await onComplete(job, completionSummary, {
                    failureCauseCode,
                    remedyCode,
                    customerSignOffName: customerSignOffName.trim() || undefined,
                  });
                  setShowCompletePanel(false);
                  setCompletionSummary('');
                  setCustomerSignOffName('');
                });
              }}
              className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-3"
            >
              <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                Complete Breakdown Job — Closure Gate (Final Time: {formatWorkDurationShort(elapsedSeconds)})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-emerald-950 dark:text-emerald-200 mb-1">
                    Failure Cause Code *
                  </label>
                  <select
                    value={failureCauseCode}
                    onChange={(e) => setFailureCauseCode(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-xs text-slate-900 dark:text-white"
                  >
                    {FAILURE_CAUSE_CODES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-emerald-950 dark:text-emerald-200 mb-1">
                    Remedy Action Code *
                  </label>
                  <select
                    value={remedyCode}
                    onChange={(e) => setRemedyCode(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-xs text-slate-900 dark:text-white"
                  >
                    {REMEDY_CODES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-emerald-950 dark:text-emerald-200 mb-1">
                    Customer Sign-Off Name (optional)
                  </label>
                  <input
                    type="text"
                    value={customerSignOffName}
                    onChange={(e) => setCustomerSignOffName(e.target.value)}
                    placeholder="e.g. Reception / Site Manager"
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <textarea
                rows={3}
                value={completionSummary}
                onChange={(e) => setCompletionSummary(e.target.value)}
                placeholder="Summarize the fix, parts fitted, and safety/functional checks completed..."
                required
                className="w-full p-3 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCompletePanel(false)}
                  className="h-9 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="h-9 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Mark Completed
                </button>
              </div>
            </form>
          )}

          {/* Digital Permit-to-Work (PTW) & Two-Way Client Updates / Internal Notes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Client-Facing Updates Thread (visible on Standard User & Public Tracker) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Client-Facing Updates (Visible to Requester)
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Requester Visible
                </span>
              </div>
              {Array.isArray(job.clientUpdates) && job.clientUpdates.length > 0 ? (
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {job.clientUpdates.map((cu) => (
                    <div
                      key={cu.id}
                      className="text-xs rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-slate-800 dark:text-slate-200"
                    >
                      <span className="font-semibold">{cu.authorName}: </span>
                      {cu.text}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  No client-facing updates sent yet. Internal notes remain hidden from requesters.
                </p>
              )}
              {onAddClientUpdate && (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={clientUpdateInput}
                    onChange={(e) => setClientUpdateInput(e.target.value)}
                    placeholder="Send safe status update to requester..."
                    className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={!clientUpdateInput.trim() || busyAction !== null}
                    onClick={() =>
                      void runAction('clientUpdate', async () => {
                        await onAddClientUpdate(job, clientUpdateInput.trim());
                        setClientUpdateInput('');
                      })
                    }
                    className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-black text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Send
                  </button>
                </div>
              )}
            </div>

            {/* Internal Engineering Notes & Digital Permit-to-Work (PTW) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Internal Notes &amp; Digital Permit-to-Work
                </span>
                {onUpdatePermitToWork && (
                  <button
                    type="button"
                    onClick={() => setShowPtwPanel((v) => !v)}
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-md border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    {job.permitToWork?.status === 'issued'
                      ? `PTW Active (${job.permitToWork.permitNumber})`
                      : 'Issue PTW'}
                  </button>
                )}
              </div>

              {job.permitToWork && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-2 text-[11px] text-amber-950 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold">{job.permitToWork.permitNumber}</span> ·{' '}
                    <span className="font-semibold">{job.permitToWork.permitTypes.join(', ')}</span>{' '}
                    ({job.permitToWork.status})
                  </div>
                  {job.permitToWork.status === 'issued' && onUpdatePermitToWork && (
                    <button
                      type="button"
                      onClick={() =>
                        void runAction('ptwClose', () =>
                          onUpdatePermitToWork(job, {
                            ...job.permitToWork!,
                            status: 'closed',
                            closedAt: new Date().toISOString(),
                          })
                        )
                      }
                      className="px-2 py-0.5 rounded bg-amber-800 text-white font-semibold cursor-pointer"
                    >
                      Close Permit
                    </button>
                  )}
                </div>
              )}

              {showPtwPanel && onUpdatePermitToWork && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        'Hot Works',
                        'Electrical Isolation (LOTO)',
                        'Working at Height',
                        'Confined Space',
                        'Roof Access',
                        'Pressure Systems',
                      ] as PermitToWorkType[]
                    ).map((pt) => {
                      const active = ptwSelectedTypes.includes(pt);
                      return (
                        <button
                          key={pt}
                          type="button"
                          onClick={() =>
                            setPtwSelectedTypes((prev) =>
                              prev.includes(pt)
                                ? prev.length > 1
                                  ? prev.filter((x) => x !== pt)
                                  : prev
                                : [...prev, pt]
                            )
                          }
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold border cursor-pointer ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {pt}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={ptwIsolationNote}
                      onChange={(e) => setPtwIsolationNote(e.target.value)}
                      placeholder="Isolation / RAMS safety controls..."
                      className="flex-1 h-8 px-2 rounded-md border border-slate-300 bg-white text-xs"
                    />
                    <input
                      type="datetime-local"
                      value={ptwValidUntil}
                      onChange={(e) => setPtwValidUntil(e.target.value)}
                      className="h-8 px-2 rounded-md border border-slate-300 bg-white text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void runAction('ptwIssue', async () => {
                          await onUpdatePermitToWork(job, {
                            permitNumber: `PTW-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
                            permitTypes: ptwSelectedTypes,
                            status: 'issued',
                            issuedBy: currentActor.name,
                            issuedAt: new Date().toISOString(),
                            validUntil: ptwValidUntil || undefined,
                            isolationConfirmed: true,
                            notes: ptwIsolationNote.trim() || undefined,
                          });
                          setShowPtwPanel(false);
                          setPtwIsolationNote('');
                        })
                      }
                      className="h-8 px-3 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                    >
                      Issue
                    </button>
                  </div>
                </div>
              )}

              {onUpdateInternalNotes && (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={internalNotesDraft}
                    onChange={(e) => setInternalNotesDraft(e.target.value)}
                    placeholder="Private Estates/Engineer note (hidden from requesters)..."
                    className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runAction('internalNote', () =>
                        onUpdateInternalNotes(job, internalNotesDraft)
                      )
                    }
                    className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              )}

              {(job.inHouseLabourCost || job.partsCost || job.failureCauseCode) && (
                <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-slate-600">
                  {job.failureCauseCode && (
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-medium">
                      Cause: {job.failureCauseCode}
                    </span>
                  )}
                  {job.remedyCode && (
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-medium">
                      Remedy: {job.remedyCode}
                    </span>
                  )}
                  {typeof job.inHouseLabourCost === 'number' && job.inHouseLabourCost > 0 && (
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-mono font-semibold">
                      Labour: £{job.inHouseLabourCost.toFixed(2)}
                    </span>
                  )}
                  {typeof job.partsCost === 'number' && job.partsCost > 0 && (
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-mono font-semibold">
                      Spares: £{job.partsCost.toFixed(2)}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Inline Reopen Drawer */}
          {showReopenPanel && (
            <form
              onSubmit={handleReopenSubmit}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3"
            >
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Reopen Completed Job
              </div>
              <input
                type="text"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Reason for reopening (e.g., fault recurred under load)..."
                required
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReopenPanel(false)}
                  className="h-9 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  Reopen Job
                </button>
              </div>
            </form>
          )}

          {/* Breakdown Description & Photo */}
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Reported Breakdown Description
              </h3>
              <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
                {job.description}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                Reported {formatDateTime(job.createdAt)}
                {job.reporterName ? ` · by ${job.reporterName}` : ''}
                {job.reporterEmail ? ` (${job.reporterEmail})` : ''}
              </div>
            </div>

            {job.photoThumbnail && (
              <div>
                <img
                  src={job.photoThumbnail}
                  alt="Reported breakdown photo"
                  className="max-h-48 rounded-xl border border-slate-200 dark:border-slate-700 object-cover"
                />
              </div>
            )}

            {/* Multi-Photo Before/After & Job Attachments */}
            {(onUploadDocument || getDocumentsForReactiveJob(documents, job.id).length > 0) && (
              <div className="pt-2">
                <EntityDocumentsPanel
                  documents={getDocumentsForReactiveJob(documents, job.id)}
                  entityType="reactive_job"
                  entityId={job.id}
                  asset={job.assetId ? assets.find((a) => a.id === job.assetId) || null : null}
                  defaultCategory="fault_photo"
                  heading="Before / After Photos & Job Reports"
                  emptyLabel="No additional before/after photos or engineer reports attached yet."
                  canUpload={Boolean(onUploadDocument)}
                  canDelete={canManageJobs || isAdmin}
                  compact
                  onUploadDocument={onUploadDocument}
                  onDeleteDocument={onDeleteDocument}
                />
              </div>
            )}

            {/* Job Costing & Purchase Orders */}
            {(onCreatePurchaseOrder || purchaseOrders.some((po) => po.reactiveJobId === job.id)) && (
              <div className="pt-2">
                <EntityCostingPanel
                  title="Job Costing, Quotes & Purchase Orders"
                  subtitle="Contractor quotes, POs, 3-way invoice variance & Customer Commercial View"
                  purchaseOrders={purchaseOrders}
                  quotes={quotes}
                  documents={documents}
                  reactiveJobId={job.id}
                  building={job.site || undefined}
                  prefill={{
                    sourceType: 'reactive',
                    title: `${job.referenceNumber}: ${job.description.slice(0, 80)}`,
                    assetId: job.assetId || undefined,
                    assetCode: job.assetCode || undefined,
                    building: job.site || undefined,
                    reactiveJobId: job.id,
                    reactiveJobRef: job.referenceNumber,
                  }}
                  canEdit={(canManageJobs || isAdmin) && Boolean(onCreatePurchaseOrder)}
                  canApprove={canManageJobs || isAdmin}
                  onCreatePo={(pf) => onCreatePurchaseOrder?.(pf)}
                  onEditPo={(po) => onEditPurchaseOrder?.(po)}
                  onDownloadPoPdf={onDownloadPurchaseOrderPdf}
                  onApprovePo={onApprovePurchaseOrder}
                  onCreateQuote={onCreateQuote}
                  onRequestContractorQuote={
                    onRequestContractorQuote ? () => onRequestContractorQuote(job) : undefined
                  }
                  onConvertQuoteToPo={onConvertQuoteToPo}
                  onOpenCustomerCommercialView={onOpenCustomerCommercialView}
                />
              </div>
            )}

            {job.status === 'completed' && job.completionSummary && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/30 p-3.5">
                <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 mb-1">
                  Resolution Summary · Completed {formatDateTime(job.completedAt)}
                </div>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {job.completionSummary}
                </p>
              </div>
            )}
          </div>

          {/* Assignment & Linked Asset Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Assigned Engineer / User</span>
                </label>
                {job.status !== 'completed' &&
                  canManageJobs &&
                  !doesJobBelongToEngineer(job, currentActor) && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        void runAction('assign', () =>
                          onAssign(job, {
                            id: currentActor.id,
                            username: currentActor.username,
                            name: currentActor.name,
                          })
                        )
                      }
                      className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      Assign to Me
                    </button>
                  )}
              </div>
              {job.status !== 'completed' && canManageJobs ? (
                <select
                  value={selectedMemberId}
                  onChange={(e) => handleAssignChange(e.target.value)}
                  disabled={busyAction !== null}
                  className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Unassigned (Open for Engineer Self-Claim)</option>
                  {activeMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({formatCompanyMemberRoleLabel(m.role)})
                      {m.jobTitle ? ` · ${m.jobTitle}` : ''}
                    </option>
                  ))}
                  {!selectedMemberId && job.assignedEngineerName && (
                    <option value="__current" disabled>
                      {job.assignedEngineerName}
                    </option>
                  )}
                </select>
              ) : (
                <div className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center text-xs font-medium text-slate-900 dark:text-slate-100">
                  {job.assignedEngineerName || 'Unassigned (Open Queue)'}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mb-1.5">
                <Wrench className="w-3.5 h-3.5" />
                <span>Linked Equipment Asset</span>
              </label>
              {job.assetCode ? (
                <div className="flex items-center justify-between gap-2 h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenAsset) {
                        onOpenAsset(job.assetId || job.assetCode!);
                        onClose();
                      }
                    }}
                    className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1.5 truncate cursor-pointer"
                  >
                    <span>{job.assetCode}</span>
                    {job.assetDescription && (
                      <span className="font-sans font-normal text-slate-600 dark:text-slate-400 truncate">
                        · {job.assetDescription}
                      </span>
                    )}
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </button>
                </div>
              ) : (
                <div>
                  {showAssetLinkPicker ? (
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={assetSearch}
                        onChange={(e) => setAssetSearch(e.target.value)}
                        placeholder="Search asset code..."
                        className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
                      />
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const found = assets.find((a) => a.id === e.target.value);
                          if (found) {
                            void runAction('link', async () => {
                              await onLinkAsset(job, found);
                              setShowAssetLinkPicker(false);
                            });
                          }
                        }}
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
                      >
                        <option value="">Choose asset to link...</option>
                        {filteredAssets.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.assetCode} — {a.assetDescription.slice(0, 40)}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowAssetLinkPicker(true)}
                      disabled={job.status === 'completed'}
                      className="h-10 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Link Asset from Register</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Timestamped Engineer Notes */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>Engineer Field Notes &amp; Activity Log ({sortedNotes.length})</span>
              </h3>
            </div>

            {job.status !== 'completed' && (
              <form onSubmit={handleAddNoteSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add an engineer note (findings, readings, parts used)..."
                  className="flex-1 h-10 px-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <button
                  type="submit"
                  disabled={!noteInput.trim() || busyAction !== null}
                  className="h-10 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Add Note</span>
                </button>
              </form>
            )}

            {sortedNotes.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                No engineer notes yet. Start the job or add a field observation above.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {sortedNotes.map((note) => (
                  <div
                    key={note.id}
                    className="px-3.5 py-2.5 bg-white dark:bg-slate-900 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-slate-900 dark:text-slate-100 leading-relaxed">
                        {note.text}
                      </p>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {note.authorName} · {note.type}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                      {formatDateTime(note.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Standardised Connected Records Panel */}
          {relationalDataset && (
            <ConnectedRecordsPanel
              entityType="reactive"
              entityId={job.id}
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
          )}
        </div>

        {/* Footer Secondary Actions */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            {onEscalateToCallout && !job.escalatedCalloutId && (
              <button
                type="button"
                onClick={() => onEscalateToCallout(job)}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5 text-rose-600" />
                <span>Escalate to Contractor Callout</span>
              </button>
            )}
            {job.escalatedCalloutId && (
              <span className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <PhoneCall className="w-3.5 h-3.5 text-rose-500" />
                Escalated to Contractor Callouts
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && onDelete && (
              confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-rose-600 font-medium">Delete job?</span>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction('delete', async () => {
                        await onDelete(job);
                        onClose();
                      })
                    }
                    className="h-8 px-2.5 rounded-md bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="h-8 px-2.5 rounded-md text-xs text-slate-500 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="h-9 px-3 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
    </SlideOverDrawer>
  );
};
