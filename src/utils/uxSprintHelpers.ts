import type { AssetItem } from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import type { ScheduledAssetEntry } from './monthlyPpmSchedule';
import type { FilteredMonthProjection } from '../components/ppm/ppmScheduleTypes';
import {
  AppViewId,
  canActorAccessNavSection,
  isReactiveJobAssignedToEngineer,
  RbacActorContext,
} from './rbac';

// =============================================================================
// 1. Collapsible Left Workspace Rail Navigation Model (RBAC-Filtered)
// =============================================================================

export type RailNavActionId =
  | AppViewId
  | 'action:visual-map'
  | 'action:board-pack';

export interface RailNavItem {
  id: RailNavActionId;
  label: string;
  shortLabel?: string;
  group: 'COMMAND' | 'PLANT & COMPLIANCE' | 'COMMERCIAL' | 'GOVERNANCE';
  badgeTone?: 'amber' | 'neutral';
  badgeKey?: 'openReactive' | 'expiringDocs' | 'purchaseOrders' | 'contractors' | 'teamMembers' | 'companies';
  requiresAdmin?: boolean;
  requiresSuperAdmin?: boolean;
}

export interface RailNavGroup {
  title: 'COMMAND' | 'PLANT & COMPLIANCE' | 'COMMERCIAL' | 'GOVERNANCE';
  items: RailNavItem[];
}

export const ALL_RAIL_NAV_ITEMS: RailNavItem[] = [
  // COMMAND
  { id: 'home', label: 'Home', group: 'COMMAND' },
  {
    id: 'reactive',
    label: 'Reactive & Dispatch',
    shortLabel: 'Reactive',
    group: 'COMMAND',
    badgeKey: 'openReactive',
    badgeTone: 'amber',
  },
  { id: 'action:visual-map', label: 'Visual Connection Map', shortLabel: 'Visual Map', group: 'COMMAND' },

  // PLANT & COMPLIANCE
  { id: 'table', label: 'Assets & Asset 360°', shortLabel: 'Assets', group: 'PLANT & COMPLIANCE' },
  { id: 'ppm-schedule', label: 'PPM Schedule', shortLabel: 'PPMs', group: 'PLANT & COMPLIANCE' },
  {
    id: 'document-vault',
    label: 'Compliance Vault',
    shortLabel: 'Vault',
    group: 'PLANT & COMPLIANCE',
    badgeKey: 'expiringDocs',
    badgeTone: 'neutral',
  },

  // COMMERCIAL
  {
    id: 'contractors',
    label: 'Contractors',
    group: 'COMMERCIAL',
    badgeKey: 'contractors',
    badgeTone: 'neutral',
  },
  {
    id: 'job-costing',
    label: 'Quotes & POs',
    group: 'COMMERCIAL',
    badgeKey: 'purchaseOrders',
    badgeTone: 'neutral',
  },

  // GOVERNANCE
  {
    id: 'action:board-pack',
    label: 'Board Compliance Pack',
    shortLabel: 'Board Pack',
    group: 'GOVERNANCE',
    requiresAdmin: true,
  },
  {
    id: 'users',
    label: 'Users & Backups',
    shortLabel: 'Users',
    group: 'GOVERNANCE',
    badgeKey: 'teamMembers',
    requiresAdmin: true,
  },
  { id: 'data-hub', label: 'Data & Audit Hub', shortLabel: 'Data Hub', group: 'GOVERNANCE', requiresAdmin: true },
  { id: 'changelog', label: 'Activity Log', shortLabel: 'Activity', group: 'GOVERNANCE', requiresAdmin: true },
  {
    id: 'companies',
    label: 'Platform Console',
    shortLabel: 'Platform',
    group: 'GOVERNANCE',
    badgeKey: 'companies',
    requiresSuperAdmin: true,
  },
];

