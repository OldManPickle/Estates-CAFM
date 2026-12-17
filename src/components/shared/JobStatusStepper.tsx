import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, RotateCcw, X, AlertCircle } from 'lucide-react';

export type JobStepperType = 'reactive' | 'ppm' | 'other';

/**
 * Pure UI presentation helper: derives the normalized stepper status string
 * from an existing CalloutRecord without altering any database status fields.
 */
export function getCalloutStepperStatus(callout: {
  status: string;
  isResolved?: boolean;
  contractorAttended?: boolean;
  partsRequired?: string;
  unresolvedReason?: string;
}): string {
  if (callout.status === 'closed') {
    return callout.isResolved === false ? 'closed_without_completion' : 'completed';
  }
  if (callout.status === 'ongoing') {
    return callout.partsRequired?.trim() || callout.unresolvedReason?.trim()
      ? 'parts_ordered'
      : 'in_progress';
  }
  if (callout.status === 'active') {
    return callout.contractorAttended ? 'in_progress' : 'reported';
  }
  return callout.status;
}

/**
 * Pure UI presentation helper: checks whether an open reactive job has exceeded
 * its SLA response window (Emergency: 1h, Urgent: 4h, Routine: 72h).
 */
export function isReactiveJobSlaOverdue(job: {
  status: string;
  urgency?: string;
  createdAt?: string;
}): boolean {
  if (!job.createdAt) return false;
  const norm = normalizeStatus(job.status);
  if (isCompletedStatus(norm) || isCancelledStatus(norm)) return false;
  const createdMs = Date.parse(job.createdAt);
  if (Number.isNaN(createdMs)) return false;
  const hoursElapsed = (Date.now() - createdMs) / (1000 * 60 * 60);
  if (job.urgency === 'Emergency') return hoursElapsed > 1;
  if (job.urgency === 'Urgent') return hoursElapsed > 4;
  return hoursElapsed > 72;
}

export type JobStepperTone = 'blue' | 'amber' | 'red' | 'emerald';

export interface JobStepperStage {
  /** Display label rendered beneath the node and in compact status text */
  label: string;
  /** Optional canonical status key matched against `status` (defaults to normalized `label`) */
  key?: string;
  /** Optional raw status aliases that map to this stage */
  statuses?: string[];
  /** Optional active node/text color override when this stage is current */
  tone?: JobStepperTone;
  /** Marks this stage as a completed terminal state (defaults to true for the final stage when matched) */
  isCompleted?: boolean;
}

/** Accepts either plain display labels or structured stage definitions */
export type JobStepperStageInput = string | JobStepperStage;

/** Shared canonical 4-stage workflow for Personal / My Jobs */
export const PERSONAL_JOB_STAGES: readonly JobStepperStage[] = [
  { label: 'Aware', key: 'aware', statuses: ['aware', 'todo', 'open'] },
  { label: 'Started', key: 'started', statuses: ['started'] },
  { label: 'Ongoing', key: 'ongoing', statuses: ['ongoing', 'in_progress'], tone: 'amber' },
  { label: 'Completed', key: 'completed', statuses: ['completed', 'done'], tone: 'emerald', isCompleted: true },
];

export interface JobStatusStepperProps {
  /** Raw status value from any job/callout/PPM/personal-job model */
  status: string;
  /** Workflow family controlling the default stepper stages (ignored when custom `stages` is provided) */
  jobType?: JobStepperType;
  /** Optional custom ordered workflow stages for domain-specific flows (plain labels or stage objects) */
  stages?: readonly JobStepperStageInput[];
  /** Highlights active step in red and surfaces Overdue text when not yet completed */
  isOverdue?: boolean;
  /** Compact mode for list/feed cards & table rows; full labeled stepper when false */
  compact?: boolean;
  /** Optional short contextual detail (e.g. pause reason) shown on full/hover views */
  statusHint?: string;
  /** Optional layout classes for alignment inside cards or detail drawers */
  className?: string;
  /** Enables tapping a step node directly to update status (default false; keep false on public/self-service portals) */
  interactive?: boolean;
  /** Callback invoked with the new mapped status string when a user taps a step */
  onStatusChange?: (newStatus: string) => void | Promise<void>;
  /** Disables step interaction when locked, saving, or unauthorized */
  disabled?: boolean;
  /** Optional short job identifier shown in confirmation & Undo toast (e.g. "Job #BRK-3104") */
  jobLabel?: string;
  /** When true (default for interactive), prompts inline confirmation before marking a job Completed */
  confirmComplete?: boolean;
  /** Optional handler invoked when tapping the Completed step to open an existing completion prompt/checklist instead of immediate completion */
  onCompleteRequest?: () => void;
  /** Optional list of canonical step values or normalized labels that cannot be tapped in the current context */
  disabledSteps?: readonly string[];
  /** Whether to show the 4.5-second Undo confirmation toast after status updates (default true when interactive) */
  showToast?: boolean;
}

type ActiveTone = JobStepperTone;

interface NormalizedCustomStage {
  label: string;
  normalizedLabel: string;
  canonicalValue: string;
  matchTokens: string[];
  tone?: ActiveTone;
  isCompleted?: boolean;
}

interface ResolvedStepperState {
  isCancelledOrNeutral: boolean;
  neutralLabel: string;
  steps: string[];
  /** Canonical mapped status string emitted when each step is tapped */
  stepValues: string[];
  /** 0-based index of the completion terminal step, if any */
  completedStepIndex: number | null;
  /** 0-based index of the current active step (equals steps.length - 1 when completed) */
  activeIndex: number;
  isAllCompleted: boolean;
  activeTone: ActiveTone;
  currentLabel: string;
}

