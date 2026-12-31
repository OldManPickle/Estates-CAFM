import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, isFirestoreQuotaError, OperationType } from '../firebase';
import { AssetItem, ManagedTeamMember } from '../types';
import { isInHouseCallout } from '../utils/calloutStorage';
import {
  CreateReactiveJobInput,
  EngineerActor,
  PermitToWorkRecord,
  ReactiveBreakdownJob,
  ReactiveClientUpdate,
  ReactiveConsumedBarcode,
  ReactiveJobNote,
  ReactiveJobNoteType,
  ReactiveJobUrgency,
} from '../types/reactiveJob';
import { PublicAssetActiveTicketAlert, PublicFaultCategory } from '../types/tenantPortal';
import {
  DEFAULT_COMPANY_ID,
  normalizeCompanyCode,
  sanitizeCompanyId,
  scopedStorageKey,
} from '../utils/companyContext';
import { sanitizeDocId } from '../utils/storage';
import {
  isValidPortalSlug,
  normalizePortalSlug,
  syncPublicAssetTicketAlert,
} from './tenantPortalService';
import {
  getMonthWindowContext,
  normalizeReactiveJobsList,
} from '../utils/jobCompletionRules';
import {
  isJobEligibleForEngineerOpenPool,
  RbacActorContext,
  scopeReactiveJobsForActor,
} from '../utils/rbac';

const REACTIVE_JOBS_STORAGE_BASE = 'estates_cafm_reactive_breakdown_jobs_v1';

// =============================================================================
// Route Parsing & Mobile Launch Preferences
// =============================================================================

export {
  getEngineerLaunchPreference,
  isRunningAsStandalonePwa,
  parseEngineerRouteFromLocation,
  setEngineerLaunchPreference,
  type EngineerRouteParams,
} from '../utils/routeParsers';

export function buildEngineerMobileUrl(companyCode?: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const code = companyCode ? normalizeCompanyCode(companyCode) : '';
  if (code) {
    return `${origin}/?engineer=${encodeURIComponent(code)}`;
  }
  return `${origin}/?engineer=1`;
}

// =============================================================================
// Deterministic Live Work Timer Math
// =============================================================================

const MAX_ACCUMULATED_WORK_SECONDS = 31536000;

export function computeElapsedWorkSeconds(
  job: Pick<ReactiveBreakdownJob, 'status' | 'isPaused' | 'accumulatedWorkSeconds' | 'activeTimerStartedAt'>,
  nowMs: number = Date.now()
): number {
  const rawBase = Number(job.accumulatedWorkSeconds);
  const base = Number.isFinite(rawBase)
    ? Math.min(MAX_ACCUMULATED_WORK_SECONDS, Math.max(0, Math.floor(rawBase)))
    : 0;
  if (job.status === 'ongoing' && !job.isPaused && job.activeTimerStartedAt) {
    const startedMs = Date.parse(job.activeTimerStartedAt);
    if (!Number.isNaN(startedMs) && nowMs > startedMs) {
      return Math.min(
        MAX_ACCUMULATED_WORK_SECONDS,
        base + Math.floor((nowMs - startedMs) / 1000)
      );
    }
  }
  return base;
}

export function formatWorkDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatWorkDurationShort(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe < 60) return `${safe}s`;
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

// =============================================================================
// Engineer Identity Matching Helper
// =============================================================================

function normalizeEngineerLabel(value?: string | null): string {
  if (!value) return '';
  return value
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function doesJobBelongToEngineer(
  job: ReactiveBreakdownJob,
  actor?: EngineerActor | null
): boolean {
  if (!actor) return false;
  const actorUser = (actor.username || '').trim().toLowerCase();
  const actorId = (actor.id || '').trim().toLowerCase();
  const actorName = normalizeEngineerLabel(actor.name);

  const jobUser = (job.assignedEngineerUsername || '').trim().toLowerCase();
  const jobId = (job.assignedEngineerId || '').trim().toLowerCase();
  const jobName = normalizeEngineerLabel(job.assignedEngineerName);

  if (actorUser && jobUser && actorUser === jobUser) return true;
  if (actorId && jobId && actorId === jobId) return true;
  if (actorName && jobName && actorName === jobName) return true;
  if (actorUser && jobName && actorUser.replace(/[._-]+/g, ' ') === jobName) return true;
  if (actorName && jobUser && actorName === jobUser.replace(/[._-]+/g, ' ')) return true;
  return false;
}

// =============================================================================
// Reference Number & Note Builders
// =============================================================================

function generateBrkReferenceNumber(): string {
  let num = 1000 + Math.floor(Math.random() * 8999);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint16Array(1);
    crypto.getRandomValues(arr);
    num = 1000 + (arr[0] % 9000);
  }
  return `BRK-${num}`;
}

