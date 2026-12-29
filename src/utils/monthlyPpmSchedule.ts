import {
  AssetItem,
  ContractorSupplier,
  PPMTaskRecord,
} from '../types';
import { generateAnnualPpmSchedule } from './ppmScheduler';
import { getAssetPpmCompletionForMonth } from './ppmCompletion';
import { doesAssetMatchContractor } from './storage';

export type ServicingGroupKind =
  | 'contractor'
  | 'in_house'
  | 'unlisted_contractor'
  | 'unassigned';

export interface ScheduledAssetEntry {
  task: PPMTaskRecord;
  asset: AssetItem;
  isOverdue: boolean;
  isCompletedForMonth: boolean;
  completedDateForMonth?: string;
  completedByForMonth?: string;
  assignedLabel: string;
}

export interface MonthlyContractorGroup {
  key: string;
  kind: ServicingGroupKind;
  displayName: string;
  contractor: ContractorSupplier | null;
  tradeCategory: string;
  primaryContactName?: string;
  email?: string;
  officePhone?: string;
  emergencyPhone?: string;
  slaLevel?: string;
  accountNumber?: string;
  entries: ScheduledAssetEntry[];
  uniqueAssetCount: number;
  completedAssetCount: number;
  remainingAssetCount: number;
  isGroupComplete: boolean;
  taskCount: number;
  statutoryCount: number;
  mandatoryCount: number;
  discretionaryCount: number;
  majorAnnualCount: number;
  overdueCount: number;
  totalEstimatedHours: number;
  buildings: string[];
}

export interface RollingMonthBucket {
  id: string; // YYYY-MM
  year: number;
  month: number; // 1-12
  shortLabel: string; // e.g. "Apr"
  monthName: string; // e.g. "April"
  fullLabel: string; // e.g. "April 2026"
  shortYearLabel: string; // e.g. "Apr 2026"
  isCurrentMonth: boolean;
  groups: MonthlyContractorGroup[];
  totalTasks: number;
  uniqueAssetsCount: number;
  completedAssetsCount: number;
  remainingAssetsCount: number;
  servicingCompaniesCount: number;
  unassignedCount: number;
  statutoryCount: number;
  mandatoryCount: number;
  majorAnnualCount: number;
  overdueCount: number;
  totalEstimatedHours: number;
}

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTH_FULL_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const UNASSIGNED_PATTERN = /^(unassigned|none|tbc|tbd|n\/a|-|unknown)$/i;
const IN_HOUSE_PATTERN =
  /^(in[\s-]?house|internal|estates(\s+team|\s+maintenance|\s+staff|\s+department)?|facilities\s+team)/i;

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface ResolvedServicingMeta {
  key: string;
  kind: ServicingGroupKind;
  displayName: string;
  contractor: ContractorSupplier | null;
  tradeCategory: string;
}

function resolveServicingGroup(
  asset: AssetItem,
  contractors: ContractorSupplier[],
  assignedOverride?: string
): ResolvedServicingMeta {
  const rawAssigned = (assignedOverride !== undefined ? assignedOverride : asset.assignedTo || '').trim();

  if (!rawAssigned || UNASSIGNED_PATTERN.test(rawAssigned)) {
    return {
      key: '__unassigned__',
      kind: 'unassigned',
      displayName: 'Unassigned Servicing',
      contractor: null,
      tradeCategory: 'Contractor Assignment Needed',
    };
  }

  if (IN_HOUSE_PATTERN.test(rawAssigned)) {
    return {
      key: '__in_house__',
      kind: 'in_house',
      displayName: 'In-House Estates Team',
      contractor: null,
      tradeCategory: 'Internal Estates Maintenance',
    };
  }

  const normalizedRaw = rawAssigned.toLowerCase();

  // 1. Exact case-insensitive match first
  let matched = contractors.find(
    (c) => (c.companyName || '').trim().toLowerCase() === normalizedRaw
  );

  // 2. Canonical fuzzy matcher used across the platform
  if (!matched) {
    matched = contractors.find((c) =>
      doesAssetMatchContractor(rawAssigned, c.companyName)
    );
  }

  if (matched) {
    return {
      key: `contractor:${matched.id}`,
      kind: 'contractor',
      displayName: matched.companyName,
      contractor: matched,
      tradeCategory: matched.tradeCategory || 'Specialist Contractor',
    };
  }

  return {
    key: `unlisted:${normalizedRaw}`,
    kind: 'unlisted_contractor',
    displayName: rawAssigned,
    contractor: null,
    tradeCategory: 'Unlisted Servicing Company',
  };
}

