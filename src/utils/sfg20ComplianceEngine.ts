import type {
  AssetItem,
  AssetPpmRegime,
  ComplianceDocument,
  ContractorSupplier,
  ManagedTeamMember,
  PPMFrequency,
  SFG20Tier,
  Sfg20ClosedLoopStatus,
  Sfg20SkillSet,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import { isAssetInactiveForPpm } from './ppmCompletion';
import { sanitizeZipPathSegment } from './simpleZip';

export interface Sfg20TierVisualMeta {
  tier: SFG20Tier;
  colourName: 'Red' | 'Pink' | 'Amber' | 'Green';
  label: string;
  shortLabel: string;
  description: string;
  dotClass: string;
  badgeClass: string;
}

export const SFG20_FOUR_COLOUR_TIERS: Sfg20TierVisualMeta[] = [
  {
    tier: 'Statutory',
    colourName: 'Red',
    label: 'Statutory (Red)',
    shortLabel: 'SFG20 Red',
    description: 'Legal UK statutory obligation — cannot be omitted without breach.',
    dotClass: 'bg-rose-600',
    badgeClass:
      'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800',
  },
  {
    tier: 'Mandatory',
    colourName: 'Pink',
    label: 'Mandatory (Pink)',
    shortLabel: 'SFG20 Pink',
    description: 'Business-critical safety, insurance, or warranty requirement.',
    dotClass: 'bg-pink-500',
    badgeClass:
      'bg-pink-50 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 border border-pink-200 dark:border-pink-800',
  },
  {
    tier: 'Optimal',
    colourName: 'Amber',
    label: 'Optimal (Amber)',
    shortLabel: 'SFG20 Amber',
    description: 'Best-practice preventative maintenance extending plant lifespan.',
    dotClass: 'bg-amber-500',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800',
  },
  {
    tier: 'Discretionary',
    colourName: 'Green',
    label: 'Discretionary (Green)',
    shortLabel: 'SFG20 Green',
    description: 'Optional or function-critical task that may be tailored under budget pressure.',
    dotClass: 'bg-emerald-600',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
  },
];

export const SFG20_TIER_META_MAP: Record<SFG20Tier, Sfg20TierVisualMeta> =
  SFG20_FOUR_COLOUR_TIERS.reduce((acc, meta) => {
    acc[meta.tier] = meta;
    return acc;
  }, {} as Record<SFG20Tier, Sfg20TierVisualMeta>);

export const SFG20_SKILL_SETS: Sfg20SkillSet[] = [
  'Gas Safe',
  'Electrical / 18th Ed',
  'L8 Water Hygiene',
  'BAFE Fire',
  'LOLER / LEIA Lift',
  'F-Gas / HVAC',
  'Asbestos / H&S',
  'General / Caretaker',
];

/**
 * Standard UK SFG20 Compliance Tolerance Windows (days grace past nominal due date
 * before a task becomes a hard Statutory / SLA breach).
 */
export const SFG20_DEFAULT_TOLERANCE_DAYS: Record<PPMFrequency, number> = {
  Daily: 0,
  Weekly: 2,
  Monthly: 7,
  'Bi-Monthly': 10,
  Quarterly: 14,
  'Semi-Annual': 21,
  Annual: 30,
  '2-Year': 30,
  '3-Year': 30,
  '5-Year': 30,
  None: 0,
};

export type Sfg20ToleranceStatus =
  | 'on_time'
  | 'within_tolerance'
  | 'breached'
  | 'remedial_open';

export interface Sfg20ToleranceEvaluation {
  status: Sfg20ToleranceStatus;
  daysOverdue: number;
  toleranceWindowDays: number;
  label: string;
}

function toIsoDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86400000);
}

/**
 * Evaluates a regime or asset due date against UK SFG20 tolerance windows and closed-loop status.
 */
export function evaluateSfg20ToleranceStatus(options: {
  nextDueDate?: string;
  frequency: PPMFrequency;
  closedLoopStatus?: Sfg20ClosedLoopStatus;
  referenceDate?: Date;
}): Sfg20ToleranceEvaluation {
  const { nextDueDate, frequency, closedLoopStatus, referenceDate } = options;
  const toleranceWindowDays = SFG20_DEFAULT_TOLERANCE_DAYS[frequency] ?? 7;

  if (closedLoopStatus === 'remedial_open') {
    return {
      status: 'remedial_open',
      daysOverdue: 0,
      toleranceWindowDays,
      label: 'Remedial Open (Non-Compliant)',
    };
  }

  if (closedLoopStatus === 'awaiting_certificate') {
    return {
      status: 'remedial_open',
      daysOverdue: 0,
      toleranceWindowDays,
      label: 'Awaiting Cert Proof',
    };
  }

  if (!nextDueDate || frequency === 'None') {
    return {
      status: 'on_time',
      daysOverdue: 0,
      toleranceWindowDays,
      label: 'On Time',
    };
  }

  const todayIso = toIsoDay(referenceDate || new Date());
  const daysOverdue = diffDaysIso(nextDueDate, todayIso);

  if (daysOverdue <= 0) {
    return {
      status: 'on_time',
      daysOverdue: 0,
      toleranceWindowDays,
      label: 'On Time',
    };
  }

  if (daysOverdue <= toleranceWindowDays) {
    return {
      status: 'within_tolerance',
      daysOverdue,
      toleranceWindowDays,
      label: `Within SFG20 Tolerance (+${daysOverdue}d / ±${toleranceWindowDays}d)`,
    };
  }

  return {
    status: 'breached',
    daysOverdue,
    toleranceWindowDays,
    label: `Breached Statutory SLA (+${daysOverdue}d)`,
  };
}