export function getLeftRailGroupsForActor(actor: RbacActorContext): RailNavGroup[] {
  const isAdmin = actor.baseRole === 'admin' || actor.isSuperAdmin;

  // Standard User self-service portal renders with ZERO sidebar/rail
  if (actor.baseRole === 'standard_user' && !actor.isReadOnlyClientApprover) {
    return [];
  }

  // Engineer gets a strictly stripped mobile/field execution rail
  if (actor.baseRole === 'engineer') {
    const engItems: RailNavItem[] = [
      { id: 'engineer-workspace', label: 'My Shift', group: 'COMMAND', badgeKey: 'openReactive', badgeTone: 'amber' },
      { id: 'ppm-schedule', label: 'Assigned PPMs', group: 'PLANT & COMPLIANCE' },
      { id: 'table', label: 'Asset Specs', group: 'PLANT & COMPLIANCE' },
      { id: 'my-jobs', label: 'My Tasks', group: 'COMMAND' },
    ];
    if (actor.canManageCompliance) {
      engItems.push({ id: 'document-vault', label: 'Compliance Vault', group: 'PLANT & COMPLIANCE' });
    }
    if (actor.canApprovePOs) {
      engItems.push({ id: 'job-costing', label: 'Quotes & POs', group: 'COMMERCIAL' });
    }
    const groupOrder: RailNavGroup['title'][] = ['COMMAND', 'PLANT & COMPLIANCE', 'COMMERCIAL'];
    return groupOrder
      .map((title) => ({ title, items: engItems.filter((i) => i.group === title) }))
      .filter((g) => g.items.length > 0);
  }

  const allowed = ALL_RAIL_NAV_ITEMS.filter((item) => {
    if (item.requiresSuperAdmin) return actor.isSuperAdmin && !actor.isDemoMode;
    if (item.requiresAdmin) return isAdmin;
    if (item.id === 'action:visual-map') return isAdmin;
    if (item.id === 'action:board-pack') return isAdmin;
    return canActorAccessNavSection(item.id as Parameters<typeof canActorAccessNavSection>[0], actor);
  });

  const groupOrder: RailNavGroup['title'][] = [
    'COMMAND',
    'PLANT & COMPLIANCE',
    'COMMERCIAL',
    'GOVERNANCE',
  ];

  return groupOrder
    .map((title) => ({ title, items: allowed.filter((i) => i.group === title) }))
    .filter((g) => g.items.length > 0);
}

// =============================================================================
// 2. Split-Pane Reactive Triage Priority Sorter
// =============================================================================

export interface TriageSortableItem {
  id: string;
  stage: 'reported' | 'ongoing' | 'completed';
  urgency: 'Emergency' | 'Urgent' | 'Routine';
  isUnassigned: boolean;
  isPaused: boolean;
  createdAtMs: number;
  isSlaBreached?: boolean;
}

export function computeTriagePriorityScore(item: TriageSortableItem): number {
  if (item.stage === 'completed') return 0;
  let score = 10;
  if (item.isSlaBreached) score += 1000;
  if (item.urgency === 'Emergency') score += 500;
  else if (item.urgency === 'Urgent') score += 250;
  if (item.isUnassigned) score += 120;
  if (item.isPaused) score += 60;
  return score;
}

export function sortReactiveTriageQueue<T extends TriageSortableItem>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const scoreDiff = computeTriagePriorityScore(b) - computeTriagePriorityScore(a);
    if (scoreDiff !== 0) return scoreDiff;
    // Older open jobs come first (longest waiting)
    return (a.createdAtMs || 0) - (b.createdAtMs || 0);
  });
}

// =============================================================================
// 3. Visual 12-Month PPM Compliance Matrix Grouping & Roll-Up Engine
// =============================================================================

export type ComplianceMatrixGroupBy = 'building' | 'asset_group' | 'contractor';

export type ComplianceMatrixCellState = 'empty' | 'completed' | 'scheduled' | 'due_soon' | 'overdue';

export interface ComplianceMatrixCell {
  monthId: string;
  monthLabel: string;
  totalTasks: number;
  completedCount: number;
  scheduledCount: number;
  dueSoonCount: number;
  overdueCount: number;
  statutoryCount: number;
  state: ComplianceMatrixCellState;
  entries: ScheduledAssetEntry[];
  uniqueAssets: AssetItem[];
  contractorNames: string[];
}

export interface ComplianceMatrixSubRow {
  key: string;
  label: string;
  sfg20Tier: 'Statutory' | 'Mandatory' | 'Discretionary';
  frequencyLabel: string;
  assetCount: number;
  overdueTotal: number;
  dueSoonTotal: number;
  cellsByMonth: Map<string, ComplianceMatrixCell>;
}

export interface ComplianceMatrixParentRow {
  key: string;
  label: string;
  subtitle: string;
  assetCount: number;
  overdueTotal: number;
  dueSoonTotal: number;
  statutoryTotal: number;
  completedTotal: number;
  scheduledTotal: number;
  cellsByMonth: Map<string, ComplianceMatrixCell>;
  subRows: ComplianceMatrixSubRow[];
}