function groupSortPriority(kind: ServicingGroupKind): number {
  switch (kind) {
    case 'contractor':
      return 0;
    case 'unlisted_contractor':
      return 1;
    case 'in_house':
      return 2;
    case 'unassigned':
      return 3;
  }
}

interface MonthSlot {
  year: number;
  month: number; // 1-12
  id: string; // YYYY-MM
  isCurrentMonth: boolean;
}

function buildPpmScheduleForSlots(
  slots: MonthSlot[],
  assets: AssetItem[],
  contractors: ContractorSupplier[],
  referenceDate: Date = new Date(),
  regimes: import('../types').AssetPpmRegime[] = []
): RollingMonthBucket[] {
  const todayIso = toLocalIsoDate(referenceDate);
  const distinctYears = new Set<number>(slots.map((s) => s.year));

  // Index assets for fast O(1) lookup
  const assetById = new Map<string, AssetItem>();
  for (const asset of assets) {
    assetById.set(asset.id, asset);
  }

  // Generate annual schedules for each distinct calendar year touched by the window
  const tasksByMonthId = new Map<string, PPMTaskRecord[]>();
  for (const slot of slots) {
    tasksByMonthId.set(slot.id, []);
  }

  for (const year of distinctYears) {
    const annualTasks = generateAnnualPpmSchedule(assets, year, regimes);
    for (const task of annualTasks) {
      const monthId = `${year}-${String(task.scheduled_month).padStart(2, '0')}`;
      const bucketList = tasksByMonthId.get(monthId);
      if (bucketList) {
        bucketList.push(task);
      }
    }
  }

  // Build each month bucket grouped by servicing company
  return slots.map((slot) => {
    const monthTasks = tasksByMonthId.get(slot.id) || [];
    const groupMap = new Map<
      string,
      {
        meta: ResolvedServicingMeta;
        entries: ScheduledAssetEntry[];
        assetIds: Set<string>;
        completedAssetIds: Set<string>;
        buildingsSet: Set<string>;
        statutoryCount: number;
        mandatoryCount: number;
        discretionaryCount: number;
        majorAnnualCount: number;
        overdueCount: number;
        totalEstimatedHours: number;
      }
    >();

    const monthAssetIds = new Set<string>();
    const monthCompletedAssetIds = new Set<string>();
    let monthStatutory = 0;
    let monthMandatory = 0;
    let monthMajorAnnual = 0;
    let monthOverdue = 0;
    let monthHours = 0;

    for (const task of monthTasks) {
      const asset = assetById.get(task.asset_id);
      if (!asset) continue;

      const meta = resolveServicingGroup(
        asset,
        contractors,
        task.regime_id ? task.assigned_to : undefined
      );
      const monthCompletion = getAssetPpmCompletionForMonth(asset, slot.id, task.regime_id);
      const effectiveDueDate = task.regime_id ? task.next_service_date || task.target_date : asset.nextDueDate;
      const isOverdue =
        !monthCompletion.isCompleted && Boolean(effectiveDueDate && effectiveDueDate < todayIso);
      const entry: ScheduledAssetEntry = {
        task,
        asset,
        isOverdue,
        isCompletedForMonth: monthCompletion.isCompleted,
        completedDateForMonth: monthCompletion.completedDate,
        completedByForMonth: monthCompletion.performedBy,
        assignedLabel: meta.displayName,
      };

      let groupState = groupMap.get(meta.key);
      if (!groupState) {
        groupState = {
          meta,
          entries: [],
          assetIds: new Set<string>(),
          completedAssetIds: new Set<string>(),
          buildingsSet: new Set<string>(),
          statutoryCount: 0,
          mandatoryCount: 0,
          discretionaryCount: 0,
          majorAnnualCount: 0,
          overdueCount: 0,
          totalEstimatedHours: 0,
        };
        groupMap.set(meta.key, groupState);
      }

      groupState.entries.push(entry);
      groupState.assetIds.add(asset.id);
      monthAssetIds.add(asset.id);
      if (monthCompletion.isCompleted) {
        groupState.completedAssetIds.add(asset.id);
        monthCompletedAssetIds.add(asset.id);
      }

      const buildingLabel = (asset.building || task.building || '').trim();
      if (buildingLabel) {
        groupState.buildingsSet.add(buildingLabel);
      }

      const tier = asset.sfg20Tier || task.sfg20_tier;
      if (tier === 'Statutory') {
        groupState.statutoryCount += 1;
        monthStatutory += 1;
      } else if (tier === 'Mandatory') {
        groupState.mandatoryCount += 1;
        monthMandatory += 1;
      } else {
        groupState.discretionaryCount += 1;
      }

      if (task.is_major_annual) {
        groupState.majorAnnualCount += 1;
        monthMajorAnnual += 1;
      }

      if (isOverdue) {
        groupState.overdueCount += 1;
        monthOverdue += 1;
      }

      const estHours = Number(task.estimated_hours ?? asset.estimatedHours ?? 0) || 0;
      groupState.totalEstimatedHours += estHours;
      monthHours += estHours;
    }

    const groups: MonthlyContractorGroup[] = Array.from(groupMap.values())
      .map((state) => {
        // Sort assets inside each company: Statutory -> Major Annual -> Target Date -> Asset Code
        const sortedEntries = [...state.entries].sort((a, b) => {
          const tierScore = (t: string) => (t === 'Statutory' ? 0 : t === 'Mandatory' ? 1 : 2);
          const tierDiff = tierScore(a.asset.sfg20Tier) - tierScore(b.asset.sfg20Tier);
          if (tierDiff !== 0) return tierDiff;
          if (Boolean(b.task.is_major_annual) !== Boolean(a.task.is_major_annual)) {
            return b.task.is_major_annual ? 1 : -1;
          }
          const dateDiff = (a.task.target_date || '').localeCompare(b.task.target_date || '');
          if (dateDiff !== 0) return dateDiff;
          return (a.asset.assetCode || '').localeCompare(b.asset.assetCode || '');
        });

        const c = state.meta.contractor;
        const uniqueAssetCount = state.assetIds.size;
        const completedAssetCount = state.completedAssetIds.size;
        const remainingAssetCount = Math.max(0, uniqueAssetCount - completedAssetCount);
        return {
          key: state.meta.key,
          kind: state.meta.kind,
          displayName: state.meta.displayName,
          contractor: c,
          tradeCategory: state.meta.tradeCategory,
          primaryContactName: c?.primaryContactName || undefined,
          email: c?.email || undefined,
          officePhone: c?.officePhone || undefined,
          emergencyPhone: c?.emergencyPhone || undefined,
          slaLevel: c?.slaLevel || undefined,
          accountNumber: c?.accountNumber || undefined,
          entries: sortedEntries,
          uniqueAssetCount,
          completedAssetCount,
          remainingAssetCount,
          isGroupComplete: uniqueAssetCount > 0 && remainingAssetCount === 0,
          taskCount: sortedEntries.length,
          statutoryCount: state.statutoryCount,
          mandatoryCount: state.mandatoryCount,
          discretionaryCount: state.discretionaryCount,
          majorAnnualCount: state.majorAnnualCount,
          overdueCount: state.overdueCount,
          totalEstimatedHours: Math.round(state.totalEstimatedHours * 10) / 10,
          buildings: Array.from(state.buildingsSet).sort((a, b) => a.localeCompare(b)),
        };
      })
      .sort((a, b) => {
        const kindDiff = groupSortPriority(a.kind) - groupSortPriority(b.kind);
        if (kindDiff !== 0) return kindDiff;
        if (b.statutoryCount !== a.statutoryCount) return b.statutoryCount - a.statutoryCount;
        if (b.taskCount !== a.taskCount) return b.taskCount - a.taskCount;
        return a.displayName.localeCompare(b.displayName);
      });

    const servicingCompaniesCount = groups.filter((g) => g.kind !== 'unassigned').length;
    const unassignedGroup = groups.find((g) => g.kind === 'unassigned');

    const shortLabel = MONTH_SHORT_NAMES[slot.month - 1];
    const monthName = MONTH_FULL_NAMES[slot.month - 1];
    const uniqueAssetsCount = monthAssetIds.size;
    const completedAssetsCount = monthCompletedAssetIds.size;

    return {
      id: slot.id,
      year: slot.year,
      month: slot.month,
      shortLabel,
      monthName,
      fullLabel: `${monthName} ${slot.year}`,
      shortYearLabel: `${shortLabel} ${slot.year}`,
      isCurrentMonth: slot.isCurrentMonth,
      groups,
      totalTasks: monthTasks.length,
      uniqueAssetsCount,
      completedAssetsCount,
      remainingAssetsCount: Math.max(0, uniqueAssetsCount - completedAssetsCount),
      servicingCompaniesCount,
      unassignedCount: unassignedGroup ? unassignedGroup.taskCount : 0,
      statutoryCount: monthStatutory,
      mandatoryCount: monthMandatory,
      majorAnnualCount: monthMajorAnnual,
      overdueCount: monthOverdue,
      totalEstimatedHours: Math.round(monthHours * 10) / 10,
    };
  });
}

