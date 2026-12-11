/**
 * Automatic zero-data-loss migration of legacy Goodenough College localStorage keys
 * and cached company names to JAM College keys before React mounts.
 */

const LEGACY_STORAGE_MIGRATION_DONE_KEY = 'jam_college_local_storage_migrated_v2';
const LEGACY_BRAND_TEST = /goodenough\s+college|william\s+goodenough\s+house|@goodenough\.ac\.uk/i;

const OBSOLETE_LEGACY_KEYS = new Set([
  'goodenough_college_ppm_matrix_v1',
  'goodenough_db_snapshots_v1',
  'goodenough_cafm_callouts_v1',
  'goodenough_cafm_callouts_v2',
]);

function sanitizeLegacyBrandStrings(raw: string): string {
  return raw
    .replace(/goodenough\s+college/gi, 'JAM College')
    .replace(/william\s+goodenough\s+house/gi, 'JAM College House')
    .replace(/@goodenough\.ac\.uk/gi, '@jamcollege.ac.uk');
}

function mapLegacyKeyToJamCollegeKey(key: string): string {
  if (key === 'gc_cafm_theme_mode') {
    return 'jam_college_theme_mode';
  }
  // Preserve company-scoped prefix (e.g. estates_cafm_<id>__goodenough_...) while renaming the inner key
  return key
    .replace(/goodenough_college_/gi, 'jam_college_')
    .replace(/goodenough_cafm_/gi, 'jam_college_cafm_')
    .replace(/goodenough_/gi, 'jam_college_');
}

export function migrateLegacyLocalStorageToJamCollege(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }

  try {
    // 1. Remove obsolete legacy cache keys first so they are not copied forward
    for (const obsoleteKey of OBSOLETE_LEGACY_KEYS) {
      localStorage.removeItem(obsoleteKey);
    }

    const allKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k) allKeys.push(k);
    }

    // 2. Migrate any key containing legacy "goodenough_" or "gc_cafm_theme_mode"
    for (const oldKey of allKeys) {
      const isLegacyKey =
        oldKey === 'gc_cafm_theme_mode' || /goodenough_/i.test(oldKey);
      if (!isLegacyKey) continue;

      const newKey = mapLegacyKeyToJamCollegeKey(oldKey);
      if (newKey !== oldKey) {
        const oldVal = localStorage.getItem(oldKey);
        if (oldVal !== null && localStorage.getItem(newKey) === null) {
          localStorage.setItem(newKey, oldVal);
        }
        localStorage.removeItem(oldKey);
      }
    }

    // 3. Sanitize cached Super Admin companies, team members, and active user labels
    const keysToSanitize = [
      'estates_cafm_superadmin_companies_cache_v1',
      'jam_college_cafm_team_members_v1',
      'jam_college_cafm_active_user_v1',
    ];
    for (const cacheKey of keysToSanitize) {
      const raw = localStorage.getItem(cacheKey);
      if (raw && LEGACY_BRAND_TEST.test(raw)) {
        localStorage.setItem(cacheKey, sanitizeLegacyBrandStrings(raw));
      }
    }

    localStorage.setItem(LEGACY_STORAGE_MIGRATION_DONE_KEY, 'true');
  } catch {
    // Never block app boot if browser storage is restricted
  }
}
