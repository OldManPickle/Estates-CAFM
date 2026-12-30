import type {
  AssetGroupKind,
  AssetItem,
  AssetNameAliasRule,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  ContractorSupplier,
  ExplicitAssetGroup,
  ManagedTeamMember,
  PurchaseOrderRecord,
  SessionChangeLogEntry,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import type { RelationalDataset, RelationalEntityType } from './relationalGraph';
import {
  resolveAsset360GroupsByMode,
  resolveAssetGroups,
  type AssetGroupSummary,
} from './asset360';
import { resolvePrimaryContractorContract } from './contractorContracts';
import { getDocumentExpiryStatus } from '../services/documentVaultService';
import { getSfg20CriticalityMeta, type ExceptionSeverity } from '../components/shared/StatusHairline';
import { doesAssetMatchContractor } from './storage';

export type TimelineScopeType = 'global' | 'asset' | 'group' | 'contractor';
export type TimelineZoomRange = 'day' | 'week' | 'month' | 'quarter' | 'year';
export type GlobalTimelineMode = 'people' | 'assets';

export interface TimelineEventChip {
  type: RelationalEntityType;
  id: string;
  label: string;
  statusDot?: ExceptionSeverity;
}

export interface UniversalTimelineItem {
  id: string;
  title: string;
  subtitle?: string;
  category: 'ppm' | 'reactive' | 'callout' | 'modification' | 'po';
  startMs: number;
  endMs: number;
  /** Left % (0–100) within current window */
  leftPct: number;
  /** Width % (min 2.2% for visibility) within current window */
  widthPct: number;
  isPast: boolean;
  isPendingConfirmation?: boolean;
  hasClash?: boolean;
  hasAccreditationExpiryWarning?: boolean;
  accreditationWarningLabel?: string;
  severity: ExceptionSeverity;
  statusLabel: string;
  assigneeName?: string;
  assigneeInitials?: string;
  tradeMatch?: 'matched' | 'mismatch' | 'unknown';
  poChip?: TimelineEventChip;
  certificateDot?: ExceptionSeverity;
  certificateLabel?: string;
  primaryEntity?: {
    type: RelationalEntityType;
    id: string;
    label: string;
  };
  hoverSummary: string;
}

export interface UniversalTimelineRow {
  id: string;
  title: string;
  subtitle?: string;
  rowKind: 'person' | 'contractor' | 'group' | 'asset' | 'site_asset';
  avatarInitials?: string;
  tradeLabel?: string;
  tradeMatchDot?: ExceptionSeverity;
  isCollapsible?: boolean;
  parentRowId?: string;
  worstCaseSeverity: ExceptionSeverity;
  worstCaseCue?: string;
  clashCount: number;
  repeatFault30dCount: number;
  additiveSpendGbp?: number;
  entityLink?: {
    type: RelationalEntityType;
    id: string;
    label: string;
  };
  items: UniversalTimelineItem[];
}

export interface TimelineAxisTick {
  label: string;
  pct: number;
  isMajor?: boolean;
}

export interface UniversalTimelineModel {
  scopeType: TimelineScopeType;
  zoom: TimelineZoomRange;
  globalMode: GlobalTimelineMode;
  windowStartMs: number;
  windowEndMs: number;
  windowLabel: string;
  /** Vertical Today divider position (0–100), or null if Today is outside the visible window */
  todayPct: number | null;
  ticks: TimelineAxisTick[];
  rows: UniversalTimelineRow[];
  totalEventsInWindow: number;
  totalClashes: number;
  repeatFaultCue: string | null;
  accreditationExpiryWarning: string | null;
  earliestAccreditationExpiryIso: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

function parseDateMs(raw?: string): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Normalize bare YYYY-MM-DD to 09:00 local-ish UTC so shift view displays mid-morning cleanly
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T09:00:00.000Z` : trimmed;
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : null;
}

function getInitials(name?: string): string {
  if (!name) return '—';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '—';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function severityRank(s: ExceptionSeverity): number {
  switch (s) {
    case 'critical':
    case 'sfg20_red':
      return 4;
    case 'sfg20_pink':
      return 3;
    case 'warning':
    case 'sfg20_amber':
      return 2;
    case 'ok':
    case 'sfg20_green':
      return 1;
    default:
      return 0;
  }
}

function pickWorstSeverity(a: ExceptionSeverity, b: ExceptionSeverity): ExceptionSeverity {
  return severityRank(b) > severityRank(a) ? b : a;
}

export function computeTimelineWindow(
  zoom: TimelineZoomRange,
  anchorDate: Date = new Date()
): { startMs: number; endMs: number; label: string; ticks: TimelineAxisTick[] } {
  const y = anchorDate.getUTCFullYear();
  const m = anchorDate.getUTCMonth();
  const d = anchorDate.getUTCDate();

  if (zoom === 'day') {
    // Shift view 08:00–18:00 UTC
    const startMs = Date.UTC(y, m, d, 8, 0, 0);
    const endMs = Date.UTC(y, m, d, 18, 0, 0);
    const ticks: TimelineAxisTick[] = [];
    for (let h = 8; h <= 18; h += 2) {
      ticks.push({
        label: `${String(h).padStart(2, '0')}:00`,
        pct: ((h - 8) / 10) * 100,
        isMajor: h === 8 || h === 12 || h === 18,
      });
    }
    const label = new Date(Date.UTC(y, m, d)).toLocaleDateString('en-GB', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return { startMs, endMs, label: `${label} · 08:00–18:00 Shift`, ticks };
  }

  if (zoom === 'week') {
    // 3 days past + Today + 3 days upcoming (7 days)
    const startMs = Date.UTC(y, m, d - 3, 0, 0, 0);
    const endMs = Date.UTC(y, m, d + 4, 0, 0, 0);
    const ticks: TimelineAxisTick[] = [];
    for (let i = 0; i < 7; i++) {
      const dt = new Date(startMs + i * DAY_MS);
      ticks.push({
        label: dt.toLocaleDateString('en-GB', {
          weekday: 'short',
          day: '2-digit',
          timeZone: 'UTC',
        }),
        pct: (i / 7) * 100,
        isMajor: i === 3,
      });
    }
    const sLabel = new Date(startMs).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    });
    const eLabel = new Date(endMs - DAY_MS).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return { startMs, endMs, label: `${sLabel} – ${eLabel}`, ticks };
  }

  if (zoom === 'month') {
    // 14 days past + 16 days future (30 days centered on Today)
    const startMs = Date.UTC(y, m, d - 14, 0, 0, 0);
    const endMs = Date.UTC(y, m, d + 16, 0, 0, 0);
    const ticks: TimelineAxisTick[] = [];
    for (let i = 0; i <= 30; i += 5) {
      const dt = new Date(startMs + i * DAY_MS);
      ticks.push({
        label: dt.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          timeZone: 'UTC',
        }),
        pct: (i / 30) * 100,
      });
    }
    const sLabel = new Date(startMs).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    });
    const eLabel = new Date(endMs).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return { startMs, endMs, label: `${sLabel} – ${eLabel}`, ticks };
  }

  if (zoom === 'quarter') {
    // 45 days past + 45 days future (90 days)
    const startMs = Date.UTC(y, m, d - 45, 0, 0, 0);
    const endMs = Date.UTC(y, m, d + 45, 0, 0, 0);
    const ticks: TimelineAxisTick[] = [];
    for (let i = 0; i <= 90; i += 15) {
      const dt = new Date(startMs + i * DAY_MS);
      ticks.push({
        label: dt.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          timeZone: 'UTC',
        }),
        pct: (i / 90) * 100,
      });
    }
    return {
      startMs,
      endMs,
      label: `90-Day Window (${new Date(startMs).toLocaleDateString('en-GB', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })} – ${new Date(endMs).toLocaleDateString('en-GB', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })})`,
      ticks,
    };
  }

  // Year: 180 days past + 185 days future (365 days)
  const startMs = Date.UTC(y, m, d - 180, 0, 0, 0);
  const endMs = Date.UTC(y, m, d + 185, 0, 0, 0);
  const ticks: TimelineAxisTick[] = [];
  for (let i = 0; i < 12; i++) {
    const dt = new Date(startMs + i * 30 * DAY_MS);
    ticks.push({
      label: dt.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }),
      pct: ((i * 30) / 365) * 100,
    });
  }
  return {
    startMs,
    endMs,
    label: `12-Month View (${new Date(startMs).toLocaleDateString('en-GB', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })} – ${new Date(endMs).toLocaleDateString('en-GB', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })})`,
    ticks,
  };
}

/**
 * Checks whether an engineer's trade/role aligns with a job's category or description.
 */
export function evaluateTradeMatch(
  engineerRoleOrTrade?: string,
  jobCategory?: string
): 'matched' | 'mismatch' | 'unknown' {
  const eng = (engineerRoleOrTrade || '').trim().toLowerCase();
  const cat = (jobCategory || '').trim().toLowerCase();
  if (!eng || !cat) return 'unknown';

  const groups: string[][] = [
    ['hvac', 'heating', 'boiler', 'mechanical', 'cooling', 'ventilation', 'ahu', 'chiller', 'gas', 'f-gas'],
    ['electrical', 'electrician', 'lighting', 'switchgear', 'power', 'eicr', 'pat'],
    ['plumbing', 'water', 'legionella', 'l8', 'drainage', 'calorifier', 'pipe'],
    ['fire', 'alarm', 'sprinkler', 'life safety', 'security', 'access', 'cctv'],
    ['lift', 'loler', 'elevator', 'escalator'],
    ['fabric', 'carpenter', 'building', 'general', 'handyman', 'estates', 'technician', 'engineer'],
  ];

  // Multi-skilled / Estates Engineer / Technician matches general & fabric work
  if (eng.includes('multi') || eng.includes('estates') || eng.includes('supervisor') || eng.includes('admin')) {
    return 'matched';
  }

  for (const tokens of groups) {
    const engIn = tokens.some((t) => eng.includes(t));
    const catIn = tokens.some((t) => cat.includes(t));
    if (engIn && catIn) return 'matched';
  }

  return 'mismatch';
}

/**
 * Flags overlapping timeline items on the same track/row (clash detection).
 */
export function detectTrackClashes(items: UniversalTimelineItem[]): number {
  let clashCount = 0;
  const sorted = [...items].sort((a, b) => a.startMs - b.startMs);
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      // Two items clash if they overlap in time and at least one is upcoming/active (or both are same-day scheduled visits)
      if (b.startMs < a.endMs) {
        a.hasClash = true;
        b.hasClash = true;
        clashCount++;
      } else {
        break;
      }
    }
  }
  return clashCount;
}

/**
 * Resolves a contractor's earliest expiring accreditation/insurance/contract date.
 */
export function getContractorEarliestAccreditationExpiry(
  contractor: ContractorSupplier,
  documents: ComplianceDocument[]
): { iso: string | null; label: string | null } {
  const candidates: { iso: string; label: string }[] = [];

  const primaryContract = resolvePrimaryContractorContract(contractor);
  if (primaryContract?.contract?.endDate) {
    candidates.push({
      iso: primaryContract.contract.endDate,
      label: `Contract (${primaryContract.contract.title || 'Agreement'})`,
    });
  }

  for (const doc of documents) {
    if (doc.contractorId !== contractor.id) continue;
    if (!doc.expiryDate) continue;
    if (
      doc.category === 'insurance' ||
      doc.category === 'accreditation' ||
      doc.category === 'statutory_certificate' ||
      doc.category === 'rams'
    ) {
      candidates.push({
        iso: doc.expiryDate,
        label: doc.title || doc.fileName,
      });
    }
  }

  if (candidates.length === 0) return { iso: null, label: null };
  candidates.sort((a, b) => a.iso.localeCompare(b.iso));
  return candidates[0];
}

function projectToWindow(
  startMs: number,
  endMs: number,
  windowStartMs: number,
  windowEndMs: number
): { leftPct: number; widthPct: number } | null {
  if (endMs < windowStartMs || startMs > windowEndMs) return null;
  const span = Math.max(1, windowEndMs - windowStartMs);
  const clampedStart = Math.max(windowStartMs, startMs);
  const clampedEnd = Math.min(windowEndMs, Math.max(clampedStart + 30 * 60 * 1000, endMs));
  const leftPct = ((clampedStart - windowStartMs) / span) * 100;
  const rawWidth = ((clampedEnd - clampedStart) / span) * 100;
  const widthPct = Math.max(2.6, Math.min(100 - leftPct, rawWidth));
  return { leftPct, widthPct };
}

export interface BuildUniversalTimelineInput {
  scopeType: TimelineScopeType;
  scopeId?: string;
  zoom: TimelineZoomRange;
  globalMode?: GlobalTimelineMode;
  /** Grouping strategy used for Assets & Groups plant timeline rows (default: 'explicit') */
  assetGroupKind?: AssetGroupKind;
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  /** Optional pre-resolved AssetGroupSummary (e.g. smart same-name or type group active in Asset 360) */
  activeGroupOverride?: AssetGroupSummary | null;
  anchorDate?: Date;
  referenceNow?: Date;
  tenantId?: string;
  dataset: RelationalDataset;
  teamMembers?: ManagedTeamMember[];
  changeLogs?: SessionChangeLogEntry[];
}

/**
 * Pure, deterministic builder for the Universal Visual Timeline across all 4 scopes:
 * - global (People & Contractors shift view + Assets & Groups collapsible clash view)
 * - asset (Single Asset 360 continuous track + repeat-fault 30d cues)
 * - group (Grouped Asset 360 collapsible parent + worst-case roll-ups & clashes)
 * - contractor (Contractor History & Schedule grouped by Site/Asset + PO chips, cert dots & accreditation expiry warnings)
 */
export function buildUniversalTimeline(
  input: BuildUniversalTimelineInput
): UniversalTimelineModel {
  const {
    scopeType,
    scopeId,
    zoom,
    globalMode = 'people',
    assetGroupKind = 'explicit',
    explicitGroups = [],
    aliasRules = [],
    activeGroupOverride = null,
    anchorDate,
    referenceNow = new Date(),
    tenantId,
    dataset,
    teamMembers = [],
    changeLogs = [],
  } = input;

  const nowMs = referenceNow.getTime();
  const windowAnchor = anchorDate || referenceNow;
  const { startMs: windowStartMs, endMs: windowEndMs, label: windowLabel, ticks } =
    computeTimelineWindow(zoom, windowAnchor);

  const todayPct =
    nowMs >= windowStartMs && nowMs <= windowEndMs
      ? ((nowMs - windowStartMs) / Math.max(1, windowEndMs - windowStartMs)) * 100
      : null;

  // Enforce strict tenant isolation across all collections
  const belongs = (recOrgId?: string) => !tenantId || !recOrgId || recOrgId === tenantId;
  const tenantAssetsRaw = (dataset.assets || []).filter((a) => belongs(a.orgId));
  const assets = tenantAssetsRaw.filter((a) => !a.isVirtualParent);
  const contractors = (dataset.contractors || []).filter((c) => belongs(c.orgId));
  const ppmRegimes = (dataset.ppmRegimes || []).filter((r) => belongs(r.orgId));
  const callouts = (dataset.callouts || []).filter((c) => belongs(c.orgId));
  const reactiveJobs = (dataset.reactiveJobs || []).filter((j) => belongs(j.tenantId));
  const purchaseOrders = (dataset.purchaseOrders || []).filter((p) => belongs(p.orgId));
  const documents = (dataset.documents || []).filter((d) => belongs(d.orgId));

  // Helper lookups
  const assetById = new Map<string, AssetItem>();
  for (const a of assets) assetById.set(a.id, a);

  const findPoForWork = (opts: { calloutId?: string; reactiveJobId?: string; assetId?: string; contractorId?: string }) => {
    return purchaseOrders.find(
      (po) =>
        (opts.calloutId && po.calloutId === opts.calloutId) ||
        (opts.reactiveJobId && po.reactiveJobId === opts.reactiveJobId) ||
        (opts.assetId && opts.contractorId && po.assetId === opts.assetId && po.contractorId === opts.contractorId)
    );
  };

  const findCertDotForAssetOrContractor = (assetId?: string, contractorId?: string): { dot?: ExceptionSeverity; label?: string } => {
    const matched = documents.filter(
      (d) =>
        (assetId && d.assetId === assetId) ||
        (contractorId && d.contractorId === contractorId)
    );
    if (matched.length === 0) return {};
    let worst: ExceptionSeverity = 'ok';
    let label = `${matched.length} cert${matched.length === 1 ? '' : 's'} on file`;
    for (const d of matched) {
      const st = getDocumentExpiryStatus(d.expiryDate, referenceNow);
      if (st === 'expired') {
        worst = 'critical';
        label = `Expired: ${d.title || d.fileName}`;
      } else if ((st === 'expiring_30d' || st === 'expiring_60d') && worst !== 'critical') {
        worst = 'warning';
        label = `Expiring soon: ${d.title || d.fileName}`;
      }
    }
    return { dot: worst, label };
  };

  // Default visual duration by zoom so events are readable bars in every zoom level
  const defaultDurationMs =
    zoom === 'day'
      ? 2 * HOUR_MS
      : zoom === 'week'
      ? 12 * HOUR_MS
      : zoom === 'month'
      ? 1.5 * DAY_MS
      : zoom === 'quarter'
      ? 3 * DAY_MS
      : 7 * DAY_MS;

  const makeItem = (
    raw: Omit<UniversalTimelineItem, 'leftPct' | 'widthPct' | 'isPast'>
  ): UniversalTimelineItem | null => {
    const proj = projectToWindow(raw.startMs, raw.endMs, windowStartMs, windowEndMs);
    if (!proj) return null;
    return {
      ...raw,
      leftPct: proj.leftPct,
      widthPct: proj.widthPct,
      isPast: raw.endMs < nowMs,
    };
  };

  const buildAssetEvents = (asset: AssetItem): UniversalTimelineItem[] => {
    const out: UniversalTimelineItem[] = [];

    // 1. Asset PPM regimes (upcoming due + last completed)
    const regimes = ppmRegimes.filter((r) => r.assetId === asset.id);
    if (regimes.length > 0) {
      for (const r of regimes) {
        const sfgMeta = getSfg20CriticalityMeta(r.sfg20Tier);
        const dueMs = parseDateMs(r.nextDueDate);
        if (dueMs !== null) {
          const isOverdue = dueMs < nowMs;
          const item = makeItem({
            id: `ppm-due-${r.id}`,
            title: r.regimeName,
            subtitle: `${r.frequency} · ${r.assignedTo || asset.assignedTo || 'Unassigned'}`,
            category: 'ppm',
            startMs: dueMs,
            endMs: dueMs + Math.max(defaultDurationMs, (r.estimatedHours || 2) * HOUR_MS),
            severity: isOverdue ? 'critical' : sfgMeta.severity,
            statusLabel: isOverdue ? 'Overdue PPM' : 'Scheduled PPM',
            isPendingConfirmation: !isOverdue && !r.contractorId,
            assigneeName: r.assignedTo || asset.assignedTo,
            assigneeInitials: getInitials(r.assignedTo || asset.assignedTo),
            primaryEntity: { type: 'ppm', id: r.id, label: r.regimeName },
            hoverSummary: `PPM (${sfgMeta.label}): ${r.regimeName} · Due ${r.nextDueDate || 'TBD'} · ${r.assignedTo || 'Unassigned'}`,
          });
          if (item) out.push(item);
        }
        const compMs = parseDateMs(r.lastCompletedDate);
        if (compMs !== null) {
          const item = makeItem({
            id: `ppm-done-${r.id}`,
            title: `${r.regimeName} (Completed)`,
            subtitle: r.assignedTo || 'Completed',
            category: 'ppm',
            startMs: compMs,
            endMs: compMs + defaultDurationMs,
            severity: 'ok',
            statusLabel: 'Completed PPM',
            assigneeName: r.assignedTo,
            assigneeInitials: getInitials(r.assignedTo),
            primaryEntity: { type: 'ppm', id: r.id, label: r.regimeName },
            hoverSummary: `Completed PPM: ${r.regimeName} on ${r.lastCompletedDate}`,
          });
          if (item) out.push(item);
        }
      }
    } else if (asset.nextDueDate) {
      const dueMs = parseDateMs(asset.nextDueDate);
      if (dueMs !== null) {
        const sfgMeta = getSfg20CriticalityMeta(asset.sfg20Tier);
        const isOverdue = dueMs < nowMs;
        const item = makeItem({
          id: `asset-ppm-${asset.id}`,
          title: `${asset.ppmFrequency || 'PPM'} Service`,
          subtitle: asset.assignedTo || 'Unassigned',
          category: 'ppm',
          startMs: dueMs,
          endMs: dueMs + defaultDurationMs,
          severity: isOverdue ? 'critical' : sfgMeta.severity,
          statusLabel: isOverdue ? 'Overdue PPM' : 'Scheduled PPM',
          assigneeName: asset.assignedTo,
          assigneeInitials: getInitials(asset.assignedTo),
          primaryEntity: { type: 'asset', id: asset.id, label: asset.assetCode },
          hoverSummary: `${asset.assetCode} PPM (${sfgMeta.label}) due ${asset.nextDueDate}`,
        });
        if (item) out.push(item);
      }
    }

    // 2. Call-Outs on this asset
    for (const co of callouts) {
      if (co.assetId !== asset.id && co.assetCode !== asset.assetCode) continue;
      const startMs = parseDateMs(co.calloutDateTime);
      if (startMs === null) continue;
      const endMs =
        parseDateMs(co.resolvedDateTime) ||
        startMs + Math.max(defaultDurationMs, 3 * HOUR_MS);
      const po = findPoForWork({ calloutId: co.id, assetId: asset.id, contractorId: co.contractorId });
      const cert = findCertDotForAssetOrContractor(asset.id, co.contractorId);
      const isClosed = co.isResolved || co.status === 'closed';
      const sev: ExceptionSeverity = isClosed
        ? 'ok'
        : co.priority === 'Emergency'
        ? 'critical'
        : 'warning';
      const item = makeItem({
        id: `callout-${co.id}`,
        title: `${co.referenceNumber} · ${co.defectDescription.slice(0, 42)}`,
        subtitle: co.contractorName || 'Contractor Call-Out',
        category: 'callout',
        startMs,
        endMs: Math.max(endMs, startMs + defaultDurationMs),
        severity: sev,
        statusLabel: isClosed ? 'Resolved Call-Out' : co.priority,
        isPendingConfirmation: !isClosed && !co.contractorAttended && startMs >= nowMs,
        assigneeName: co.contractorName,
        assigneeInitials: getInitials(co.contractorName),
        poChip: po ? { type: 'po', id: po.id, label: po.poNumber } : undefined,
        certificateDot: cert.dot,
        certificateLabel: cert.label,
        primaryEntity: { type: 'callout', id: co.id, label: co.referenceNumber },
        hoverSummary: `Call-Out ${co.referenceNumber}: ${co.defectDescription} (${co.contractorName})`,
      });
      if (item) out.push(item);
    }

    // 3. Reactive Breakdowns on this asset (skip callout mirrors)
    for (const rj of reactiveJobs) {
      if (rj.id.startsWith('callout-')) continue;
      if (rj.assetId !== asset.id && rj.assetCode !== asset.assetCode) continue;
      const startMs = parseDateMs(rj.startedAt || rj.createdAt);
      if (startMs === null) continue;
      const endMs =
        parseDateMs(rj.completedAt) ||
        startMs + Math.max(defaultDurationMs, 2 * HOUR_MS);
      const po = findPoForWork({ reactiveJobId: rj.id, assetId: asset.id });
      const sev: ExceptionSeverity =
        rj.status === 'completed'
          ? 'ok'
          : rj.urgency === 'Emergency'
          ? 'critical'
          : rj.urgency === 'Urgent' || rj.isPaused
          ? 'warning'
          : 'neutral';
      const item = makeItem({
        id: `reactive-${rj.id}`,
        title: `${rj.referenceNumber} · ${rj.description.slice(0, 42)}`,
        subtitle: rj.assignedEngineerName || 'Unassigned In-House',
        category: 'reactive',
        startMs,
        endMs: Math.max(endMs, startMs + defaultDurationMs),
        severity: sev,
        statusLabel: rj.isPaused ? 'On Hold / Parts' : rj.status,
        assigneeName: rj.assignedEngineerName,
        assigneeInitials: getInitials(rj.assignedEngineerName),
        poChip: po ? { type: 'po', id: po.id, label: po.poNumber } : undefined,
        primaryEntity: { type: 'reactive', id: rj.id, label: rj.referenceNumber },
        hoverSummary: `Reactive ${rj.referenceNumber}: ${rj.description} · ${rj.assignedEngineerName || 'Unassigned'}`,
      });
      if (item) out.push(item);
    }

    // 4. Asset modifications from change logs (single/group asset views)
    for (const log of changeLogs) {
      if (!log.assetCode || log.assetCode.toLowerCase() !== asset.assetCode.toLowerCase()) continue;
      const ts = parseDateMs(log.timestamp);
      if (ts === null) continue;
      const item = makeItem({
        id: `mod-${log.id}`,
        title: log.title,
        subtitle: log.userName || 'System',
        category: 'modification',
        startMs: ts,
        endMs: ts + defaultDurationMs * 0.7,
        severity: 'neutral',
        statusLabel: 'Modification',
        assigneeName: log.userName,
        assigneeInitials: getInitials(log.userName),
        primaryEntity: { type: 'asset', id: asset.id, label: asset.assetCode },
        hoverSummary: `Asset Modification: ${log.title}${log.details ? ` — ${log.details}` : ''}`,
      });
      if (item) out.push(item);
    }

    return out;
  };

  const count30dFaultsForAsset = (asset: AssetItem): number => {
    const cutoff = nowMs - 30 * DAY_MS;
    let count = 0;
    for (const co of callouts) {
      if (co.assetId !== asset.id && co.assetCode !== asset.assetCode) continue;
      const ms = parseDateMs(co.calloutDateTime);
      if (ms !== null && ms >= cutoff && ms <= nowMs) count++;
    }
    for (const rj of reactiveJobs) {
      if (rj.id.startsWith('callout-')) continue;
      if (rj.assetId !== asset.id && rj.assetCode !== asset.assetCode) continue;
      const ms = parseDateMs(rj.createdAt);
      if (ms !== null && ms >= cutoff && ms <= nowMs) count++;
    }
    return count;
  };

  const rows: UniversalTimelineRow[] = [];
  let repeatFaultCue: string | null = null;
  let accreditationExpiryWarning: string | null = null;
  let earliestAccreditationExpiryIso: string | null = null;

  // ============================================================================
  // SCOPE 1: SINGLE ASSET (Asset 360)
  // ============================================================================
  if (scopeType === 'asset') {
    const asset = assets.find((a) => a.id === scopeId) || assets[0];
    if (asset) {
      const items = buildAssetEvents(asset);
      const clashCount = detectTrackClashes(items);
      const faults30d = count30dFaultsForAsset(asset);
      if (faults30d >= 2) {
        repeatFaultCue = `↻ ${faults30d}x in 30d`;
      }
      const worstSev = items.reduce<ExceptionSeverity>(
        (acc, it) => pickWorstSeverity(acc, it.severity),
        'ok'
      );
      rows.push({
        id: `asset-row-${asset.id}`,
        title: `${asset.assetCode} · ${asset.assetDescription}`,
        subtitle: `${asset.building} · ${asset.location}`,
        rowKind: 'asset',
        worstCaseSeverity: clashCount > 0 ? pickWorstSeverity(worstSev, 'warning') : worstSev,
        worstCaseCue: repeatFaultCue || (clashCount > 0 ? `${clashCount} schedule clash` : undefined),
        clashCount,
        repeatFault30dCount: faults30d,
        entityLink: { type: 'asset', id: asset.id, label: asset.assetCode },
        items,
      });
    }
  }

  // ============================================================================
  // SCOPE 2: GROUPED ASSET (Asset 360 Group View)
  // ============================================================================
  else if (scopeType === 'group') {
    const groups = resolveAsset360GroupsByMode({
      assets: tenantAssetsRaw,
      tenantId,
      explicitGroups,
      aliasRules,
      mode: assetGroupKind,
    });
    const group: AssetGroupSummary | undefined =
      activeGroupOverride ||
      groups.find((g) => g.id === scopeId) ||
      resolveAssetGroups(tenantAssetsRaw, tenantId, explicitGroups, aliasRules).find(
        (g) => g.id === scopeId
      ) ||
      groups[0];
    if (group) {
      const childRows: UniversalTimelineRow[] = [];
      const parentItems: UniversalTimelineItem[] = [];
      let totalGroupClashes = 0;
      let totalGroupFaults30d = 0;
      let groupWorstSeverity: ExceptionSeverity = 'ok';
      let groupWorstCue: string | undefined;

      for (const member of group.memberAssets) {
        const items = buildAssetEvents(member);
        const clashes = detectTrackClashes(items);
        const faults30d = count30dFaultsForAsset(member);
        totalGroupClashes += clashes;
        totalGroupFaults30d += faults30d;

        const memberWorst = items.reduce<ExceptionSeverity>(
          (acc, it) => pickWorstSeverity(acc, it.severity),
          'ok'
        );
        const certCheck = findCertDotForAssetOrContractor(member.id);
        const combinedWorst = certCheck.dot
          ? pickWorstSeverity(memberWorst, certCheck.dot)
          : memberWorst;

        groupWorstSeverity = pickWorstSeverity(groupWorstSeverity, combinedWorst);
        if (!groupWorstCue && (combinedWorst === 'critical' || clashes > 0)) {
          groupWorstCue =
            clashes > 0
              ? `Clash on ${member.assetCode}`
              : certCheck.dot === 'critical'
              ? `${member.assetCode}: ${certCheck.label}`
              : `Overdue / Critical on ${member.assetCode}`;
        }

        // Add summarized items into parent track as well
        for (const it of items) {
          parentItems.push({
            ...it,
            id: `grp-${member.id}-${it.id}`,
            title: `[${member.assetCode}] ${it.title}`,
          });
        }

        childRows.push({
          id: `group-child-${member.id}`,
          parentRowId: `group-parent-${group.id}`,
          title: `${member.assetCode} · ${member.assetDescription}`,
          subtitle: member.location,
          rowKind: 'asset',
          worstCaseSeverity: combinedWorst,
          worstCaseCue:
            faults30d >= 2
              ? `↻ ${faults30d}x in 30d`
              : clashes > 0
              ? `${clashes} clash`
              : certCheck.dot === 'critical' || certCheck.dot === 'warning'
              ? certCheck.label
              : undefined,
          clashCount: clashes,
          repeatFault30dCount: faults30d,
          entityLink: { type: 'asset', id: member.id, label: member.assetCode },
          items,
        });
      }

      const groupAssetIds = new Set(group.memberAssets.map((m) => m.id));
      const groupSpend = purchaseOrders
        .filter(
          (po) =>
            po.status !== 'cancelled' &&
            po.status !== 'rejected' &&
            ((po.assetId && groupAssetIds.has(po.assetId)) ||
              (po.additionalAssetIds || []).some((id) => groupAssetIds.has(id)))
        )
        .reduce((s, po) => s + (po.grossAmount || 0), 0);

      if (totalGroupFaults30d >= 2) {
        repeatFaultCue = `↻ ${totalGroupFaults30d}x across group in 30d`;
      }

      rows.push({
        id: `group-parent-${group.id}`,
        title: `${group.name} (${group.memberAssets.length} units)`,
        subtitle: `${group.building} · Worst-case roll-up`,
        rowKind: 'group',
        isCollapsible: true,
        worstCaseSeverity:
          totalGroupClashes > 0
            ? pickWorstSeverity(groupWorstSeverity, 'warning')
            : groupWorstSeverity,
        worstCaseCue: groupWorstCue || (totalGroupClashes > 0 ? `${totalGroupClashes} clashes` : undefined),
        clashCount: totalGroupClashes,
        repeatFault30dCount: totalGroupFaults30d,
        additiveSpendGbp: Math.round(groupSpend * 100) / 100,
        items: parentItems,
      });
      rows.push(...childRows);
    }
  }

  // ============================================================================
  // SCOPE 3: CONTRACTOR PROFILE (History & Schedule grouped by Site / Asset)
  // ============================================================================
  else if (scopeType === 'contractor') {
    const contractor = contractors.find((c) => c.id === scopeId) || contractors[0];
    if (contractor) {
      const earliestExpiry = getContractorEarliestAccreditationExpiry(contractor, documents);
      earliestAccreditationExpiryIso = earliestExpiry.iso;
      const expiryMs = parseDateMs(earliestExpiry.iso || undefined);

      const siteAssetBuckets = new Map<
        string,
        {
          key: string;
          title: string;
          subtitle: string;
          asset?: AssetItem;
          items: UniversalTimelineItem[];
        }
      >();

      const ensureBucket = (asset?: AssetItem, fallbackSite?: string) => {
        const key = asset ? `asset:${asset.id}` : `site:${fallbackSite || 'General Estate'}`;
        if (!siteAssetBuckets.has(key)) {
          siteAssetBuckets.set(key, {
            key,
            title: asset
              ? `${asset.building} · ${asset.assetCode}`
              : `${fallbackSite || 'General Estate'} · Unlinked Site Visit`,
            subtitle: asset ? asset.assetDescription : contractor.tradeCategory,
            asset,
            items: [],
          });
        }
        return siteAssetBuckets.get(key)!;
      };

      let expiryGateTriggered = false;

      // 1. Contractor's Call-Outs
      for (const co of callouts) {
        const matches =
          co.contractorId === contractor.id ||
          (co.contractorName &&
            co.contractorName.trim().toLowerCase() === contractor.companyName.trim().toLowerCase());
        if (!matches) continue;
        const startMs = parseDateMs(co.calloutDateTime);
        if (startMs === null) continue;
        const endMs = parseDateMs(co.resolvedDateTime) || startMs + defaultDurationMs;
        const asset = co.assetId ? assetById.get(co.assetId) : undefined;
        const po = findPoForWork({ calloutId: co.id, assetId: co.assetId, contractorId: contractor.id });
        const cert = findCertDotForAssetOrContractor(co.assetId, contractor.id);
        const isClosed = co.isResolved || co.status === 'closed';
        const isUpcoming = startMs >= nowMs;
        const expiresBeforeVisit = Boolean(isUpcoming && expiryMs !== null && expiryMs <= startMs);
        if (expiresBeforeVisit) expiryGateTriggered = true;

        const item = makeItem({
          id: `con-co-${co.id}`,
          title: `${co.referenceNumber} · ${co.defectDescription.slice(0, 38)}`,
          subtitle: isClosed ? 'Completed Visit' : isUpcoming ? 'Pending Confirmation' : 'Active Call-Out',
          category: 'callout',
          startMs,
          endMs: Math.max(endMs, startMs + defaultDurationMs),
          isPendingConfirmation: isUpcoming && !co.contractorAttended,
          hasAccreditationExpiryWarning: expiresBeforeVisit,
          accreditationWarningLabel: expiresBeforeVisit
            ? `${earliestExpiry.label} expires ${earliestExpiry.iso} before visit`
            : undefined,
          severity: expiresBeforeVisit
            ? 'warning'
            : isClosed
            ? 'ok'
            : co.priority === 'Emergency'
            ? 'critical'
            : 'warning',
          statusLabel: isClosed ? 'Completed' : isUpcoming ? 'Pending Confirmation' : co.status,
          poChip: po ? { type: 'po', id: po.id, label: po.poNumber } : undefined,
          certificateDot: cert.dot,
          certificateLabel: cert.label,
          primaryEntity: { type: 'callout', id: co.id, label: co.referenceNumber },
          hoverSummary: `${co.referenceNumber} at ${co.building}: ${co.defectDescription}${
            expiresBeforeVisit ? ` ⚠ ${earliestExpiry.label} expires ${earliestExpiry.iso}` : ''
          }`,
        });
        if (item) ensureBucket(asset, co.building).items.push(item);
      }

      // 2. Contractor's Assigned PPMs
      for (const r of ppmRegimes) {
        const asset = assetById.get(r.assetId);
        const matches =
          r.contractorId === contractor.id ||
          (r.assignedTo &&
            r.assignedTo.trim().toLowerCase() === contractor.companyName.trim().toLowerCase()) ||
          (asset && doesAssetMatchContractor(asset.assignedTo, contractor.companyName));
        if (!matches) continue;

        const dueMs = parseDateMs(r.nextDueDate);
        if (dueMs !== null) {
          const isUpcoming = dueMs >= nowMs;
          const expiresBeforeVisit = Boolean(isUpcoming && expiryMs !== null && expiryMs <= dueMs);
          if (expiresBeforeVisit) expiryGateTriggered = true;
          const po = findPoForWork({ assetId: r.assetId, contractorId: contractor.id });
          const cert = findCertDotForAssetOrContractor(r.assetId, contractor.id);
          const item = makeItem({
            id: `con-ppm-${r.id}`,
            title: r.regimeName,
            subtitle: `${r.frequency} PPM`,
            category: 'ppm',
            startMs: dueMs,
            endMs: dueMs + defaultDurationMs,
            isPendingConfirmation: isUpcoming,
            hasAccreditationExpiryWarning: expiresBeforeVisit,
            accreditationWarningLabel: expiresBeforeVisit
              ? `${earliestExpiry.label} expires ${earliestExpiry.iso} before visit`
              : undefined,
            severity: expiresBeforeVisit
              ? 'warning'
              : dueMs < nowMs
              ? 'critical'
              : getSfg20CriticalityMeta(r.sfg20Tier).severity,
            statusLabel: dueMs < nowMs ? 'Overdue PPM' : 'Pending Confirmation',
            poChip: po ? { type: 'po', id: po.id, label: po.poNumber } : undefined,
            certificateDot: cert.dot,
            certificateLabel: cert.label,
            primaryEntity: { type: 'ppm', id: r.id, label: r.regimeName },
            hoverSummary: `PPM: ${r.regimeName} (${r.frequency}) due ${r.nextDueDate}${
              expiresBeforeVisit ? ` ⚠ ${earliestExpiry.label} expires before visit` : ''
            }`,
          });
          if (item) ensureBucket(asset, asset?.building).items.push(item);
        }

        const compMs = parseDateMs(r.lastCompletedDate);
        if (compMs !== null) {
          const po = findPoForWork({ assetId: r.assetId, contractorId: contractor.id });
          const cert = findCertDotForAssetOrContractor(r.assetId, contractor.id);
          const item = makeItem({
            id: `con-ppm-done-${r.id}`,
            title: `${r.regimeName} (Completed)`,
            subtitle: 'PPM Visit',
            category: 'ppm',
            startMs: compMs,
            endMs: compMs + defaultDurationMs,
            severity: 'ok',
            statusLabel: 'Completed',
            poChip: po ? { type: 'po', id: po.id, label: po.poNumber } : undefined,
            certificateDot: cert.dot,
            certificateLabel: cert.label,
            primaryEntity: { type: 'ppm', id: r.id, label: r.regimeName },
            hoverSummary: `Completed PPM: ${r.regimeName} on ${r.lastCompletedDate}`,
          });
          if (item) ensureBucket(asset, asset?.building).items.push(item);
        }
      }

      // 3. Fallback asset-level nextDueDate for assets assigned to this contractor with no regimes
      for (const a of assets) {
        if (!doesAssetMatchContractor(a.assignedTo, contractor.companyName) && a.contractorId !== contractor.id) {
          continue;
        }
        if (ppmRegimes.some((r) => r.assetId === a.id)) continue;
        const dueMs = parseDateMs(a.nextDueDate);
        if (dueMs === null) continue;
        const isUpcoming = dueMs >= nowMs;
        const expiresBeforeVisit = Boolean(isUpcoming && expiryMs !== null && expiryMs <= dueMs);
        if (expiresBeforeVisit) expiryGateTriggered = true;
        const po = findPoForWork({ assetId: a.id, contractorId: contractor.id });
        const cert = findCertDotForAssetOrContractor(a.id, contractor.id);
        const item = makeItem({
          id: `con-asset-ppm-${a.id}`,
          title: `${a.ppmFrequency || 'Scheduled'} PPM · ${a.assetCode}`,
          subtitle: a.assetDescription,
          category: 'ppm',
          startMs: dueMs,
          endMs: dueMs + defaultDurationMs,
          isPendingConfirmation: isUpcoming,
          hasAccreditationExpiryWarning: expiresBeforeVisit,
          accreditationWarningLabel: expiresBeforeVisit
            ? `${earliestExpiry.label} expires ${earliestExpiry.iso} before visit`
            : undefined,
          severity: expiresBeforeVisit ? 'warning' : dueMs < nowMs ? 'critical' : 'ok',
          statusLabel: dueMs < nowMs ? 'Overdue' : 'Pending Confirmation',
          poChip: po ? { type: 'po', id: po.id, label: po.poNumber } : undefined,
          certificateDot: cert.dot,
          certificateLabel: cert.label,
          primaryEntity: { type: 'asset', id: a.id, label: a.assetCode },
          hoverSummary: `${a.assetCode} PPM due ${a.nextDueDate}`,
        });
        if (item) ensureBucket(a, a.building).items.push(item);
      }

      if (expiryGateTriggered && earliestExpiry.iso) {
        accreditationExpiryWarning = `${earliestExpiry.label} expires on ${earliestExpiry.iso} — before one or more scheduled visits.`;
      }

      for (const bucket of siteAssetBuckets.values()) {
        const clashes = detectTrackClashes(bucket.items);
        const worst = bucket.items.reduce<ExceptionSeverity>(
          (acc, it) => pickWorstSeverity(acc, it.severity),
          'ok'
        );
        rows.push({
          id: `con-row-${bucket.key}`,
          title: bucket.title,
          subtitle: bucket.subtitle,
          rowKind: 'site_asset',
          worstCaseSeverity: clashes > 0 ? pickWorstSeverity(worst, 'warning') : worst,
          worstCaseCue: bucket.items.some((i) => i.hasAccreditationExpiryWarning)
            ? 'Accreditation expires before visit'
            : clashes > 0
            ? `${clashes} overlap`
            : undefined,
          clashCount: clashes,
          repeatFault30dCount: 0,
          entityLink: bucket.asset
            ? { type: 'asset', id: bucket.asset.id, label: bucket.asset.assetCode }
            : undefined,
          items: bucket.items,
        });
      }
    }
  }

  // ============================================================================
  // SCOPE 4: GLOBAL DISPATCH & PLANT TIMELINE
  // ============================================================================
  else if (scopeType === 'global') {
    if (globalMode === 'people') {
      // Rows for internal engineers + external contractors
      const personRows = new Map<string, UniversalTimelineRow>();

      for (const member of teamMembers) {
        if (member.status === 'suspended') continue;
        const key = `eng:${member.name.trim().toLowerCase()}`;
        personRows.set(key, {
          id: `global-eng-${member.id}`,
          title: member.name,
          subtitle: member.role || 'In-House Engineer',
          rowKind: 'person',
          avatarInitials: getInitials(member.name),
          tradeLabel: member.role || 'Estates Engineer',
          tradeMatchDot: 'ok',
          worstCaseSeverity: 'ok',
          clashCount: 0,
          repeatFault30dCount: 0,
          items: [],
        });
      }

      // Unassigned row for visibility
      const unassignedRow: UniversalTimelineRow = {
        id: 'global-eng-unassigned',
        title: 'Unassigned Queue',
        subtitle: 'Awaiting engineer or contractor dispatch',
        rowKind: 'person',
        avatarInitials: '?',
        tradeMatchDot: 'warning',
        worstCaseSeverity: 'neutral',
        clashCount: 0,
        repeatFault30dCount: 0,
        items: [],
      };

      for (const rj of reactiveJobs) {
        if (rj.id.startsWith('callout-')) continue;
        const rawStart = parseDateMs(rj.startedAt || rj.createdAt);
        if (rawStart === null) continue;
        // In Day shift view, project active/open jobs onto today's shift if created earlier and still open
        let startMs = rawStart;
        if (zoom === 'day' && rj.status !== 'completed' && rawStart < windowStartMs) {
          const offsetHrs = (Math.abs(rj.id.charCodeAt(rj.id.length - 1)) % 5) + 0.5;
          startMs = windowStartMs + offsetHrs * HOUR_MS;
        }
        const endMs =
          parseDateMs(rj.completedAt) ||
          startMs + Math.max(defaultDurationMs, 2 * HOUR_MS);
        const key = rj.assignedEngineerName
          ? `eng:${rj.assignedEngineerName.trim().toLowerCase()}`
          : '';
        let targetRow = key ? personRows.get(key) : unassignedRow;
        if (key && !targetRow) {
          targetRow = {
            id: `global-eng-dyn-${key}`,
            title: rj.assignedEngineerName!,
            subtitle: 'In-House Engineer',
            rowKind: 'person',
            avatarInitials: getInitials(rj.assignedEngineerName),
            tradeLabel: 'In-House',
            tradeMatchDot: 'ok',
            worstCaseSeverity: 'ok',
            clashCount: 0,
            repeatFault30dCount: 0,
            items: [],
          };
          personRows.set(key, targetRow);
        }
        const match = evaluateTradeMatch(targetRow?.tradeLabel, rj.category);
        const item = makeItem({
          id: `glob-rj-${rj.id}`,
          title: `${rj.referenceNumber} · ${rj.description.slice(0, 34)}`,
          subtitle: `${rj.site} · ${rj.category}`,
          category: 'reactive',
          startMs,
          endMs: Math.max(endMs, startMs + defaultDurationMs),
          severity:
            rj.status === 'completed'
              ? 'ok'
              : rj.urgency === 'Emergency'
              ? 'critical'
              : rj.urgency === 'Urgent' || rj.isPaused
              ? 'warning'
              : 'neutral',
          statusLabel: rj.isPaused ? 'On Hold / Parts' : rj.status,
          assigneeName: rj.assignedEngineerName || 'Unassigned',
          assigneeInitials: getInitials(rj.assignedEngineerName),
          tradeMatch: match,
          primaryEntity: { type: 'reactive', id: rj.id, label: rj.referenceNumber },
          hoverSummary: `${rj.referenceNumber} (${rj.urgency}): ${rj.description} · ${rj.site}`,
        });
        if (item && targetRow) {
          targetRow.items.push(item);
          targetRow.worstCaseSeverity = pickWorstSeverity(targetRow.worstCaseSeverity, item.severity);
          if (match === 'mismatch') targetRow.tradeMatchDot = 'warning';
        }
      }

      // External Contractor rows
      const contractorRows = new Map<string, UniversalTimelineRow>();
      for (const c of contractors.slice(0, 18)) {
        const cRow: UniversalTimelineRow = {
          id: `global-con-${c.id}`,
          title: c.companyName,
          subtitle: `${c.tradeCategory} · External Contractor`,
          rowKind: 'contractor',
          avatarInitials: getInitials(c.companyName),
          tradeLabel: c.tradeCategory,
          tradeMatchDot: 'ok',
          worstCaseSeverity: 'ok',
          clashCount: 0,
          repeatFault30dCount: 0,
          entityLink: { type: 'contractor', id: c.id, label: c.companyName },
          items: [],
        };
        contractorRows.set(c.id, cRow);
      }

      for (const co of callouts) {
        const c =
          contractors.find((x) => x.id === co.contractorId) ||
          contractors.find(
            (x) =>
              x.companyName.trim().toLowerCase() === (co.contractorName || '').trim().toLowerCase()
          );
        if (!c) continue;
        const row = contractorRows.get(c.id);
        if (!row) continue;
        const rawStart = parseDateMs(co.calloutDateTime);
        if (rawStart === null) continue;
        let startMs = rawStart;
        if (zoom === 'day' && !co.isResolved && co.status !== 'closed' && rawStart < windowStartMs) {
          startMs = windowStartMs + 2 * HOUR_MS;
        }
        const endMs = parseDateMs(co.resolvedDateTime) || startMs + defaultDurationMs;
        const match = evaluateTradeMatch(c.tradeCategory, co.tradeCategory || co.defectDescription);
        const item = makeItem({
          id: `glob-co-${co.id}`,
          title: `${co.referenceNumber} · ${co.assetCode || co.building}`,
          subtitle: co.defectDescription.slice(0, 40),
          category: 'callout',
          startMs,
          endMs: Math.max(endMs, startMs + defaultDurationMs),
          severity:
            co.isResolved || co.status === 'closed'
              ? 'ok'
              : co.priority === 'Emergency'
              ? 'critical'
              : 'warning',
          statusLabel: co.isResolved ? 'Resolved' : co.priority,
          assigneeName: c.companyName,
          assigneeInitials: getInitials(c.companyName),
          tradeMatch: match,
          primaryEntity: { type: 'callout', id: co.id, label: co.referenceNumber },
          hoverSummary: `Call-Out ${co.referenceNumber} (${c.companyName}): ${co.defectDescription}`,
        });
        if (item) {
          row.items.push(item);
          row.worstCaseSeverity = pickWorstSeverity(row.worstCaseSeverity, item.severity);
        }
      }

      if (unassignedRow.items.length > 0) {
        unassignedRow.clashCount = detectTrackClashes(unassignedRow.items);
        rows.push(unassignedRow);
      }
      for (const r of personRows.values()) {
        r.clashCount = detectTrackClashes(r.items);
        rows.push(r);
      }
      for (const r of contractorRows.values()) {
        if (r.items.length > 0) {
          r.clashCount = detectTrackClashes(r.items);
          rows.push(r);
        }
      }
    } else {
      // Global Assets & Groups view (collapsible plant groups across Explicit, Same-Name Site & Category modes + clash detection)
      const groups = resolveAsset360GroupsByMode({
        assets: tenantAssetsRaw,
        tenantId,
        explicitGroups,
        aliasRules,
        mode: assetGroupKind,
        onlyMultiUnitForSmart: assetGroupKind === 'same_name_site',
      });
      const groupedAssetIds = new Set<string>();

      for (const g of groups.slice(0, 12)) {
        const childRows: UniversalTimelineRow[] = [];
        const parentItems: UniversalTimelineItem[] = [];
        let groupClashes = 0;
        let groupWorst: ExceptionSeverity = 'ok';

        for (const member of g.memberAssets) {
          groupedAssetIds.add(member.id);
          const items = buildAssetEvents(member);
          if (items.length === 0) continue;
          const clashes = detectTrackClashes(items);
          groupClashes += clashes;
          const memberWorst = items.reduce<ExceptionSeverity>(
            (acc, it) => pickWorstSeverity(acc, it.severity),
            'ok'
          );
          groupWorst = pickWorstSeverity(groupWorst, memberWorst);
          for (const it of items) {
            parentItems.push({ ...it, id: `gg-${member.id}-${it.id}`, title: `[${member.assetCode}] ${it.title}` });
          }
          childRows.push({
            id: `global-grp-child-${g.id}-${member.id}`,
            parentRowId: `global-grp-${g.id}`,
            title: `${member.assetCode} · ${member.assetDescription}`,
            subtitle: member.location,
            rowKind: 'asset',
            worstCaseSeverity: clashes > 0 ? pickWorstSeverity(memberWorst, 'warning') : memberWorst,
            worstCaseCue: clashes > 0 ? `${clashes} clash` : undefined,
            clashCount: clashes,
            repeatFault30dCount: count30dFaultsForAsset(member),
            entityLink: { type: 'asset', id: member.id, label: member.assetCode },
            items,
          });
        }

        if (parentItems.length > 0) {
          rows.push({
            id: `global-grp-${g.id}`,
            title: `${g.name} (${g.memberAssets.length} units)`,
            subtitle: g.building,
            rowKind: 'group',
            isCollapsible: true,
            worstCaseSeverity: groupClashes > 0 ? pickWorstSeverity(groupWorst, 'warning') : groupWorst,
            worstCaseCue: groupClashes > 0 ? `${groupClashes} scheduling clash` : undefined,
            clashCount: groupClashes,
            repeatFault30dCount: 0,
            items: parentItems,
          });
          rows.push(...childRows);
        }
      }

      // Add standalone assets with events in this window (capped at 15 for speed)
      let standaloneCount = 0;
      for (const a of assets) {
        if (groupedAssetIds.has(a.id)) continue;
        if (standaloneCount >= 15) break;
        const items = buildAssetEvents(a);
        if (items.length === 0) continue;
        standaloneCount++;
        const clashes = detectTrackClashes(items);
        const worst = items.reduce<ExceptionSeverity>(
          (acc, it) => pickWorstSeverity(acc, it.severity),
          'ok'
        );
        const faults30d = count30dFaultsForAsset(a);
        rows.push({
          id: `global-asset-${a.id}`,
          title: `${a.assetCode} · ${a.assetDescription}`,
          subtitle: `${a.building} · ${a.location}`,
          rowKind: 'asset',
          worstCaseSeverity: clashes > 0 ? pickWorstSeverity(worst, 'warning') : worst,
          worstCaseCue:
            clashes > 0
              ? `${clashes} clash`
              : faults30d >= 2
              ? `↻ ${faults30d}x in 30d`
              : undefined,
          clashCount: clashes,
          repeatFault30dCount: faults30d,
          entityLink: { type: 'asset', id: a.id, label: a.assetCode },
          items,
        });
      }
    }
  }

  const totalEventsInWindow = rows
    .filter((r) => !r.parentRowId)
    .reduce((sum, r) => sum + r.items.length, 0);
  const totalClashes = rows
    .filter((r) => !r.parentRowId)
    .reduce((sum, r) => sum + r.clashCount, 0);

  return {
    scopeType,
    zoom,
    globalMode,
    windowStartMs,
    windowEndMs,
    windowLabel,
    todayPct,
    ticks,
    rows,
    totalEventsInWindow,
    totalClashes,
    repeatFaultCue,
    accreditationExpiryWarning,
    earliestAccreditationExpiryIso,
  };
}
