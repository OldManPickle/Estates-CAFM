import { AssetItem, PPMFrequency, SFG20Tier } from '../types';
import { getTodayIsoDate, isAssetInactiveForPpm, isValidIsoDate } from './ppmCompletion';

export type TrendScopeFilter = 'all' | 'Statutory' | 'Mandatory';

export interface HistoricalTrendPeriod {
  id: string;
  label: string;
  shortLabel: string;
  dateRangeLabel: string;
  startIso: string;
  endIso: string;
  isCurrentMonth: boolean;
  completionRate: number; // 0-100
  statutoryRate: number; // 0-100
  dueCount: number;
  completedCount: number;
  overdueCount: number;
  loggedCompletions: number;
  /** Percentage-point delta compared to the immediately preceding period */
  deltaFromPrior: number | null;
}

export interface PpmHistoricalTrendSummary {
  periods: HistoricalTrendPeriod[]; // 4 previous quarters + current month
  quarters: HistoricalTrendPeriod[]; // The 4 previous quarters only
  currentMonth: HistoricalTrendPeriod;
  previousQuarter: HistoricalTrendPeriod;
  fourQuarterAvgRate: number;
  deltaVsPreviousQuarter: number;
  deltaVsFourQuarterAvg: number;
  totalTrackedAssets: number;
  totalLoggedCompletionsWindow: number;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatIso(year: number, monthIndex: number, day: number): string {
  const dt = new Date(year, monthIndex, day);
  return getTodayIsoDate(dt);
}

function getLastDayOfMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function addMonthsClamped(iso: string, monthsToAdd: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const totalMonths = y * 12 + (m - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const clampedDay = Math.min(d, getLastDayOfMonth(targetYear, targetMonth));
  return formatIso(targetYear, targetMonth, clampedDay);
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return getTodayIsoDate(dt);
}

function getFrequencyStepMonths(frequency: PPMFrequency): number | null {
  switch (frequency) {
    case 'Daily':
    case 'Weekly':
    case 'Monthly':
      return 1;
    case 'Bi-Monthly':
      return 2;
    case 'Quarterly':
      return 3;
    case 'Semi-Annual':
      return 6;
    case 'Annual':
      return 12;
    case '2-Year':
      return 24;
    case '3-Year':
      return 36;
    case '5-Year':
      return 60;
    case 'None':
    default:
      return null;
  }
}

interface PeriodWindow {
  id: string;
  label: string;
  shortLabel: string;
  dateRangeLabel: string;
  startIso: string;
  endIso: string;
  isCurrentMonth: boolean;
}

function buildComparisonWindows(referenceDate: Date): PeriodWindow[] {
  const year = referenceDate.getFullYear();
  const monthIndex = referenceDate.getMonth(); // 0..11
  const currentQuarterIndex = Math.floor(monthIndex / 3); // 0..3
  const todayIso = getTodayIsoDate(referenceDate);

  const windows: PeriodWindow[] = [];

  // 4 completed previous quarters in chronological order (oldest -> most recent)
  for (let offset = 4; offset >= 1; offset -= 1) {
    const absQuarter = year * 4 + currentQuarterIndex - offset;
    const qYear = Math.floor(absQuarter / 4);
    const qIdx = ((absQuarter % 4) + 4) % 4; // 0..3
    const startMonth = qIdx * 3;
    const endMonth = startMonth + 2;
    const startIso = formatIso(qYear, startMonth, 1);
    const endIso = formatIso(qYear, endMonth, getLastDayOfMonth(qYear, endMonth));
    const qNum = qIdx + 1;

    windows.push({
      id: `${qYear}-Q${qNum}`,
      label: `Q${qNum} ${qYear}`,
      shortLabel: `Q${qNum} '${String(qYear).slice(-2)}`,
      dateRangeLabel: `${MONTH_SHORT[startMonth]}–${MONTH_SHORT[endMonth]} ${qYear}`,
      startIso,
      endIso,
      isCurrentMonth: false,
    });
  }

  // Current month focal period
  const monthStartIso = formatIso(year, monthIndex, 1);
  const monthEndIso = formatIso(year, monthIndex, getLastDayOfMonth(year, monthIndex));
  const monthName = MONTH_SHORT[monthIndex];

  windows.push({
    id: `${year}-${String(monthIndex + 1).padStart(2, '0')}`,
    label: `${monthName} ${year}`,
    shortLabel: `${monthName} '${String(year).slice(-2)}`,
    dateRangeLabel: `${monthName} 1–${referenceDate.getDate()}, ${year} (MTD)`,
    startIso: monthStartIso,
    endIso: todayIso > monthEndIso ? monthEndIso : monthEndIso,
    isCurrentMonth: true,
  });

  return windows;
}

function collectAssetCompletionDates(asset: AssetItem): string[] {
  const seen = new Set<string>();
  if (Array.isArray(asset.maintenanceLogs)) {
    for (const log of asset.maintenanceLogs) {
      const iso = (log.completedDate || '').trim().slice(0, 10);
      if (isValidIsoDate(iso)) seen.add(iso);
    }
  }
  const lastDone = (asset.lastCompletedDate || '').trim().slice(0, 10);
  if (isValidIsoDate(lastDone)) {
    seen.add(lastDone);
  }
  return Array.from(seen).sort();
}

/**
 * Checks whether an asset has a projected scheduled due date within [startIso, endIso]
 * based on its anchor date and PPM frequency.
 */
function findProjectedDueDateInWindow(
  anchorIso: string,
  stepMonths: number,
  startIso: string,
  endIso: string
): string | null {
  if (anchorIso >= startIso && anchorIso <= endIso) {
    return anchorIso;
  }

  if (anchorIso > endIso) {
    // Walk backward from anchor until <= endIso
    let cursor = anchorIso;
    for (let i = 0; i < 60; i += 1) {
      cursor = addMonthsClamped(cursor, -stepMonths);
      if (cursor >= startIso && cursor <= endIso) return cursor;
      if (cursor < startIso) return null;
    }
    return null;
  }

  // anchorIso < startIso: walk forward
  let cursor = anchorIso;
  for (let i = 0; i < 60; i += 1) {
    cursor = addMonthsClamped(cursor, stepMonths);
    if (cursor >= startIso && cursor <= endIso) return cursor;
    if (cursor > endIso) return null;
  }
  return null;
}

/**
 * Computes deterministic historical PPM completion rates comparing the current calendar month
 * against the four preceding quarters directly from real estate asset schedules & maintenance logs.
 */
export function buildPpmHistoricalTrend(
  assets: AssetItem[],
  scope: TrendScopeFilter = 'all',
  referenceDate: Date = new Date()
): PpmHistoricalTrendSummary {
  const todayIso = getTodayIsoDate(referenceDate);
  const windows = buildComparisonWindows(referenceDate);

  // Filter active physical assets in requested scope
  const trackedAssets = assets.filter((asset) => {
    if (asset.isVirtualParent || isAssetInactiveForPpm(asset)) return false;
    const tier: SFG20Tier =
      asset.sfg20Tier === 'Statutory' || asset.sfg20Tier === 'Mandatory'
        ? asset.sfg20Tier
        : 'Discretionary';
    if (scope === 'Statutory' && tier !== 'Statutory') return false;
    if (scope === 'Mandatory' && tier !== 'Mandatory') return false;
    return true;
  });

  // Pre-extract dates once per asset for fast O(N * 5) aggregation
  const prepared = trackedAssets.map((asset) => {
    const nextDue = (asset.nextDueDate || '').trim().slice(0, 10);
    const validNextDue = isValidIsoDate(nextDue) ? nextDue : null;
    const completionDates = collectAssetCompletionDates(asset);
    const latestCompletion =
      completionDates.length > 0 ? completionDates[completionDates.length - 1] : null;
    const stepMonths = getFrequencyStepMonths(asset.ppmFrequency);
    const isStatutory = asset.sfg20Tier === 'Statutory';
    return {
      asset,
      validNextDue,
      completionDates,
      latestCompletion,
      stepMonths,
      isStatutory,
    };
  });

  let totalLoggedCompletionsWindow = 0;

  const rawPeriods: HistoricalTrendPeriod[] = windows.map((win) => {
    let dueCount = 0;
    let completedCount = 0;
    let statutoryDue = 0;
    let statutoryCompleted = 0;
    let loggedCompletions = 0;

    // 14-day early completion grace window before period start
    const graceStartIso = addDays(win.startIso, -14);
    const evaluationEndIso = win.isCurrentMonth ? todayIso : win.endIso;

    for (const item of prepared) {
      const { validNextDue, completionDates, latestCompletion, stepMonths, isStatutory } = item;

      // Count explicit sign-offs logged inside this period window
      const completionsInWindow = completionDates.filter(
        (dt) => dt >= win.startIso && dt <= evaluationEndIso
      );
      if (completionsInWindow.length > 0) {
        loggedCompletions += completionsInWindow.length;
      }

      const hasCompletionForWindow = completionDates.some(
        (dt) => dt >= graceStartIso && dt <= evaluationEndIso
      );

      if (win.isCurrentMonth) {
        // Current month: evaluate live scheduled portfolio + assets completed this month
        if (!validNextDue && completionsInWindow.length === 0) continue;

        const isDueInMonthOrOverdue =
          Boolean(validNextDue && validNextDue <= win.endIso) || completionsInWindow.length > 0;

        if (!isDueInMonthOrOverdue) {
          // On-schedule asset with future due date outside current month still contributes to live compliance posture
          dueCount += 1;
          completedCount += 1;
          if (isStatutory) {
            statutoryDue += 1;
            statutoryCompleted += 1;
          }
          continue;
        }

        dueCount += 1;
        const isSatisfied =
          completionsInWindow.length > 0 || Boolean(validNextDue && validNextDue >= todayIso);
        if (isSatisfied) {
          completedCount += 1;
        }
        if (isStatutory) {
          statutoryDue += 1;
          if (isSatisfied) statutoryCompleted += 1;
        }
        continue;
      }

      // Historical completed quarter evaluation
      const anchor = validNextDue || latestCompletion;
      if (!anchor) continue;

      const projectedDue =
        stepMonths !== null
          ? findProjectedDueDateInWindow(anchor, stepMonths, win.startIso, win.endIso)
          : validNextDue && validNextDue >= win.startIso && validNextDue <= win.endIso
          ? validNextDue
          : null;

      // Asset was already stalled overdue before/during this quarter without clearing it
      const stalledOverdueInQuarter = Boolean(validNextDue && validNextDue <= win.endIso);

      if (!projectedDue && !stalledOverdueInQuarter && completionsInWindow.length === 0) {
        continue;
      }

      dueCount += 1;

      const wasCompletedInQuarter =
        hasCompletionForWindow ||
        Boolean(validNextDue && validNextDue > win.endIso) ||
        Boolean(projectedDue && latestCompletion && latestCompletion >= projectedDue);

      if (wasCompletedInQuarter) {
        completedCount += 1;
      }
      if (isStatutory) {
        statutoryDue += 1;
        if (wasCompletedInQuarter) statutoryCompleted += 1;
      }
    }

    totalLoggedCompletionsWindow += loggedCompletions;

    const completionRate =
      dueCount > 0 ? Math.round((completedCount / dueCount) * 100) : 100;
    const statutoryRate =
      statutoryDue > 0 ? Math.round((statutoryCompleted / statutoryDue) * 100) : 100;

    return {
      id: win.id,
      label: win.label,
      shortLabel: win.shortLabel,
      dateRangeLabel: win.dateRangeLabel,
      startIso: win.startIso,
      endIso: win.endIso,
      isCurrentMonth: win.isCurrentMonth,
      completionRate,
      statutoryRate,
      dueCount,
      completedCount,
      overdueCount: Math.max(0, dueCount - completedCount),
      loggedCompletions,
      deltaFromPrior: null,
    };
  });

  // Attach period-over-period percentage-point deltas
  const periods = rawPeriods.map((period, idx) => ({
    ...period,
    deltaFromPrior: idx === 0 ? null : period.completionRate - rawPeriods[idx - 1].completionRate,
  }));

  const quarters = periods.slice(0, 4);
  const currentMonth = periods[periods.length - 1];
  const previousQuarter = quarters[quarters.length - 1];

  const quartersWithObligations = quarters.filter((q) => q.dueCount > 0);
  const avgBasis = quartersWithObligations.length > 0 ? quartersWithObligations : quarters;
  const fourQuarterAvgRate = Math.round(
    avgBasis.reduce((sum, q) => sum + q.completionRate, 0) / Math.max(1, avgBasis.length)
  );

  return {
    periods,
    quarters,
    currentMonth,
    previousQuarter,
    fourQuarterAvgRate,
    deltaVsPreviousQuarter: currentMonth.completionRate - previousQuarter.completionRate,
    deltaVsFourQuarterAvg: currentMonth.completionRate - fourQuarterAvgRate,
    totalTrackedAssets: trackedAssets.length,
    totalLoggedCompletionsWindow,
  };
}
