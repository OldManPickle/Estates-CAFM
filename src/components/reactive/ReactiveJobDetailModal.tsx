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
import { AssetItem, CompanyMemberRole, ManagedTeamMember } from '../../types';
import {
  EngineerActor,
  PAUSE_REASON_PRESETS,
  ReactiveBreakdownJob,
} from '../../types/reactiveJob';
import {
  computeElapsedWorkSeconds,
  doesJobBelongToEngineer,
  formatWorkDurationClock,
  formatWorkDurationShort,
} from '../../services/reactiveJobsService';
import { formatCompanyMemberRoleLabel, normalizeCompanyMemberRole } from '../../utils/userAuth';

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
  onComplete: (job: ReactiveBreakdownJob, summary: string) => Promise<void>;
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
  currentActor,
  isAdmin,
  canManageJobs,
  onAssign,
  onClaimAndStart,
  onStart,
  onPause,
  onResume,
  onAddNote,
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

  const statusTone =
    job.status === 'completed'
      ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800'
      : job.status === 'ongoing' && job.isPaused
      ? 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800'
      : job.status === 'ongoing'
      ? 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800'
      : 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700';

  const statusLabel =
    job.status === 'completed'
      ? 'Completed'
      : job.status === 'ongoing' && job.isPaused
      ? `Paused · ${job.pauseReason || 'Hold'}`
      : job.status === 'ongoing'
      ? 'Ongoing · Timer Active'
      : 'Reported';

  const urgencyColor =
    job.urgency === 'Emergency'
      ? 'text-rose-700 dark:text-rose-400'
      : job.urgency === 'Urgent'
      ? 'text-amber-700 dark:text-amber-400'
      : 'text-slate-600 dark:text-slate-400';

  const sortedNotes = [...(job.notes || [])].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reactive-job-detail-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2">
              <span
                id="reactive-job-detail-title"
                className="font-mono text-base font-bold text-slate-950 dark:text-white tabular-nums"
              >
                {job.referenceNumber}
              </span>
              <span className={`px-2 py-0.5 rounded-md border text-xs font-semibold ${statusTone}`}>
                {statusLabel}
              </span>
              <span className={`text-xs font-semibold ${urgencyColor}`}>
                {job.urgency}
              </span>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                {job.source === 'qr_portal' ? (
                  <>
                    <QrCode className="w-3.5 h-3.5" />
                    QR Breakdown
                  </>
                ) : (
                  'Manual Log'
                )}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="font-medium text-slate-700 dark:text-slate-200">{job.site}</span>
              <span>·</span>
              <span>{job.location}</span>
              <span>·</span>
              <span>{job.category}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center shrink-0 transition cursor-pointer"
            aria-label="Close job detail"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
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

          {/* Inline Complete Drawer */}
          {showCompletePanel && (
            <form
              onSubmit={handleCompleteSubmit}
              className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-3"
            >
              <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                Complete Breakdown Job (Final Time: {formatWorkDurationShort(elapsedSeconds)})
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
      </div>
    </div>
  );
};
