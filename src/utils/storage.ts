import { AssetItem, SummaryStats, ContractorSupplier } from '../types';
import { INITIAL_GOODENOUGH_ASSETS } from '../data/initialAssets';
import { INITIAL_GOODENOUGH_CONTRACTORS } from '../data/initialContractors';
import { toNaturalLanguageSystem } from './assetSystems';
import { inferSFG20Code, getSFG20Code, inferSFG20Frequency } from './sfg20Codes';
import { DEFAULT_COMPANY_ID, getActiveCompanyId, scopedStorageKey } from './companyContext';

const STORAGE_KEY = 'jam_college_asset_ppm_register_v1';
const CONTRACTORS_STORAGE_KEY = 'jam_college_contractors_v1';
const PURGED_SENTINEL_KEY = 'jam_college_system_purged';
const PURGE_IN_PROGRESS_KEY = 'jam_college_purge_in_progress';

// Proactively purge obsolete or heavy matrix caches to guarantee browser storage quota
try {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('jam_college_ppm_matrix_v1');
    localStorage.removeItem('jam_college_db_snapshots_v1');
  }
} catch {
  // ignore
}

export function sanitizeAssignedContractor(raw?: string, companyId?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();

  // In-house estates variants (universal across companies)
  if (
    lower === 'in-house estates' ||
    lower.includes('in-house') ||
    lower.includes('estates mech') ||
    lower.includes('estates electrical') ||
    lower.includes('estates team') ||
    lower.includes('plant room duty')
  ) {
    return 'In-House Estates';
  }

  // Legacy JAM College contractor directory aliases apply strictly to the primary default company
  const cid = companyId || getActiveCompanyId();
  if (cid !== DEFAULT_COMPANY_ID) {
    return trimmed;
  }

  // Known Contractor mappings to match ContractorSupplier entity companyName
  if (lower.includes('gas safe') || lower.includes('premier boilers')) {
    return 'Gas Safe Specialist Services (Premier Boilers)';
  }
  if (lower.includes('daikin') || lower.includes('apex hvac')) {
    return 'Daikin Certified Contractor (Apex HVAC)';
  }
  if (lower.includes('grundfos') || lower.includes('pumps uk')) {
    return 'Grundfos Authorised Partner (Pumps UK)';
  }
  if (
    lower.includes('commercial catering') ||
    lower.includes('hobart') ||
    lower.includes('rational') ||
    lower.includes('catering') ||
    lower.includes('kitchen equipment') ||
    lower.includes('kitchen engineer')
  ) {
    return 'Commercial Catering Specialist (Hobart & Rational Care)';
  }
  if (lower.includes('specialist fall protection')) {
    return 'Specialist Fall Protection Ltd';
  }
  if (lower.includes('otis')) {
    return 'Otis UK Lift Engineers';
  }
  if (lower.includes('stannah')) {
    return 'Stannah Lift Services';
  }
  if (lower.includes('chubb')) {
    return 'Chubb Fire & Security';
  }
  if (lower.includes('aqua legionella')) {
    return 'Aqua Legionella Hygiene Ltd';
  }
  if (lower.includes('fire damper compliance')) {
    return 'Fire Damper Compliance UK';
  }
  if (lower.includes('electrical contractor') || lower.includes('niceic') || lower.includes('city power')) {
    return 'NICEIC Approved Electrical Contractor (City Power Ltd)';
  }
  if (lower.includes('drainage') || lower.includes('metro flow')) {
    return 'Specialist Drainage Services (Metro Flow Ltd)';
  }
  if (lower.includes('pristine clean') || lower.includes('pristine commercial')) {
    return 'Pristine Commercial Cleaning Services';
  }
  if (lower.includes('bloomsbury fabric')) {
    return 'Bloomsbury Fabric & Glazing Repairs';
  }
  if (lower.includes('ecosan') || lower.includes('pest control')) {
    return 'EcoSan Environmental Pest Control';
  }

  return trimmed;
}

const GENERIC_CONTRACTOR_WORDS = new Set([
  'ltd',
  'limited',
  'plc',
  'inc',
  'llp',
  'services',
  'service',
  'solutions',
  'uk',
  'group',
  'contractor',
  'contractors',
  'specialist',
  'specialists',
  'maintenance',
  'estates',
  'team',
]);