const REACTIVE_STEPS = ['Reported', 'In Progress', 'Parts / On Hold', 'Completed'];
const REACTIVE_STEP_VALUES = ['reported', 'in_progress', 'on_hold', 'completed'];

const PPM_STEPS = ['Scheduled', 'In Progress', 'Completed'];
const PPM_STEP_VALUES = ['scheduled', 'in_progress', 'completed'];

const OTHER_STEPS_3 = ['To Do', 'In Progress', 'Completed'];
const OTHER_STEP_VALUES_3 = ['todo', 'in_progress', 'completed'];

const OTHER_STEPS_4 = ['Open', 'In Progress', 'Parts / On Hold', 'Completed'];
const OTHER_STEP_VALUES_4 = ['open', 'in_progress', 'on_hold', 'completed'];

function normalizeStatus(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s/-]+/g, '_');
}

function isCancelledStatus(norm: string): boolean {
  return (
    norm === 'cancelled' ||
    norm === 'canceled' ||
    norm === 'closed_without_completion' ||
    norm === 'closed_no_action' ||
    norm === 'closed_unresolved' ||
    norm === 'rejected' ||
    norm === 'void' ||
    norm === 'aborted' ||
    norm === 'dismissed' ||
    norm === 'not_required' ||
    norm === 'decommissioned' ||
    norm === 'inactive' ||
    norm.includes('cancel')
  );
}

