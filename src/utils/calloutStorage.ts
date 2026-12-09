import { CalloutRecord } from '../types';
import { INITIAL_GOODENOUGH_CALLOUTS } from '../data/defaultCallouts';

const CALLOUTS_STORAGE_KEY = 'goodenough_cafm_callouts_v3';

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

export function loadCalloutsFromStorage(): CalloutRecord[] {
  try {
    const raw = localStorage.getItem(CALLOUTS_STORAGE_KEY);
    if (!raw) {
      // Check legacy v2 / v1 keys
      const legacyRaw = localStorage.getItem('goodenough_cafm_callouts_v2') || localStorage.getItem('goodenough_cafm_callouts_v1');
      if (legacyRaw) {
        try {
          const legacyParsed = JSON.parse(legacyRaw);
          if (Array.isArray(legacyParsed) && legacyParsed.length >= 75) {
            const { migrated } = migrateCalloutDatesAwayFromNovDec(legacyParsed);
            saveCalloutsToStorage(migrated);
            return migrated;
          }
        } catch {
          // ignore error
        }
      }
      saveCalloutsToStorage(INITIAL_GOODENOUGH_CALLOUTS);
      return INITIAL_GOODENOUGH_CALLOUTS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length >= 75) {
      const { migrated, hasChanges } = migrateCalloutDatesAwayFromNovDec(parsed);
      if (hasChanges) {
        saveCalloutsToStorage(migrated);
      }
      return migrated;
    }
    // If fewer than 75 records, re-seed with full 75 records
    saveCalloutsToStorage(INITIAL_GOODENOUGH_CALLOUTS);
    return INITIAL_GOODENOUGH_CALLOUTS;
  } catch (err) {
    console.error('Failed to load callouts from storage:', err);
    return INITIAL_GOODENOUGH_CALLOUTS;
  }
}

export function saveCalloutsToStorage(callouts: CalloutRecord[]): void {
  try {
    localStorage.setItem(CALLOUTS_STORAGE_KEY, JSON.stringify(callouts));
  } catch (err) {
    console.error('Failed to save callouts to storage:', err);
  }
}

export function clearCalloutsStorage(): void {
  try {
    localStorage.removeItem(CALLOUTS_STORAGE_KEY);
    localStorage.removeItem('goodenough_cafm_callouts_v1');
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