function extractContractorAliases(nameLower: string): string[] {
  const aliases: string[] = [];
  const parenMatches = nameLower.match(/\(([^)]+)\)/g);
  if (parenMatches) {
    for (const m of parenMatches) {
      const inner = m.slice(1, -1).trim();
      if (inner.length >= 4 && !GENERIC_CONTRACTOR_WORDS.has(inner)) {
        aliases.push(inner);
      }
    }
  }
  const base = nameLower.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  if (base.length >= 4 && !GENERIC_CONTRACTOR_WORDS.has(base)) {
    aliases.push(base);
  }
  return aliases;
}

/**
 * Unified matcher linking an asset's `assignedTo` value to a registered contractor's `companyName`
 * (or "In-House Estates"). Handles canonical names, legacy abbreviations (e.g. "Daikin Certified Contractor"
 * vs "Daikin Certified Contractor (Apex HVAC)"), and parenthetical aliases (e.g. "Apex HVAC").
 */
export function doesAssetMatchContractor(assetAssignedTo?: string, contractorName?: string): boolean {
  const rawAssigned = (assetAssignedTo || '').trim();
  const rawTarget = (contractorName || '').trim();
  if (!rawAssigned || !rawTarget) return false;

  const assignedLower = rawAssigned.toLowerCase();
  const targetLower = rawTarget.toLowerCase();
  if (assignedLower === 'unassigned' || targetLower === 'unassigned') return false;
  if (assignedLower === targetLower) return true;

  const sanitizedAssigned = sanitizeAssignedContractor(rawAssigned).toLowerCase();
  const sanitizedTarget = sanitizeAssignedContractor(rawTarget).toLowerCase();

  if (targetLower === 'in-house estates') {
    return sanitizedAssigned === 'in-house estates';
  }
  if (assignedLower === 'in-house estates' || sanitizedAssigned === 'in-house estates') {
    return false;
  }

  // Canonical match when at least one side is already the canonical directory name
  if (sanitizedAssigned === targetLower || sanitizedTarget === assignedLower) {
    return true;
  }

  // Catering specialist wildcard (default company legacy dataset only)
  if (getActiveCompanyId() === DEFAULT_COMPANY_ID) {
    const isCateringTarget =
      targetLower.includes('commercial catering') ||
      targetLower.includes('hobart') ||
      targetLower.includes('rational');
    const isCateringAsset =
      assignedLower.includes('commercial catering') ||
      assignedLower.includes('hobart') ||
      assignedLower.includes('rational');
    if (isCateringTarget && isCateringAsset) {
      return true;
    }
  }

  // Substring match (e.g. "Daikin Certified Contractor" inside "Daikin Certified Contractor (Apex HVAC)")
  if (
    assignedLower.length >= 4 &&
    targetLower.length >= 4 &&
    !GENERIC_CONTRACTOR_WORDS.has(assignedLower) &&
    !GENERIC_CONTRACTOR_WORDS.has(targetLower) &&
    (assignedLower.includes(targetLower) || targetLower.includes(assignedLower))
  ) {
    return true;
  }

  // Parenthetical & base name alias matching (e.g. "Apex HVAC" inside "(Apex HVAC)")
  const targetAliases = extractContractorAliases(targetLower);
  const assignedAliases = extractContractorAliases(assignedLower);
  for (const tAlias of targetAliases) {
    for (const aAlias of assignedAliases) {
      if (aAlias === tAlias || aAlias.includes(tAlias) || tAlias.includes(aAlias)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Finds the best matching ContractorSupplier record for an asset's `assignedTo` string,
 * prioritizing exact case-insensitive match before falling back to alias/canonical matching.
 */
export function findMatchingContractor(
  assetAssignedTo: string | undefined,
  contractors: ContractorSupplier[]
): ContractorSupplier | undefined {
  const raw = (assetAssignedTo || '').trim().toLowerCase();
  if (!raw || raw === 'unassigned' || raw === 'in-house estates') return undefined;

  const exact = contractors.find((c) => c.companyName.trim().toLowerCase() === raw);
  if (exact) return exact;

  return contractors.find((c) => doesAssetMatchContractor(assetAssignedTo, c.companyName));
}

/**
 * Sanitizes a document ID so it never contains forward slashes, spaces,
 * or illegal Firestore document path characters, preventing multi-segment path errors.
 */
export function sanitizeDocId(rawId?: string): string {
  if (!rawId || typeof rawId !== 'string') {
    return `AST-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  }
  // Replace slashes, backslashes, spaces, and any non-allowed characters with hyphens
  let cleaned = rawId
    .trim()
    .replace(/[\/\\]+/g, '-')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '');

  if (!cleaned) {
    cleaned = `AST-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  }

  return cleaned.substring(0, 128);
}

export function isSystemPurged(companyId?: string): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      const key = scopedStorageKey(PURGED_SENTINEL_KEY, companyId);
      return localStorage.getItem(key) === 'true';
    }
  } catch {
    // ignore
  }
  return false;
}

export function clearPurgedSentinel(companyId?: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(scopedStorageKey(PURGED_SENTINEL_KEY, companyId));
      localStorage.removeItem(scopedStorageKey(PURGE_IN_PROGRESS_KEY, companyId));
    }
  } catch (err) {
    console.error('Error clearing purge sentinel:', err);
  }
}

