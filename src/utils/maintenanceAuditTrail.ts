import type { AssetAuditReviewStatus, AssetItem, CalloutRecord } from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';

export type AuditTimeWindow = 'all' | '30d' | '90d' | '365d';
export type AuditWorkTypeFocus = 'all' | 'faults' | 'callouts' | 'reactives' | 'ppm';
export type AuditSortMode =
  | 'problem_score'
  | 'faults_only'
  | 'callouts_desc'
  | 'reactives_desc'
  | 'total_work'
  | 'most_recent';
export type ProblemSeverityBand = 'Critical' | 'High' | 'Elevated' | 'Nominal';

export interface AssetFocusInsight {
  tier: 'Immediate Focus' | 'High Priority' | 'Monitor';
  primaryDriver: string;
  actionSummary: string;
}

export interface AuditTimelineEvent {
  id: string;
  source: 'callout' | 'reactive' | 'ppm';
  dateIso: string; // Sortable ISO or YYYY-MM-DD
  displayDate: string;
  reference: string;
  title: string;
  summary: string;
  performer: string;
  severityLabel: string;
  statusLabel: string;
  isOpenFault: boolean;
  workDurationSeconds?: number;
  rawCallout?: CalloutRecord;
  rawReactive?: ReactiveBreakdownJob;
}

export interface ProblemScoreFactor {
  label: string;
  points: number;
  tone: 'crimson' | 'amber' | 'slate';
}

export interface AssetAuditSummary {
  asset: AssetItem;
  calloutCount: number;
  openCalloutCount: number;
  emergencyCalloutCount: number;
  urgentCalloutCount: number;
  reactiveCount: number;
  openReactiveCount: number;
  emergencyReactiveCount: number;
  urgentReactiveCount: number;
  reactiveWorkSeconds: number;
  ppmLogCount: number;
  ppmRemedialCount: number;
  faultCount: number; // calloutCount + reactiveCount
  openFaultCount: number; // openCalloutCount + openReactiveCount
  totalWorkCount: number; // calloutCount + reactiveCount + ppmLogCount
  problemScore: number; // 0-100 deterministic score
  severityBand: ProblemSeverityBand;
  scoreFactors: ProblemScoreFactor[];
  lastWorkDateIso: string | null;
  lastWorkDisplay: string;
  reviewStatus: AssetAuditReviewStatus;
  reviewNote: string;
  timeline: AuditTimelineEvent[];
}

export interface BuildingProblemHotspot {
  building: string;
  totalWork: number;
  faults: number;
  callouts: number;
  reactives: number;
  ppmLogs: number;
  problemAssetsCount: number;
}

export const AUDIT_REVIEW_STATUS_OPTIONS: Array<{
  value: AssetAuditReviewStatus;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    value: 'none',
    label: 'Unflagged',
    shortLabel: 'None',
    description: 'Standard monitoring — no escalation flag active',
  },
  {
    value: 'watchlist',
    label: 'Watchlist',
    shortLabel: 'Watchlist',
    description: 'Monitor recurring faults over the next 30–90 days',
  },
  {
    value: 'under_review',
    label: 'Under Review',
    shortLabel: 'Under Review',
    description: 'Estates engineering root-cause investigation active',
  },
  {
    value: 'replace_planned',
    label: 'Replace Planned',
    shortLabel: 'Replace',
    description: 'Targeted for capital replacement or major overhaul',
  },
  {
    value: 'resolved',
    label: 'Resolved',
    shortLabel: 'Resolved',
    description: 'Root cause rectified and repeat faults verified cleared',
  },
];

function normalizeKey(value: string | undefined | null): string {
  return (value || '').trim().toLowerCase();
}

