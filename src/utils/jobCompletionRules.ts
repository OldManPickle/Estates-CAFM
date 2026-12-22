import type {
  AssetItem,
  CalloutRecord,
  MaintenanceLogEntry,
  PersonalJob,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import type { PublicReactiveReport } from '../types/tenantPortal';
import {
  calculateNextDueDateFromFrequency,
  getTodayIsoDate,
  isAssetInactiveForPpm,
  isValidIsoDate,
} from './ppmCompletion';
import {
  calculateRadiatingMonths,
  detectAssetGroupAndType,
} from './ppmScheduler';
import { sanitizeDocId } from './storage';

const MAX_MAINTENANCE_LOGS_PER_ASSET = 50;

export interface MonthWindowContext {
  currentMonthId: string; // YYYY-MM
  monthStartIso: string; // YYYY-MM-01
  monthEndIso: string; // YYYY-MM-<lastDay>
  todayIso: string; // YYYY-MM-DD
  prevMonthEndIso: string; // YYYY-MM-<lastDay of previous month>
  nowIso: string;
}

export function getMonthWindowContext(referenceDate: Date = new Date()): MonthWindowContext {
  const year = referenceDate.getFullYear();
  const monthIndex = referenceDate.getMonth(); // 0..11
  const currentMonthId = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const monthStartIso = `${currentMonthId}-01`;
  const monthEndIso = `${currentMonthId}-${String(lastDay).padStart(2, '0')}`;
  const todayIso = getTodayIsoDate(referenceDate);
  const prevMonthEndDate = new Date(year, monthIndex, 0);
  const prevMonthEndIso = getTodayIsoDate(prevMonthEndDate);

  return {
    currentMonthId,
    monthStartIso,
    monthEndIso,
    todayIso,
    prevMonthEndIso,
    nowIso: referenceDate.toISOString(),
  };
}

export type DatePeriodBucket = 'past' | 'current_month' | 'future';

export function extractIsoDatePart(value?: string | null): string | null {
  if (!value || typeof value !== 'string') return null;
  const candidate = value.trim().slice(0, 10);
  return isValidIsoDate(candidate) ? candidate : null;
}

export function classifyIsoDatePeriod(
  isoDate: string | null | undefined,
  ctx: MonthWindowContext
): DatePeriodBucket {
  if (!isoDate || !isValidIsoDate(isoDate)) {
    return 'current_month';
  }
  if (isoDate < ctx.monthStartIso) return 'past';
  if (isoDate > ctx.monthEndIso) return 'future';
  return 'current_month';
}

function clampToCurrentMonthOngoingDate(isoDate: string, ctx: MonthWindowContext): string {
  const minOngoing =
    ctx.todayIso >= ctx.monthStartIso && ctx.todayIso <= ctx.monthEndIso
      ? ctx.todayIso
      : ctx.monthStartIso;
  if (isoDate < minOngoing) return minOngoing;
  if (isoDate > ctx.monthEndIso) return ctx.monthEndIso;
  return isoDate;
}

export function stripUndefinedFields<T extends Record<string, unknown>>(obj: T): T {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null) {
      clean[k] = v;
    }
  }
  return clean as T;
}

function deriveTimestampOffsetIso(
  baseIso: string | undefined,
  addMinutes: number,
  fallbackIso: string
): string {
  const parsed = baseIso ? Date.parse(baseIso) : NaN;
  if (!Number.isNaN(parsed)) {
    return new Date(parsed + addMinutes * 60_000).toISOString();
  }
  return fallbackIso;
}

function isLogInMonth(log: MaintenanceLogEntry, monthId: string): boolean {
  return (
    log.scheduledMonth === monthId ||
    (typeof log.completedDate === 'string' && log.completedDate.startsWith(monthId))
  );
}

function getMultiYearInterval(frequency: AssetItem['ppmFrequency']): number {
  switch (frequency) {
    case '2-Year':
      return 2;
    case '3-Year':
      return 3;
    case '5-Year':
      return 5;
    default:
      return 1;
  }
}