export function loadStoredAssets(companyId?: string): AssetItem[] {
  const cid = companyId || getActiveCompanyId();
  const key = scopedStorageKey(STORAGE_KEY, cid);
  try {
    // If user explicitly performed a total database purge, strictly return empty array
    if (isSystemPurged(cid)) {
      return [];
    }

    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) {
          return [];
        }
        const hasUnassigned = parsed.some((a: AssetItem) => {
          const b = (a.building || '').trim().toLowerCase();
          return !b || b === 'unassigned' || b === 'unassigned assets' || b === 'none' || b === 'n/a';
        });

        const assetsToUse =
          cid !== DEFAULT_COMPANY_ID || hasUnassigned
            ? parsed
            : [
                ...parsed,
                ...INITIAL_GOODENOUGH_ASSETS.filter((a) => {
                  const b = (a.building || '').trim().toLowerCase();
                  return !b || b === 'unassigned' || b === 'unassigned assets';
                }),
              ];

        let hasIdMigration = false;
        const normalized = assetsToUse.map((a: AssetItem) => {
          const safeId = sanitizeDocId(a.id);
          if (safeId !== a.id) {
            hasIdMigration = true;
          }
          const sfgCode = a.sfg20Code ? getSFG20Code(a.sfg20Code) : inferSFG20Code(a.assetDescription, a.assetSystem, a.assetGroup);
          const ppmFreq = a.ppmFrequency || inferSFG20Frequency(a.assetDescription, a.assetSystem, a.assetGroup, sfgCode, a.sfg20Tier);
          const bLower = (a.building || '').toLowerCase();
          const lLower = (a.location || '').toLowerCase();
          const dLower = (a.assetDescription || '').toLowerCase();
          const isKitchenEquipment = 
            bLower.includes('kitchen') || 
            lLower.includes('kitchen') || 
            dLower.includes('oven') || 
            dLower.includes('cooker') || 
            dLower.includes('dishwasher') || 
            dLower.includes('hobart') || 
            dLower.includes('rational') ||
            (a.assetSystem || '').toLowerCase().includes('catering');

          let assigned = sanitizeAssignedContractor(a.assignedTo, cid);
          if (cid === DEFAULT_COMPANY_ID && (!assigned || assigned === 'In-House Estates' || assigned === 'Estates Technical Services') && isKitchenEquipment) {
            assigned = 'Commercial Catering Specialist (Hobart & Rational Care)';
          }

          let building = a.building;
          let location = (a.location || '').trim();

          if (cid === DEFAULT_COMPANY_ID) {
            if (
              bLower === 'goodenough college london house kitchen' || 
              bLower === 'lh kitchen' || 
              bLower === 'kitchen' || 
              bLower === 'london house - kitchen' ||
              bLower === 'london house kitchen'
            ) {
              building = 'London House';
              hasIdMigration = true;
              if (!location || location.toLowerCase() === 'general campus' || location.toLowerCase() === 'estate overheads') {
                location = 'London House Kitchen';
              }
            }

            if (location.toLowerCase() === 'estate overheads' || location.toLowerCase() === 'estate overhead') {
              hasIdMigration = true;
              if (building === 'London House' && isKitchenEquipment) {
                location = 'London House Kitchen';
              } else if (building && building !== 'Estate Overheads' && building.toLowerCase() !== 'unassigned') {
                location = `${building} - General`;
              } else {
                location = 'Campus General';
              }
            }
          }

          const { costCentre: _legacyCostCentre, ...restAsset } = a as AssetItem & { costCentre?: string };
          void _legacyCostCentre;
          return {
            ...restAsset,
            id: safeId,
            building,
            location,
            assetSystem: toNaturalLanguageSystem(a.assetSystem),
            sfg20Code: sfgCode,
            ppmFrequency: ppmFreq,
            assignedTo: assigned,
          };
        });

        if (hasIdMigration) {
          saveAssetsToStorage(normalized, cid);
        }

        return normalized;
      }
    }
  } catch (err) {
    console.error('Error reading assets from localStorage:', err);
  }

  // Only the default primary company falls back to the initial legacy dataset
  if (cid === DEFAULT_COMPANY_ID) {
    return INITIAL_GOODENOUGH_ASSETS.map((a) => ({
      ...a,
      id: sanitizeDocId(a.id),
      assignedTo: sanitizeAssignedContractor(a.assignedTo),
    }));
  }

  return [];
}

