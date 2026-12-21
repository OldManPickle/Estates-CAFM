import { PersonalJob } from '../types';
import { getActiveCompanyId, scopedStorageKey } from './companyContext';

const STORAGE_KEY_PREFIX = 'jam_college_cafm_personal_jobs_v1_';
const EXAMPLES_SEEDED_KEY_PREFIX = 'estates_cafm_personal_jobs_examples_seeded_v1_';

function getStorageKey(uid: string, companyId?: string): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_');
  return scopedStorageKey(`${STORAGE_KEY_PREFIX}${safeUid}`, companyId);
}

function getExamplesSeededKey(uid: string, companyId?: string): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_');
  return scopedStorageKey(`${EXAMPLES_SEEDED_KEY_PREFIX}${safeUid}`, companyId);
}

export function hasSeededPersonalJobExamples(uid?: string | null, companyId?: string): boolean {
  if (!uid || typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(getExamplesSeededKey(uid, companyId)) === 'true';
  } catch {
    return false;
  }
}

export function markPersonalJobExamplesSeeded(uid?: string | null, companyId?: string): void {
  if (!uid || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getExamplesSeededKey(uid, companyId), 'true');
  } catch {
    // Ignore storage write errors
  }
}

export function sortPersonalJobs(jobs: PersonalJob[]): PersonalJob[] {
  const priorityOrder: Record<PersonalJob['priority'], number> = {
    Urgent: 0,
    High: 1,
    Medium: 2,
    Low: 3,
  };

  return [...jobs].sort((a, b) => {
    // Completed jobs sorted by most recently completed/updated
    if (a.stage === 'completed' && b.stage === 'completed') {
      return Date.parse(b.completedAt || b.updatedAt || b.createdAt) - Date.parse(a.completedAt || a.updatedAt || a.createdAt);
    }

    // Due date earliest first if present
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;

    // Then priority severity
    const pDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (pDiff !== 0) return pDiff;

    // Finally most recently updated
    return Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt);
  });
}

const ASSIGNED_STORAGE_KEY_PREFIX = 'jam_college_cafm_assigned_personal_jobs_v1_';

function getAssignedStorageKey(managerUid: string, companyId?: string): string {
  const safeUid = managerUid.replace(/[^a-zA-Z0-9_-]/g, '_');
  return scopedStorageKey(`${ASSIGNED_STORAGE_KEY_PREFIX}${safeUid}`, companyId);
}

export function isPersonalJobOwnedBy(
  job: PersonalJob | null | undefined,
  uid: string,
  memberId?: string | null
): boolean {
  if (!job || typeof job !== 'object') return false;
  if (job.ownerUid === uid) return true;
  if (memberId && job.ownerMemberId && job.ownerMemberId === memberId) return true;
  return false;
}

export function loadPersonalJobsForUser(
  uid?: string | null,
  companyId?: string,
  memberId?: string | null
): PersonalJob[] {
  if (!uid || typeof localStorage === 'undefined') return [];
  const cid = companyId || getActiveCompanyId();
  try {
    const raw = localStorage.getItem(getStorageKey(uid, cid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortPersonalJobs(
      parsed.filter((item): item is PersonalJob => isPersonalJobOwnedBy(item, uid, memberId))
    );
  } catch {
    return [];
  }
}

export function savePersonalJobsForUser(
  uid: string | null | undefined,
  jobs: PersonalJob[],
  companyId?: string,
  memberId?: string | null
): void {
  if (!uid || typeof localStorage === 'undefined') return;
  const cid = companyId || getActiveCompanyId();
  try {
    const scoped = jobs.filter((job) => isPersonalJobOwnedBy(job, uid, memberId));
    localStorage.setItem(getStorageKey(uid, cid), JSON.stringify(scoped));
  } catch (err) {
    console.warn('Could not save personal jobs to local storage:', err);
  }
}

export function upsertPersonalJobForUserStorage(
  targetUid: string | null | undefined,
  job: PersonalJob,
  companyId?: string,
  targetMemberId?: string | null
): void {
  if (!targetUid || typeof localStorage === 'undefined') return;
  const cid = companyId || getActiveCompanyId();
  const existing = loadPersonalJobsForUser(targetUid, cid, targetMemberId);
  const exists = existing.some((item) => item.id === job.id);
  const updated = exists
    ? existing.map((item) => (item.id === job.id ? job : item))
    : [job, ...existing];
  savePersonalJobsForUser(targetUid, sortPersonalJobs(updated), cid, targetMemberId);
}

export function removePersonalJobFromUserStorage(
  targetUid: string | null | undefined,
  jobId: string,
  companyId?: string,
  targetMemberId?: string | null
): void {
  if (!targetUid || typeof localStorage === 'undefined') return;
  const cid = companyId || getActiveCompanyId();
  const existing = loadPersonalJobsForUser(targetUid, cid, targetMemberId);
  const filtered = existing.filter((item) => item.id !== jobId);
  savePersonalJobsForUser(targetUid, filtered, cid, targetMemberId);
}

export function loadAssignedPersonalJobsByManager(
  managerUid?: string | null,
  companyId?: string
): PersonalJob[] {
  if (!managerUid || typeof localStorage === 'undefined') return [];
  const cid = companyId || getActiveCompanyId();
  try {
    const raw = localStorage.getItem(getAssignedStorageKey(managerUid, cid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortPersonalJobs(
      parsed.filter(
        (item): item is PersonalJob =>
          Boolean(item && typeof item === 'object' && item.assignedByUid === managerUid)
      )
    );
  } catch {
    return [];
  }
}

export function saveAssignedPersonalJobsByManager(
  managerUid: string | null | undefined,
  jobs: PersonalJob[],
  companyId?: string
): void {
  if (!managerUid || typeof localStorage === 'undefined') return;
  const cid = companyId || getActiveCompanyId();
  try {
    const scoped = jobs.filter((job) => job.assignedByUid === managerUid);
    localStorage.setItem(getAssignedStorageKey(managerUid, cid), JSON.stringify(scoped));
  } catch (err) {
    console.warn('Could not save manager-assigned personal jobs to local storage:', err);
  }
}

export function clearPersonalJobsStorageForUser(uid?: string | null, companyId?: string): void {
  if (!uid || typeof localStorage === 'undefined') return;
  const cid = companyId || getActiveCompanyId();
  try {
    localStorage.removeItem(getStorageKey(uid, cid));
  } catch {
    // Ignore storage cleanup errors
  }
}
