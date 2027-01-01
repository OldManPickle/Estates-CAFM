import {
  AssetItem,
  AssetPpmRegime,
  ChecklistStepResult,
  MaintenanceLogEntry,
  PerAssetInspectionSignOff,
  PPMFrequency,
  Sfg20ClosedLoopStatus,
} from '../types';

export const PPM_CONDITION_OPTIONS = [
  'Satisfactory',
  'Minor Advisory',
  'Remedial Action Required',
  'Follow-up Visit Booked',
] as const;

export type PpmConditionOption = (typeof PPM_CONDITION_OPTIONS)[number];

export type PpmScheduleAdvancementMode = 'from_completion' | 'fixed_schedule';

export interface CompletePpmPayload {
  assetIds: string[];
  completedDate: string; // YYYY-MM-DD
  scheduleMode: PpmScheduleAdvancementMode;
  performedBy: string;
  workOrderNumber?: string;
  conditionFound: string;
  notes: string;
  overrideNextDueDate?: string; // Optional manual override (single-asset mode)
  scheduledMonth?: string; // YYYY-MM scheduled bucket being signed off
  groupLabel?: string; // Optional servicing group or month context for audit trail
  documentIds?: string[]; // Linked ComplianceDocument IDs uploaded with sign-off
  certificateSummary?: string; // Short summary of uploaded certificate
  regimeId?: string; // Linked multi-frequency AssetPpmRegime ID
  regimeName?: string; // Human-readable regime title
  checklistTemplateId?: string; // Linked SFG20 ChecklistTemplate ID
  checklistResults?: ChecklistStepResult[]; // Recorded pass/fail & numeric test readings
  failedStepCount?: number; // Number of failed checklist items
  /** Optional per-asset Pass / Fail / N/A sign-offs & serial snapshots for grouped inspections */
  perAssetSignOffs?: Record<string, PerAssetInspectionSignOff>;
  /** Outcome of attached compliance certificate (if uploaded during sign-off) */
  certificateOutcome?: 'Pass' | 'Advisory' | 'Fail' | 'N/A';
  /** Quarantine rule: hold nextDueDate when statutory/mandatory inspection fails (defaults to true) */
  holdNextDueOnFail?: boolean;
  /** Optionally mark failed asset(s) as 'Under Repair' */
  markUnderRepairOnFail?: boolean;
  /** Explicit execution source: in-house engineer vs external contractor */
  performedByType?: 'in_house' | 'contractor';
  contractorId?: string;
  /** SFG20 closed-loop statutory sign-off status (compliant, remedial_open, or awaiting_certificate) */
  closedLoopStatus?: Sfg20ClosedLoopStatus;
  /** Chase deadline (YYYY-MM-DD) when closed awaiting contractor certificate PDF */
  certificateHoldUntil?: string;
}

export interface PpmCompletionTarget {
  mode: 'single' | 'bulk';
  assets: AssetItem[];
  title?: string;
  subtitle?: string;
  defaultPerformedBy?: string;
  /** Optional preset asset IDs to pre-check in grouped mode (e.g. remaining uncompleted tasks) */
  initialSelectedAssetIds?: string[];
  /** Optional default schedule advancement mode */
  defaultScheduleMode?: PpmScheduleAdvancementMode;
  /** Optional scheduled month bucket (YYYY-MM) being signed off */
  scheduledMonth?: string;
  /** Optional servicing group or schedule batch label for audit trail attribution */
  groupLabel?: string;
  /** Optional specific multi-frequency regime being signed off */
  regime?: AssetPpmRegime | null;
}

