import {
  AssetItem as Asset,
  CompanyMemberRole,
  CompanyRecord,
  ComplianceDocument,
  ContractorQuote,
  ManagedTeamMember,
  PortalAccessRole,
  PurchaseOrderRecord,
  RbacBaseRole,
  UserMembershipRecord,
} from '../types';
import { ReactiveBreakdownJob, ReactiveJobNote } from '../types/reactiveJob';
import { NavSectionId } from './navigationLayout';

export type AppViewId =
  | 'home'
  | 'connected-hub'
  | 'table'
  | 'asset-360'
  | 'ppm-schedule'
  | 'risk-intelligence'
  | 'contractors'
  | 'reactive'
  | 'callouts'
  | 'audit-trail'
  | 'document-vault'
  | 'job-costing'
  | 'my-jobs'
  | 'board-presentations'
  | 'helpdesk'
  | 'data-hub'
  | 'changelog'
  | 'users'
  | 'companies'
  | 'customize-nav'
  | 'engineer-workspace'
  | 'standard-portal';

export const STANDARD_TRADE_TAG_OPTIONS: string[] = [
  'Mechanical',
  'Electrical',
  'Plumbing',
  'HVAC',
  'Fabric',
  'Fire/Safety',
];

export interface RbacActorContext {
  baseRole: RbacBaseRole;
  rawRole: PortalAccessRole;
  isSuperAdmin: boolean;
  isDemoMode: boolean;
  uid?: string;
  memberId?: string;
  username?: string;
  email?: string;
  displayName: string;
  // Optional boolean sub-role flags
  canApprovePOs: boolean;
  canManageCompliance: boolean;
  isReadOnlyClientApprover: boolean;
  // Scoping tags
  tradeTags: string[];
  siteIds: string[];
  // Tenant-level setting
  allowEngineerSelfAssign: boolean;
}

export interface RbacPermissionSet {
  // Core 11-row Permission Matrix
  canSubmitReactiveJobs: boolean;
  canSubmitOnBehalfOfOthers: boolean;
  canViewAllTenantReactiveJobs: boolean;
  canTriageAndDispatch: boolean;
  canBulkReassign: boolean;
  canClaimOpenPool: boolean;
  canExecuteAssignedJobs: boolean;
  canAdminOverrideJobs: boolean;
  canConfirmCompletedOwnJob: boolean;
  canReadWriteInternalNotes: boolean;
  canEditAssetsAndGroups: boolean;
  canReadAssetSpecsAndHistory: boolean;
  canReadBasicAssetInfoOnly: boolean;
  canViewAssetCosts: boolean;
  canConfigurePpm: boolean;
  canViewAndCompleteAssignedPpm: boolean;
  canManageConsumables: boolean;
  canScanConsumeOnJob: boolean;
  canManageContractorsAndCommercial: boolean;
  canApprovePOs: boolean;
  canViewReadOnlyClientCommercial: boolean;
  canViewComplianceVault: boolean;
  canManageComplianceVault: boolean;
  canViewRelevantRamsAndAttachSiteCerts: boolean;
  canManageSettingsAndUsers: boolean;
  canManageOwnProfileOnly: boolean;
}

export interface DuplicateJobAlert {
  referenceNumber: string;
  status: ReactiveBreakdownJob['status'];
  site: string;
  location: string;
  category: ReactiveBreakdownJob['category'];
  createdAt: string;
}

export interface AuditDeleteGuardResult {
  allowed: boolean;
  requireVoidArchive: boolean;
  reason?: string;
}

/**
 * Maps legacy/Firestore membership roles onto the clean 3-tier RBAC base model:
 * admin | engineer | standard_user
 */
export function resolveBaseRole(
  role?: CompanyMemberRole | PortalAccessRole | RbacBaseRole | string | null
): RbacBaseRole {
  switch (role) {
    case 'super_admin':
    case 'company_admin':
    case 'manager':
    case 'admin':
      return 'admin';
    case 'engineer':
      return 'engineer';
    case 'standard':
    case 'standard_user':
    case 'guest':
    default:
      return 'standard_user';
  }
}