function buildNote(
  type: ReactiveJobNoteType,
  text: string,
  authorName: string,
  authorUid?: string,
  createdAt?: string
): ReactiveJobNote {
  const id = sanitizeDocId(`nt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  return {
    id,
    type,
    text: text.trim().slice(0, 1000),
    authorName: (authorName || 'Estates Team').trim().slice(0, 128),
    ...(authorUid ? { authorUid: authorUid.trim().slice(0, 128) } : {}),
    createdAt: createdAt || new Date().toISOString(),
  };
}

function appendBoundedNotes(
  existing: ReactiveJobNote[] | undefined,
  nextNote: ReactiveJobNote
): ReactiveJobNote[] {
  const list = Array.isArray(existing) ? existing : [];
  return [...list, nextNote].slice(-50);
}

/**
 * Strips undefined and null keys so Firestore setDoc never rejects optional fields.
 */
function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined && v !== null) {
      out[k] = v;
    }
  });
  return out as T;
}

const VALID_FAULT_CATEGORIES: PublicFaultCategory[] = [
  'HVAC',
  'Plumbing',
  'Electrical',
  'Fabric',
  'Fire/Safety',
  'Other',
];

const PHOTO_DATA_URL_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function cleanOptionalString(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

/**
 * Normalizes a ReactiveBreakdownJob to strictly satisfy firestore.rules `isValidReactiveJob(data)`
 * (exact 35-key allowlist, non-null optional fields, valid slug, bounded timer & notes).
 */
function sanitizeReactiveJobForFirestore(job: ReactiveBreakdownJob): ReactiveBreakdownJob {
  const nowIso = new Date().toISOString();
  const safeId = sanitizeDocId(job.id || `BRK-${Date.now().toString(36)}`);
  const safeTenantId = sanitizeCompanyId(job.tenantId || DEFAULT_COMPANY_ID);
  const rawSlug = normalizePortalSlug(job.tenantSlug || '');
  const safeSlug = isValidPortalSlug(rawSlug) ? rawSlug : 'estates-portal';

  const rawRef = typeof job.referenceNumber === 'string' ? job.referenceNumber.trim() : '';
  const safeRef = (rawRef.length >= 3 ? rawRef : `BRK-${safeId.slice(-4)}`).slice(0, 32);

  const safeSite =
    (typeof job.site === 'string' ? job.site.trim() : '').slice(0, 128) || 'General Site';
  const safeLocation =
    (typeof job.location === 'string' ? job.location.trim() : '').slice(0, 256) || 'General Area';

  const rawDesc = typeof job.description === 'string' ? job.description.trim() : '';
  const safeDesc = (rawDesc.length >= 3 ? rawDesc : 'Reactive breakdown job').slice(0, 2000);

  const safeSource: ReactiveBreakdownJob['source'] =
    job.source === 'qr_portal' ? 'qr_portal' : 'manual';

  const safeCategory: PublicFaultCategory = VALID_FAULT_CATEGORIES.includes(job.category)
    ? job.category
    : 'Other';

  const safeUrgency: ReactiveJobUrgency =
    job.urgency === 'Emergency' || job.urgency === 'Urgent' || job.urgency === 'Routine'
      ? job.urgency
      : 'Routine';

  const safeStatus: ReactiveBreakdownJob['status'] =
    job.status === 'reported' || job.status === 'ongoing' || job.status === 'completed'
      ? job.status
      : 'reported';

  const rawSeconds = Number(job.accumulatedWorkSeconds);
  const safeSeconds = Number.isFinite(rawSeconds)
    ? Math.min(MAX_ACCUMULATED_WORK_SECONDS, Math.max(0, Math.floor(rawSeconds)))
    : 0;

  const safeNotes: ReactiveJobNote[] = Array.isArray(job.notes)
    ? job.notes
        .filter((n): n is ReactiveJobNote => Boolean(n && typeof n === 'object'))
        .slice(-50)
        .map((n, idx) =>
          stripUndefined({
            id: sanitizeDocId(
              typeof n.id === 'string' && n.id.trim() ? n.id : `nt-${idx}-${Date.now().toString(36)}`
            ),
            type: (
              ['note', 'started', 'paused', 'resumed', 'completed', 'assigned', 'reopened'] as ReactiveJobNoteType[]
            ).includes(n.type)
              ? n.type
              : 'note',
            text: (typeof n.text === 'string' ? n.text.trim() : 'Update logged.').slice(0, 1000) || 'Update logged.',
            authorName:
              (typeof n.authorName === 'string' ? n.authorName.trim() : 'Estates Team').slice(0, 128) ||
              'Estates Team',
            authorUid: cleanOptionalString(n.authorUid, 128),
            createdAt: cleanOptionalString(n.createdAt, 64) || nowIso,
          }) as ReactiveJobNote
        )
    : [];

  const safeCreatedAt = cleanOptionalString(job.createdAt, 64) || nowIso;
  const safeUpdatedAt = cleanOptionalString(job.updatedAt, 64) || nowIso;

  const rawPhoto = typeof job.photoThumbnail === 'string' ? job.photoThumbnail.trim() : '';
  const safePhoto =
    rawPhoto && rawPhoto.length <= 90000 && PHOTO_DATA_URL_REGEX.test(rawPhoto)
      ? rawPhoto
      : undefined;

  const rawEscalatedId = cleanOptionalString(job.escalatedCalloutId, 128);
  const safeEscalatedCalloutId =
    rawEscalatedId ||
    (safeId.startsWith('callout-') ? safeId.slice('callout-'.length).slice(0, 128) : undefined);

  const rawBeforePhoto =
    typeof job.beforePhotoThumbnail === 'string' ? job.beforePhotoThumbnail.trim() : '';
  const safeBeforePhoto =
    rawBeforePhoto && rawBeforePhoto.length <= 90000 && PHOTO_DATA_URL_REGEX.test(rawBeforePhoto)
      ? rawBeforePhoto
      : undefined;

  const rawAfterPhoto =
    typeof job.afterPhotoThumbnail === 'string' ? job.afterPhotoThumbnail.trim() : '';
  const safeAfterPhoto =
    rawAfterPhoto && rawAfterPhoto.length <= 90000 && PHOTO_DATA_URL_REGEX.test(rawAfterPhoto)
      ? rawAfterPhoto
      : undefined;

  const safeRequesterConfirmation: ReactiveBreakdownJob['requesterConfirmation'] =
    job.requesterConfirmation === 'fixed' || job.requesterConfirmation === 'still_an_issue'
      ? job.requesterConfirmation
      : undefined;

  const safeConsumedBarcodes = Array.isArray(job.consumedBarcodes)
    ? job.consumedBarcodes
        .filter((b) => Boolean(b && typeof b === 'object' && typeof b.code === 'string'))
        .slice(-30)
        .map((b) =>
          stripUndefined({
            code: b.code.trim().slice(0, 64),
            label: (b.label || b.code).trim().slice(0, 160),
            quantity: Math.max(1, Math.min(999, Math.round(Number(b.quantity) || 1))),
            unitCostGbp:
              typeof b.unitCostGbp === 'number' && Number.isFinite(b.unitCostGbp) && b.unitCostGbp >= 0
                ? Math.round(b.unitCostGbp * 100) / 100
                : undefined,
            scannedAt: cleanOptionalString(b.scannedAt, 64) || nowIso,
            scannedBy: cleanOptionalString(b.scannedBy, 128) || 'Field Engineer',
          })
        )
    : undefined;

  const safeClientUpdates: ReactiveClientUpdate[] | undefined = Array.isArray(job.clientUpdates)
    ? job.clientUpdates
        .filter((n): n is ReactiveClientUpdate => Boolean(n && typeof n === 'object'))
        .slice(-30)
        .map((n, idx) =>
          stripUndefined({
            id: sanitizeDocId(
              typeof n.id === 'string' && n.id.trim() ? n.id : `cu-${idx}-${Date.now().toString(36)}`
            ),
            timestamp: cleanOptionalString(n.timestamp, 64) || nowIso,
            authorName:
              (typeof n.authorName === 'string' ? n.authorName.trim() : 'Estates Team').slice(0, 128) ||
              'Estates Team',
            authorRole:
              n.authorRole === 'engineer' || n.authorRole === 'admin' || n.authorRole === 'requester'
                ? n.authorRole
                : undefined,
            text: (typeof n.text === 'string' ? n.text.trim() : 'Update').slice(0, 1000) || 'Update',
          }) as ReactiveClientUpdate
        )
    : undefined;

  const rawPausedSecs = Number(job.totalPausedSeconds);
  const safePausedSeconds =
    Number.isFinite(rawPausedSecs) && rawPausedSecs >= 0
      ? Math.min(MAX_ACCUMULATED_WORK_SECONDS, Math.floor(rawPausedSecs))
      : undefined;

  return stripUndefined({
    id: safeId,
    referenceNumber: safeRef,
    publicTrackingToken: cleanOptionalString(job.publicTrackingToken, 64),
    tenantId: safeTenantId,
    tenantSlug: safeSlug,
    source: safeSource,
    site: safeSite,
    location: safeLocation,
    assetId: cleanOptionalString(job.assetId, 128),
    assetCode: cleanOptionalString(job.assetCode, 64),
    assetDescription: cleanOptionalString(job.assetDescription, 300),
    category: safeCategory,
    urgency: safeUrgency,
    isStatutory: typeof job.isStatutory === 'boolean' ? job.isStatutory : undefined,
    description: safeDesc,
    reporterName: cleanOptionalString(job.reporterName, 120),
    reporterEmail: cleanOptionalString(job.reporterEmail, 200),
    reporterUid: cleanOptionalString(job.reporterUid, 128),
    photoThumbnail: safePhoto,
    beforePhotoThumbnail: safeBeforePhoto,
    afterPhotoThumbnail: safeAfterPhoto,
    status: safeStatus,
    assignedEngineerId: cleanOptionalString(job.assignedEngineerId, 128),
    assignedEngineerUsername: cleanOptionalString(job.assignedEngineerUsername, 64)?.toLowerCase(),
    assignedEngineerName: cleanOptionalString(job.assignedEngineerName, 128),
    assignedAt: cleanOptionalString(job.assignedAt, 64),
    assignedBy: cleanOptionalString(job.assignedBy, 128),
    claimedByEngineerId: cleanOptionalString(job.claimedByEngineerId, 128),
    claimedByEngineerAt: cleanOptionalString(job.claimedByEngineerAt, 64),
    isPaused: Boolean(job.isPaused),
    pauseReason: cleanOptionalString(job.pauseReason, 128),
    accumulatedWorkSeconds: safeSeconds,
    totalPausedSeconds: safePausedSeconds,
    activeTimerStartedAt: cleanOptionalString(job.activeTimerStartedAt, 64),
    startedAt: cleanOptionalString(job.startedAt, 64),
    pausedAt: cleanOptionalString(job.pausedAt, 64),
    completedAt: cleanOptionalString(job.completedAt, 64),
    completionSummary: cleanOptionalString(job.completionSummary, 1500),
    failureCauseCode: cleanOptionalString(job.failureCauseCode, 120),
    remedyCode: cleanOptionalString(job.remedyCode, 120),
    customerSignOffName: cleanOptionalString(job.customerSignOffName, 120),
    requesterConfirmation: safeRequesterConfirmation,
    requesterConfirmedAt: cleanOptionalString(job.requesterConfirmedAt, 64),
    requesterConfirmationNote: cleanOptionalString(job.requesterConfirmationNote, 500),
    clientUpdates: safeClientUpdates,
    permitToWork: job.permitToWork,
    consumedBarcodes: safeConsumedBarcodes,
    inHouseLabourCost:
      typeof job.inHouseLabourCost === 'number' && Number.isFinite(job.inHouseLabourCost) && job.inHouseLabourCost >= 0
        ? Math.round(job.inHouseLabourCost * 100) / 100
        : undefined,
    partsCost:
      typeof job.partsCost === 'number' && Number.isFinite(job.partsCost) && job.partsCost >= 0
        ? Math.round(job.partsCost * 100) / 100
        : undefined,
    internalNotes: cleanOptionalString(job.internalNotes, 3000),
    internalMargin:
      typeof job.internalMargin === 'number' && Number.isFinite(job.internalMargin)
        ? job.internalMargin
        : undefined,
    costCentreNotes: cleanOptionalString(job.costCentreNotes, 1000),
    supplierRawQuotes: Array.isArray(job.supplierRawQuotes) ? job.supplierRawQuotes.slice(0, 10) : undefined,
    escalatedCalloutId: safeEscalatedCalloutId,
    contractorId: cleanOptionalString(job.contractorId, 128),
    contractorName: cleanOptionalString(job.contractorName, 200),
    ppmRegimeId: cleanOptionalString(job.ppmRegimeId, 128),
    ppmRegimeName: cleanOptionalString(job.ppmRegimeName, 160),
    notes: safeNotes,
    createdAt: safeCreatedAt,
    updatedAt: safeUpdatedAt,
    updatedBy: cleanOptionalString(job.updatedBy, 128),
  }) as ReactiveBreakdownJob;
}

// =============================================================================
// 12 Varied Reactive Breakdown Jobs for Created Random Engineers
// =============================================================================

export type ReactiveAssignableMember = Pick<
  ManagedTeamMember,
  'id' | 'username' | 'name' | 'role' | 'status'
>;

function hashStringDeterministic(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getActiveAssignableMembers(
  teamMembers: ReactiveAssignableMember[] = []
): ReactiveAssignableMember[] {
  return teamMembers.filter((m) => Boolean(m?.id && m?.name) && m.status !== 'suspended');
}

export function getPreferredEngineerPool(
  teamMembers: ReactiveAssignableMember[] = []
): ReactiveAssignableMember[] {
  const active = getActiveAssignableMembers(teamMembers);
  const engineers = active.filter((m) => m.role === 'engineer');
  return engineers.length > 0 ? engineers : active;
}

export function findMatchingActiveTeamMember(
  candidate: {
    id?: string;
    username?: string;
    name?: string;
  },
  activeMembers: ReactiveAssignableMember[]
): ReactiveAssignableMember | undefined {
  const idClean = candidate.id?.trim();
  const usernameClean = candidate.username?.trim().toLowerCase();
  const nameClean = candidate.name?.trim().toLowerCase();
  if (!idClean && !usernameClean && !nameClean) return undefined;

  return activeMembers.find(
    (m) =>
      (idClean && m.id === idClean) ||
      (usernameClean && m.username.trim().toLowerCase() === usernameClean) ||
      (nameClean && m.name.trim().toLowerCase() === nameClean)
  );
}

export function pickDeterministicEngineer(
  seedKey: string,
  teamMembers: ReactiveAssignableMember[] = []
): ReactiveAssignableMember | undefined {
  const pool = getPreferredEngineerPool(teamMembers);
  if (pool.length === 0) return undefined;
  const idx = hashStringDeterministic(seedKey || 'job') % pool.length;
  return pool[idx];
}

/**
 * Ensures every assigned reactive breakdown job maps strictly to an active user
 * listed in the company's Authorized Company Users roster.
 * - Valid matches are normalized to canonical {id, username, name}.
 * - Unlisted/phantom assignees are deterministically reassigned to a listed company engineer
 *   (preferring role === 'engineer', falling back to active company users; or cleared if roster is empty).
 * - Intentionally unassigned jobs remain unassigned.
 */
export function reconcileReactiveJobEngineers(
  jobs: ReactiveBreakdownJob[],
  teamMembers: ReactiveAssignableMember[]
): {
  jobs: ReactiveBreakdownJob[];
  changedJobs: ReactiveBreakdownJob[];
  hasChanges: boolean;
} {
  const activeMembers = getActiveAssignableMembers(teamMembers);
  const preferredPool = getPreferredEngineerPool(teamMembers);
  const changedJobs: ReactiveBreakdownJob[] = [];

  const reconciled = jobs.map((job) => {
    const hasAssignee = Boolean(
      job.assignedEngineerId?.trim() ||
        job.assignedEngineerUsername?.trim() ||
        job.assignedEngineerName?.trim()
    );
    if (!hasAssignee) return job;

    const matched = findMatchingActiveTeamMember(
      {
        id: job.assignedEngineerId,
        username: job.assignedEngineerUsername,
        name: job.assignedEngineerName,
      },
      activeMembers
    );

    if (matched) {
      const canonicalUsername = matched.username.trim().toLowerCase().slice(0, 64);
      const canonicalName = matched.name.trim().slice(0, 128);
      if (
        job.assignedEngineerId === matched.id &&
        job.assignedEngineerUsername === canonicalUsername &&
        job.assignedEngineerName === canonicalName
      ) {
        return job;
      }
      const normalizedJob: ReactiveBreakdownJob = {
        ...job,
        assignedEngineerId: matched.id,
        assignedEngineerUsername: canonicalUsername,
        assignedEngineerName: canonicalName,
      };
      changedJobs.push(normalizedJob);
      return normalizedJob;
    }

    // Assigned engineer does NOT exist in this company's Authorized Company Users
    const replacement = pickDeterministicEngineer(job.id || job.referenceNumber, preferredPool);
    if (!replacement) {
      const unassignedJob = stripUndefined({
        ...job,
        assignedEngineerId: undefined,
        assignedEngineerUsername: undefined,
        assignedEngineerName: undefined,
        assignedAt: undefined,
        assignedBy: undefined,
      } as unknown as Record<string, unknown>) as unknown as ReactiveBreakdownJob;
      changedJobs.push(unassignedJob);
      return unassignedJob;
    }

    const oldName = job.assignedEngineerName?.trim();
    const nextName = replacement.name.trim().slice(0, 128);
    const nextUsername = replacement.username.trim().toLowerCase().slice(0, 64);
    const updatedNotes =
      oldName && oldName.toLowerCase() !== nextName.toLowerCase() && Array.isArray(job.notes)
        ? job.notes.map((n) => ({
            ...n,
            authorName:
              n.authorName && n.authorName.trim().toLowerCase() === oldName.toLowerCase()
                ? nextName
                : n.authorName,
            text:
              n.text && n.text.includes(oldName)
                ? n.text.split(oldName).join(nextName).slice(0, 1000)
                : n.text,
          }))
        : job.notes;

    const reassignedJob: ReactiveBreakdownJob = {
      ...job,
      assignedEngineerId: replacement.id,
      assignedEngineerUsername: nextUsername,
      assignedEngineerName: nextName,
      assignedAt: job.assignedAt || job.updatedAt || job.createdAt,
      assignedBy: job.assignedBy || 'Estates Dispatch',
      updatedBy:
        oldName && job.updatedBy?.trim().toLowerCase() === oldName.toLowerCase()
          ? nextName
          : job.updatedBy,
      notes: updatedNotes,
    };
    changedJobs.push(reassignedJob);
    return reassignedJob;
  });

  return {
    jobs: reconciled,
    changedJobs,
    hasChanges: changedJobs.length > 0,
  };
}

export const SEED_REACTIVE_JOB_COUNT = 12;

export function createSeedReactiveJobsForCompany(
  tenantId: string,
  tenantSlug: string,
  sites: string[] = [],
  assets: AssetItem[] = [],
  teamMembers: ReactiveAssignableMember[] = []
): ReactiveBreakdownJob[] {
  const now = Date.now();
  const monthCtx = getMonthWindowContext(new Date(now));
  const isoAgo = (minutes: number) => new Date(now - minutes * 60 * 1000).toISOString();
  const prevMonthDateIso = (daysBeforePrevMonthEnd: number, hourUtc: number, minuteUtc: number = 0) => {
    const base = new Date(`${monthCtx.prevMonthEndIso}T00:00:00.000Z`);
    base.setUTCDate(Math.max(1, base.getUTCDate() - daysBeforePrevMonthEnd));
    base.setUTCHours(hourUtc, minuteUtc, 0, 0);
    return base.toISOString();
  };
  const safeTenantId = sanitizeCompanyId(tenantId);
  const safeSlug = normalizePortalSlug(tenantSlug) || 'jam-college';
  const suffix = safeTenantId.slice(0, 8);

  const primarySite = sites[0] || 'London House';
  const secondSite = sites[1] || 'JAM College House';
  const thirdSite = sites[2] || 'Great Hall';
  const fourthSite = sites[3] || primarySite;

  const findAssetByKeyword = (keywords: string[], fallbackIndex: number) => {
    const physical = assets.filter((a) => !a.isVirtualParent);
    if (physical.length === 0) return undefined;
    const match = physical.find((a) => {
      const hay = `${a.assetCode} ${a.assetDescription} ${a.assetSystem}`.toLowerCase();
      return keywords.some((kw) => hay.includes(kw));
    });
    return match || physical[fallbackIndex % physical.length];
  };

  const boilerAsset = findAssetByKeyword(['boiler', 'lthw', 'heating', 'blr'], 0);
  const ahuAsset = findAssetByKeyword(['ahu', 'air handling', 'ventilation', 'fan'], 1);
  const chillerAsset = findAssetByKeyword(['chiller', 'bms', 'electrical', 'panel', 'db'], 2);
  const pumpAsset = findAssetByKeyword(['pump', 'booster', 'water', 'calorifier'], 3);
  const fireAsset = findAssetByKeyword(['fire', 'smoke', 'alarm', 'door'], 4);
  const valveAsset = findAssetByKeyword(['valve', 'tmv', 'mixing', 'actuator'], 5);

  const assetFields = (asset: AssetItem | undefined, fallbackCode?: string, fallbackDesc?: string) => {
    if (asset) {
      return {
        assetId: sanitizeDocId(asset.id),
        assetCode: asset.assetCode.slice(0, 64),
        assetDescription: asset.assetDescription.slice(0, 300),
      };
    }
    if (safeTenantId === DEFAULT_COMPANY_ID && fallbackCode) {
      return {
        assetCode: fallbackCode,
        assetDescription: fallbackDesc,
      };
    }
    return {};
  };

  const rawJobs: ReactiveBreakdownJob[] = [
    // --- 3 REPORTED JOBS (2 unassigned for self-claim, 1 assigned waiting to start) ---
    {
      id: sanitizeDocId(`BRK-3101-${suffix}`),
      referenceNumber: 'BRK-3101',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'qr_portal',
      site: primarySite,
      location: 'Basement Plant Room — Calorifier Bay',
      ...assetFields(pumpAsset, 'CAL-LH-01', 'Domestic Hot Water Calorifier #1'),
      category: 'Plumbing',
      urgency: 'Emergency',
      description: 'Hot water isolating valve weeping steadily under primary calorifier; water pooling near floor gully.',
      reporterName: 'Duty Porter',
      status: 'reported',
      isPaused: false,
      accumulatedWorkSeconds: 0,
      notes: [],
      createdAt: isoAgo(18),
      updatedAt: isoAgo(18),
      updatedBy: 'QR Breakdown Portal',
    },
    {
      id: sanitizeDocId(`BRK-3102-${suffix}`),
      referenceNumber: 'BRK-3102',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'manual',
      site: primarySite,
      location: 'Basement Plant Room — Boiler Header',
      ...assetFields(boilerAsset, 'BLR-LH-01', 'Primary LTHW Heating Boiler #1'),
      category: 'HVAC',
      urgency: 'Urgent',
      description: 'Low system pressure warning on LTHW heating loop and intermittent burner lockout fault F22.',
      reporterName: 'Marcus Bennett',
      status: 'reported',
      assignedEngineerId: 'liam-oconnor',
      assignedEngineerUsername: 'liam.oconnor',
      assignedEngineerName: "Liam O'Connor",
      assignedAt: isoAgo(34),
      assignedBy: 'Marcus Bennett',
      isPaused: false,
      accumulatedWorkSeconds: 0,
      notes: [
        {
          id: 'nt-s3102-1',
          type: 'assigned',
          text: "Assigned to Liam O'Connor upon logging — check expansion vessel pre-charge and bleed header.",
          authorName: 'Marcus Bennett',
          createdAt: isoAgo(34),
        },
      ],
      createdAt: isoAgo(36),
      updatedAt: isoAgo(34),
      updatedBy: 'Marcus Bennett',
    },
    {
      id: sanitizeDocId(`BRK-3103-${suffix}`),
      referenceNumber: 'BRK-3103',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'qr_portal',
      site: secondSite,
      location: 'Main Entrance Lobby — Double Doors',
      category: 'Fabric',
      urgency: 'Routine',
      description: 'Overhead hydraulic door closer leaking oil on right-hand leaf; door slamming shut loudly.',
      reporterName: 'Reception Desk',
      status: 'reported',
      isPaused: false,
      accumulatedWorkSeconds: 0,
      notes: [],
      createdAt: isoAgo(52),
      updatedAt: isoAgo(52),
      updatedBy: 'QR Breakdown Portal',
    },

    // --- 3 ONGOING JOBS (ACTIVE LIVE WORK TIMERS) ---
    {
      id: sanitizeDocId(`BRK-3104-${suffix}`),
      referenceNumber: 'BRK-3104',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'qr_portal',
      site: primarySite,
      location: 'Level 2 North Corridor — AHU Plant',
      ...assetFields(ahuAsset, 'AHU-LH-02', 'Supply Air Handling Unit #2'),
      category: 'HVAC',
      urgency: 'Urgent',
      description: 'Loud drive belt squeal and 35% drop in supply airflow serving Level 2 study rooms.',
      reporterName: 'Facilities Helpdesk',
      status: 'ongoing',
      assignedEngineerId: 'liam-oconnor',
      assignedEngineerUsername: 'liam.oconnor',
      assignedEngineerName: "Liam O'Connor",
      assignedAt: isoAgo(95),
      assignedBy: 'Marcus Bennett',
      isPaused: false,
      accumulatedWorkSeconds: 1620,
      activeTimerStartedAt: isoAgo(16),
      startedAt: isoAgo(88),
      notes: [
        {
          id: 'nt-s3104-1',
          type: 'assigned',
          text: "Assigned to Liam O'Connor for immediate HVAC attendance.",
          authorName: 'Marcus Bennett',
          createdAt: isoAgo(95),
        },
        {
          id: 'nt-s3104-2',
          type: 'started',
          text: 'Isolated AHU-02 rotary isolator and verified pulley alignment.',
          authorName: "Liam O'Connor",
          createdAt: isoAgo(88),
        },
        {
          id: 'nt-s3104-3',
          type: 'note',
          text: 'Tensioned A-section V-belt and currently monitoring bearing temperature under full load.',
          authorName: "Liam O'Connor",
          createdAt: isoAgo(16),
        },
      ],
      createdAt: isoAgo(118),
      updatedAt: isoAgo(16),
      updatedBy: "Liam O'Connor",
    },
    {
      id: sanitizeDocId(`BRK-3105-${suffix}`),
      referenceNumber: 'BRK-3105',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'manual',
      site: thirdSite,
      location: 'Roof Plant Deck — Chiller MCC-01',
      ...assetFields(chillerAsset, 'MCC-GH-01', 'Chiller Motor Control Centre #1'),
      category: 'Electrical',
      urgency: 'Emergency',
      description: 'BMS raised phase-imbalance alarm on Chiller MCC-01; duty compressor locked out on thermal relay.',
      reporterName: 'Marcus Bennett',
      status: 'ongoing',
      assignedEngineerId: 'priya-patel',
      assignedEngineerUsername: 'priya.patel',
      assignedEngineerName: 'Priya Patel',
      assignedAt: isoAgo(74),
      assignedBy: 'Marcus Bennett',
      isPaused: false,
      accumulatedWorkSeconds: 2100,
      activeTimerStartedAt: isoAgo(21),
      startedAt: isoAgo(69),
      notes: [
        {
          id: 'nt-s3105-1',
          type: 'assigned',
          text: 'Assigned to Priya Patel — priority electrical diagnostics.',
          authorName: 'Marcus Bennett',
          createdAt: isoAgo(74),
        },
        {
          id: 'nt-s3105-2',
          type: 'started',
          text: 'On site at MCC-01; checking L1/L2/L3 phase voltages and contactor terminations.',
          authorName: 'Priya Patel',
          createdAt: isoAgo(69),
        },
        {
          id: 'nt-s3105-3',
          type: 'note',
          text: 'Found loose neutral lug on L2 contactor coil; tightening and performing thermal imaging scan.',
          authorName: 'Priya Patel',
          createdAt: isoAgo(21),
        },
      ],
      createdAt: isoAgo(80),
      updatedAt: isoAgo(21),
      updatedBy: 'Priya Patel',
    },
    {
      id: sanitizeDocId(`BRK-3106-${suffix}`),
      referenceNumber: 'BRK-3106',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'qr_portal',
      site: secondSite,
      location: 'Sub-Basement Booster Pump Room',
      ...assetFields(pumpAsset, 'BCW-JC-02', 'Boosted Cold Water Set Pump #2'),
      category: 'Plumbing',
      urgency: 'Urgent',
      description: 'Boosted cold-water pump #2 pressure transducer hunting rapidly; upper floor taps pulsing.',
      reporterName: 'Housekeeping Supervisor',
      status: 'ongoing',
      assignedEngineerId: 'callum-davies',
      assignedEngineerUsername: 'callum.davies',
      assignedEngineerName: 'Callum Davies',
      assignedAt: isoAgo(64),
      assignedBy: 'Callum Davies',
      isPaused: false,
      accumulatedWorkSeconds: 1140,
      activeTimerStartedAt: isoAgo(11),
      startedAt: isoAgo(64),
      notes: [
        {
          id: 'nt-s3106-1',
          type: 'started',
          text: 'Claimed and started work on BRK-3106.',
          authorName: 'Callum Davies',
          createdAt: isoAgo(64),
        },
        {
          id: 'nt-s3106-2',
          type: 'note',
          text: 'Switched set to Pump #1 duty; testing 4-20mA transducer output and air-charging accumulator vessel.',
          authorName: 'Callum Davies',
          createdAt: isoAgo(11),
        },
      ],
      createdAt: isoAgo(92),
      updatedAt: isoAgo(11),
      updatedBy: 'Callum Davies',
    },

    // --- 3 ONGOING JOBS (PAUSED WITH DISTINCT REASONS) ---
    {
      id: sanitizeDocId(`BRK-3107-${suffix}`),
      referenceNumber: 'BRK-3107',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'qr_portal',
      site: thirdSite,
      location: 'Main Hall Distribution Board DB-04',
      category: 'Electrical',
      urgency: 'Urgent',
      description: 'Circuit 6 stage dimmer pack tripping 20A RCBO whenever hall spotlights exceed 70% load.',
      reporterName: 'Events Coordinator',
      status: 'ongoing',
      assignedEngineerId: 'priya-patel',
      assignedEngineerUsername: 'priya.patel',
      assignedEngineerName: 'Priya Patel',
      assignedAt: isoAgo(265),
      assignedBy: 'Marcus Bennett',
      isPaused: true,
      pauseReason: 'Awaiting Parts',
      accumulatedWorkSeconds: 2940,
      startedAt: isoAgo(255),
      pausedAt: isoAgo(115),
      notes: [
        {
          id: 'nt-s3107-1',
          type: 'started',
          text: 'Ran insulation resistance and ramp tests on Circuit 6.',
          authorName: 'Priya Patel',
          createdAt: isoAgo(255),
        },
        {
          id: 'nt-s3107-2',
          type: 'paused',
          text: 'Paused (Awaiting Parts) — Replacement 20A Type-A RCBO ordered for morning delivery; circuit locked off safely.',
          authorName: 'Priya Patel',
          createdAt: isoAgo(115),
        },
      ],
      createdAt: isoAgo(305),
      updatedAt: isoAgo(115),
      updatedBy: 'Priya Patel',
    },
    {
      id: sanitizeDocId(`BRK-3108-${suffix}`),
      referenceNumber: 'BRK-3108',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'manual',
      site: thirdSite,
      location: 'Great Hall Mezzanine — Loop 2 Zone 14',
      ...assetFields(fireAsset, 'FA-GH-14', 'Optical Smoke Detector L2-Z14'),
      category: 'Fire/Safety',
      urgency: 'Routine',
      description: 'Fire alarm panel reporting intermittent dirty-chamber fault on high-level optical detector L2-Z14.',
      reporterName: 'Security Control',
      status: 'ongoing',
      assignedEngineerId: 'hannah-brooks',
      assignedEngineerUsername: 'hannah.brooks',
      assignedEngineerName: 'Hannah Brooks',
      assignedAt: isoAgo(340),
      assignedBy: 'Marcus Bennett',
      isPaused: true,
      pauseReason: 'Access / Permit Required',
      accumulatedWorkSeconds: 1500,
      startedAt: isoAgo(325),
      pausedAt: isoAgo(210),
      notes: [
        {
          id: 'nt-s3108-1',
          type: 'started',
          text: 'Verified fault address on main Gent panel; detector sits at 6.2m ceiling height.',
          authorName: 'Hannah Brooks',
          createdAt: isoAgo(325),
        },
        {
          id: 'nt-s3108-2',
          type: 'paused',
          text: 'Paused (Access / Permit Required) — Awaiting PASMA mobile tower booking after evening hall event concludes.',
          authorName: 'Hannah Brooks',
          createdAt: isoAgo(210),
        },
      ],
      createdAt: isoAgo(365),
      updatedAt: isoAgo(210),
      updatedBy: 'Hannah Brooks',
    },
    {
      id: sanitizeDocId(`BRK-3109-${suffix}`),
      referenceNumber: 'BRK-3109',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'qr_portal',
      site: fourthSite,
      location: 'North Wing Plant — VT Heating Circuit',
      ...assetFields(valveAsset, 'MV-NW-03', '3-Port Motorised Mixing Valve #3'),
      category: 'HVAC',
      urgency: 'Urgent',
      description: '3-port motorised mixing valve actuator jammed at 40% open; North Wing radiators under-heating.',
      reporterName: 'Resident Tutor',
      status: 'ongoing',
      assignedEngineerId: 'gemma-walsh',
      assignedEngineerUsername: 'gemma.walsh',
      assignedEngineerName: 'Gemma Walsh',
      assignedAt: isoAgo(420),
      assignedBy: 'Marcus Bennett',
      isPaused: true,
      pauseReason: 'Awaiting Specialist Support',
      accumulatedWorkSeconds: 2340,
      startedAt: isoAgo(405),
      pausedAt: isoAgo(280),
      notes: [
        {
          id: 'nt-s3109-1',
          type: 'started',
          text: 'Manually stroked valve spindle — mechanical body moves freely; Belimo 0-10V actuator not responding to BMS command.',
          authorName: 'Gemma Walsh',
          createdAt: isoAgo(405),
        },
        {
          id: 'nt-s3109-2',
          type: 'paused',
          text: 'Paused (Awaiting Specialist Support) — Valve set to 75% manual override; awaiting BMS controls engineer to recalibrate Trend outstation output.',
          authorName: 'Gemma Walsh',
          createdAt: isoAgo(280),
        },
      ],
      createdAt: isoAgo(455),
      updatedAt: isoAgo(280),
      updatedBy: 'Gemma Walsh',
    },

    // --- 3 COMPLETED JOBS (PRIOR MONTH WITH COMPLETION SUMMARIES & FULL AUDIT TRAILS) ---
    {
      id: sanitizeDocId(`BRK-3110-${suffix}`),
      referenceNumber: 'BRK-3110',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'qr_portal',
      site: secondSite,
      location: 'Level 1 West Wing — Fire Door FD-14',
      ...assetFields(fireAsset, 'FD-JC-14', 'Magnetic Hold-Open Fire Door FD-14'),
      category: 'Fire/Safety',
      urgency: 'Routine',
      description: 'Magnetic hold-open closer failing to latch cleanly into strike plate during weekly release test.',
      reporterName: 'Housekeeping Lead',
      status: 'completed',
      assignedEngineerId: 'hannah-brooks',
      assignedEngineerUsername: 'hannah.brooks',
      assignedEngineerName: 'Hannah Brooks',
      assignedAt: prevMonthDateIso(2, 9, 15),
      assignedBy: 'Marcus Bennett',
      isPaused: false,
      accumulatedWorkSeconds: 2160,
      startedAt: prevMonthDateIso(2, 9, 30),
      completedAt: prevMonthDateIso(2, 10, 6),
      completionSummary: 'Adjusted overhead closer sweep and latch valves, realigned strike plate, and passed three consecutive fire-alarm release latch tests.',
      notes: [
        {
          id: 'nt-s3110-1',
          type: 'started',
          text: 'Attended FD-14 with closer calibration kit and intumescent gauge.',
          authorName: 'Hannah Brooks',
          createdAt: prevMonthDateIso(2, 9, 30),
        },
        {
          id: 'nt-s3110-2',
          type: 'completed',
          text: 'Completed (36m) — Adjusted overhead closer sweep and latch valves, realigned strike plate, and passed three consecutive fire-alarm release latch tests.',
          authorName: 'Hannah Brooks',
          createdAt: prevMonthDateIso(2, 10, 6),
        },
      ],
      createdAt: prevMonthDateIso(2, 8, 45),
      updatedAt: prevMonthDateIso(2, 10, 6),
      updatedBy: 'Hannah Brooks',
    },
    {
      id: sanitizeDocId(`BRK-3111-${suffix}`),
      referenceNumber: 'BRK-3111',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'qr_portal',
      site: secondSite,
      location: 'Ground Floor Commercial Kitchen — Walk-in Chiller',
      category: 'Fabric',
      urgency: 'Urgent',
      description: 'Torn magnetic perimeter seal on walk-in chiller door causing condensation build-up and temperature drift.',
      reporterName: 'Head Chef',
      status: 'completed',
      assignedEngineerId: 'tariq-hassan',
      assignedEngineerUsername: 'tariq.hassan',
      assignedEngineerName: 'Tariq Hassan',
      assignedAt: prevMonthDateIso(5, 11, 10),
      assignedBy: 'Marcus Bennett',
      isPaused: false,
      accumulatedWorkSeconds: 3180,
      startedAt: prevMonthDateIso(5, 11, 25),
      completedAt: prevMonthDateIso(5, 12, 18),
      completionSummary: 'Removed perished perimeter gasket, cleaned stainless channel, fitted new OEM magnetic seal, and confirmed chiller holding 3.2°C.',
      notes: [
        {
          id: 'nt-s3111-1',
          type: 'started',
          text: 'Inspected door hinge sag and measured gasket profile.',
          authorName: 'Tariq Hassan',
          createdAt: prevMonthDateIso(5, 11, 25),
        },
        {
          id: 'nt-s3111-2',
          type: 'note',
          text: 'Re-shimmed lower rising butt hinge to square door frame before fitting new seal.',
          authorName: 'Tariq Hassan',
          createdAt: prevMonthDateIso(5, 11, 50),
        },
        {
          id: 'nt-s3111-3',
          type: 'completed',
          text: 'Completed (53m) — Removed perished perimeter gasket, cleaned stainless channel, fitted new OEM magnetic seal, and confirmed chiller holding 3.2°C.',
          authorName: 'Tariq Hassan',
          createdAt: prevMonthDateIso(5, 12, 18),
        },
      ],
      createdAt: prevMonthDateIso(5, 10, 40),
      updatedAt: prevMonthDateIso(5, 12, 18),
      updatedBy: 'Tariq Hassan',
    },
    {
      id: sanitizeDocId(`BRK-3112-${suffix}`),
      referenceNumber: 'BRK-3112',
      tenantId: safeTenantId,
      tenantSlug: safeSlug,
      source: 'manual',
      site: primarySite,
      location: 'Level 3 Student Washroom — Basin Row B',
      ...assetFields(valveAsset, 'TMV-LH-3B', 'TMV3 Thermostatic Mixing Valve 3B'),
      category: 'Plumbing',
      urgency: 'Routine',
      description: 'Basin taps running tepid (29°C) on Level 3 washroom; suspected scaled TMV3 blending cartridge.',
      reporterName: 'Marcus Bennett',
      status: 'completed',
      assignedEngineerId: 'callum-davies',
      assignedEngineerUsername: 'callum.davies',
      assignedEngineerName: 'Callum Davies',
      assignedAt: prevMonthDateIso(8, 13, 20),
      assignedBy: 'Marcus Bennett',
      isPaused: false,
      accumulatedWorkSeconds: 1860,
      startedAt: prevMonthDateIso(8, 13, 35),
      completedAt: prevMonthDateIso(8, 14, 6),
      completionSummary: 'Isolated hot/cold feeds, descaled strainers and TMV3 thermostatic cartridge, recalibrated mixed outlet to 41°C, and verified cold-isolation fail-safe.',
      notes: [
        {
          id: 'nt-s3112-1',
          type: 'started',
          text: 'Isolated supplies and stripped TMV3 strainer baskets — heavy limescale on hot inlet.',
          authorName: 'Callum Davies',
          createdAt: prevMonthDateIso(8, 13, 35),
        },
        {
          id: 'nt-s3112-2',
          type: 'completed',
          text: 'Completed (31m) — Isolated hot/cold feeds, descaled strainers and TMV3 thermostatic cartridge, recalibrated mixed outlet to 41°C, and verified cold-isolation fail-safe.',
          authorName: 'Callum Davies',
          createdAt: prevMonthDateIso(8, 14, 6),
        },
      ],
      createdAt: prevMonthDateIso(8, 12, 50),
      updatedAt: prevMonthDateIso(8, 14, 6),
      updatedBy: 'Callum Davies',
    },
  ];

  const cleaned = rawJobs.map((j) =>
    stripUndefined(j as unknown as Record<string, unknown>) as unknown as ReactiveBreakdownJob
  );
  const normalized = normalizeReactiveJobsList(cleaned, new Date(now)).jobs;

  // If the company's Authorized Company Users roster was supplied, align every seeded job
  // (and manager/dispatcher references) strictly to listed active users in that company.
  const activeMembers = getActiveAssignableMembers(teamMembers);
  if (activeMembers.length > 0) {
    const managerMember =
      activeMembers.find((m) => m.role === 'manager' || m.role === 'company_admin') ||
      activeMembers[0];
    const managerName = managerMember.name.trim().slice(0, 128);
    const hasMarcus = activeMembers.some(
      (m) => m.name.trim().toLowerCase() === 'marcus bennett'
    );
    const managerAligned = hasMarcus
      ? normalized
      : normalized.map((job) => ({
          ...job,
          reporterName:
            job.reporterName === 'Marcus Bennett' ? managerName : job.reporterName,
          assignedBy: job.assignedBy === 'Marcus Bennett' ? managerName : job.assignedBy,
          updatedBy: job.updatedBy === 'Marcus Bennett' ? managerName : job.updatedBy,
          notes: (job.notes || []).map((n) => ({
            ...n,
            authorName: n.authorName === 'Marcus Bennett' ? managerName : n.authorName,
          })),
        }));
    return reconcileReactiveJobEngineers(managerAligned, activeMembers).jobs;
  }

  return normalized;
}

export async function seedReactiveJobsBatchToCloud(
  tenantId: string,
  jobs: ReactiveBreakdownJob[]
): Promise<boolean> {
  if (jobs.length === 0) return true;
  const safeTenantId = sanitizeCompanyId(tenantId);
  try {
    const CHUNK_SIZE = 400;
    for (let i = 0; i < jobs.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      const slice = jobs.slice(i, i + CHUNK_SIZE);
      for (const job of slice) {
        const clean = sanitizeReactiveJobForFirestore({
          ...job,
          tenantId: safeTenantId,
        });
        batch.set(doc(db, 'tenants', safeTenantId, 'reactive_jobs', clean.id), clean);
      }
      await batch.commit();
    }
    return true;
  } catch (err) {
    if (!isFirestoreQuotaError(err)) {
      console.warn('[ReactiveJobs] Batch seed to cloud deferred:', err);
    }
    return false;
  }
}

export async function persistReconciledReactiveJobsToCloud(
  tenantId: string,
  changedJobs: ReactiveBreakdownJob[],
  options?: { canManageCompleted?: boolean }
): Promise<boolean> {
  const writable = changedJobs.filter(
    (job) => options?.canManageCompleted !== false || job.status !== 'completed'
  );
  if (writable.length === 0) return true;
  return seedReactiveJobsBatchToCloud(tenantId, writable);
}

// =============================================================================
// LocalStorage Cache (Scoped per Company)
// =============================================================================

const LEGACY_5_SEED_REFS = new Set(['BRK-2041', 'BRK-2039', 'BRK-2034', 'BRK-2028', 'BRK-2019']);

export function loadLocalReactiveJobs(
  tenantId: string,
  options?: {
    seedIfEmpty?: boolean;
    tenantSlug?: string;
    sites?: string[];
    assets?: AssetItem[];
    teamMembers?: ReactiveAssignableMember[];
  }
): ReactiveBreakdownJob[] {
  const safeTenantId = sanitizeCompanyId(tenantId);
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(scopedStorageKey(REACTIVE_JOBS_STORAGE_BASE, safeTenantId));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const items = parsed as ReactiveBreakdownJob[];
          // Auto-upgrade the old 5-item default seed to the new 12-job engineer dataset
          const isOnlyLegacy5Seed =
            options?.seedIfEmpty &&
            items.length > 0 &&
            items.length <= 5 &&
            items.every((j) => LEGACY_5_SEED_REFS.has(j.referenceNumber));
          if (!isOnlyLegacy5Seed) {
            return items;
          }
        }
      }
    }
  } catch {
    // ignore storage parse error
  }

  if (options?.seedIfEmpty) {
    const seeded = createSeedReactiveJobsForCompany(
      safeTenantId,
      options.tenantSlug || 'jam-college',
      options.sites || [],
      options.assets || [],
      options.teamMembers || []
    );
    saveLocalReactiveJobs(safeTenantId, seeded);
    return seeded;
  }

  return [];
}

export function saveLocalReactiveJobs(tenantId: string, jobs: ReactiveBreakdownJob[]): void {
  const safeTenantId = sanitizeCompanyId(tenantId);
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      scopedStorageKey(REACTIVE_JOBS_STORAGE_BASE, safeTenantId),
      JSON.stringify(jobs.slice(0, 200))
    );
  } catch {
    // ignore storage quota errors
  }
}

function upsertLocalReactiveJob(tenantId: string, job: ReactiveBreakdownJob): ReactiveBreakdownJob[] {
  const existing = loadLocalReactiveJobs(tenantId);
  const idx = existing.findIndex((j) => j.id === job.id);
  const next = idx >= 0 ? existing.map((j) => (j.id === job.id ? job : j)) : [job, ...existing];
  next.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  saveLocalReactiveJobs(tenantId, next);
  return next;
}

// =============================================================================
// Real-Time Firestore Subscription
// =============================================================================

export function subscribeTenantReactiveJobs(
  tenantId: string,
  onData: (jobs: ReactiveBreakdownJob[]) => void,
  onError?: (err: unknown) => void,
  actor?: RbacActorContext
): Unsubscribe {
  const safeTenantId = sanitizeCompanyId(tenantId);
  if (actor?.isReadOnlyClientApprover && actor.baseRole === 'standard_user') {
    onData([]);
    return () => {};
  }
  const colRef = collection(db, 'tenants', safeTenantId, 'reactive_jobs');
  const q =
    actor?.baseRole === 'standard_user' && actor.uid
      ? query(colRef, where('reporterUid', '==', actor.uid), limit(150))
      : query(colRef, limit(150));

  return onSnapshot(
    q,
    (snapshot) => {
      const cloudList: ReactiveBreakdownJob[] = snapshot.docs.map(
        (d) => d.data() as ReactiveBreakdownJob
      );
      cloudList.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      if (cloudList.length > 0 && (!actor || actor.baseRole === 'admin')) {
        saveLocalReactiveJobs(safeTenantId, cloudList);
      }
      onData(actor ? scopeReactiveJobsForActor(cloudList, actor) : cloudList);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

// =============================================================================
// Create & Action Mutations
// =============================================================================

export async function createReactiveBreakdownJob(
  input: CreateReactiveJobInput,
  options?: { syncToCloud?: boolean }
): Promise<{ job: ReactiveBreakdownJob; syncedToCloud: boolean }> {
  const safeTenantId = sanitizeCompanyId(input.tenantId);
  const safeSlug = normalizePortalSlug(input.tenantSlug) || 'estates-portal';
  const refNum = generateBrkReferenceNumber();
  const jobId = sanitizeDocId(`${refNum}-${Date.now().toString(36)}`);
  const nowIso = new Date().toISOString();

  const cleanSite = input.site.trim().slice(0, 128) || 'General Site';
  const cleanLocation = input.location.trim().slice(0, 256) || 'General Area';
  const cleanDesc = input.description.trim().slice(0, 2000);
  if (cleanDesc.length < 3) {
    throw new Error('Please describe the breakdown issue (at least 3 characters).');
  }

  const validUrgency: ReactiveJobUrgency =
    input.urgency === 'Emergency' || input.urgency === 'Urgent' || input.urgency === 'Routine'
      ? input.urgency
      : 'Routine';

  const validCategory: PublicFaultCategory = (
    ['HVAC', 'Plumbing', 'Electrical', 'Fabric', 'Fire/Safety', 'Other'] as PublicFaultCategory[]
  ).includes(input.category)
    ? input.category
    : 'Other';

  const cleanPhoto =
    input.photoThumbnail &&
    input.photoThumbnail.length <= 90000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(input.photoThumbnail)
      ? input.photoThumbnail
      : undefined;

  const initialNotes: ReactiveJobNote[] = [];
  if (input.source === 'manual' && input.assignedEngineer?.name) {
    initialNotes.push(
      buildNote(
        'assigned',
        `Assigned to ${input.assignedEngineer.name} upon logging.`,
        input.createdBy || 'Estates Manager',
        undefined,
        nowIso
      )
    );
  }

  const isUnauthQrPortal = input.source === 'qr_portal' && !auth.currentUser;
  const trackingToken =
    input.source === 'qr_portal'
      ? `trk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`
      : undefined;

  const job: ReactiveBreakdownJob = stripUndefined({
    id: jobId,
    referenceNumber: refNum,
    publicTrackingToken: trackingToken,
    tenantId: safeTenantId,
    tenantSlug: safeSlug,
    source: input.source,
    site: cleanSite,
    location: cleanLocation,
    assetId: input.assetId ? sanitizeDocId(input.assetId) : undefined,
    assetCode: input.assetCode ? input.assetCode.trim().slice(0, 64) : undefined,
    assetDescription: input.assetDescription ? input.assetDescription.trim().slice(0, 300) : undefined,
    category: validCategory,
    urgency: validUrgency,
    isStatutory: !isUnauthQrPortal && typeof input.isStatutory === 'boolean' ? input.isStatutory : undefined,
    description: cleanDesc,
    reporterUid:
      !isUnauthQrPortal && input.reporterUid
        ? input.reporterUid.trim().slice(0, 128)
        : undefined,
    reporterName: input.reporterName?.trim().slice(0, 120) || undefined,
    reporterEmail: input.reporterEmail?.trim().slice(0, 200) || undefined,
    photoThumbnail: cleanPhoto,
    internalNotes:
      !isUnauthQrPortal && input.internalNotes
        ? input.internalNotes.trim().slice(0, 3000)
        : undefined,
    ppmRegimeId:
      !isUnauthQrPortal && input.ppmRegimeId
        ? input.ppmRegimeId.trim().slice(0, 128)
        : undefined,
    ppmRegimeName:
      !isUnauthQrPortal && input.ppmRegimeName
        ? input.ppmRegimeName.trim().slice(0, 160)
        : undefined,
    status: 'reported' as const,
    assignedEngineerId:
      input.source === 'manual' && input.assignedEngineer?.id
        ? sanitizeDocId(input.assignedEngineer.id)
        : undefined,
    assignedEngineerUsername:
      input.source === 'manual' && input.assignedEngineer?.username
        ? input.assignedEngineer.username.trim().toLowerCase().slice(0, 64)
        : undefined,
    assignedEngineerName:
      input.source === 'manual' && input.assignedEngineer?.name
        ? input.assignedEngineer.name.trim().slice(0, 128)
        : undefined,
    assignedAt: input.source === 'manual' && input.assignedEngineer?.name ? nowIso : undefined,
    assignedBy:
      input.source === 'manual' && input.assignedEngineer?.name
        ? (input.createdBy || 'Estates Manager').trim().slice(0, 128)
        : undefined,
    isPaused: false,
    accumulatedWorkSeconds: 0,
    totalPausedSeconds: !isUnauthQrPortal ? 0 : undefined,
    notes: initialNotes,
    createdAt: nowIso,
    updatedAt: nowIso,
    updatedBy: isUnauthQrPortal
      ? undefined
      : (input.createdBy || input.reporterName || 'Estates Team').trim().slice(0, 128),
  });

  upsertLocalReactiveJob(safeTenantId, job);

  let syncedToCloud = false;
  if (options?.syncToCloud !== false) {
    try {
      const writePromise = setDoc(
        doc(db, 'tenants', safeTenantId, 'reactive_jobs', job.id),
        job
      );
      const timeoutMs = input.source === 'qr_portal' ? 6000 : 12000;
      await Promise.race([
        writePromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Cloud sync timed out')), timeoutMs)
        ),
      ]);
      syncedToCloud = true;
      // Sync public asset active ticket alert separately so existing alerts (createdAt preservation)
      // or unauthenticated QR rules never abort the primary reactive_jobs write.
      if (job.assetId) {
        void syncPublicAssetTicketAlert(
          safeTenantId,
          job.assetId,
          {
            assetId: job.assetId,
            tenantId: safeTenantId,
            referenceNumber: job.referenceNumber,
            status: 'active',
            category: job.category,
            summary: job.description.slice(0, 240),
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          true
        );
      }
    } catch (err) {
      if (!isFirestoreQuotaError(err)) {
        console.warn('[ReactiveJobs] Cloud create deferred (saved locally):', err);
      }
    }
  }

  return { job, syncedToCloud };
}

async function persistReactiveJobUpdate(
  updated: ReactiveBreakdownJob,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  let clean = sanitizeReactiveJobForFirestore(updated);
  upsertLocalReactiveJob(clean.tenantId, clean);

  if (options?.syncToCloud !== false) {
    const docRef = doc(db, 'tenants', clean.tenantId, 'reactive_jobs', clean.id);
    try {
      // Preserve immutable Firestore fields (id, tenantId, createdAt) if the document already exists
      // so projected callout jobs never fail the createdAt immutability rule on update.
      try {
        const existingSnap = await getDoc(docRef);
        if (existingSnap.exists()) {
          const existingData = existingSnap.data() as Partial<ReactiveBreakdownJob>;
          const preservedCreatedAt =
            typeof existingData.createdAt === 'string' && existingData.createdAt.trim()
              ? existingData.createdAt.trim().slice(0, 64)
              : clean.createdAt;
          if (preservedCreatedAt !== clean.createdAt) {
            clean = sanitizeReactiveJobForFirestore({
              ...clean,
              createdAt: preservedCreatedAt,
            });
            upsertLocalReactiveJob(clean.tenantId, clean);
          }
        }
      } catch {
        // Proceed with write if pre-read fails (e.g., offline cache); setDoc will enforce rules
      }

      await setDoc(docRef, clean);
    } catch (err) {
      if (!isFirestoreQuotaError(err)) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `tenants/${clean.tenantId}/reactive_jobs/${clean.id}`
        );
      }
    }
  }

  return clean;
}

export async function assignReactiveJob(
  job: ReactiveBreakdownJob,
  engineer: { id?: string; username?: string; name: string } | null,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowIso = new Date().toISOString();
  const noteText = engineer
    ? `Assigned to ${engineer.name}.`
    : 'Job unassigned and returned to open company queue.';

  const updated: ReactiveBreakdownJob = {
    ...job,
    assignedEngineerId: engineer?.id ? sanitizeDocId(engineer.id) : undefined,
    assignedEngineerUsername: engineer?.username
      ? engineer.username.trim().toLowerCase().slice(0, 64)
      : undefined,
    assignedEngineerName: engineer?.name ? engineer.name.trim().slice(0, 128) : undefined,
    assignedAt: engineer ? nowIso : undefined,
    assignedBy: engineer ? actor.name.trim().slice(0, 128) : undefined,
    notes: appendBoundedNotes(job.notes, buildNote('assigned', noteText, actor.name, actor.uid, nowIso)),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };

  return persistReactiveJobUpdate(updated, options);
}

export async function claimAndStartReactiveJob(
  job: ReactiveBreakdownJob,
  engineer: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowIso = new Date().toISOString();
  const note = buildNote(
    'started',
    `Claimed and started work on ${job.referenceNumber}.`,
    engineer.name,
    engineer.uid,
    nowIso
  );

  const updated: ReactiveBreakdownJob = {
    ...job,
    status: 'ongoing',
    assignedEngineerId: engineer.id ? sanitizeDocId(engineer.id) : job.assignedEngineerId,
    assignedEngineerUsername: engineer.username
      ? engineer.username.trim().toLowerCase().slice(0, 64)
      : job.assignedEngineerUsername,
    assignedEngineerName: engineer.name.trim().slice(0, 128),
    assignedAt: job.assignedAt || nowIso,
    assignedBy: job.assignedBy || engineer.name.trim().slice(0, 128),
    isPaused: false,
    pauseReason: undefined,
    activeTimerStartedAt: nowIso,
    startedAt: job.startedAt || nowIso,
    notes: appendBoundedNotes(job.notes, note),
    updatedAt: nowIso,
    updatedBy: engineer.name.trim().slice(0, 128),
  };

  if (updated.assetId) {
    void syncPublicAssetTicketAlert(
      updated.tenantId,
      updated.assetId,
      {
        assetId: updated.assetId,
        tenantId: updated.tenantId,
        referenceNumber: updated.referenceNumber,
        status: 'ongoing',
        category: updated.category,
        summary: updated.description.slice(0, 240),
        createdAt: updated.createdAt,
        updatedAt: nowIso,
      },
      options?.syncToCloud !== false
    );
  }

  return persistReactiveJobUpdate(updated, options);
}

// In-memory lock set preventing concurrent double-claims in local/demo/offline mode
const activeClaimLocks = new Set<string>();

/**
 * Controlled Engineer Self-Assignment (Atomic Claim):
 * - Enforces allowEngineerSelfAssign === true, Routine & non-statutory only, matching tradeTags & siteIds.
 * - Uses Firestore runTransaction when cloud-synced so two engineers cannot simultaneously claim the same job.
 * - Logs claimedByEngineerAt & claimedByEngineerId for full auditability and Admin override.
 */
export async function claimOpenPoolJobAtomically(
  job: ReactiveBreakdownJob,
  actor: RbacActorContext,
  options?: { syncToCloud?: boolean; startImmediately?: boolean; latestJobsSnapshot?: ReactiveBreakdownJob[] }
): Promise<ReactiveBreakdownJob> {
  const eligibility = isJobEligibleForEngineerOpenPool(job, actor);
  if (!eligibility.eligible) {
    throw new Error(eligibility.reason || 'This job is not eligible for self-assignment.');
  }

  const lockKey = `${job.tenantId}:${job.id}`;
  if (activeClaimLocks.has(lockKey)) {
    throw new Error('This job is currently being claimed by another engineer.');
  }
  activeClaimLocks.add(lockKey);

  try {
    // Re-check latest in-memory snapshot if provided (demo/local race guard)
    if (options?.latestJobsSnapshot) {
      const live = options.latestJobsSnapshot.find((j) => j.id === job.id);
      if (live && (live.assignedEngineerId || live.assignedEngineerName || live.status !== 'reported')) {
        throw new Error('This job was just claimed by another engineer.');
      }
    }

    const nowIso = new Date().toISOString();
    const engineerId = sanitizeDocId(actor.memberId || actor.username || actor.uid || actor.displayName);
    const engineerUsername = actor.username?.trim().toLowerCase().slice(0, 64);
    const engineerName = actor.displayName.trim().slice(0, 128);
    const startNow = options?.startImmediately === true;

    const note = buildNote(
      startNow ? 'started' : 'assigned',
      startNow
        ? `Self-claimed from Open Pool and started work (${engineerName}).`
        : `Self-claimed from Open Pool by ${engineerName}.`,
      engineerName,
      actor.uid,
      nowIso
    );

    const buildClaimedJob = (source: ReactiveBreakdownJob): ReactiveBreakdownJob => ({
      ...source,
      status: startNow ? 'ongoing' : 'reported',
      assignedEngineerId: engineerId,
      assignedEngineerUsername: engineerUsername,
      assignedEngineerName: engineerName,
      assignedAt: nowIso,
      assignedBy: `${engineerName} (Self-Claimed)`,
      claimedByEngineerAt: nowIso,
      claimedByEngineerId: engineerId,
      isPaused: false,
      pauseReason: undefined,
      activeTimerStartedAt: startNow ? nowIso : undefined,
      startedAt: startNow ? source.startedAt || nowIso : source.startedAt,
      notes: appendBoundedNotes(source.notes, note),
      updatedAt: nowIso,
      updatedBy: engineerName,
    });

    if (options?.syncToCloud !== false) {
      const safeTenantId = sanitizeCompanyId(job.tenantId);
      const jobRef = doc(db, 'tenants', safeTenantId, 'reactive_jobs', sanitizeDocId(job.id));
      const claimed = await runTransaction(db, async (tx) => {
        const snap = await tx.get(jobRef);
        const current = snap.exists() ? (snap.data() as ReactiveBreakdownJob) : job;
        const txCheck = isJobEligibleForEngineerOpenPool(current, actor);
        if (!txCheck.eligible) {
          throw new Error(txCheck.reason || 'This job was just claimed by another engineer.');
        }
        const nextJob = buildClaimedJob(current);
        tx.set(jobRef, stripUndefined(nextJob as unknown as Record<string, unknown>));
        return nextJob;
      });
      upsertLocalReactiveJob(safeTenantId, claimed);
      return claimed;
    }

    const claimed = buildClaimedJob(job);
    return persistReactiveJobUpdate(claimed, { syncToCloud: false });
  } finally {
    activeClaimLocks.delete(lockKey);
  }
}

/**
 * Standard User 1-tap post-completion confirmation ("Fixed" / "Still an issue").
 * If "Still an issue", logs a client-facing follow-up and re-flags the ticket for Admin triage.
 */
export async function confirmCompletedJobByRequester(
  job: ReactiveBreakdownJob,
  confirmation: 'fixed' | 'still_an_issue',
  actor: { uid?: string; name: string },
  noteText?: string,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowIso = new Date().toISOString();
  const cleanNote = (noteText || '').trim().slice(0, 500);
  const nextStatus: ReactiveBreakdownJob['status'] =
    confirmation === 'still_an_issue' ? 'reported' : job.status;
  const note = buildNote(
    confirmation === 'still_an_issue' ? 'reopened' : 'note',
    confirmation === 'fixed'
      ? `Requester confirmed issue is fixed.${cleanNote ? ` Note: ${cleanNote}` : ''}`
      : `Requester reported "Still an issue" — flagged for Estates triage.${cleanNote ? ` Detail: ${cleanNote}` : ''}`,
    actor.name,
    actor.uid,
    nowIso
  );
  const clientEntry = {
    id: `cu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowIso,
    authorName: actor.name.trim().slice(0, 128),
    authorRole: 'requester' as const,
    text:
      confirmation === 'fixed'
        ? cleanNote || 'Confirmed issue is fixed.'
        : cleanNote || 'Reported that the issue is still occurring — reopened for Estates review.',
  };

  const safeTenantId = sanitizeCompanyId(job.tenantId);
  const safeJobId = sanitizeDocId(job.id);

  // Use targeted updateDoc when cloud-synced so standard_user updates satisfy Firestore's
  // requester-confirmation field allowlist without overwriting stripped internal fields.
  if (options?.syncToCloud !== false) {
    try {
      const jobRef = doc(db, 'tenants', safeTenantId, 'reactive_jobs', safeJobId);
      let baseNotes = Array.isArray(job.notes) ? job.notes : [];
      let baseClientUpdates = Array.isArray(job.clientUpdates) ? job.clientUpdates : [];
      try {
        const snap = await getDoc(jobRef);
        if (snap.exists()) {
          const data = snap.data() as Partial<ReactiveBreakdownJob>;
          if (Array.isArray(data.notes)) baseNotes = data.notes;
          if (Array.isArray(data.clientUpdates)) baseClientUpdates = data.clientUpdates;
        }
      } catch {
        // Proceed with local notes fallback
      }
      const mergedNotes = appendBoundedNotes(baseNotes, note);
      const mergedClientUpdates = [...baseClientUpdates.slice(-39), clientEntry];
      const patch = stripUndefined({
        status: nextStatus,
        requesterConfirmation: confirmation,
        requesterConfirmedAt: nowIso,
        requesterConfirmationNote: cleanNote || undefined,
        notes: mergedNotes,
        clientUpdates: mergedClientUpdates,
        updatedAt: nowIso,
        updatedBy: actor.name.trim().slice(0, 128),
      });
      await updateDoc(jobRef, patch);
      const updatedLocal: ReactiveBreakdownJob = {
        ...job,
        status: nextStatus,
        requesterConfirmation: confirmation,
        requesterConfirmedAt: nowIso,
        requesterConfirmationNote: cleanNote || undefined,
        notes: mergedNotes,
        clientUpdates: mergedClientUpdates,
        updatedAt: nowIso,
        updatedBy: actor.name.trim().slice(0, 128),
      };
      upsertLocalReactiveJob(safeTenantId, updatedLocal);
      return updatedLocal;
    } catch (err) {
      if (!isFirestoreQuotaError(err)) {
        console.warn('[ReactiveJobs] Targeted requester confirmation update failed, falling back:', err);
      }
    }
  }

  const updated: ReactiveBreakdownJob = {
    ...job,
    status: nextStatus,
    requesterConfirmation: confirmation,
    requesterConfirmedAt: nowIso,
    requesterConfirmationNote: cleanNote || undefined,
    notes: appendBoundedNotes(job.notes, note),
    clientUpdates: [...(job.clientUpdates || []).slice(-39), clientEntry],
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };

  return persistReactiveJobUpdate(updated, options);
}

