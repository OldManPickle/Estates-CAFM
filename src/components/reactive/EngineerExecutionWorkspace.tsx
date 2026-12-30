import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CloudOff,
  FileText,
  KeyRound,
  Layers,
  Loader2,
  MapPin,
  Package,
  Pause,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { AssetItem as Asset, AssetPpmRegime, CompanyRecord, ComplianceDocument } from '../../types';
import {
  CreateReactiveJobInput,
  PAUSE_REASON_PRESETS,
  ReactiveBreakdownJob,
  ReactiveJobUrgency,
} from '../../types/reactiveJob';
import { PublicFaultCategory } from '../../types/tenantPortal';
import {
  isJobEligibleForEngineerOpenPool,
  isReactiveJobAssignedToEngineer,
  RbacActorContext,
} from '../../utils/rbac';
import { selectHeroShiftJob } from '../../utils/uxSprintHelpers';
import {
  computeElapsedWorkSeconds,
  formatWorkDurationClock,
} from '../../services/reactiveJobsService';
import {
  enqueueEngineerOfflineAction,
  flushEngineerOfflineQueue,
  listPendingEngineerActions,
} from '../../services/offlineEngineerQueue';

type EngineerTab = 'assigned' | 'timeline' | 'log-fault' | 'open-pool';

interface EngineerExecutionWorkspaceProps {
  activeCompany: CompanyRecord;
  actor: RbacActorContext;
  /** Already query-scoped & redacted reactive jobs for this engineer */
  reactiveJobs: ReactiveBreakdownJob[];
  /** Query-scoped assets (commercial costs stripped) */
  assets: Asset[];
  /** Active PPM schedules assigned to this engineer or matching site */
  ppmRegimes: AssetPpmRegime[];
  /** Scoped RAMS / SOP / site docs only (no commercial quotes/invoices) */
  documents: ComplianceDocument[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onClaimOpenPoolJob: (job: ReactiveBreakdownJob, startImmediately?: boolean) => Promise<void>;
  onStartJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onPauseJob: (job: ReactiveBreakdownJob, reason: string, detail: string) => Promise<void>;
  onResumeJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onCompleteJob: (job: ReactiveBreakdownJob, summary: string) => Promise<void>;
  onLogFault: (input: Omit<CreateReactiveJobInput, 'tenantId' | 'tenantSlug' | 'source'>) => Promise<void>;
  onConsumeBarcode: (
    job: ReactiveBreakdownJob,
    entry: { code: string; label: string; quantity: number }
  ) => Promise<void>;
  onAttachBeforeAfterPhoto: (
    job: ReactiveBreakdownJob,
    slot: 'before' | 'after',
    dataUrl: string
  ) => Promise<void>;
  onCompletePpmRegime?: (asset: Asset, regime: AssetPpmRegime) => void;
  onOpenAssetSpecs?: (asset: Asset) => void;
  onOpenPinSwitch?: () => void;
}

const FAULT_CATEGORIES: PublicFaultCategory[] = [
  'HVAC',
  'Plumbing',
  'Electrical',
  'Fabric',
  'Fire/Safety',
  'Other',
];

const COMMON_BARCODE_SKUS = [
  { code: 'SKU-FLT-G4-600', label: 'AHU Panel Filter G4 (592×592mm)' },
  { code: 'SKU-BLT-SPA1250', label: 'Drive Belt SPA-1250' },
  { code: 'SKU-VLV-TMV3-15', label: 'TMV3 Thermostatic Mixing Valve 15mm' },
  { code: 'SKU-BLR-IGN-01', label: 'Commercial Boiler Ignition Electrode' },
  { code: 'SKU-EML-BAT-3H', label: 'Emergency Bulkhead 3h NiMH Battery Pack' },
];

async function compressPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const EngineerExecutionWorkspace: React.FC<EngineerExecutionWorkspaceProps> = ({
  activeCompany,
  actor,
  reactiveJobs,
  assets,
  ppmRegimes,
  documents,
  isLoading = false,
  errorMessage = null,
  onClaimOpenPoolJob,
  onStartJob,
  onPauseJob,
  onResumeJob,
  onCompleteJob,
  onLogFault,
  onConsumeBarcode,
  onAttachBeforeAfterPhoto,
  onCompletePpmRegime,
  onOpenAssetSpecs,
  onOpenPinSwitch,
}) => {
  const [activeTab, setActiveTab] = useState<EngineerTab>('assigned');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);

  // Per-job interactive states
  const [pinnedHeroJobId, setPinnedHeroJobId] = useState<string | null>(null);
  const heroShift = useMemo(
    () => selectHeroShiftJob(reactiveJobs, actor, pinnedHeroJobId),
    [reactiveJobs, actor, pinnedHeroJobId]
  );
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  // Hold / Parts inline panel
  const [pauseTargetJobId, setPauseTargetJobId] = useState<string | null>(null);
  const [pauseReason, setPauseReason] = useState<string>(PAUSE_REASON_PRESETS[0]);
  const [pauseDetail, setPauseDetail] = useState('');

  // Complete Job inline panel
  const [completeTargetJobId, setCompleteTargetJobId] = useState<string | null>(null);
  const [completionSummary, setCompletionSummary] = useState('');