export function saveAssetsToStorage(assets: AssetItem[], companyId?: string): void {
  const cid = companyId || getActiveCompanyId();
  const key = scopedStorageKey(STORAGE_KEY, cid);
  const purgeInProgressKey = scopedStorageKey(PURGE_IN_PROGRESS_KEY, cid);
  const purgedSentinelKey = scopedStorageKey(PURGED_SENTINEL_KEY, cid);
  try {
    if (assets.length > 0 && typeof localStorage !== 'undefined' && localStorage.getItem(purgeInProgressKey) !== 'true') {
      localStorage.removeItem(purgedSentinelKey);
    }
    localStorage.setItem(key, JSON.stringify(assets));
  } catch (err: unknown) {
    console.warn('First attempt to save assets to localStorage failed, executing quota cleanup:', err);
    try {
      // Purge non-essential caches
      localStorage.removeItem('jam_college_ppm_matrix_v1');
      localStorage.removeItem('jam_college_db_snapshots_v1');
      
      // Retry saving
      localStorage.setItem(key, JSON.stringify(assets));
    } catch (retryErr: unknown) {
      console.warn('Storage quota still tight. Saving streamlined asset register records:', retryErr);
      try {
        const streamlined = assets.map((a) => {
          const { maintenanceNotes, ...rest } = a;
          return {
            ...rest,
            maintenanceNotes: maintenanceNotes ? maintenanceNotes.slice(0, 300) : '',
          };
        });
        localStorage.setItem(key, JSON.stringify(streamlined));
      } catch (finalErr: unknown) {
        console.warn('Unable to persist full assets to browser localStorage due to quota restrictions. In-memory data intact.', finalErr);
      }
    }
  }
}

export function resetAssetsToDefault(companyId?: string): AssetItem[] {
  const cid = companyId || getActiveCompanyId();
  try {
    clearPurgedSentinel(cid);
    localStorage.removeItem(scopedStorageKey(STORAGE_KEY, cid));
  } catch (err) {
    console.error('Error clearing localStorage:', err);
  }
  if (cid !== DEFAULT_COMPANY_ID) {
    return [];
  }
  return INITIAL_GOODENOUGH_ASSETS.map((a) => ({
    ...a,
    id: sanitizeDocId(a.id),
    assignedTo: sanitizeAssignedContractor(a.assignedTo),
  }));
}

export function loadStoredContractors(companyId?: string): ContractorSupplier[] {
  const cid = companyId || getActiveCompanyId();
  const key = scopedStorageKey(CONTRACTORS_STORAGE_KEY, cid);
  try {
    // If user explicitly performed a total database purge, strictly return empty array
    if (isSystemPurged(cid)) {
      return [];
    }

    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) {
          return [];
        }
        let hasContractorMigration = false;
        const normalized = parsed.map((c: ContractorSupplier) => {
          const safeId = sanitizeDocId(c.id);
          if (safeId !== c.id) {
            hasContractorMigration = true;
          }
          return { ...c, id: safeId };
        });
        if (hasContractorMigration) {
          saveContractorsToStorage(normalized, cid);
        }
        return normalized;
      }
    }
  } catch (err) {
    console.error('Error reading contractors from localStorage:', err);
  }
  if (cid === DEFAULT_COMPANY_ID) {
    return INITIAL_GOODENOUGH_CONTRACTORS.map((c) => ({
      ...c,
      id: sanitizeDocId(c.id),
    }));
  }
  return [];
}

