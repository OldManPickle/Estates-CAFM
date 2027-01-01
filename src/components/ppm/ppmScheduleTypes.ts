import { MonthlyContractorGroup, RollingMonthBucket } from '../../utils/monthlyPpmSchedule';

export type PpmScheduleViewMode = 'pipeline' | 'action' | 'matrix52' | 'board' | 'calendar' | 'matrix';

export type PpmTriageFilter =
  | 'all'
  | 'overdue'
  | 'at_risk'
  | 'statutory'
  | 'unassigned'
  | 'major_annual';

export interface FilteredMonthProjection {
  bucket: RollingMonthBucket;
  groups: MonthlyContractorGroup[];
  taskCount: number;
  uniqueAssetsCount: number;
  completedAssetsCount: number;
  remainingAssetsCount: number;
  servicingCompaniesCount: number;
  unassignedCount: number;
  statutoryCount: number;
  mandatoryCount: number;
  discretionaryCount: number;
  majorAnnualCount: number;
  overdueCount: number;
  atRiskCount: number;
  statutoryBreachCount: number;
  totalEstimatedHours: number;
}

export function formatDateUk(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  const monthNames = [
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
  const idx = Number(m) - 1;
  if (idx < 0 || idx > 11) return isoDate;
  return `${d} ${monthNames[idx]} ${y}`;
}

export function formatFullDateUk(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
