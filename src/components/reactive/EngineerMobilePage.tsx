import React, { useState, useEffect, useMemo } from 'react';
import {
  Play,
  Pause,
  CheckCircle2,
  Clock,
  MapPin,
  Wrench,
  Send,
  Smartphone,
  Download,
  Share,
  ArrowLeft,
  LogOut,
  Building2,
  KeyRound,
  AlertTriangle,
  Inbox,
  Check,
  QrCode,
  Monitor,
  Loader2,
  Copy,
  FileText,
  UserCheck,
  ChevronRight,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { CalloutRecord, CompanyRecord, ComplianceDocument, ManagedTeamMember } from '../../types';
import {
  enqueueEngineerOfflineAction,
  flushEngineerOfflineQueue,
  listPendingEngineerActions,
} from '../../services/offlineEngineerQueue';
import {
  getDocumentsForReactiveJob,
  loadLocalComplianceDocuments,
  uploadComplianceDocument,
} from '../../services/documentVaultService';
import { EntityDocumentsPanel } from '../documents/EntityDocumentsPanel';
import type { DocumentUploadPayload } from '../documents/DocumentUploadModal';
import { recordSessionChange } from '../../data/appChanges';
import {
  EngineerActor,
  PAUSE_REASON_PRESETS,
  ReactiveBreakdownJob,
} from '../../types/reactiveJob';
import {
  addReactiveJobNote,
  buildEngineerMobileUrl,
  buildReactiveJobFromCallout,
  claimAndStartReactiveJob,
  completeReactiveJob,
  computeElapsedWorkSeconds,
  doesJobBelongToEngineer,
  EngineerRouteParams,
  formatWorkDurationClock,
  formatWorkDurationShort,
  getEngineerLaunchPreference,
  getSyncedReactiveJobIdForCallout,
  loadLocalReactiveJobs,
  pauseReactiveJob,
  reconcileReactiveJobEngineers,
  resumeReactiveJob,
  setEngineerLaunchPreference,
  startReactiveJob,
  subscribeTenantReactiveJobs,
} from '../../services/reactiveJobsService';
import {
  buildCompanyPortalUrl,
  loadLocalTenantBranding,
} from '../../services/tenantPortalService';
import { generateQrDataUrl } from '../../utils/qrCodeGenerator';
import {
  createAccountWithPin,
  ensurePinUserMembership,
  fetchCompanyById,
  fetchTeamMembersFromCloud,
  fetchUserMembership,
  loginWithGoogle,
  loginWithPin,
  logoutUser,
  lookupCompanyByCode,
  subscribeToAuth,
  subscribeToCallouts,
} from '../../firebase';
import {
  isInHouseCallout,
  loadCalloutsFromStorage,
} from '../../utils/calloutStorage';
import {
  DEFAULT_COMPANY_CODE,
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_NAME,
  getRememberedCompanyCode,
  normalizeCompanyCode,
  setActiveCompanyId,
  setRememberedCompanyCode,
} from '../../utils/companyContext';
import {
  extractPinCompanyId,
  extractPinUsername,
  getUserDisplayName,
  loadStoredTeamMembers,
} from '../../utils/userAuth';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { OfflineIndicator } from '../pwa/OfflineIndicator';
import { JobStatusStepper, isReactiveJobSlaOverdue } from '../shared/JobStatusStepper';

interface EmbeddedEngineerContext {
  activeCompany: CompanyRecord;
  currentActor: EngineerActor;
  jobs: ReactiveBreakdownJob[];
  documents?: ComplianceDocument[];
  isDemoMode: boolean;
  onUploadDocument?: (payload: DocumentUploadPayload) => Promise<ComplianceDocument>;
  onClaimAndStart: (job: ReactiveBreakdownJob) => Promise<void>;
  onStartJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onPauseJob: (job: ReactiveBreakdownJob, reason: string, detail: string) => Promise<void>;
  onResumeJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onAddNote: (job: ReactiveBreakdownJob, text: string) => Promise<void>;
  onCompleteJob: (job: ReactiveBreakdownJob, summary: string) => Promise<void>;
  onOpenAsset?: (assetCodeOrId: string) => void;
  onExitMobileMode: () => void;
}

interface EngineerMobilePageProps {
  /** Provided when launched directly via /?engineer=1 or /?engineer=<companyCode> */
  routeParams?: EngineerRouteParams;
  /** Provided when toggled from the main CAFM Header (already signed in) */
  embeddedContext?: EmbeddedEngineerContext;
  /** Called in standalone mode when user clicks Desktop CAFM */
  onSwitchToDesktop?: () => void;
}

type MobileTab = 'my-jobs' | 'queue' | 'done' | 'save-app';

function formatTimeShort(iso?: string): string {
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

export const EngineerMobilePage: React.FC<EngineerMobilePageProps> = ({
  routeParams,
  embeddedContext,
  onSwitchToDesktop,
}) => {
  const isEmbedded = Boolean(embeddedContext);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  // Standalone Auth & Company State
  const [authReady, setAuthReady] = useState<boolean>(isEmbedded);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [standaloneCompany, setStandaloneCompany] = useState<CompanyRecord | null>(null);
  const [standaloneActor, setStandaloneActor] = useState<EngineerActor | null>(null);
  const [standaloneJobs, setStandaloneJobs] = useState<ReactiveBreakdownJob[]>([]);
  const [standaloneCallouts, setStandaloneCallouts] = useState<CalloutRecord[]>([]);
  const [standaloneTeamMembers, setStandaloneTeamMembers] = useState<ManagedTeamMember[]>([]);
  const [standaloneDocuments, setStandaloneDocuments] = useState<ComplianceDocument[]>(() =>
    loadLocalComplianceDocuments()
  );

  // Standalone Sign-In Form State
  const [companyCodeInput, setCompanyCodeInput] = useState<string>(
    () =>
      routeParams?.companyCode ||
      getRememberedCompanyCode() ||
      DEFAULT_COMPANY_CODE
  );
  const [resolvedCompanyLookup, setResolvedCompanyLookup] = useState<{
    companyId: string;
    companyName: string;
    code: string;
  } | null>(null);
  const [rosterMembers, setRosterMembers] = useState<ManagedTeamMember[]>([]);
  const [selectedUsername, setSelectedUsername] = useState<string>('');
  const [pinInput, setPinInput] = useState<string>('');
  const [isFirstTimePin, setIsFirstTimePin] = useState<boolean>(false);
  const [isLookingUpCompany, setIsLookingUpCompany] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Mobile Workspace UI State
  const [activeTab, setActiveTab] = useState<MobileTab>('my-jobs');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Pause & Complete Sheets
  const [showPauseSheet, setShowPauseSheet] = useState(false);
  const [pauseReason, setPauseReason] = useState<string>(PAUSE_REASON_PRESETS[0]);
  const [pauseDetail, setPauseDetail] = useState('');

  const [showCompleteSheet, setShowCompleteSheet] = useState(false);
  const [completeSummary, setCompleteSummary] = useState('');

  const [noteInput, setNoteInput] = useState('');

  // Save-to-Phone Preferences & QR
  const [launchDirectlyPref, setLaunchDirectlyPref] = useState<boolean>(() =>
    getEngineerLaunchPreference()
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [companyPortalQr, setCompanyPortalQr] = useState<string>('');
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [syncingQueue, setSyncingQueue] = useState<boolean>(false);

  // Subscribe to Firebase Auth in Standalone mode
  useEffect(() => {
    if (isEmbedded) return;
    const unsub = subscribeToAuth((u) => {
      setAuthUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, [isEmbedded]);

  // Resolve company & subscribe to reactive_jobs + callouts in Standalone mode when signed in
  useEffect(() => {
    if (isEmbedded || !authUser) return;
    let cancelled = false;
    let unsubJobs: (() => void) | null = null;
    let unsubCallouts: (() => void) | null = null;

    const bootstrapSession = async () => {
      try {
        const membership = await fetchUserMembership(authUser.uid);
        const pinCompanyId = extractPinCompanyId(authUser);
        const targetCompanyId =
          membership?.companyId || pinCompanyId || DEFAULT_COMPANY_ID;

        setActiveCompanyId(targetCompanyId);
        const fetchedCompany = await fetchCompanyById(targetCompanyId);
        if (cancelled) return;

        const resolvedComp: CompanyRecord = fetchedCompany || {
          id: targetCompanyId,
          name:
            targetCompanyId === DEFAULT_COMPANY_ID
              ? DEFAULT_COMPANY_NAME
              : targetCompanyId,
          code:
            targetCompanyId === DEFAULT_COMPANY_ID
              ? DEFAULT_COMPANY_CODE
              : normalizeCompanyCode(companyCodeInput) || 'COMPANY',
          status: 'active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        setStandaloneCompany(resolvedComp);
        setRememberedCompanyCode(resolvedComp.code);

        const username =
          membership?.username ||
          extractPinUsername(authUser) ||
          (authUser.email ? authUser.email.split('@')[0] : undefined);
        const displayName =
          membership?.displayName || getUserDisplayName(authUser);

        setStandaloneActor({
          uid: authUser.uid,
          id: membership?.memberId,
          username,
          name: displayName,
        });

        // Load team roster for engineer name/ID matching
        let members = loadStoredTeamMembers(resolvedComp.id);
        try {
          const cloudMembers = await fetchTeamMembersFromCloud(resolvedComp.id);
          if (cloudMembers.length > 0) members = cloudMembers;
        } catch {
          // keep local roster
        }
        if (!cancelled) setStandaloneTeamMembers(members);

        // Hydrate local cache immediately while Firestore live streams connect
        const cached = loadLocalReactiveJobs(resolvedComp.id, {
          seedIfEmpty: resolvedComp.id === DEFAULT_COMPANY_ID,
        });
        setStandaloneJobs(cached);
        setStandaloneCallouts(loadCalloutsFromStorage(resolvedComp.id));

        unsubJobs = subscribeTenantReactiveJobs(
          resolvedComp.id,
          (cloudJobs) => {
            if (cancelled) return;
            if (cloudJobs.length === 0 && resolvedComp.id === DEFAULT_COMPANY_ID && cached.length > 0) {
              setStandaloneJobs(cached);
            } else {
              setStandaloneJobs(cloudJobs);
            }
          },
          () => {
            // Keep local cache on offline/quota fallback
          }
        );

        unsubCallouts = subscribeToCallouts(
          (cloudCallouts) => {
            if (cancelled) return;
            setStandaloneCallouts(cloudCallouts);
          },
          () => {
            // Keep local callout cache on offline/quota fallback
          },
          resolvedComp.id
        );
      } catch (err) {
        console.warn('[EngineerMobile] Session bootstrap warning:', err);
      }
    };

    bootstrapSession();
    return () => {
      cancelled = true;
      if (unsubJobs) unsubJobs();
      if (unsubCallouts) unsubCallouts();
    };
  }, [isEmbedded, authUser]);

  // Auto-resolve company code on login screen when pre-filled
  const handleLookupCompany = async (codeToLookup?: string) => {
    const clean = normalizeCompanyCode(codeToLookup ?? companyCodeInput);
    if (!clean) {
      setLoginError('Enter your Company Code (e.g. ESTATES-HQ).');
      return;
    }
    setLoginError(null);
    setIsLookingUpCompany(true);
    try {
      const lookup = await lookupCompanyByCode(clean);
      if (!lookup) {
        setLoginError(`Company Code "${clean}" was not found. Ask your manager for your code.`);
        setResolvedCompanyLookup(null);
        setRosterMembers([]);
        return;
      }
      if (lookup.status === 'suspended') {
        setLoginError(`${lookup.companyName} is currently suspended. Contact your administrator.`);
        return;
      }
      setResolvedCompanyLookup({
        companyId: lookup.companyId,
        companyName: lookup.companyName,
        code: lookup.code,
      });
      setRememberedCompanyCode(lookup.code);

      let members: ManagedTeamMember[] = [];
      try {
        members = await fetchTeamMembersFromCloud(lookup.companyId);
      } catch {
        // fallback to local stored roster
      }
      if (!members || members.length === 0) {
        members = loadStoredTeamMembers(lookup.companyId);
      }
      const active = members.filter((m) => m.status !== 'suspended');
      setRosterMembers(active);
      if (active.length > 0 && !active.some((m) => m.username === selectedUsername)) {
        setSelectedUsername(active[0].username);
      }
    } finally {
      setIsLookingUpCompany(false);
    }
  };

  useEffect(() => {
    if (!isEmbedded && authReady && !authUser && !resolvedCompanyLookup && companyCodeInput) {
      void handleLookupCompany(companyCodeInput);
    }
  }, [isEmbedded, authReady, authUser]);

  // Effective active company, actor, jobs
  const activeCompany = embeddedContext?.activeCompany || standaloneCompany;
  const currentActor = embeddedContext?.currentActor || standaloneActor;

  // Generate company breakdown QR for Save App / Share tab
  const companyBranding = useMemo(() => {
    if (!activeCompany) return null;
    return loadLocalTenantBranding(activeCompany.id, activeCompany.name, []);
  }, [activeCompany]);

  // Merge standalone reactive_jobs with open / in-house callouts so standalone mobile matches desktop CAFM
  const effectiveStandaloneJobs = useMemo<ReactiveBreakdownJob[]>(() => {
    if (embeddedContext) return [];
    const tenantId = standaloneCompany?.id || DEFAULT_COMPANY_ID;
    const tenantSlug = companyBranding?.tenantSlug || 'estates-portal';
    const existingById = new Map<string, ReactiveBreakdownJob>();
    const existingByCalloutId = new Map<string, ReactiveBreakdownJob>();
    for (const job of standaloneJobs) {
      existingById.set(job.id, job);
      if (job.escalatedCalloutId) {
        existingByCalloutId.set(job.escalatedCalloutId, job);
      }
    }
    const projected: ReactiveBreakdownJob[] = [];
    for (const c of standaloneCallouts) {
      const isInHouse =
        isInHouseCallout(c) ||
        Boolean(c.assignedEngineerId?.trim()) ||
        Boolean(c.assignedEngineerName?.trim());
      if (!isInHouse && c.status === 'closed') continue;
      const syncedId = getSyncedReactiveJobIdForCallout(c.id);
      if (existingById.has(syncedId) || existingByCalloutId.has(c.id)) continue;
      projected.push(
        buildReactiveJobFromCallout(c, tenantId, tenantSlug, {
          teamMembers: standaloneTeamMembers,
        })
      );
    }
    const merged = [...standaloneJobs, ...projected];
    const reconciled =
      standaloneTeamMembers.length > 0
        ? reconcileReactiveJobEngineers(merged, standaloneTeamMembers).jobs
        : merged;
    reconciled.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return reconciled;
  }, [
    embeddedContext,
    standaloneJobs,
    standaloneCallouts,
    standaloneCompany?.id,
    companyBranding?.tenantSlug,
    standaloneTeamMembers,
  ]);

  const jobs = embeddedContext ? embeddedContext.jobs : effectiveStandaloneJobs;

  // Live 1s timer tick when any ongoing job is actively ticking
  const hasActiveTimer = useMemo(
    () => jobs.some((j) => j.status === 'ongoing' && !j.isPaused && Boolean(j.activeTimerStartedAt)),
    [jobs]
  );

  useEffect(() => {
    if (!hasActiveTimer) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasActiveTimer]);

  const engineerDirectUrl = useMemo(
    () => buildEngineerMobileUrl(activeCompany?.code),
    [activeCompany?.code]
  );
  const companyBreakdownUrl = useMemo(
    () => (companyBranding ? buildCompanyPortalUrl(companyBranding.tenantSlug) : ''),
    [companyBranding]
  );

  useEffect(() => {
    if (!companyBreakdownUrl) return;
    let cancelled = false;
    generateQrDataUrl(companyBreakdownUrl, 260).then((url) => {
      if (!cancelled) setCompanyPortalQr(url);
    });
    return () => {
      cancelled = true;
    };
  }, [companyBreakdownUrl]);

  // Filtered tab lists
  const myActiveJobs = useMemo(() => {
    if (!currentActor) return [];
    return jobs
      .filter((j) => j.status !== 'completed' && doesJobBelongToEngineer(j, currentActor))
      .sort((a, b) => {
        // Active running timer first, then paused, then reported
        const score = (x: ReactiveBreakdownJob) =>
          x.status === 'ongoing' && !x.isPaused ? 0 : x.status === 'ongoing' ? 1 : 2;
        return score(a) - score(b) || Date.parse(b.createdAt) - Date.parse(a.createdAt);
      });
  }, [jobs, currentActor]);

  const unassignedQueue = useMemo(() => {
    const urgencyRank = { Emergency: 0, Urgent: 1, Routine: 2 };
    return jobs
      .filter((j) => j.status === 'reported' && !j.assignedEngineerName)
      .sort(
        (a, b) =>
          urgencyRank[a.urgency] - urgencyRank[b.urgency] ||
          Date.parse(a.createdAt) - Date.parse(b.createdAt)
      );
  }, [jobs]);

  const allActiveJobs = useMemo(() => {
    const urgencyRank = { Emergency: 0, Urgent: 1, Routine: 2 };
    return jobs
      .filter((j) => j.status !== 'completed')
      .sort((a, b) => {
        const stageScore = (x: ReactiveBreakdownJob) =>
          x.status === 'ongoing' && !x.isPaused ? 0 : x.status === 'ongoing' ? 1 : 2;
        return (
          stageScore(a) - stageScore(b) ||
          urgencyRank[a.urgency] - urgencyRank[b.urgency] ||
          Date.parse(b.createdAt) - Date.parse(a.createdAt)
        );
      });
  }, [jobs]);

  const teamAssignedActiveJobs = useMemo(
    () =>
      allActiveJobs.filter(
        (j) => Boolean(j.assignedEngineerName) || j.status === 'ongoing'
      ),
    [allActiveJobs]
  );

  const completedJobs = useMemo(() => {
    return jobs
      .filter((j) => j.status === 'completed')
      .sort(
        (a, b) =>
          Date.parse(b.completedAt || b.updatedAt) - Date.parse(a.completedAt || a.updatedAt)
      );
  }, [jobs]);

  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) || null,
    [jobs, selectedJobId]
  );

  // Unified mutation dispatchers (works in both Embedded and Standalone modes)
  const applyStandaloneUpdate = (updated: ReactiveBreakdownJob) => {
    setStandaloneJobs((prev) => {
      const exists = prev.some((j) => j.id === updated.id);
      return exists ? prev.map((j) => (j.id === updated.id ? updated : j)) : [updated, ...prev];
    });
  };

  const handleClaimAndStart = async (job: ReactiveBreakdownJob) => {
    if (!currentActor) return;
    setActionError(null);
    setBusyAction('claim');
    try {
      if (embeddedContext) {
        await embeddedContext.onClaimAndStart(job);
      } else {
        const updated = await claimAndStartReactiveJob(job, currentActor);
        applyStandaloneUpdate(updated);
        recordSessionChange(
          'update',
          `Reactive Job ${updated.referenceNumber} Claimed & Started`,
          `${updated.site} — ${updated.location} • Claimed on mobile by ${currentActor.name}`,
          {
            assetCode: updated.assetCode,
            userName: currentActor.name,
            companyId: standaloneCompany?.id || DEFAULT_COMPANY_ID,
          }
        );
      }
      setSelectedJobId(job.id);
      setActiveTab('my-jobs');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to claim job.');
    } finally {
      setBusyAction(null);
    }
  };

  const offlineTenantId = activeCompany?.id || DEFAULT_COMPANY_ID;

  const refreshPendingSyncCount = async () => {
    const items = await listPendingEngineerActions(offlineTenantId);
    setPendingSyncCount(items.length);
  };

  const handleFlushOfflineQueue = async () => {
    if (!currentActor || syncingQueue) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    setSyncingQueue(true);
    try {
      const liveJobMap = new Map<string, ReactiveBreakdownJob>(jobs.map((j) => [j.id, j]));
      const result = await flushEngineerOfflineQueue(offlineTenantId, async (action) => {
        const targetJob = action.jobId ? liveJobMap.get(action.jobId) : undefined;
        if (!targetJob) return;
        const nowIso = new Date().toISOString();
        if (action.type === 'start_job') {
          if (embeddedContext) {
            await embeddedContext.onStartJob(targetJob);
            liveJobMap.set(targetJob.id, {
              ...targetJob,
              status: 'ongoing',
              isPaused: false,
              activeTimerStartedAt: nowIso,
              startedAt: targetJob.startedAt || nowIso,
              updatedAt: nowIso,
            });
          } else {
            const updated = await startReactiveJob(targetJob, currentActor);
            liveJobMap.set(updated.id, updated);
            applyStandaloneUpdate(updated);
          }
        } else if (action.type === 'pause_job') {
          const reason = String(action.payload.reason || 'Awaiting Parts');
          const detail = action.payload.detail ? String(action.payload.detail) : undefined;
          if (embeddedContext) {
            await embeddedContext.onPauseJob(targetJob, reason, detail);
            liveJobMap.set(targetJob.id, {
              ...targetJob,
              status: 'ongoing',
              isPaused: true,
              pauseReason: reason,
              pausedAt: nowIso,
              activeTimerStartedAt: undefined,
              updatedAt: nowIso,
            });
          } else {
            const updated = await pauseReactiveJob(targetJob, reason, detail, currentActor);
            liveJobMap.set(updated.id, updated);
            applyStandaloneUpdate(updated);
          }
        } else if (action.type === 'resume_job') {
          if (embeddedContext) {
            await embeddedContext.onResumeJob(targetJob);
            liveJobMap.set(targetJob.id, {
              ...targetJob,
              status: 'ongoing',
              isPaused: false,
              pauseReason: undefined,
              activeTimerStartedAt: nowIso,
              updatedAt: nowIso,
            });
          } else {
            const updated = await resumeReactiveJob(targetJob, currentActor);
            liveJobMap.set(updated.id, updated);
            applyStandaloneUpdate(updated);
          }
        } else if (action.type === 'complete_job') {
          const summary = String(action.payload.summary || 'Completed on site');
          if (embeddedContext) {
            await embeddedContext.onCompleteJob(targetJob, summary);
            liveJobMap.set(targetJob.id, {
              ...targetJob,
              status: 'completed',
              isPaused: false,
              completionSummary: summary,
              completedAt: nowIso,
              updatedAt: nowIso,
            });
          } else {
            const updated = await completeReactiveJob(targetJob, summary, currentActor);
            liveJobMap.set(updated.id, updated);
            applyStandaloneUpdate(updated);
          }
        }
      });
      setPendingSyncCount(result.remainingCount);
    } finally {
      setSyncingQueue(false);
    }
  };

  useEffect(() => {
    void refreshPendingSyncCount();
    const handleOnline = () => {
      setIsOnline(true);
      void handleFlushOfflineQueue();
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offlineTenantId, currentActor?.name]);

  const handleStart = async (job: ReactiveBreakdownJob) => {
    if (!currentActor) return;
    setActionError(null);
    setBusyAction('start');
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        await enqueueEngineerOfflineAction({
          tenantId: offlineTenantId,
          type: 'start_job',
          jobId: job.id,
          payload: {},
          actorName: currentActor.name,
        });
        await refreshPendingSyncCount();
        return;
      }
      if (embeddedContext) {
        await embeddedContext.onStartJob(job);
      } else {
        const updated = await startReactiveJob(job, currentActor);
        applyStandaloneUpdate(updated);
        recordSessionChange(
          'update',
          `Reactive Job ${updated.referenceNumber} In Progress`,
          `${updated.site} — ${updated.location} • Started on mobile by ${currentActor.name}`,
          {
            assetCode: updated.assetCode,
            userName: currentActor.name,
            companyId: standaloneCompany?.id || DEFAULT_COMPANY_ID,
          }
        );
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to start job.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePauseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob || !currentActor) return;
    setActionError(null);
    setBusyAction('pause');
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        await enqueueEngineerOfflineAction({
          tenantId: offlineTenantId,
          type: 'pause_job',
          jobId: selectedJob.id,
          payload: { reason: pauseReason, detail: pauseDetail },
          actorName: currentActor.name,
        });
        await refreshPendingSyncCount();
        setShowPauseSheet(false);
        setPauseDetail('');
        return;
      }
      if (embeddedContext) {
        await embeddedContext.onPauseJob(selectedJob, pauseReason, pauseDetail);
      } else {
        const updated = await pauseReactiveJob(selectedJob, pauseReason, pauseDetail, currentActor);
        applyStandaloneUpdate(updated);
        recordSessionChange(
          'update',
          `Reactive Job ${updated.referenceNumber} Paused`,
          `${updated.site} — ${updated.location} • Reason: ${pauseReason}${pauseDetail ? ` (${pauseDetail})` : ''}`,
          {
            assetCode: updated.assetCode,
            userName: currentActor.name,
            companyId: standaloneCompany?.id || DEFAULT_COMPANY_ID,
          }
        );
      }
      setShowPauseSheet(false);
      setPauseDetail('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to pause job.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleResume = async (job: ReactiveBreakdownJob) => {
    if (!currentActor) return;
    setActionError(null);
    setBusyAction('resume');
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        await enqueueEngineerOfflineAction({
          tenantId: offlineTenantId,
          type: 'resume_job',
          jobId: job.id,
          payload: {},
          actorName: currentActor.name,
        });
        await refreshPendingSyncCount();
        return;
      }
      if (embeddedContext) {
        await embeddedContext.onResumeJob(job);
      } else {
        const updated = await resumeReactiveJob(job, currentActor);
        applyStandaloneUpdate(updated);
        recordSessionChange(
          'update',
          `Reactive Job ${updated.referenceNumber} Resumed`,
          `${updated.site} — ${updated.location} • Resumed on mobile by ${currentActor.name}`,
          {
            assetCode: updated.assetCode,
            userName: currentActor.name,
            companyId: standaloneCompany?.id || DEFAULT_COMPANY_ID,
          }
        );
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to resume job.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob || !currentActor || !noteInput.trim()) return;
    setActionError(null);
    setBusyAction('note');
    try {
      if (embeddedContext) {
        await embeddedContext.onAddNote(selectedJob, noteInput);
      } else {
        const updated = await addReactiveJobNote(selectedJob, noteInput, currentActor);
        applyStandaloneUpdate(updated);
        recordSessionChange(
          'update',
          `Field Note Added: ${updated.referenceNumber}`,
          `${updated.site} — ${updated.location} • ${noteInput.trim().slice(0, 240)}`,
          {
            assetCode: updated.assetCode,
            userName: currentActor.name,
            companyId: standaloneCompany?.id || DEFAULT_COMPANY_ID,
          }
        );
      }
      setNoteInput('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save note.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob || !currentActor) return;
    setActionError(null);
    setBusyAction('complete');
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        await enqueueEngineerOfflineAction({
          tenantId: offlineTenantId,
          type: 'complete_job',
          jobId: selectedJob.id,
          payload: { summary: completeSummary },
          actorName: currentActor.name,
        });
        await refreshPendingSyncCount();
        setShowCompleteSheet(false);
        setCompleteSummary('');
        return;
      }
      if (embeddedContext) {
        await embeddedContext.onCompleteJob(selectedJob, completeSummary);
      } else {
        const updated = await completeReactiveJob(selectedJob, completeSummary, currentActor);
        applyStandaloneUpdate(updated);
        recordSessionChange(
          'update',
          `Reactive Job ${updated.referenceNumber} Completed`,
          `${updated.site} — ${updated.location} • ${updated.completionSummary || 'Resolved'}`,
          {
            assetCode: updated.assetCode,
            userName: currentActor.name,
            companyId: standaloneCompany?.id || DEFAULT_COMPANY_ID,
          }
        );
      }
      setShowCompleteSheet(false);
      setCompleteSummary('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to complete job.');
    } finally {
      setBusyAction(null);
    }
  };

  // Standalone PIN Sign-In Submit
  const handlePinSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!resolvedCompanyLookup) {
      setLoginError('Please verify your Company Code first.');
      return;
    }
    const cleanPin = pinInput.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      setLoginError('Enter your 6-digit numeric PIN.');
      return;
    }
    if (!selectedUsername) {
      setLoginError('Select your engineer profile.');
      return;
    }

    const member = rosterMembers.find((m) => m.username === selectedUsername);
    setIsSigningIn(true);
    try {
      let signedUser: User;
      if (isFirstTimePin) {
        signedUser = await createAccountWithPin(
          selectedUsername,
          cleanPin,
          resolvedCompanyLookup.companyId
        );
      } else {
        signedUser = await loginWithPin(
          selectedUsername,
          cleanPin,
          resolvedCompanyLookup.companyId
        );
      }
      if (member) {
        await ensurePinUserMembership(signedUser, member, resolvedCompanyLookup.companyId);
      }
      setActiveCompanyId(resolvedCompanyLookup.companyId);
      setPinInput('');
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/email-already-in-use') {
        setLoginError('PIN already exists for this engineer. Switch to "Sign In with PIN".');
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setLoginError('Incorrect PIN or first-time setup required. Check your 6-digit PIN or switch to First-Time PIN Setup.');
      } else {
        setLoginError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoginError(null);
    setIsSigningIn(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Google sign-in cancelled.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleExitToDesktop = () => {
    if (embeddedContext) {
      embeddedContext.onExitMobileMode();
      return;
    }
    if (onSwitchToDesktop) {
      onSwitchToDesktop();
      return;
    }
    window.history.pushState({}, '', '/');
    window.location.reload();
  };

  const handleToggleLaunchPref = () => {
    const next = !launchDirectlyPref;
    setLaunchDirectlyPref(next);
    setEngineerLaunchPreference(next);
  };

  const handleInstallPwa = async () => {
    setInstallFeedback(null);
    const accepted = await install();
    if (accepted) {
      setInstallFeedback('App saved to your device home screen.');
    }
  };

  // =========================================================================
  // Standalone Loading / Sign-In Gate
  // =========================================================================
  if (!isEmbedded && !authReady) {
    return (
      <div className="min-h-dvh bg-slate-50 flex flex-col items-center justify-center p-6 text-slate-600">
        <Loader2 className="w-7 h-7 animate-spin text-teal-700 mb-3" />
        <p className="text-sm font-medium">Loading Engineer Mobile Console...</p>
      </div>
    );
  }

  if (!isEmbedded && !authUser) {
    return (
      <div className="min-h-dvh bg-slate-50 text-slate-900 flex flex-col justify-between antialiased">
        <header className="bg-slate-900 dark:bg-slate-950 text-white px-4 py-3.5 border-b border-slate-800">
          <div className="max-w-md mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-600 flex items-center justify-center shrink-0">
                <Wrench className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="text-sm font-bold leading-tight">Engineer Mobile Console</h1>
                <p className="text-[11px] text-slate-400">Reactive Breakdown Field App</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExitToDesktop}
              className="text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Desktop</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Engineer Sign In</h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter your Company Code and 6-digit PIN to view your breakdown jobs and live timers.
              </p>
            </div>

            {/* Step 1: Company Code */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Company Access Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={companyCodeInput}
                  onChange={(e) => setCompanyCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g., ESTATES-HQ"
                  className="flex-1 h-12 px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-mono font-semibold text-slate-950 uppercase focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <button
                  type="button"
                  disabled={isLookingUpCompany}
                  onClick={() => void handleLookupCompany()}
                  className="h-12 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {isLookingUpCompany ? 'Checking...' : 'Verify'}
                </button>
              </div>
              {resolvedCompanyLookup && (
                <div className="flex items-center gap-1.5 text-xs font-medium text-teal-700 pt-0.5">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{resolvedCompanyLookup.companyName}</span>
                </div>
              )}
            </div>

            {/* Step 2: Engineer Profile & 6-Digit PIN */}
            {resolvedCompanyLookup && (
              <form onSubmit={handlePinSignIn} className="space-y-4 pt-3 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Select Engineer
                  </label>
                  <select
                    value={selectedUsername}
                    onChange={(e) => setSelectedUsername(e.target.value)}
                    required
                    className="w-full h-12 px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {rosterMembers.length === 0 ? (
                      <option value="">No team members listed</option>
                    ) : (
                      rosterMembers.map((m) => (
                        <option key={m.id} value={m.username}>
                          {m.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">6-Digit PIN</label>
                    <button
                      type="button"
                      onClick={() => setIsFirstTimePin((v) => !v)}
                      className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      {isFirstTimePin ? 'Already have a PIN?' : 'First-time PIN setup?'}
                    </button>
                  </div>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    required
                    className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-300 text-center text-lg font-mono tracking-[0.45em] text-slate-950 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                {loginError && (
                  <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSigningIn}
                  className="w-full h-12 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                >
                  {isSigningIn ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  <span>{isFirstTimePin ? 'Create PIN & Sign In' : 'Open My Jobs'}</span>
                </button>
              </form>
            )}

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void handleGoogleSignIn()}
                className="w-full h-11 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span>Or Sign In with Google Account</span>
              </button>
            </div>
          </div>
        </main>

        <footer className="py-4 text-center text-xs text-slate-500">
          Save this page to your phone Home Screen after signing in
        </footer>
      </div>
    );
  }

  // Fallback seed if standalone demo empty and no company loaded yet
  const effectiveCompanyName = activeCompany?.name || DEFAULT_COMPANY_NAME;
  const effectiveActorName = currentActor?.name || 'Engineer';

  // Helper: Render Job List Card (Touch-Friendly >=48px)
  const renderMobileJobRow = (job: ReactiveBreakdownJob, showQuickClaim: boolean) => {
    const elapsed = computeElapsedWorkSeconds(job, nowMs);
    const isRunning = job.status === 'ongoing' && !job.isPaused && Boolean(job.activeTimerStartedAt);
    const isSelected = selectedJobId === job.id;

    return (
      <div
        key={job.id}
        onClick={() => {
          setSelectedJobId(job.id);
          setShowPauseSheet(false);
          setShowCompleteSheet(false);
          setActionError(null);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelectedJobId(job.id);
          }
        }}
        className={`w-full text-left rounded-2xl border p-4 transition cursor-pointer space-y-2.5 ${
          isSelected
            ? 'bg-teal-50/70 dark:bg-teal-950/40 border-teal-600 dark:border-teal-500'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs min-w-0">
            <span className="font-mono font-bold text-slate-950 dark:text-white tabular-nums">
              {job.referenceNumber}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span
              className={`font-semibold ${
                job.urgency === 'Emergency'
                  ? 'text-rose-700 dark:text-rose-400'
                  : job.urgency === 'Urgent'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {job.urgency}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-500 dark:text-slate-400 truncate">{job.category}</span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </div>

        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
          {job.description}
        </p>

        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            <span className="truncate">
              {job.site} · {job.location}
            </span>
          </span>
          <span className="shrink-0 font-medium text-slate-600 dark:text-slate-300">
            {job.assignedEngineerName || 'Unassigned'}
          </span>
        </div>

        {/* Compact Linear Job Status Stepper */}
        <div>
          <JobStatusStepper
            status={job.status === 'ongoing' && job.isPaused ? 'paused' : job.status}
            jobType="reactive"
            isOverdue={isReactiveJobSlaOverdue(job)}
            statusHint={job.isPaused ? job.pauseReason || 'Hold' : undefined}
            compact
          />
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          {job.status === 'ongoing' ? (
            <div className="flex items-center gap-1.5 text-xs">
              <Clock
                className={`w-4 h-4 shrink-0 ${
                  isRunning ? 'text-teal-600' : 'text-amber-600'
                }`}
              />
              <span className="font-mono font-bold tabular-nums text-slate-950 dark:text-white">
                {formatWorkDurationClock(elapsed)}
              </span>
              <span
                className={`font-semibold ${
                  isRunning ? 'text-teal-700 dark:text-teal-400' : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {isRunning ? '· Running' : `· Paused (${job.pauseReason || 'Hold'})`}
              </span>
            </div>
          ) : job.status === 'completed' ? (
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="font-mono tabular-nums">
                {formatWorkDurationShort(job.accumulatedWorkSeconds)}
              </span>
              <span className="text-slate-500 font-normal">
                · {formatTimeShort(job.completedAt)}
              </span>
            </div>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Logged {formatTimeShort(job.createdAt)}
            </span>
          )}

          {showQuickClaim && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={(e) => {
                e.stopPropagation();
                void handleClaimAndStart(job);
              }}
              className="h-11 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-[0.98] transition"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Claim &amp; Start</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  // Helper: Render Active Job Detail Work Bench (mobile fullscreen or desktop right column)
  const renderJobDetailPane = (job: ReactiveBreakdownJob) => {
    const elapsed = computeElapsedWorkSeconds(job, nowMs);
    const isRunning = job.status === 'ongoing' && !job.isPaused && Boolean(job.activeTimerStartedAt);
    const sortedNotes = [...(job.notes || [])].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );

    return (
      <div className="bg-white dark:bg-slate-900 lg:border lg:border-slate-200 lg:dark:border-slate-800 lg:rounded-2xl flex flex-col min-h-full">
        {/* Top Back Bar (mobile only) */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedJobId(null)}
            className="lg:hidden h-10 px-2.5 -ml-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-base font-bold text-slate-950 dark:text-white tabular-nums">
              {job.referenceNumber}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span
              className={`text-xs font-bold ${
                job.urgency === 'Emergency'
                  ? 'text-rose-700 dark:text-rose-400'
                  : job.urgency === 'Urgent'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-500'
              }`}
            >
              {job.urgency}
            </span>
          </div>
          <span className="text-xs font-medium text-slate-500">{job.category}</span>
        </div>

        <div className="p-4 sm:p-5 space-y-5 flex-1">
          {/* Full Labeled Horizontal Job Status Stepper */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-3">
            <JobStatusStepper
              status={job.status === 'ongoing' && job.isPaused ? 'paused' : job.status}
              jobType="reactive"
              isOverdue={isReactiveJobSlaOverdue(job)}
              statusHint={job.isPaused ? job.pauseReason || 'On Hold' : undefined}
            />
          </div>

          {/* Prominent Stopwatch Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {job.status === 'completed'
                    ? 'Final Work Duration'
                    : isRunning
                    ? 'Active Work Timer'
                    : job.isPaused
                    ? `Paused · ${job.pauseReason || 'On Hold'}`
                    : 'Ready to Start'}
                </div>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-950 dark:text-white mt-0.5">
                  {formatWorkDurationClock(elapsed)}
                </div>
              </div>
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  isRunning
                    ? 'bg-teal-600 text-white'
                    : job.status === 'completed'
                    ? 'bg-emerald-600 text-white'
                    : job.isPaused
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Clock className="w-6 h-6" />
              </div>
            </div>

            {/* Large 48px Thumb Action Buttons */}
            {job.status === 'reported' && !job.assignedEngineerName && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleClaimAndStart(job)}
                className="w-full h-12 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition disabled:opacity-60"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Claim &amp; Start Breakdown Job</span>
              </button>
            )}

            {job.status === 'reported' && job.assignedEngineerName && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleStart(job)}
                className="w-full h-12 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition disabled:opacity-60"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Job &amp; Timer</span>
              </button>
            )}

            {job.status === 'ongoing' && !job.isPaused && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => {
                    setShowCompleteSheet(false);
                    setShowPauseSheet((v) => !v);
                  }}
                  className="h-12 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition"
                >
                  <Pause className="w-4 h-4" />
                  <span>Pause</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => {
                    setShowPauseSheet(false);
                    setShowCompleteSheet((v) => !v);
                  }}
                  className="h-12 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Complete</span>
                </button>
              </div>
            )}

            {job.status === 'ongoing' && job.isPaused && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleResume(job)}
                  className="h-12 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => setShowCompleteSheet((v) => !v)}
                  className="h-12 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Complete</span>
                </button>
              </div>
            )}
          </div>

          {actionError && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{actionError}</span>
            </div>
          )}

          {/* Pause Reason Sheet */}
          {showPauseSheet && (
            <form
              onSubmit={handlePauseSubmit}
              className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-4 space-y-3"
            >
              <div className="text-sm font-bold text-amber-950 dark:text-amber-200">
                Why are you pausing this job?
              </div>
              <div className="grid grid-cols-2 gap-2">
                {PAUSE_REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPauseReason(preset)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border text-left transition cursor-pointer ${
                      pauseReason === preset
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-amber-200 dark:border-amber-800 text-slate-800 dark:text-slate-200'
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
                placeholder="Optional pause note (parts needed, ETA, permit)..."
                className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 text-sm text-slate-900 dark:text-white"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowPauseSheet(false)}
                  className="flex-1 h-11 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="flex-1 h-11 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer"
                >
                  Pause Job
                </button>
              </div>
            </form>
          )}

          {/* Complete Summary Sheet */}
          {showCompleteSheet && (
            <form
              onSubmit={handleCompleteSubmit}
              className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/30 p-4 space-y-3"
            >
              <div className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                Complete Breakdown Job
              </div>
              <textarea
                rows={3}
                value={completeSummary}
                onChange={(e) => setCompleteSummary(e.target.value)}
                placeholder="Describe repair completed, parts used, and tests passed..."
                required
                className="w-full p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-sm text-slate-900 dark:text-white"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowCompleteSheet(false)}
                  className="flex-1 h-11 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="flex-1 h-11 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  Confirm Complete
                </button>
              </div>
            </form>
          )}

          {/* Breakdown Details */}
          <div className="space-y-2.5">
            <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
              <MapPin className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {job.site} · {job.location}
                </div>
                {job.assetCode && (
                  <div className="font-mono font-semibold text-teal-700 dark:text-teal-400 mt-0.5">
                    Asset: {job.assetCode}
                    {job.assetDescription ? ` — ${job.assetDescription}` : ''}
                  </div>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
              {job.description}
            </p>

            {job.photoThumbnail && (
              <img
                src={job.photoThumbnail}
                alt="Fault photo"
                className="max-h-52 rounded-xl border border-slate-200 dark:border-slate-700 object-cover"
              />
            )}

            {/* Mobile Before/After Photos & Job Attachments */}
            <div className="pt-1">
              <EntityDocumentsPanel
                documents={getDocumentsForReactiveJob(
                  embeddedContext?.documents || standaloneDocuments,
                  job.id
                )}
                entityType="reactive_job"
                entityId={job.id}
                defaultCategory="fault_photo"
                heading="Before / After Photos & Attachments"
                emptyLabel="Tap Add Photo / File to attach before/after plant room photos."
                canUpload={true}
                canDelete={false}
                compact
                onUploadDocument={async (payload) => {
                  if (embeddedContext?.onUploadDocument) {
                    return embeddedContext.onUploadDocument(payload);
                  }
                  const cid = standaloneCompany?.id || DEFAULT_COMPANY_ID;
                  const actorName = standaloneActor?.name || 'Field Engineer';
                  const uploaded = await uploadComplianceDocument({
                    ...payload,
                    companyId: cid,
                    uploadedBy: actorName,
                    isDemoMode: false,
                  });
                  setStandaloneDocuments((prev) => [uploaded, ...prev]);
                  recordSessionChange(
                    'create',
                    `Field Attachment Uploaded: ${uploaded.title}`,
                    `${uploaded.fileName} attached to reactive job ${job.referenceNumber} (${job.site} — ${job.location}).`,
                    {
                      assetCode: uploaded.assetCode || job.assetCode,
                      userName: actorName,
                      companyId: cid,
                    }
                  );
                  return uploaded;
                }}
              />
            </div>

            {job.status === 'completed' && job.completionSummary && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 p-3.5 text-sm text-slate-900 dark:text-slate-100">
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                  Completion Summary
                </div>
                {job.completionSummary}
              </div>
            )}
          </div>

          {/* Add Field Note & Timeline */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>Engineer Notes ({sortedNotes.length})</span>
            </div>

            {job.status !== 'completed' && (
              <form onSubmit={handleAddNoteSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add field note, test reading, parts..."
                  className="flex-1 h-12 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <button
                  type="submit"
                  disabled={!noteInput.trim() || busyAction !== null}
                  className="h-12 px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>Save</span>
                </button>
              </form>
            )}

            {sortedNotes.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                No notes recorded yet. Add your first update above.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {sortedNotes.map((note) => (
                  <div
                    key={note.id}
                    className="px-3.5 py-3 bg-white dark:bg-slate-900 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm text-slate-900 dark:text-slate-100 leading-snug">
                        {note.text}
                      </p>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {note.authorName} · {note.type}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                      {formatTimeShort(note.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // Main Authenticated Engineer Mobile Shell
  // =========================================================================
  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col antialiased pb-20 lg:pb-6">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-teal-600/20 border border-teal-500/40 text-teal-300 flex items-center justify-center shrink-0">
            <Wrench className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-teal-300 font-semibold leading-tight truncate">
              ENGINEER WORKBENCH · {effectiveActorName}
            </div>
            <div className="text-sm font-bold text-white leading-tight truncate mt-0.5">
              {effectiveCompanyName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(!isOnline || pendingSyncCount > 0) && (
            <button
              id="engineer-mobile-pending-sync-badge"
              type="button"
              onClick={() => void handleFlushOfflineQueue()}
              disabled={!isOnline || syncingQueue || pendingSyncCount === 0}
              className={`h-9 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                !isOnline
                  ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                  : 'border-teal-500/50 bg-teal-500/20 text-teal-200 hover:bg-teal-500/30 cursor-pointer'
              }`}
              title={
                !isOnline
                  ? 'Offline — changes queued in IndexedDB until connection returns'
                  : 'Sync queued offline actions now'
              }
            >
              {!isOnline ? (
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${syncingQueue ? 'animate-spin' : ''}`} />
              )}
              <span>
                {!isOnline
                  ? pendingSyncCount > 0
                    ? `Offline · Pending Sync (${pendingSyncCount})`
                    : 'Offline'
                  : `Pending Sync (${pendingSyncCount})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExitToDesktop}
            className="h-9 px-3 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Switch to full desktop CAFM"
          >
            <Monitor className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden sm:inline">Desktop CAFM</span>
          </button>

          {!isEmbedded && (
            <button
              type="button"
              onClick={() => void logoutUser()}
              className="h-9 w-9 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-rose-300 flex items-center justify-center cursor-pointer transition-colors"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      <OfflineIndicator />

      {/* Main Content Area (Mobile 1-col / Desktop 2-col expanded layout) */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-4">
        {/* Desktop Top Tab Bar (hidden on mobile where bottom thumb nav is active) */}
        <div className="hidden lg:flex items-center justify-between gap-4 mb-4">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setActiveTab('my-jobs')}
              className={`h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition ${
                activeTab === 'my-jobs'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>My Jobs ({myActiveJobs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('queue')}
              className={`h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition ${
                activeTab === 'queue'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Inbox className="w-4 h-4" />
              <span>All Active ({allActiveJobs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('done')}
              className={`h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition ${
                activeTab === 'done'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Completed ({completedJobs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('save-app')}
              className={`h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition ${
                activeTab === 'save-app'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>Save to Phone</span>
            </button>
          </div>
        </div>

        {/* Save-to-Mobile Tab */}
        {activeTab === 'save-app' ? (
          <div className="max-w-2xl mx-auto space-y-4">
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-950 dark:text-white">
                    Save Engineer App to Mobile Home Screen
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Install this page on your phone for one-tap access to your assigned breakdown jobs, live work timers, and offline caching in plant rooms.
                  </p>
                </div>
              </div>

              {isInstalled ? (
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Already installed and running as a Home Screen app.</span>
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={() => void handleInstallPwa()}
                  className="w-full h-12 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Install Engineer App Now</span>
                </button>
              ) : isIOS ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Share className="w-4 h-4 text-teal-700" />
                    <span>iPhone / iPad Safari Steps</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-400">
                    <li>Tap the <strong>Share</strong> icon in Safari&rsquo;s toolbar.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Tap <strong>Add</strong> to save the Engineer Console icon.</li>
                  </ol>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Open your mobile browser menu (<strong>⋮</strong> in Chrome or <strong>Share</strong> in Safari) and choose <strong>Add to Home Screen</strong> or <strong>Install App</strong>.
                </div>
              )}

              {installFeedback && (
                <p className="text-xs font-semibold text-emerald-700">{installFeedback}</p>
              )}

              {/* Direct Launch Preference Toggle */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Launch directly into Engineer Mobile
                  </div>
                  <div className="text-xs text-slate-500">
                    When opening the saved Home Screen icon on this phone, go straight to My Jobs.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={launchDirectlyPref}
                  onClick={handleToggleLaunchPref}
                  className={`w-12 h-7 rounded-full transition relative shrink-0 cursor-pointer ${
                    launchDirectlyPref ? 'bg-teal-700' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                      launchDirectlyPref ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Direct Bookmarkable URL */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Direct Engineer Mobile Link
                </div>
                <div className="flex gap-2">
                  <div className="flex-1 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-800 dark:text-slate-200 truncate">
                    {engineerDirectUrl}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(engineerDirectUrl);
                      setCopiedLink(true);
                      window.setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Quick Share Company Breakdown QR */}
            {companyPortalQr && (
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-4">
                <div className="bg-white p-2.5 rounded-xl border border-slate-200 shrink-0">
                  <img
                    src={companyPortalQr}
                    alt="Company breakdown reporting QR"
                    className="w-28 h-28 object-contain"
                  />
                </div>
                <div className="min-w-0 text-center sm:text-left">
                  <div className="text-sm font-bold text-slate-950 dark:text-white flex items-center justify-center sm:justify-start gap-1.5">
                    <QrCode className="w-4 h-4 text-teal-700" />
                    <span>{effectiveCompanyName} Breakdown QR</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Show this QR to site staff so they can scan and log a new breakdown directly into your company queue.
                  </p>
                </div>
              </section>
            )}
          </div>
        ) : (
          /* Jobs Split View: Mobile swaps list/detail, Desktop displays 2 columns side-by-side */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Job List (hidden on mobile when a job is open) */}
            <div
              className={`lg:col-span-5 space-y-3 ${
                selectedJob ? 'hidden lg:block' : 'block'
              }`}
            >
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {activeTab === 'my-jobs'
                    ? myActiveJobs.length > 0
                      ? `My Active Jobs (${myActiveJobs.length})`
                      : `All Active Company Jobs (${allActiveJobs.length})`
                    : activeTab === 'queue'
                    ? `All Active Breakdowns (${allActiveJobs.length})`
                    : `Completed Breakdowns (${completedJobs.length})`}
                </h2>
              </div>

              {activeTab === 'my-jobs' &&
                (myActiveJobs.length === 0 ? (
                  allActiveJobs.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        No active breakdown jobs right now
                      </p>
                      <p className="text-xs text-slate-500">
                        New breakdowns logged via QR or the CAFM portal will appear here automatically.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 rounded-2xl px-4 py-3 text-xs text-teal-900 dark:text-teal-200">
                        No jobs are assigned directly to <strong>{effectiveActorName}</strong> yet — showing all{' '}
                        <strong>{allActiveJobs.length}</strong> active company breakdown job{allActiveJobs.length === 1 ? '' : 's'} below so you can inspect, claim, or update any job.
                      </div>
                      <div className="space-y-2.5">
                        {allActiveJobs.map((j) =>
                          renderMobileJobRow(j, j.status === 'reported' && !j.assignedEngineerName)
                        )}
                      </div>
                    </div>
                  )
                ) : (
                  <div className="space-y-2.5">
                    {myActiveJobs.map((j) => renderMobileJobRow(j, false))}
                  </div>
                ))}

              {activeTab === 'queue' &&
                (allActiveJobs.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500">
                    No active or open breakdown jobs at the moment.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {unassignedQueue.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 px-1">
                          Unassigned Open Queue ({unassignedQueue.length})
                        </div>
                        {unassignedQueue.map((j) => renderMobileJobRow(j, true))}
                      </div>
                    )}
                    {teamAssignedActiveJobs.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                          Assigned &amp; Ongoing Team Jobs ({teamAssignedActiveJobs.length})
                        </div>
                        {teamAssignedActiveJobs.map((j) => renderMobileJobRow(j, false))}
                      </div>
                    )}
                  </div>
                ))}

              {activeTab === 'done' &&
                (completedJobs.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500">
                    Completed breakdown jobs will appear here.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {completedJobs.map((j) => renderMobileJobRow(j, false))}
                  </div>
                ))}
            </div>

            {/* Right Column: Selected Job Work Bench */}
            <div
              className={`lg:col-span-7 ${
                selectedJob ? 'block' : 'hidden lg:block'
              }`}
            >
              {selectedJob ? (
                renderJobDetailPane(selectedJob)
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-2">
                  <Wrench className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Select a breakdown job to start, pause, add notes, or complete
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Fixed Bottom Thumb Navigation Bar (Mobile / Tablet only, h-16) */}
      <nav
        aria-label="Engineer Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-4 px-1"
      >
        <button
          type="button"
          onClick={() => {
            setActiveTab('my-jobs');
            setSelectedJobId(null);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'my-jobs'
              ? 'text-teal-700 dark:text-teal-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <div className="relative">
            <UserCheck className="w-5 h-5" />
            {myActiveJobs.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-teal-700 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                {myActiveJobs.length}
              </span>
            )}
          </div>
          <span>My Jobs</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('queue');
            setSelectedJobId(null);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'queue'
              ? 'text-teal-700 dark:text-teal-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <div className="relative">
            <Inbox className="w-5 h-5" />
            {allActiveJobs.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-600 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                {allActiveJobs.length}
              </span>
            )}
          </div>
          <span>All Active</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('done');
            setSelectedJobId(null);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'done'
              ? 'text-teal-700 dark:text-teal-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>Done</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('save-app');
            setSelectedJobId(null);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'save-app'
              ? 'text-teal-700 dark:text-teal-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Smartphone className="w-5 h-5" />
          <span>Save App</span>
        </button>
      </nav>
    </div>
  );
};