export interface AssetMonthPpmCompletion {
  isCompleted: boolean;
  completedDate?: string;
  performedBy?: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_MAINTENANCE_LOGS_PER_ASSET = 50;

export function getTodayIsoDate(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(value?: string): value is string {
  if (!value || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function parseIsoParts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number);
  return [y, m, d];
}

function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = parseIsoParts(baseIso);
  const dt = new Date(y, m - 1, d + days);
  return getTodayIsoDate(dt);
}

function addMonthsClampedIso(baseIso: string, monthsToAdd: number): string {
  const [y, m, d] = parseIsoParts(baseIso);
  const zeroBasedTargetMonth = m - 1 + monthsToAdd;
  const targetYear = y + Math.floor(zeroBasedTargetMonth / 12);
  const targetMonthIndex = ((zeroBasedTargetMonth % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, targetMonthIndex + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);
  const dt = new Date(targetYear, targetMonthIndex, clampedDay);
  return getTodayIsoDate(dt);
}

function getFrequencyInterval(
  frequency: PPMFrequency
): { unit: 'days' | 'months'; count: number } | null {
  switch (frequency) {
    case 'Daily':
      return { unit: 'days', count: 1 };
    case 'Weekly':
      return { unit: 'days', count: 7 };
    case 'Monthly':
      return { unit: 'months', count: 1 };
    case 'Bi-Monthly':
      return { unit: 'months', count: 2 };
    case 'Quarterly':
      return { unit: 'months', count: 3 };
    case 'Semi-Annual':
      return { unit: 'months', count: 6 };
    case 'Annual':
      return { unit: 'months', count: 12 };
    case '2-Year':
      return { unit: 'months', count: 24 };
    case '3-Year':
      return { unit: 'months', count: 36 };
    case '5-Year':
      return { unit: 'months', count: 60 };
    case 'None':
    default:
      return null;
  }
}

/**
 * Deterministically calculates the next PPM due date from either:
 * - 'from_completion': advances from completedDate by the asset's PPM frequency (floating interval)
 * - 'fixed_schedule': advances from the asset's original nextDueDate preserving anniversary alignment
 *   until the calculated date is strictly after completedDate (falls back to from_completion if unscheduled)
 */
export function calculateNextDueDateFromFrequency(
  completedDateIso: string,
  frequency: PPMFrequency,
  existingDueDate?: string,
  scheduleMode: PpmScheduleAdvancementMode = 'from_completion'
): string {
  if (!isValidIsoDate(completedDateIso)) {
    return existingDueDate || '';
  }

  const interval = getFrequencyInterval(frequency);
  if (!interval) {
    return existingDueDate || '';
  }

  if (scheduleMode === 'fixed_schedule' && isValidIsoDate(existingDueDate)) {
    if (interval.unit === 'days') {
      const [ay, am, ad] = parseIsoParts(existingDueDate);
      const [cy, cm, cd] = parseIsoParts(completedDateIso);
      const anchorUtc = Date.UTC(ay, am - 1, ad);
      const compUtc = Date.UTC(cy, cm - 1, cd);
      const diffDays = Math.floor((compUtc - anchorUtc) / 86_400_000);
      const steps = diffDays < 0 ? 1 : Math.floor(diffDays / interval.count) + 1;
      return addDaysIso(existingDueDate, steps * interval.count);
    }

    // Monthly / multi-month fixed anchor: preserve original day-of-month (clamped to month length)
    let step = 1;
    let candidate = addMonthsClampedIso(existingDueDate, interval.count);
    while (candidate <= completedDateIso && step < 240) {
      step += 1;
      candidate = addMonthsClampedIso(existingDueDate, step * interval.count);
    }
    return candidate;
  }

  // Floating from completion date
  if (interval.unit === 'days') {
    return addDaysIso(completedDateIso, interval.count);
  }
  return addMonthsClampedIso(completedDateIso, interval.count);
}

export function isAssetInactiveForPpm(asset: AssetItem): boolean {
  return (
    asset.assetStatus === 'Decommissioned' ||
    asset.assetStatus === 'Redundant' ||
    asset.assetStatus === 'Inactive'
  );
}

export function isAssetPpmOverdue(
  asset: AssetItem,
  referenceDate: Date = new Date()
): boolean {
  if (isAssetInactiveForPpm(asset) || !isValidIsoDate(asset.nextDueDate)) {
    return false;
  }
  return asset.nextDueDate < getTodayIsoDate(referenceDate);
}

export function isAssetPpmDueOrOverdue(
  asset: AssetItem,
  windowDays: number = 30,
  referenceDate: Date = new Date()
): boolean {
  if (isAssetInactiveForPpm(asset) || !isValidIsoDate(asset.nextDueDate)) {
    return false;
  }
  const cutoff = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + windowDays
  );
  return asset.nextDueDate <= getTodayIsoDate(cutoff);
}

export function formatShortUkDate(isoDate?: string): string {
  if (!isoDate || !ISO_DATE_RE.test(isoDate)) return isoDate || 'Unscheduled';
  const [y, m, d] = isoDate.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = Number(m) - 1;
  if (idx < 0 || idx > 11) return isoDate;
  return `${d} ${months[idx]} ${y}`;
}

/**
 * Checks whether an asset (or specific multi-frequency regime) has a recorded PPM completion
 * satisfying the given calendar month (YYYY-MM).
 */
export function getAssetPpmCompletionForMonth(
  asset: AssetItem,
  monthId: string,
  regimeId?: string
): AssetMonthPpmCompletion {
  if (!monthId) return { isCompleted: false };

  const logs = Array.isArray(asset.maintenanceLogs) ? asset.maintenanceLogs : [];
  const matchedLog = logs.find((log) => {
    if (regimeId) {
      if (log.regimeId !== regimeId) return false;
    }
    return (
      log.scheduledMonth === monthId ||
      (typeof log.completedDate === 'string' && log.completedDate.startsWith(monthId))
    );
  });

  if (matchedLog) {
    return {
      isCompleted: true,
      completedDate: matchedLog.completedDate,
      performedBy: matchedLog.performedBy,
    };
  }

  if (
    !regimeId &&
    typeof asset.lastCompletedDate === 'string' &&
    asset.lastCompletedDate.startsWith(monthId)
  ) {
    return {
      isCompleted: true,
      completedDate: asset.lastCompletedDate,
      performedBy: asset.assignedTo,
    };
  }

  return { isCompleted: false };
}

/**
 * Determines whether a PPM inspection payload represents a failed inspection for a given asset
 * (failed checklist step, Fail certificate outcome, Remedial Action Required, or Fail unit sign-off).
 */
export function isPpmInspectionFailed(
  payload: Omit<CompletePpmPayload, 'assetIds'>,
  assetId?: string
): boolean {
  if (assetId && payload.perAssetSignOffs?.[assetId]?.outcome === 'Fail') {
    return true;
  }
  if (payload.certificateOutcome === 'Fail') {
    return true;
  }
  if (typeof payload.failedStepCount === 'number' && payload.failedStepCount > 0) {
    return true;
  }
  if (Array.isArray(payload.checklistResults) && payload.checklistResults.some((r) => !r.passed)) {
    return true;
  }
  if (payload.conditionFound === 'Remedial Action Required') {
    return true;
  }
  return false;
}

/**
 * Produces an updated AssetPpmRegime with advanced nextDueDate and lastCompletedDate.
 * If the inspection failed and holdNextDueOnFail is not explicitly false, nextDueDate is
 * quarantined (held) until remedial works and re-inspection pass.
 */
export function applyPpmCompletionToRegime(
  regime: AssetPpmRegime,
  payload: Omit<CompletePpmPayload, 'assetIds'>,
  nowIso: string = new Date().toISOString()
): AssetPpmRegime {
  const completedDate = isValidIsoDate(payload.completedDate)
    ? payload.completedDate
    : getTodayIsoDate();

  const failed = isPpmInspectionFailed(payload, regime.assetId);
  const shouldHold = failed && payload.holdNextDueOnFail !== false;

  const nextDueDate = shouldHold
    ? regime.nextDueDate
    : payload.overrideNextDueDate && isValidIsoDate(payload.overrideNextDueDate)
    ? payload.overrideNextDueDate
    : calculateNextDueDateFromFrequency(
        completedDate,
        regime.frequency,
        regime.nextDueDate,
        payload.scheduleMode || regime.anchorMode
      );

  const closedLoopStatus: Sfg20ClosedLoopStatus = failed
    ? 'remedial_open'
    : payload.closedLoopStatus === 'awaiting_certificate'
    ? 'awaiting_certificate'
    : 'compliant';

  return {
    ...regime,
    lastCompletedDate: completedDate,
    ...(nextDueDate ? { nextDueDate } : {}),
    closedLoopStatus,
    ...(closedLoopStatus === 'awaiting_certificate' && payload.certificateHoldUntil
      ? { certificateHoldUntil: payload.certificateHoldUntil }
      : { certificateHoldUntil: undefined }),
    updatedAt: nowIso,
  };
}

/**
 * Produces an updated AssetItem with the new completion log, lastCompletedDate, and recalculated nextDueDate.
 * Quarantines nextDueDate when a statutory/mandatory inspection fails unless explicitly overridden.
 */
export function applyPpmCompletionToAsset(
  asset: AssetItem,
  payload: Omit<CompletePpmPayload, 'assetIds'>,
  nowIso: string = new Date().toISOString()
): AssetItem {
  const completedDate = isValidIsoDate(payload.completedDate)
    ? payload.completedDate
    : getTodayIsoDate();

  const nextDueDate =
    payload.overrideNextDueDate && isValidIsoDate(payload.overrideNextDueDate)
      ? payload.overrideNextDueDate
      : calculateNextDueDateFromFrequency(
          completedDate,
          asset.ppmFrequency,
          asset.nextDueDate,
          payload.scheduleMode
        );

  const unitSignOff = payload.perAssetSignOffs?.[asset.id];
  const failedForAsset = isPpmInspectionFailed(payload, asset.id);
  const shouldHoldDueDate = failedForAsset && payload.holdNextDueOnFail !== false;

  const cleanPerformedBy = payload.performedBy.trim().slice(0, 120);
  const cleanWorkOrder = payload.workOrderNumber?.trim().slice(0, 64) || undefined;
  const baseCondition = payload.conditionFound.trim().slice(0, 64) || 'Satisfactory';
  const cleanCondition =
    unitSignOff?.outcome === 'Fail'
      ? 'Remedial Action Required'
      : unitSignOff?.outcome === 'N/A'
      ? 'N/A — Not Inspected'
      : baseCondition;

  const serialSnapshot =
    (unitSignOff?.serialNumber || asset.serialNumber || asset.assetCode || '').trim().slice(0, 128) ||
    undefined;
  const unitNote = unitSignOff?.note?.trim().slice(0, 300) || undefined;
  const unitPrefix = unitSignOff
    ? `[Unit ${unitSignOff.outcome}${serialSnapshot ? ` · Serial/Tag: ${serialSnapshot}` : ''}]${unitNote ? ` ${unitNote}` : ''}`
    : '';
  const quarantinePrefix = shouldHoldDueDate
    ? '[Quarantined — Next Due Held Pending Remedial]'
    : '';

  const baseNotes =
    payload.notes.trim().slice(0, 600) ||
    `Planned preventative maintenance (${payload.regimeName || asset.ppmFrequency}) completed.`;
  const cleanNotes = [quarantinePrefix, unitPrefix, baseNotes].filter(Boolean).join(' — ').slice(0, 600);
  const cleanScheduledMonth =
    payload.scheduledMonth && /^\d{4}-\d{2}$/.test(payload.scheduledMonth)
      ? payload.scheduledMonth
      : undefined;

  const cleanDocumentIds =
    Array.isArray(payload.documentIds) && payload.documentIds.length > 0
      ? payload.documentIds.filter((id) => typeof id === 'string' && id.trim().length > 0).slice(0, 10)
      : undefined;
  const cleanCertSummary = payload.certificateSummary?.trim().slice(0, 200) || undefined;
  const cleanChecklistResults =
    Array.isArray(payload.checklistResults) && payload.checklistResults.length > 0
      ? payload.checklistResults.slice(0, 50)
      : undefined;
  const failedStepCount = cleanChecklistResults
    ? cleanChecklistResults.filter((r) => !r.passed).length
    : payload.failedStepCount;

  const logEntry: MaintenanceLogEntry = {
    id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    completedDate,
    ...(cleanScheduledMonth ? { scheduledMonth: cleanScheduledMonth } : {}),
    notes: cleanNotes,
    performedBy: cleanPerformedBy || asset.assignedTo || 'Estates Team',
    ...(cleanWorkOrder ? { workOrderNumber: cleanWorkOrder } : {}),
    conditionFound: cleanCondition,
    ...(cleanDocumentIds ? { documentIds: cleanDocumentIds } : {}),
    ...(cleanCertSummary ? { certificateSummary: cleanCertSummary } : {}),
    ...(payload.regimeId ? { regimeId: payload.regimeId } : {}),
    ...(payload.regimeName ? { regimeName: payload.regimeName.slice(0, 160) } : {}),
    ...(failedForAsset
      ? { closedLoopStatus: 'remedial_open' as Sfg20ClosedLoopStatus }
      : payload.closedLoopStatus === 'awaiting_certificate'
      ? {
          closedLoopStatus: 'awaiting_certificate' as Sfg20ClosedLoopStatus,
          ...(payload.certificateHoldUntil ? { certificateHoldUntil: payload.certificateHoldUntil } : {}),
        }
      : { closedLoopStatus: 'compliant' as Sfg20ClosedLoopStatus }),
    ...(payload.checklistTemplateId ? { checklistTemplateId: payload.checklistTemplateId } : {}),
    ...(cleanChecklistResults ? { checklistResults: cleanChecklistResults } : {}),
    ...(typeof failedStepCount === 'number' ? { failedStepCount } : {}),
    ...(unitSignOff ? { inspectionOutcome: unitSignOff.outcome } : {}),
    ...(unitSignOff && serialSnapshot ? { serialNumberSnapshot: serialSnapshot } : {}),
    ...(unitNote ? { unitInspectionNote: unitNote } : {}),
    createdAt: nowIso,
  };

  const existingLogs = Array.isArray(asset.maintenanceLogs) ? asset.maintenanceLogs : [];
  const updatedLogs = [logEntry, ...existingLogs].slice(0, MAX_MAINTENANCE_LOGS_PER_ASSET);

  return {
    ...asset,
    lastCompletedDate: completedDate,
    ...(!payload.regimeId && nextDueDate && !shouldHoldDueDate ? { nextDueDate } : {}),
    ...(failedForAsset && payload.markUnderRepairOnFail ? { assetStatus: 'Under Repair' as const } : {}),
    maintenanceLogs: updatedLogs,
    updatedAt: nowIso,
  };
}
