import React, { Suspense, useState, useEffect, useMemo, useRef } from 'react';
import {
  Wrench,
  QrCode,
  Smartphone,
  Plus,
  Search,
  Play,
  CheckCircle2,
  Clock,
  MapPin,
  Copy,
  Check,
  Download,
  Eye,
  Printer,
  LayoutGrid,
  List,
  UserCheck,
  AlertTriangle,
  ExternalLink,
  Save,
  Loader2,
  PhoneCall,
  Users,
  Edit3,
  BarChart3,
  Inbox,
  ArrowRight,
  X,
  Calendar,
  Zap,
} from 'lucide-react';
import {
  AssetItem,
  CalloutAssignmentType,
  CalloutRecord,
  CompanyRecord,
  ContractorSupplier,
  ManagedTeamMember,
} from '../../types';
import { PublicReactiveReport, TenantBrandingSettings } from '../../types/tenantPortal';
import {
  CreateReactiveJobInput,
  EngineerActor,
  ReactiveBreakdownJob,
  ReactiveJobUrgency,
} from '../../types/reactiveJob';
import {
  buildEngineerMobileUrl,
  computeElapsedWorkSeconds,
  doesJobBelongToEngineer,
  formatWorkDurationClock,
  formatWorkDurationShort,
  getSyncedReactiveJobIdForCallout,
} from '../../services/reactiveJobsService';
import {
  BRAND_COLOR_PRESETS,
  buildCompanyPortalUrl,
  fetchTenantBranding,
  loadLocalTenantBranding,
  normalizePortalSlug,
  registerLocalTenantBranding,
  saveTenantBranding,
} from '../../services/tenantPortalService';
import { generateQrDataUrl, renderBrandedPortalStickerPng } from '../../utils/qrCodeGenerator';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { isInHouseCallout } from '../../utils/calloutStorage';
import { buildAssetLookupIndex, findAssetForCallout } from '../../utils/calloutAssetLink';
import { ReactiveJobDetailModal } from './ReactiveJobDetailModal';
import { MonthlyCalloutChart } from '../callouts/MonthlyCalloutChart';
import { QrPortalStudioView } from '../callouts/QrPortalStudioView';
import {
  JobStatusStepper,
  getCalloutStepperStatus,
  isReactiveJobSlaOverdue,
} from '../shared/JobStatusStepper';
import { EntityChip } from '../shared/EntityChip';
import { EntityCompletenessBadges } from '../shared/PaperworkCompletenessBadges';
import { ExceptionDot, StatusHairline } from '../shared/StatusHairline';
import { UniversalVisualTimeline } from '../shared/UniversalVisualTimeline';
import { evaluateTradeMatch } from '../../utils/universalTimeline';

const BrandedPublicPortalPage = lazyWithRetry(() =>
  import('../portal/BrandedPublicPortalPage').then((m) => ({
    default: m.BrandedPublicPortalPage,
  }))
);

import { VisualJobLifecyclePipelineView } from './VisualJobLifecyclePipelineView';

export type ReactiveSubTab = 'pipeline' | 'board' | 'list' | 'timeline' | 'qr-page';
type AssignmentScopeFilter = 'all' | 'in_house' | 'contractor';
type UnifiedStage = 'reported' | 'ongoing' | 'completed';
type FlowStageFilter = 'all' | 'new' | 'assigned' | 'in_progress' | 'on_hold' | 'completed_today';
type AdminExceptionFocus =
  | 'all'
  | 'exceptions'
  | 'unassigned'
  | 'sla_at_risk'
  | 'on_hold'
  | 'awaiting_sign_off';

export function computeDualSlaMetrics(
  item: {
    urgency: ReactiveJobUrgency;
    createdAtMs: number;
    stage: UnifiedStage;
    isUnassigned: boolean;
    isPaused?: boolean;
    pausedAt?: string;
    totalPausedSeconds?: number;
    reactiveJob?: ReactiveBreakdownJob;
  },
  nowMs: number
) {
  const triageTargetMin =
    item.urgency === 'Emergency'
      ? 15
      : item.urgency === 'Urgent'
      ? 60
      : 240;
  const fixTargetMin =
    item.urgency === 'Emergency'
      ? 240
      : item.urgency === 'Urgent'
      ? 480
      : 2880;

  const rawElapsedSec = Math.max(60, Math.floor((nowMs - (item.createdAtMs || nowMs)) / 1000));
  const elapsedMin = Math.max(1, Math.floor(rawElapsedSec / 60));

  // Subtract accumulated pause seconds + any active pause window from Fix SLA clock
  const storedPausedSec =
    item.totalPausedSeconds ?? item.reactiveJob?.totalPausedSeconds ?? 0;
  const pausedAtIso = item.pausedAt || item.reactiveJob?.pausedAt;
  const activePauseMs =
    item.isPaused && pausedAtIso ? Date.parse(pausedAtIso) : NaN;
  const activePauseSec =
    Number.isFinite(activePauseMs) && nowMs > activePauseMs
      ? Math.floor((nowMs - activePauseMs) / 1000)
      : 0;
  const effectiveFixElapsedSec = Math.max(
    60,
    rawElapsedSec - Math.max(0, storedPausedSec + activePauseSec)
  );
  const effectiveFixElapsedMin = Math.max(1, Math.floor(effectiveFixElapsedSec / 60));

  const triageCompleted = !item.isUnassigned || item.stage !== 'reported';
  const triagePct = triageCompleted ? 100 : Math.min(100, Math.round((elapsedMin / triageTargetMin) * 100));
  const triageBreached = !triageCompleted && elapsedMin > triageTargetMin;
  const fixCompleted = item.stage === 'completed';
  const fixPct = fixCompleted
    ? 100
    : Math.min(100, Math.round((effectiveFixElapsedMin / fixTargetMin) * 100));
  const fixBreached = !fixCompleted && !item.isPaused && effectiveFixElapsedMin > fixTargetMin;

  const fmtRemain = (targetMin: number, usedMin: number, done: boolean, paused?: boolean) => {
    if (done) return 'Met';
    const diff = targetMin - usedMin;
    const base =
      diff <= 0
        ? Math.abs(diff) >= 60
          ? `+${Math.round(Math.abs(diff) / 60)}h over`
          : `+${Math.abs(diff)}m over`
        : diff >= 60
        ? `${Math.round(diff / 60)}h left`
        : `${diff}m left`;
    return paused ? `Paused · ${base}` : base;
  };

  return {
    triagePct,
    triageBreached,
    triageCompleted,
    triageLabel: fmtRemain(triageTargetMin, elapsedMin, triageCompleted),
    fixPct,
    fixBreached,
    fixCompleted,
    fixPaused: Boolean(item.isPaused && !fixCompleted),
    fixLabel: fmtRemain(fixTargetMin, effectiveFixElapsedMin, fixCompleted, item.isPaused),
  };
}

interface UnifiedReactiveItem {
  id: string;
  kind: 'in_house' | 'contractor';
  referenceNumber: string;
  stage: UnifiedStage;
  urgency: ReactiveJobUrgency;
  category: string;
  description: string;
  site: string;
  location: string;
  assetId?: string;
  assetCode?: string;
  assetDescription?: string;
  assigneeName: string;
  assigneeSubtext?: string;
  isUnassigned: boolean;
  isPaused: boolean;
  pauseReason?: string;
  createdAt: string;
  createdAtMs: number;
  reactiveJob?: ReactiveBreakdownJob;
  callout?: CalloutRecord;
}