/**
 * Engineer barcode consumption on an assigned job (records SKU/part consumed + parts cost roll-up).
 */
export async function recordBarcodeConsumptionOnJob(
  job: ReactiveBreakdownJob,
  entry: Omit<ReactiveConsumedBarcode, 'scannedAt' | 'scannedBy'>,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowIso = new Date().toISOString();
  const cleanCode = entry.code.trim().slice(0, 64);
  if (!cleanCode) {
    throw new Error('Barcode or SKU code is required.');
  }
  const cleanLabel = (entry.label || cleanCode).trim().slice(0, 120);
  const qty = Math.max(1, Math.min(999, Math.round(entry.quantity || 1)));
  const unitCost =
    typeof entry.unitCostGbp === 'number' && Number.isFinite(entry.unitCostGbp) && entry.unitCostGbp >= 0
      ? Math.round(entry.unitCostGbp * 100) / 100
      : undefined;
  const record: ReactiveConsumedBarcode = {
    code: cleanCode,
    label: cleanLabel,
    quantity: qty,
    unitCostGbp: unitCost,
    scannedAt: nowIso,
    scannedBy: actor.name.trim().slice(0, 128),
  };
  const existing = Array.isArray(job.consumedBarcodes) ? job.consumedBarcodes : [];
  const nextBarcodes = [...existing.slice(-29), record];
  const computedPartsCost = Math.round(
    nextBarcodes.reduce(
      (sum, item) => sum + (item.unitCostGbp || 0) * Math.max(1, item.quantity || 1),
      0
    ) * 100
  ) / 100;
  const note = buildNote(
    'note',
    `Consumed stock: ${cleanLabel} (${cleanCode}) × ${qty}${unitCost ? ` (£${(unitCost * qty).toFixed(2)})` : ''}.`,
    actor.name,
    actor.uid,
    nowIso
  );
  const updated: ReactiveBreakdownJob = {
    ...job,
    consumedBarcodes: nextBarcodes,
    partsCost: computedPartsCost > 0 ? computedPartsCost : job.partsCost,
    notes: appendBoundedNotes(job.notes, note),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };
  return persistReactiveJobUpdate(updated, options);
}