/**
 * Generates a rolling 12-month PPM schedule starting from the current calendar month,
 * grouping every scheduled asset (or multi-frequency regime) under its linked servicing company.
 */
export function buildRolling12MonthPpmSchedule(
  assets: AssetItem[],
  contractors: ContractorSupplier[],
  referenceDate: Date = new Date(),
  regimes: import('../types').AssetPpmRegime[] = []
): RollingMonthBucket[] {
  const startYear = referenceDate.getFullYear();
  const startMonthIndex = referenceDate.getMonth(); // 0-11
  const slots: MonthSlot[] = [];

  for (let offset = 0; offset < 12; offset++) {
    const slotDate = new Date(startYear, startMonthIndex + offset, 1);
    const year = slotDate.getFullYear();
    const month = slotDate.getMonth() + 1;
    slots.push({
      year,
      month,
      id: `${year}-${String(month).padStart(2, '0')}`,
      isCurrentMonth: offset === 0,
    });
  }

  return buildPpmScheduleForSlots(slots, assets, contractors, referenceDate, regimes);
}

/**
 * Generates a full calendar-year (Jan–Dec) PPM schedule for `targetYear` (defaults to current year),
 * showing all completed year-to-date PPMs, active current-month visits, and remaining upcoming months.
 */
export function buildCalendarYearPpmSchedule(
  assets: AssetItem[],
  contractors: ContractorSupplier[],
  targetYear?: number,
  referenceDate: Date = new Date(),
  regimes: import('../types').AssetPpmRegime[] = []
): RollingMonthBucket[] {
  const year = targetYear ?? referenceDate.getFullYear();
  const currentYear = referenceDate.getFullYear();
  const currentMonth = referenceDate.getMonth() + 1;
  const slots: MonthSlot[] = [];

  for (let month = 1; month <= 12; month++) {
    slots.push({
      year,
      month,
      id: `${year}-${String(month).padStart(2, '0')}`,
      isCurrentMonth: year === currentYear && month === currentMonth,
    });
  }

  return buildPpmScheduleForSlots(slots, assets, contractors, referenceDate, regimes);
}