export function formatRbacBaseRoleLabel(baseRole: RbacBaseRole): string {
  switch (baseRole) {
    case 'admin':
      return 'Admin';
    case 'engineer':
      return 'Engineer';
    case 'standard_user':
      return 'Standard User';
  }
}

export function normalizeStringList(values?: string[] | null): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of values) {
    const trimmed = String(item || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

export function resolveRbacActor(params: {
  rawRole: PortalAccessRole;
  isSuperAdmin: boolean;
  isDemoMode?: boolean;
  uid?: string;
  member?: ManagedTeamMember | null;
  membership?: UserMembershipRecord | null;
  displayName: string;
  email?: string;
  company?: CompanyRecord | null;
  /** Optional demo-only role override for interactive role previewing */
  demoRoleOverride?: {
    baseRole: RbacBaseRole;
    canApprovePOs?: boolean;
    canManageCompliance?: boolean;
    isReadOnlyClientApprover?: boolean;
    tradeTags?: string[];
    siteIds?: string[];
    displayName?: string;
    username?: string;
    memberId?: string;
    email?: string;
  } | null;
}): RbacActorContext {
  const {
    rawRole,
    isSuperAdmin,
    isDemoMode = false,
    uid,
    member,
    membership,
    displayName,
    email,
    company,
    demoRoleOverride,
  } = params;

  const allowEngineerSelfAssign = Boolean(company?.allowEngineerSelfAssign === true);

  if (isDemoMode && demoRoleOverride) {
    const baseRole = demoRoleOverride.baseRole;
    const isAdmin = baseRole === 'admin';
    return {
      baseRole,
      rawRole:
        baseRole === 'admin'
          ? 'company_admin'
          : baseRole === 'engineer'
          ? 'engineer'
          : 'standard',
      isSuperAdmin: false,
      isDemoMode: true,
      uid: demoRoleOverride.memberId || 'demo-user',
      memberId: demoRoleOverride.memberId,
      username: demoRoleOverride.username,
      email: demoRoleOverride.email,
      displayName: demoRoleOverride.displayName || displayName,
      canApprovePOs: isAdmin || Boolean(demoRoleOverride.canApprovePOs),
      canManageCompliance: isAdmin || Boolean(demoRoleOverride.canManageCompliance),
      isReadOnlyClientApprover: Boolean(demoRoleOverride.isReadOnlyClientApprover),
      tradeTags: normalizeStringList(demoRoleOverride.tradeTags),
      siteIds: normalizeStringList(demoRoleOverride.siteIds),
      allowEngineerSelfAssign,
    };
  }

  // Default live interactive sandbox behaves as Admin unless a Demo Role Preview is chosen
  if (isDemoMode) {
    return {
      baseRole: 'admin',
      rawRole: 'company_admin',
      isSuperAdmin: false,
      isDemoMode: true,
      uid: 'demo-admin',
      displayName,
      canApprovePOs: true,
      canManageCompliance: true,
      isReadOnlyClientApprover: false,
      tradeTags: [],
      siteIds: [],
      allowEngineerSelfAssign,
    };
  }

  const baseRole = isSuperAdmin ? 'admin' : resolveBaseRole(rawRole);
  const isAdmin = baseRole === 'admin';
  const tradeTags = normalizeStringList(member?.tradeTags ?? membership?.tradeTags);
  const siteIds = normalizeStringList(member?.siteIds ?? membership?.siteIds);

  return {
    baseRole,
    rawRole,
    isSuperAdmin,
    isDemoMode: false,
    uid,
    memberId: member?.id || membership?.memberId,
    username: member?.username || membership?.username,
    email: email || member?.email || membership?.email,
    displayName,
    canApprovePOs:
      isAdmin || Boolean(member?.canApprovePOs ?? membership?.canApprovePOs ?? false),
    canManageCompliance:
      isAdmin || Boolean(member?.canManageCompliance ?? membership?.canManageCompliance ?? false),
    isReadOnlyClientApprover: Boolean(
      member?.isReadOnlyClientApprover ?? membership?.isReadOnlyClientApprover ?? false
    ),
    tradeTags,
    siteIds,
    allowEngineerSelfAssign,
  };
}

/**
 * Evaluates the full 3-tier RBAC permission matrix + optional sub-role flags.
 */
export function getRbacPermissions(actor: RbacActorContext): RbacPermissionSet {
  const isAdmin = actor.baseRole === 'admin' || actor.isSuperAdmin;
  const isEngineer = actor.baseRole === 'engineer';
  const isStandard = actor.baseRole === 'standard_user';

  return {
    canSubmitReactiveJobs: true,
    canSubmitOnBehalfOfOthers: isAdmin,
    canViewAllTenantReactiveJobs: isAdmin,
    canTriageAndDispatch: isAdmin,
    canBulkReassign: isAdmin,
    canClaimOpenPool: isEngineer && actor.allowEngineerSelfAssign,
    canExecuteAssignedJobs: isAdmin || isEngineer,
    canAdminOverrideJobs: isAdmin,
    canConfirmCompletedOwnJob: isStandard,
    canReadWriteInternalNotes: isAdmin || isEngineer,
    canEditAssetsAndGroups: isAdmin,
    canReadAssetSpecsAndHistory: isAdmin || isEngineer,
    canReadBasicAssetInfoOnly: isStandard,
    canViewAssetCosts: isAdmin,
    canConfigurePpm: isAdmin || actor.canManageCompliance,
    canViewAndCompleteAssignedPpm: isAdmin || isEngineer,
    canManageConsumables: isAdmin,
    canScanConsumeOnJob: isAdmin || isEngineer,
    canManageContractorsAndCommercial: isAdmin,
    canApprovePOs: isAdmin || actor.canApprovePOs,
    canViewReadOnlyClientCommercial: isStandard && actor.isReadOnlyClientApprover,
    canViewComplianceVault: isAdmin || actor.canManageCompliance,
    canManageComplianceVault: isAdmin || actor.canManageCompliance,
    canViewRelevantRamsAndAttachSiteCerts: isAdmin || isEngineer,
    canManageSettingsAndUsers: isAdmin,
    canManageOwnProfileOnly: isStandard,
  };
}

/**
 * Returns the default landing view for each role.
 */
export function getDefaultViewForActor(actor: RbacActorContext): AppViewId {
  if (actor.baseRole === 'engineer') return 'engineer-workspace';
  if (actor.baseRole === 'standard_user') return 'standard-portal';
  return 'home';
}

/**
 * Explicit allow-list of views per role + sub-role flags (used by route guards and nav).
 */
export function getAllowedViews(actor: RbacActorContext): Set<AppViewId> {
  if (actor.baseRole === 'admin' || actor.isSuperAdmin) {
    const adminViews = new Set<AppViewId>([
      'home',
      'connected-hub',
      'table',
      'asset-360',
      'ppm-schedule',
      'risk-intelligence',
      'contractors',
      'reactive',
      'callouts',
      'audit-trail',
      'document-vault',
      'job-costing',
      'my-jobs',
      'board-presentations',
      'helpdesk',
      'data-hub',
      'changelog',
      'users',
      'customize-nav',
      'engineer-workspace',
      'standard-portal',
    ]);
    if (actor.isSuperAdmin) {
      adminViews.add('companies');
    }
    return adminViews;
  }

  if (actor.baseRole === 'engineer') {
    const engineerViews = new Set<AppViewId>([
      'engineer-workspace',
      'table',
      'asset-360',
      'ppm-schedule',
      'reactive',
      'my-jobs',
      'helpdesk',
    ]);
    if (actor.canManageCompliance) {
      engineerViews.add('document-vault');
      engineerViews.add('connected-hub');
    }
    if (actor.canApprovePOs) {
      engineerViews.add('job-costing');
      engineerViews.add('connected-hub');
    }
    return engineerViews;
  }

  // standard_user
  const standardViews = new Set<AppViewId>(['standard-portal', 'helpdesk']);
  if (actor.isReadOnlyClientApprover || actor.canApprovePOs) {
    standardViews.add('job-costing');
  }
  return standardViews;
}

/**
 * Route guard: redirects unauthorized view transitions cleanly to the role's default screen.
 */
export function resolveGuardedView(
  requestedView: AppViewId,
  actor: RbacActorContext
): { view: AppViewId; redirected: boolean; deniedView?: AppViewId } {
  const allowed = getAllowedViews(actor);
  if (allowed.has(requestedView)) {
    return { view: requestedView, redirected: false };
  }
  return {
    view: getDefaultViewForActor(actor),
    redirected: true,
    deniedView: requestedView,
  };
}

/**
 * Controls which Header navigation sections are permitted for the current actor.
 */
export function canActorAccessNavSection(
  sectionId: NavSectionId,
  actor: RbacActorContext
): boolean {
  if (sectionId === 'companies') return actor.isSuperAdmin;
  if (sectionId === 'helpdesk') return true;
  if (actor.baseRole === 'admin' || actor.isSuperAdmin) return true;

  if (actor.baseRole === 'engineer') {
    if (
      sectionId === 'reactive' ||
      sectionId === 'ppm-schedule' ||
      sectionId === 'table' ||
      sectionId === 'my-jobs'
    ) {
      return true;
    }
    if (sectionId === 'connected-hub' && (actor.canManageCompliance || actor.canApprovePOs)) {
      return true;
    }
    if (sectionId === 'document-vault' && actor.canManageCompliance) return true;
    if (sectionId === 'job-costing' && actor.canApprovePOs) return true;
    return false;
  }

  // standard_user
  if (sectionId === 'occupant-portal') return true;
  if (sectionId === 'job-costing' && (actor.isReadOnlyClientApprover || actor.canApprovePOs)) {
    return true;
  }
  return false;
}

// =============================================================================
// Trade & Site Matching + Controlled Engineer Self-Assign Open Pool Predicate
// =============================================================================

const TRADE_TAG_CATEGORY_SYNONYMS: Record<string, string[]> = {
  mechanical: ['hvac', 'mechanical', 'heating', 'boilers', 'boiler', 'chiller', 'ahu', 'ventilation'],
  hvac: ['hvac', 'mechanical', 'heating', 'cooling', 'ventilation', 'ahu', 'chiller'],
  electrical: ['electrical', 'power', 'lighting', 'eicr', 'switchgear'],
  plumbing: ['plumbing', 'water', 'l8', 'legionella', 'drainage', 'heating'],
  fabric: ['fabric', 'building fabric', 'carpentry', 'glazing', 'doors', 'roofing', 'other'],
  'fire/safety': ['fire/safety', 'fire', 'fire safety', 'alarms', 'life safety', 'safety'],
  fire: ['fire/safety', 'fire', 'fire safety', 'alarms', 'life safety'],
};

export function doesTradeMatchCategory(
  tradeTags: string[],
  category?: string
): boolean {
  const normalizedTags = normalizeStringList(tradeTags).map((t) => t.toLowerCase());
  if (normalizedTags.length === 0) return true; // No trade restriction configured -> general multi-skilled engineer
  const cat = (category || '').trim().toLowerCase();
  if (!cat) return true;

  return normalizedTags.some((tag) => {
    if (tag === cat || cat.includes(tag) || tag.includes(cat)) return true;
    const synonyms = TRADE_TAG_CATEGORY_SYNONYMS[tag] || [];
    return synonyms.some((syn) => syn === cat || cat.includes(syn) || syn.includes(cat));
  });
}

export function doesSiteMatchScope(siteIds: string[], site?: string): boolean {
  const normalizedSites = normalizeStringList(siteIds).map((s) => s.toLowerCase());
  if (normalizedSites.length === 0) return true; // No site restriction configured -> campus-wide
  const jobSite = (site || '').trim().toLowerCase();
  if (!jobSite) return true;
  return normalizedSites.some(
    (allowed) => allowed === jobSite || jobSite.includes(allowed) || allowed.includes(jobSite)
  );
}

export function isReactiveJobOwnedByStandardUser(
  job: ReactiveBreakdownJob,
  actor: RbacActorContext
): boolean {
  if (actor.uid && job.reporterUid && job.reporterUid === actor.uid) return true;
  const actorEmail = (actor.email || '').trim().toLowerCase();
  const jobEmail = (job.reporterEmail || '').trim().toLowerCase();
  if (actorEmail && jobEmail && actorEmail === jobEmail) return true;

  const actorName = (actor.displayName || '').trim().toLowerCase();
  const jobName = (job.reporterName || '').trim().toLowerCase();
  if (actorName && jobName && actorName === jobName) return true;

  const actorUsername = (actor.username || '').trim().toLowerCase();
  if (actorUsername && jobName && jobName.includes(actorUsername)) return true;
  return false;
}

export function isReactiveJobAssignedToEngineer(
  job: ReactiveBreakdownJob,
  actor: RbacActorContext
): boolean {
  if (actor.memberId && job.assignedEngineerId && job.assignedEngineerId === actor.memberId) {
    return true;
  }
  const actorUsername = (actor.username || '').trim().toLowerCase();
  const jobUsername = (job.assignedEngineerUsername || '').trim().toLowerCase();
  if (actorUsername && jobUsername && actorUsername === jobUsername) return true;

  const actorName = (actor.displayName || '').trim().toLowerCase();
  const jobName = (job.assignedEngineerName || '').trim().toLowerCase();
  if (actorName && jobName && actorName === jobName) return true;
  return false;
}

/**
 * Strict Open Pool eligibility rule when allowEngineerSelfAssign === true:
 * - Only routine (non-Urgent, non-Emergency), non-statutory jobs
 * - Currently unassigned and in 'reported' status
 * - Matches the engineer's tradeTags and siteIds
 */
export function isJobEligibleForEngineerOpenPool(
  job: ReactiveBreakdownJob,
  actor: RbacActorContext
): { eligible: boolean; reason?: string } {
  if (!actor.allowEngineerSelfAssign) {
    return { eligible: false, reason: 'Engineer self-assignment is disabled for this organisation.' };
  }
  if (actor.baseRole !== 'engineer') {
    return { eligible: false, reason: 'Open Pool claiming is restricted to engineers.' };
  }
  if (job.status !== 'reported') {
    return { eligible: false, reason: 'Only newly reported unassigned jobs can be claimed.' };
  }
  if (job.assignedEngineerId || job.assignedEngineerName) {
    return { eligible: false, reason: 'Job is already assigned to another engineer.' };
  }
  if (job.urgency !== 'Routine') {
    return {
      eligible: false,
      reason: `${job.urgency} jobs require Admin triage & dispatch and cannot be self-claimed.`,
    };
  }
  if (job.isStatutory || job.category === 'Fire/Safety') {
    return {
      eligible: false,
      reason: 'Statutory / life-safety jobs require Admin dispatch and cannot be self-claimed.',
    };
  }
  if (!doesTradeMatchCategory(actor.tradeTags, job.category)) {
    return {
      eligible: false,
      reason: `Job trade (${job.category}) does not match your trade tags (${actor.tradeTags.join(', ')}).`,
    };
  }
  if (!doesSiteMatchScope(actor.siteIds, job.site)) {
    return {
      eligible: false,
      reason: `Job site (${job.site}) is outside your assigned sites (${actor.siteIds.join(', ')}).`,
    };
  }
  return { eligible: true };
}

// =============================================================================
// API / Query-Layer Field Redaction & Scoping
// =============================================================================

const CLIENT_SAFE_NOTE_TYPES = new Set<ReactiveJobNote['type']>([
  'assigned',
  'started',
  'completed',
]);

function buildClientSafeNotes(notes: ReactiveJobNote[]): ReactiveJobNote[] {
  return (notes || [])
    .filter((n) => CLIENT_SAFE_NOTE_TYPES.has(n.type))
    .map((n) => ({
      id: n.id,
      type: n.type,
      authorName: 'Estates Team',
      text:
        n.type === 'assigned'
          ? 'Your request has been assigned to an engineer.'
          : n.type === 'started'
          ? 'An engineer is actively working on your request.'
          : 'Work has been completed. Please confirm if everything is resolved.',
      createdAt: n.createdAt,
    }));
}

/**
 * Strips sensitive fields at the query/data-layer before records reach UI state.
 */
export function redactReactiveJobForActor(
  job: ReactiveBreakdownJob,
  actor: RbacActorContext
): ReactiveBreakdownJob {
  if (actor.baseRole === 'admin' || actor.isSuperAdmin) {
    return job;
  }

  // Clone without sensitive commercial fields for engineer & standard_user
  const {
    internalMargin: _im,
    costCentreNotes: _ccn,
    supplierRawQuotes: _srq,
    ...withoutCommercial
  } = job;

  if (actor.baseRole === 'engineer') {
    return withoutCommercial;
  }

  // standard_user: strip internalNotes, staff notes, escalated callout IDs, and internal timestamps
  const {
    internalNotes: _in,
    escalatedCalloutId: _ec,
    contractorId: _cid,
    contractorName: _cn,
    assignedBy: _ab,
    claimedByEngineerId: _cbi,
    claimedByEngineerAt: _cba,
    activeTimerStartedAt: _ats,
    pausedAt: _pa,
    pauseReason: _pr,
    consumedBarcodes: _cb,
    ...clientSafe
  } = withoutCommercial;

  return {
    ...clientSafe,
    accumulatedWorkSeconds: 0,
    notes: buildClientSafeNotes(job.notes || []),
  };
}

/**
 * Scopes AND redacts tenant reactive jobs at the query/service layer.
 */
export function scopeReactiveJobsForActor(
  jobs: ReactiveBreakdownJob[],
  actor: RbacActorContext
): ReactiveBreakdownJob[] {
  if (actor.baseRole === 'admin' || actor.isSuperAdmin) {
    return actor.siteIds.length > 0 && !actor.isSuperAdmin
      ? jobs.filter((j) => doesSiteMatchScope(actor.siteIds, j.site))
      : jobs;
  }

  if (actor.baseRole === 'engineer') {
    return jobs
      .filter(
        (j) =>
          isReactiveJobAssignedToEngineer(j, actor) ||
          isJobEligibleForEngineerOpenPool(j, actor).eligible
      )
      .map((j) => redactReactiveJobForActor(j, actor));
  }

  // standard_user: strictly own submitted jobs only
  return jobs
    .filter((j) => isReactiveJobOwnedByStandardUser(j, actor))
    .map((j) => redactReactiveJobForActor(j, actor));
}

/**
 * Anonymous duplicate-job alert on same room/location or asset reported today.
 * Never returns reporter PII, internal notes, or commercial fields.
 */
export function findAnonymousDuplicateAlert(
  allTenantJobs: ReactiveBreakdownJob[],
  query: { site?: string; location?: string; assetId?: string; todayIso?: string }
): DuplicateJobAlert | null {
  const todayPrefix = (query.todayIso || new Date().toISOString()).slice(0, 10);
  const normSite = (query.site || '').trim().toLowerCase();
  const normLoc = (query.location || '').trim().toLowerCase();
  const normAssetId = (query.assetId || '').trim();

  if (!normAssetId && (!normSite || normLoc.length < 2)) return null;

  const match = allTenantJobs.find((job) => {
    if (job.status === 'completed') return false;
    if (!(job.createdAt || '').startsWith(todayPrefix)) return false;
    if (normAssetId && job.assetId && job.assetId === normAssetId) return true;
    const jobSite = (job.site || '').trim().toLowerCase();
    const jobLoc = (job.location || '').trim().toLowerCase();
    return Boolean(normSite && normLoc && jobSite === normSite && (jobLoc === normLoc || jobLoc.includes(normLoc) || normLoc.includes(jobLoc)));
  });

  if (!match) return null;
  return {
    referenceNumber: match.referenceNumber,
    status: match.status,
    site: match.site,
    location: match.location,
    category: match.category,
    createdAt: match.createdAt,
  };
}

/**
 * Redacts Asset records at the query/service layer:
 * - admin: full asset
 * - engineer: specs, docs, and maintenance history kept; commercial replacementCost stripped
 * - standard_user: basic name/code/location/building/system/status ONLY (no cost, no history, no internal notes)
 */
export function redactAssetForActor(asset: Asset, actor: RbacActorContext): Asset {
  if (actor.baseRole === 'admin' || actor.isSuperAdmin) {
    return asset;
  }

  if (actor.baseRole === 'engineer') {
    const { replacementCost: _rc, ...engineerAsset } = asset;
    return engineerAsset;
  }

  // standard_user: read-only basic name/location only
  return {
    id: asset.id,
    assetCode: asset.assetCode,
    assetDescription: asset.assetDescription,
    building: asset.building,
    location: asset.location,
    assetSystem: asset.assetSystem,
    assetGroup: asset.assetGroup || '',
    isVirtualParent: Boolean(asset.isVirtualParent),
    assetQuantity: asset.assetQuantity || 1,
    assetStatus: asset.assetStatus,
    sfg20Tier: asset.sfg20Tier,
    sfg20Code: '',
    bsriaRisk: asset.bsriaRisk,
    bsriaScore: 0,
    ppmFrequency: asset.ppmFrequency,
    lastCompletedDate: '',
    nextDueDate: '',
    assignedTo: '',
    permitRequired: '',
    estimatedHours: 0,
    maintenanceNotes: '',
    clocOwner: '',
    maintenanceLogs: [],
  };
}

export function scopeAssetsForActor(assets: Asset[], actor: RbacActorContext): Asset[] {
  const siteScoped =
    actor.siteIds.length > 0 && !actor.isSuperAdmin
      ? assets.filter((a) => doesSiteMatchScope(actor.siteIds, a.building))
      : assets;
  return siteScoped.map((a) => redactAssetForActor(a, actor));
}

/**
 * Query-layer redaction for Purchase Orders:
 * - admin (or canApprovePOs): full PO record (minus margin/raw quotes if not admin)
 * - engineer (without canApprovePOs): hidden (returns null)
 * - standard_user: hidden unless isReadOnlyClientApprover === true, in which case
 *   internalNotes, internalMargin, costCentreNotes, supplierRawQuotes, acceptedQuoteSnapshot,
 *   and internal unit cost rates are stripped at the query layer!
 */
export function redactPurchaseOrderForActor(
  po: PurchaseOrderRecord,
  actor: RbacActorContext
): PurchaseOrderRecord | null {
  if (actor.baseRole === 'admin' || actor.isSuperAdmin) {
    return po;
  }

  if (actor.baseRole === 'engineer' && !actor.canApprovePOs) {
    return null;
  }

  if (actor.baseRole === 'standard_user' && !actor.isReadOnlyClientApprover && !actor.canApprovePOs) {
    return null;
  }

  const {
    internalNotes: _in,
    internalMargin: _im,
    costCentreNotes: _ccn,
    supplierRawQuotes: _srq,
    acceptedQuoteSnapshot: _aqs,
    ...clientSafe
  } = po;

  const clientTotal = po.clientGrossAmount ?? po.grossAmount;
  return {
    ...clientSafe,
    grossAmount: clientTotal,
    lineItems: (po.lineItems || []).map((li) => ({
      ...li,
      unitCost: 0, // Redact supplier unit labour/parts rate breakdowns
    })),
  };
}

export function scopePurchaseOrdersForActor(
  pos: PurchaseOrderRecord[],
  actor: RbacActorContext
): PurchaseOrderRecord[] {
  const results: PurchaseOrderRecord[] = [];
  for (const po of pos) {
    const redacted = redactPurchaseOrderForActor(po, actor);
    if (redacted) results.push(redacted);
  }
  return results;
}

/**
 * Query-layer redaction for Contractor Quotes:
 * - admin: full record
 * - engineer: hidden (null)
 * - standard_user: hidden unless isReadOnlyClientApprover === true (strips internalNotes,
 *   internalMargin, costCentreNotes, supplierRawQuotes, draft quotes, and supplier unit labour rates)
 */
export function redactQuoteForActor(
  quote: ContractorQuote,
  actor: RbacActorContext
): ContractorQuote | null {
  if (actor.baseRole === 'admin' || actor.isSuperAdmin) {
    return quote;
  }
  if (actor.baseRole === 'engineer' && !actor.canApprovePOs) {
    return null;
  }
  if (actor.baseRole === 'standard_user' && !actor.isReadOnlyClientApprover && !actor.canApprovePOs) {
    return null;
  }
  if (quote.status === 'draft') {
    return null;
  }

  const rawQuote = quote as ContractorQuote & {
    internalMargin?: number;
    costCentreNotes?: string;
    supplierRawQuotes?: unknown[];
  };
  const {
    internalNotes: _in,
    internalMargin: _im,
    costCentreNotes: _ccn,
    supplierRawQuotes: _srq,
    ...clientSafe
  } = rawQuote;

  return {
    ...clientSafe,
    grossAmount: quote.clientGrossAmount ?? quote.grossAmount,
    lineItems: (quote.lineItems || []).map((li) => ({
      ...li,
      unitCost: 0, // Redact internal/supplier labour rate breakdowns
    })),
  };
}

export function scopeQuotesForActor(
  quotes: ContractorQuote[],
  actor: RbacActorContext
): ContractorQuote[] {
  const results: ContractorQuote[] = [];
  for (const q of quotes) {
    const redacted = redactQuoteForActor(q, actor);
    if (redacted) results.push(redacted);
  }
  return results;
}

/**
 * Query-layer scoping for Compliance Documents:
 * - admin / canManageCompliance: all active/archived docs
 * - engineer: only RAMS / SOP / O&M manuals / site certs relevant to site scope (no commercial quotes/invoices)
 * - standard_user: hidden (empty array)
 */
export function scopeComplianceDocumentsForActor(
  docs: ComplianceDocument[],
  actor: RbacActorContext
): ComplianceDocument[] {
  if (actor.baseRole === 'admin' || actor.isSuperAdmin || actor.canManageCompliance) {
    return docs;
  }
  if (actor.baseRole === 'engineer') {
    const allowedCategories = new Set<ComplianceDocument['category']>([
      'rams',
      'om_manual',
      'statutory_certificate',
      'service_sheet',
      'commissioning',
      'fault_photo',
    ]);
    return docs.filter(
      (d) =>
        allowedCategories.has(d.category) &&
        d.recordStatus !== 'voided' &&
        doesSiteMatchScope(actor.siteIds, d.building)
    );
  }
  return [];
}

// =============================================================================
// Audit Guardrail: Block Hard-Deletion of Immutable Compliance / Commercial Records
// =============================================================================

const LOCKED_PO_STATUSES = new Set<PurchaseOrderRecord['status']>([
  'approved',
  'issued',
  'invoiced',
  'paid',
]);

/**
 * Enforces the mandatory Audit Guardrail across UI, services, and tests:
 * Even Admins cannot hard-delete completed SFG20 audit logs, approved POs, or
 * closed/verified compliance records — they must use Void / Archive with a mandatory reason.
 */
export function canHardDeleteRecord(
  entityType: 'sfg20_audit_log' | 'purchase_order' | 'compliance_document',
  record: Omit<Partial<PurchaseOrderRecord & ComplianceDocument>, 'status'> & { status?: string }
): AuditDeleteGuardResult {
  if (entityType === 'sfg20_audit_log') {
    return {
      allowed: false,
      requireVoidArchive: true,
      reason:
        'Completed SFG20 audit logs are immutable and cannot be hard-deleted. Record a corrective addendum or archive note instead.',
    };
  }

  if (entityType === 'purchase_order') {
    if (record.status && LOCKED_PO_STATUSES.has(record.status as PurchaseOrderRecord['status'])) {
      return {
        allowed: false,
        requireVoidArchive: true,
        reason: `Purchase Orders in "${record.status}" status cannot be hard-deleted. Use Void / Archive with a mandatory reason logged to the immutable audit trail.`,
      };
    }
    return { allowed: true, requireVoidArchive: false };
  }

  if (entityType === 'compliance_document') {
    const isStatutoryOrVerified =
      Boolean(record.verifiedAt) ||
      record.category === 'statutory_certificate' ||
      record.recordStatus === 'archived';
    if (isStatutoryOrVerified) {
      return {
        allowed: false,
        requireVoidArchive: true,
        reason:
          'Verified or statutory compliance records cannot be hard-deleted. Use Archive / Void with a mandatory reason logged to the immutable audit trail.',
      };
    }
    return { allowed: true, requireVoidArchive: false };
  }

  return { allowed: true, requireVoidArchive: false };
}

/**
 * Validates that a Void / Archive reason meets minimum audit quality (>= 5 chars).
 */
export function validateVoidArchiveReason(reason: string): { valid: boolean; error?: string } {
  const cleaned = (reason || '').trim();
  if (cleaned.length < 5) {
    return {
      valid: false,
      error: 'Please enter a clear audit reason (at least 5 characters) before voiding or archiving.',
    };
  }
  return { valid: true };
}