function formatNeutralLabel(raw: string, norm: string): string {
  if (norm.includes('cancel')) return 'Cancelled';
  if (norm === 'closed_without_completion' || norm === 'closed_no_action' || norm === 'closed_unresolved') {
    return 'Closed · No Action';
  }
  if (norm === 'rejected') return 'Rejected';
  if (norm === 'void' || norm === 'not_required') return 'Not Required';
  if (norm === 'aborted' || norm === 'dismissed') return 'Dismissed';
  const cleaned = (raw || 'Closed').replace(/[_-]+/g, ' ').trim();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function isCompletedStatus(norm: string): boolean {
  return (
    norm === 'completed' ||
    norm === 'complete' ||
    norm === 'done' ||
    norm === 'closed' ||
    norm === 'resolved' ||
    norm === 'signed_off' ||
    norm === 'finished'
  );
}

function isHoldOrPartsStatus(norm: string): boolean {
  return (
    norm === 'paused' ||
    norm === 'on_hold' ||
    norm === 'hold' ||
    norm === 'parts' ||
    norm === 'parts_ordered' ||
    norm === 'parts_pending' ||
    norm === 'awaiting_parts' ||
    norm === 'awaiting_access' ||
    norm === 'awaiting_specialist' ||
    norm.includes('hold') ||
    norm.includes('part') ||
    norm.includes('pause')
  );
}

function isInProgressStatus(norm: string): boolean {
  return (
    norm === 'in_progress' ||
    norm === 'ongoing' ||
    norm === 'started' ||
    norm === 'attending' ||
    norm === 'attended' ||
    norm === 'working' ||
    norm === 'under_repair' ||
    norm === 'inspection' ||
    norm === 'dispatched'
  );
}

function normalizeCustomStages(
  stages: readonly JobStepperStageInput[]
): NormalizedCustomStage[] {
  const result: NormalizedCustomStage[] = [];
  for (const item of stages) {
    if (typeof item === 'string') {
      const label = item.trim();
      if (!label) continue;
      const normalizedLabel = normalizeStatus(label);
      result.push({
        label,
        normalizedLabel,
        canonicalValue: normalizedLabel || label,
        matchTokens: normalizedLabel ? [normalizedLabel] : [],
      });
    } else if (item && typeof item.label === 'string') {
      const label = item.label.trim();
      if (!label) continue;
      const normalizedLabel = normalizeStatus(label);
      const tokenSet = new Set<string>();
      if (normalizedLabel) tokenSet.add(normalizedLabel);
      if (item.key) {
        const normKey = normalizeStatus(item.key);
        if (normKey) tokenSet.add(normKey);
      }
      if (Array.isArray(item.statuses)) {
        for (const alias of item.statuses) {
          const normAlias = normalizeStatus(alias);
          if (normAlias) tokenSet.add(normAlias);
        }
      }
      const canonicalValue =
        (item.key && item.key.trim()) ||
        (Array.isArray(item.statuses) && item.statuses[0]?.trim()) ||
        normalizedLabel ||
        label;
      result.push({
        label,
        normalizedLabel,
        canonicalValue,
        matchTokens: Array.from(tokenSet),
        tone: item.tone,
        isCompleted: item.isCompleted,
      });
    }
  }
  return result;
}

function resolveCustomStagesState(
  status: string,
  norm: string,
  customStages: NormalizedCustomStage[],
  isOverdue: boolean
): ResolvedStepperState {
  // 1. Exact match against stage key, label, or status aliases (checked before cancelled fallback
  // so domain workflows can explicitly define stages like "Closed" or "Inactive" if desired).
  let matchedIndex = customStages.findIndex((stage) => stage.matchTokens.includes(norm));
  let matchedExplicitly = matchedIndex !== -1;

  // 2. If not explicitly matched to a custom stage and status represents cancellation/no-action, show neutral badge
  if (!matchedExplicitly && isCancelledStatus(norm)) {
    const neutralLabel = formatNeutralLabel(status, norm);
    return {
      isCancelledOrNeutral: true,
      neutralLabel,
      steps: [],
      stepValues: [],
      completedStepIndex: null,
      activeIndex: 0,
      isAllCompleted: false,
      activeTone: 'blue',
      currentLabel: neutralLabel,
    };
  }

  // 3. Partial token match fallback for non-empty statuses (e.g. "awaiting_parts" -> "Parts")
  if (!matchedExplicitly && norm.length >= 3) {
    const partialIdx = customStages.findIndex((stage) =>
      stage.matchTokens.some(
        (token) => token.length >= 3 && (norm.includes(token) || token.includes(norm))
      )
    );
    if (partialIdx !== -1) {
      matchedIndex = partialIdx;
      matchedExplicitly = true;
    }
  }

  const completedByStatus = isCompletedStatus(norm);
  const holdByStatus = !completedByStatus && isHoldOrPartsStatus(norm);
  const inProgressByStatus = !completedByStatus && !holdByStatus && isInProgressStatus(norm);

  // 4. Semantic fallback when raw status isn't directly named in custom stages
  if (matchedIndex === -1) {
    if (completedByStatus) {
      const explicitCompletedIdx = customStages.findIndex((s) => s.isCompleted === true);
      matchedIndex = explicitCompletedIdx !== -1 ? explicitCompletedIdx : customStages.length - 1;
    } else if (holdByStatus) {
      const holdStageIdx = customStages.findIndex((s) =>
        s.matchTokens.some((t) => isHoldOrPartsStatus(t))
      );
      matchedIndex =
        holdStageIdx !== -1
          ? holdStageIdx
          : customStages.length >= 3
          ? customStages.length - 2
          : customStages.length > 1
          ? 1
          : 0;
    } else if (inProgressByStatus) {
      const progressStageIdx = customStages.findIndex((s) =>
        s.matchTokens.some((t) => isInProgressStatus(t))
      );
      matchedIndex = progressStageIdx !== -1 ? progressStageIdx : customStages.length > 1 ? 1 : 0;
    } else {
      matchedIndex = 0;
    }
  }

  const activeStage = customStages[matchedIndex];
  const isFinalStage = matchedIndex === customStages.length - 1;
  const isAllCompleted =
    activeStage.isCompleted === true
      ? true
      : activeStage.isCompleted === false
      ? false
      : customStages.length > 1
      ? isFinalStage && (matchedExplicitly || completedByStatus)
      : completedByStatus;

  const explicitCompletedIdx = customStages.findIndex((s) => s.isCompleted === true);
  const lastStage = customStages[customStages.length - 1];
  const completedStepIndex =
    explicitCompletedIdx !== -1
      ? explicitCompletedIdx
      : customStages.length > 1 && lastStage.isCompleted !== false
      ? customStages.length - 1
      : null;

  const effectiveOverdue = !isAllCompleted && (isOverdue || norm === 'overdue');
  const stageIsHold =
    holdByStatus ||
    activeStage.matchTokens.some((t) => isHoldOrPartsStatus(t));

  let activeTone: ActiveTone;
  if (isAllCompleted) {
    activeTone = activeStage.tone ?? 'emerald';
  } else if (effectiveOverdue) {
    activeTone = 'red';
  } else if (activeStage.tone) {
    activeTone = activeStage.tone;
  } else if (stageIsHold) {
    activeTone = 'amber';
  } else {
    activeTone = 'blue';
  }

  const currentLabel =
    effectiveOverdue && !activeStage.normalizedLabel.includes('overdue')
      ? `Overdue · ${activeStage.label}`
      : activeStage.label;

  return {
    isCancelledOrNeutral: false,
    neutralLabel: '',
    steps: customStages.map((s) => s.label),
    stepValues: customStages.map((s) => s.canonicalValue),
    completedStepIndex,
    activeIndex: matchedIndex,
    isAllCompleted,
    activeTone,
    currentLabel,
  };
}

export function resolveJobStepperState(
  status: string,
  jobType: JobStepperType = 'other',
  isOverdue: boolean = false,
  stages?: readonly JobStepperStageInput[]
): ResolvedStepperState {
  const norm = normalizeStatus(status);

  if (stages && stages.length > 0) {
    const normalizedCustom = normalizeCustomStages(stages);
    if (normalizedCustom.length > 0) {
      return resolveCustomStagesState(status, norm, normalizedCustom, isOverdue);
    }
  }

  if (isCancelledStatus(norm)) {
    return {
      isCancelledOrNeutral: true,
      neutralLabel: formatNeutralLabel(status, norm),
      steps: [],
      stepValues: [],
      completedStepIndex: null,
      activeIndex: 0,
      isAllCompleted: false,
      activeTone: 'blue',
      currentLabel: formatNeutralLabel(status, norm),
    };
  }

  const completed = isCompletedStatus(norm);
  const onHold = !completed && isHoldOrPartsStatus(norm);
  const inProgress = !completed && !onHold && isInProgressStatus(norm);
  const effectiveOverdue = !completed && (isOverdue || norm === 'overdue');

  if (jobType === 'reactive') {
    if (completed) {
      return {
        isCancelledOrNeutral: false,
        neutralLabel: '',
        steps: REACTIVE_STEPS,
        stepValues: REACTIVE_STEP_VALUES,
        completedStepIndex: 3,
        activeIndex: 3,
        isAllCompleted: true,
        activeTone: 'emerald',
        currentLabel: 'Completed',
      };
    }
    if (onHold) {
      return {
        isCancelledOrNeutral: false,
        neutralLabel: '',
        steps: REACTIVE_STEPS,
        stepValues: REACTIVE_STEP_VALUES,
        completedStepIndex: 3,
        activeIndex: 2,
        isAllCompleted: false,
        activeTone: effectiveOverdue ? 'red' : 'amber',
        currentLabel: effectiveOverdue ? 'Overdue · On Hold' : 'Parts / On Hold',
      };
    }
    if (inProgress) {
      return {
        isCancelledOrNeutral: false,
        neutralLabel: '',
        steps: REACTIVE_STEPS,
        stepValues: REACTIVE_STEP_VALUES,
        completedStepIndex: 3,
        activeIndex: 1,
        isAllCompleted: false,
        activeTone: effectiveOverdue ? 'red' : 'blue',
        currentLabel: effectiveOverdue ? 'Overdue · In Progress' : 'In Progress',
      };
    }
    return {
      isCancelledOrNeutral: false,
      neutralLabel: '',
      steps: REACTIVE_STEPS,
      stepValues: REACTIVE_STEP_VALUES,
      completedStepIndex: 3,
      activeIndex: 0,
      isAllCompleted: false,
      activeTone: effectiveOverdue ? 'red' : 'blue',
      currentLabel: effectiveOverdue ? 'Overdue · Reported' : 'Reported',
    };
  }

  if (jobType === 'ppm') {
    if (completed) {
      return {
        isCancelledOrNeutral: false,
        neutralLabel: '',
        steps: PPM_STEPS,
        stepValues: PPM_STEP_VALUES,
        completedStepIndex: 2,
        activeIndex: 2,
        isAllCompleted: true,
        activeTone: 'emerald',
        currentLabel: 'Completed',
      };
    }
    if (inProgress || onHold) {
      return {
        isCancelledOrNeutral: false,
        neutralLabel: '',
        steps: PPM_STEPS,
        stepValues: PPM_STEP_VALUES,
        completedStepIndex: 2,
        activeIndex: 1,
        isAllCompleted: false,
        activeTone: effectiveOverdue ? 'red' : onHold ? 'amber' : 'blue',
        currentLabel: effectiveOverdue
          ? 'Overdue'
          : onHold
          ? 'On Hold'
          : 'In Progress',
      };
    }
    return {
      isCancelledOrNeutral: false,
      neutralLabel: '',
      steps: PPM_STEPS,
      stepValues: PPM_STEP_VALUES,
      completedStepIndex: 2,
      activeIndex: 0,
      isAllCompleted: false,
      activeTone: effectiveOverdue ? 'red' : 'blue',
      currentLabel: effectiveOverdue ? 'Overdue' : 'Scheduled',
    };
  }

  // Fallback / Other jobs (e.g. My Jobs / Personal Jobs / general tasks)
  if (onHold) {
    return {
      isCancelledOrNeutral: false,
      neutralLabel: '',
      steps: OTHER_STEPS_4,
      stepValues: OTHER_STEP_VALUES_4,
      completedStepIndex: 3,
      activeIndex: 2,
      isAllCompleted: false,
      activeTone: effectiveOverdue ? 'red' : 'amber',
      currentLabel: effectiveOverdue ? 'Overdue · On Hold' : 'Parts / On Hold',
    };
  }

  if (completed) {
    return {
      isCancelledOrNeutral: false,
      neutralLabel: '',
      steps: OTHER_STEPS_3,
      stepValues: OTHER_STEP_VALUES_3,
      completedStepIndex: 2,
      activeIndex: 2,
      isAllCompleted: true,
      activeTone: 'emerald',
      currentLabel: 'Completed',
    };
  }

  if (inProgress) {
    return {
      isCancelledOrNeutral: false,
      neutralLabel: '',
      steps: OTHER_STEPS_3,
      stepValues: OTHER_STEP_VALUES_3,
      completedStepIndex: 2,
      activeIndex: 1,
      isAllCompleted: false,
      activeTone: effectiveOverdue ? 'red' : 'blue',
      currentLabel: effectiveOverdue ? 'Overdue · In Progress' : 'In Progress',
    };
  }

  return {
    isCancelledOrNeutral: false,
    neutralLabel: '',
    steps: OTHER_STEPS_3,
    stepValues: OTHER_STEP_VALUES_3,
    completedStepIndex: 2,
    activeIndex: 0,
    isAllCompleted: false,
    activeTone: effectiveOverdue ? 'red' : 'blue',
    currentLabel: effectiveOverdue ? 'Overdue' : 'To Do',
  };
}

// =============================================================================
// Lightweight Global Status Toast with 4.5-Second Undo Support
// Survives card column moves & queue advances when a stepper unmounts after tap
// =============================================================================

interface JobStatusToastEntry {
  id: number;
  message: string;
  variant: 'success' | 'error';
  onUndo?: () => void | Promise<void>;
}

const TOAST_DURATION_MS = 4500;
const ERROR_TOAST_DURATION_MS = 4000;

let toastIdCounter = 0;
let activeToastEntry: JobStatusToastEntry | null = null;
let toastDismissTimer: number | null = null;
let mountedHostCount = 0;
const toastListeners = new Set<(entry: JobStatusToastEntry | null) => void>();

function notifyToastListeners() {
  for (const listener of toastListeners) {
    listener(activeToastEntry);
  }
}

export function dismissJobStatusToast(): void {
  if (toastDismissTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(toastDismissTimer);
    toastDismissTimer = null;
  }
  activeToastEntry = null;
  notifyToastListeners();
}

export function showJobStatusToast(params: {
  message: string;
  variant?: 'success' | 'error';
  onUndo?: () => void | Promise<void>;
  durationMs?: number;
}): void {
  if (toastDismissTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(toastDismissTimer);
    toastDismissTimer = null;
  }
  toastIdCounter += 1;
  const variant = params.variant ?? 'success';
  activeToastEntry = {
    id: toastIdCounter,
    message: params.message,
    variant,
    onUndo: params.onUndo,
  };
  notifyToastListeners();

  const duration =
    params.durationMs ?? (variant === 'error' ? ERROR_TOAST_DURATION_MS : TOAST_DURATION_MS);
  if (typeof window !== 'undefined') {
    const currentId = activeToastEntry.id;
    toastDismissTimer = window.setTimeout(() => {
      if (activeToastEntry?.id === currentId) {
        activeToastEntry = null;
        toastDismissTimer = null;
        notifyToastListeners();
      }
    }, duration);
  }
}

const JobStatusToastBar: React.FC<{
  entry: JobStatusToastEntry;
  onDismiss: () => void;
}> = ({ entry, onDismiss }) => {
  const [isUndoing, setIsUndoing] = useState(false);

  const handleUndoClick = async () => {
    if (!entry.onUndo || isUndoing) return;
    setIsUndoing(true);
    try {
      await entry.onUndo();
    } finally {
      setIsUndoing(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-[75] w-[calc(100%-2rem)] max-w-md pointer-events-auto"
    >
      <div
        className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl shadow-lg border backdrop-blur-xs transition-all duration-150 ${
          entry.variant === 'error'
            ? 'bg-rose-950 text-rose-50 border-rose-800'
            : 'bg-slate-900 dark:bg-slate-800 text-white border-slate-700/80'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {entry.variant === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
          ) : (
            <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
            </span>
          )}
          <span className="text-xs sm:text-[13px] font-medium leading-snug truncate">
            {entry.message}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {entry.onUndo && (
            <button
              type="button"
              disabled={isUndoing}
              onClick={() => void handleUndoClick()}
              className="min-h-[36px] px-3 rounded-lg bg-white/12 hover:bg-white/20 text-blue-300 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isUndoing ? 'Undoing…' : 'Undo'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="min-h-[36px] min-w-[36px] rounded-lg text-slate-400 hover:text-white hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * Mount once at the root of the app (and standalone Engineer Mobile view) so
 * 4.5-second status-change Undo toasts remain alive even when a card moves
 * columns or advances in a queue.
 */
export const JobStatusToastHost: React.FC = () => {
  const [entry, setEntry] = useState<JobStatusToastEntry | null>(activeToastEntry);

  useEffect(() => {
    mountedHostCount += 1;
    toastListeners.add(setEntry);
    setEntry(activeToastEntry);
    return () => {
      mountedHostCount = Math.max(0, mountedHostCount - 1);
      toastListeners.delete(setEntry);
    };
  }, []);

  if (!entry || typeof document === 'undefined') return null;

  return createPortal(
    <JobStatusToastBar entry={entry} onDismiss={dismissJobStatusToast} />,
    document.body
  );
};

// =============================================================================
// Visual Tone Maps
// =============================================================================

const ACTIVE_DOT_CLASSES: Record<ActiveTone, string> = {
  blue: 'bg-blue-600 dark:bg-blue-500 ring-4 ring-blue-100 dark:ring-blue-950/90',
  amber: 'bg-amber-500 dark:bg-amber-400 ring-4 ring-amber-100 dark:ring-amber-950/90',
  red: 'bg-red-600 dark:bg-red-500 ring-4 ring-red-100 dark:ring-red-950/90',
  emerald: 'bg-emerald-600 dark:bg-emerald-500 ring-4 ring-emerald-100 dark:ring-emerald-950/80',
};

const ACTIVE_TEXT_CLASSES: Record<ActiveTone, string> = {
  blue: 'text-blue-700 dark:text-blue-400',
  amber: 'text-amber-700 dark:text-amber-400',
  red: 'text-red-700 dark:text-red-400',
  emerald: 'text-emerald-700 dark:text-emerald-400',
};

export const JobStatusStepper: React.FC<JobStatusStepperProps> = React.memo(
  ({
    status,
    jobType = 'other',
    stages,
    isOverdue = false,
    compact = false,
    statusHint,
    className = '',
    interactive = false,
    onStatusChange,
    disabled = false,
    jobLabel,
    confirmComplete = true,
    onCompleteRequest,
    disabledSteps,
    showToast = true,
  }: JobStatusStepperProps) => {
    const [optimisticStatus, setOptimisticStatus] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [pendingConfirmStep, setPendingConfirmStep] = useState<{
      value: string;
      label: string;
    } | null>(null);
    const [fallbackToast, setFallbackToast] = useState<JobStatusToastEntry | null>(null);

    const prevExternalStatusRef = useRef(status);

    // Sync optimistic override whenever parent status updates
    useEffect(() => {
      if (prevExternalStatusRef.current !== status) {
        prevExternalStatusRef.current = status;
        setOptimisticStatus(null);
        setPendingConfirmStep(null);
      }
    }, [status]);

    // Subscribe to toast locally ONLY if no global JobStatusToastHost is mounted
    useEffect(() => {
      if (!interactive || !showToast) return;
      const syncFallback = (entry: JobStatusToastEntry | null) => {
        setFallbackToast(mountedHostCount === 0 ? entry : null);
      };
      toastListeners.add(syncFallback);
      return () => {
        toastListeners.delete(syncFallback);
      };
    }, [interactive, showToast]);

    // Cancel inline completion guardrail on Escape
    useEffect(() => {
      if (!pendingConfirmStep) return;
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          setPendingConfirmStep(null);
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, [pendingConfirmStep]);

    const effectiveStatus = optimisticStatus ?? status;
    const resolved = resolveJobStepperState(effectiveStatus, jobType, isOverdue, stages);

    const normalizedDisabledSteps = React.useMemo(() => {
      if (!disabledSteps || disabledSteps.length === 0) return null;
      return new Set(disabledSteps.map((s) => normalizeStatus(s)));
    }, [disabledSteps]);

    const canInteract =
      Boolean(interactive) &&
      !disabled &&
      !isSaving &&
      !resolved.isCancelledOrNeutral &&
      Boolean(onStatusChange || onCompleteRequest);

    const commitStatusChange = useCallback(
      async (
        targetValue: string,
        targetLabel: string,
        previousStatus: string,
        previousLabel: string,
        allowUndo: boolean
      ) => {
        if (!onStatusChange) return;
        setPendingConfirmStep(null);
        setOptimisticStatus(targetValue);
        setIsSaving(true);

        const subject = jobLabel?.trim() || 'Job';

        try {
          await Promise.resolve(onStatusChange(targetValue));
          if (showToast) {
            showJobStatusToast({
              message: `${subject} updated to ${targetLabel}`,
              variant: 'success',
              onUndo: allowUndo
                ? async () => {
                    try {
                      await Promise.resolve(onStatusChange(previousStatus));
                      showJobStatusToast({
                        message: `${subject} reverted to ${previousLabel}`,
                        variant: 'success',
                        durationMs: 2600,
                      });
                    } catch {
                      showJobStatusToast({
                        message: `Could not revert ${subject}`,
                        variant: 'error',
                      });
                    }
                  }
                : undefined,
            });
          }
        } catch {
          // Roll back optimistic state on persistence error
          setOptimisticStatus(null);
          if (showToast) {
            showJobStatusToast({
              message: `Could not update ${subject} — reverted`,
              variant: 'error',
            });
          }
        } finally {
          setIsSaving(false);
        }
      },
      [onStatusChange, jobLabel, showToast]
    );

    const handleStepClick = useCallback(
      (
        e: React.MouseEvent,
        idx: number,
        stepValue: string,
        stepLabel: string
      ) => {
        e.stopPropagation();
        if (!canInteract || idx === resolved.activeIndex) return;

        const isCompletionStep =
          resolved.completedStepIndex !== null && idx === resolved.completedStepIndex;

        if (isCompletionStep) {
          if (onCompleteRequest) {
            setPendingConfirmStep(null);
            onCompleteRequest();
            return;
          }
          if (confirmComplete) {
            setPendingConfirmStep({ value: stepValue, label: stepLabel });
            return;
          }
        }

        if (!onStatusChange) return;
        const previousStepValue = resolved.stepValues[resolved.activeIndex] || effectiveStatus;
        const previousStepLabel = resolved.steps[resolved.activeIndex] || resolved.currentLabel;
        void commitStatusChange(
          stepValue,
          stepLabel,
          previousStepValue,
          previousStepLabel,
          true
        );
      },
      [
        canInteract,
        resolved.activeIndex,
        resolved.completedStepIndex,
        resolved.stepValues,
        resolved.steps,
        resolved.currentLabel,
        onCompleteRequest,
        confirmComplete,
        onStatusChange,
        effectiveStatus,
        commitStatusChange,
      ]
    );

    const isStepNodeDisabled = (idx: number, stepValue: string, stepLabel: string): boolean => {
      if (!canInteract) return true;
      const isCompletionStep =
        resolved.completedStepIndex !== null && idx === resolved.completedStepIndex;
      if (!onStatusChange && !(isCompletionStep && onCompleteRequest)) return true;
      if (!normalizedDisabledSteps) return false;
      return (
        normalizedDisabledSteps.has(normalizeStatus(stepValue)) ||
        normalizedDisabledSteps.has(normalizeStatus(stepLabel))
      );
    };

    // Neutral muted badge for Cancelled / Closed without completion (never interactive)
    if (resolved.isCancelledOrNeutral) {
      return (
        <div
          role="status"
          aria-label={`Job status: ${resolved.neutralLabel}`}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium whitespace-nowrap ${className}`}
        >
          <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" aria-hidden="true" />
          <span>{resolved.neutralLabel}</span>
        </div>
      );
    }

    const { steps, stepValues, activeIndex, isAllCompleted, activeTone, currentLabel } = resolved;
    const ariaSummary = `Job status: ${currentLabel}${statusHint ? ` (${statusHint})` : ''}, step ${
      activeIndex + 1
    } of ${steps.length}`;
    const compactConnectorWidth = steps.length > 4 ? 'w-3 sm:w-4' : 'w-5 sm:w-6';

    const renderFallbackToastPortal = () => {
      if (!fallbackToast || typeof document === 'undefined') return null;
      return createPortal(
        <JobStatusToastBar entry={fallbackToast} onDismiss={dismissJobStatusToast} />,
        document.body
      );
    };

    const renderInlineCompleteConfirm = () => {
      if (!pendingConfirmStep) return null;
      const previousStepValue = stepValues[activeIndex] || effectiveStatus;
      const previousStepLabel = steps[activeIndex] || currentLabel;

      return (
        <div
          role="alertdialog"
          aria-label={`Confirm marking ${jobLabel || 'job'} complete`}
          onClick={(e) => e.stopPropagation()}
          className="mt-2.5 px-3 py-2 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 flex flex-wrap items-center justify-between gap-2"
        >
          <span className="text-xs font-medium text-emerald-950 dark:text-emerald-100">
            Mark {jobLabel ? <strong className="font-semibold">{jobLabel}</strong> : 'this job'} as{' '}
            <strong className="font-semibold">{pendingConfirmStep.label}</strong>?
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPendingConfirmStep(null);
              }}
              className="min-h-[36px] px-3 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void commitStatusChange(
                  pendingConfirmStep.value,
                  pendingConfirmStep.label,
                  previousStepValue,
                  previousStepLabel,
                  true
                );
              }}
              className="min-h-[36px] px-3.5 rounded-md text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              <span>Confirm Complete</span>
            </button>
          </div>
        </div>
      );
    };

    // Compact horizontal track for feed cards, kanban cards, and table rows
    if (compact) {
      return (
        <>
          <div
            role="group"
            aria-label={ariaSummary}
            title={statusHint ? `${currentLabel} — ${statusHint}` : currentLabel}
            className={`inline-flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 min-w-0 ${
              disabled ? 'opacity-65' : ''
            } ${className}`}
          >
            {/* Connected circular nodes + 2px line */}
            <div className="flex items-center shrink-0 py-1">
              {steps.map((stepLabel, idx) => {
                const stepValue = stepValues[idx] ?? normalizeStatus(stepLabel);
                const isCompletedNode = isAllCompleted ? idx < steps.length - 1 : idx < activeIndex;
                const isCurrentNode = idx === activeIndex;
                const isLineCompleted = isAllCompleted ? true : idx < activeIndex;
                const stepDisabled = isStepNodeDisabled(idx, stepValue, stepLabel);
                const isClickableNode = interactive && !stepDisabled && !isCurrentNode;

                const dotClass = `w-2.5 h-2.5 rounded-full shrink-0 transition-transform duration-150 ${
                  isCurrentNode
                    ? ACTIVE_DOT_CLASSES[activeTone]
                    : isCompletedNode
                    ? 'bg-emerald-500 dark:bg-emerald-400'
                    : 'bg-white dark:bg-slate-900 border-[1.5px] border-slate-300 dark:border-slate-600'
                }`;

                return (
                  <React.Fragment key={`${idx}-${stepLabel}`}>
                    {interactive ? (
                      <button
                        type="button"
                        disabled={stepDisabled}
                        aria-current={isCurrentNode ? 'step' : undefined}
                        aria-label={
                          isCurrentNode ? `${stepLabel} (current status)` : `Mark as ${stepLabel}`
                        }
                        title={
                          isCurrentNode
                            ? `${stepLabel} (Current)`
                            : stepDisabled
                            ? stepLabel
                            : `Mark as ${stepLabel}`
                        }
                        onClick={(e) => handleStepClick(e, idx, stepValue, stepLabel)}
                        className={`group/step -mx-1.5 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                          isClickableNode
                            ? 'cursor-pointer'
                            : isCurrentNode
                            ? 'cursor-default'
                            : 'cursor-not-allowed opacity-55'
                        }`}
                      >
                        <span
                          className={`${dotClass} ${
                            isClickableNode
                              ? 'group-hover/step:scale-125 group-hover/step:ring-4 group-hover/step:ring-blue-100 dark:group-hover/step:ring-blue-950/90 group-focus-visible/step:scale-125'
                              : ''
                          }`}
                        />
                      </button>
                    ) : (
                      <span title={stepLabel} className={dotClass} />
                    )}
                    {idx < steps.length - 1 && (
                      <span
                        aria-hidden="true"
                        className={`h-[2px] ${compactConnectorWidth} transition-colors ${
                          isLineCompleted
                            ? 'bg-emerald-500 dark:bg-emerald-400'
                            : 'bg-slate-200 dark:bg-slate-700'
                        }`}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Current status text right beside (desktop) or beneath (narrow mobile) */}
            <span
              className={`text-[11px] font-semibold leading-none whitespace-nowrap truncate ${ACTIVE_TEXT_CLASSES[activeTone]}`}
            >
              {currentLabel}
              {statusHint ? (
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  {' '}· {statusHint}
                </span>
              ) : null}
            </span>
          </div>
          {renderInlineCompleteConfirm()}
          {renderFallbackToastPortal()}
        </>
      );
    }

    // Full labeled horizontal stepper for Detail Modals, Drawers, Cards, and Workspaces
    return (
      <div
        role="group"
        aria-label={ariaSummary}
        className={`w-full ${disabled ? 'opacity-70' : ''} ${className}`}
      >
        <div className="flex items-start w-full">
          {steps.map((stepLabel, idx) => {
            const stepValue = stepValues[idx] ?? normalizeStatus(stepLabel);
            const isCompletedNode = isAllCompleted ? idx < steps.length - 1 : idx < activeIndex;
            const isCurrentNode = idx === activeIndex;
            const isFirst = idx === 0;
            const isLast = idx === steps.length - 1;
            const leftLineFilled = isAllCompleted ? true : idx <= activeIndex;
            const rightLineFilled = isAllCompleted ? true : idx < activeIndex;
            const stepDisabled = isStepNodeDisabled(idx, stepValue, stepLabel);
            const isClickableStep = interactive && !stepDisabled && !isCurrentNode;
            const isCompletionStep =
              resolved.completedStepIndex !== null && idx === resolved.completedStepIndex;

            const displayLabel =
              isCurrentNode && activeTone === 'red' && !normalizeStatus(stepLabel).includes('overdue')
                ? `${stepLabel} · Overdue`
                : stepLabel;

            const hoverRingClass = isCompletionStep
              ? 'group-hover/step:ring-4 group-hover/step:ring-emerald-100 dark:group-hover/step:ring-emerald-950/90 group-hover/step:border-emerald-500'
              : isHoldOrPartsStatus(normalizeStatus(stepValue))
              ? 'group-hover/step:ring-4 group-hover/step:ring-amber-100 dark:group-hover/step:ring-amber-950/90 group-hover/step:border-amber-500'
              : 'group-hover/step:ring-4 group-hover/step:ring-blue-100 dark:group-hover/step:ring-blue-950/90 group-hover/step:border-blue-500';

            const dotElement = (
              <span
                aria-current={!interactive && isCurrentNode ? 'step' : undefined}
                className={`w-3 h-3 rounded-full shrink-0 z-10 transition-transform duration-150 ${
                  isCurrentNode
                    ? ACTIVE_DOT_CLASSES[activeTone]
                    : isCompletedNode
                    ? 'bg-emerald-500 dark:bg-emerald-400'
                    : 'bg-white dark:bg-slate-900 border-[1.5px] border-slate-300 dark:border-slate-600'
                } ${
                  isClickableStep
                    ? `group-hover/step:scale-125 group-focus-visible/step:scale-125 ${hoverRingClass}`
                    : ''
                }`}
              />
            );

            const labelBlock = (
              <div className="mt-1.5 px-1 text-center w-full">
                <span
                  className={`block text-[11px] leading-tight truncate transition-colors ${
                    isCurrentNode
                      ? `font-bold ${ACTIVE_TEXT_CLASSES[activeTone]}`
                      : isCompletedNode
                      ? `font-medium text-slate-700 dark:text-slate-300 ${
                          isClickableStep
                            ? 'group-hover/step:text-slate-950 dark:group-hover/step:text-white'
                            : ''
                        }`
                      : `font-normal text-slate-400 dark:text-slate-500 ${
                          isClickableStep
                            ? 'group-hover/step:text-slate-800 dark:group-hover/step:text-slate-200'
                            : ''
                        }`
                  }`}
                  title={interactive ? undefined : displayLabel}
                >
                  {displayLabel}
                </span>
                {isCurrentNode && statusHint && (
                  <span
                    className="block text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5"
                    title={statusHint}
                  >
                    {statusHint}
                  </span>
                )}
              </div>
            );

            if (interactive) {
              return (
                <div
                  key={`${idx}-${stepLabel}`}
                  className="flex-1 flex flex-col items-center min-w-0 relative"
                >
                  {/* Background Left/Right 2px Connecting Lines centered at node centerline */}
                  <div
                    aria-hidden="true"
                    className="flex items-center w-full h-5 mt-1.5 pointer-events-none absolute top-0 left-0 right-0"
                  >
                    <div
                      className={`flex-1 h-[2px] transition-colors ${
                        isFirst
                          ? 'bg-transparent'
                          : leftLineFilled
                          ? 'bg-emerald-500 dark:bg-emerald-400'
                          : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                    <div className="w-3 shrink-0" />
                    <div
                      className={`flex-1 h-[2px] transition-colors ${
                        isLast
                          ? 'bg-transparent'
                          : rightLineFilled
                          ? 'bg-emerald-500 dark:bg-emerald-400'
                          : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                  </div>

                  {/* Accessible Touch-Friendly Step Button (>= 44px mobile, >= 40px desktop) */}
                  <button
                    type="button"
                    disabled={stepDisabled}
                    aria-current={isCurrentNode ? 'step' : undefined}
                    aria-label={
                      isCurrentNode ? `${displayLabel}, current step` : `Mark as ${stepLabel}`
                    }
                    title={
                      isCurrentNode
                        ? `${displayLabel} (Current)`
                        : stepDisabled
                        ? stepLabel
                        : `Mark as ${stepLabel}`
                    }
                    onClick={(e) => handleStepClick(e, idx, stepValue, stepLabel)}
                    onMouseDown={(e) => e.stopPropagation()}
                    className={`group/step relative z-10 w-full min-w-[44px] min-h-[44px] sm:min-h-[40px] pt-1.5 pb-1 px-0.5 flex flex-col items-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-slate-900 ${
                      isClickableStep
                        ? 'cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/50 active:scale-[0.98]'
                        : isCurrentNode
                        ? 'cursor-default'
                        : 'cursor-not-allowed opacity-60'
                    }`}
                  >
                    <span className="h-5 flex items-center justify-center">{dotElement}</span>
                    {labelBlock}
                  </button>
                </div>
              );
            }

            return (
              <div
                key={`${idx}-${stepLabel}`}
                className="flex-1 flex flex-col items-center min-w-0"
              >
                {/* Node + Left/Right 2px Connecting Lines */}
                <div className="flex items-center w-full h-5">
                  <div
                    aria-hidden="true"
                    className={`flex-1 h-[2px] transition-colors ${
                      isFirst
                        ? 'bg-transparent'
                        : leftLineFilled
                        ? 'bg-emerald-500 dark:bg-emerald-400'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                  {dotElement}
                  <div
                    aria-hidden="true"
                    className={`flex-1 h-[2px] transition-colors ${
                      isLast
                        ? 'bg-transparent'
                        : rightLineFilled
                        ? 'bg-emerald-500 dark:bg-emerald-400'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                </div>

                {/* Step Label Beneath Node */}
                {labelBlock}
              </div>
            );
          })}
        </div>

        {renderInlineCompleteConfirm()}
        {renderFallbackToastPortal()}
      </div>
    );
  }
);

JobStatusStepper.displayName = 'JobStatusStepper';