/**
 * Infers the official SFG20 Skill / Competency Set for a regime or asset when not explicitly set.
 */
export function inferSfg20SkillSet(
  regime?: Partial<AssetPpmRegime> | null,
  asset?: Partial<AssetItem> | null
): Sfg20SkillSet {
  if (regime?.sfg20SkillSet) return regime.sfg20SkillSet;

  const text = [
    regime?.regimeName,
    regime?.sfg20ScheduleCode,
    asset?.assetSystem,
    asset?.assetDescription,
    asset?.sfg20Code,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (/legionella|acop\s*l8|\bl8\b|tmv|calorifier|water|cwst|tap\s*temp|watr|pubh/.test(text)) {
    return 'L8 Water Hygiene';
  }
  if (/fire|bs\s*5839|bs\s*5266|extinguisher|emergency\s*light|smoke\s*damper|sprinkler|dry\s*riser/.test(text)) {
    return 'BAFE Fire';
  }
  if (/loler|lift|elevator|eyebolt|fall\s*arrest|bs\s*7883|mansafe|hoist|acce/.test(text)) {
    return 'LOLER / LEIA Lift';
  }
  if (/gas|cp12|cp15|cp17|boiler|combust|flue|burner|pssr|comb/.test(text)) {
    return 'Gas Safe';
  }
  if (/eicr|fixed\s*wire|electrical|pat\s*test|switchgear|distribution|ups\b|generator|lightning/.test(text)) {
    return 'Electrical / 18th Ed';
  }
  if (/f-?gas|tm44|chiller|ahu|air\s*cond|hvac|refrigerant|ventilation|acon|vent/.test(text)) {
    return 'F-Gas / HVAC';
  }
  if (/asbestos|car\s*2012|coshh|mngt/.test(text)) {
    return 'Asbestos / H&S';
  }
  return 'General / Caretaker';
}

export interface CompetencyCheckResult {
  requiredSkill: Sfg20SkillSet;
  isMatched: boolean;
  assignedType: 'contractor' | 'in_house' | 'unassigned';
  warningMessage?: string;
}

const SKILL_TRADE_MATCHERS: Record<Sfg20SkillSet, RegExp> = {
  'Gas Safe': /gas|heating|boiler|hvac|mechanical|combust|thermal|plumb/i,
  'Electrical / 18th Ed': /electr|eicr|power|lighting|m&e|building\s*services|control/i,
  'L8 Water Hygiene': /water|legionella|hygiene|plumb|mechanical|in-?house/i,
  'BAFE Fire': /fire|safety|alarm|life\s*safety|security|sprinkler|damper/i,
  'LOLER / LEIA Lift': /lift|loler|fall|height|access|vertical|elevat|eyebolt/i,
  'F-Gas / HVAC': /hvac|air\s*cond|f-?gas|chiller|refriger|vent|mechanical|daikin/i,
  'Asbestos / H&S': /asbestos|safety|compliance|survey|consult|facilities/i,
  'General / Caretaker': /.*/i,
};

/**
 * Verifies whether the assigned contractor or in-house engineer possesses the required SFG20 skill set.
 */
export function checkRegimeCompetencyMatch(
  regime: AssetPpmRegime,
  asset: AssetItem | undefined,
  contractors: ContractorSupplier[],
  teamMembers: ManagedTeamMember[] = []
): CompetencyCheckResult {
  const requiredSkill = inferSfg20SkillSet(regime, asset);
  const assigned = (regime.assignedTo || '').trim();

  if (!assigned || /^unassigned$/i.test(assigned)) {
    return {
      requiredSkill,
      isMatched: false,
      assignedType: 'unassigned',
      warningMessage: `Unassigned — requires qualified ${requiredSkill} resource`,
    };
  }

  const lowerAssigned = assigned.toLowerCase();
  const isInHouseLabel =
    /in-?house|estates\s*team|internal|caretaker|site\s*team|facilities\s*team/i.test(assigned);

  const matchedContractor =
    (regime.contractorId ? contractors.find((c) => c.id === regime.contractorId) : undefined) ||
    contractors.find((c) => c.companyName.trim().toLowerCase() === lowerAssigned);

  if (matchedContractor) {
    const tradeText = `${matchedContractor.companyName} ${matchedContractor.tradeCategory} ${matchedContractor.notes || ''}`;
    const isMatched = SKILL_TRADE_MATCHERS[requiredSkill].test(tradeText);
    return {
      requiredSkill,
      isMatched,
      assignedType: 'contractor',
      warningMessage: isMatched
        ? undefined
        : `${matchedContractor.companyName} (${matchedContractor.tradeCategory}) may lack ${requiredSkill} accreditation`,
    };
  }

  const matchedMember = teamMembers.find(
    (m) =>
      m.name.trim().toLowerCase() === lowerAssigned ||
      m.username.trim().toLowerCase() === lowerAssigned
  );

  if (matchedMember || isInHouseLabel) {
    const memberTrades = (matchedMember?.tradeTags || []).join(' ');
    // Statutory specialist tasks (Gas Safe, LOLER, BAFE 6-monthly, Asbestos) normally require accredited specialists unless trade tag explicitly matches
    const specialistOnly: Sfg20SkillSet[] = ['Gas Safe', 'LOLER / LEIA Lift', 'Asbestos / H&S'];
    const isSpecialistRequired =
      specialistOnly.includes(requiredSkill) && regime.requiresCertificate;
    const hasTag = memberTrades ? SKILL_TRADE_MATCHERS[requiredSkill].test(memberTrades) : false;

    if (isSpecialistRequired && !hasTag) {
      return {
        requiredSkill,
        isMatched: false,
        assignedType: 'in_house',
        warningMessage: `Assigned in-house (${assigned}) without verified ${requiredSkill} specialist tag`,
      };
    }

    return {
      requiredSkill,
      isMatched: true,
      assignedType: 'in_house',
    };
  }

  // Named contractor string not yet in directory
  const textMatch = SKILL_TRADE_MATCHERS[requiredSkill].test(assigned);
  return {
    requiredSkill,
    isMatched: textMatch,
    assignedType: 'contractor',
    warningMessage: textMatch
      ? undefined
      : `Verify ${requiredSkill} competency for "${assigned}"`,
  };
}

export interface Sfg20GovernanceRow {
  regime: AssetPpmRegime;
  asset: AssetItem;
  skillSet: Sfg20SkillSet;
  tolerance: Sfg20ToleranceEvaluation;
  competency: CompetencyCheckResult;
  isTailored: boolean;
  isTailoringReviewDue: boolean;
  baselineFrequency: PPMFrequency;
}

export interface Sfg20TierKpiSummary {
  tier: SFG20Tier;
  meta: Sfg20TierVisualMeta;
  totalRegimes: number;
  compliantRegimes: number;
  compliancePct: number;
  tailoredCount: number;
  breachedCount: number;
}

export interface Sfg20GovernanceDashboardSummary {
  rows: Sfg20GovernanceRow[];
  tierKpis: Sfg20TierKpiSummary[];
  toleranceCounts: {
    onTime: number;
    withinTolerance: number;
    breached: number;
    remedialOpen: number;
  };
  tailoredCount: number;
  pendingReviewCount: number;
  competencyGapCount: number;
}

/**
 * Builds the complete SFG20 Compliance Governance, 4-Colour Criticality, Tolerance Window
 * and Tailoring Register summary from active company regimes and assets.
 */
export function buildSfg20GovernanceSummary(input: {
  assets: AssetItem[];
  ppmRegimes: AssetPpmRegime[];
  contractors: ContractorSupplier[];
  teamMembers?: ManagedTeamMember[];
  reactiveJobs?: ReactiveBreakdownJob[];
  referenceDate?: Date;
}): Sfg20GovernanceDashboardSummary {
  const now = input.referenceDate || new Date();
  const todayIso = toIsoDay(now);
  const assetById = new Map(input.assets.map((a) => [a.id, a]));
  const openRemedialByAssetId = new Map<string, ReactiveBreakdownJob>();

  for (const job of input.reactiveJobs || []) {
    if (job.status !== 'completed' && job.assetId) {
      if (!openRemedialByAssetId.has(job.assetId)) {
        openRemedialByAssetId.set(job.assetId, job);
      }
    }
  }

  const activeRegimes: AssetPpmRegime[] = [];
  const assetIdsWithExplicitRegimes = new Set<string>();

  for (const reg of input.ppmRegimes || []) {
    const asset = assetById.get(reg.assetId);
    if (!reg.active || !asset || asset.isVirtualParent || isAssetInactiveForPpm(asset)) continue;
    activeRegimes.push(reg);
    assetIdsWithExplicitRegimes.add(asset.id);
  }

  // Synthesise virtual regime views for active physical assets that do not yet have multi-frequency regimes
  for (const asset of input.assets || []) {
    if (
      asset.isVirtualParent ||
      isAssetInactiveForPpm(asset) ||
      assetIdsWithExplicitRegimes.has(asset.id) ||
      !asset.ppmFrequency ||
      asset.ppmFrequency === 'None'
    ) {
      continue;
    }

    const latestLog = (asset.maintenanceLogs || [])[0];
    const hasOpenFailedLog =
      latestLog &&
      ((latestLog.failedStepCount || 0) > 0 || latestLog.closedLoopStatus === 'remedial_open') &&
      !latestLog.retestPassedAt;

    activeRegimes.push({
      id: `asset-default-${asset.id}`,
      orgId: asset.orgId || 'default',
      assetId: asset.id,
      regimeName: `${asset.ppmFrequency} ${asset.assetSystem || 'Plant'} PPM`,
      sfg20ScheduleCode: asset.sfg20Code || 'SFG20',
      sfg20Tier: asset.sfg20Tier || 'Discretionary',
      frequency: asset.ppmFrequency,
      anchorMode: 'fixed_schedule',
      nextDueDate: asset.nextDueDate || todayIso,
      lastCompletedDate: asset.lastCompletedDate,
      assignedTo: asset.assignedTo || 'In-House Estates',
      contractorId: asset.contractorId,
      requiresCertificate: asset.sfg20Tier === 'Statutory',
      estimatedHours: asset.sfg20Tier === 'Statutory' ? 2 : 1,
      active: true,
      closedLoopStatus: hasOpenFailedLog
        ? 'remedial_open'
        : latestLog?.closedLoopStatus === 'awaiting_certificate' && !latestLog.retestPassedAt
        ? 'awaiting_certificate'
        : 'compliant',
      remedialJobId: latestLog?.remedialJobId || openRemedialByAssetId.get(asset.id)?.id,
      updatedAt: asset.lastCompletedDate || todayIso,
    });
  }

  const rows: Sfg20GovernanceRow[] = [];

  for (const reg of activeRegimes) {
    const asset = assetById.get(reg.assetId);
    if (!asset) continue;

    const skillSet = inferSfg20SkillSet(reg, asset);
    const tolerance = evaluateSfg20ToleranceStatus({
      nextDueDate: reg.nextDueDate,
      frequency: reg.frequency,
      closedLoopStatus: reg.closedLoopStatus,
      referenceDate: now,
    });
    const competency = checkRegimeCompetencyMatch(
      reg,
      asset,
      input.contractors || [],
      input.teamMembers || []
    );
    const baselineFrequency = reg.baselineFrequency || reg.frequency;
    const isTailored =
      Boolean(reg.tailoredReason?.trim()) ||
      (Boolean(reg.baselineFrequency) && reg.baselineFrequency !== reg.frequency);
    const isTailoringReviewDue = Boolean(
      isTailored && reg.tailoredReviewDate && reg.tailoredReviewDate <= todayIso
    );

    rows.push({
      regime: reg,
      asset,
      skillSet,
      tolerance,
      competency,
      isTailored,
      isTailoringReviewDue,
      baselineFrequency,
    });
  }

  // Sort: remedial_open & breached first, then Statutory -> Mandatory -> Optimal -> Discretionary
  const statusOrder: Record<Sfg20ToleranceStatus, number> = {
    remedial_open: 1,
    breached: 2,
    within_tolerance: 3,
    on_time: 4,
  };
  const tierOrder: Record<SFG20Tier, number> = {
    Statutory: 1,
    Mandatory: 2,
    Optimal: 3,
    Discretionary: 4,
  };

  rows.sort((a, b) => {
    const so = statusOrder[a.tolerance.status] - statusOrder[b.tolerance.status];
    if (so !== 0) return so;
    const to = tierOrder[a.regime.sfg20Tier] - tierOrder[b.regime.sfg20Tier];
    if (to !== 0) return to;
    return (a.asset.assetCode || '').localeCompare(b.asset.assetCode || '');
  });

  const tierKpis: Sfg20TierKpiSummary[] = SFG20_FOUR_COLOUR_TIERS.map((meta) => {
    const tierRows = rows.filter((r) => r.regime.sfg20Tier === meta.tier);
    const compliantRegimes = tierRows.filter(
      (r) => r.tolerance.status === 'on_time' || r.tolerance.status === 'within_tolerance'
    ).length;
    const compliancePct =
      tierRows.length > 0 ? Math.round((compliantRegimes / tierRows.length) * 100) : 100;
    return {
      tier: meta.tier,
      meta,
      totalRegimes: tierRows.length,
      compliantRegimes,
      compliancePct,
      tailoredCount: tierRows.filter((r) => r.isTailored).length,
      breachedCount: tierRows.filter(
        (r) => r.tolerance.status === 'breached' || r.tolerance.status === 'remedial_open'
      ).length,
    };
  });

  const toleranceCounts = {
    onTime: rows.filter((r) => r.tolerance.status === 'on_time').length,
    withinTolerance: rows.filter((r) => r.tolerance.status === 'within_tolerance').length,
    breached: rows.filter((r) => r.tolerance.status === 'breached').length,
    remedialOpen: rows.filter((r) => r.tolerance.status === 'remedial_open').length,
  };

  return {
    rows,
    tierKpis,
    toleranceCounts,
    tailoredCount: rows.filter((r) => r.isTailored).length,
    pendingReviewCount: rows.filter((r) => r.isTailoringReviewDue).length,
    competencyGapCount: rows.filter((r) => !r.competency.isMatched).length,
  };
}

// ============================================================================
// 4. BRING-YOUR-OWN BESA SFG20 LICENCE & SCHEDULE CSV IMPORTER + VERSION DIFF
// ============================================================================

export interface CompanySfg20LicenceMeta {
  licenceNumber: string;
  besaVersion: string;
  lastSyncedAt: string;
  importedRowCount: number;
}

const SFG20_LICENCE_KEY_PREFIX = 'estates_cafm_sfg20_besa_licence_v1';

export function loadCompanySfg20LicenceMeta(companyId?: string): CompanySfg20LicenceMeta {
  if (typeof window === 'undefined') {
    return { licenceNumber: '', besaVersion: 'SFG20 v2027.01', lastSyncedAt: '', importedRowCount: 0 };
  }
  try {
    const raw = window.localStorage.getItem(`${SFG20_LICENCE_KEY_PREFIX}_${companyId || 'default'}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CompanySfg20LicenceMeta>;
      return {
        licenceNumber: parsed.licenceNumber || '',
        besaVersion: parsed.besaVersion || 'SFG20 v2027.01',
        lastSyncedAt: parsed.lastSyncedAt || '',
        importedRowCount: Number(parsed.importedRowCount) || 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { licenceNumber: '', besaVersion: 'SFG20 v2027.01', lastSyncedAt: '', importedRowCount: 0 };
}

export function saveCompanySfg20LicenceMeta(
  companyId: string | undefined,
  meta: CompanySfg20LicenceMeta
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${SFG20_LICENCE_KEY_PREFIX}_${companyId || 'default'}`,
      JSON.stringify(meta)
    );
  } catch {
    // ignore storage errors
  }
}

export interface BesaSfg20ImportedSchedule {
  scheduleCode: string; // e.g. '05-01', '55-01', '15-01', 'COMB'
  title: string;
  tier: SFG20Tier;
  frequency: PPMFrequency;
  skillSet: Sfg20SkillSet;
  estimatedHours: number;
  version: string;
}

export interface BesaSfg20RegimeDiffItem {
  regime: AssetPpmRegime;
  asset: AssetItem;
  imported: BesaSfg20ImportedSchedule;
  changes: string[];
  frequencyChanged: boolean;
  tierChanged: boolean;
  hoursChanged: boolean;
}

function parseFrequencyString(raw: string): PPMFrequency {
  const s = (raw || '').trim().toLowerCase();
  if (/^1d$|daily|every\s*day/.test(s)) return 'Daily';
  if (/^1w$|weekly|7\s*d/.test(s)) return 'Weekly';
  if (/^1m$|monthly|1\s*month/.test(s)) return 'Monthly';
  if (/^2m$|bi-?monthly|2\s*month/.test(s)) return 'Bi-Monthly';
  if (/^3m$|quarter|3\s*month/.test(s)) return 'Quarterly';
  if (/^6m$|semi-?annual|6\s*month|half-?year/.test(s)) return 'Semi-Annual';
  if (/^12m$|^1y$|annual|yearly|12\s*month/.test(s)) return 'Annual';
  if (/^24m$|^2y$|2-?year/.test(s)) return '2-Year';
  if (/^36m$|^3y$|3-?year/.test(s)) return '3-Year';
  if (/^60m$|^5y$|5-?year/.test(s)) return '5-Year';
  return 'Annual';
}

function parseTierString(raw: string): SFG20Tier {
  const s = (raw || '').trim().toLowerCase();
  if (/red|statut/.test(s)) return 'Statutory';
  if (/pink|mandat/.test(s)) return 'Mandatory';
  if (/amber|optim/.test(s)) return 'Optimal';
  return 'Discretionary';
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parses a customer-provided BESA SFG20 Facilities-iQ CSV export into typed schedule rows.
 * Expected columns (flexible header matching): ScheduleCode, Title, Criticality/Tier, Frequency, SkillSet, EstimatedHours, Version
 */
export function parseBesaSfg20Csv(
  csvText: string,
  defaultVersion = 'SFG20 v2027.01'
): BesaSfg20ImportedSchedule[] {
  const lines = (csvText || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const findCol = (patterns: RegExp[], fallbackIdx: number): number => {
    const idx = headers.findIndex((h) => patterns.some((p) => p.test(h)));
    return idx >= 0 ? idx : fallbackIdx;
  };

  const codeCol = findCol([/schedulecode|sfg20code|code/], 0);
  const titleCol = findCol([/title|schedule|name|task/], 1);
  const tierCol = findCol([/tier|criticality|colour|color/], 2);
  const freqCol = findCol([/freq|interval|period/], 3);
  const skillCol = findCol([/skill|competenc|trade/], 4);
  const hoursCol = findCol([/hour|duration|minutes|time/], 5);
  const versionCol = findCol([/version|revision|release/], 6);

  const results: BesaSfg20ImportedSchedule[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    const scheduleCode = (cells[codeCol] || '').trim().toUpperCase();
    const title = (cells[titleCol] || '').trim();
    if (!scheduleCode || !title) continue;

    const tier = parseTierString(cells[tierCol] || 'Statutory');
    const frequency = parseFrequencyString(cells[freqCol] || 'Annual');
    const rawSkill = (cells[skillCol] || '').trim();
    const skillSet =
      SFG20_SKILL_SETS.find((s) => s.toLowerCase() === rawSkill.toLowerCase()) ||
      inferSfg20SkillSet({ regimeName: `${title} ${rawSkill}`, sfg20ScheduleCode: scheduleCode });

    const rawHrs = parseFloat(cells[hoursCol] || '1.5');
    const estimatedHours = Number.isFinite(rawHrs) && rawHrs > 0 ? Math.min(rawHrs, 100) : 1.5;
    const version = (cells[versionCol] || defaultVersion).trim() || defaultVersion;

    results.push({
      scheduleCode,
      title,
      tier,
      frequency,
      skillSet,
      estimatedHours,
      version,
    });
  }

  return results;
}

/**
 * Diffs an imported BESA SFG20 schedule table against active company regimes so Admins can
 * review exact frequency, tier, or labour-hour changes before applying.
 */
export function diffBesaImportAgainstRegimes(
  imported: BesaSfg20ImportedSchedule[],
  regimes: AssetPpmRegime[],
  assets: AssetItem[]
): BesaSfg20RegimeDiffItem[] {
  const assetById = new Map(assets.map((a) => [a.id, a]));
  const diffs: BesaSfg20RegimeDiffItem[] = [];

  for (const reg of regimes) {
    if (!reg.active) continue;
    const asset = assetById.get(reg.assetId);
    if (!asset || asset.isVirtualParent || isAssetInactiveForPpm(asset)) continue;

    const regCode = (reg.sfg20ScheduleCode || asset.sfg20Code || '').trim().toUpperCase();
    const regNameLower = reg.regimeName.toLowerCase();

    const matched = imported.find((row) => {
      if (regCode && row.scheduleCode === regCode) return true;
      const keyTokens = row.title
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4);
      const tokenHits = keyTokens.filter((w) => regNameLower.includes(w)).length;
      return keyTokens.length >= 2 && tokenHits >= 2;
    });

    if (!matched) continue;

    const changes: string[] = [];
    const frequencyChanged = matched.frequency !== reg.frequency;
    const tierChanged = matched.tier !== reg.sfg20Tier;
    const hoursChanged = Math.abs((matched.estimatedHours || 0) - (reg.estimatedHours || 0)) >= 0.25;

    if (frequencyChanged) changes.push(`Frequency: ${reg.frequency} → ${matched.frequency}`);
    if (tierChanged) changes.push(`Criticality: ${reg.sfg20Tier} → ${matched.tier}`);
    if (hoursChanged) changes.push(`Est. Hours: ${reg.estimatedHours}h → ${matched.estimatedHours}h`);
    if (reg.besaScheduleVersion !== matched.version) {
      changes.push(`Version: ${reg.besaScheduleVersion || 'Baseline'} → ${matched.version}`);
    }

    if (changes.length > 0) {
      diffs.push({
        regime: reg,
        asset,
        imported: matched,
        changes,
        frequencyChanged,
        tierChanged,
        hoursChanged,
      });
    }
  }

  return diffs;
}

export const SAMPLE_BESA_SFG20_CSV = [
  'ScheduleCode,Title,Criticality,Frequency,SkillSet,EstimatedHours,Version',
  '55-01,L8 Legionella Monthly Sentinel Temperature Checks,Red (Statutory),Monthly,L8 Water Hygiene,2.0,SFG20 v2027.01',
  '05-01,Commercial Gas Boiler Annual CP15 Safety Service,Red (Statutory),Annual,Gas Safe,3.5,SFG20 v2027.01',
  '15-01,Fire Alarm BS 5839-1 6-Monthly Servicing,Red (Statutory),Semi-Annual,BAFE Fire,3.0,SFG20 v2027.01',
  'VENT,Fire and Smoke Dampers BS 9999 Statutory Drop Test,Red (Statutory),Semi-Annual,BAFE Fire,2.5,SFG20 v2027.01',
  '08-01,Air Handling Unit Quarterly Filter and Belt Inspection,Amber (Optimal),Quarterly,F-Gas / HVAC,2.0,SFG20 v2027.01',
  'ACCE,Passenger Lift LOLER 6-Month Thorough Examination,Red (Statutory),Semi-Annual,LOLER / LEIA Lift,2.5,SFG20 v2027.01',
].join('\n');

// ============================================================================
// 5. CLOSED-LOOP STATUTORY REMEDIAL & CERTIFICATE PROOF GATE
// ============================================================================

export interface Sfg20ClosedLoopTrack {
  id: string;
  asset: AssetItem;
  regime?: AssetPpmRegime;
  status: Sfg20ClosedLoopStatus;
  sfg20Tier: SFG20Tier;
  sfg20Code: string;
  headline: string;
  failureSummary: string;
  remedialJob?: ReactiveBreakdownJob;
  certificateHoldUntil?: string;
  latestDoc?: ComplianceDocument;
  retestPassedAt?: string;
  retestPassedBy?: string;
  retestNotes?: string;
}

/**
 * Tracks statutory/mandatory PPMs that failed a reading or were closed awaiting a certificate,
 * ensuring compliance remains visibly held until the linked remedial & re-test/certificate pass.
 */
export function buildSfg20ClosedLoopTracks(input: {
  assets: AssetItem[];
  ppmRegimes: AssetPpmRegime[];
  reactiveJobs: ReactiveBreakdownJob[];
  documents: ComplianceDocument[];
}): Sfg20ClosedLoopTrack[] {
  const assetById = new Map(input.assets.map((a) => [a.id, a]));
  const jobById = new Map(input.reactiveJobs.map((j) => [j.id, j]));
  const tracks: Sfg20ClosedLoopTrack[] = [];
  const seenAssetIds = new Set<string>();

  const findLatestDocForAsset = (assetId: string) =>
    input.documents.find((d) => d.assetId === assetId && d.category === 'statutory_certificate');

  const findOpenJobForAsset = (assetId: string) =>
    input.reactiveJobs.find(
      (j) =>
        j.assetId === assetId &&
        j.status !== 'completed' &&
        (j.urgency === 'Emergency' || j.urgency === 'Urgent' || /remedial|ppm|fail|l8|cp15|eicr|loler/i.test(j.description))
    );

  // 1. Explicit regimes marked remedial_open, awaiting_certificate, or recently cleared via re-test
  for (const reg of input.ppmRegimes || []) {
    const asset = assetById.get(reg.assetId);
    if (!asset || asset.isVirtualParent || isAssetInactiveForPpm(asset)) continue;

    if (
      reg.closedLoopStatus === 'remedial_open' ||
      reg.closedLoopStatus === 'awaiting_certificate' ||
      reg.retestPassedAt
    ) {
      seenAssetIds.add(asset.id);
      const linkedJob =
        (reg.remedialJobId ? jobById.get(reg.remedialJobId) : undefined) ||
        findOpenJobForAsset(asset.id);
      tracks.push({
        id: `loop-reg-${reg.id}`,
        asset,
        regime: reg,
        status: reg.closedLoopStatus || 'compliant',
        sfg20Tier: reg.sfg20Tier,
        sfg20Code: reg.sfg20ScheduleCode || asset.sfg20Code || 'SFG20',
        headline: `${asset.assetCode} · ${reg.regimeName}`,
        failureSummary:
          reg.closedLoopStatus === 'awaiting_certificate'
            ? `PPM completed — awaiting statutory certificate upload${
                reg.certificateHoldUntil ? ` (due ${reg.certificateHoldUntil})` : ''
              }`
            : reg.retestPassedAt
            ? `Closed-loop re-test verified by ${reg.retestPassedBy || 'Admin'}`
            : reg.notes || 'Statutory PPM threshold breach — remedial action required',
        remedialJob: linkedJob,
        certificateHoldUntil: reg.certificateHoldUntil,
        latestDoc: findLatestDocForAsset(asset.id),
        retestPassedAt: reg.retestPassedAt,
        retestPassedBy: reg.retestPassedBy,
        retestNotes: reg.retestNotes,
      });
    }
  }

  // 2. Statutory/Mandatory assets with failed maintenance logs or open Urgent/Emergency remedials
  for (const asset of input.assets || []) {
    if (asset.isVirtualParent || isAssetInactiveForPpm(asset)) continue;
    if (asset.sfg20Tier !== 'Statutory' && asset.sfg20Tier !== 'Mandatory') continue;
    if (seenAssetIds.has(asset.id)) continue;

    const failedLog = (asset.maintenanceLogs || []).find(
      (l) =>
        (l.failedStepCount || 0) > 0 ||
        l.closedLoopStatus === 'remedial_open' ||
        l.closedLoopStatus === 'awaiting_certificate'
    );
    const openJob = findOpenJobForAsset(asset.id);

    if (!failedLog && !openJob) continue;
    seenAssetIds.add(asset.id);

    const status: Sfg20ClosedLoopStatus = failedLog?.retestPassedAt
      ? 'compliant'
      : failedLog?.closedLoopStatus === 'awaiting_certificate'
      ? 'awaiting_certificate'
      : 'remedial_open';

    tracks.push({
      id: `loop-asset-${asset.id}`,
      asset,
      status,
      sfg20Tier: asset.sfg20Tier,
      sfg20Code: asset.sfg20Code || 'SFG20',
      headline: `${asset.assetCode} · ${failedLog?.regimeName || asset.assetDescription}`,
      failureSummary:
        failedLog?.notes ||
        openJob?.description ||
        'Open statutory remedial defect holding SFG20 compliance',
      remedialJob: (failedLog?.remedialJobId ? jobById.get(failedLog.remedialJobId) : undefined) || openJob,
      certificateHoldUntil: failedLog?.certificateHoldUntil,
      latestDoc: findLatestDocForAsset(asset.id),
      retestPassedAt: failedLog?.retestPassedAt,
      retestPassedBy: failedLog?.retestPassedBy,
      retestNotes: failedLog?.retestNotes,
    });
  }

  const order: Record<Sfg20ClosedLoopStatus, number> = {
    remedial_open: 1,
    awaiting_certificate: 2,
    compliant: 3,
  };
  tracks.sort((a, b) => order[a.status] - order[b.status]);
  return tracks;
}

// ============================================================================
// 6. SFG20 ANNUAL LABOUR HOURS & COMPETENCY RESOURCE FORECAST (12-MONTH)
// ============================================================================

export interface Sfg20MonthlyLabourBucket {
  monthIndex: number; // 0..11
  monthLabel: string; // 'Jan'..'Dec'
  inHouseHours: number;
  contractorHours: number;
  totalHours: number;
}

export interface Sfg20SkillCapacityRow {
  skillSet: Sfg20SkillSet;
  annualHours: number;
  inHouseHours: number;
  contractorHours: number;
  regimeCount: number;
  mismatchCount: number;
  deliveryMixLabel: 'In-House' | 'Specialist Contractor' | 'Mixed';
}

export interface Sfg20LabourForecastSummary {
  year: number;
  monthly: Sfg20MonthlyLabourBucket[];
  bySkill: Sfg20SkillCapacityRow[];
  totalAnnualHours: number;
  totalInHouseHours: number;
  totalContractorHours: number;
  peakMonth: Sfg20MonthlyLabourBucket;
  totalCompetencyMismatches: number;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getMonthlyVisitCountsForFrequency(frequency: PPMFrequency, anchorMonth: number): number[] {
  const counts = new Array<number>(12).fill(0);
  const start = ((anchorMonth % 12) + 12) % 12;

  switch (frequency) {
    case 'Daily':
      for (let m = 0; m < 12; m++) counts[m] = 22; // Working days/month
      break;
    case 'Weekly':
      for (let m = 0; m < 12; m++) counts[m] = 4.33;
      break;
    case 'Monthly':
      for (let m = 0; m < 12; m++) counts[m] = 1;
      break;
    case 'Bi-Monthly':
      for (let i = 0; i < 6; i++) counts[(start + i * 2) % 12] += 1;
      break;
    case 'Quarterly':
      for (let i = 0; i < 4; i++) counts[(start + i * 3) % 12] += 1;
      break;
    case 'Semi-Annual':
      counts[start] += 1;
      counts[(start + 6) % 12] += 1;
      break;
    case 'Annual':
      counts[start] += 1;
      break;
    case '2-Year':
      counts[start] += 0.5;
      break;
    case '3-Year':
      counts[start] += 0.33;
      break;
    case '5-Year':
      counts[start] += 0.2;
      break;
    default:
      break;
  }
  return counts;
}

/**
 * Projects 12-month SFG20 labour hours split by In-House vs Specialist Contractor and SFG20 Skill Set.
 */
export function buildSfg20LabourForecast(
  governanceRows: Sfg20GovernanceRow[],
  year = new Date().getFullYear()
): Sfg20LabourForecastSummary {
  const monthly: Sfg20MonthlyLabourBucket[] = MONTH_LABELS.map((monthLabel, monthIndex) => ({
    monthIndex,
    monthLabel,
    inHouseHours: 0,
    contractorHours: 0,
    totalHours: 0,
  }));

  const skillMap = new Map<
    Sfg20SkillSet,
    { inHouse: number; contractor: number; regimeCount: number; mismatchCount: number }
  >();

  for (const row of governanceRows) {
    const hrsPerVisit = Math.max(0.25, Number(row.regime.estimatedHours) || 1);
    const parsedMonth = row.regime.nextDueDate
      ? Math.max(0, Math.min(11, Number(row.regime.nextDueDate.slice(5, 7)) - 1))
      : 0;
    const visitCounts = getMonthlyVisitCountsForFrequency(
      row.regime.frequency,
      Number.isFinite(parsedMonth) ? parsedMonth : 0
    );

    const isInHouse = row.competency.assignedType === 'in_house';
    let annualRegimeHours = 0;

    for (let m = 0; m < 12; m++) {
      const monthHrs = visitCounts[m] * hrsPerVisit;
      if (monthHrs <= 0) continue;
      annualRegimeHours += monthHrs;
      if (isInHouse) {
        monthly[m].inHouseHours += monthHrs;
      } else {
        monthly[m].contractorHours += monthHrs;
      }
      monthly[m].totalHours += monthHrs;
    }

    const bucket = skillMap.get(row.skillSet) || {
      inHouse: 0,
      contractor: 0,
      regimeCount: 0,
      mismatchCount: 0,
    };
    if (isInHouse) bucket.inHouse += annualRegimeHours;
    else bucket.contractor += annualRegimeHours;
    bucket.regimeCount += 1;
    if (!row.competency.isMatched) bucket.mismatchCount += 1;
    skillMap.set(row.skillSet, bucket);
  }

  for (const m of monthly) {
    m.inHouseHours = Math.round(m.inHouseHours * 10) / 10;
    m.contractorHours = Math.round(m.contractorHours * 10) / 10;
    m.totalHours = Math.round((m.inHouseHours + m.contractorHours) * 10) / 10;
  }

  const bySkill: Sfg20SkillCapacityRow[] = Array.from(skillMap.entries())
    .map(([skillSet, b]) => {
      const inHouseHours = Math.round(b.inHouse * 10) / 10;
      const contractorHours = Math.round(b.contractor * 10) / 10;
      const annualHours = Math.round((inHouseHours + contractorHours) * 10) / 10;
      const deliveryMixLabel: Sfg20SkillCapacityRow['deliveryMixLabel'] =
        inHouseHours > 0 && contractorHours > 0
          ? 'Mixed'
          : inHouseHours > 0
          ? 'In-House'
          : 'Specialist Contractor';
      return {
        skillSet,
        annualHours,
        inHouseHours,
        contractorHours,
        regimeCount: b.regimeCount,
        mismatchCount: b.mismatchCount,
        deliveryMixLabel,
      };
    })
    .sort((a, b) => b.annualHours - a.annualHours);

  const totalInHouseHours = Math.round(monthly.reduce((s, m) => s + m.inHouseHours, 0) * 10) / 10;
  const totalContractorHours =
    Math.round(monthly.reduce((s, m) => s + m.contractorHours, 0) * 10) / 10;
  const totalAnnualHours = Math.round((totalInHouseHours + totalContractorHours) * 10) / 10;
  const peakMonth = monthly.reduce((best, cur) => (cur.totalHours > best.totalHours ? cur : best), monthly[0]);

  return {
    year,
    monthly,
    bySkill,
    totalAnnualHours,
    totalInHouseHours,
    totalContractorHours,
    peakMonth,
    totalCompetencyMismatches: bySkill.reduce((s, k) => s + k.mismatchCount, 0),
  };
}

/**
 * Exports a landscape A4 SFG20 Governance, Tailoring & Resource Audit Pack PDF.
 */
export async function exportSfg20GovernanceAuditPdf(options: {
  companyName: string;
  governance: Sfg20GovernanceDashboardSummary;
  forecast: Sfg20LabourForecastSummary;
  licenceMeta: CompanySfg20LicenceMeta;
}): Promise<void> {
  const { companyName, governance, forecast, licenceMeta } = options;
  const { jsPDF } = await import('jspdf');
  const autoTableMod = await import('jspdf-autotable');
  const autoTable = autoTableMod.default;

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  pdf.setFillColor(17, 24, 39);
  pdf.rect(0, 0, 297, 25, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text(`${companyName} — SFG20 Compliance Governance, Tailoring & Resource Audit Pack`, 14, 11);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.8);
  pdf.text(
    `BESA Schedule Version: ${licenceMeta.besaVersion}${licenceMeta.licenceNumber ? ` (Licence ${licenceMeta.licenceNumber})` : ''}  ·  On Time: ${governance.toleranceCounts.onTime}  ·  Within Tolerance: ${governance.toleranceCounts.withinTolerance}  ·  Breached: ${governance.toleranceCounts.breached}  ·  Tailored: ${governance.tailoredCount}  ·  Annual Load: ${forecast.totalAnnualHours}h`,
    14,
    18.5
  );

  autoTable(pdf, {
    startY: 31,
    head: [
      [
        'Asset & SFG20 Code',
        '4-Colour Tier',
        'Baseline → Active Freq',
        'Skill Set & Assignee',
        'Tolerance Status',
        'Risk Justification & Approver',
      ],
    ],
    body: governance.rows.slice(0, 60).map((row) => [
      `${row.asset.assetCode} (${row.regime.sfg20ScheduleCode || row.asset.sfg20Code || 'SFG20'})\n${row.regime.regimeName}`,
      SFG20_TIER_META_MAP[row.regime.sfg20Tier].label,
      row.isTailored
        ? `${row.baselineFrequency} → ${row.regime.frequency} (Tailored)`
        : `${row.regime.frequency} (Baseline)`,
      `${row.skillSet}\n${row.regime.assignedTo}`,
      row.tolerance.label,
      row.isTailored
        ? `${row.regime.tailoredReason || 'Risk assessed'} · ${row.regime.tailoredApprovedBy || 'Admin'}${
            row.regime.tailoredReviewDate ? ` (Review ${row.regime.tailoredReviewDate})` : ''
          }`
        : 'Standard SFG20 baseline',
    ]),
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    headStyles: { fillColor: [17, 24, 39], textColor: 255 },
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  pdf.save(`${sanitizeZipPathSegment(companyName)}_SFG20_Governance_Audit_Pack_${dateStamp}.pdf`);
}