export function saveContractorsToStorage(contractors: ContractorSupplier[], companyId?: string): void {
  const cid = companyId || getActiveCompanyId();
  const key = scopedStorageKey(CONTRACTORS_STORAGE_KEY, cid);
  const purgeInProgressKey = scopedStorageKey(PURGE_IN_PROGRESS_KEY, cid);
  const purgedSentinelKey = scopedStorageKey(PURGED_SENTINEL_KEY, cid);
  try {
    if (contractors.length > 0 && typeof localStorage !== 'undefined' && localStorage.getItem(purgeInProgressKey) !== 'true') {
      localStorage.removeItem(purgedSentinelKey);
    }
    localStorage.setItem(key, JSON.stringify(contractors));
  } catch (err: unknown) {
    console.warn('First attempt to save contractors failed, attempting quota cleanup:', err);
    try {
      localStorage.removeItem('jam_college_ppm_matrix_v1');
      localStorage.setItem(key, JSON.stringify(contractors));
    } catch (finalErr: unknown) {
      console.warn('Unable to persist contractors to localStorage due to browser storage quota.', finalErr);
    }
  }
}

export function resetContractorsToDefault(companyId?: string): ContractorSupplier[] {
  const cid = companyId || getActiveCompanyId();
  try {
    clearPurgedSentinel(cid);
    localStorage.removeItem(scopedStorageKey(CONTRACTORS_STORAGE_KEY, cid));
  } catch (err) {
    console.error('Error clearing contractors localStorage:', err);
  }
  return cid === DEFAULT_COMPANY_ID ? INITIAL_GOODENOUGH_CONTRACTORS : [];
}

/**
 * Completely purges local browser storage for the active company: assets, contractors, schedules, and cached snapshots.
 * Sets the purge sentinel flag so empty database state is preserved across browser sessions.
 */
export function purgeSystemStorage(companyId?: string): void {
  const cid = companyId || getActiveCompanyId();
  try {
    localStorage.setItem(scopedStorageKey(PURGED_SENTINEL_KEY, cid), 'true');
    localStorage.setItem(scopedStorageKey(STORAGE_KEY, cid), JSON.stringify([]));
    localStorage.setItem(scopedStorageKey(CONTRACTORS_STORAGE_KEY, cid), JSON.stringify([]));
    localStorage.removeItem(scopedStorageKey('jam_college_ppm_matrix_v1', cid));
    localStorage.removeItem(scopedStorageKey('jam_college_db_snapshots_v1', cid));
    localStorage.removeItem(scopedStorageKey('jam_college_last_auto_snapshot_date_v1', cid));
  } catch (err) {
    console.error('Error during purgeSystemStorage:', err);
  }
}

export function calculateSummaryStats(assets: AssetItem[]): SummaryStats {
  const today = new Date().toISOString().split('T')[0];
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  let physicalCount = 0;
  let parentCount = 0;
  let statutory = 0;
  let mandatory = 0;
  let discretionary = 0;
  let activePPMs = 0;
  let overdue = 0;
  let dueSoon = 0;
  let totalQty = 0;
  let highRisk = 0;

  for (const a of assets) {
    totalQty += a.assetQuantity || 1;

    if (a.isVirtualParent) {
      parentCount++;
    } else {
      physicalCount++;
    }

    if (a.sfg20Tier === 'Statutory') statutory++;
    else if (a.sfg20Tier === 'Mandatory') mandatory++;
    else discretionary++;

    if (a.bsriaRisk === 'Critical' || a.bsriaRisk === 'High') {
      highRisk++;
    }

    if (a.ppmFrequency && a.ppmFrequency !== 'None') {
      activePPMs++;
    }

    if (a.nextDueDate) {
      if (a.nextDueDate < today) {
        overdue++;
      } else if (a.nextDueDate <= in30Days) {
        dueSoon++;
      }
    }
  }

  return {
    totalAssets: assets.length,
    totalPhysicalAssets: physicalCount,
    totalParentCategories: parentCount,
    statutoryAssets: statutory,
    mandatoryAssets: mandatory,
    discretionaryAssets: discretionary,
    activePPMs,
    overduePPMs: overdue,
    dueSoonPPMs: dueSoon,
    totalQuantity: totalQty,
    highRiskCount: highRisk,
  };
}
