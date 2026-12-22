import type { AssetItem, BSRIARisk, CalloutPriority, SFG20Tier } from '../types';
import type { MonthlyContractorGroup, ScheduledAssetEntry } from './monthlyPpmSchedule';
import { formatDateUk, getTodayLocalIso } from '../components/ppm/ppmScheduleTypes';

export type PpmSlaState =
  | 'breached'
  | 'due_today'
  | 'at_risk'
  | 'on_track'
  | 'completed_on_time'
  | 'completed_late'
  | 'unscheduled';

export interface PpmSlaStatus {
  state: PpmSlaState;
  /** Positive = days remaining; 0 = due today; negative = days overdue (or late when completed) */
  daysDelta: number;
  warningWindowDays: number;
  shortLabel: string;
  detailLabel: string;
  isBreached: boolean;
  isAtRisk: boolean;
  isEscalationCandidate: boolean;
  isStatutoryBreach: boolean;
  recommendedPriority: CalloutPriority;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDateUtcMs(iso?: string): number | null {
  if (!iso || !ISO_DATE_RE.test(iso.trim())) return null;
  const [y, m, d] = iso.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function getPpmWarningWindowDays(
  sfg20Tier?: SFG20Tier,
  bsriaRisk?: BSRIARisk
): number {
  if (sfg20Tier === 'Statutory' || bsriaRisk === 'Critical') return 7;
  if (sfg20Tier === 'Mandatory' || bsriaRisk === 'High') return 5;
  return 3;
}

export function evaluatePpmTaskSla(input: {
  targetDate?: string;
  isCompleted?: boolean;
  completedDate?: string;
  sfg20Tier?: SFG20Tier;
  bsriaRisk?: BSRIARisk;
  todayIso?: string;
}): PpmSlaStatus {
  const warningWindowDays = getPpmWarningWindowDays(input.sfg20Tier, input.bsriaRisk);
  const targetMs = parseIsoDateUtcMs(input.targetDate);
  const todayIso = input.todayIso || getTodayLocalIso();
  const todayMs = parseIsoDateUtcMs(todayIso) ?? Date.now();

  if (targetMs === null) {
    return {
      state: 'unscheduled',
      daysDelta: 0,
      warningWindowDays,
      shortLabel: 'No target date',
      detailLabel: 'No PPM target date set for SLA tracking',
      isBreached: false,
      isAtRisk: false,
      isEscalationCandidate: false,
      isStatutoryBreach: false,
      recommendedPriority: 'Routine',
    };
  }

  if (input.isCompleted) {
    const completedMs = parseIsoDateUtcMs(input.completedDate);
    if (completedMs === null || completedMs <= targetMs) {
      return {
        state: 'completed_on_time',
        daysDelta: completedMs !== null ? Math.round((targetMs - completedMs) / DAY_MS) : 0,
        warningWindowDays,
        shortLabel: 'Met SLA',
        detailLabel: input.completedDate
          ? `Signed off on ${formatDateUk(input.completedDate)} (Target: ${formatDateUk(input.targetDate)})`
          : `Completed within target date (${formatDateUk(input.targetDate)})`,
        isBreached: false,
        isAtRisk: false,
        isEscalationCandidate: false,
        isStatutoryBreach: false,
        recommendedPriority: 'Routine',
      };
    }

    const daysLate = Math.max(1, Math.round((completedMs - targetMs) / DAY_MS));
    return {
      state: 'completed_late',
      daysDelta: -daysLate,
      warningWindowDays,
      shortLabel: `Done +${daysLate}d late`,
      detailLabel: `Completed ${daysLate} ${daysLate === 1 ? 'day' : 'days'} after target (${formatDateUk(input.targetDate)})`,
      isBreached: false,
      isAtRisk: false,
      isEscalationCandidate: false,
      isStatutoryBreach: false,
      recommendedPriority: 'Routine',
    };
  }

  const daysUntilDue = Math.round((targetMs - todayMs) / DAY_MS);

  if (daysUntilDue < 0) {
    const daysOverdue = Math.abs(daysUntilDue);
    const isStatutoryBreach = input.sfg20Tier === 'Statutory';
    const isEmergency =
      (isStatutoryBreach && daysOverdue >= 7) ||
      (input.bsriaRisk === 'Critical' && daysOverdue >= 3);
    const recommendedPriority: CalloutPriority = isEmergency ? 'Emergency' : 'Urgent';

    return {
      state: 'breached',
      daysDelta: daysUntilDue,
      warningWindowDays,
      shortLabel: isStatutoryBreach ? `Stat Breach ${daysOverdue}d` : `Breached ${daysOverdue}d`,
      detailLabel: `${input.sfg20Tier || 'PPM'} SLA breached by ${daysOverdue} ${
        daysOverdue === 1 ? 'day' : 'days'
      } (Target: ${formatDateUk(input.targetDate)})`,
      isBreached: true,
      isAtRisk: false,
      isEscalationCandidate: true,
      isStatutoryBreach,
      recommendedPriority,
    };
  }

  if (daysUntilDue === 0) {
    const recommendedPriority: CalloutPriority =
      input.sfg20Tier === 'Statutory' || input.bsriaRisk === 'Critical' ? 'Urgent' : 'Routine';
    return {
      state: 'due_today',
      daysDelta: 0,
      warningWindowDays,
      shortLabel: 'Due Today',
      detailLabel: `PPM SLA deadline is today (${formatDateUk(input.targetDate)})`,
      isBreached: false,
      isAtRisk: true,
      isEscalationCandidate: true,
      isStatutoryBreach: false,
      recommendedPriority,
    };
  }

  if (daysUntilDue <= warningWindowDays) {
    const recommendedPriority: CalloutPriority =
      input.sfg20Tier === 'Statutory' || input.bsriaRisk === 'Critical' ? 'Urgent' : 'Routine';
    return {
      state: 'at_risk',
      daysDelta: daysUntilDue,
      warningWindowDays,
      shortLabel: `Due in ${daysUntilDue}d`,
      detailLabel: `Approaching ${warningWindowDays}-day SLA threshold · ${daysUntilDue} ${
        daysUntilDue === 1 ? 'day' : 'days'
      } left (Target: ${formatDateUk(input.targetDate)})`,
      isBreached: false,
      isAtRisk: true,
      isEscalationCandidate: true,
      isStatutoryBreach: false,
      recommendedPriority,
    };
  }

  return {
    state: 'on_track',
    daysDelta: daysUntilDue,
    warningWindowDays,
    shortLabel: `${daysUntilDue}d left`,
    detailLabel: `On track · ${daysUntilDue} days until target (${formatDateUk(input.targetDate)})`,
    isBreached: false,
    isAtRisk: false,
    isEscalationCandidate: false,
    isStatutoryBreach: false,
    recommendedPriority: 'Routine',
  };
}

export function evaluateScheduledEntrySla(
  entry: ScheduledAssetEntry,
  todayIso?: string
): PpmSlaStatus {
  return evaluatePpmTaskSla({
    targetDate: entry.task.target_date || entry.asset.nextDueDate,
    isCompleted: entry.isCompletedForMonth,
    completedDate: entry.completedDateForMonth,
    sfg20Tier: entry.asset.sfg20Tier,
    bsriaRisk: entry.asset.bsriaRisk,
    todayIso,
  });
}

export function evaluateAssetPpmSla(asset: AssetItem, todayIso?: string): PpmSlaStatus {
  return evaluatePpmTaskSla({
    targetDate: asset.nextDueDate,
    isCompleted: false,
    sfg20Tier: asset.sfg20Tier,
    bsriaRisk: asset.bsriaRisk,
    todayIso,
  });
}

export function buildPpmEscalationDescription(params: {
  asset: AssetItem;
  frequency?: string;
  targetDate?: string;
  sla: PpmSlaStatus;
  monthLabel?: string;
  notes?: string;
  conditionFound?: string;
}): string {
  const { asset, frequency, targetDate, sla, monthLabel, notes, conditionFound } = params;
  const freq = frequency || asset.ppmFrequency || 'Scheduled';
  const targetStr = targetDate ? formatDateUk(targetDate) : formatDateUk(asset.nextDueDate);

  if (conditionFound && conditionFound !== 'Satisfactory') {
    const base = `PPM Remedial Escalation (${conditionFound}) — ${freq} ${asset.sfg20Tier} PPM on ${asset.assetCode} (${asset.assetDescription})`;
    return notes?.trim() ? `${base}. Findings: ${notes.trim()}` : `${base}. Remedial attendance required.`;
  }

  const statusText = sla.isBreached
    ? `${sla.shortLabel} (Target was ${targetStr})`
    : sla.isAtRisk
    ? `${sla.shortLabel} (Target: ${targetStr})`
    : `Scheduled for ${monthLabel || targetStr}`;

  const parts = [
    `PPM SLA Escalation — ${freq} ${asset.sfg20Tier} PPM ${statusText}.`,
    `Asset: ${asset.assetCode} (${asset.assetDescription}).`,
    asset.assignedTo ? `Assigned team: ${asset.assignedTo}.` : '',
    notes?.trim() ? `Notes: ${notes.trim()}` : 'Please confirm immediate attendance and compliance sign-off.',
  ].filter(Boolean);

  return parts.join(' ');
}

export function buildPpmEscalationBriefText(
  group: MonthlyContractorGroup,
  alertEntries: Array<{ entry: ScheduledAssetEntry; sla: PpmSlaStatus }>,
  monthLabel: string,
  companyName: string
): string {
  const breached = alertEntries.filter((x) => x.sla.isBreached);
  const atRisk = alertEntries.filter((x) => x.sla.isAtRisk);
  const lines: string[] = [
    `URGENT PPM SLA ESCALATION — ${companyName}`,
    `Contractor / Servicing Team: ${group.displayName}`,
    `Schedule Period: ${monthLabel}`,
    `Summary: ${breached.length} SLA Breached · ${atRisk.length} Approaching Deadline`,
    '',
    'Action Required: Please confirm engineer attendance dates and certificate delivery for the following assets:',
    '',
  ];

  alertEntries.forEach(({ entry, sla }, idx) => {
    const { asset, task } = entry;
    lines.push(
      `${idx + 1}. [${sla.shortLabel.toUpperCase()}] ${asset.assetCode} — ${asset.assetDescription}`
    );
    lines.push(
      `   Location: ${[asset.building, asset.location].filter(Boolean).join(' · ') || 'Site-wide'} | Tier: ${asset.sfg20Tier}${asset.sfg20Code ? ` (${asset.sfg20Code})` : ''} | Freq: ${task.task_frequency} | Target: ${formatDateUk(task.target_date)}`
    );
  });

  lines.push('');
  lines.push('Please reply with confirmed attendance schedule or escalate immediately if parts/access are blocking completion.');
  return lines.join('\n');
}

export function buildPpmEscalationMailto(
  group: MonthlyContractorGroup,
  alertEntries: Array<{ entry: ScheduledAssetEntry; sla: PpmSlaStatus }>,
  monthLabel: string,
  companyName: string
): string {
  const breachedCount = alertEntries.filter((x) => x.sla.isBreached).length;
  const to = (group.email || '').trim();
  const subjectPrefix =
    breachedCount > 0
      ? `[SLA BREACH ESCALATION · ${breachedCount} Overdue]`
      : `[PPM SLA ALERT · ${alertEntries.length} Due Soon]`;
  const subject = `${subjectPrefix} ${companyName} — ${group.displayName} (${monthLabel})`;
  const body = buildPpmEscalationBriefText(group, alertEntries, monthLabel, companyName);
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
