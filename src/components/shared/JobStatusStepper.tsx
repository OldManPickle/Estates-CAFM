import React from 'react';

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
}

type ActiveTone = JobStepperTone;

interface NormalizedCustomStage {
  label: string;
  normalizedLabel: string;
  matchTokens: string[];
  tone?: ActiveTone;
  isCompleted?: boolean;
}

interface ResolvedStepperState {
  isCancelledOrNeutral: boolean;
  neutralLabel: string;
  steps: string[];
  /** 0-based index of the current active step (equals steps.length - 1 when completed) */
  activeIndex: number;
  isAllCompleted: boolean;
  activeTone: ActiveTone;
  currentLabel: string;
}

const REACTIVE_STEPS = ['Reported', 'In Progress', 'Parts / On Hold', 'Completed'];
const PPM_STEPS = ['Scheduled', 'In Progress', 'Completed'];
const OTHER_STEPS_3 = ['To Do', 'In Progress', 'Completed'];
const OTHER_STEPS_4 = ['Open', 'In Progress', 'Parts / On Hold', 'Completed'];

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
      result.push({
        label,
        normalizedLabel,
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
    activeIndex: 0,
    isAllCompleted: false,
    activeTone: effectiveOverdue ? 'red' : 'blue',
    currentLabel: effectiveOverdue ? 'Overdue' : 'To Do',
  };
}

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
  }: JobStatusStepperProps) => {
    const resolved = resolveJobStepperState(status, jobType, isOverdue, stages);

    // Neutral muted badge for Cancelled / Closed without completion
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

    const { steps, activeIndex, isAllCompleted, activeTone, currentLabel } = resolved;
    const ariaSummary = `Job status: ${currentLabel}${statusHint ? ` (${statusHint})` : ''}, step ${
      activeIndex + 1
    } of ${steps.length}`;
    const compactConnectorWidth = steps.length > 4 ? 'w-3 sm:w-4' : 'w-5 sm:w-6';

    // Compact horizontal track for feed cards, kanban cards, and table rows
    if (compact) {
      return (
        <div
          role="group"
          aria-label={ariaSummary}
          title={statusHint ? `${currentLabel} — ${statusHint}` : currentLabel}
          className={`inline-flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 min-w-0 ${className}`}
        >
          {/* Connected circular nodes + 2px line */}
          <div className="flex items-center shrink-0 py-1">
            {steps.map((stepLabel, idx) => {
              const isCompletedNode = isAllCompleted ? idx < steps.length - 1 : idx < activeIndex;
              const isCurrentNode = idx === activeIndex;
              const isLineCompleted = isAllCompleted ? true : idx < activeIndex;

              return (
                <React.Fragment key={`${idx}-${stepLabel}`}>
                  <span
                    title={stepLabel}
                    className={`w-2.5 h-2.5 rounded-full shrink-0 transition-colors ${
                      isCurrentNode
                        ? ACTIVE_DOT_CLASSES[activeTone]
                        : isCompletedNode
                        ? 'bg-emerald-500 dark:bg-emerald-400'
                        : 'bg-white dark:bg-slate-900 border-[1.5px] border-slate-300 dark:border-slate-600'
                    }`}
                  />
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
      );
    }

    // Full labeled horizontal stepper for Detail Modals, Drawers, and Workspaces
    return (
      <div
        role="group"
        aria-label={ariaSummary}
        className={`w-full ${className}`}
      >
        <div className="flex items-start w-full">
          {steps.map((stepLabel, idx) => {
            const isCompletedNode = isAllCompleted ? idx < steps.length - 1 : idx < activeIndex;
            const isCurrentNode = idx === activeIndex;
            const isFirst = idx === 0;
            const isLast = idx === steps.length - 1;
            const leftLineFilled = isAllCompleted ? true : idx <= activeIndex;
            const rightLineFilled = isAllCompleted ? true : idx < activeIndex;

            const displayLabel =
              isCurrentNode && activeTone === 'red' && !normalizeStatus(stepLabel).includes('overdue')
                ? `${stepLabel} · Overdue`
                : stepLabel;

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
                  <span
                    aria-current={isCurrentNode ? 'step' : undefined}
                    className={`w-3 h-3 rounded-full shrink-0 z-10 transition-colors ${
                      isCurrentNode
                        ? ACTIVE_DOT_CLASSES[activeTone]
                        : isCompletedNode
                        ? 'bg-emerald-500 dark:bg-emerald-400'
                        : 'bg-white dark:bg-slate-900 border-[1.5px] border-slate-300 dark:border-slate-600'
                    }`}
                  />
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
                <div className="mt-1.5 px-1 text-center w-full">
                  <span
                    className={`block text-[11px] leading-tight truncate ${
                      isCurrentNode
                        ? `font-bold ${ACTIVE_TEXT_CLASSES[activeTone]}`
                        : isCompletedNode
                        ? 'font-medium text-slate-700 dark:text-slate-300'
                        : 'font-normal text-slate-400 dark:text-slate-500'
                    }`}
                    title={displayLabel}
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
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);

JobStatusStepper.displayName = 'JobStatusStepper';