/**
 * Engineer before/after site photo attachment on an assigned job.
 */
export async function attachBeforeAfterPhotoOnJob(
  job: ReactiveBreakdownJob,
  slot: 'before' | 'after',
  dataUrl: string,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowIso = new Date().toISOString();
  const note = buildNote(
    'note',
    `Uploaded ${slot === 'before' ? 'Before' : 'After'} site photo.`,
    actor.name,
    actor.uid,
    nowIso
  );
  const updated: ReactiveBreakdownJob = {
    ...job,
    ...(slot === 'before'
      ? { beforePhotoThumbnail: dataUrl }
      : { afterPhotoThumbnail: dataUrl }),
    notes: appendBoundedNotes(job.notes, note),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };
  return persistReactiveJobUpdate(updated, options);
}

export async function startReactiveJob(
  job: ReactiveBreakdownJob,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowIso = new Date().toISOString();
  const note = buildNote('started', 'Work started on site.', actor.name, actor.uid, nowIso);
  const alreadyAssigned = Boolean(job.assignedEngineerId || job.assignedEngineerName);

  const updated: ReactiveBreakdownJob = {
    ...job,
    status: 'ongoing',
    ...(alreadyAssigned
      ? {}
      : {
          assignedEngineerId: actor.id ? sanitizeDocId(actor.id) : undefined,
          assignedEngineerUsername: actor.username
            ? actor.username.trim().toLowerCase().slice(0, 64)
            : undefined,
          assignedEngineerName: actor.name.trim().slice(0, 128),
          assignedAt: nowIso,
          assignedBy: actor.name.trim().slice(0, 128),
        }),
    isPaused: false,
    pauseReason: undefined,
    activeTimerStartedAt: nowIso,
    startedAt: job.startedAt || nowIso,
    notes: appendBoundedNotes(job.notes, note),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };

  if (updated.assetId) {
    void syncPublicAssetTicketAlert(
      updated.tenantId,
      updated.assetId,
      {
        assetId: updated.assetId,
        tenantId: updated.tenantId,
        referenceNumber: updated.referenceNumber,
        status: 'ongoing',
        category: updated.category,
        summary: updated.description.slice(0, 240),
        createdAt: updated.createdAt,
        updatedAt: nowIso,
      },
      options?.syncToCloud !== false
    );
  }

  return persistReactiveJobUpdate(updated, options);
}