function parseDateSafe(input: string | undefined | null): Date | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed.length === 10 ? `${trimmed}T12:00:00Z` : trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatShortUkDate(input: string | undefined | null): string {
  const parsed = parseDateSafe(input);
  if (!parsed) return '—';
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDurationCompact(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return '0m';
  const totalMins = Math.round(totalSeconds / 60);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export const formatWorkDuration = formatDurationCompact;

function isWithinTimeWindow(dateIso: string | undefined | null, window: AuditTimeWindow, nowMs: number): boolean {
  if (window === 'all') return true;
  const parsed = parseDateSafe(dateIso);
  if (!parsed) return false;
  const days = window === '30d' ? 30 : window === '90d' ? 90 : 365;
  const cutoffMs = nowMs - days * 24 * 60 * 60 * 1000;
  return parsed.getTime() >= cutoffMs;
}

function isRemedialCondition(condition: string | undefined): boolean {
  if (!condition) return false;
  const lc = condition.toLowerCase();
  return (
    lc.includes('follow-up') ||
    lc.includes('follow up') ||
    lc.includes('remedial') ||
    lc.includes('remediated') ||
    lc.includes('poor') ||
    lc.includes('defect') ||
    lc.includes('failed') ||
    lc.includes('fault')
  );
}

/**
 * Computes transparent Problem Score (0..100) and breakdown factors so managers
 * understand exactly why an asset ranks as a repeat-offender hotspot.
 */
function calculateProblemScore(params: {
  asset: AssetItem;
  calloutCount: number;
  openCalloutCount: number;
  emergencyCalloutCount: number;
  urgentCalloutCount: number;
  reactiveCount: number;
  openReactiveCount: number;
  emergencyReactiveCount: number;
  urgentReactiveCount: number;
  ppmLogCount: number;
  ppmRemedialCount: number;
}): { score: number; band: ProblemSeverityBand; factors: ProblemScoreFactor[] } {
  const factors: ProblemScoreFactor[] = [];

  const calloutPts = Math.min(48, params.calloutCount * 16);
  if (calloutPts > 0) {
    factors.push({
      label: `${params.calloutCount} contractor callout${params.calloutCount > 1 ? 's' : ''}`,
      points: calloutPts,
      tone: 'crimson',
    });
  }

  const reactivePts = Math.min(36, params.reactiveCount * 12);
  if (reactivePts > 0) {
    factors.push({
      label: `${params.reactiveCount} in-house reactive${params.reactiveCount > 1 ? 's' : ''}`,
      points: reactivePts,
      tone: 'amber',
    });
  }

  const emergencyCount = params.emergencyCalloutCount + params.emergencyReactiveCount;
  const urgentCount = params.urgentCalloutCount + params.urgentReactiveCount;
  const priorityPts = Math.min(24, emergencyCount * 8 + urgentCount * 4);
  if (priorityPts > 0) {
    const parts: string[] = [];
    if (emergencyCount > 0) parts.push(`${emergencyCount} emergency`);
    if (urgentCount > 0) parts.push(`${urgentCount} urgent`);
    factors.push({
      label: `High-priority faults (${parts.join(', ')})`,
      points: priorityPts,
      tone: 'crimson',
    });
  }

  const openFaults = params.openCalloutCount + params.openReactiveCount;
  const openPts = Math.min(20, params.openCalloutCount * 10 + params.openReactiveCount * 8);
  if (openPts > 0) {
    factors.push({
      label: `${openFaults} unresolved open fault${openFaults > 1 ? 's' : ''}`,
      points: openPts,
      tone: 'crimson',
    });
  }

  const remedialPts = Math.min(16, params.ppmRemedialCount * 8);
  if (remedialPts > 0) {
    factors.push({
      label: `${params.ppmRemedialCount} PPM log${params.ppmRemedialCount > 1 ? 's' : ''} with remedial / follow-up`,
      points: remedialPts,
      tone: 'amber',
    });
  }

  const routinePpmPts = Math.min(10, Math.max(0, params.ppmLogCount - params.ppmRemedialCount) * 2);
  if (routinePpmPts > 0) {
    factors.push({
      label: `${params.ppmLogCount} completed PPM service record${params.ppmLogCount > 1 ? 's' : ''}`,
      points: routinePpmPts,
      tone: 'slate',
    });
  }

  const hasFault = params.calloutCount + params.reactiveCount > 0;
  let criticalityPts = 0;
  if (hasFault && params.asset.bsriaRisk === 'Critical') {
    criticalityPts += 6;
  }
  if (hasFault && params.asset.sfg20Tier === 'Statutory') {
    criticalityPts += 4;
  }
  if (criticalityPts > 0) {
    factors.push({
      label: `${params.asset.sfg20Tier} · ${params.asset.bsriaRisk} BSRIA risk weighting`,
      points: criticalityPts,
      tone: 'amber',
    });
  }

  const rawTotal = factors.reduce((sum, f) => sum + f.points, 0);
  const score = Math.min(100, rawTotal);

  const band: ProblemSeverityBand =
    score >= 65
      ? 'Critical'
      : score >= 40
      ? 'High'
      : score >= 20
      ? 'Elevated'
      : 'Nominal';

  return { score, band, factors };
}

/**
 * Aggregates PPM Maintenance Logs, Contractor Callouts, and In-House Reactive
 * Breakdown Jobs for every physical asset without double-counting callout-synced
 * reactive projections.
 */
export function buildMaintenanceAuditSummaries(params: {
  assets: AssetItem[];
  callouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
  timeWindow: AuditTimeWindow;
  includeZeroWork?: boolean;
}): AssetAuditSummary[] {
  const { assets, callouts, reactiveJobs, timeWindow, includeZeroWork = false } = params;
  const nowMs = Date.now();

  const physicalAssets = assets.filter((a) => !a.isVirtualParent);
  const assetById = new Map<string, AssetItem>();
  const assetByCode = new Map<string, AssetItem>();
  for (const asset of physicalAssets) {
    assetById.set(asset.id, asset);
    const normCode = normalizeKey(asset.assetCode);
    if (normCode) {
      assetByCode.set(normCode, asset);
    }
  }

  const calloutsByAssetId = new Map<string, CalloutRecord[]>();
  const knownCalloutIds = new Set<string>();
  for (const callout of callouts) {
    knownCalloutIds.add(callout.id);
    if (!isWithinTimeWindow(callout.calloutDateTime || callout.updatedAt, timeWindow, nowMs)) {
      continue;
    }
    const matched =
      (callout.assetId && assetById.get(callout.assetId)) ||
      (callout.assetCode && assetByCode.get(normalizeKey(callout.assetCode))) ||
      null;
    if (!matched) continue;
    const bucket = calloutsByAssetId.get(matched.id) || [];
    bucket.push(callout);
    calloutsByAssetId.set(matched.id, bucket);
  }

  const reactivesByAssetId = new Map<string, ReactiveBreakdownJob[]>();
  for (const job of reactiveJobs) {
    // Skip synthetic callout-projected rows so a single callout is never counted twice
    if (job.id.startsWith('callout-sync-')) continue;
    if (job.escalatedCalloutId && knownCalloutIds.has(job.escalatedCalloutId)) continue;

    if (!isWithinTimeWindow(job.createdAt || job.updatedAt, timeWindow, nowMs)) {
      continue;
    }
    const matched =
      (job.assetId && assetById.get(job.assetId)) ||
      (job.assetCode && assetByCode.get(normalizeKey(job.assetCode))) ||
      null;
    if (!matched) continue;
    const bucket = reactivesByAssetId.get(matched.id) || [];
    bucket.push(job);
    reactivesByAssetId.set(matched.id, bucket);
  }

  const summaries: AssetAuditSummary[] = [];

  for (const asset of physicalAssets) {
    const assetCallouts = calloutsByAssetId.get(asset.id) || [];
    const assetReactives = reactivesByAssetId.get(asset.id) || [];

    // PPM maintenance logs (filtered by timeWindow)
    const rawLogs = Array.isArray(asset.maintenanceLogs) ? asset.maintenanceLogs : [];
    const filteredPpmLogs = rawLogs.filter((log) =>
      isWithinTimeWindow(log.completedDate || log.createdAt, timeWindow, nowMs)
    );

    // If an asset has no itemized maintenanceLogs but has a recorded lastCompletedDate in window, count 1 baseline PPM event
    const hasBaselinePpm =
      rawLogs.length === 0 &&
      Boolean(asset.lastCompletedDate) &&
      isWithinTimeWindow(asset.lastCompletedDate, timeWindow, nowMs);

    const ppmLogCount = filteredPpmLogs.length + (hasBaselinePpm ? 1 : 0);
    const totalWorkCount = assetCallouts.length + assetReactives.length + ppmLogCount;

    if (!includeZeroWork && totalWorkCount === 0) {
      continue;
    }

    let openCalloutCount = 0;
    let emergencyCalloutCount = 0;
    let urgentCalloutCount = 0;
    const timeline: AuditTimelineEvent[] = [];

    for (const c of assetCallouts) {
      const isOpen = c.status !== 'closed';
      if (isOpen) openCalloutCount += 1;
      if (c.priority === 'Emergency') emergencyCalloutCount += 1;
      else if (c.priority === 'Urgent') urgentCalloutCount += 1;

      const dateIso = c.calloutDateTime || c.updatedAt || '';
      timeline.push({
        id: `callout-${c.id}`,
        source: 'callout',
        dateIso,
        displayDate: formatShortUkDate(dateIso),
        reference: c.referenceNumber || c.id,
        title: c.defectDescription || 'Specialist contractor callout',
        summary:
          c.resolutionNotes ||
          c.engineerNotes ||
          c.unresolvedReason ||
          c.temporaryMitigations ||
          `Dispatched to ${c.contractorName || 'Contractor'}`,
        performer: c.attendingEngineerName
          ? `${c.contractorName} (${c.attendingEngineerName})`
          : c.contractorName || 'Specialist Contractor',
        severityLabel: c.priority,
        statusLabel: c.status === 'closed' ? 'Resolved' : c.status === 'ongoing' ? 'Ongoing' : 'Active',
        isOpenFault: isOpen,
        rawCallout: c,
      });
    }

    let openReactiveCount = 0;
    let emergencyReactiveCount = 0;
    let urgentReactiveCount = 0;
    let reactiveWorkSeconds = 0;

    for (const j of assetReactives) {
      const isOpen = j.status !== 'completed';
      if (isOpen) openReactiveCount += 1;
      if (j.urgency === 'Emergency') emergencyReactiveCount += 1;
      else if (j.urgency === 'Urgent') urgentReactiveCount += 1;
      reactiveWorkSeconds += j.accumulatedWorkSeconds || 0;

      const dateIso = j.createdAt || j.updatedAt || '';
      timeline.push({
        id: `reactive-${j.id}`,
        source: 'reactive',
        dateIso,
        displayDate: formatShortUkDate(dateIso),
        reference: j.referenceNumber || j.id,
        title: j.description || 'In-house reactive breakdown',
        summary:
          j.completionSummary ||
          (j.isPaused && j.pauseReason ? `Paused: ${j.pauseReason}` : '') ||
          (j.notes?.[j.notes.length - 1]?.text ?? `Category: ${j.category}`),
        performer: j.assignedEngineerName || 'In-House Estates Queue',
        severityLabel: j.urgency,
        statusLabel:
          j.status === 'completed'
            ? 'Completed'
            : j.isPaused
            ? `Paused (${j.pauseReason || 'Hold'})`
            : j.status === 'ongoing'
            ? 'In Progress'
            : 'Reported',
        isOpenFault: isOpen,
        workDurationSeconds: j.accumulatedWorkSeconds || 0,
        rawReactive: j,
      });
    }

    let ppmRemedialCount = 0;
    for (const log of filteredPpmLogs) {
      const remedial = isRemedialCondition(log.conditionFound);
      if (remedial) ppmRemedialCount += 1;
      const dateIso = log.completedDate || log.createdAt || '';
      timeline.push({
        id: `ppm-${log.id}`,
        source: 'ppm',
        dateIso,
        displayDate: formatShortUkDate(dateIso),
        reference: log.workOrderNumber || `PPM-${log.completedDate}`,
        title: `Planned Preventative Maintenance (${asset.ppmFrequency || 'Scheduled'})`,
        summary: log.notes || `Condition recorded: ${log.conditionFound || 'Satisfactory'}`,
        performer: log.performedBy || asset.assignedTo || 'Estates Team',
        severityLabel: log.conditionFound || 'Satisfactory',
        statusLabel: remedial ? 'Remedial Logged' : 'Completed',
        isOpenFault: false,
      });
    }

    if (hasBaselinePpm && asset.lastCompletedDate) {
      timeline.push({
        id: `ppm-baseline-${asset.id}`,
        source: 'ppm',
        dateIso: asset.lastCompletedDate,
        displayDate: formatShortUkDate(asset.lastCompletedDate),
        reference: 'PPM-RECORD',
        title: `Recorded PPM Service (${asset.ppmFrequency || 'Scheduled'})`,
        summary: asset.maintenanceNotes || 'Last recorded preventative servicing completion date.',
        performer: asset.assignedTo || 'Assigned Contractor',
        severityLabel: 'Satisfactory',
        statusLabel: 'Completed',
        isOpenFault: false,
      });
    }

    timeline.sort((a, b) => {
      const ta = parseDateSafe(a.dateIso)?.getTime() || 0;
      const tb = parseDateSafe(b.dateIso)?.getTime() || 0;
      return tb - ta;
    });

    const latestEvent = timeline[0] || null;
    const { score, band, factors } = calculateProblemScore({
      asset,
      calloutCount: assetCallouts.length,
      openCalloutCount,
      emergencyCalloutCount,
      urgentCalloutCount,
      reactiveCount: assetReactives.length,
      openReactiveCount,
      emergencyReactiveCount,
      urgentReactiveCount,
      ppmLogCount,
      ppmRemedialCount,
    });

    summaries.push({
      asset,
      calloutCount: assetCallouts.length,
      openCalloutCount,
      emergencyCalloutCount,
      urgentCalloutCount,
      reactiveCount: assetReactives.length,
      openReactiveCount,
      emergencyReactiveCount,
      urgentReactiveCount,
      reactiveWorkSeconds,
      ppmLogCount,
      ppmRemedialCount,
      faultCount: assetCallouts.length + assetReactives.length,
      openFaultCount: openCalloutCount + openReactiveCount,
      totalWorkCount,
      problemScore: score,
      severityBand: band,
      scoreFactors: factors,
      lastWorkDateIso: latestEvent?.dateIso || null,
      lastWorkDisplay: latestEvent?.displayDate || '—',
      reviewStatus: asset.auditReviewStatus || 'none',
      reviewNote: asset.auditReviewNote || '',
      timeline,
    });
  }

  return summaries;
}

/**
 * Returns native in-house reactive breakdown jobs linked to a single asset,
 * excluding synthetic callout-projected rows so callouts are never double-counted.
 */
export function getReactiveJobsForAsset(
  asset: Pick<AssetItem, 'id' | 'assetCode'>,
  reactiveJobs: ReactiveBreakdownJob[],
  callouts: CalloutRecord[] = []
): ReactiveBreakdownJob[] {
  if (!asset || !Array.isArray(reactiveJobs) || reactiveJobs.length === 0) return [];
  const normAssetCode = normalizeKey(asset.assetCode);
  const knownCalloutIds = new Set(callouts.map((c) => c.id));

  return reactiveJobs
    .filter((job) => {
      if (job.id.startsWith('callout-sync-')) return false;
      if (job.escalatedCalloutId && knownCalloutIds.has(job.escalatedCalloutId)) return false;
      if (job.assetId && job.assetId === asset.id) return true;
      if (normAssetCode && job.assetCode && normalizeKey(job.assetCode) === normAssetCode) return true;
      return false;
    })
    .sort((a, b) => {
      const ta = parseDateSafe(a.createdAt || a.updatedAt)?.getTime() || 0;
      const tb = parseDateSafe(b.createdAt || b.updatedAt)?.getTime() || 0;
      return tb - ta;
    });
}

/**
 * Computes the complete Breakdown & Callout Audit summary for a single asset.
 */
export function buildSingleAssetAuditSummary(params: {
  asset: AssetItem;
  callouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
  timeWindow?: AuditTimeWindow;
}): AssetAuditSummary {
  const { asset, callouts, reactiveJobs, timeWindow = 'all' } = params;
  const normalizedAsset = asset.isVirtualParent ? { ...asset, isVirtualParent: false } : asset;
  const [summary] = buildMaintenanceAuditSummaries({
    assets: [normalizedAsset],
    callouts,
    reactiveJobs,
    timeWindow,
    includeZeroWork: true,
  });

  if (summary) return summary;

  return {
    asset,
    calloutCount: 0,
    openCalloutCount: 0,
    emergencyCalloutCount: 0,
    urgentCalloutCount: 0,
    reactiveCount: 0,
    openReactiveCount: 0,
    emergencyReactiveCount: 0,
    urgentReactiveCount: 0,
    reactiveWorkSeconds: 0,
    ppmLogCount: 0,
    ppmRemedialCount: 0,
    faultCount: 0,
    openFaultCount: 0,
    totalWorkCount: 0,
    problemScore: 0,
    severityBand: 'Nominal',
    scoreFactors: [],
    lastWorkDateIso: null,
    lastWorkDisplay: '—',
    reviewStatus: asset.auditReviewStatus || 'none',
    reviewNote: asset.auditReviewNote || '',
    timeline: [],
  };
}

export function sortAuditSummaries(
  items: AssetAuditSummary[],
  sortMode: AuditSortMode
): AssetAuditSummary[] {
  const copy = [...items];
  copy.sort((a, b) => {
    if (sortMode === 'total_work') {
      if (b.totalWorkCount !== a.totalWorkCount) return b.totalWorkCount - a.totalWorkCount;
      if (b.problemScore !== a.problemScore) return b.problemScore - a.problemScore;
    } else if (sortMode === 'faults_only') {
      if (b.faultCount !== a.faultCount) return b.faultCount - a.faultCount;
      if (b.openFaultCount !== a.openFaultCount) return b.openFaultCount - a.openFaultCount;
      if (b.problemScore !== a.problemScore) return b.problemScore - a.problemScore;
    } else if (sortMode === 'callouts_desc') {
      if (b.calloutCount !== a.calloutCount) return b.calloutCount - a.calloutCount;
      if (b.openCalloutCount !== a.openCalloutCount) return b.openCalloutCount - a.openCalloutCount;
      if (b.reactiveCount !== a.reactiveCount) return b.reactiveCount - a.reactiveCount;
      if (b.problemScore !== a.problemScore) return b.problemScore - a.problemScore;
    } else if (sortMode === 'reactives_desc') {
      if (b.reactiveCount !== a.reactiveCount) return b.reactiveCount - a.reactiveCount;
      if (b.openReactiveCount !== a.openReactiveCount) return b.openReactiveCount - a.openReactiveCount;
      if (b.calloutCount !== a.calloutCount) return b.calloutCount - a.calloutCount;
      if (b.problemScore !== a.problemScore) return b.problemScore - a.problemScore;
    } else if (sortMode === 'most_recent') {
      const ta = parseDateSafe(a.lastWorkDateIso)?.getTime() || 0;
      const tb = parseDateSafe(b.lastWorkDateIso)?.getTime() || 0;
      if (tb !== ta) return tb - ta;
      if (b.problemScore !== a.problemScore) return b.problemScore - a.problemScore;
    } else {
      // problem_score (default)
      if (b.problemScore !== a.problemScore) return b.problemScore - a.problemScore;
      if (b.faultCount !== a.faultCount) return b.faultCount - a.faultCount;
      if (b.totalWorkCount !== a.totalWorkCount) return b.totalWorkCount - a.totalWorkCount;
    }
    return a.asset.assetCode.localeCompare(b.asset.assetCode);
  });
  return copy;
}

/**
 * Classifies why an asset with faults should be prioritized for engineering focus.
 */
export function getAssetFocusInsight(summary: AssetAuditSummary): AssetFocusInsight {
  const emergencyTotal = summary.emergencyCalloutCount + summary.emergencyReactiveCount;
  const tier: AssetFocusInsight['tier'] =
    summary.problemScore >= 65 ||
    summary.openFaultCount >= 2 ||
    (summary.calloutCount >= 2 && summary.reactiveCount >= 2) ||
    (emergencyTotal > 0 && summary.faultCount >= 2)
      ? 'Immediate Focus'
      : summary.problemScore >= 40 ||
        summary.faultCount >= 2 ||
        summary.openFaultCount >= 1
      ? 'High Priority'
      : 'Monitor';

  let primaryDriver = 'Recurring fault activity';
  if (summary.openFaultCount > 0 && emergencyTotal > 0) {
    primaryDriver = `${summary.openFaultCount} open fault${summary.openFaultCount > 1 ? 's' : ''} · ${emergencyTotal} emergency`;
  } else if (summary.openFaultCount > 0) {
    primaryDriver = `${summary.openFaultCount} unresolved open fault${summary.openFaultCount > 1 ? 's' : ''}`;
  } else if (summary.calloutCount >= 2 && summary.reactiveCount >= 2) {
    primaryDriver = 'Repeat contractor + in-house faults';
  } else if (summary.calloutCount > summary.reactiveCount && summary.calloutCount >= 2) {
    primaryDriver = 'Repeat external contractor callouts';
  } else if (summary.reactiveCount > summary.calloutCount && summary.reactiveCount >= 2) {
    primaryDriver = 'High in-house breakdown workload';
  } else if (emergencyTotal > 0) {
    primaryDriver = `${emergencyTotal} emergency breakdown${emergencyTotal > 1 ? 's' : ''}`;
  } else if (summary.ppmRemedialCount > 0) {
    primaryDriver = `${summary.ppmRemedialCount} remedial PPM finding${summary.ppmRemedialCount > 1 ? 's' : ''}`;
  } else if (summary.calloutCount > 0) {
    primaryDriver = 'External contractor callout logged';
  } else if (summary.reactiveCount > 0) {
    primaryDriver = 'In-house reactive job logged';
  }

  let actionSummary = 'Monitor fault trend on next PPM cycle';
  if (summary.reviewStatus === 'replace_planned') {
    actionSummary = 'Capital replacement planned — track temporary mitigations';
  } else if (summary.openFaultCount > 0) {
    actionSummary = 'Resolve open defect and review root cause';
  } else if (summary.calloutCount >= 3 || (summary.calloutCount >= 2 && summary.asset.bsriaRisk === 'Critical')) {
    actionSummary = 'Audit contractor spend & evaluate lifecycle replacement';
  } else if (summary.reactiveCount >= 3) {
    actionSummary = 'Root-cause review to cut repeat in-house call-backs';
  } else if (summary.calloutCount >= 2 || summary.reactiveCount >= 2) {
    actionSummary = 'Flag for engineering inspection & remedial plan';
  }

  return { tier, primaryDriver, actionSummary };
}

export function buildBuildingProblemHotspots(
  summaries: AssetAuditSummary[]
): BuildingProblemHotspot[] {
  const map = new Map<string, BuildingProblemHotspot>();
  for (const item of summaries) {
    const building = (item.asset.building || 'Unassigned').trim() || 'Unassigned';
    const current = map.get(building) || {
      building,
      totalWork: 0,
      faults: 0,
      callouts: 0,
      reactives: 0,
      ppmLogs: 0,
      problemAssetsCount: 0,
    };
    current.totalWork += item.totalWorkCount;
    current.faults += item.faultCount;
    current.callouts += item.calloutCount;
    current.reactives += item.reactiveCount;
    current.ppmLogs += item.ppmLogCount;
    if (item.problemScore >= 40) {
      current.problemAssetsCount += 1;
    }
    map.set(building, current);
  }
  return Array.from(map.values()).sort((a, b) => {
    if (b.faults !== a.faults) return b.faults - a.faults;
    return b.totalWork - a.totalWork;
  });
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportAuditTrailCsv(
  summaries: AssetAuditSummary[],
  companyName: string,
  timeWindow: AuditTimeWindow
): void {
  const headers = [
    'Rank',
    'Asset Code',
    'Asset Description',
    'Building',
    'Location',
    'System',
    'SFG20 Tier',
    'BSRIA Risk',
    'Problem Score (0-100)',
    'Severity Band',
    'Total Work Events',
    'Contractor Callouts',
    'Open Callouts',
    'In-House Reactives',
    'Open Reactives',
    'PPM Logs',
    'PPM Remedial Logs',
    'Last Work Date',
    'Review Status',
    'Manager Review Note',
    'Reviewed By',
  ];

  const reviewLabelMap = new Map(AUDIT_REVIEW_STATUS_OPTIONS.map((o) => [o.value, o.label]));

  const rows = summaries.map((item, idx) => [
    idx + 1,
    item.asset.assetCode,
    item.asset.assetDescription,
    item.asset.building,
    item.asset.location || '',
    item.asset.assetSystem,
    item.asset.sfg20Tier,
    item.asset.bsriaRisk,
    item.problemScore,
    item.severityBand,
    item.totalWorkCount,
    item.calloutCount,
    item.openCalloutCount,
    item.reactiveCount,
    item.openReactiveCount,
    item.ppmLogCount,
    item.ppmRemedialCount,
    item.lastWorkDisplay,
    reviewLabelMap.get(item.reviewStatus) || 'Unflagged',
    item.reviewNote || '',
    item.asset.auditReviewedBy || '',
  ]);

  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  const blob = new Blob([csvLines], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safeOrg = (companyName || 'estates').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const dateStamp = new Date().toISOString().split('T')[0];
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeOrg}-maintenance-audit-trail-${timeWindow}-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