export interface ComplianceMatrixSummary {
  rows: ComplianceMatrixParentRow[];
  statutoryOnTimePct: number;
  overdueStatutoryCount: number;
  dueNext30DaysCount: number;
  scheduledRemainingCount: number;
}

function createEmptyMatrixCell(monthId: string, monthLabel: string): ComplianceMatrixCell {
  return {
    monthId,
    monthLabel,
    totalTasks: 0,
    completedCount: 0,
    scheduledCount: 0,
    dueSoonCount: 0,
    overdueCount: 0,
    statutoryCount: 0,
    state: 'empty',
    entries: [],
    uniqueAssets: [],
    contractorNames: [],
  };
}

function finalizeMatrixCell(cell: ComplianceMatrixCell): ComplianceMatrixCell {
  if (cell.totalTasks === 0) {
    cell.state = 'empty';
    return cell;
  }
  const seenAssets = new Map<string, AssetItem>();
  const contractors = new Set<string>();
  for (const entry of cell.entries) {
    seenAssets.set(entry.asset.id, entry.asset);
    if (entry.assignedLabel) contractors.add(entry.assignedLabel);
  }
  cell.uniqueAssets = Array.from(seenAssets.values());
  cell.contractorNames = Array.from(contractors);

  // Risk-honest aggregation: never average away overdue or due-soon risk
  if (cell.overdueCount > 0) {
    cell.state = 'overdue';
  } else if (cell.dueSoonCount > 0) {
    cell.state = 'due_soon';
  } else if (cell.completedCount > 0 && cell.completedCount >= cell.totalTasks) {
    cell.state = 'completed';
  } else {
    cell.state = 'scheduled';
  }
  return cell;
}