export async function pauseReactiveJob(
  job: ReactiveBreakdownJob,
  pauseReason: string,
  extraDetail: string,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const elapsed = computeElapsedWorkSeconds(job, nowMs);
  const cleanReason = (pauseReason || 'Paused').trim().slice(0, 128);
  const cleanExtra = (extraDetail || '').trim().slice(0, 800);
  const noteText = cleanExtra
    ? `Paused (${cleanReason}) — ${cleanExtra}`
    : `Paused (${cleanReason}).`;

  const updated: ReactiveBreakdownJob = {
    ...job,
    status: 'ongoing',
    isPaused: true,
    pauseReason: cleanReason,
    accumulatedWorkSeconds: elapsed,
    activeTimerStartedAt: undefined,
    pausedAt: nowIso,
    notes: appendBoundedNotes(job.notes, buildNote('paused', noteText, actor.name, actor.uid, nowIso)),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };

  return persistReactiveJobUpdate(updated, options);
}

export async function resumeReactiveJob(
  job: ReactiveBreakdownJob,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const pausedAtMs = job.pausedAt ? Date.parse(job.pausedAt) : NaN;
  const pauseDeltaSec =
    job.isPaused && Number.isFinite(pausedAtMs) && nowMs > pausedAtMs
      ? Math.floor((nowMs - pausedAtMs) / 1000)
      : 0;
  const nextTotalPausedSeconds = Math.max(0, (job.totalPausedSeconds || 0) + pauseDeltaSec);
  const note = buildNote(
    'resumed',
    pauseDeltaSec > 0
      ? `Work resumed — timer restarted (SLA clock paused for ${formatWorkDurationShort(pauseDeltaSec)}).`
      : 'Work resumed — timer restarted.',
    actor.name,
    actor.uid,
    nowIso
  );

  const updated: ReactiveBreakdownJob = {
    ...job,
    status: 'ongoing',
    isPaused: false,
    pauseReason: undefined,
    pausedAt: undefined,
    totalPausedSeconds: nextTotalPausedSeconds,
    activeTimerStartedAt: nowIso,
    notes: appendBoundedNotes(job.notes, note),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };

  return persistReactiveJobUpdate(updated, options);
}

