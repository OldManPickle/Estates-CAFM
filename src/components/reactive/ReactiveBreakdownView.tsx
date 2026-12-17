import React, { Suspense, useState, useEffect, useMemo } from 'react';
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
} from 'lucide-react';
import { AssetItem, CompanyRecord, ManagedTeamMember } from '../../types';
import { TenantBrandingSettings } from '../../types/tenantPortal';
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
import { NewReactiveJobModal } from './NewReactiveJobModal';
import { ReactiveJobDetailModal } from './ReactiveJobDetailModal';
import { JobStatusStepper, isReactiveJobSlaOverdue } from '../shared/JobStatusStepper';

const BrandedPublicPortalPage = lazyWithRetry(() =>
  import('../portal/BrandedPublicPortalPage').then((m) => ({
    default: m.BrandedPublicPortalPage,
  }))
);

interface ReactiveBreakdownViewProps {
  activeCompany: CompanyRecord;
  jobs: ReactiveBreakdownJob[];
  assets: AssetItem[];
  teamMembers: ManagedTeamMember[];
  currentActor: EngineerActor;
  isAdmin: boolean;
  canManageJobs: boolean;
  isDemoMode: boolean;
  onCreateJob: (input: CreateReactiveJobInput) => Promise<void>;
  onAssignJob: (
    job: ReactiveBreakdownJob,
    engineer: { id?: string; username?: string; name: string } | null
  ) => Promise<void>;
  onClaimAndStart: (job: ReactiveBreakdownJob) => Promise<void>;
  onStartJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onPauseJob: (job: ReactiveBreakdownJob, reason: string, detail: string) => Promise<void>;
  onResumeJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onAddNote: (job: ReactiveBreakdownJob, text: string) => Promise<void>;
  onCompleteJob: (job: ReactiveBreakdownJob, summary: string) => Promise<void>;
  onReopenJob: (job: ReactiveBreakdownJob, reason: string) => Promise<void>;
  onLinkAsset: (job: ReactiveBreakdownJob, asset: AssetItem) => Promise<void>;
  onDeleteJob?: (job: ReactiveBreakdownJob) => Promise<void>;
  onOpenAsset?: (assetCodeOrId: string) => void;
  onEscalateToCallout?: (job: ReactiveBreakdownJob) => void;
  onOpenEngineerMobile: () => void;
  onQrJobSubmitted?: (job: ReactiveBreakdownJob) => void;
  onSeedRandomEngineersAndJobs?: () => Promise<{ addedEngineers: number; addedJobs: number }>;
  /** Incremented externally (e.g., from Guided Tour) to immediately open the Pop-Out Breakdown Intake Page */
  openPopoutTrigger?: number;
  /** Optional initial sub-tab (e.g. 'qr-page' when opening QR Breakdown Portals from navigation rail) */
  initialSubTab?: ReactiveSubTab;
  /** Optional external slide-over drawer handler so clicking a job opens MasterDetailDrawer */
  onSelectJobForDrawer?: (job: ReactiveBreakdownJob) => void;
  /** Global command bar search text */
  globalSearchQuery?: string;
  /** Active Pulse exception filter */
  pulseFilter?: 'unassigned_urgent' | 'sla_breach' | null;
  /** Incremented externally to open the Log Breakdown modal */
  openNewModalTrigger?: number;
}

type ReactiveSubTab = 'board' | 'list' | 'qr-page';