export function buildComplianceMatrixRows(
  months: FilteredMonthProjection[],
  options: {
    groupBy: ComplianceMatrixGroupBy;
    statutoryOnly?: boolean;
    exceptionsOnly?: boolean;
    searchQuery?: string;
    todayIso?: string;
  }
): ComplianceMatrixSummary {
  const {
    groupBy,
    statutoryOnly = false,
    exceptionsOnly = false,
    searchQuery = '',
    todayIso = new Date().toISOString().slice(0, 10),
  } = options;

  const q = searchQuery.trim().toLowerCase();
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`) || Date.now();
  const in30DaysMs = todayMs + 30 * 86400 * 1000;

  let statutoryTotalAll = 0;
  let statutoryOverdueAll = 0;
  let dueNext30DaysAll = 0;
  let scheduledRemainingAll = 0;

  const parentMap = new Map<
    string,
    {
      key: string;
      label: string;
      subtitle: string;
      assetIds: Set<string>;
      overdueTotal: number;
      dueSoonTotal: number;
      statutoryTotal: number;
      completedTotal: number;
      scheduledTotal: number;
      cellsByMonth: Map<string, ComplianceMatrixCell>;
      subRowMap: Map<
        string,
        {
          key: string;
          label: string;
          sfg20Tier: 'Statutory' | 'Mandatory' | 'Discretionary';
          frequencyLabel: string;
          assetIds: Set<string>;
          overdueTotal: number;
          dueSoonTotal: number;
          cellsByMonth: Map<string, ComplianceMatrixCell>;
        }
      >;
    }
  >();

  for (const month of months) {
    const monthId = month.bucket.id;
    const monthLabel = month.bucket.shortLabel || month.bucket.fullLabel;

    for (const group of month.groups) {
      for (const entry of group.entries) {
        const asset = entry.asset;
        const isStatutory = asset.sfg20Tier === 'Statutory';
        if (statutoryOnly && !isStatutory) continue;

        if (q) {
          const hay = `${asset.assetCode} ${asset.assetDescription} ${asset.building} ${asset.assetSystem} ${asset.assetGroup || ''} ${entry.assignedLabel || ''} ${entry.task.regime_name || ''}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }

        const dueIso = entry.task.target_date || asset.nextDueDate || '';
        const dueMs = dueIso ? Date.parse(`${dueIso.slice(0, 10)}T00:00:00Z`) : NaN;
        const isCompleted = Boolean(entry.isCompletedForMonth);
        const isOverdue = !isCompleted && (entry.isOverdue || (!Number.isNaN(dueMs) && dueMs < todayMs));
        const isDueSoon =
          !isCompleted && !isOverdue && !Number.isNaN(dueMs) && dueMs >= todayMs && dueMs <= in30DaysMs;

        if (isStatutory) {
          statutoryTotalAll += 1;
          if (isOverdue) statutoryOverdueAll += 1;
        }
        if (isDueSoon) dueNext30DaysAll += 1;
        if (!isCompleted) scheduledRemainingAll += 1;

        const parentKey =
          groupBy === 'building'
            ? `bld:${asset.building || 'Unassigned Building'}`
            : groupBy === 'asset_group'
            ? `grp:${(asset.parentGroupName || asset.assetGroup || asset.assetSystem || 'General Plant').trim()}`
            : `con:${group.key}`;

        const parentLabel =
          groupBy === 'building'
            ? asset.building || 'Unassigned Building'
            : groupBy === 'asset_group'
            ? (asset.parentGroupName || asset.assetGroup || asset.assetSystem || 'General Plant').trim()
            : group.displayName;

        const parentSubtitle =
          groupBy === 'building'
            ? 'Site compliance roll-up'
            : groupBy === 'asset_group'
            ? asset.building || 'Multi-building plant group'
            : group.tradeCategory || 'Servicing Partner';

        let parent = parentMap.get(parentKey);
        if (!parent) {
          parent = {
            key: parentKey,
            label: parentLabel,
            subtitle: parentSubtitle,
            assetIds: new Set(),
            overdueTotal: 0,
            dueSoonTotal: 0,
            statutoryTotal: 0,
            completedTotal: 0,
            scheduledTotal: 0,
            cellsByMonth: new Map(),
            subRowMap: new Map(),
          };
          parentMap.set(parentKey, parent);
        }

        parent.assetIds.add(asset.id);
        if (isOverdue) parent.overdueTotal += 1;
        if (isDueSoon) parent.dueSoonTotal += 1;
        if (isStatutory) parent.statutoryTotal += 1;
        if (isCompleted) parent.completedTotal += 1;
        else parent.scheduledTotal += 1;

        let pCell = parent.cellsByMonth.get(monthId);
        if (!pCell) {
          pCell = createEmptyMatrixCell(monthId, monthLabel);
          parent.cellsByMonth.set(monthId, pCell);
        }
        pCell.totalTasks += 1;
        if (isCompleted) pCell.completedCount += 1;
        else pCell.scheduledCount += 1;
        if (isOverdue) pCell.overdueCount += 1;
        if (isDueSoon) pCell.dueSoonCount += 1;
        if (isStatutory) pCell.statutoryCount += 1;
        pCell.entries.push(entry);

        // Sub-row grouped by Regime Name or Asset System + SFG20 Tier
        const regimeLabel =
          (entry.task.regime_name || '').trim() ||
          `${asset.assetSystem || 'Plant'} · ${asset.ppmFrequency || 'Annual'}`;
        const subKey = `${parentKey}::${regimeLabel.toLowerCase()}::${asset.sfg20Tier}`;
        let sub = parent.subRowMap.get(subKey);
        if (!sub) {
          sub = {
            key: subKey,
            label: regimeLabel,
            sfg20Tier: asset.sfg20Tier,
            frequencyLabel: entry.task.task_frequency || asset.ppmFrequency || 'Annual',
            assetIds: new Set(),
            overdueTotal: 0,
            dueSoonTotal: 0,
            cellsByMonth: new Map(),
          };
          parent.subRowMap.set(subKey, sub);
        }
        sub.assetIds.add(asset.id);
        if (isOverdue) sub.overdueTotal += 1;
        if (isDueSoon) sub.dueSoonTotal += 1;

        let sCell = sub.cellsByMonth.get(monthId);
        if (!sCell) {
          sCell = createEmptyMatrixCell(monthId, monthLabel);
          sub.cellsByMonth.set(monthId, sCell);
        }
        sCell.totalTasks += 1;
        if (isCompleted) sCell.completedCount += 1;
        else sCell.scheduledCount += 1;
        if (isOverdue) sCell.overdueCount += 1;
        if (isDueSoon) sCell.dueSoonCount += 1;
        if (isStatutory) sCell.statutoryCount += 1;
        sCell.entries.push(entry);
      }
    }
  }

  let rows: ComplianceMatrixParentRow[] = Array.from(parentMap.values()).map((p) => {
    for (const cell of p.cellsByMonth.values()) finalizeMatrixCell(cell);
    let subRows: ComplianceMatrixSubRow[] = Array.from(p.subRowMap.values()).map((s) => {
      for (const cell of s.cellsByMonth.values()) finalizeMatrixCell(cell);
      return {
        key: s.key,
        label: s.label,
        sfg20Tier: s.sfg20Tier,
        frequencyLabel: s.frequencyLabel,
        assetCount: s.assetIds.size,
        overdueTotal: s.overdueTotal,
        dueSoonTotal: s.dueSoonTotal,
        cellsByMonth: s.cellsByMonth,
      };
    });

    if (exceptionsOnly) {
      subRows = subRows.filter((s) => s.overdueTotal > 0 || s.dueSoonTotal > 0);
    }

    subRows.sort((a, b) => {
      if (b.overdueTotal !== a.overdueTotal) return b.overdueTotal - a.overdueTotal;
      if (b.dueSoonTotal !== a.dueSoonTotal) return b.dueSoonTotal - a.dueSoonTotal;
      if (a.sfg20Tier === 'Statutory' && b.sfg20Tier !== 'Statutory') return -1;
      if (b.sfg20Tier === 'Statutory' && a.sfg20Tier !== 'Statutory') return 1;
      return a.label.localeCompare(b.label);
    });

    return {
      key: p.key,
      label: p.label,
      subtitle: p.subtitle,
      assetCount: p.assetIds.size,
      overdueTotal: p.overdueTotal,
      dueSoonTotal: p.dueSoonTotal,
      statutoryTotal: p.statutoryTotal,
      completedTotal: p.completedTotal,
      scheduledTotal: p.scheduledTotal,
      cellsByMonth: p.cellsByMonth,
      subRows,
    };
  });

  if (exceptionsOnly) {
    rows = rows.filter((r) => r.overdueTotal > 0 || r.dueSoonTotal > 0);
  }

  rows.sort((a, b) => {
    if (b.overdueTotal !== a.overdueTotal) return b.overdueTotal - a.overdueTotal;
    if (b.dueSoonTotal !== a.dueSoonTotal) return b.dueSoonTotal - a.dueSoonTotal;
    return b.assetCount - a.assetCount || a.label.localeCompare(b.label);
  });

  const statutoryOnTimePct =
    statutoryTotalAll > 0
      ? Math.round(((statutoryTotalAll - statutoryOverdueAll) / statutoryTotalAll) * 1000) / 10
      : 100;

  return {
    rows,
    statutoryOnTimePct,
    overdueStatutoryCount: statutoryOverdueAll,
    dueNext30DaysCount: dueNext30DaysAll,
    scheduledRemainingCount: scheduledRemainingAll,
  };
}