  // Barcode scan / consume modal
  const [barcodeTargetJob, setBarcodeTargetJob] = useState<ReactiveBreakdownJob | null>(null);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeLabel, setBarcodeLabel] = useState('');
  const [barcodeQty, setBarcodeQty] = useState(1);

  // Log Fault form
  const [faultSite, setFaultSite] = useState('');
  const [faultLocation, setFaultLocation] = useState('');
  const [faultAssetId, setFaultAssetId] = useState('');
  const [faultCategory, setFaultCategory] = useState<PublicFaultCategory>('HVAC');
  const [faultUrgency, setFaultUrgency] = useState<ReactiveJobUrgency>('Routine');
  const [faultDescription, setFaultDescription] = useState('');
  const [faultPhotoDataUrl, setFaultPhotoDataUrl] = useState<string | undefined>(undefined);
  const [isSubmittingFault, setIsSubmittingFault] = useState(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [photoUploadTarget, setPhotoUploadTarget] = useState<{
    job: ReactiveBreakdownJob;
    slot: 'before' | 'after';
  } | null>(null);

  // Live 1-second stopwatch tick for active jobs
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Track online/offline status & IndexedDB Pending Sync count
  useEffect(() => {
    let mounted = true;
    const refreshQueueCount = async () => {
      const pending = await listPendingEngineerActions(activeCompany.id);
      if (mounted) setPendingSyncCount(pending.length);
    };
    void refreshQueueCount();

    const handleOnline = () => {
      setIsOnline(true);
      void refreshQueueCount();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      mounted = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [activeCompany.id]);

  // If allowEngineerSelfAssign gets switched OFF while engineer is on Open Pool tab, switch cleanly back
  useEffect(() => {
    if (!actor.allowEngineerSelfAssign && activeTab === 'open-pool') {
      setActiveTab('assigned');
    }
  }, [actor.allowEngineerSelfAssign, activeTab]);

  const availableSites = useMemo(() => {
    const set = new Set<string>();
    for (const a of assets) {
      if (a.building) set.add(a.building);
    }
    for (const s of actor.siteIds) {
      if (s) set.add(s);
    }
    return Array.from(set).sort();
  }, [assets, actor.siteIds]);

  useEffect(() => {
    if (!faultSite && availableSites.length > 0) {
      setFaultSite(availableSites[0]);
    }
  }, [availableSites, faultSite]);

  // Strictly scoped assigned reactive jobs
  const assignedJobs = useMemo(
    () =>
      reactiveJobs
        .filter((j) => isReactiveJobAssignedToEngineer(j, actor) && j.status !== 'completed')
        .sort((a, b) => {
          // Ongoing first, then Emergency/Urgent/Routine
          if (a.status === 'ongoing' && b.status !== 'ongoing') return -1;
          if (b.status === 'ongoing' && a.status !== 'ongoing') return 1;
          const rank = { Emergency: 0, Urgent: 1, Routine: 2 };
          return rank[a.urgency] - rank[b.urgency];
        }),
    [reactiveJobs, actor]
  );

  // Open Pool jobs — ONLY populated when allowEngineerSelfAssign === true, Routine, non-statutory, matching trade & site
  const openPoolJobs = useMemo(() => {
    if (!actor.allowEngineerSelfAssign) return [];
    return reactiveJobs.filter((j) => isJobEligibleForEngineerOpenPool(j, actor).eligible);
  }, [reactiveJobs, actor]);

  // Assigned PPM checklists due soon or overdue
  const assignedPpmItems = useMemo(() => {
    const assetById = new Map(assets.map((a) => [a.id, a]));
    const actorNameLower = actor.displayName.toLowerCase();
    return ppmRegimes
      .filter((r) => {
        if (!r.active) return false;
        const assignee = (r.assignedTo || '').toLowerCase();
        return (
          assignee.includes('in-house') ||
          assignee.includes('engineer') ||
          assignee.includes(actorNameLower)
        );
      })
      .map((regime) => ({ regime, asset: assetById.get(regime.assetId) }))
      .filter((entry): entry is { regime: AssetPpmRegime; asset: Asset } => Boolean(entry.asset))
      .sort((a, b) => (a.regime.nextDueDate || '').localeCompare(b.regime.nextDueDate || ''))
      .slice(0, 12);
  }, [ppmRegimes, assets, actor.displayName]);

  const completedTodayCount = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return reactiveJobs.filter(
      (j) =>
        isReactiveJobAssignedToEngineer(j, actor) &&
        j.status === 'completed' &&
        (j.completedAt || '').startsWith(today)
    ).length;
  }, [reactiveJobs, actor]);

  const handleManualSync = async () => {
    setIsSyncingQueue(true);
    setActionNotice(null);
    try {
      const result = await flushEngineerOfflineQueue(activeCompany.id, async (queued) => {
        const targetJob = reactiveJobs.find((j) => j.id === queued.jobId);
        if (queued.type === 'start_job' && targetJob) {
          await onStartJob(targetJob);
        } else if (queued.type === 'pause_job' && targetJob) {
          await onPauseJob(
            targetJob,
            String(queued.payload.reason || 'Awaiting Parts'),
            String(queued.payload.detail || '')
          );
        } else if (queued.type === 'resume_job' && targetJob) {
          await onResumeJob(targetJob);
        } else if (queued.type === 'complete_job' && targetJob) {
          await onCompleteJob(targetJob, String(queued.payload.summary || 'Completed on site.'));
        } else if (queued.type === 'consume_barcode' && targetJob) {
          await onConsumeBarcode(targetJob, {
            code: String(queued.payload.code || ''),
            label: String(queued.payload.label || ''),
            quantity: Number(queued.payload.quantity || 1),
          });
        } else if (queued.type === 'log_fault') {
          await onLogFault(
            queued.payload as unknown as Omit<
              CreateReactiveJobInput,
              'tenantId' | 'tenantSlug' | 'source'
            >
          );
        }
      });
      setPendingSyncCount(result.remainingCount);
      setActionNotice({
        type: 'success',
        message:
          result.syncedCount > 0
            ? `Synced ${result.syncedCount} offline update${result.syncedCount === 1 ? '' : 's'} cleanly.`
            : 'All updates are synced.',
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not flush offline queue.',
      });
    } finally {
      setIsSyncingQueue(false);
    }
  };

  const runJobActionWithOfflineFallback = async (
    job: ReactiveBreakdownJob,
    actionType: 'start_job' | 'pause_job' | 'resume_job' | 'complete_job',
    payload: Record<string, unknown>,
    onlineRunner: () => Promise<void>,
    successMsg: string
  ) => {
    setBusyJobId(job.id);
    setActionNotice(null);
    try {
      if (!isOnline) {
        await enqueueEngineerOfflineAction({
          tenantId: activeCompany.id,
          type: actionType,
          jobId: job.id,
          payload,
          actorName: actor.displayName,
        });
        const pending = await listPendingEngineerActions(activeCompany.id);
        setPendingSyncCount(pending.length);
        setActionNotice({
          type: 'info',
          message: `Saved offline to IndexedDB queue (${pending.length} pending sync).`,
        });
        return;
      }
      await onlineRunner();
      setActionNotice({ type: 'success', message: successMsg });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not update job.',
      });
    } finally {
      setBusyJobId(null);
    }
  };

  const handleClaimClick = async (job: ReactiveBreakdownJob, startImmediately: boolean) => {
    setBusyJobId(job.id);
    setActionNotice(null);
    try {
      await onClaimOpenPoolJob(job, startImmediately);
      setActionNotice({
        type: 'success',
        message: startImmediately
          ? `Claimed & started ${job.referenceNumber} atomically. Moved to My Assigned Jobs.`
          : `Claimed ${job.referenceNumber} atomically. Moved to My Assigned Jobs.`,
      });
      setActiveTab('assigned');
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Job could not be claimed.',
      });
    } finally {
      setBusyJobId(null);
    }
  };

  const handleConfirmBarcodeConsume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeTargetJob || !barcodeInput.trim()) return;
    setBusyJobId(barcodeTargetJob.id);
    setActionNotice(null);
    try {
      const entry = {
        code: barcodeInput.trim(),
        label: barcodeLabel.trim() || barcodeInput.trim(),
        quantity: Math.max(1, barcodeQty),
      };
      if (!isOnline) {
        await enqueueEngineerOfflineAction({
          tenantId: activeCompany.id,
          type: 'consume_barcode',
          jobId: barcodeTargetJob.id,
          payload: entry,
          actorName: actor.displayName,
        });
        const pending = await listPendingEngineerActions(activeCompany.id);
        setPendingSyncCount(pending.length);
        setActionNotice({
          type: 'info',
          message: `Barcode ${entry.code} queued offline (${pending.length} pending sync).`,
        });
      } else {
        await onConsumeBarcode(barcodeTargetJob, entry);
        setActionNotice({
          type: 'success',
          message: `Logged ${entry.label} (${entry.code}) × ${entry.quantity} on ${barcodeTargetJob.referenceNumber}.`,
        });
      }
      setBarcodeTargetJob(null);
      setBarcodeInput('');
      setBarcodeLabel('');
      setBarcodeQty(1);
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not log consumed part.',
      });
    } finally {
      setBusyJobId(null);
    }
  };

  const handleJobPhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !photoUploadTarget) return;
    setBusyJobId(photoUploadTarget.job.id);
    try {
      const dataUrl = await compressPhotoFile(file);
      await onAttachBeforeAfterPhoto(photoUploadTarget.job, photoUploadTarget.slot, dataUrl);
      setActionNotice({
        type: 'success',
        message: `Attached ${photoUploadTarget.slot === 'before' ? 'Before' : 'After'} photo to ${photoUploadTarget.job.referenceNumber}.`,
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not attach photo.',
      });
    } finally {
      setBusyJobId(null);
      setPhotoUploadTarget(null);
    }
  };

  const handleLogFaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!faultLocation.trim() || faultDescription.trim().length < 3) {
      setActionNotice({
        type: 'error',
        message: 'Please enter the location and a brief fault description.',
      });
      return;
    }
    setIsSubmittingFault(true);
    setActionNotice(null);
    const linkedAsset = assets.find((a) => a.id === faultAssetId);
    const payload: Omit<CreateReactiveJobInput, 'tenantId' | 'tenantSlug' | 'source'> = {
      site: faultSite || availableSites[0] || activeCompany.name,
      location: faultLocation.trim(),
      assetId: linkedAsset?.id,
      assetCode: linkedAsset?.assetCode,
      assetDescription: linkedAsset?.assetDescription,
      category: faultCategory,
      urgency: faultUrgency,
      isStatutory: faultCategory === 'Fire/Safety',
      description: faultDescription.trim(),
      reporterUid: actor.uid,
      reporterName: actor.displayName,
      reporterEmail: actor.email,
      photoThumbnail: faultPhotoDataUrl,
      createdBy: actor.displayName,
    };

    try {
      if (!isOnline) {
        await enqueueEngineerOfflineAction({
          tenantId: activeCompany.id,
          type: 'log_fault',
          payload: payload as unknown as Record<string, unknown>,
          actorName: actor.displayName,
        });
        const pending = await listPendingEngineerActions(activeCompany.id);
        setPendingSyncCount(pending.length);
        setActionNotice({
          type: 'info',
          message: `Defect saved offline (${pending.length} pending sync).`,
        });
      } else {
        await onLogFault(payload);
        setActionNotice({
          type: 'success',
          message: 'On-site defect logged cleanly into the Estates queue.',
        });
      }
      setFaultLocation('');
      setFaultAssetId('');
      setFaultDescription('');
      setFaultPhotoDataUrl(undefined);
      setActiveTab('assigned');
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not log fault.',
      });
    } finally {
      setIsSubmittingFault(false);
    }
  };

  // Shift hours for Today's Timeline (08:00 - 18:00)
  const shiftHours = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00'];

  return (
    <div
      id="engineer-execution-workspace"
      className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] text-[#111827] pb-20 sm:pb-10"
    >
      {/* Hidden camera/file input for Before/After job photos */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleJobPhotoSelected}
      />

      {/* Minimalist Top Context Band (Zero billing, zero quotes, zero admin settings) */}
      <div className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#111827] text-white flex items-center justify-center shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#111827] truncate">
                    Engineer Execution Desk
                  </h1>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                    {actor.displayName}
                  </span>
                </div>
                <p className="text-xs text-[#6B7280] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>{activeCompany.name}</span>
                  {actor.tradeTags.length > 0 && (
                    <>
                      <span>·</span>
                      <span>Trades: {actor.tradeTags.join(', ')}</span>
                    </>
                  )}
                  {actor.siteIds.length > 0 && (
                    <>
                      <span>·</span>
                      <span>Sites: {actor.siteIds.join(', ')}</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Online Synced / Offline Pending Sync Pill */}
              {!isOnline || pendingSyncCount > 0 ? (
                <button
                  id="engineer-pending-sync-badge"
                  type="button"
                  onClick={handleManualSync}
                  disabled={isSyncingQueue || !isOnline}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSyncingQueue ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : !isOnline ? (
                    <CloudOff className="w-3.5 h-3.5" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {!isOnline
                      ? `Offline · Pending Sync (${pendingSyncCount})`
                      : `Pending Sync (${pendingSyncCount})`}
                  </span>
                </button>
              ) : (
                <span
                  id="engineer-synced-pill"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white text-emerald-700 border border-[#E5E7EB]"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Synced</span>
                </span>
              )}

              {onOpenPinSwitch && (
                <button
                  type="button"
                  onClick={onOpenPinSwitch}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-[#111827] border border-[#E5E7EB] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                  title="Quick 6-digit PIN switch on shared workshop device"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#6B7280]" />
                  <span>6-Digit PIN</span>
                </button>
              )}
            </div>
          </div>

          {/* Stripped-Down 3-or-4 Tab Bar ONLY: My Assigned Jobs | Today's Timeline | Log Fault | (Open Pool if enabled) */}
          <div
            role="tablist"
            aria-label="Engineer navigation"
            className="flex flex-wrap items-center gap-1.5 pt-1"
          >
            <button
              id="engineer-tab-assigned"
              type="button"
              role="tab"
              aria-selected={activeTab === 'assigned'}
              onClick={() => setActiveTab('assigned')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                activeTab === 'assigned'
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
              }`}
            >
              <Wrench className="w-4 h-4" />
              <span>My Assigned Jobs</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-mono ${
                  activeTab === 'assigned' ? 'bg-white/20 text-white' : 'bg-[#F3F4F6] text-[#111827]'
                }`}
              >
                {assignedJobs.length}
              </span>
            </button>

            <button
              id="engineer-tab-timeline"
              type="button"
              role="tab"
              aria-selected={activeTab === 'timeline'}
              onClick={() => setActiveTab('timeline')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                activeTab === 'timeline'
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
              }`}
            >
              <CalendarClock className="w-4 h-4" />
              <span>Today&apos;s Timeline</span>
            </button>

            <button
              id="engineer-tab-log-fault"
              type="button"
              role="tab"
              aria-selected={activeTab === 'log-fault'}
              onClick={() => setActiveTab('log-fault')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                activeTab === 'log-fault'
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Log Fault</span>
            </button>

            {actor.allowEngineerSelfAssign && (
              <button
                id="engineer-tab-open-pool"
                type="button"
                role="tab"
                aria-selected={activeTab === 'open-pool'}
                onClick={() => setActiveTab('open-pool')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                  activeTab === 'open-pool'
                    ? 'bg-[#111827] text-white border-[#111827]'
                    : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>Open Pool</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] font-mono ${
                    activeTab === 'open-pool'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#F3F4F6] text-[#111827]'
                  }`}
                >
                  {openPoolJobs.length}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {actionNotice && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
              actionNotice.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : actionNotice.type === 'info'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-[#E5E7EB] bg-white text-[#111827]'
            }`}
          >
            <div className="flex items-center gap-2">
              {actionNotice.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{actionNotice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-xl border border-[#E5E7EB] bg-white p-5 animate-pulse space-y-3"
              >
                <div className="h-4 w-40 bg-[#E5E7EB] rounded" />
                <div className="h-3 w-3/4 bg-[#F3F4F6] rounded" />
                <div className="h-10 w-full bg-[#F3F4F6] rounded-lg" />
              </div>
            ))}
          </div>
        ) : activeTab === 'assigned' ? (
          <div className="space-y-6">
            {/* Compact Shift Counters */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                <p className="text-[11px] font-medium text-[#6B7280]">Assigned Active</p>
                <p className="text-xl font-bold font-mono text-[#111827] mt-0.5">
                  {assignedJobs.length}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                <p className="text-[11px] font-medium text-[#6B7280]">Assigned PPMs</p>
                <p className="text-xl font-bold font-mono text-[#111827] mt-0.5">
                  {assignedPpmItems.length}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                <p className="text-[11px] font-medium text-[#6B7280]">Closed Today</p>
                <p className="text-xl font-bold font-mono text-[#111827] mt-0.5">
                  {completedTodayCount}
                </p>
              </div>
            </div>

            {/* Guided Mobile "My Shift" UP NEXT Hero Card + Quick Job Tools + Later Today */}
            {heroShift.heroJob && (() => {
              const hero = heroShift.heroJob;
              const heroElapsed = computeElapsedWorkSeconds(hero, nowMs);
              const heroBusy = busyJobId === hero.id;
              const heroAsset = hero.assetId
                ? assets.find((a) => a.id === hero.assetId)
                : assets.find(
                    (a) =>
                      hero.assetCode &&
                      a.assetCode.toLowerCase() === hero.assetCode.toLowerCase()
                  );
              const hasRams = documents.some(
                (d) =>
                  d.category === 'rams' &&
                  (!hero.site || !d.building || d.building === hero.site)
              );
              const isHighUrgency = hero.urgency === 'Emergency' || hero.urgency === 'Urgent';

              return (
                <div className="space-y-4">
                  <div
                    id="engineer-up-next-hero-card"
                    className="rounded-2xl bg-white border border-[#E5E7EB] p-5 shadow-2xs space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                        {hero.status === 'ongoing' && !hero.isPaused
                          ? 'IN PROGRESS · ACTIVE TIMER'
                          : 'UP NEXT · MY SHIFT'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          isHighUrgency
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]'
                        }`}
                      >
                        {isHighUrgency && <span className="w-1.5 h-1.5 rounded-full bg-red-500" />}
                        <span>{hero.urgency} · {hero.referenceNumber}</span>
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#111827] leading-snug">
                        {hero.assetCode ? `${hero.assetCode} ` : ''}
                        {hero.description}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#6B7280] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {hero.site} · {hero.location}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {hero.assetCode && (
                        <span className="px-2.5 py-1 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-xs font-medium text-[#111827]">
                          Asset: {hero.assetCode}
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-xs font-medium text-[#111827]">
                        {hasRams ? 'RAMS Verified' : 'Check Site RAMS'}
                      </span>
                      {(hero.status === 'ongoing' || heroElapsed > 0) && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-xs font-mono font-semibold text-[#111827]">
                          <Clock className="w-3.5 h-3.5 text-[#6B7280]" />
                          <span>{formatWorkDurationClock(heroElapsed)}</span>
                        </span>
                      )}
                    </div>

                    {/* Large 48px Thumb-Friendly Primary & Secondary Action Buttons */}
                    <div className="space-y-2.5 pt-1">
                      {hero.status === 'reported' ? (
                        <button
                          id="engineer-hero-start-btn"
                          type="button"
                          disabled={heroBusy}
                          onClick={() =>
                            void runJobActionWithOfflineFallback(
                              hero,
                              'start_job',
                              {},
                              () => onStartJob(hero),
                              `Started timer on ${hero.referenceNumber}.`
                            )
                          }
                          className="w-full min-h-[48px] rounded-xl bg-[#111827] hover:bg-black text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>Start Job</span>
                        </button>
                      ) : hero.isPaused ? (
                        <button
                          id="engineer-hero-resume-btn"
                          type="button"
                          disabled={heroBusy}
                          onClick={() =>
                            void runJobActionWithOfflineFallback(
                              hero,
                              'resume_job',
                              {},
                              () => onResumeJob(hero),
                              `Resumed timer on ${hero.referenceNumber}.`
                            )
                          }
                          className="w-full min-h-[48px] rounded-xl bg-[#111827] hover:bg-black text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>Resume Job</span>
                        </button>
                      ) : (
                        <button
                          id="engineer-hero-complete-btn"
                          type="button"
                          disabled={heroBusy}
                          onClick={() => {
                            setCompleteTargetJobId(hero.id);
                            setPauseTargetJobId(null);
                          }}
                          className="w-full min-h-[48px] rounded-xl bg-[#111827] hover:bg-black text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Complete Job</span>
                        </button>
                      )}

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={heroBusy || hero.status === 'reported'}
                          onClick={() => {
                            setPauseTargetJobId(hero.id);
                            setCompleteTargetJobId(null);
                          }}
                          className="min-h-[46px] rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] text-xs sm:text-sm font-semibold text-[#111827] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Pause className="w-4 h-4 text-[#6B7280]" />
                          <span>Hold / Parts</span>
                        </button>
                        <button
                          type="button"
                          disabled={heroBusy}
                          onClick={() => {
                            setPhotoUploadTarget({
                              job: hero,
                              slot: hero.beforePhotoThumbnail ? 'after' : 'before',
                            });
                            photoInputRef.current?.click();
                          }}
                          className="min-h-[46px] px-2.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] text-xs sm:text-sm font-semibold text-[#111827] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <Camera className="w-4 h-4 text-[#6B7280] shrink-0" />
                          <span>
                            {hero.beforePhotoThumbnail ? 'After Photo' : 'Add Photo'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quick Job Tools 2-Card Dock */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Quick Job Tools
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        id="engineer-quick-scan-barcode-btn"
                        type="button"
                        onClick={() => setBarcodeTargetJob(hero)}
                        className="rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] p-3.5 text-left flex items-center gap-3 transition-colors cursor-pointer"
                      >
                        <Barcode className="w-5 h-5 text-[#111827] shrink-0" />
                        <span className="text-xs sm:text-sm font-semibold text-[#111827] leading-tight">
                          Scan Spare Part Barcode
                        </span>
                      </button>
                      <button
                        id="engineer-quick-asset-specs-btn"
                        type="button"
                        disabled={!heroAsset || !onOpenAssetSpecs}
                        onClick={() => {
                          if (heroAsset && onOpenAssetSpecs) onOpenAssetSpecs(heroAsset);
                        }}
                        className="rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] p-3.5 text-left flex items-center gap-3 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <FileText className="w-5 h-5 text-[#111827] shrink-0" />
                        <span className="text-xs sm:text-sm font-semibold text-[#111827] leading-tight">
                          View Asset Specs &amp; O&amp;M
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Later Today Compact Queue (Tap any row to promote into Hero Card) */}
                  {heroShift.laterJobs.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                        Later Today ({heroShift.laterJobs.length})
                      </div>
                      <div className="rounded-xl border border-[#E5E7EB] bg-white divide-y divide-[#E5E7EB]">
                        {heroShift.laterJobs.map((nextJob) => (
                          <button
                            key={nextJob.id}
                            type="button"
                            onClick={() => setPinnedHeroJobId(nextJob.id)}
                            className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-[#F8F9FA] transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-semibold text-[#111827] truncate">
                                {nextJob.referenceNumber} · {nextJob.location} ·{' '}
                                {nextJob.description}
                              </div>
                              <div className="text-[11px] text-[#6B7280] mt-0.5">
                                {nextJob.site} · {nextJob.category} · {nextJob.urgency}
                              </div>
                            </div>
                            <span className="text-xs font-medium text-[#6B7280] shrink-0">
                              Focus →
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Assigned Reactive Jobs */}
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                All Assigned Reactive Jobs ({assignedJobs.length})
              </h2>

              {assignedJobs.length === 0 ? (
                <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-[#6B7280] mx-auto" />
                  <p className="text-sm font-semibold text-[#111827]">
                    No active reactive jobs assigned to you right now
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    {actor.allowEngineerSelfAssign
                      ? 'Check the Open Pool tab to claim routine jobs matching your trade, or log a new defect spotted on site.'
                      : 'Check your assigned PPM checklists below or log any defect you spot on site.'}
                  </p>
                </div>
              ) : (
                assignedJobs.map((job) => {
                  const elapsedSec = computeElapsedWorkSeconds(job, nowMs);
                  const isBusy = busyJobId === job.id;
                  const linkedAsset = job.assetId
                    ? assets.find((a) => a.id === job.assetId)
                    : undefined;
                  const isExceptionUrgency =
                    job.urgency === 'Emergency' || job.urgency === 'Urgent';

                  return (
                    <article
                      key={job.id}
                      data-testid={`engineer-job-card-${job.id}`}
                      className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#111827]">
                              {job.referenceNumber}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                job.urgency === 'Emergency'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : job.urgency === 'Urgent'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-[#F3F4F6] text-[#111827] border-[#E5E7EB]'
                              }`}
                            >
                              {job.urgency}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F3F4F6] text-[#6B7280]">
                              {job.category}
                            </span>
                            {job.isPaused && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                On Hold · {job.pauseReason || 'Parts'}
                              </span>
                            )}
                            {job.claimedByEngineerAt && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F3F4F6] text-[#6B7280]">
                                Self-Claimed
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-[#111827] leading-snug">
                            {job.description}
                          </p>
                          <p className="text-xs text-[#6B7280] flex flex-wrap items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {job.site} · {job.location}
                            </span>
                            {job.assetCode && (
                              <>
                                <span>·</span>
                                <button
                                  type="button"
                                  onClick={() => linkedAsset && onOpenAssetSpecs?.(linkedAsset)}
                                  className="font-mono font-semibold text-[#111827] hover:underline cursor-pointer"
                                >
                                  {job.assetCode}
                                </button>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] font-mono text-xs font-semibold text-[#111827]">
                            <Clock
                              className={`w-3.5 h-3.5 ${
                                isExceptionUrgency ? 'text-amber-600' : 'text-[#6B7280]'
                              }`}
                            />
                            <span>{formatWorkDurationClock(elapsedSec)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Consumed Parts & Attached Photos strip */}
                      {((job.consumedBarcodes && job.consumedBarcodes.length > 0) ||
                        job.beforePhotoThumbnail ||
                        job.afterPhotoThumbnail) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E5E7EB]">
                          {job.beforePhotoThumbnail && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[#F3F4F6] text-[#111827]">
                              <Camera className="w-3 h-3" /> Before Photo Attached
                            </span>
                          )}
                          {job.afterPhotoThumbnail && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[#F3F4F6] text-[#111827]">
                              <Camera className="w-3 h-3" /> After Photo Attached
                            </span>
                          )}
                          {(job.consumedBarcodes || []).map((b, idx) => (
                            <span
                              key={`${b.code}-${idx}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[#F3F4F6] text-[#111827]"
                            >
                              <Package className="w-3 h-3" /> {b.label} × {b.quantity}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Large Thumb-Friendly Action Row */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                        {job.status === 'reported' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runJobActionWithOfflineFallback(
                                job,
                                'start_job',
                                {},
                                () => onStartJob(job),
                                `Started work on ${job.referenceNumber}.`
                              )
                            }
                            className="col-span-2 inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl text-sm font-semibold bg-[#111827] text-white hover:bg-black transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            <span>Start Job</span>
                          </button>
                        ) : job.isPaused ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runJobActionWithOfflineFallback(
                                job,
                                'resume_job',
                                {},
                                () => onResumeJob(job),
                                `Resumed ${job.referenceNumber}.`
                              )
                            }
                            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl text-sm font-semibold bg-[#111827] text-white hover:bg-black transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            <span>Resume</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setPauseTargetJobId(pauseTargetJobId === job.id ? null : job.id);
                              setCompleteTargetJobId(null);
                            }}
                            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl text-sm font-semibold bg-white text-[#111827] border border-[#E5E7EB] hover:bg-[#F3F4F6] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Pause className="w-4 h-4" />
                            <span>Hold / Parts</span>
                          </button>
                        )}

                        {job.status === 'ongoing' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setCompleteTargetJobId(
                                completeTargetJobId === job.id ? null : job.id
                              );
                              setPauseTargetJobId(null);
                            }}
                            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl text-sm font-semibold bg-[#111827] text-white hover:bg-black transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Complete Job</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setBarcodeTargetJob(job);
                            setBarcodeInput('');
                            setBarcodeLabel('');
                            setBarcodeQty(1);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-3 rounded-xl text-xs font-semibold bg-white text-[#111827] border border-[#E5E7EB] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                        >
                          <Barcode className="w-4 h-4 text-[#6B7280]" />
                          <span>Scan Part</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            const slot = job.beforePhotoThumbnail ? 'after' : 'before';
                            setPhotoUploadTarget({ job, slot });
                            photoInputRef.current?.click();
                          }}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-3 rounded-xl text-xs font-semibold bg-white text-[#111827] border border-[#E5E7EB] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                        >
                          <Camera className="w-4 h-4 text-[#6B7280]" />
                          <span>{job.beforePhotoThumbnail ? 'After Photo' : 'Before Photo'}</span>
                        </button>
                      </div>

                      {/* Hold / Parts Inline Drawer */}
                      {pauseTargetJobId === job.id && (
                        <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] p-3.5 space-y-3">
                          <p className="text-xs font-semibold text-[#111827]">
                            Place {job.referenceNumber} On Hold
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {PAUSE_REASON_PRESETS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setPauseReason(preset)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                  pauseReason === preset
                                    ? 'bg-[#111827] text-white border-[#111827]'
                                    : 'bg-white text-[#111827] border-[#E5E7EB]'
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
                            placeholder="Optional parts / access note..."
                            className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setPauseTargetJobId(null)}
                              className="px-3 py-2 rounded-lg text-xs font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                await runJobActionWithOfflineFallback(
                                  job,
                                  'pause_job',
                                  { reason: pauseReason, detail: pauseDetail },
                                  () => onPauseJob(job, pauseReason, pauseDetail),
                                  `Placed ${job.referenceNumber} on hold (${pauseReason}).`
                                );
                                setPauseTargetJobId(null);
                                setPauseDetail('');
                              }}
                              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#111827] text-white hover:bg-black cursor-pointer"
                            >
                              Confirm Hold
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Complete Job Inline Drawer */}
                      {completeTargetJobId === job.id && (
                        <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] p-3.5 space-y-3">
                          <p className="text-xs font-semibold text-[#111827]">
                            Complete {job.referenceNumber} — Summary of Work
                          </p>
                          <textarea
                            rows={2}
                            value={completionSummary}
                            onChange={(e) => setCompletionSummary(e.target.value)}
                            placeholder="Describe the fix completed and any follow-up checks..."
                            className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setCompleteTargetJobId(null)}
                              className="px-3 py-2 rounded-lg text-xs font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                const summary =
                                  completionSummary.trim() || 'Completed and tested on site.';
                                await runJobActionWithOfflineFallback(
                                  job,
                                  'complete_job',
                                  { summary },
                                  () => onCompleteJob(job, summary),
                                  `Completed ${job.referenceNumber}.`
                                );
                                setCompleteTargetJobId(null);
                                setCompletionSummary('');
                              }}
                              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#111827] text-white hover:bg-black cursor-pointer"
                            >
                              Confirm Complete
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </section>

            {/* Assigned PPM Checklists */}
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                Assigned PPM Checklists ({assignedPpmItems.length})
              </h2>
              {assignedPpmItems.length === 0 ? (
                <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 text-xs text-[#6B7280]">
                  No in-house PPM schedules assigned right now.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {assignedPpmItems.map(({ regime, asset }) => (
                    <div
                      key={regime.id}
                      className="rounded-xl border border-[#E5E7EB] bg-white p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[#111827]">
                            {asset.assetCode}
                          </span>
                          <span className="text-[11px] font-medium text-[#6B7280]">
                            Due {regime.nextDueDate || 'Scheduled'}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#111827]">{regime.regimeName}</p>
                        <p className="text-xs text-[#6B7280]">
                          {asset.building} · {asset.location}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB]">
                        <button
                          type="button"
                          onClick={() => onOpenAssetSpecs?.(asset)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Specs</span>
                        </button>
                        {onCompletePpmRegime && (
                          <button
                            type="button"
                            onClick={() => onCompletePpmRegime(asset, regime)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] text-white hover:bg-black cursor-pointer"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>Run Checklist</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Scoped RAMS & Site Documents (No commercial quotes/invoices) */}
            {documents.length > 0 && (
              <section className="space-y-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                  Relevant RAMS, SOPs &amp; Site Certs ({documents.length})
                </h2>
                <div className="rounded-xl border border-[#E5E7EB] bg-white divide-y divide-[#E5E7EB]">
                  {documents.slice(0, 5).map((docItem) => (
                    <div
                      key={docItem.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-[#6B7280] shrink-0" />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#111827] truncate">{docItem.title}</p>
                          <p className="text-[#6B7280] truncate">
                            {docItem.building || 'All Sites'} · {docItem.category.replace(/_/g, ' ')}
                          </p>
                        </div>
                      </div>
                      {docItem.downloadUrl && (
                        <a
                          href={docItem.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#111827] hover:underline shrink-0"
                        >
                          Open
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : activeTab === 'timeline' ? (
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#111827]">Today&apos;s Shift Timeline</h2>
                <p className="text-xs text-[#6B7280]">
                  08:00 – 18:00 · Assigned reactive jobs &amp; scheduled PPM visits
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-[#F3F4F6] text-[#111827]">
                {new Date().toLocaleDateString('en-GB', {
                  weekday: 'short',
                  day: '2-digit',
                  month: 'short',
                })}
              </span>
            </div>

            <div className="grid grid-cols-6 border-b border-[#E5E7EB] pb-2 text-[11px] font-mono text-[#6B7280]">
              {shiftHours.map((h) => (
                <span key={h}>{h}</span>
              ))}
            </div>

            {assignedJobs.length === 0 && assignedPpmItems.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6B7280]">
                Your shift timeline is clear today.
              </p>
            ) : (
              <div className="space-y-2.5">
                {assignedJobs.map((job, idx) => (
                  <div
                    key={job.id}
                    className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] p-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#111827]">
                          {shiftHours[idx % shiftHours.length]}
                        </span>
                        <span className="font-mono text-xs text-[#6B7280]">
                          {job.referenceNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            job.urgency === 'Emergency'
                              ? 'bg-red-50 text-red-700'
                              : job.urgency === 'Urgent'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-white text-[#111827] border border-[#E5E7EB]'
                          }`}
                        >
                          {job.status === 'ongoing' ? 'In Progress' : 'Assigned'}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#111827]">{job.description}</p>
                      <p className="text-xs text-[#6B7280]">
                        {job.site} · {job.location}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('assigned')}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] text-white cursor-pointer"
                    >
                      Open Job
                    </button>
                  </div>
                ))}
                {assignedPpmItems.slice(0, 4).map(({ regime, asset }) => (
                  <div
                    key={regime.id}
                    className="rounded-lg border border-[#E5E7EB] bg-white p-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#F3F4F6] text-[#111827]">
                          PPM · {regime.frequency}
                        </span>
                        <span className="font-mono text-xs text-[#6B7280]">{asset.assetCode}</span>
                      </div>
                      <p className="text-sm font-semibold text-[#111827]">{regime.regimeName}</p>
                      <p className="text-xs text-[#6B7280]">
                        {asset.building} · Due {regime.nextDueDate}
                      </p>
                    </div>
                    {onCompletePpmRegime && (
                      <button
                        type="button"
                        onClick={() => onCompletePpmRegime(asset, regime)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#E5E7EB] text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
                      >
                        Checklist
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : activeTab === 'log-fault' ? (
          <form
            onSubmit={handleLogFaultSubmit}
            className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-[#111827]">Log On-Site Defect / Fault</h2>
              <p className="text-xs text-[#6B7280]">
                Spot a defect during rounds? Log it directly with location, asset tag, and photo.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">Building / Site</label>
                <select
                  value={faultSite}
                  onChange={(e) => setFaultSite(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
                >
                  {availableSites.length === 0 ? (
                    <option value={activeCompany.name}>{activeCompany.name}</option>
                  ) : (
                    availableSites.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  Room / Plant Area
                </label>
                <input
                  type="text"
                  required
                  value={faultLocation}
                  onChange={(e) => setFaultLocation(e.target.value)}
                  placeholder="e.g. Basement Boiler Room, Riser 2"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">Trade / System</label>
                <select
                  value={faultCategory}
                  onChange={(e) => setFaultCategory(e.target.value as PublicFaultCategory)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
                >
                  {FAULT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">Urgency</label>
                <select
                  value={faultUrgency}
                  onChange={(e) => setFaultUrgency(e.target.value as ReactiveJobUrgency)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
                >
                  <option value="Routine">Routine</option>
                  <option value="Urgent">Urgent</option>
                  <option value="Emergency">Emergency</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  Linked Asset (Optional)
                </label>
                <select
                  value={faultAssetId}
                  onChange={(e) => setFaultAssetId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
                >
                  <option value="">No specific asset</option>
                  {assets.slice(0, 60).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetCode} — {a.assetDescription.slice(0, 40)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1">
                Defect Description
              </label>
              <textarea
                rows={3}
                required
                value={faultDescription}
                onChange={(e) => setFaultDescription(e.target.value)}
                placeholder="Describe what you found, readings observed, and whether immediate isolation was required..."
                className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] text-xs font-semibold text-[#111827] hover:bg-[#F3F4F6] cursor-pointer">
                <Camera className="w-4 h-4 text-[#6B7280]" />
                <span>{faultPhotoDataUrl ? 'Photo Attached (Change)' : 'Attach Site Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      setFaultPhotoDataUrl(await compressPhotoFile(f));
                    } catch {
                      // ignore
                    }
                  }}
                />
              </label>

              <button
                type="submit"
                disabled={isSubmittingFault}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-xl text-sm font-semibold bg-[#111827] text-white hover:bg-black transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSubmittingFault ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>Submit Defect</span>
              </button>
            </div>
          </form>
        ) : (
          /* Controlled Open Pool (Visible ONLY when allowEngineerSelfAssign === true) */
          <section className="space-y-4">
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-sm font-bold text-[#111827]">
                  Controlled Open Pool ({openPoolJobs.length} matching routine jobs)
                </h2>
                <p className="text-xs text-[#6B7280]">
                  Scoped to Routine, non-statutory jobs matching your trade tags and site scope.
                  Claiming locks the job immediately so two engineers cannot claim it simultaneously.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F3F4F6] text-[#111827]">
                <ShieldAlert className="w-3.5 h-3.5 text-[#6B7280]" />
                <span>Emergency &amp; Statutory Admin-Dispatched</span>
              </span>
            </div>

            {openPoolJobs.length === 0 ? (
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-[#6B7280] mx-auto" />
                <p className="text-sm font-semibold text-[#111827]">
                  No unassigned routine jobs match your trade &amp; site scope
                </p>
                <p className="text-xs text-[#6B7280]">
                  Any new unassigned routine work matching your profile will appear here automatically.
                </p>
              </div>
            ) : (
              openPoolJobs.map((job) => {
                const isBusy = busyJobId === job.id;
                return (
                  <article
                    key={job.id}
                    data-testid={`open-pool-job-${job.id}`}
                    className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#111827]">
                          {job.referenceNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                          {job.urgency} · {job.category}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#111827]">{job.description}</p>
                      <p className="text-xs text-[#6B7280]">
                        {job.site} · {job.location}
                        {job.assetCode ? ` · ${job.assetCode}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleClaimClick(job, false)}
                        className="min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold border border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Claim Job
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleClaimClick(job, true)}
                        className="min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold bg-[#111827] text-white hover:bg-black transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Claim &amp; Start
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        )}
      </div>

      {/* Barcode Scan to Consume Slide-Over Modal */}
      {barcodeTargetJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Scan barcode to consume stock"
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={handleConfirmBarcodeConsume}
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white border border-[#E5E7EB] p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Barcode className="w-5 h-5 text-[#111827]" />
                <h3 className="text-sm font-bold text-[#111827]">
                  Scan Part onto {barcodeTargetJob.referenceNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBarcodeTargetJob(null)}
                className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Quick-Pick Common Van / Stores Barcodes
              </p>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_BARCODE_SKUS.map((sku) => (
                  <button
                    key={sku.code}
                    type="button"
                    onClick={() => {
                      setBarcodeInput(sku.code);
                      setBarcodeLabel(sku.label);
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#F3F4F6] text-[#111827] hover:bg-[#E5E7EB] cursor-pointer"
                  >
                    {sku.code}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  Barcode / SKU Code
                </label>
                <input
                  type="text"
                  required
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Scan or enter SKU..."
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] text-sm font-mono text-[#111827]"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    Item Description
                  </label>
                  <input
                    type="text"
                    value={barcodeLabel}
                    onChange={(e) => setBarcodeLabel(e.target.value)}
                    placeholder="e.g. G4 Filter"
                    className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">Qty</label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={barcodeQty}
                    onChange={(e) => setBarcodeQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] text-sm font-mono text-[#111827]"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBarcodeTargetJob(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#6B7280] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#111827] text-white hover:bg-black cursor-pointer"
              >
                Log Stock Used
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pinned Mobile Bottom Thumb Navigation Dock (My Jobs | Scan QR | Log Fault) */}
      <nav
        id="engineer-bottom-thumb-dock"
        aria-label="Field engineer quick thumb bar"
        className="fixed bottom-0 inset-x-0 z-40 sm:hidden bg-white border-t border-[#E5E7EB] px-4 py-2 grid grid-cols-3 gap-2 shadow-sm"
      >
        <button
          type="button"
          onClick={() => setActiveTab('assigned')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
            activeTab === 'assigned' ? 'text-[#111827]' : 'text-[#6B7280]'
          }`}
        >
          <Wrench className="w-4 h-4" />
          <span>My Jobs</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (heroShift.heroJob) {
              setBarcodeTargetJob(heroShift.heroJob);
            } else {
              setActiveTab('log-fault');
            }
          }}
          className="flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg text-[11px] font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
        >
          <QrCode className="w-4 h-4" />
          <span>Scan QR</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('log-fault')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
            activeTab === 'log-fault' ? 'text-[#111827]' : 'text-[#6B7280]'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Log Fault</span>
        </button>
      </nav>
    </div>
  );
};