export async function revertReactiveJobToReported(
  job: ReactiveBreakdownJob,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const elapsed = computeElapsedWorkSeconds(job, nowMs);
  const note = buildNote(
    'reopened',
    'Status moved back to Reported queue.',
    actor.name,
    actor.uid,
    nowIso
  );

  const updated: ReactiveBreakdownJob = {
    ...job,
    status: 'reported',
    isPaused: false,
    pauseReason: undefined,
    accumulatedWorkSeconds: elapsed,
    activeTimerStartedAt: undefined,
    completedAt: undefined,
    notes: appendBoundedNotes(job.notes, note),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };

  if (updated.assetId) {
    void syncPublicAssetTicketAlert(
      updated.tenantId,
      updated.assetId,
      {
        assetId: updated.assetId,
        tenantId: updated.tenantId,
        referenceNumber: updated.referenceNumber,
        status: 'active',
        category: updated.category,
        summary: updated.description.slice(0, 240),
        createdAt: updated.createdAt,
        updatedAt: nowIso,
      },
      options?.syncToCloud !== false
    );
  }

  return persistReactiveJobUpdate(updated, options);
}

export async function addReactiveJobNote(
  job: ReactiveBreakdownJob,
  noteText: string,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const trimmed = noteText.trim();
  if (!trimmed) {
    throw new Error('Please enter a note before saving.');
  }
  const nowIso = new Date().toISOString();
  const updated: ReactiveBreakdownJob = {
    ...job,
    notes: appendBoundedNotes(job.notes, buildNote('note', trimmed, actor.name, actor.uid, nowIso)),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };
  return persistReactiveJobUpdate(updated, options);
}