interface ReactiveBreakdownViewProps {
  activeCompany: CompanyRecord;
  jobs: ReactiveBreakdownJob[];
  callouts?: CalloutRecord[];
  contractors?: ContractorSupplier[];
  assets: AssetItem[];
  explicitGroups?: import('../../types').ExplicitAssetGroup[];
  aliasRules?: import('../../types').AssetNameAliasRule[];
  teamMembers: ManagedTeamMember[];
  currentActor: EngineerActor;
  isAdmin: boolean;
  canManageJobs: boolean;
  isDemoMode: boolean;
  onCreateJob: (input: CreateReactiveJobInput) => Promise<void>;
  onOpenNewJob?: (defaultType?: CalloutAssignmentType) => void;
  onOpenCalloutDetail?: (callout: CalloutRecord) => void;
  onOpenUpdateCallout?: (callout: CalloutRecord) => void;
  onDeleteCallout?: (id: string) => void;
  onAssignJob: (
    job: ReactiveBreakdownJob,
    engineer: { id?: string; username?: string; name: string } | null
  ) => Promise<void>;
  onClaimAndStart: (job: ReactiveBreakdownJob) => Promise<void>;
  onStartJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onPauseJob: (job: ReactiveBreakdownJob, reason: string, detail: string) => Promise<void>;
  onResumeJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onAddNote: (job: ReactiveBreakdownJob, text: string) => Promise<void>;
  onAddClientUpdate?: (job: ReactiveBreakdownJob, message: string) => Promise<void>;
  onUpdateInternalNotes?: (job: ReactiveBreakdownJob, internalNotes: string) => Promise<void>;
  onUpdatePermitToWork?: (
    job: ReactiveBreakdownJob,
    ptw: import('../../types/reactiveJob').PermitToWorkRecord
  ) => Promise<void>;
  onBulkAssignJobs?: (
    jobs: ReactiveBreakdownJob[],
    engineer: { id?: string; username?: string; name: string } | null
  ) => Promise<void>;
  onCompleteJob: (
    job: ReactiveBreakdownJob,
    summary: string,
    closureMeta?: {
      failureCauseCode?: string;
      remedyCode?: string;
      customerSignOffName?: string;
    }
  ) => Promise<void>;
  onReopenJob: (job: ReactiveBreakdownJob, reason: string) => Promise<void>;
  onLinkAsset: (job: ReactiveBreakdownJob, asset: AssetItem) => Promise<void>;
  onDeleteJob?: (job: ReactiveBreakdownJob) => Promise<void>;
  onOpenAsset?: (assetCodeOrId: string) => void;
  onEscalateToCallout?: (job: ReactiveBreakdownJob) => void;
  onOpenEngineerMobile: () => void;
  onQrJobSubmitted?: (job: ReactiveBreakdownJob) => void;
  onSeedRandomEngineersAndJobs?: () => Promise<{ addedEngineers: number; addedJobs: number }>;
  /** Incoming public QR reports & studio support */
  publicReports?: PublicReactiveReport[];
  onUpdatePublicReportStatus?: (
    report: PublicReactiveReport,
    status: 'active' | 'ongoing' | 'closed'
  ) => void;
  onConvertPublicReportToCallout?: (report: PublicReactiveReport) => void;
  onPublicReportSubmitted?: (report: PublicReactiveReport) => void;
  tenantBranding?: TenantBrandingSettings;
  onTenantBrandingSaved?: (next: TenantBrandingSettings) => void;
  initialQrAssetId?: string | null;
  onConsumeInitialSubTab?: () => void;
  /** Incremented externally (e.g., from Guided Tour) to immediately open the Pop-Out Breakdown Intake Page */
  openPopoutTrigger?: number;
  /** Optional initial sub-tab */
  initialSubTab?: ReactiveSubTab;
  /** Optional external slide-over drawer handler */
  onSelectJobForDrawer?: (job: ReactiveBreakdownJob) => void;
  /** Global command bar search text */
  globalSearchQuery?: string;
  /** Active Pulse exception filter */
  pulseFilter?: 'unassigned_urgent' | 'sla_breach' | null;
  /** Incremented externally to open the Log New Job drawer */
  openNewModalTrigger?: number;
  /** Document Vault integration for before/after photos & reports */
  documents?: import('../../types').ComplianceDocument[];
  onUploadDocument?: (payload: import('../documents/DocumentUploadModal').DocumentUploadPayload) => Promise<import('../../types').ComplianceDocument>;
  onDeleteDocument?: (doc: import('../../types').ComplianceDocument) => Promise<void> | void;
  /** Phase 3 Job Costing & PO integration */
  purchaseOrders?: import('../../types').PurchaseOrderRecord[];
  quotes?: import('../../types').ContractorQuote[];
  onCreatePurchaseOrder?: (prefill: import('../finance/PurchaseOrderModal').PurchaseOrderPrefillContext) => void;
  onEditPurchaseOrder?: (po: import('../../types').PurchaseOrderRecord) => void;
  onDownloadPurchaseOrderPdf?: (po: import('../../types').PurchaseOrderRecord) => void;
  onApprovePurchaseOrder?: (po: import('../../types').PurchaseOrderRecord) => void;
  onCreateQuote?: (seed: import('../finance/QuoteEditorDrawer').QuoteEditorSeed) => void;
  onRequestContractorQuote?: (job: ReactiveBreakdownJob) => void;
  onConvertQuoteToPo?: (quote: import('../../types').ContractorQuote) => void;
  onOpenCustomerCommercialView?: (scope: {
    title: string;
    quotes: import('../../types').ContractorQuote[];
    purchaseOrders: import('../../types').PurchaseOrderRecord[];
  }) => void;
  /** Bidirectional relational navigation & linking */
  relationalDataset?: import('../../utils/relationalGraph').RelationalDataset;
  onNavigateEntity?: (
    type: import('../../utils/relationalGraph').RelationalEntityType,
    id: string,
    label: string
  ) => void;
  onOpenConnectionMap?: (
    type: import('../../utils/relationalGraph').RelationalEntityType,
    id: string,
    label?: string
  ) => void;
  canLinkRecords?: boolean;
  onLinkRecord?: (
    payload: import('../shared/ConnectedRecordsPanel').EntityLinkActionPayload
  ) => void | Promise<void>;
  onUnlinkRecord?: (
    payload: import('../shared/ConnectedRecordsPanel').EntityLinkActionPayload
  ) => void | Promise<void>;
  /** Live collections for Visual Job Lifecycle Pipeline (7-Stage End-to-End Tracker) */
  personalJobs?: import('../../types').PersonalJob[];
  permitsToWork?: import('../../types').PermitToWorkRecord[];
  siteVisits?: import('../../types').ContractorSiteVisitRecord[];
  onOpenContractorPassport?: (contractor: ContractorSupplier) => void;
  onOpenQuote?: (quote: import('../../types').ContractorQuote) => void;
  onOpenPermitsGate?: () => void;
  onOpenDocumentVault?: () => void;
  onOpenPersonalJobs?: () => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatRelativeAge(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '—';
  const diffMin = Math.max(0, Math.floor((Date.now() - parsed) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(parsed).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export const ReactiveBreakdownView: React.FC<ReactiveBreakdownViewProps> = ({
  activeCompany,
  jobs,
  callouts = [],
  contractors = [],
  assets,
  explicitGroups = [],
  aliasRules = [],
  teamMembers,
  currentActor,
  isAdmin,
  canManageJobs,
  isDemoMode,
  documents = [],
  onUploadDocument,
  onDeleteDocument,
  purchaseOrders = [],
  quotes = [],
  onCreatePurchaseOrder,
  onCreateQuote,
  onRequestContractorQuote,
  onConvertQuoteToPo,
  onOpenCustomerCommercialView,
  relationalDataset,
  onNavigateEntity,
  onOpenConnectionMap,
  canLinkRecords = false,
  onLinkRecord,
  onUnlinkRecord,
  personalJobs = [],
  permitsToWork = [],
  siteVisits = [],
  onOpenContractorPassport,
  onOpenQuote,
  onOpenPermitsGate,
  onOpenDocumentVault,
  onOpenPersonalJobs,
  onEditPurchaseOrder,
  onDownloadPurchaseOrderPdf,
  onApprovePurchaseOrder,
  onOpenNewJob,
  onOpenCalloutDetail,
  onOpenUpdateCallout,
  onAssignJob,
  onClaimAndStart,
  onStartJob,
  onPauseJob,
  onResumeJob,
  onAddNote,
  onAddClientUpdate,
  onUpdateInternalNotes,
  onUpdatePermitToWork,
  onBulkAssignJobs,
  onCompleteJob,
  onReopenJob,
  onLinkAsset,
  onDeleteJob,
  onOpenAsset,
  onEscalateToCallout,
  onOpenEngineerMobile,
  onQrJobSubmitted,
  onSeedRandomEngineersAndJobs,
  publicReports = [],
  onUpdatePublicReportStatus,
  onConvertPublicReportToCallout,
  onPublicReportSubmitted,
  tenantBranding: externalTenantBranding,
  onTenantBrandingSaved,
  initialQrAssetId = null,
  onConsumeInitialSubTab,
  openPopoutTrigger,
  initialSubTab,
  onSelectJobForDrawer,
  globalSearchQuery = '',
  pulseFilter = null,
  openNewModalTrigger,
}) => {
  const [subTab, setSubTab] = useState<ReactiveSubTab>(initialSubTab || 'pipeline');
  const [bulkSelectedJobIds, setBulkSelectedJobIds] = useState<Set<string>>(new Set());
  const [bulkTargetEngineerId, setBulkTargetEngineerId] = useState<string>('');
  const [isBulkAssigning, setIsBulkAssigning] = useState<boolean>(false);
  const [qrMode, setQrMode] = useState<'quick' | 'studio'>('quick');
  const [studioInitialAssetId, setStudioInitialAssetId] = useState<string | null>(initialQrAssetId);
  const [assignmentScope, setAssignmentScope] = useState<AssignmentScopeFilter>('all');
  const [stageFilter, setStageFilter] = useState<'all' | UnifiedStage>('all');
  const [flowStageFilter, setFlowStageFilter] = useState<FlowStageFilter>('all');
  const [adminExceptionFocus, setAdminExceptionFocus] = useState<AdminExceptionFocus>(() =>
    isAdmin ? 'exceptions' : 'all'
  );
  const [assignPopoverJobId, setAssignPopoverJobId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | ReactiveJobUrgency>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [showTrendChart, setShowTrendChart] = useState<boolean>(false);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [isPreviewPortalOpen, setIsPreviewPortalOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isSeedingSample, setIsSeedingSample] = useState(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
      if (initialSubTab === 'qr-page' && initialQrAssetId) {
        setQrMode('studio');
        setStudioInitialAssetId(initialQrAssetId);
      }
      onConsumeInitialSubTab?.();
    }
  }, [initialSubTab, initialQrAssetId, onConsumeInitialSubTab]);

  useEffect(() => {
    if (openPopoutTrigger && openPopoutTrigger > 0) {
      setIsPreviewPortalOpen(true);
    }
  }, [openPopoutTrigger]);

  const lastHandledNewModalTriggerRef = useRef<number>(0);
  useEffect(() => {
    if (
      openNewModalTrigger &&
      openNewModalTrigger > 0 &&
      openNewModalTrigger !== lastHandledNewModalTriggerRef.current &&
      onOpenNewJob
    ) {
      lastHandledNewModalTriggerRef.current = openNewModalTrigger;
      onOpenNewJob(assignmentScope === 'contractor' ? 'contractor' : 'in_house');
    }
  }, [openNewModalTrigger, onOpenNewJob, assignmentScope]);

  const assetIndex = useMemo(() => buildAssetLookupIndex(assets), [assets]);

  // Deduplicate and build unified items combining In-House Reactive jobs & External Contractor Callouts
  const unifiedItems = useMemo<UnifiedReactiveItem[]>(() => {
    const externalCalloutById = new Map<string, CalloutRecord>();
    const externalCallouts: CalloutRecord[] = [];
    for (const c of callouts) {
      if (!isInHouseCallout(c)) {
        externalCalloutById.set(c.id, c);
        externalCallouts.push(c);
      }
    }

    const items: UnifiedReactiveItem[] = [];

    // 1. In-House Reactive Breakdown Jobs (exclude any job mirrored purely from an external contractor callout)
    for (const job of jobs) {
      const linkedExternal =
        (job.escalatedCalloutId && externalCalloutById.get(job.escalatedCalloutId)) ||
        externalCallouts.find((c) => getSyncedReactiveJobIdForCallout(c.id) === job.id);
      if (linkedExternal) continue;

      const createdAtMs = Date.parse(job.createdAt) || 0;
      items.push({
        id: `in_house:${job.id}`,
        kind: 'in_house',
        referenceNumber: job.referenceNumber,
        stage: job.status,
        urgency: job.urgency,
        category: job.category,
        description: job.description,
        site: job.site,
        location: job.location,
        assetId: job.assetId,
        assetCode: job.assetCode,
        assetDescription: job.assetDescription,
        assigneeName: job.assignedEngineerName || 'Unassigned',
        assigneeSubtext: job.assignedEngineerName ? 'In-House Engineer' : 'Open Queue',
        isUnassigned: !job.assignedEngineerName,
        isPaused: Boolean(job.isPaused),
        pauseReason: job.pauseReason,
        createdAt: job.createdAt,
        createdAtMs,
        reactiveJob: job,
      });
    }

    // 2. External Contractor Callouts
    for (const c of externalCallouts) {
      const stage: UnifiedStage =
        c.status === 'closed' || c.isResolved
          ? 'completed'
          : c.status === 'ongoing' || c.contractorAttended
          ? 'ongoing'
          : 'reported';

      const createdAt = c.calloutDateTime || c.updatedAt || new Date().toISOString();
      const createdAtMs = Date.parse(createdAt) || 0;
      const linkedAsset = findAssetForCallout(c, assetIndex, { allowFallback: false });

      items.push({
        id: `contractor:${c.id}`,
        kind: 'contractor',
        referenceNumber: c.referenceNumber,
        stage,
        urgency: c.priority,
        category: c.tradeCategory || c.assetSystem || 'Specialist Trade',
        description: c.defectDescription,
        site: c.building || linkedAsset?.building || 'General Site',
        location: c.location || linkedAsset?.location || 'Site Area',
        assetId: linkedAsset?.id || (c.assetCode !== 'SITE-GEN' ? c.assetId : undefined),
        assetCode: c.assetCode && c.assetCode !== 'SITE-GEN' ? c.assetCode : undefined,
        assetDescription: c.assetDescription,
        assigneeName: c.contractorName || 'External Contractor',
        assigneeSubtext: c.attendingEngineerName
          ? `Tech: ${c.attendingEngineerName}`
          : c.contractorPhone || 'External Contractor',
        isUnassigned: !c.contractorName,
        isPaused: c.status === 'ongoing' && Boolean(c.partsRequired || c.unresolvedReason),
        pauseReason: c.partsRequired
          ? 'Parts Required'
          : c.unresolvedReason
          ? 'Follow-up Required'
          : undefined,
        createdAt,
        createdAtMs,
        callout: c,
      });
    }

    items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return items;
  }, [jobs, callouts, assetIndex]);

  // Counts for segmented scope bar & KPIs
  const scopeCounts = useMemo(() => {
    let all = 0;
    let inHouse = 0;
    let contractor = 0;
    for (const item of unifiedItems) {
      all++;
      if (item.kind === 'in_house') inHouse++;
      else contractor++;
    }
    return { all, inHouse, contractor };
  }, [unifiedItems]);

  // Company QR Branding State
  const siteList = useMemo(() => {
    const set = new Set<string>();
    for (const a of assets) {
      const b = (a.building || '').trim();
      if (b && b.toLowerCase() !== 'unassigned') set.add(b);
    }
    for (const item of unifiedItems) {
      const b = (item.site || '').trim();
      if (b && b.toLowerCase() !== 'unassigned') set.add(b);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [assets, unifiedItems]);

  const [branding, setBranding] = useState<TenantBrandingSettings>(
    () =>
      externalTenantBranding ||
      loadLocalTenantBranding(activeCompany.id, activeCompany.name, siteList)
  );
  const [slugInput, setSlugInput] = useState(branding.tenantSlug);
  const [welcomeInput, setWelcomeInput] = useState(branding.welcomeMessage);
  const [emergencyInput, setEmergencyInput] = useState(branding.emergencyBannerText);
  const [colorInput, setColorInput] = useState(branding.primaryColor);
  const [isSavingBranding, setIsSavingBranding] = useState(false);
  const [brandingFeedback, setBrandingFeedback] = useState<string | null>(null);

  const [breakdownQrDataUrl, setBreakdownQrDataUrl] = useState<string>('');
  const [engineerQrDataUrl, setEngineerQrDataUrl] = useState<string>('');
  const [copiedPortal, setCopiedPortal] = useState(false);
  const [copiedEngineer, setCopiedEngineer] = useState(false);
  const [downloadingPoster, setDownloadingPoster] = useState(false);

  // Live 1s timer tick when any in-house job has an active running timer
  const hasAnyRunningJob = useMemo(
    () => jobs.some((j) => j.status === 'ongoing' && !j.isPaused && Boolean(j.activeTimerStartedAt)),
    [jobs]
  );

  useEffect(() => {
    if (!hasAnyRunningJob) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasAnyRunningJob]);

  useEffect(() => {
    let cancelled = false;
    const local =
      externalTenantBranding ||
      loadLocalTenantBranding(activeCompany.id, activeCompany.name, siteList);
    setBranding(local);
    setSlugInput(local.tenantSlug);
    setWelcomeInput(local.welcomeMessage);
    setEmergencyInput(local.emergencyBannerText);
    setColorInput(local.primaryColor);

    fetchTenantBranding(activeCompany.id, activeCompany.name, siteList, {
      autoPublishIfMissing: isAdmin,
    }).then((loaded) => {
      if (cancelled) return;
      setBranding(loaded);
      setSlugInput(loaded.tenantSlug);
      setWelcomeInput(loaded.welcomeMessage);
      setEmergencyInput(loaded.emergencyBannerText);
      setColorInput(loaded.primaryColor);
    });
    return () => {
      cancelled = true;
    };
  }, [activeCompany.id, activeCompany.name, siteList, isAdmin, externalTenantBranding]);

  const breakdownPortalUrl = useMemo(
    () => buildCompanyPortalUrl(branding.tenantSlug),
    [branding.tenantSlug]
  );
  const engineerMobileUrl = useMemo(
    () => buildEngineerMobileUrl(activeCompany.code),
    [activeCompany.code]
  );

  useEffect(() => {
    let cancelled = false;
    generateQrDataUrl(breakdownPortalUrl, 340).then((url) => {
      if (!cancelled) setBreakdownQrDataUrl(url);
    });
    generateQrDataUrl(engineerMobileUrl, 340).then((url) => {
      if (!cancelled) setEngineerQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [breakdownPortalUrl, engineerMobileUrl]);

  // 5-Stage Clickable Flow Bar Counts (New -> Assigned -> In Progress -> On Hold / Parts -> Completed Today)
  const flowStageCounts = useMemo(() => {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    let newCount = 0;
    let assignedCount = 0;
    let inProgressCount = 0;
    let onHoldCount = 0;
    let completedTodayCount = 0;

    for (const item of unifiedItems) {
      if (item.stage === 'reported' && item.isUnassigned) newCount++;
      else if (item.stage === 'reported' && !item.isUnassigned) assignedCount++;
      else if (item.stage === 'ongoing' && !item.isPaused) inProgressCount++;
      else if (item.stage === 'ongoing' && item.isPaused) onHoldCount++;
      else if (item.stage === 'completed') {
        const compIso = item.reactiveJob?.completedAt || item.callout?.resolvedDateTime || item.createdAt;
        if ((compIso || '').startsWith(todayPrefix)) completedTodayCount++;
      }
    }
    return { newCount, assignedCount, inProgressCount, onHoldCount, completedTodayCount };
  }, [unifiedItems]);

  // Admin Exception Focus Counts (Unassigned, SLA At Risk, On Hold, Awaiting Sign-Off)
  const adminExceptionCounts = useMemo(() => {
    let unassigned = 0;
    let slaAtRisk = 0;
    let onHold = 0;
    let awaitingSignOff = 0;
    let anyException = 0;

    for (const item of unifiedItems) {
      const sla = computeDualSlaMetrics(item, nowMs);
      const isUnassignedEx = item.stage !== 'completed' && item.isUnassigned;
      const isSlaEx =
        item.stage !== 'completed' &&
        (sla.triageBreached || sla.fixBreached || sla.fixPct >= 75 || item.urgency === 'Emergency');
      const isOnHoldEx = item.stage === 'ongoing' && item.isPaused;
      const isAwaitingSignOffEx =
        item.stage === 'completed' &&
        Boolean(item.reactiveJob) &&
        (!item.reactiveJob?.requesterConfirmation ||
          item.reactiveJob?.requesterConfirmation === 'still_an_issue');

      if (isUnassignedEx) unassigned++;
      if (isSlaEx) slaAtRisk++;
      if (isOnHoldEx) onHold++;
      if (isAwaitingSignOffEx) awaitingSignOff++;
      if (isUnassignedEx || isSlaEx || isOnHoldEx || isAwaitingSignOffEx) anyException++;
    }

    return { unassigned, slaAtRisk, onHold, awaitingSignOff, anyException };
  }, [unifiedItems, nowMs]);

  // Engineer Capacity Strip (active jobs vs 5-job shift load ceiling)
  const engineerCapacityCards = useMemo(() => {
    const activeMembers = teamMembers.filter((m) => m.status !== 'suspended');
    return activeMembers.slice(0, 6).map((member) => {
      const assignedActive = jobs.filter(
        (j) =>
          j.status !== 'completed' &&
          !j.id.startsWith('callout-') &&
          (j.assignedEngineerId === member.id ||
            (j.assignedEngineerName || '').trim().toLowerCase() ===
              member.name.trim().toLowerCase())
      );
      const liveTimers = assignedActive.filter((j) => j.status === 'ongoing' && !j.isPaused).length;
      const capacityMax = 5;
      const loadPct = Math.min(100, Math.round((assignedActive.length / capacityMax) * 100));
      return {
        member,
        activeCount: assignedActive.length,
        liveTimers,
        capacityMax,
        loadPct,
        isOverloaded: assignedActive.length >= capacityMax,
      };
    });
  }, [teamMembers, jobs]);

  // Filtered Unified Items
  const filteredItems = useMemo(() => {
    const combinedQ = (searchQuery.trim() || globalSearchQuery.trim()).toLowerCase();
    const todayPrefix = new Date().toISOString().slice(0, 10);

    return unifiedItems.filter((item) => {
      if (assignmentScope !== 'all' && item.kind !== assignmentScope) return false;
      if (stageFilter !== 'all' && item.stage !== stageFilter) return false;
      if (flowStageFilter === 'new' && !(item.stage === 'reported' && item.isUnassigned)) return false;
      if (flowStageFilter === 'assigned' && !(item.stage === 'reported' && !item.isUnassigned)) return false;
      if (flowStageFilter === 'in_progress' && !(item.stage === 'ongoing' && !item.isPaused)) return false;
      if (flowStageFilter === 'on_hold' && !(item.stage === 'ongoing' && item.isPaused)) return false;
      if (flowStageFilter === 'completed_today') {
        const compIso = item.reactiveJob?.completedAt || item.callout?.resolvedDateTime || item.createdAt;
        if (item.stage !== 'completed' || !(compIso || '').startsWith(todayPrefix)) return false;
      }

      if (adminExceptionFocus !== 'all' && flowStageFilter === 'all' && stageFilter === 'all') {
        const sla = computeDualSlaMetrics(item, nowMs);
        const isUnassignedEx = item.stage !== 'completed' && item.isUnassigned;
        const isSlaEx =
          item.stage !== 'completed' &&
          (sla.triageBreached || sla.fixBreached || sla.fixPct >= 75 || item.urgency === 'Emergency');
        const isOnHoldEx = item.stage === 'ongoing' && item.isPaused;
        const isAwaitingSignOffEx =
          item.stage === 'completed' &&
          Boolean(item.reactiveJob) &&
          (!item.reactiveJob?.requesterConfirmation ||
            item.reactiveJob?.requesterConfirmation === 'still_an_issue');

        if (adminExceptionFocus === 'unassigned' && !isUnassignedEx) return false;
        if (adminExceptionFocus === 'sla_at_risk' && !isSlaEx) return false;
        if (adminExceptionFocus === 'on_hold' && !isOnHoldEx) return false;
        if (adminExceptionFocus === 'awaiting_sign_off' && !isAwaitingSignOffEx) return false;
        if (
          adminExceptionFocus === 'exceptions' &&
          adminExceptionCounts.anyException > 0 &&
          !(isUnassignedEx || isSlaEx || isOnHoldEx || isAwaitingSignOffEx)
        ) {
          return false;
        }
      }

      if (buildingFilter !== 'all' && item.site !== buildingFilter) return false;
      if (urgencyFilter !== 'all' && item.urgency !== urgencyFilter) return false;

      if (selectedMonth !== null) {
        const d = new Date(item.createdAt);
        if (d.getFullYear() !== selectedYear || d.getMonth() !== selectedMonth) {
          return false;
        }
      }

      if (assigneeFilter === 'unassigned') {
        if (!item.isUnassigned) return false;
      } else if (assigneeFilter === 'mine') {
        if (!item.reactiveJob || !doesJobBelongToEngineer(item.reactiveJob, currentActor)) {
          return false;
        }
      } else if (assigneeFilter.startsWith('eng:')) {
        const targetId = assigneeFilter.slice(4);
        if (
          !item.reactiveJob ||
          (item.reactiveJob.assignedEngineerId !== targetId &&
            (item.reactiveJob.assignedEngineerName || '').toLowerCase() !== targetId.toLowerCase())
        ) {
          return false;
        }
      } else if (assigneeFilter.startsWith('con:')) {
        const targetId = assigneeFilter.slice(4);
        if (!item.callout || item.callout.contractorId !== targetId) {
          return false;
        }
      }

      if (pulseFilter === 'unassigned_urgent') {
        if (
          item.stage === 'completed' ||
          !item.isUnassigned ||
          (item.urgency !== 'Emergency' && item.urgency !== 'Urgent')
        ) {
          return false;
        }
      }

      if (pulseFilter === 'sla_breach') {
        if (item.stage === 'completed') return false;
        const targetHours = item.urgency === 'Emergency' ? 4 : item.urgency === 'Urgent' ? 24 : 72;
        const breached = item.createdAtMs > 0 && nowMs > item.createdAtMs + targetHours * 3600 * 1000;
        if (item.urgency !== 'Emergency' && !breached) return false;
      }

      if (combinedQ) {
        const hay = `${item.referenceNumber} ${item.site} ${item.location} ${item.category} ${item.description} ${item.assetCode || ''} ${item.assetDescription || ''} ${item.assigneeName} ${item.assigneeSubtext || ''}`.toLowerCase();
        if (!hay.includes(combinedQ)) return false;
      }

      return true;
    });
  }, [
    unifiedItems,
    assignmentScope,
    stageFilter,
    flowStageFilter,
    adminExceptionFocus,
    adminExceptionCounts.anyException,
    buildingFilter,
    urgencyFilter,
    assigneeFilter,
    selectedMonth,
    selectedYear,
    searchQuery,
    globalSearchQuery,
    pulseFilter,
    nowMs,
    currentActor,
  ]);

  const reportedItems = useMemo(
    () => filteredItems.filter((i) => i.stage === 'reported'),
    [filteredItems]
  );
  const ongoingItems = useMemo(
    () => filteredItems.filter((i) => i.stage === 'ongoing'),
    [filteredItems]
  );
  const completedItems = useMemo(
    () => filteredItems.filter((i) => i.stage === 'completed'),
    [filteredItems]
  );

  const kpis = useMemo(() => {
    const scopePool =
      assignmentScope === 'all'
        ? unifiedItems
        : unifiedItems.filter((i) => i.kind === assignmentScope);
    const reported = scopePool.filter((i) => i.stage === 'reported');
    const ongoing = scopePool.filter((i) => i.stage === 'ongoing');
    const completed = scopePool.filter((i) => i.stage === 'completed');

    const reportedInHouse = reported.filter((i) => i.kind === 'in_house').length;
    const reportedContractor = reported.filter((i) => i.kind === 'contractor').length;
    const activeTimers = ongoing.filter((i) => i.kind === 'in_house' && !i.isPaused).length;
    const onHoldOrParts = ongoing.filter((i) => i.isPaused).length;

    return {
      totalCount: scopePool.length,
      reportedCount: reported.length,
      reportedInHouse,
      reportedContractor,
      ongoingCount: ongoing.length,
      activeTimers,
      onHoldOrParts,
      completedCount: completed.length,
    };
  }, [unifiedItems, assignmentScope]);

  const urgencyCounts = useMemo(() => {
    const scopePool =
      assignmentScope === 'all'
        ? unifiedItems
        : unifiedItems.filter((i) => i.kind === assignmentScope);
    let emergency = 0;
    let urgent = 0;
    let routine = 0;
    for (const item of scopePool) {
      if (item.urgency === 'Emergency') emergency += 1;
      else if (item.urgency === 'Urgent') urgent += 1;
      else routine += 1;
    }
    return {
      all: scopePool.length,
      Emergency: emergency,
      Urgent: urgent,
      Routine: routine,
    };
  }, [unifiedItems, assignmentScope]);

  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) || null,
    [jobs, selectedJobId]
  );

  const activeMembers = useMemo(
    () => teamMembers.filter((m) => m.status !== 'suspended'),
    [teamMembers]
  );

  const openPublicReports = useMemo(
    () => publicReports.filter((r) => r.status !== 'closed'),
    [publicReports]
  );

  const handleOpenUnifiedItem = (item: UnifiedReactiveItem) => {
    if (item.kind === 'in_house' && item.reactiveJob) {
      if (onSelectJobForDrawer) {
        onSelectJobForDrawer(item.reactiveJob);
      } else {
        setSelectedJobId(item.reactiveJob.id);
      }
    } else if (item.kind === 'contractor' && item.callout) {
      onOpenCalloutDetail?.(item.callout);
    }
  };

  const getItemLeftEdgeAccent = (item: UnifiedReactiveItem): string => {
    if (item.stage === 'completed') return '#059669';
    if (item.urgency === 'Emergency') return '#DC2626';
    if (item.urgency === 'Urgent' && item.isUnassigned) return '#DC2626';
    if (item.isPaused) return '#D97706';
    if (item.createdAtMs > 0) {
      const targetHours = item.urgency === 'Urgent' ? 24 : 72;
      if (nowMs > item.createdAtMs + targetHours * 3600 * 1000) return '#DC2626';
    }
    return item.kind === 'contractor' ? '#2563EB' : '#0D9488';
  };

  const handleExportUnifiedCsv = () => {
    const headers = [
      'Reference',
      'Dispatch Route',
      'Stage',
      'Priority',
      'Trade / Category',
      'Building / Site',
      'Location',
      'Asset Code',
      'Assigned Engineer / Contractor',
      'Description',
      'Created At',
    ];
    const rows = filteredItems.map((item) => [
      `"${item.referenceNumber}"`,
      `"${item.kind === 'in_house' ? 'In-House Engineer' : 'External Contractor'}"`,
      `"${item.stage}"`,
      `"${item.urgency}"`,
      `"${item.category.replace(/"/g, '""')}"`,
      `"${item.site.replace(/"/g, '""')}"`,
      `"${item.location.replace(/"/g, '""')}"`,
      `"${item.assetCode || ''}"`,
      `"${item.assigneeName.replace(/"/g, '""')}"`,
      `"${item.description.replace(/"/g, '""')}"`,
      `"${item.createdAt}"`,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Reactive_And_Callouts_${assignmentScope}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingBranding(true);
    setBrandingFeedback(null);
    try {
      const nextSlug = normalizePortalSlug(slugInput) || branding.tenantSlug;
      const { settings } = await saveTenantBranding(
        {
          ...branding,
          tenantId: activeCompany.id,
          companyName: activeCompany.name,
          tenantSlug: nextSlug,
          primaryColor: colorInput,
          welcomeMessage: welcomeInput,
          emergencyBannerText: emergencyInput,
          sites: siteList.length > 0 ? siteList : branding.sites,
        },
        {
          previousSlug: branding.tenantSlug,
          updatedBy: currentActor.name,
          syncToCloud: !isDemoMode,
        }
      );
      setBranding(settings);
      setSlugInput(settings.tenantSlug);
      onTenantBrandingSaved?.(settings);
      setBrandingFeedback('Company breakdown QR page settings saved.');
      window.setTimeout(() => setBrandingFeedback(null), 3500);
    } catch (err) {
      setBrandingFeedback(err instanceof Error ? err.message : 'Unable to save QR settings.');
    } finally {
      setIsSavingBranding(false);
    }
  };

  const handleDownloadStickerPng = async (type: 'breakdown' | 'engineer') => {
    setDownloadingPoster(true);
    try {
      const png = await renderBrandedPortalStickerPng({
        companyName: activeCompany.name,
        primaryColor: colorInput || branding.primaryColor,
        logoUrl: branding.logoUrl,
        qrUrl: type === 'breakdown' ? breakdownPortalUrl : engineerMobileUrl,
        primaryLabel:
          type === 'breakdown'
            ? `/${branding.tenantSlug}`
            : `CODE: ${activeCompany.code}`,
        secondaryLabel:
          type === 'breakdown'
            ? 'Scan to log a reactive breakdown straight onto the Estates board.'
            : 'Engineers: scan to open Mobile Job Console and save to your phone home screen.',
        scopeLabel:
          type === 'breakdown'
            ? 'Company Reactive Breakdown QR'
            : 'Engineer Mobile Field App QR',
        footerCta:
          type === 'breakdown'
            ? 'Scan to Report a Breakdown (Reported → Ongoing → Completed)'
            : 'Scan to Open Engineer Mobile & Save to Home Screen',
      });
      if (!png) return;
      const link = document.createElement('a');
      link.href = png;
      link.download = `${branding.tenantSlug}-${type}-qr-poster.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingPoster(false);
    }
  };

  const hasActiveFilters = Boolean(
    searchQuery ||
      buildingFilter !== 'all' ||
      urgencyFilter !== 'all' ||
      assigneeFilter !== 'all' ||
      stageFilter !== 'all' ||
      selectedMonth !== null
  );

  const getAssigneeInitials = (name: string, kind: 'in_house' | 'contractor' = 'in_house'): string => {
    const clean = (name || '').trim();
    if (!clean || clean.toLowerCase() === 'unassigned') {
      return kind === 'contractor' ? 'EX' : 'IH';
    }
    const parts = clean.split(/[\s/&_-]+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  };

  const renderUnifiedCard = (item: UnifiedReactiveItem) => {
    const job = item.reactiveJob;
    const callout = item.callout;
    const elapsed = job ? computeElapsedWorkSeconds(job, nowMs) : 0;
    const isRunning = Boolean(
      job && job.status === 'ongoing' && !job.isPaused && job.activeTimerStartedAt
    );
    const isOverdueSla = job
      ? isReactiveJobSlaOverdue(job)
      : callout
      ? isReactiveJobSlaOverdue({
          status: callout.status,
          urgency: callout.priority,
          createdAt: callout.calloutDateTime,
        })
      : false;

    const priorityPillClass =
      item.urgency === 'Emergency'
        ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/70'
        : item.urgency === 'Urgent'
        ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/70'
        : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200/80 dark:border-blue-800/60';

    const leftEdgeColor =
      item.stage === 'completed'
        ? '#10B981'
        : item.urgency === 'Emergency'
        ? '#DC2626'
        : item.urgency === 'Urgent'
        ? '#F59E0B'
        : '#2563EB';

    const photoThumb = job?.photoThumbnail;

    return (
      <div
        key={item.id}
        onClick={() => handleOpenUnifiedItem(item)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpenUnifiedItem(item);
          }
        }}
        style={{ borderLeftWidth: '4px', borderLeftColor: leftEdgeColor }}
        className="w-full text-left bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm rounded-xl p-4 transition-all cursor-pointer space-y-3"
      >
        {/* Top Row: Priority Pill + Reference Code + SLA / Age */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            {(canManageJobs || isAdmin) && onBulkAssignJobs && job && (
              <input
                type="checkbox"
                aria-label={`Select ${item.referenceNumber} for bulk reassign`}
                checked={bulkSelectedJobIds.has(job.id)}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  e.stopPropagation();
                  setBulkSelectedJobIds((prev) => {
                    const next = new Set(prev);
                    if (next.has(job.id)) next.delete(job.id);
                    else next.add(job.id);
                    return next;
                  });
                }}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer shrink-0"
              />
            )}
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${priorityPillClass}`}
            >
              {item.urgency}
            </span>
            <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
              {item.referenceNumber}
            </span>
            {item.kind === 'contractor' && (
              <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                · Contractor
              </span>
            )}
          </div>
          {isOverdueSla && item.stage !== 'completed' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 shrink-0">
              <Clock className="w-2.5 h-2.5" />
              <span>SLA</span>
            </span>
          ) : (
            <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
              {formatRelativeAge(item.createdAt)}
            </span>
          )}
        </div>

        {/* Main Content + Optional Inline Photo Thumbnail */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
              {item.description}
            </p>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className="truncate">
                {item.site} · {item.location}
              </span>
            </div>
            <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
              {item.assetCode && (
                <EntityChip
                  type="asset"
                  id={item.assetId || item.assetCode}
                  label={item.assetCode}
                  size="xs"
                  onClick={() => {
                    if (onNavigateEntity && item.assetId) {
                      onNavigateEntity('asset', item.assetId, item.assetCode!);
                    } else if (onOpenAsset) {
                      onOpenAsset(item.assetId || item.assetCode!);
                    }
                  }}
                />
              )}
              <EntityCompletenessBadges
                entityType={item.kind === 'contractor' ? 'callout' : 'reactive'}
                entityId={item.id}
                compact
              />
            </div>
          </div>

          {photoThumb && (
            <img
              src={photoThumb}
              alt={`Fault photo for ${item.referenceNumber}`}
              className="w-14 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800"
            />
          )}
        </div>

        {/* Dual SLA Progress Hairlines (Triage SLA & Fix SLA) */}
        {(() => {
          const sla = computeDualSlaMetrics(item, nowMs);
          return (
            <div className="grid grid-cols-2 gap-2.5 pt-1" data-dual-sla="true">
              <StatusHairline
                valuePct={sla.triagePct}
                warningThresholdPct={75}
                isBreached={sla.triageBreached}
                tone={sla.triageCompleted ? 'ok' : 'auto'}
                labelLeft="Triage SLA"
                labelRight={sla.triageLabel}
              />
              <StatusHairline
                valuePct={sla.fixPct}
                warningThresholdPct={75}
                isBreached={sla.fixBreached}
                tone={sla.fixCompleted ? 'ok' : 'auto'}
                labelLeft="Fix SLA"
                labelRight={sla.fixLabel}
              />
            </div>
          );
        })()}

        {/* Status Pill / Pause Notice if applicable */}
        {item.isPaused && item.stage === 'ongoing' && (
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/60 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
            <Clock className="w-3 h-3 shrink-0" />
            <span className="truncate">{item.pauseReason || 'On Hold / Awaiting Parts'}</span>
          </div>
        )}

        {/* Footer: Assignee Initials Avatar / Live Timer + 1-Click Assign Popover & Quick Action */}
        <div className="relative pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            {job && job.status === 'ongoing' ? (
              <div className="flex items-center gap-1.5 text-xs">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    isRunning
                      ? 'bg-teal-100 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300'
                      : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                  }`}
                  title={item.assigneeName}
                >
                  {getAssigneeInitials(item.assigneeName)}
                </span>
                <Clock
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isRunning
                      ? 'text-teal-600 dark:text-teal-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                />
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatWorkDurationClock(elapsed)}
                </span>
              </div>
            ) : job && job.status === 'completed' ? (
              <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium min-w-0">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono tabular-nums shrink-0">
                  {formatWorkDurationShort(job.accumulatedWorkSeconds)}
                </span>
                {job.assignedEngineerName && (
                  <span className="text-slate-500 dark:text-slate-400 truncate">
                    · {job.assignedEngineerName}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    item.isUnassigned
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      : item.kind === 'contractor'
                      ? 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300'
                      : 'bg-teal-100 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300'
                  }`}
                >
                  {getAssigneeInitials(item.assigneeName)}
                </span>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                  {item.isUnassigned ? 'Unassigned' : item.assigneeName}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {job && job.status !== 'completed' && canManageJobs && teamMembers.length > 0 && (
              <button
                type="button"
                data-quick-assign-btn={job.id}
                onClick={(e) => {
                  e.stopPropagation();
                  setAssignPopoverJobId((prev) => (prev === job.id ? null : job.id));
                }}
                className="h-7 px-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800 hover:bg-[#F3F4F6] dark:hover:bg-slate-700 text-[#111827] dark:text-slate-200 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition"
                title="1-click engineer assignment with trade-match hints"
              >
                <UserCheck className="w-3 h-3 text-[#6B7280]" />
                <span>Assign</span>
              </button>
            )}

            {job && job.status === 'reported' && !job.assignedEngineerName && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void onClaimAndStart(job);
                }}
                className="h-7 px-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Claim &amp; Start</span>
              </button>
            )}

            {job && job.status === 'reported' && job.assignedEngineerName && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void onStartJob(job);
                }}
                className="h-7 px-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Start</span>
              </button>
            )}

            {job && job.status === 'ongoing' && job.assignedEngineerName && (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[115px]">
                {job.assignedEngineerName}
              </span>
            )}
          </div>

          {/* 1-Click Engineer Assignment Popover with Trade-Match Hints */}
          {job && assignPopoverJobId === job.id && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 bottom-9 z-40 w-64 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 shadow-lg p-2 space-y-1"
            >
              <div className="px-2 py-1 flex items-center justify-between border-b border-[#E5E7EB] dark:border-slate-800">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Assign Engineer ({item.category})
                </span>
                <button
                  type="button"
                  onClick={() => setAssignPopoverJobId(null)}
                  className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {teamMembers
                  .filter((m) => m.status !== 'suspended')
                  .map((member) => {
                    const tradeMatch = evaluateTradeMatch(member.role, item.category);
                    const cap = engineerCapacityCards.find((c) => c.member.id === member.id);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => {
                          setAssignPopoverJobId(null);
                          void onAssignJob(job, {
                            id: member.id,
                            username: member.username,
                            name: member.name,
                          });
                        }}
                        className="w-full px-2 py-1.5 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 rounded-md flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 flex items-center gap-1.5">
                          <ExceptionDot
                            status={tradeMatch === 'matched' ? 'ok' : 'neutral'}
                            size="xs"
                            title={tradeMatch === 'matched' ? 'Trade Match' : 'General Assignment'}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#111827] dark:text-white truncate">
                              {member.name}
                            </div>
                            <div className="text-[10px] text-[#6B7280] truncate">
                              {member.role}
                              {tradeMatch === 'matched' ? ' · Trade Match' : ''}
                            </div>
                          </div>
                        </div>
                        {cap && (
                          <span className="font-mono text-[10px] text-[#6B7280] shrink-0">
                            {cap.activeCount}/{cap.capacityMax}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {callout && callout.status !== 'closed' && onOpenUpdateCallout && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenUpdateCallout(callout);
              }}
              className="h-7 px-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-200 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
            >
              <Edit3 className="w-3 h-3" />
              <span>Update</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {subTab === 'pipeline' ? (
        <div className="space-y-4">
          {/* Compact Sub-View Switcher Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-[#E5E7EB] dark:border-slate-700">
              <button
                id="reactive-subtab-pipeline-btn"
                type="button"
                onClick={() => setSubTab('pipeline')}
                className="h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-2xs cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 text-emerald-600" />
                <span>Visual Job Pipeline</span>
              </button>
              <button
                id="reactive-subtab-board-btn"
                type="button"
                onClick={() => setSubTab('board')}
                className="h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white cursor-pointer whitespace-nowrap"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Dispatch Board</span>
              </button>
              <button
                id="reactive-subtab-list-btn"
                type="button"
                onClick={() => setSubTab('list')}
                className="h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white cursor-pointer whitespace-nowrap"
              >
                <List className="w-3.5 h-3.5" />
                <span>Table View</span>
              </button>
              <button
                id="reactive-subtab-timeline-btn"
                type="button"
                onClick={() => setSubTab('timeline')}
                className="h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Dispatch Timeline</span>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('qr-page')}
                className="h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>QR &amp; Mobile</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPreviewPortalOpen(true)}
                className="h-8 px-3 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 text-[#111827] dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-teal-600" />
                <span>Pop-Out Intake</span>
              </button>
              <button
                type="button"
                onClick={onOpenEngineerMobile}
                className="h-8 px-3 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 text-[#111827] dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 text-teal-600" />
                <span>Engineer Mobile</span>
              </button>
            </div>
          </div>

          <VisualJobLifecyclePipelineView
            companyName={activeCompany.name}
            reactiveJobs={jobs}
            callouts={callouts}
            personalJobs={personalJobs}
            quotes={quotes}
            purchaseOrders={purchaseOrders}
            permitsToWork={permitsToWork}
            siteVisits={siteVisits}
            documents={documents}
            assets={assets}
            contractors={contractors}
            canManageCommercial={Boolean(isDemoMode || isAdmin || canManageJobs)}
            onLogNewJob={() => {
              if (onOpenNewJob) {
                onOpenNewJob('contractor');
              } else {
                setIsPreviewPortalOpen(true);
              }
            }}
            onInspectReactiveJob={(job) => {
              if (onSelectJobForDrawer) {
                onSelectJobForDrawer(job);
              } else {
                setSelectedJobId(job.id);
              }
            }}
            onInspectCallout={onOpenCalloutDetail}
            onOpenAsset={onOpenAsset}
            onOpenContractorPassport={onOpenContractorPassport}
            onOpenQuote={onOpenQuote}
            onOpenPurchaseOrder={onEditPurchaseOrder}
            onApprovePurchaseOrder={onApprovePurchaseOrder}
            onRaisePurchaseOrder={onCreatePurchaseOrder}
            onOpenPermitsGate={onOpenPermitsGate}
            onOpenDocumentVault={onOpenDocumentVault}
            onOpenPersonalJobs={onOpenPersonalJobs}
          />
        </div>
      ) : (
        <>
      {/* Top Header & KPI Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-slate-950 dark:text-white tracking-tight">
                Reactive &amp; Callouts Dispatch
              </h2>
              <span className="text-xs font-mono text-slate-400 dark:text-slate-500">
                {activeCompany.name}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Unified workspace for in-house reactive breakdowns and external contractor callouts — choose internal engineer or external vendor when logging any job.
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {canManageJobs && onSeedRandomEngineersAndJobs && jobs.length < 12 && (
              <button
                type="button"
                disabled={isSeedingSample}
                onClick={async () => {
                  setIsSeedingSample(true);
                  setSeedNotice(null);
                  try {
                    const res = await onSeedRandomEngineersAndJobs();
                    setSeedNotice(
                      `Loaded ${res.addedJobs} sample reactive jobs across ${
                        res.addedEngineers > 0 ? `${res.addedEngineers} newly added ` : ''
                      }engineers.`
                    );
                    window.setTimeout(() => setSeedNotice(null), 4500);
                  } finally {
                    setIsSeedingSample(false);
                  }
                }}
                className="h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {isSeedingSample ? (
                  <Loader2 className="w-4 h-4 animate-spin text-teal-700 dark:text-teal-400" />
                ) : (
                  <UserCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                )}
                <span>{isSeedingSample ? 'Seeding...' : 'Seed 12 Jobs'}</span>
              </button>
            )}
            <button
              type="button"
              id="reactive-popout-intake-btn"
              onClick={() => setIsPreviewPortalOpen(true)}
              className="h-10 px-3.5 rounded-xl border border-teal-700/40 dark:border-teal-500/40 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-900 dark:text-teal-200 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Pop-Out Intake</span>
            </button>
            <button
              type="button"
              onClick={onOpenEngineerMobile}
              className="h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Smartphone className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Engineer Mobile</span>
            </button>
            {subTab !== 'qr-page' && (
              <button
                type="button"
                onClick={handleExportUnifiedCsv}
                className="h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 text-slate-500" />
                <span>Export CSV</span>
              </button>
            )}
            <button
              type="button"
              id="log-unified-job-btn"
              onClick={() =>
                onOpenNewJob?.(assignmentScope === 'contractor' ? 'contractor' : 'in_house')
              }
              className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Log New Job</span>
            </button>
          </div>
        </div>

        {seedNotice && (
          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{seedNotice}</span>
          </div>
        )}

        {/* Clean 4-Metric Strip (Clickable to filter by Stage) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`text-left px-3.5 py-2.5 rounded-xl border transition cursor-pointer ${
              stageFilter === 'all'
                ? 'bg-slate-100/90 dark:bg-slate-800 border-slate-400 dark:border-slate-600'
                : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              All Reactive Jobs
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                {kpis.totalCount}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {scopeCounts.inHouse} in-house · {scopeCounts.contractor} contractor
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStageFilter(stageFilter === 'reported' ? 'all' : 'reported')}
            className={`text-left px-3.5 py-2.5 rounded-xl border transition cursor-pointer ${
              stageFilter === 'reported'
                ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700'
                : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Reported / Dispatched
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                {kpis.reportedCount}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {kpis.reportedInHouse} in-house · {kpis.reportedContractor} contractor
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStageFilter(stageFilter === 'ongoing' ? 'all' : 'ongoing')}
            className={`text-left px-3.5 py-2.5 rounded-xl border transition cursor-pointer ${
              stageFilter === 'ongoing'
                ? 'bg-teal-50/90 dark:bg-teal-950/40 border-teal-500 dark:border-teal-700'
                : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Ongoing Work
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                {kpis.ongoingCount}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {kpis.activeTimers} live timers · {kpis.onHoldOrParts} hold/parts
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStageFilter(stageFilter === 'completed' ? 'all' : 'completed')}
            className={`text-left px-3.5 py-2.5 rounded-xl border transition cursor-pointer ${
              stageFilter === 'completed'
                ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700'
                : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Completed &amp; Closed
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {kpis.completedCount}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                full audit trail
              </span>
            </div>
          </button>
        </div>

        {/* Admin Exception Focus Strip (defaults to exception states: Unassigned, SLA At Risk, On Hold, Awaiting Sign-Off) */}
        {isAdmin && (
          <div
            id="admin-reactive-exception-focus-bar"
            className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
            role="group"
            aria-label="Admin exception focus filters"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mr-1">
                Exception Queue:
              </span>
              {(
                [
                  {
                    id: 'exceptions' as const,
                    label: 'All Exceptions',
                    count: adminExceptionCounts.anyException,
                    tone: 'amber' as const,
                  },
                  {
                    id: 'unassigned' as const,
                    label: 'Unassigned',
                    count: adminExceptionCounts.unassigned,
                    tone: 'amber' as const,
                  },
                  {
                    id: 'sla_at_risk' as const,
                    label: 'SLA At Risk',
                    count: adminExceptionCounts.slaAtRisk,
                    tone: 'red' as const,
                  },
                  {
                    id: 'on_hold' as const,
                    label: 'On Hold',
                    count: adminExceptionCounts.onHold,
                    tone: 'amber' as const,
                  },
                  {
                    id: 'awaiting_sign_off' as const,
                    label: 'Awaiting Sign-Off',
                    count: adminExceptionCounts.awaitingSignOff,
                    tone: 'neutral' as const,
                  },
                  {
                    id: 'all' as const,
                    label: 'Show All Jobs',
                    count: unifiedItems.length,
                    tone: 'neutral' as const,
                  },
                ] as const
              ).map((pill) => {
                const isActive =
                  adminExceptionFocus === pill.id && flowStageFilter === 'all' && stageFilter === 'all';
                return (
                  <button
                    key={pill.id}
                    type="button"
                    data-admin-exception-filter={pill.id}
                    onClick={() => {
                      setFlowStageFilter('all');
                      setStageFilter('all');
                      setAdminExceptionFocus(pill.id);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#111827] text-white border-[#111827]'
                        : pill.tone === 'red' && pill.count > 0
                        ? 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100'
                        : pill.tone === 'amber' && pill.count > 0
                        ? 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                        : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F8F9FA]'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`font-mono text-[11px] font-bold tabular-nums ${
                        isActive ? 'text-gray-300' : 'text-[#6B7280]'
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Clickable 5-Stage Flow Bar: New -> Assigned -> In Progress -> On Hold / Parts -> Completed Today */}
        <div
          id="reactive-stage-flow-bar"
          className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Reactive job stage flow filter"
        >
          {(
            [
              { id: 'new' as const, label: 'New', count: flowStageCounts.newCount, dot: 'warning' as const },
              { id: 'assigned' as const, label: 'Assigned', count: flowStageCounts.assignedCount, dot: 'neutral' as const },
              { id: 'in_progress' as const, label: 'In Progress', count: flowStageCounts.inProgressCount, dot: 'ok' as const },
              { id: 'on_hold' as const, label: 'On Hold / Parts', count: flowStageCounts.onHoldCount, dot: 'warning' as const },
              { id: 'completed_today' as const, label: 'Completed Today', count: flowStageCounts.completedTodayCount, dot: 'ok' as const },
            ]
          ).map((step, idx) => {
            const active = flowStageFilter === step.id;
            return (
              <React.Fragment key={step.id}>
                {idx > 0 && (
                  <ArrowRight className="w-3 h-3 text-slate-300 dark:text-slate-700 shrink-0 hidden sm:inline" />
                )}
                <button
                  type="button"
                  data-flow-stage={step.id}
                  onClick={() => {
                    setStageFilter('all');
                    setFlowStageFilter((prev) => (prev === step.id ? 'all' : step.id));
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#111827] dark:bg-white text-white dark:text-slate-900 border-[#111827] dark:border-white'
                      : 'bg-[#F8F9FA] dark:bg-slate-950/50 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-800 hover:bg-[#F3F4F6] dark:hover:bg-slate-800'
                  }`}
                >
                  <ExceptionDot status={step.count > 0 ? step.dot : 'neutral'} size="xs" />
                  <span>{step.label}</span>
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      active ? 'text-slate-300 dark:text-slate-600' : 'text-[#6B7280] dark:text-slate-400'
                    }`}
                  >
                    {step.count}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
          {flowStageFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setFlowStageFilter('all')}
              className="ml-1 text-[11px] font-semibold text-[#6B7280] hover:text-[#111827] dark:hover:text-white underline cursor-pointer"
            >
              Clear stage
            </button>
          )}
        </div>

        {/* Engineer Capacity Cards Strip (clickable to filter by engineer) */}
        {engineerCapacityCards.length > 0 && subTab !== 'qr-page' && (
          <div
            id="reactive-engineer-capacity-strip"
            className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2"
          >
            <div className="flex items-center justify-between text-[11px] text-[#6B7280] dark:text-slate-400">
              <span className="font-semibold text-[#111827] dark:text-slate-200">
                Engineer Shift Capacity
              </span>
              <span>Click any engineer card to filter dispatch queue</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {engineerCapacityCards.map((cap) => {
                const filterKey = `eng:${cap.member.id}`;
                const isSelected = assigneeFilter === filterKey;
                return (
                  <button
                    key={cap.member.id}
                    type="button"
                    onClick={() => setAssigneeFilter(isSelected ? 'all' : filterKey)}
                    className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-[#111827]/5 dark:bg-slate-800 border-[#111827] dark:border-slate-400'
                        : 'bg-[#F8F9FA] dark:bg-slate-950/60 border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-white dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[9px] font-bold text-[#111827] dark:text-slate-100 flex items-center justify-center shrink-0">
                          {getAssigneeInitials(cap.member.name)}
                        </span>
                        <span className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                          {cap.member.name}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] font-bold text-[#6B7280] shrink-0">
                        {cap.activeCount}/{cap.capacityMax}
                      </span>
                    </div>
                    <StatusHairline
                      valuePct={cap.loadPct}
                      warningThresholdPct={75}
                      isBreached={cap.isOverloaded}
                      labelLeft={cap.member.role}
                      labelRight={cap.liveTimers > 0 ? `${cap.liveTimers} live` : 'Idle'}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Incoming QR Portal Submissions Inbox (when open public reports exist) */}
      {subTab !== 'qr-page' && openPublicReports.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-teal-200 dark:border-teal-800/80 overflow-hidden">
          <div className="px-4 py-2.5 bg-teal-50/70 dark:bg-teal-950/40 border-b border-teal-100 dark:border-teal-900/60 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Inbox className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span className="text-xs font-bold text-teal-950 dark:text-teal-100">
                Incoming QR Portal Reports
              </span>
              <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                ({openPublicReports.length} open)
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSubTab('qr-page');
                setQrMode('studio');
              }}
              className="text-xs font-semibold text-teal-800 dark:text-teal-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Manage QR Studio</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
            {openPublicReports.slice(0, 5).map((report) => (
              <div
                key={report.id}
                className="px-4 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-teal-800 dark:text-teal-300">
                      {report.referenceNumber}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {report.urgency}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{report.category}</span>
                  </div>
                  <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                    {report.description}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {report.site} · {report.location}
                    {report.reporterName ? ` · ${report.reporterName}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onConvertPublicReportToCallout && (
                    <button
                      type="button"
                      onClick={() => onConvertPublicReportToCallout(report)}
                      className="h-8 px-2.5 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition cursor-pointer"
                    >
                      Dispatch Job
                    </button>
                  )}
                  {onUpdatePublicReportStatus && (
                    <button
                      type="button"
                      onClick={() => onUpdatePublicReportStatus(report, 'closed')}
                      className="h-8 px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                    >
                      Close
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub-Navigation: View Switcher + Unified In-House / External Contractor Scope Switcher */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Primary View Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700">
            <button
              id="reactive-subtab-pipeline-btn"
              type="button"
              onClick={() => setSubTab('pipeline')}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <Zap className="w-3.5 h-3.5 text-emerald-600" />
              <span>Visual Job Pipeline</span>
            </button>
            <button
              id="reactive-subtab-board-btn"
              type="button"
              onClick={() => setSubTab('board')}
              className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                subTab === 'board'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Dispatch Board</span>
            </button>
            <button
              id="reactive-subtab-list-btn"
              type="button"
              onClick={() => setSubTab('list')}
              className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                subTab === 'list'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table View</span>
            </button>
            <button
              id="reactive-subtab-timeline-btn"
              type="button"
              onClick={() => setSubTab('timeline')}
              className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                subTab === 'timeline'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Dispatch Timeline</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('qr-page')}
              className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                subTab === 'qr-page'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>QR &amp; Mobile</span>
            </button>
          </div>

          {/* Segmented Scope Toggle: All | In-House | External Contractor */}
          {subTab !== 'qr-page' && (
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                id="scope-filter-all-btn"
                onClick={() => setAssignmentScope('all')}
                className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  assignmentScope === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>All Jobs</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-400">
                  {scopeCounts.all}
                </span>
              </button>
              <button
                type="button"
                id="scope-filter-inhouse-btn"
                onClick={() => setAssignmentScope('in_house')}
                className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  assignmentScope === 'in_house'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>In-House</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-400">
                  {scopeCounts.inHouse}
                </span>
              </button>
              <button
                type="button"
                id="scope-filter-contractor-btn"
                onClick={() => setAssignmentScope('contractor')}
                className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  assignmentScope === 'contractor'
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>External Contractor</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-400">
                  {scopeCounts.contractor}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Search & Secondary Filters */}
        {subTab !== 'qr-page' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56 sm:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ref, location, asset, vendor..."
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <select
              value={buildingFilter}
              onChange={(e) => setBuildingFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[160px]"
            >
              <option value="all">All Buildings</option>
              {siteList.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value as 'all' | ReactiveJobUrgency)}
              className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Priorities</option>
              <option value="Emergency">Emergency</option>
              <option value="Urgent">Urgent</option>
              <option value="Routine">Routine</option>
            </select>

            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[180px]"
            >
              <option value="all">All Assignees</option>
              <option value="mine">Assigned to Me</option>
              <option value="unassigned">Unassigned Queue</option>
              {activeMembers.length > 0 && (
                <optgroup label="In-House Engineers">
                  {activeMembers.map((m) => (
                    <option key={m.id} value={`eng:${m.id}`}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {contractors.length > 0 && (
                <optgroup label="External Contractors">
                  {contractors.map((c) => (
                    <option key={c.id} value={`con:${c.id}`}>
                      {c.companyName}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            {callouts.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTrendChart((v) => !v)}
                className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  showTrendChart
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
                title="Toggle Monthly Callout Trend Chart"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Trend</span>
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setBuildingFilter('all');
                  setUrgencyFilter('all');
                  setAssigneeFilter('all');
                  setStageFilter('all');
                  setSelectedMonth(null);
                }}
                className="h-9 px-2.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                Reset
              </button>
            )}
          </div>
        )}
      </div>

      {/* Optional Collapsible Monthly Callout Trend Chart */}
      {subTab !== 'qr-page' && showTrendChart && callouts.length > 0 && (
        <div className="space-y-2">
          <MonthlyCalloutChart
            callouts={callouts}
            selectedYear={selectedYear}
            onYearChange={setSelectedYear}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
          />
          {selectedMonth !== null && (
            <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200">
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span className="font-semibold">
                  Filtered to {MONTH_NAMES[selectedMonth]} {selectedYear}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMonth(null)}
                className="inline-flex items-center gap-1 font-semibold hover:underline cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear Month</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* VIEW 0: Global Dispatch & Plant Visual Timeline (People & Contractors + Assets & Groups) */}
      {subTab === 'timeline' && (
        <div id="reactive-dispatch-timeline-view" className="space-y-4">
          {relationalDataset ? (
            <UniversalVisualTimeline
              scopeType="global"
              dataset={relationalDataset}
              tenantId={activeCompany.id}
              teamMembers={teamMembers}
              explicitGroups={explicitGroups}
              aliasRules={aliasRules}
              defaultZoom="day"
              defaultGlobalMode="people"
              onNavigateEntity={onNavigateEntity}
            />
          ) : (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center text-xs text-[#6B7280]">
              Loading dispatch timeline dataset...
            </div>
          )}
        </div>
      )}

      {/* VIEW 1: 3-Column Visual Kanban Dispatch Board (New & Reported / In Progress / Completed) */}
      {subTab === 'board' && (
        <div id="reactive-visual-kanban-board" className="space-y-4">
          {/* Quick Priority Filter Pills */}
          <div
            role="group"
            aria-label="Filter dispatch board by priority"
            className="flex items-center gap-2 flex-wrap"
          >
            {(
              [
                {
                  id: 'all' as const,
                  label: 'All Faults',
                  count: urgencyCounts.all,
                  activeClass:
                    'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100',
                  idleClass:
                    'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800',
                  dotClass: '',
                },
                {
                  id: 'Emergency' as const,
                  label: 'Emergency',
                  count: urgencyCounts.Emergency,
                  activeClass: 'bg-rose-600 text-white border-rose-600',
                  idleClass:
                    'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900/70 hover:bg-rose-50 dark:hover:bg-rose-950/50',
                  dotClass: 'bg-rose-500',
                },
                {
                  id: 'Urgent' as const,
                  label: 'Urgent',
                  count: urgencyCounts.Urgent,
                  activeClass: 'bg-amber-600 text-white border-amber-600',
                  idleClass:
                    'bg-white dark:bg-slate-900 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900/70 hover:bg-amber-50 dark:hover:bg-amber-950/50',
                  dotClass: 'bg-amber-500',
                },
                {
                  id: 'Routine' as const,
                  label: 'Routine',
                  count: urgencyCounts.Routine,
                  activeClass: 'bg-blue-700 text-white border-blue-700',
                  idleClass:
                    'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900/70 hover:bg-blue-50 dark:hover:bg-blue-950/50',
                  dotClass: 'bg-blue-500',
                },
              ] as const
            ).map((pill) => {
              const active = urgencyFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setUrgencyFilter(active && pill.id !== 'all' ? 'all' : pill.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    active ? pill.activeClass : pill.idleClass
                  }`}
                >
                  {pill.dotClass && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-white' : pill.dotClass}`}
                    />
                  )}
                  <span>{pill.label}</span>
                  <span className="font-mono text-[11px] tabular-nums opacity-80">
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
            <section className="rounded-2xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/90 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between px-0.5 pb-1 border-b border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                    New &amp; Reported
                  </h3>
                </div>
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 font-mono text-xs font-bold tabular-nums">
                  {reportedItems.length}
                </span>
              </div>
              {reportedItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No new or reported faults matching your filter.
                </div>
              ) : (
                <div className="space-y-3">{reportedItems.map(renderUnifiedCard)}</div>
              )}
            </section>

            <section className="rounded-2xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/90 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between px-0.5 pb-1 border-b border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                    In Progress / Dispatched
                  </h3>
                </div>
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 font-mono text-xs font-bold tabular-nums">
                  {ongoingItems.length}
                </span>
              </div>
              {ongoingItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No jobs currently in progress or awaiting parts.
                </div>
              ) : (
                <div className="space-y-3">{ongoingItems.map(renderUnifiedCard)}</div>
              )}
            </section>

            <section className="rounded-2xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/90 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between px-0.5 pb-1 border-b border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                    Completed / Closed
                  </h3>
                </div>
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 font-mono text-xs font-bold tabular-nums">
                  {completedItems.length}
                </span>
              </div>
              {completedItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Completed breakdowns and closed contractor callouts appear here.
                </div>
              ) : (
                <div className="space-y-3">{completedItems.map(renderUnifiedCard)}</div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* VIEW 2: Unified Dense Operational Table */}
      {subTab === 'list' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-3 px-4">Reference &amp; Route</th>
                  <th className="py-3 px-4">Fault &amp; Location</th>
                  <th className="py-3 px-4">Asset</th>
                  <th className="py-3 px-4">Stage &amp; Progress</th>
                  <th className="py-3 px-4">Engineer / Contractor</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <p className="font-semibold text-slate-700 dark:text-slate-300">
                        No reactive or contractor jobs match the current filters.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenNewJob?.(assignmentScope === 'contractor' ? 'contractor' : 'in_house')
                        }
                        className="mt-3 h-9 px-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Log New Job</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item, rowIdx) => {
                    const job = item.reactiveJob;
                    const callout = item.callout;
                    const elapsed = job ? computeElapsedWorkSeconds(job, nowMs) : 0;
                    const leftEdgeColor = getItemLeftEdgeAccent(item);
                    const isOddRow = rowIdx % 2 === 1;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => handleOpenUnifiedItem(item)}
                        style={{ borderLeftWidth: '4px', borderLeftColor: leftEdgeColor }}
                        className={`transition-colors duration-100 cursor-pointer ${
                          isOddRow
                            ? 'bg-slate-50/75 dark:bg-slate-800/35 hover:bg-blue-50/90 dark:hover:bg-slate-800/80'
                            : 'bg-white dark:bg-slate-900 hover:bg-blue-50/90 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                              {item.referenceNumber}
                            </span>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span
                              className={`text-[11px] font-semibold ${
                                item.kind === 'in_house'
                                  ? 'text-teal-700 dark:text-teal-400'
                                  : 'text-blue-700 dark:text-blue-400'
                              }`}
                            >
                              {item.kind === 'in_house' ? 'In-House' : 'Contractor'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            <span
                              className={
                                item.urgency === 'Emergency'
                                  ? 'text-rose-700 dark:text-rose-400 font-semibold'
                                  : item.urgency === 'Urgent'
                                  ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                  : ''
                              }
                            >
                              {item.urgency}
                            </span>{' '}
                            · {item.category}
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-md">
                          <div className="font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                            {item.description}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {item.site} · {item.location} · {formatRelativeAge(item.createdAt)}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {item.assetCode ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onOpenAsset) onOpenAsset(item.assetId || item.assetCode!);
                              }}
                              className="font-mono font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                            >
                              {item.assetCode}
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="space-y-1">
                            {job ? (
                              <>
                                <JobStatusStepper
                                  status={
                                    job.status === 'ongoing' && job.isPaused ? 'paused' : job.status
                                  }
                                  jobType="reactive"
                                  isOverdue={isReactiveJobSlaOverdue(job)}
                                  statusHint={job.isPaused ? job.pauseReason || 'Hold' : undefined}
                                  compact
                                />
                                <div className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                                  {formatWorkDurationClock(elapsed)}
                                </div>
                              </>
                            ) : callout ? (
                              <>
                                <JobStatusStepper
                                  status={getCalloutStepperStatus(callout)}
                                  jobType="reactive"
                                  isOverdue={isReactiveJobSlaOverdue({
                                    status: callout.status,
                                    urgency: callout.priority,
                                    createdAt: callout.calloutDateTime,
                                  })}
                                  statusHint={item.pauseReason}
                                  compact
                                />
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {callout.status === 'closed'
                                    ? 'Signed off'
                                    : callout.contractorAttended
                                    ? 'Attended on site'
                                    : 'Awaiting attendance'}
                                </div>
                              </>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {item.isUnassigned ? (
                              <span className="text-slate-400">Unassigned</span>
                            ) : (
                              item.assigneeName
                            )}
                          </div>
                          {item.assigneeSubtext && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {item.assigneeSubtext}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {callout && callout.status !== 'closed' && onOpenUpdateCallout && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenUpdateCallout(callout);
                                }}
                                className="h-8 px-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 cursor-pointer"
                              >
                                Update
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenUnifiedItem(item);
                              }}
                              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              Inspect
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: Dedicated Per-Company Breakdown QR Page, Engineer Mobile & QR Sticker Studio */}
      {subTab === 'qr-page' && (
        <div className="space-y-4">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setQrMode('quick')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                qrMode === 'quick'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Company QR &amp; Engineer Mobile
            </button>
            <button
              type="button"
              onClick={() => setQrMode('studio')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                qrMode === 'studio'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Asset &amp; Location Sticker Studio
            </button>
          </div>

          {qrMode === 'studio' ? (
            <QrPortalStudioView
              tenantId={activeCompany.id}
              branding={branding}
              onBrandingSaved={(next) => {
                setBranding(next);
                onTenantBrandingSaved?.(next);
              }}
              assets={assets}
              buildings={siteList}
              callouts={callouts}
              publicReports={publicReports}
              isAdmin={isAdmin}
              isDemoMode={isDemoMode}
              currentUserLabel={currentActor.name}
              initialAssetId={studioInitialAssetId}
              onPublicReportSubmitted={onPublicReportSubmitted}
            />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {/* Card 1: Company Breakdown QR Code & Customisation */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-white">
                      {activeCompany.name} — Breakdown QR Page
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Display this QR code in plant rooms, receptions, and kitchens. Scans log directly to this company&rsquo;s Reported queue.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPreviewPortalOpen(true)}
                    className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Test Form</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shrink-0">
                    {breakdownQrDataUrl ? (
                      <img
                        src={breakdownQrDataUrl}
                        alt={`${activeCompany.name} breakdown reporting QR code`}
                        className="w-40 h-40 object-contain"
                      />
                    ) : (
                      <div className="w-40 h-40 flex items-center justify-center text-slate-400">
                        <QrCode className="w-10 h-10" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-3 w-full">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Direct Company Breakdown Link
                      </div>
                      <div className="mt-1 font-mono text-xs text-slate-800 dark:text-slate-200 break-all bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                        {breakdownPortalUrl}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setIsPreviewPortalOpen(true)}
                        className="h-9 px-3 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Pop-Out Intake Form</span>
                      </button>

                      <a
                        href={breakdownPortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => registerLocalTenantBranding(branding)}
                        className="h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open in New Tab</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(breakdownPortalUrl);
                          setCopiedPortal(true);
                          window.setTimeout(() => setCopiedPortal(false), 2000);
                        }}
                        className="h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {copiedPortal ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedPortal ? 'Copied' : 'Copy Link'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={downloadingPoster}
                        onClick={() => void handleDownloadStickerPng('breakdown')}
                        className="h-9 px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download QR Poster PNG</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print Page</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Company QR Branding Settings */}
                <form
                  onSubmit={handleSaveBranding}
                  className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Company Portal Slug
                      </label>
                      <input
                        type="text"
                        value={slugInput}
                        onChange={(e) => setSlugInput(e.target.value)}
                        disabled={!isAdmin}
                        className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Brand Header Colour
                      </label>
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        {BRAND_COLOR_PRESETS.map((preset) => (
                          <button
                            key={preset.hex}
                            type="button"
                            disabled={!isAdmin}
                            onClick={() => setColorInput(preset.hex)}
                            title={preset.label}
                            style={{ backgroundColor: preset.hex }}
                            className={`w-7 h-7 rounded-lg cursor-pointer transition ${
                              colorInput.toUpperCase() === preset.hex.toUpperCase()
                                ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white'
                                : 'opacity-80 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Portal Welcome Prompt
                    </label>
                    <input
                      type="text"
                      value={welcomeInput}
                      onChange={(e) => setWelcomeInput(e.target.value)}
                      disabled={!isAdmin}
                      className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Emergency Safety Banner
                    </label>
                    <input
                      type="text"
                      value={emergencyInput}
                      onChange={(e) => setEmergencyInput(e.target.value)}
                      disabled={!isAdmin}
                      className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white disabled:opacity-60"
                    />
                  </div>

                  {isAdmin && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-teal-700 dark:text-teal-400 font-medium">
                        {brandingFeedback || ''}
                      </span>
                      <button
                        type="submit"
                        disabled={isSavingBranding}
                        className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {isSavingBranding ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>Save QR Page</span>
                      </button>
                    </div>
                  )}
                </form>
              </section>

              {/* Card 2: Engineer Mobile Field App QR & Home Screen Setup */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-white">
                      Engineer Mobile App — Save to Phone
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Engineers scan this QR code once on their phone, sign in with Company Code + 6-digit PIN, and save to their Home Screen.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenEngineerMobile}
                    className="h-9 px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Launch Now</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shrink-0">
                    {engineerQrDataUrl ? (
                      <img
                        src={engineerQrDataUrl}
                        alt={`${activeCompany.name} engineer mobile app QR code`}
                        className="w-40 h-40 object-contain"
                      />
                    ) : (
                      <div className="w-40 h-40 flex items-center justify-center text-slate-400">
                        <Smartphone className="w-10 h-10" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-3 w-full">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Engineer Mobile URL · Company Code:{' '}
                        <span className="font-mono text-slate-900 dark:text-white">
                          {activeCompany.code}
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-xs text-slate-800 dark:text-slate-200 break-all bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                        {engineerMobileUrl}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(engineerMobileUrl);
                          setCopiedEngineer(true);
                          window.setTimeout(() => setCopiedEngineer(false), 2000);
                        }}
                        className="h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {copiedEngineer ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedEngineer ? 'Copied' : 'Copy Engineer Link'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={downloadingPoster}
                        onClick={() => void handleDownloadStickerPng('engineer')}
                        className="h-9 px-3 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Engineer QR PNG</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <div className="font-bold text-slate-900 dark:text-white">
                      What Engineers Can Do on Mobile
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      View assigned breakdowns, claim open Reported jobs in 1 tap, run a live work stopwatch, pause with a reason, add timestamped notes, and mark jobs Completed.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Save to iPhone &amp; Android Home Screen
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      Open the link on mobile, tap <strong>Save App</strong> (Android Chrome) or{' '}
                      <strong>Share → Add to Home Screen</strong> (iOS Safari), and enable &ldquo;Launch directly into Engineer Mobile&rdquo;.
                    </p>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* Bulk Reassign Floating Action Bar (Admin / Manager multi-select) */}
      {(canManageJobs || isAdmin) && onBulkAssignJobs && bulkSelectedJobIds.size > 0 && (
        <div
          id="reactive-bulk-reassign-bar"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 rounded-xl border border-slate-300 bg-slate-900 text-white px-4 py-2.5 shadow-xl flex flex-wrap items-center gap-3 text-xs"
        >
          <span className="font-bold">
            {bulkSelectedJobIds.size} job{bulkSelectedJobIds.size === 1 ? '' : 's'} selected
          </span>
          <select
            value={bulkTargetEngineerId}
            onChange={(e) => setBulkTargetEngineerId(e.target.value)}
            className="h-8 px-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs"
          >
            <option value="">Unassign (Return to Open Queue)</option>
            {teamMembers
              .filter((m) => m.status !== 'suspended')
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role})
                </option>
              ))}
          </select>
          <button
            type="button"
            disabled={isBulkAssigning}
            onClick={async () => {
              const targetJobs = jobs.filter((j) => bulkSelectedJobIds.has(j.id));
              if (targetJobs.length === 0) return;
              const member = teamMembers.find((m) => m.id === bulkTargetEngineerId) || null;
              setIsBulkAssigning(true);
              try {
                await onBulkAssignJobs(
                  targetJobs,
                  member ? { id: member.id, username: member.username, name: member.name } : null
                );
                setBulkSelectedJobIds(new Set());
              } finally {
                setIsBulkAssigning(false);
              }
            }}
            className="h-8 px-3 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
          >
            {isBulkAssigning ? 'Reassigning...' : 'Bulk Reassign'}
          </button>
          <button
            type="button"
            onClick={() => setBulkSelectedJobIds(new Set())}
            className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}
        </>
      )}

      {/* In-House Reactive Job Detail Inspector Modal */}
      <ReactiveJobDetailModal
        job={selectedJob}
        onClose={() => setSelectedJobId(null)}
        teamMembers={teamMembers}
        assets={assets}
        documents={documents}
        purchaseOrders={purchaseOrders}
        quotes={quotes}
        relationalDataset={relationalDataset}
        tenantId={activeCompany.id}
        onNavigateEntity={(type, id, label) => {
          setSelectedJobId(null);
          onNavigateEntity?.(type, id, label);
        }}
        onOpenConnectionMap={onOpenConnectionMap}
        canLinkRecords={canLinkRecords}
        onLinkRecord={onLinkRecord}
        onUnlinkRecord={onUnlinkRecord}
        onUploadDocument={onUploadDocument}
        onDeleteDocument={onDeleteDocument}
        onCreatePurchaseOrder={onCreatePurchaseOrder}
        onEditPurchaseOrder={onEditPurchaseOrder}
        onDownloadPurchaseOrderPdf={onDownloadPurchaseOrderPdf}
        onApprovePurchaseOrder={onApprovePurchaseOrder}
        onCreateQuote={onCreateQuote}
        onRequestContractorQuote={onRequestContractorQuote}
        onConvertQuoteToPo={onConvertQuoteToPo}
        onOpenCustomerCommercialView={onOpenCustomerCommercialView}
        currentActor={currentActor}
        isAdmin={isAdmin}
        canManageJobs={canManageJobs}
        isDemoMode={isDemoMode}
        onAssign={onAssignJob}
        onClaimAndStart={onClaimAndStart}
        onStart={onStartJob}
        onPause={onPauseJob}
        onResume={onResumeJob}
        onAddNote={onAddNote}
        onAddClientUpdate={onAddClientUpdate}
        onUpdateInternalNotes={onUpdateInternalNotes}
        onUpdatePermitToWork={onUpdatePermitToWork}
        onComplete={onCompleteJob}
        onReopen={onReopenJob}
        onLinkAsset={onLinkAsset}
        onDelete={onDeleteJob}
        onOpenAsset={onOpenAsset}
        onEscalateToCallout={onEscalateToCallout}
      />

      {/* Fullscreen Pop-Out Customer & Staff Reactive Breakdown Intake Page */}
      {isPreviewPortalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-50 overflow-y-auto">
          <Suspense
            fallback={
              <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-600">
                Loading preview portal...
              </div>
            }
          >
            <BrandedPublicPortalPage
              routeParams={{ portal: branding.tenantSlug }}
              isPopoutMode={true}
              standaloneUrl={breakdownPortalUrl}
              exitLabel="Back to Reactive & Callouts"
              syncToCloud={!isDemoMode}
              previewBrandingOverride={{
                ...branding,
                primaryColor: colorInput || branding.primaryColor,
                welcomeMessage: welcomeInput || branding.welcomeMessage,
                emergencyBannerText: emergencyInput || branding.emergencyBannerText,
                sites: siteList.length > 0 ? siteList : branding.sites,
              }}
              onExitPreview={() => setIsPreviewPortalOpen(false)}
              onJobSubmitted={(createdJob) => {
                if (onQrJobSubmitted) onQrJobSubmitted(createdJob);
              }}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
};