/**
 * Lightweight count of PPM tasks scheduled in the current calendar month (for navigation badges).
 */
export function getCurrentMonthPpmCount(
  assets: AssetItem[],
  referenceDate: Date = new Date(),
  regimes: import('../types').AssetPpmRegime[] = []
): number {
  if (!assets.length) return 0;
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth() + 1;
  const annual = generateAnnualPpmSchedule(assets, year, regimes);
  let count = 0;
  for (const task of annual) {
    if (task.scheduled_month === month) count += 1;
  }
  return count;
}

/**
 * Formats an itemized plain-text monthly contractor brief suitable for clipboard copying or emailing.
 */
export function buildMonthlyContractorBriefText(
  group: MonthlyContractorGroup,
  monthLabel: string,
  organizationName: string
): string {
  const lines: string[] = [];
  lines.push(`${organizationName} — Monthly PPM Servicing Brief`);
  lines.push(`Schedule Month: ${monthLabel}`);
  lines.push(`Servicing Company: ${group.displayName}`);
  if (group.tradeCategory) {
    lines.push(`Trade / Discipline: ${group.tradeCategory}`);
  }
  if (group.accountNumber) {
    lines.push(`Account Reference: ${group.accountNumber}`);
  }
  if (group.primaryContactName) {
    lines.push(`Primary Contact: ${group.primaryContactName}`);
  }
  lines.push(
    `Summary: ${group.taskCount} scheduled task${group.taskCount === 1 ? '' : 's'} | ${group.statutoryCount} Statutory | ${group.totalEstimatedHours.toFixed(1)} est. hrs`
  );
  lines.push('');
  lines.push('Scheduled Assets:');
  lines.push('------------------------------------------------------------');

  group.entries.forEach((entry, index) => {
    const { asset, task } = entry;
    const locationPart = [asset.building, asset.location].filter(Boolean).join(' — ');
    const sfgLabel = [asset.sfg20Tier, asset.sfg20Code].filter(Boolean).join(' / ');
    const permit = (asset.permitRequired || task.permit_required || '').trim();
    const permitText =
      permit && permit.toLowerCase() !== 'none' ? ` | Permit: ${permit}` : '';
    const annualTag = task.is_major_annual ? ' [Major Annual]' : '';

    lines.push(
      `${index + 1}. ${asset.assetCode} — ${asset.assetDescription}${annualTag}`
    );
    lines.push(
      `   Location: ${locationPart || 'Site-wide'} | Frequency: ${task.task_frequency} | Target: ${task.target_date}`
    );
    lines.push(`   Compliance: ${sfgLabel}${permitText}`);
  });

  lines.push('------------------------------------------------------------');
  lines.push(
    'Please confirm engineer attendance dates, site access/permit requirements, and return service certificates upon completion.'
  );

  return lines.join('\n');
}

/**
 * Builds a safe mailto: URI for emailing a contractor's monthly PPM brief.
 * Truncates long bodies cleanly to stay within standard mailto URL limits.
 */
export function buildMonthlyContractorMailto(
  group: MonthlyContractorGroup,
  monthLabel: string,
  organizationName: string
): string {
  const recipient = (group.email || '').trim();
  const subject = `${organizationName} — ${monthLabel} PPM Schedule (${group.displayName} · ${group.taskCount} assets)`;
  const fullBody = buildMonthlyContractorBriefText(group, monthLabel, organizationName);

  const MAX_MAILTO_BODY_CHARS = 1650;
  const safeBody =
    fullBody.length > MAX_MAILTO_BODY_CHARS
      ? `${fullBody.slice(0, MAX_MAILTO_BODY_CHARS)}\n\n[List truncated for email link length — use "Copy Brief" in Estates CAFM to paste the complete ${group.taskCount}-asset schedule.]`
      : fullBody;

  return `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(safeBody)}`;
}