/**
 * Post a client-facing status update visible to Standard Users & Public Status Tracker
 * (strictly separated from internalNotes).
 */
export async function addClientFacingUpdateToJob(
  job: ReactiveBreakdownJob,
  message: string,
  actor: { uid?: string; name: string; role?: 'admin' | 'engineer' | 'requester' },
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const trimmed = message.trim().slice(0, 1000);
  if (!trimmed) {
    throw new Error('Please enter a client-facing update message.');
  }
  const nowIso = new Date().toISOString();
  const entry = {
    id: `cu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowIso,
    authorName: actor.name.trim().slice(0, 128),
    authorRole: actor.role || 'admin',
    text: trimmed,
  };
  const updated: ReactiveBreakdownJob = {
    ...job,
    clientUpdates: [...(job.clientUpdates || []).slice(-39), entry],
    notes: appendBoundedNotes(
      job.notes,
      buildNote('note', `[Client Update] ${trimmed}`, actor.name, actor.uid, nowIso)
    ),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };
  return persistReactiveJobUpdate(updated, options);
}

/**
 * Save internal engineering / dispatch notes (stripped from Standard User & Public views).
 */
export async function updateInternalNotesOnJob(
  job: ReactiveBreakdownJob,
  internalNotes: string,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowIso = new Date().toISOString();
  const clean = internalNotes.trim().slice(0, 2000);
  const updated: ReactiveBreakdownJob = {
    ...job,
    internalNotes: clean || undefined,
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };
  return persistReactiveJobUpdate(updated, options);
}

/**
 * Issue, update, or close a Digital Permit-to-Work (PTW) on a reactive job.
 */
export async function updatePermitToWorkOnJob(
  job: ReactiveBreakdownJob,
  permitToWork: PermitToWorkRecord,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowIso = new Date().toISOString();
  const noteText =
    permitToWork.status === 'issued'
      ? `Permit-to-Work issued (${permitToWork.permitNumber} · ${permitToWork.permitTypes.join(', ')}) — valid until ${permitToWork.validUntil || 'completion'}.`
      : permitToWork.status === 'closed'
      ? `Permit-to-Work closed (${permitToWork.permitNumber}).`
      : `Permit-to-Work updated (${permitToWork.permitNumber} · ${permitToWork.status}).`;
  const updated: ReactiveBreakdownJob = {
    ...job,
    permitToWork,
    notes: appendBoundedNotes(job.notes, buildNote('note', noteText, actor.name, actor.uid, nowIso)),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };
  return persistReactiveJobUpdate(updated, options);
}

/**
 * Bulk reassign multiple reactive jobs to an engineer (or back to Unassigned queue).
 */
export async function bulkAssignReactiveJobs(
  jobs: ReactiveBreakdownJob[],
  engineer: { id?: string; username?: string; name: string } | null,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob[]> {
  const results: ReactiveBreakdownJob[] = [];
  for (const job of jobs) {
    const updated = await assignReactiveJob(job, engineer, actor, options);
    results.push(updated);
  }
  return results;
}

export async function completeReactiveJob(
  job: ReactiveBreakdownJob,
  completionSummary: string,
  actor: EngineerActor,
  options?: {
    syncToCloud?: boolean;
    failureCauseCode?: string;
    remedyCode?: string;
    customerSignOffName?: string;
    hourlyRateGbp?: number;
  }
): Promise<ReactiveBreakdownJob> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const finalSeconds = computeElapsedWorkSeconds(job, nowMs);
  const pausedAtMs = job.pausedAt ? Date.parse(job.pausedAt) : NaN;
  const activePauseDelta =
    job.isPaused && Number.isFinite(pausedAtMs) && nowMs > pausedAtMs
      ? Math.floor((nowMs - pausedAtMs) / 1000)
      : 0;
  const nextTotalPausedSeconds = Math.max(0, (job.totalPausedSeconds || 0) + activePauseDelta);
  const cleanSummary =
    completionSummary.trim().slice(0, 1500) || 'Breakdown resolved and equipment returned to service.';
  const cleanFailureCode = options?.failureCauseCode?.trim().slice(0, 80) || job.failureCauseCode;
  const cleanRemedyCode = options?.remedyCode?.trim().slice(0, 80) || job.remedyCode;
  const cleanSignOff = options?.customerSignOffName?.trim().slice(0, 120) || job.customerSignOffName;

  const rate =
    typeof options?.hourlyRateGbp === 'number' && Number.isFinite(options.hourlyRateGbp) && options.hourlyRateGbp > 0
      ? options.hourlyRateGbp
      : 0;
  // Minimum 15-minute (0.25h) billable unit if an engineer logged any work time on an in-house fix
  const computedLabourCost =
    rate > 0 && finalSeconds > 0
      ? Math.round(Math.max(0.25, finalSeconds / 3600) * rate * 100) / 100
      : job.inHouseLabourCost;
  const computedPartsCost =
    typeof job.partsCost === 'number' && job.partsCost > 0
      ? job.partsCost
      : Math.round(
          (job.consumedBarcodes || []).reduce(
            (sum, item) => sum + (item.unitCostGbp || 0) * Math.max(1, item.quantity || 1),
            0
          ) * 100
        ) / 100;

  const closureDetailParts = [
    cleanFailureCode ? `Cause: ${cleanFailureCode}` : '',
    cleanRemedyCode ? `Remedy: ${cleanRemedyCode}` : '',
    cleanSignOff ? `Signed off: ${cleanSignOff}` : '',
  ].filter(Boolean);

  const clientEntry = {
    id: `cu-done-${Date.now().toString(36)}`,
    timestamp: nowIso,
    authorName: actor.name.trim().slice(0, 128),
    authorRole: 'engineer' as const,
    text: `Work completed: ${cleanSummary}`,
  };

  const updated: ReactiveBreakdownJob = {
    ...job,
    status: 'completed',
    isPaused: false,
    pauseReason: undefined,
    pausedAt: undefined,
    totalPausedSeconds: nextTotalPausedSeconds,
    accumulatedWorkSeconds: finalSeconds,
    activeTimerStartedAt: undefined,
    completedAt: nowIso,
    completionSummary: cleanSummary,
    failureCauseCode: cleanFailureCode,
    remedyCode: cleanRemedyCode,
    customerSignOffName: cleanSignOff,
    inHouseLabourCost: computedLabourCost,
    partsCost: computedPartsCost > 0 ? computedPartsCost : job.partsCost,
    clientUpdates: [...(job.clientUpdates || []).slice(-39), clientEntry],
    notes: appendBoundedNotes(
      job.notes,
      buildNote(
        'completed',
        `Completed (${formatWorkDurationShort(finalSeconds)})${closureDetailParts.length ? ` [${closureDetailParts.join(' · ')}]` : ''} — ${cleanSummary}`,
        actor.name,
        actor.uid,
        nowIso
      )
    ),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };

  if (updated.assetId) {
    void syncPublicAssetTicketAlert(
      updated.tenantId,
      updated.assetId,
      null,
      options?.syncToCloud !== false
    );
  }

  return persistReactiveJobUpdate(updated, options);
}

export async function reopenReactiveJob(
  job: ReactiveBreakdownJob,
  reason: string,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowIso = new Date().toISOString();
  const cleanReason = reason.trim().slice(0, 500) || 'Job reopened by supervisor.';

  const updated: ReactiveBreakdownJob = {
    ...job,
    status: 'ongoing',
    isPaused: true,
    pauseReason: 'Reopened for follow-up',
    pausedAt: nowIso,
    activeTimerStartedAt: undefined,
    completedAt: undefined,
    notes: appendBoundedNotes(
      job.notes,
      buildNote('reopened', `Reopened — ${cleanReason}`, actor.name, actor.uid, nowIso)
    ),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };

  return persistReactiveJobUpdate(updated, options);
}

export async function linkAssetToReactiveJob(
  job: ReactiveBreakdownJob,
  asset: Pick<AssetItem, 'id' | 'assetCode' | 'assetDescription'>,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowIso = new Date().toISOString();
  const updated: ReactiveBreakdownJob = {
    ...job,
    assetId: sanitizeDocId(asset.id),
    assetCode: asset.assetCode.trim().slice(0, 64),
    assetDescription: asset.assetDescription.trim().slice(0, 300),
    notes: appendBoundedNotes(
      job.notes,
      buildNote('note', `Linked to asset ${asset.assetCode} (${asset.assetDescription}).`, actor.name, actor.uid, nowIso)
    ),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };
  return persistReactiveJobUpdate(updated, options);
}

export async function markReactiveJobEscalated(
  job: ReactiveBreakdownJob,
  calloutId: string,
  calloutRef: string,
  actor: EngineerActor,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  const nowIso = new Date().toISOString();
  const updated: ReactiveBreakdownJob = {
    ...job,
    escalatedCalloutId: calloutId.trim().slice(0, 128),
    notes: appendBoundedNotes(
      job.notes,
      buildNote('note', `Escalated to external Contractor Callout ${calloutRef}.`, actor.name, actor.uid, nowIso)
    ),
    updatedAt: nowIso,
    updatedBy: actor.name.trim().slice(0, 128),
  };
  return persistReactiveJobUpdate(updated, options);
}

export async function deleteReactiveJob(
  tenantId: string,
  jobId: string,
  options?: { syncToCloud?: boolean }
): Promise<void> {
  const safeTenantId = sanitizeCompanyId(tenantId);
  const existing = loadLocalReactiveJobs(safeTenantId);
  saveLocalReactiveJobs(
    safeTenantId,
    existing.filter((j) => j.id !== jobId)
  );

  if (options?.syncToCloud !== false) {
    try {
      await deleteDoc(doc(db, 'tenants', safeTenantId, 'reactive_jobs', jobId));
    } catch (err) {
      if (!isFirestoreQuotaError(err)) {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `tenants/${safeTenantId}/reactive_jobs/${jobId}`
        );
      }
    }
  }
}

// =============================================================================
// Callout <-> Reactive Breakdown Job Synchronization Helpers
// =============================================================================

function mapTradeToFaultCategory(tradeCategory?: string): PublicFaultCategory {
  const t = (tradeCategory || '').toLowerCase();
  if (/(hvac|heat|boiler|chill|air con|vent|ahu|bms|mech)/.test(t)) return 'HVAC';
  if (/(plumb|water|drain|pipe|pump|legionella|sanit|tmv)/.test(t)) return 'Plumbing';
  if (/(elec|power|light|switch|ups|generator|lv|hv|cctv|access|lift)/.test(t)) return 'Electrical';
  if (/(fire|alarm|sprinkler|safety|extinguisher|smoke|emergency)/.test(t)) return 'Fire/Safety';
  if (/(fabric|door|window|roof|build|glaz|joiner|carpentr|floor)/.test(t)) return 'Fabric';
  return 'Other';
}

export function getSyncedReactiveJobIdForCallout(calloutId: string): string {
  return sanitizeDocId(`callout-${calloutId}`);
}

export function buildReactiveJobFromCallout(
  callout: {
    id: string;
    referenceNumber: string;
    assignmentType?: 'contractor' | 'in_house';
    contractorId?: string;
    contractorName?: string;
    building?: string;
    location?: string;
    assetId?: string;
    assetCode?: string;
    assetDescription?: string;
    tradeCategory?: string;
    priority?: 'Emergency' | 'Urgent' | 'Routine';
    defectDescription?: string;
    loggedBy?: string;
    status: 'active' | 'ongoing' | 'closed';
    isResolved?: boolean;
    contractorAttended?: boolean;
    attendedDateTime?: string;
    resolvedDateTime?: string;
    resolutionNotes?: string;
    engineerNotes?: string;
    assignedEngineerId?: string;
    assignedEngineerName?: string;
    attendingEngineerName?: string;
    calloutDateTime?: string;
    createdAt?: string;
    updatedAt?: string;
    updatedBy?: string;
  },
  tenantId: string,
  tenantSlug: string,
  options?: {
    existingJob?: ReactiveBreakdownJob;
    teamMembers?: Array<{
      id: string;
      username: string;
      name: string;
      role?: ManagedTeamMember['role'];
      status?: ManagedTeamMember['status'];
    }>;
  }
): ReactiveBreakdownJob {
  const safeTenantId = sanitizeCompanyId(tenantId);
  const safeSlug = normalizePortalSlug(tenantSlug) || 'estates-portal';
  const nowIso = new Date().toISOString();
  const createdIso =
    options?.existingJob?.createdAt ||
    callout.createdAt ||
    callout.calloutDateTime ||
    callout.updatedAt ||
    nowIso;
  const updatedIso = callout.updatedAt || callout.calloutDateTime || nowIso;

  const activeMembers: ReactiveAssignableMember[] = (options?.teamMembers || [])
    .filter((m) => Boolean(m?.id && m?.name) && m.status !== 'suspended')
    .map((m) => ({
      id: m.id,
      username: m.username,
      name: m.name,
      role: m.role || 'standard',
      status: m.status || 'active',
    }));

  const isInHouse =
    isInHouseCallout({
      assignmentType: callout.assignmentType,
      contractorId: callout.contractorId || '',
      contractorName: callout.contractorName || '',
    }) ||
    Boolean(callout.assignedEngineerId?.trim()) ||
    Boolean(callout.assignedEngineerName?.trim());

  // Only resolve an assigned engineer from listed active company users so external contractor
  // technician names (attendingEngineerName) never leak as phantom in-house engineers.
  let matchedMember: ReactiveAssignableMember | undefined;
  if (activeMembers.length > 0) {
    matchedMember =
      findMatchingActiveTeamMember(
        {
          id: callout.assignedEngineerId || options?.existingJob?.assignedEngineerId,
          username: options?.existingJob?.assignedEngineerUsername,
          name: callout.assignedEngineerName || options?.existingJob?.assignedEngineerName,
        },
        activeMembers
      ) ||
      (callout.attendingEngineerName
        ? findMatchingActiveTeamMember({ name: callout.attendingEngineerName }, activeMembers)
        : undefined);

    if (!matchedMember && isInHouse) {
      matchedMember = pickDeterministicEngineer(
        options?.existingJob?.id || getSyncedReactiveJobIdForCallout(callout.id),
        activeMembers
      );
    }
  }

  const engineerName = matchedMember ? matchedMember.name.trim() : '';

  const status: ReactiveBreakdownJob['status'] =
    callout.status === 'closed' || callout.isResolved
      ? 'completed'
      : callout.status === 'ongoing' || callout.contractorAttended
      ? 'ongoing'
      : 'reported';

  const urgency: ReactiveJobUrgency =
    callout.priority === 'Emergency' || callout.priority === 'Urgent' || callout.priority === 'Routine'
      ? callout.priority
      : 'Routine';

  const description = (callout.defectDescription || callout.assetDescription || 'Reactive breakdown job')
    .trim()
    .slice(0, 2000);
  const safeDescription = description.length >= 3 ? description : 'Reactive breakdown job';

  const existingNotes = options?.existingJob?.notes || [];
  let notes = existingNotes;
  if (notes.length === 0) {
    const initialNoteText = engineerName
      ? `Logged via Callout ${callout.referenceNumber} and assigned to ${engineerName}.`
      : `Logged via Callout ${callout.referenceNumber}.`;
    notes = [
      buildNote(
        engineerName ? 'assigned' : 'note',
        initialNoteText,
        callout.loggedBy || callout.updatedBy || 'Estates Team',
        undefined,
        createdIso
      ),
    ];
  }

  const prevStatus = options?.existingJob?.status;
  if (status === 'ongoing' && prevStatus !== 'ongoing') {
    notes = appendBoundedNotes(
      notes,
      buildNote(
        'started',
        `Marked in progress (${callout.referenceNumber}).`,
        callout.updatedBy || engineerName || 'Estates Team',
        undefined,
        updatedIso
      )
    );
  } else if (status === 'completed' && prevStatus !== 'completed') {
    notes = appendBoundedNotes(
      notes,
      buildNote(
        'completed',
        callout.resolutionNotes?.trim() || `Resolved and closed (${callout.referenceNumber}).`,
        callout.updatedBy || engineerName || 'Estates Team',
        undefined,
        callout.resolvedDateTime || updatedIso
      )
    );
  }

  const finalSeconds =
    status === 'completed' && options?.existingJob
      ? computeElapsedWorkSeconds(options.existingJob, Date.now())
      : options?.existingJob?.accumulatedWorkSeconds ?? 0;

  return stripUndefined({
    id: options?.existingJob?.id || getSyncedReactiveJobIdForCallout(callout.id),
    referenceNumber: (callout.referenceNumber || `BRK-${callout.id.slice(-4)}`).trim().slice(0, 32),
    tenantId: safeTenantId,
    tenantSlug: safeSlug,
    source: 'manual' as const,
    site: (callout.building || 'General Campus').trim().slice(0, 128) || 'General Campus',
    location: (callout.location || callout.assetDescription || 'General Area').trim().slice(0, 256) || 'General Area',
    assetId: callout.assetId ? sanitizeDocId(callout.assetId) : options?.existingJob?.assetId,
    assetCode: callout.assetCode ? callout.assetCode.trim().slice(0, 64) : options?.existingJob?.assetCode,
    assetDescription: callout.assetDescription
      ? callout.assetDescription.trim().slice(0, 300)
      : options?.existingJob?.assetDescription,
    category: options?.existingJob?.category || mapTradeToFaultCategory(callout.tradeCategory),
    urgency,
    description: safeDescription,
    reporterName: (callout.loggedBy || options?.existingJob?.reporterName || '').trim().slice(0, 120) || undefined,
    status,
    assignedEngineerId: matchedMember ? matchedMember.id : undefined,
    assignedEngineerUsername: matchedMember
      ? matchedMember.username.trim().toLowerCase().slice(0, 64)
      : undefined,
    assignedEngineerName: engineerName ? engineerName.slice(0, 128) : undefined,
    assignedAt: engineerName ? options?.existingJob?.assignedAt || createdIso : undefined,
    assignedBy: engineerName
      ? options?.existingJob?.assignedBy || (callout.loggedBy || 'Estates Team').trim().slice(0, 128)
      : undefined,
    isPaused: status === 'ongoing' ? Boolean(options?.existingJob?.isPaused) : false,
    pauseReason: status === 'ongoing' ? options?.existingJob?.pauseReason : undefined,
    accumulatedWorkSeconds: finalSeconds,
    activeTimerStartedAt:
      status === 'ongoing' && !options?.existingJob?.isPaused
        ? options?.existingJob?.activeTimerStartedAt || callout.attendedDateTime || updatedIso
        : undefined,
    startedAt:
      status === 'ongoing' || status === 'completed'
        ? options?.existingJob?.startedAt || callout.attendedDateTime || updatedIso
        : undefined,
    pausedAt: status === 'ongoing' && options?.existingJob?.isPaused ? options?.existingJob?.pausedAt : undefined,
    completedAt: status === 'completed' ? callout.resolvedDateTime || options?.existingJob?.completedAt || updatedIso : undefined,
    completionSummary:
      status === 'completed'
        ? (callout.resolutionNotes || options?.existingJob?.completionSummary || 'Resolved and closed.').trim().slice(0, 1500)
        : undefined,
    escalatedCalloutId: callout.id.trim().slice(0, 128),
    notes,
    createdAt: createdIso,
    updatedAt: updatedIso,
    updatedBy: (callout.updatedBy || callout.loggedBy || engineerName || 'Estates Team').trim().slice(0, 128),
  }) as ReactiveBreakdownJob;
}

export async function upsertReactiveJobFromCallout(
  job: ReactiveBreakdownJob,
  options?: { syncToCloud?: boolean }
): Promise<ReactiveBreakdownJob> {
  let clean = sanitizeReactiveJobForFirestore(job);
  upsertLocalReactiveJob(clean.tenantId, clean);

  if (options?.syncToCloud !== false) {
    const docRef = doc(db, 'tenants', clean.tenantId, 'reactive_jobs', clean.id);
    try {
      try {
        const existingSnap = await getDoc(docRef);
        if (existingSnap.exists()) {
          const existingData = existingSnap.data() as Partial<ReactiveBreakdownJob>;
          const preservedCreatedAt =
            typeof existingData.createdAt === 'string' && existingData.createdAt.trim()
              ? existingData.createdAt.trim().slice(0, 64)
              : clean.createdAt;
          if (preservedCreatedAt !== clean.createdAt) {
            clean = sanitizeReactiveJobForFirestore({
              ...clean,
              createdAt: preservedCreatedAt,
            });
            upsertLocalReactiveJob(clean.tenantId, clean);
          }
        }
      } catch {
        // Proceed with write
      }
      await setDoc(docRef, clean);
    } catch (err) {
      if (!isFirestoreQuotaError(err)) {
        console.warn('[ReactiveJobs] Cloud callout-sync deferred (saved locally):', err);
      }
    }
  }

  return clean;
}

export interface PublicTicketStatusSummary {
  referenceNumber: string;
  status: ReactiveBreakdownJob['status'];
  isAssigned: boolean;
  isPaused?: boolean;
  site: string;
  location: string;
  category: PublicFaultCategory;
  description: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  completionSummary?: string;
  clientUpdates: ReactiveClientUpdate[];
}

/**
 * Look up a safe, client-facing status summary by referenceNumber (zero internal notes or costs).
 */
export function findPublicTicketStatusLocally(
  tenantId: string,
  referenceNumber: string
): PublicTicketStatusSummary | null {
  const safeTenantId = sanitizeCompanyId(tenantId);
  const needle = referenceNumber.trim().toUpperCase();
  if (!needle) return null;
  const jobs = loadLocalReactiveJobs(safeTenantId);
  const match = jobs.find((j) => j.referenceNumber.toUpperCase() === needle);
  if (!match) return null;
  return {
    referenceNumber: match.referenceNumber,
    status: match.status,
    isAssigned: Boolean(match.assignedEngineerId || match.assignedEngineerName),
    isPaused: Boolean(match.isPaused),
    site: match.site,
    location: match.location,
    category: match.category,
    description: match.description,
    createdAt: match.createdAt,
    updatedAt: match.updatedAt,
    completedAt: match.completedAt,
    completionSummary: match.completionSummary,
    clientUpdates: Array.isArray(match.clientUpdates) ? match.clientUpdates : [],
  };
}