export interface PpmJanuaryWindow {
  /** Calendar year whose Jan..backfillThroughMonth PPM cycles are completed & logged */
  backfillYear: number;
  /** Inclusive ending month (1..12) completed in backfillYear */
  backfillThroughMonth: number;
  /** Exclusive ISO date boundary (YYYY-MM-01): all due dates strictly before this are complete */
  cutoffExclusiveIso: string;
  /** Human-readable summary label (e.g. "Jan–Dec 2026 (up to Jan 2027)" or "Jan–Mar 2026") */
  windowLabel: string;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Resolves the January-anchored PPM completion backfill window for the given reference date:
 * - In December: completes Jan–Dec of the current year (everything up to Jan 1 of next year).
 * - In February–November: completes Jan through the prior month of the current year (current month ongoing, 0 overdue).
 * - In January: completes Jan–Dec of the prior year (current January ongoing, 0 overdue).
 */
export function getPpmJanuaryBackfillWindow(ctx: MonthWindowContext): PpmJanuaryWindow {
  const year = Number(ctx.currentMonthId.slice(0, 4));
  const currentMonthNum = Number(ctx.currentMonthId.slice(5, 7)); // 1..12

  if (currentMonthNum === 12) {
    return {
      backfillYear: year,
      backfillThroughMonth: 12,
      cutoffExclusiveIso: `${year + 1}-01-01`,
      windowLabel: `Jan–Dec ${year} (up to Jan ${year + 1})`,
    };
  }

  if (currentMonthNum === 1) {
    return {
      backfillYear: year - 1,
      backfillThroughMonth: 12,
      cutoffExclusiveIso: `${year}-01-01`,
      windowLabel: `Jan–Dec ${year - 1} (up to Jan ${year})`,
    };
  }

  const endMonth = currentMonthNum - 1;
  const endShort = SHORT_MONTHS[endMonth - 1] || String(endMonth);
  return {
    backfillYear: year,
    backfillThroughMonth: endMonth,
    cutoffExclusiveIso: ctx.monthStartIso,
    windowLabel: endMonth === 1 ? `Jan ${year}` : `Jan–${endShort} ${year}`,
  };
}

function buildScheduledPpmLogEntry(params: {
  asset: AssetItem;
  completedDate: string;
  scheduledMonth: string;
  isMajorAnnual: boolean;
  performedByFallback: string;
}): MaintenanceLogEntry {
  const { asset, completedDate, scheduledMonth, isMajorAnnual, performedByFallback } = params;
  const logId = sanitizeDocId(`LOG-PPM-${asset.id.slice(0, 22)}-${scheduledMonth}`);
  const sfgSuffix = asset.sfg20Code ? ` (SFG20 ${asset.sfg20Code})` : '';
  const freqLabel =
    isMajorAnnual &&
    asset.ppmFrequency !== 'Monthly' &&
    asset.ppmFrequency !== 'Weekly' &&
    asset.ppmFrequency !== 'Daily'
      ? `Major ${asset.ppmFrequency}`
      : asset.ppmFrequency;
  const codeSuffix = (asset.assetCode || asset.id)
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(-6)
    .toUpperCase();
  const ymCompact = scheduledMonth.replace('-', '');

  return {
    id: logId,
    completedDate,
    scheduledMonth,
    notes: `Scheduled ${freqLabel} PPM${sfgSuffix} completed, inspected, and signed off to schedule.`,
    performedBy: (asset.assignedTo || performedByFallback).trim().slice(0, 120) || 'Estates Team',
    workOrderNumber: `PPM-${ymCompact}-${codeSuffix || 'LOG'}`.slice(0, 32),
    conditionFound: 'Satisfactory',
    createdAt: `${completedDate}T16:00:00.000Z`,
  };
}

/**
 * Normalizes a single AssetItem's PPM schedule & Maintenance History & Completion Log so that:
 * - Every scheduled PPM cycle from January through the active cutoff (up to January in Dec,
 *   or through the prior month in Feb–Nov) is marked complete and recorded in `maintenanceLogs`.
 * - `lastCompletedDate` matches the latest completed PPM in the log.
 * - `nextDueDate` is advanced cleanly past the completed window with zero overdue tasks.
 * - Genuine manual user sign-offs are preserved and repeated runs are 100% idempotent.
 */
export function normalizeAssetPpmForCurrentMonth(
  asset: AssetItem,
  ctx: MonthWindowContext,
  performedByFallback: string = 'Estates Team'
): { asset: AssetItem; changed: boolean; logsAdded: number } {
  if (
    asset.isVirtualParent ||
    isAssetInactiveForPpm(asset) ||
    !asset.ppmFrequency ||
    asset.ppmFrequency === 'None'
  ) {
    return { asset, changed: false, logsAdded: 0 };
  }

  const janWindow = getPpmJanuaryBackfillWindow(ctx);
  const { backfillYear, backfillThroughMonth, cutoffExclusiveIso } = janWindow;

  const nextDue = extractIsoDatePart(asset.nextDueDate);
  const lastCompleted = extractIsoDatePart(asset.lastCompletedDate);
  const existingLogs = Array.isArray(asset.maintenanceLogs) ? [...asset.maintenanceLogs] : [];

  const { anchor_month: defaultAnchorMonth } = detectAssetGroupAndType(asset);
  const anchorMonth = nextDue
    ? Number(nextDue.slice(5, 7))
    : lastCompleted
    ? Number(lastCompleted.slice(5, 7))
    : defaultAnchorMonth;
  const anchorDay = nextDue
    ? Number(nextDue.slice(8, 10))
    : lastCompleted
    ? Number(lastCompleted.slice(8, 10))
    : 15;

  let changed = false;
  let logsAdded = 0;
  let updatedLogs = [...existingLogs];
  let updatedLastCompleted = asset.lastCompletedDate;
  let updatedNextDue = asset.nextDueDate;

  // 1. Backfill every scheduled PPM occurrence from January through backfillThroughMonth
  const multiYearInterval = getMultiYearInterval(asset.ppmFrequency);
  const shouldBackfillInYear =
    multiYearInterval === 1 ||
    Boolean(nextDue && nextDue < cutoffExclusiveIso) ||
    Boolean(
      nextDue &&
        Math.abs(Number(nextDue.slice(0, 4)) - backfillYear) % multiYearInterval === 0
    );

  if (shouldBackfillInYear) {
    const radiating = calculateRadiatingMonths(anchorMonth, asset.ppmFrequency);
    for (const { month, isMajorAnnual } of radiating) {
      if (month < 1 || month > backfillThroughMonth) continue;

      const scheduledMonth = `${backfillYear}-${String(month).padStart(2, '0')}`;
      if (updatedLogs.some((log) => isLogInMonth(log, scheduledMonth))) {
        continue;
      }

      const lastDayOfMonth = new Date(backfillYear, month, 0).getDate();
      const clampedDay = Math.min(Math.max(1, anchorDay), lastDayOfMonth);
      const rawScheduledIso = `${scheduledMonth}-${String(clampedDay).padStart(2, '0')}`;
      const completedDate = rawScheduledIso > ctx.todayIso ? ctx.todayIso : rawScheduledIso;

      updatedLogs.push(
        buildScheduledPpmLogEntry({
          asset,
          completedDate,
          scheduledMonth,
          isMajorAnnual,
          performedByFallback,
        })
      );
      logsAdded += 1;
      changed = true;
    }
  }

  // 2. Ensure an existing valid lastCompletedDate (e.g. prior-year Annual or 5-Year EICR) is also logged
  if (lastCompleted && lastCompleted <= ctx.todayIso) {
    const lastCompletedMonth = lastCompleted.slice(0, 7);
    if (!updatedLogs.some((log) => isLogInMonth(log, lastCompletedMonth))) {
      updatedLogs.push(
        buildScheduledPpmLogEntry({
          asset,
          completedDate: lastCompleted,
          scheduledMonth: lastCompletedMonth,
          isMajorAnnual: true,
          performedByFallback,
        })
      );
      logsAdded += 1;
      changed = true;
    }
  }

  // 3. Advance nextDueDate cleanly past cutoffExclusiveIso so zero PPMs remain overdue
  if (nextDue && nextDue < cutoffExclusiveIso) {
    let cursor = nextDue;
    let steps = 0;

    while (cursor < cutoffExclusiveIso && steps < 240) {
      const advanced = calculateNextDueDateFromFrequency(
        cursor,
        asset.ppmFrequency,
        cursor,
        'fixed_schedule'
      );
      if (!advanced || !isValidIsoDate(advanced) || advanced <= cursor) {
        cursor = cutoffExclusiveIso > ctx.todayIso ? cutoffExclusiveIso : ctx.todayIso;
        break;
      }
      cursor = advanced;
      steps += 1;
    }

    let resolvedNextDue = cursor;
    if (
      cutoffExclusiveIso === ctx.monthStartIso &&
      resolvedNextDue >= ctx.monthStartIso &&
      resolvedNextDue <= ctx.monthEndIso
    ) {
      resolvedNextDue = clampToCurrentMonthOngoingDate(resolvedNextDue, ctx);
    }

    if (resolvedNextDue !== nextDue) {
      updatedNextDue = resolvedNextDue;
      changed = true;
    }
  } else if (
    nextDue &&
    cutoffExclusiveIso === ctx.monthStartIso &&
    nextDue >= ctx.monthStartIso &&
    nextDue <= ctx.monthEndIso
  ) {
    const ongoingDue = clampToCurrentMonthOngoingDate(nextDue, ctx);
    if (ongoingDue !== nextDue) {
      updatedNextDue = ongoingDue;
      changed = true;
    }
  } else if (!nextDue) {
    const seedDate = lastCompleted || `${backfillYear}-${String(Math.max(1, Math.min(12, anchorMonth))).padStart(2, '0')}-${String(Math.min(28, Math.max(1, anchorDay))).padStart(2, '0')}`;
    let cursor = seedDate;
    let steps = 0;
    while (cursor < cutoffExclusiveIso && steps < 240) {
      const advanced = calculateNextDueDateFromFrequency(
        cursor,
        asset.ppmFrequency,
        cursor,
        'fixed_schedule'
      );
      if (!advanced || !isValidIsoDate(advanced) || advanced <= cursor) {
        cursor = cutoffExclusiveIso > ctx.todayIso ? cutoffExclusiveIso : ctx.todayIso;
        break;
      }
      cursor = advanced;
      steps += 1;
    }
    updatedNextDue =
      cutoffExclusiveIso === ctx.monthStartIso &&
      cursor >= ctx.monthStartIso &&
      cursor <= ctx.monthEndIso
        ? clampToCurrentMonthOngoingDate(cursor, ctx)
        : cursor;
    changed = true;
  }

  // 4. Deduplicate & sort Maintenance History reverse-chronologically (newest first)
  if (logsAdded > 0) {
    const byId = new Map<string, MaintenanceLogEntry>();
    for (const log of updatedLogs) {
      if (!byId.has(log.id)) {
        byId.set(log.id, log);
      }
    }
    updatedLogs = Array.from(byId.values())
      .sort((a, b) => {
        const dateA = extractIsoDatePart(a.completedDate) || '';
        const dateB = extractIsoDatePart(b.completedDate) || '';
        if (dateB !== dateA) return dateB.localeCompare(dateA);
        return (b.id || '').localeCompare(a.id || '');
      })
      .slice(0, MAX_MAINTENANCE_LOGS_PER_ASSET);
  }

  // 5. Align lastCompletedDate with the most recent valid completed PPM log
  const newestLoggedDate = updatedLogs
    .map((l) => extractIsoDatePart(l.completedDate))
    .filter((d): d is string => Boolean(d && d <= ctx.todayIso))
    .sort()
    .pop();

  if (
    newestLoggedDate &&
    (!lastCompleted || newestLoggedDate > lastCompleted || lastCompleted > ctx.todayIso)
  ) {
    updatedLastCompleted = newestLoggedDate;
    changed = true;
  }

  if (!changed) {
    return { asset, changed: false, logsAdded: 0 };
  }

  return {
    asset: {
      ...asset,
      lastCompletedDate: updatedLastCompleted,
      nextDueDate: updatedNextDue,
      maintenanceLogs: updatedLogs,
      updatedAt: ctx.nowIso,
    },
    changed: true,
    logsAdded,
  };
}

export function normalizeAssetsPpmList(
  assets: AssetItem[],
  referenceDate: Date = new Date(),
  performedByFallback: string = 'Estates Team'
): { assets: AssetItem[]; changedAssets: AssetItem[]; totalLogsAdded: number } {
  const ctx = getMonthWindowContext(referenceDate);
  const nextAssets: AssetItem[] = [];
  const changedAssets: AssetItem[] = [];
  let totalLogsAdded = 0;

  for (const asset of assets) {
    const res = normalizeAssetPpmForCurrentMonth(asset, ctx, performedByFallback);
    nextAssets.push(res.asset);
    if (res.changed) {
      changedAssets.push(res.asset);
    }
    totalLogsAdded += res.logsAdded;
  }

  return { assets: nextAssets, changedAssets, totalLogsAdded };
}

/**
 * Normalizes a CalloutRecord so that:
 * - Past-month callouts (< monthStartIso) are closed & resolved.
 * - Current-month callouts are ongoing (in progress).
 * - Future-month callouts (> monthEndIso) remain untouched.
 */
export function normalizeCalloutForCurrentMonth(
  callout: CalloutRecord,
  ctx: MonthWindowContext,
  actorName: string = 'Estates Team'
): { callout: CalloutRecord; changed: boolean } {
  const calloutDate = extractIsoDatePart(callout.calloutDateTime);
  const period = classifyIsoDatePeriod(calloutDate, ctx);

  if (period === 'future') {
    return { callout, changed: false };
  }

  if (period === 'past') {
    if (callout.status === 'closed' && callout.isResolved === true) {
      return { callout, changed: false };
    }

    const attendedIso =
      callout.attendedDateTime || deriveTimestampOffsetIso(callout.calloutDateTime, 90, ctx.nowIso);
    const resolvedIso =
      callout.resolvedDateTime || deriveTimestampOffsetIso(callout.calloutDateTime, 240, ctx.nowIso);

    const next: CalloutRecord = {
      ...callout,
      status: 'closed',
      isResolved: true,
      contractorAttended: true,
      attendedDateTime: attendedIso.slice(0, 64),
      attendingEngineerName: (callout.attendingEngineerName || 'Duty Engineer').slice(0, 128),
      engineerNotes: (
        callout.engineerNotes || 'Attended site, diagnosed defect, and completed remedial works.'
      ).slice(0, 3000),
      resolvedDateTime: resolvedIso.slice(0, 64),
      resolutionNotes: (
        callout.resolutionNotes || 'Works completed, tested under load, and signed off.'
      ).slice(0, 3000),
      signedOffBy: (callout.signedOffBy || actorName || 'Estates Team').slice(0, 128),
      updatedAt: ctx.nowIso,
      updatedBy: actorName.slice(0, 128),
    };
    delete next.unresolvedReason;
    delete next.partsRequired;
    delete next.nextScheduledVisit;
    delete next.temporaryMitigations;

    return { callout: next, changed: true };
  }

  // Current month -> ongoing
  if (callout.status === 'ongoing' && callout.isResolved === false) {
    return { callout, changed: false };
  }

  const attendedIso =
    callout.attendedDateTime || deriveTimestampOffsetIso(callout.calloutDateTime, 60, ctx.nowIso);

  const next: CalloutRecord = {
    ...callout,
    status: 'ongoing',
    isResolved: false,
    contractorAttended: true,
    attendedDateTime: attendedIso.slice(0, 64),
    attendingEngineerName: (callout.attendingEngineerName || 'Duty Engineer').slice(0, 128),
    engineerNotes: (
      callout.engineerNotes || 'Engineer attended and remedial works are currently ongoing.'
    ).slice(0, 3000),
    updatedAt: ctx.nowIso,
    updatedBy: actorName.slice(0, 128),
  };
  delete next.resolvedDateTime;
  delete next.resolutionNotes;
  delete next.signedOffBy;

  return { callout: next, changed: true };
}

export function normalizeCalloutsList(
  callouts: CalloutRecord[],
  referenceDate: Date = new Date(),
  actorName: string = 'Estates Team'
): { callouts: CalloutRecord[]; changedCallouts: CalloutRecord[] } {
  const ctx = getMonthWindowContext(referenceDate);
  const nextCallouts: CalloutRecord[] = [];
  const changedCallouts: CalloutRecord[] = [];

  for (const c of callouts) {
    const res = normalizeCalloutForCurrentMonth(c, ctx, actorName);
    nextCallouts.push(res.callout);
    if (res.changed) {
      changedCallouts.push(res.callout);
    }
  }

  return { callouts: nextCallouts, changedCallouts };
}

const VALID_REACTIVE_CATEGORIES = new Set([
  'HVAC',
  'Plumbing',
  'Electrical',
  'Fabric',
  'Fire/Safety',
  'Other',
]);

/**
 * Builds a clean, firestore.rules-compliant ReactiveBreakdownJob (preserving immutable id, tenantId, createdAt).
 */
export function buildRulesCompliantReactiveJob(job: ReactiveBreakdownJob): ReactiveBreakdownJob {
  const safeCategory = VALID_REACTIVE_CATEGORIES.has(job.category) ? job.category : 'Other';
  const safeUrgency =
    job.urgency === 'Emergency' || job.urgency === 'Urgent' || job.urgency === 'Routine'
      ? job.urgency
      : 'Routine';
  const safeSource = job.source === 'qr_portal' ? 'qr_portal' : 'manual';
  const safeStatus =
    job.status === 'reported' || job.status === 'ongoing' || job.status === 'completed'
      ? job.status
      : 'reported';

  return stripUndefinedFields({
    id: job.id,
    referenceNumber: (job.referenceNumber || `BRK-${job.id.slice(-4)}`).slice(0, 32),
    tenantId: job.tenantId,
    tenantSlug: job.tenantSlug || 'estates-portal',
    source: safeSource,
    site: (job.site || 'General Site').slice(0, 128),
    location: (job.location || 'General Area').slice(0, 256),
    assetId: job.assetId ? job.assetId.slice(0, 128) : undefined,
    assetCode: job.assetCode ? job.assetCode.slice(0, 64) : undefined,
    assetDescription: job.assetDescription ? job.assetDescription.slice(0, 300) : undefined,
    category: safeCategory,
    urgency: safeUrgency,
    description: (
      job.description && job.description.trim().length >= 3
        ? job.description
        : 'Reactive breakdown job'
    ).slice(0, 2000),
    reporterName: job.reporterName ? job.reporterName.slice(0, 120) : undefined,
    reporterEmail: job.reporterEmail ? job.reporterEmail.slice(0, 200) : undefined,
    photoThumbnail: job.photoThumbnail,
    status: safeStatus,
    assignedEngineerId: job.assignedEngineerId ? job.assignedEngineerId.slice(0, 128) : undefined,
    assignedEngineerUsername: job.assignedEngineerUsername
      ? job.assignedEngineerUsername.slice(0, 64)
      : undefined,
    assignedEngineerName: job.assignedEngineerName
      ? job.assignedEngineerName.slice(0, 128)
      : undefined,
    assignedAt: job.assignedAt ? job.assignedAt.slice(0, 64) : undefined,
    assignedBy: job.assignedBy ? job.assignedBy.slice(0, 128) : undefined,
    isPaused: Boolean(job.isPaused),
    pauseReason: job.pauseReason ? job.pauseReason.slice(0, 128) : undefined,
    accumulatedWorkSeconds: Math.min(
      31536000,
      Math.max(0, Math.floor(Number(job.accumulatedWorkSeconds) || 0))
    ),
    activeTimerStartedAt: job.activeTimerStartedAt
      ? job.activeTimerStartedAt.slice(0, 64)
      : undefined,
    startedAt: job.startedAt ? job.startedAt.slice(0, 64) : undefined,
    pausedAt: job.pausedAt ? job.pausedAt.slice(0, 64) : undefined,
    completedAt: job.completedAt ? job.completedAt.slice(0, 64) : undefined,
    completionSummary: job.completionSummary ? job.completionSummary.slice(0, 1500) : undefined,
    escalatedCalloutId: job.escalatedCalloutId ? job.escalatedCalloutId.slice(0, 128) : undefined,
    notes: Array.isArray(job.notes) ? job.notes.slice(-50) : [],
    createdAt: job.createdAt,
    updatedAt: job.updatedAt.slice(0, 64),
    updatedBy: job.updatedBy ? job.updatedBy.slice(0, 128) : undefined,
  }) as unknown as ReactiveBreakdownJob;
}

/**
 * Normalizes a ReactiveBreakdownJob so that:
 * - Past-month jobs (< monthStartIso) are completed.
 * - Current-month jobs are ongoing.
 * - Future-month jobs (> monthEndIso) remain untouched.
 */
export function normalizeReactiveJobForCurrentMonth(
  job: ReactiveBreakdownJob,
  ctx: MonthWindowContext,
  actorName: string = 'Estates Team'
): { job: ReactiveBreakdownJob; changed: boolean } {
  const jobDate = extractIsoDatePart(job.createdAt);
  const period = classifyIsoDatePeriod(jobDate, ctx);

  if (period === 'future') {
    return { job, changed: false };
  }

  if (period === 'past') {
    if (job.status === 'completed' && !job.isPaused) {
      return { job, changed: false };
    }

    const startedIso = job.startedAt || deriveTimestampOffsetIso(job.createdAt, 30, ctx.nowIso);
    const completedIso = job.completedAt || deriveTimestampOffsetIso(job.createdAt, 120, ctx.nowIso);

    const next = buildRulesCompliantReactiveJob({
      ...job,
      status: 'completed',
      isPaused: false,
      pauseReason: undefined,
      pausedAt: undefined,
      activeTimerStartedAt: undefined,
      startedAt: startedIso,
      completedAt: completedIso,
      accumulatedWorkSeconds:
        (Number(job.accumulatedWorkSeconds) || 0) > 0 ? job.accumulatedWorkSeconds : 1800,
      completionSummary:
        job.completionSummary?.trim() || 'Remedial work completed and signed off.',
      updatedAt: ctx.nowIso,
      updatedBy: actorName.slice(0, 128),
    });

    return { job: next, changed: true };
  }

  // Current month -> ongoing
  if (job.status === 'ongoing') {
    return { job, changed: false };
  }

  const startedIso = job.startedAt || deriveTimestampOffsetIso(job.createdAt, 15, ctx.nowIso);
  const next = buildRulesCompliantReactiveJob({
    ...job,
    status: 'ongoing',
    isPaused: false,
    pauseReason: undefined,
    pausedAt: undefined,
    completedAt: undefined,
    completionSummary: undefined,
    startedAt: startedIso,
    activeTimerStartedAt: job.activeTimerStartedAt || ctx.nowIso,
    updatedAt: ctx.nowIso,
    updatedBy: actorName.slice(0, 128),
  });

  return { job: next, changed: true };
}

export function normalizeReactiveJobsList(
  jobs: ReactiveBreakdownJob[],
  referenceDate: Date = new Date(),
  actorName: string = 'Estates Team'
): { jobs: ReactiveBreakdownJob[]; changedJobs: ReactiveBreakdownJob[] } {
  const ctx = getMonthWindowContext(referenceDate);
  const nextJobs: ReactiveBreakdownJob[] = [];
  const changedJobs: ReactiveBreakdownJob[] = [];

  for (const j of jobs) {
    const res = normalizeReactiveJobForCurrentMonth(j, ctx, actorName);
    nextJobs.push(res.job);
    if (res.changed) {
      changedJobs.push(res.job);
    }
  }

  return { jobs: nextJobs, changedJobs };
}

/**
 * Normalizes a PersonalJob (My Jobs) so that:
 * - Past-month jobs (< monthStartIso) have stage 'completed'.
 * - Current-month jobs have stage 'ongoing'.
 * - Future-month jobs (> monthEndIso) remain untouched.
 */
export function normalizePersonalJobForCurrentMonth(
  job: PersonalJob,
  ctx: MonthWindowContext
): { job: PersonalJob; changed: boolean } {
  const effectiveDate = extractIsoDatePart(job.dueDate) || extractIsoDatePart(job.createdAt);
  const period = classifyIsoDatePeriod(effectiveDate, ctx);

  if (period === 'future') {
    return { job, changed: false };
  }

  if (period === 'past') {
    if (job.stage === 'completed') {
      return { job, changed: false };
    }
    return {
      job: {
        ...job,
        stage: 'completed',
        completedAt: job.completedAt || ctx.nowIso,
        updatedAt: ctx.nowIso,
      },
      changed: true,
    };
  }

  // Current month -> ongoing
  if (job.stage === 'ongoing' && !job.completedAt) {
    return { job, changed: false };
  }

  const next: PersonalJob = {
    ...job,
    stage: 'ongoing',
    updatedAt: ctx.nowIso,
  };
  delete next.completedAt;
  return { job: next, changed: true };
}

export function normalizePersonalJobsList(
  jobs: PersonalJob[],
  referenceDate: Date = new Date()
): { jobs: PersonalJob[]; changedJobs: PersonalJob[] } {
  const ctx = getMonthWindowContext(referenceDate);
  const nextJobs: PersonalJob[] = [];
  const changedJobs: PersonalJob[] = [];

  for (const j of jobs) {
    const res = normalizePersonalJobForCurrentMonth(j, ctx);
    nextJobs.push(res.job);
    if (res.changed) {
      changedJobs.push(res.job);
    }
  }

  return { jobs: nextJobs, changedJobs };
}

/**
 * Normalizes a PublicReactiveReport (QR Portal submissions) for current-month rules.
 */
export function normalizePublicReportForCurrentMonth(
  report: PublicReactiveReport,
  ctx: MonthWindowContext
): { report: PublicReactiveReport; changed: boolean } {
  const reportDate = extractIsoDatePart(report.createdAt);
  const period = classifyIsoDatePeriod(reportDate, ctx);

  if (period === 'future') {
    return { report, changed: false };
  }

  const targetStatus: PublicReactiveReport['status'] = period === 'past' ? 'closed' : 'ongoing';
  if (report.status === targetStatus) {
    return { report, changed: false };
  }

  return {
    report: stripUndefinedFields({
      ...report,
      status: targetStatus,
      updatedAt: ctx.nowIso,
    } as unknown as Record<string, unknown>) as unknown as PublicReactiveReport,
    changed: true,
  };
}