function formatRelativeAge(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export const ReactiveBreakdownView: React.FC<ReactiveBreakdownViewProps> = ({
  activeCompany,
  jobs,
  assets,
  teamMembers,
  currentActor,
  isAdmin,
  canManageJobs,
  isDemoMode,
  onCreateJob,
  onAssignJob,
  onClaimAndStart,
  onStartJob,
  onPauseJob,
  onResumeJob,
  onAddNote,
  onCompleteJob,
  onReopenJob,
  onLinkAsset,
  onDeleteJob,
  onOpenAsset,
  onEscalateToCallout,
  onOpenEngineerMobile,
  onQrJobSubmitted,
  onSeedRandomEngineersAndJobs,
  openPopoutTrigger,
  initialSubTab,
  onSelectJobForDrawer,
  globalSearchQuery = '',
  pulseFilter = null,
  openNewModalTrigger,
}) => {
  const [subTab, setSubTab] = useState<ReactiveSubTab>(initialSubTab || 'list');
  const [searchQuery, setSearchQuery] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | ReactiveJobUrgency>('all');
  const [engineerFilter, setEngineerFilter] = useState<string>('all');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isPreviewPortalOpen, setIsPreviewPortalOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isSeedingSample, setIsSeedingSample] = useState(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  useEffect(() => {
    if (openPopoutTrigger && openPopoutTrigger > 0) {
      setIsPreviewPortalOpen(true);
    }
  }, [openPopoutTrigger]);

  useEffect(() => {
    if (openNewModalTrigger && openNewModalTrigger > 0) {
      setIsNewModalOpen(true);
    }
  }, [openNewModalTrigger]);

  const handleOpenJob = (job: ReactiveBreakdownJob) => {
    if (onSelectJobForDrawer) {
      onSelectJobForDrawer(job);
    } else {
      setSelectedJobId(job.id);
    }
  };

  const getJobLeftEdgeAccent = (job: ReactiveBreakdownJob): string => {
    if (job.status === 'completed') return '#059669';
    if (job.urgency === 'Emergency') return '#DC2626';
    if (job.urgency === 'Urgent' && !job.assignedEngineerName) return '#DC2626';
    if (job.isPaused) return '#D97706';
    const createdMs = Date.parse(job.createdAt);
    if (!Number.isNaN(createdMs)) {
      const targetHours = job.urgency === 'Urgent' ? 24 : 72;
      if (nowMs > createdMs + targetHours * 3600 * 1000) return '#DC2626';
    }
    return '#64748B';
  };

  // Company QR Branding State
  const siteList = useMemo(
    () =>
      Array.from(
        new Set<string>(
          assets
            .map((a) => (a.building || '').trim())
            .filter((b) => b.length > 0 && b.toLowerCase() !== 'unassigned')
        )
      ).sort((a, b) => a.localeCompare(b)),
    [assets]
  );

  const [branding, setBranding] = useState<TenantBrandingSettings>(() =>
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

  // Live 1s timer tick when any job has an active running timer
  const hasAnyRunningJob = useMemo(
    () => jobs.some((j) => j.status === 'ongoing' && !j.isPaused && Boolean(j.activeTimerStartedAt)),
    [jobs]
  );

  useEffect(() => {
    if (!hasAnyRunningJob) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasAnyRunningJob]);

  // Fetch company branding whenever activeCompany changes
  useEffect(() => {
    let cancelled = false;
    const local = loadLocalTenantBranding(activeCompany.id, activeCompany.name, siteList);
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
  }, [activeCompany.id, activeCompany.name, siteList, isAdmin]);

  const breakdownPortalUrl = useMemo(
    () => buildCompanyPortalUrl(branding.tenantSlug),
    [branding.tenantSlug]
  );
  const engineerMobileUrl = useMemo(
    () => buildEngineerMobileUrl(activeCompany.code),
    [activeCompany.code]
  );

  // Generate QR codes whenever URLs update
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

  // Filtered Jobs
  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (urgencyFilter !== 'all' && job.urgency !== urgencyFilter) return false;
      if (engineerFilter === 'unassigned' && job.assignedEngineerName) return false;
      if (engineerFilter === 'mine' && !doesJobBelongToEngineer(job, currentActor)) return false;
      if (
        engineerFilter !== 'all' &&
        engineerFilter !== 'unassigned' &&
        engineerFilter !== 'mine'
      ) {
        const match =
          job.assignedEngineerId === engineerFilter ||
          (job.assignedEngineerName || '').toLowerCase() === engineerFilter.toLowerCase();
        if (!match) return false;
      }
      if (pulseFilter === 'unassigned_urgent') {
        if (
          job.status === 'completed' ||
          Boolean(job.assignedEngineerName) ||
          (job.urgency !== 'Emergency' && job.urgency !== 'Urgent')
        ) {
          return false;
        }
      }
      if (pulseFilter === 'sla_breach') {
        if (job.status === 'completed') return false;
        const createdMs = Date.parse(job.createdAt);
        const targetHours = job.urgency === 'Emergency' ? 4 : job.urgency === 'Urgent' ? 24 : 72;
        const breached = !Number.isNaN(createdMs) && nowMs > createdMs + targetHours * 3600 * 1000;
        if (job.urgency !== 'Emergency' && !breached) return false;
      }
      const combinedQ = (q || globalSearchQuery.trim().toLowerCase());
      if (combinedQ) {
        const hay = `${job.referenceNumber} ${job.site} ${job.location} ${job.category} ${job.description} ${job.assetCode || ''} ${job.assignedEngineerName || ''} ${job.reporterName || ''}`.toLowerCase();
        if (!hay.includes(combinedQ)) return false;
      }
      return true;
    });
  }, [jobs, searchQuery, globalSearchQuery, pulseFilter, nowMs, urgencyFilter, engineerFilter, currentActor]);

  const reportedJobs = useMemo(
    () => filteredJobs.filter((j) => j.status === 'reported'),
    [filteredJobs]
  );
  const ongoingJobs = useMemo(
    () => filteredJobs.filter((j) => j.status === 'ongoing'),
    [filteredJobs]
  );
  const completedJobs = useMemo(
    () => filteredJobs.filter((j) => j.status === 'completed'),
    [filteredJobs]
  );

  const kpis = useMemo(() => {
    const reported = jobs.filter((j) => j.status === 'reported');
    const ongoing = jobs.filter((j) => j.status === 'ongoing');
    const activeTimer = ongoing.filter((j) => !j.isPaused).length;
    const paused = ongoing.filter((j) => j.isPaused).length;
    const completed = jobs.filter((j) => j.status === 'completed').length;
    const unassigned = reported.filter((j) => !j.assignedEngineerName).length;
    return {
      reportedCount: reported.length,
      ongoingCount: ongoing.length,
      activeTimer,
      paused,
      completed,
      unassigned,
    };
  }, [jobs]);

  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) || null,
    [jobs, selectedJobId]
  );

  const activeMembers = useMemo(
    () => teamMembers.filter((m) => m.status !== 'suspended'),
    [teamMembers]
  );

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

  const renderJobCard = (job: ReactiveBreakdownJob) => {
    const elapsed = computeElapsedWorkSeconds(job, nowMs);
    const isRunning = job.status === 'ongoing' && !job.isPaused && Boolean(job.activeTimerStartedAt);
    const urgencyDotColor =
      job.urgency === 'Emergency'
        ? 'text-rose-700 dark:text-rose-400'
        : job.urgency === 'Urgent'
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-slate-500 dark:text-slate-400';

    const leftEdgeColor = getJobLeftEdgeAccent(job);

    return (
      <div
        key={job.id}
        onClick={() => handleOpenJob(job)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpenJob(job);
          }
        }}
        style={{ borderLeftWidth: '4px', borderLeftColor: leftEdgeColor }}
        className="w-full text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-blue-50/90 dark:hover:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 rounded-lg p-3.5 transition-colors cursor-pointer space-y-2.5"
      >
        {/* Top Metadata Line (Zero-Pill Clean Typographic Separation) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 text-xs">
            <span className="font-mono font-bold text-slate-950 dark:text-white tabular-nums">
              {job.referenceNumber}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className={`font-semibold ${urgencyDotColor}`}>{job.urgency}</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-500 dark:text-slate-400 truncate">{job.category}</span>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
            {formatRelativeAge(job.createdAt)}
          </span>
        </div>

        {/* Description */}
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
          {job.description}
        </p>

        {/* Location & Optional Clickable Asset Code */}
        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
          <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          <span className="truncate">
            {job.site} · {job.location}
          </span>
        </div>

        {job.assetCode && (
          <div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onOpenAsset) onOpenAsset(job.assetId || job.assetCode!);
              }}
              className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{job.assetCode}</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Compact Linear Status Stepper */}
        <div className="pt-0.5">
          <JobStatusStepper
            status={job.status === 'ongoing' && job.isPaused ? 'paused' : job.status}
            jobType="reactive"
            isOverdue={isReactiveJobSlaOverdue(job)}
            statusHint={job.isPaused ? job.pauseReason || 'Hold' : undefined}
            compact
          />
        </div>

        {/* Footer: Timer / Pause Reason / Assignee / Quick Action */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            {job.status === 'ongoing' ? (
              <div className="flex items-center gap-1.5 text-xs">
                <Clock
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isRunning ? 'text-teal-600 dark:text-teal-400' : 'text-amber-600 dark:text-amber-400'
                  }`}
                />
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatWorkDurationClock(elapsed)}
                </span>
                {job.isPaused && (
                  <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 truncate">
                    · Paused ({job.pauseReason || 'Hold'})
                  </span>
                )}
              </div>
            ) : job.status === 'completed' ? (
              <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono tabular-nums">
                  {formatWorkDurationShort(job.accumulatedWorkSeconds)}
                </span>
                {job.assignedEngineerName && (
                  <span className="text-slate-500 dark:text-slate-400 truncate">
                    · {job.assignedEngineerName}
                  </span>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {job.assignedEngineerName ? (
                  <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 font-medium">
                    <UserCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    {job.assignedEngineerName}
                  </span>
                ) : (
                  <span>Unassigned · Open Queue</span>
                )}
              </div>
            )}
          </div>

          {job.status === 'reported' && !job.assignedEngineerName && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void onClaimAndStart(job);
              }}
              className="h-8 px-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Claim &amp; Start</span>
            </button>
          )}

          {job.status === 'reported' && job.assignedEngineerName && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void onStartJob(job);
              }}
              className="h-8 px-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Start</span>
            </button>
          )}

          {job.status === 'ongoing' && job.assignedEngineerName && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[115px]">
              {job.assignedEngineerName}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Header & KPI Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-slate-950 dark:text-white tracking-tight">
                In-House Reactives &amp; Breakdown Dispatch
              </h2>
              <span className="text-xs font-mono text-slate-400 dark:text-slate-500">
                {activeCompany.name}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              QR-logged breakdowns flow straight into Reported → Ongoing → Completed with live engineer timers.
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
                className="h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
              >
                {isSeedingSample ? (
                  <Loader2 className="w-4 h-4 animate-spin text-teal-700 dark:text-teal-400" />
                ) : (
                  <UserCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                )}
                <span>{isSeedingSample ? 'Seeding...' : 'Seed 12 Jobs & Engineers'}</span>
              </button>
            )}
            <button
              type="button"
              id="reactive-popout-intake-btn"
              onClick={() => setIsPreviewPortalOpen(true)}
              className="h-10 px-3.5 rounded-xl border border-teal-700/40 dark:border-teal-500/40 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-900 dark:text-teal-200 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Pop-Out Breakdown Page</span>
            </button>
            <button
              type="button"
              onClick={onOpenEngineerMobile}
              className="h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Smartphone className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Engineer Mobile App</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('qr-page')}
              className={`h-10 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                subTab === 'qr-page'
                  ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
              }`}
            >
              <QrCode className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Company QR Page</span>
            </button>
            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Log Breakdown</span>
            </button>
          </div>
        </div>

        {seedNotice && (
          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{seedNotice}</span>
          </div>
        )}

        {/* Clean 4-Metric Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Reported Queue
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                {kpis.reportedCount}
              </span>
              <span className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                {kpis.unassigned} unassigned
              </span>
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Ongoing Work
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                {kpis.ongoingCount}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {kpis.activeTimer} active · {kpis.paused} paused
              </span>
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Completed Jobs
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {kpis.completed}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                with full audit log
              </span>
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Customer &amp; Staff Pop-Out Form
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 truncate">
                /?portal={branding.tenantSlug}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsPreviewPortalOpen(true)}
                  className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Pop Out
                </button>
                <a
                  href={breakdownPortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => registerLocalTenantBranding(branding)}
                  className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white inline-flex items-center gap-0.5"
                  title="Open standalone customer & staff breakdown page in a new browser tab"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Navigation & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setSubTab('board')}
            className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'board'
                ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Breakdown Board</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('list')}
            className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'list'
                ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Table View</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('qr-page')}
            className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'qr-page'
                ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Company QR &amp; Mobile</span>
          </button>
        </div>

        {subTab !== 'qr-page' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-60 sm:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search BRK ref, location, asset..."
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <select
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value as 'all' | ReactiveJobUrgency)}
              className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Urgencies</option>
              <option value="Emergency">Emergency</option>
              <option value="Urgent">Urgent</option>
              <option value="Routine">Routine</option>
            </select>

            <select
              value={engineerFilter}
              onChange={(e) => setEngineerFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Engineers</option>
              <option value="mine">Assigned to Me</option>
              <option value="unassigned">Unassigned Queue</option>
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* VIEW 1: 3-Column Reactive Board (Reported / Ongoing / Completed) */}
      {subTab === 'board' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {/* Column 1: Reported */}
          <section className="rounded-2xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Reported</h3>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">
                {reportedJobs.length}
              </span>
            </div>
            {reportedJobs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No newly reported breakdowns matching your filter.
              </div>
            ) : (
              <div className="space-y-2.5">{reportedJobs.map(renderJobCard)}</div>
            )}
          </section>

          {/* Column 2: Ongoing */}
          <section className="rounded-2xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Ongoing</h3>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">
                {ongoingJobs.length}
              </span>
            </div>
            {ongoingJobs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No jobs currently in progress or paused.
              </div>
            ) : (
              <div className="space-y-2.5">{ongoingJobs.map(renderJobCard)}</div>
            )}
          </section>

          {/* Column 3: Completed */}
          <section className="rounded-2xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Completed</h3>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">
                {completedJobs.length}
              </span>
            </div>
            {completedJobs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Completed breakdowns will appear here with final work times.
              </div>
            ) : (
              <div className="space-y-2.5">{completedJobs.map(renderJobCard)}</div>
            )}
          </section>
        </div>
      )}

      {/* VIEW 2: Compact Table List */}
      {subTab === 'list' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Breakdown &amp; Location</th>
                  <th className="py-3 px-4">Asset</th>
                  <th className="py-3 px-4">Stage &amp; Timer</th>
                  <th className="py-3 px-4">Engineer</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredJobs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No breakdown jobs found.
                    </td>
                  </tr>
                ) : (
                  filteredJobs.map((job, rowIdx) => {
                    const elapsed = computeElapsedWorkSeconds(job, nowMs);
                    const leftEdgeColor = getJobLeftEdgeAccent(job);
                    const isOddRow = rowIdx % 2 === 1;
                    return (
                      <tr
                        key={job.id}
                        onClick={() => handleOpenJob(job)}
                        style={{ borderLeftWidth: '4px', borderLeftColor: leftEdgeColor }}
                        className={`transition-colors duration-100 cursor-pointer ${
                          isOddRow
                            ? 'bg-slate-50/75 dark:bg-slate-800/35 hover:bg-blue-50/90 dark:hover:bg-slate-800/80'
                            : 'bg-white dark:bg-slate-900 hover:bg-blue-50/90 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                            {job.referenceNumber}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {job.urgency} · {job.category}
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-md">
                          <div className="font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                            {job.description}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {job.site} · {job.location}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {job.assetCode ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onOpenAsset) onOpenAsset(job.assetId || job.assetCode!);
                              }}
                              className="font-mono font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                            >
                              {job.assetCode}
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="space-y-1">
                            <JobStatusStepper
                              status={job.status === 'ongoing' && job.isPaused ? 'paused' : job.status}
                              jobType="reactive"
                              isOverdue={isReactiveJobSlaOverdue(job)}
                              statusHint={job.isPaused ? job.pauseReason || 'Hold' : undefined}
                              compact
                            />
                            <div className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                              {formatWorkDurationClock(elapsed)}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {job.assignedEngineerName || (
                            <span className="text-slate-400">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedJobId(job.id);
                            }}
                            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Inspect
                          </button>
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

      {/* VIEW 3: Dedicated Per-Company Breakdown QR Page & Engineer Mobile Access */}
      {subTab === 'qr-page' && (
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
                    {copiedPortal ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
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

            {/* Company QR Branding Settings (Admins can edit) */}
            <form onSubmit={handleSaveBranding} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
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
                    {copiedEngineer ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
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
                  Open the link on mobile, tap <strong>Save App</strong> (Android Chrome) or <strong>Share → Add to Home Screen</strong> (iOS Safari), and enable &ldquo;Launch directly into Engineer Mobile&rdquo;.
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* New Breakdown Modal */}
      <NewReactiveJobModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        tenantId={activeCompany.id}
        tenantSlug={branding.tenantSlug}
        sites={siteList}
        assets={assets}
        teamMembers={teamMembers}
        currentActor={currentActor}
        canAssignOthers={canManageJobs}
        createdByName={currentActor.name}
        onCreateJob={onCreateJob}
      />

      {/* Job Detail Inspector Modal */}
      <ReactiveJobDetailModal
        job={selectedJob}
        onClose={() => setSelectedJobId(null)}
        teamMembers={teamMembers}
        assets={assets}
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
              exitLabel="Back to Reactive Board"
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
