import { CalloutRecord } from '../types';
import { INITIAL_GOODENOUGH_CALLOUTS } from '../data/defaultCallouts';
import { DEFAULT_COMPANY_ID, getActiveCompanyId, scopedStorageKey } from './companyContext';

const CALLOUTS_STORAGE_KEY = 'jam_college_cafm_callouts_v3';

export const IN_HOUSE_CONTRACTOR_ID = 'IN-HOUSE-TEAM';
export const IN_HOUSE_CONTRACTOR_NAME = 'In-House Engineer Team';

export function isInHouseAssigneeText(value?: string | null): boolean {
  if (!value) return false;
  return /\b(in[\s-]?house|internal|estates\s+team|estates\s+direct|direct\s+labour)\b/i.test(value);
}

export function isInHouseCallout(
  callout: Pick<CalloutRecord, 'assignmentType' | 'contractorId' | 'contractorName'>
): boolean {
  return (
    callout.assignmentType === 'in_house' ||
    callout.contractorId === IN_HOUSE_CONTRACTOR_ID ||
    isInHouseAssigneeText(callout.contractorName)
  );
}

/**
 * Ensures zero callouts fall into November (month 10) or December (month 11) of 2026,
 * deterministically reallocating them to months 0..9 (January to October).
 */
export function migrateCalloutDatesAwayFromNovDec(callouts: CalloutRecord[]): { migrated: CalloutRecord[]; hasChanges: boolean } {
  let hasChanges = false;
  const migrated = callouts.map((c, idx) => {
    try {
      const d = new Date(c.calloutDateTime);
      if (d.getFullYear() === 2026 && (d.getMonth() === 10 || d.getMonth() === 11)) {
        hasChanges = true;
        // Map to random/distributed month between 0 and 9 (Jan - Oct)
        const newMonth = (idx * 3 + 2) % 10;
        const newDay = Math.min(28, d.getDate() || (idx % 24 + 1));
        const newDate = new Date(Date.UTC(2026, newMonth, newDay, d.getUTCHours() || 9, d.getUTCMinutes() || 30));
        
        let newAttended = c.attendedDateTime;
        if (newAttended) {
          const attD = new Date(newDate.getTime() + 2 * 3600000);
          newAttended = attD.toISOString();
        }
        let newResolved = c.resolvedDateTime;
        if (newResolved) {
          const resD = new Date(newDate.getTime() + 5 * 3600000);
          newResolved = resD.toISOString();
        }

        return {
          ...c,
          calloutDateTime: newDate.toISOString(),
          attendedDateTime: newAttended,
          resolvedDateTime: newResolved,
          updatedAt: newResolved || newDate.toISOString(),
        };
      }
    } catch {
      // Keep record intact if invalid date
    }
    return c;
  });

  return { migrated, hasChanges };
}

export function loadCalloutsFromStorage(companyId?: string): CalloutRecord[] {
  const cid = companyId || getActiveCompanyId();
  const key = scopedStorageKey(CALLOUTS_STORAGE_KEY, cid);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      if (cid !== DEFAULT_COMPANY_ID) {
        return [];
      }
      // Check legacy v2 / v1 keys for primary company only
      const legacyRaw = localStorage.getItem('jam_college_cafm_callouts_v2') || localStorage.getItem('jam_college_cafm_callouts_v1');
      if (legacyRaw) {
        try {
          const legacyParsed = JSON.parse(legacyRaw);
          if (Array.isArray(legacyParsed) && legacyParsed.length >= 75) {
            const { migrated } = migrateCalloutDatesAwayFromNovDec(legacyParsed);
            saveCalloutsToStorage(migrated, cid);
            return migrated;
          }
        } catch {
          // ignore error
        }
      }
      saveCalloutsToStorage(INITIAL_GOODENOUGH_CALLOUTS, cid);
      return INITIAL_GOODENOUGH_CALLOUTS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      if (cid !== DEFAULT_COMPANY_ID) {
        return parsed;
      }
      if (parsed.length >= 75) {
        const { migrated, hasChanges } = migrateCalloutDatesAwayFromNovDec(parsed);
        if (hasChanges) {
          saveCalloutsToStorage(migrated, cid);
        }
        return migrated;
      }
      // Primary company fallback if fewer than 75 legacy records
      saveCalloutsToStorage(INITIAL_GOODENOUGH_CALLOUTS, cid);
      return INITIAL_GOODENOUGH_CALLOUTS;
    }
    return cid === DEFAULT_COMPANY_ID ? INITIAL_GOODENOUGH_CALLOUTS : [];
  } catch (err) {
    console.error('Failed to load callouts from storage:', err);
    return cid === DEFAULT_COMPANY_ID ? INITIAL_GOODENOUGH_CALLOUTS : [];
  }
}

export function saveCalloutsToStorage(callouts: CalloutRecord[], companyId?: string): void {
  if (typeof localStorage === 'undefined') return;
  const key = scopedStorageKey(CALLOUTS_STORAGE_KEY, companyId);
  try {
    localStorage.setItem(key, JSON.stringify(callouts));
  } catch {
    try {
      localStorage.removeItem('jam_college_ppm_matrix_v1');
      localStorage.removeItem('jam_college_db_snapshots_v1');
      localStorage.removeItem('jam_college_live_demo_showcase_v1');
      localStorage.setItem(key, JSON.stringify(callouts));
    } catch {
      try {
        localStorage.setItem(key, JSON.stringify(callouts.slice(0, 150)));
      } catch {
        // Keep in-memory and Firestore state intact when browser storage quota is exhausted
      }
    }
  }
}

export function clearCalloutsStorage(companyId?: string): void {
  const cid = companyId || getActiveCompanyId();
  const key = scopedStorageKey(CALLOUTS_STORAGE_KEY, cid);
  try {
    localStorage.removeItem(key);
    if (cid === DEFAULT_COMPANY_ID) {
      localStorage.removeItem('jam_college_cafm_callouts_v1');
    }
  } catch (err) {
    console.error('Failed to clear callouts storage:', err);
  }
}

export function generateNextCalloutReference(existingCallouts: CalloutRecord[]): string {
  const currentYear = new Date().getFullYear();
  const prefix = `CAL-${currentYear}-`;
  
  let maxSeq = 0;
  existingCallouts.forEach((c) => {
    if (c.referenceNumber && c.referenceNumber.startsWith(prefix)) {
      const numPart = parseInt(c.referenceNumber.replace(prefix, ''), 10);
      if (!isNaN(numPart) && numPart > maxSeq) {
        maxSeq = numPart;
      }
    }
  });

  const nextSeq = maxSeq + 1;
  return `${prefix}${nextSeq.toString().padStart(4, '0')}`;
}