// =============================================================================
// 4. Engineer "My Shift" Guided Hero Job Selector
// =============================================================================

export function selectHeroShiftJob(
  jobs: ReactiveBreakdownJob[],
  actor: RbacActorContext,
  pinnedHeroJobId?: string | null
): {
  heroJob: ReactiveBreakdownJob | null;
  laterJobs: ReactiveBreakdownJob[];
  completedTodayCount: number;
} {
  const todayPrefix = new Date().toISOString().slice(0, 10);
  const mine = jobs.filter((j) => isReactiveJobAssignedToEngineer(j, actor));
  const completedTodayCount = mine.filter(
    (j) => j.status === 'completed' && (j.completedAt || j.updatedAt || '').startsWith(todayPrefix)
  ).length;

  const active = mine.filter((j) => j.status !== 'completed');
  if (active.length === 0) {
    return { heroJob: null, laterJobs: [], completedTodayCount };
  }

  const urgencyRank = (u: ReactiveBreakdownJob['urgency']) =>
    u === 'Emergency' ? 3 : u === 'Urgent' ? 2 : 1;

  const sorted = [...active].sort((a, b) => {
    // 1. Live running job first
    const aRunning = a.status === 'ongoing' && !a.isPaused ? 1 : 0;
    const bRunning = b.status === 'ongoing' && !b.isPaused ? 1 : 0;
    if (bRunning !== aRunning) return bRunning - aRunning;

    // 2. Paused ongoing job next
    const aOngoing = a.status === 'ongoing' ? 1 : 0;
    const bOngoing = b.status === 'ongoing' ? 1 : 0;
    if (bOngoing !== aOngoing) return bOngoing - aOngoing;

    // 3. Urgency (Emergency > Urgent > Routine)
    const uDiff = urgencyRank(b.urgency) - urgencyRank(a.urgency);
    if (uDiff !== 0) return uDiff;

    // 4. Oldest reported first
    return (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0);
  });

  const pinned = pinnedHeroJobId ? sorted.find((j) => j.id === pinnedHeroJobId) : null;
  const heroJob = pinned || sorted[0];
  const laterJobs = sorted.filter((j) => j.id !== heroJob.id);

  return { heroJob, laterJobs, completedTodayCount };
}
