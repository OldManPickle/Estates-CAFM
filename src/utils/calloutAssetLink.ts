import { AssetItem, CalloutRecord } from '../types';

export interface CalloutAssetCandidate {
  id?: string;
  referenceNumber?: string;
  assetId?: string;
  assetCode?: string;
  assetDescription?: string;
  building?: string;
  location?: string;
  assetSystem?: string;
  tradeCategory?: string;
  contractorName?: string;
  defectDescription?: string;
}

export interface AssetLookupIndex {
  byId: Map<string, AssetItem>;
  byIdLower: Map<string, AssetItem>;
  byCode: Map<string, AssetItem>;
  byCodeAlnum: Map<string, AssetItem>;
  byDescription: Map<string, AssetItem[]>;
  physicalAssets: AssetItem[];
  allAssets: AssetItem[];
}

export function normalizeAssetCode(code?: string): string {
  return (code || '').trim().toLowerCase();
}

export function normalizeAssetCodeAlnum(code?: string): string {
  return (code || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Legacy JAM College default callout IDs/codes that previously pointed to
 * non-existent placeholder IDs instead of real assets in INITIAL_GOODENOUGH_ASSETS.
 */
const LEGACY_JAM_ASSET_ALIASES: Record<string, { id: string; code: string }> = {
  'lift-lh-01': { id: 'LIFT-WGH-01', code: 'GC-WGH-LIFT-01' },
  'gc-lh-lift-01': { id: 'LIFT-WGH-01', code: 'GC-WGH-LIFT-01' },
  'fire-lh-01': { id: 'FA-MAIN-LH', code: 'GC-LH-FA-PANEL' },
  'gc-lh-fire-01': { id: 'FA-MAIN-LH', code: 'GC-LH-FA-PANEL' },
  'kit-lh-01': { id: 'GAS-INTER-KIT', code: 'GC-LH-KIT-GAS01' },
  'gc-lh-oven-01': { id: 'GAS-INTER-KIT', code: 'GC-LH-KIT-GAS01' },
  'elec-lh-01': { id: 'EICR-EST-5YR', code: 'GC-LH-EICR-MAIN' },
  'gc-lh-swbd-01': { id: 'EICR-EST-5YR', code: 'GC-LH-EICR-MAIN' },
  'chil-wgh-01': { id: 'CHILL-LH-01', code: 'GC-LH-CHILL-01' },
  'gc-wgh-chil-01': { id: 'CHILL-LH-01', code: 'GC-LH-CHILL-01' },
  'pump-sump-01': { id: 'SEW-PUMP-LH', code: 'GC-LH-SEW-01' },
  'gc-lh-sump-01': { id: 'SEW-PUMP-LH', code: 'GC-LH-SEW-01' },
  'pump-wgh-01': { id: 'PUMP-CW-WGH', code: 'GC-WGH-PUMP-CW01' },
  'gc-wgh-boost-01': { id: 'PUMP-CW-WGH', code: 'GC-WGH-PUMP-CW01' },
  'damp-lh-04': { id: 'FDAMP-LH-GRP', code: 'GC-LH-FDAMP-04' },
  'gc-lh-damp-04': { id: 'FDAMP-LH-GRP', code: 'GC-LH-FDAMP-04' },
  'ahu-lh-02': { id: 'AHU-GH-01', code: 'GC-LH-AHU-GH01' },
  'gc-lh-ahu-02': { id: 'AHU-GH-01', code: 'GC-LH-AHU-GH01' },
};

const EQUIPMENT_KEYWORD_GROUPS: string[][] = [
  ['boiler', 'boil', 'heating', 'burner', 'flue', 'condensing'],
  ['lift', 'elevator', 'escalator', 'otis', 'stannah', 'passenger'],
  ['calorifier', 'hot water', 'dhw', 'cylinder', 'sentinel'],
  ['chiller', 'chill', 'chil', 'cooling', 'condenser', 'refrigerant'],
  ['ahu', 'air handling', 'ventilation', 'fan', 'extract', 'supply'],
  ['damper', 'fdamp', 'smoke damper', 'fire damper'],
  ['fire', 'alarm', 'detector', 'sprinkler', 'vesda', 'panel', 'call point'],
  ['kitchen', 'oven', 'catering', 'interlock', 'canopy', 'combi', 'gas'],
  ['eyebolt', 'fall', 'arrest', 'anchor', 'mansafe', 'parapet', 'latchway'],
  ['switchboard', 'swbd', 'generator', 'gen', 'electrical', 'substation', 'lv', 'distribution', 'emergency lighting', 'inverter'],
  ['pump', 'booster', 'sump', 'drainage', 'softener', 'water', 'legionella', 'tmv', 'tank'],
  ['cctv', 'security', 'access', 'nvr', 'camera', 'door'],
  ['dehumidifier', 'chandelier', 'winch', 'bms', 'ups', 'transformer'],
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'unit', 'system', 'main', 'floor',
  'room', 'plant', 'area', 'wing', 'house', 'level', 'asset', 'equipment',
  'commercial', 'general', 'estate', 'building', 'service', 'services',
]);

function extractTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function buildAssetLookupIndex(assets: AssetItem[]): AssetLookupIndex {
  const byId = new Map<string, AssetItem>();
  const byIdLower = new Map<string, AssetItem>();
  const byCode = new Map<string, AssetItem>();
  const byCodeAlnum = new Map<string, AssetItem>();
  const byDescription = new Map<string, AssetItem[]>();

  for (const asset of assets) {
    if (asset.id) {
      byId.set(asset.id, asset);
      byIdLower.set(asset.id.trim().toLowerCase(), asset);
    }
    if (asset.assetCode) {
      const norm = normalizeAssetCode(asset.assetCode);
      if (norm && !byCode.has(norm)) byCode.set(norm, asset);
      const alnum = normalizeAssetCodeAlnum(asset.assetCode);
      if (alnum && !byCodeAlnum.has(alnum)) byCodeAlnum.set(alnum, asset);
    }
    if (asset.assetDescription) {
      const descNorm = asset.assetDescription.trim().toLowerCase();
      const list = byDescription.get(descNorm) || [];
      list.push(asset);
      byDescription.set(descNorm, list);
    }
  }

  const physical = assets.filter((a) => !a.isVirtualParent);
  return {
    byId,
    byIdLower,
    byCode,
    byCodeAlnum,
    byDescription,
    physicalAssets: physical.length > 0 ? physical : assets,
    allAssets: assets,
  };
}

function scoreAssetCandidate(target: CalloutAssetCandidate, asset: AssetItem): number {
  let score = 0;

  const targetText = [
    target.assetCode,
    target.assetDescription,
    target.assetSystem,
    target.tradeCategory,
    target.defectDescription,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const assetText = [
    asset.assetCode,
    asset.assetDescription,
    asset.assetSystem,
    asset.assetGroup,
    asset.location,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  // Equipment domain keyword matching (strongest semantic signal)
  for (const group of EQUIPMENT_KEYWORD_GROUPS) {
    const targetHit = group.some((kw) => targetText.includes(kw));
    if (!targetHit) continue;
    const assetHit = group.some((kw) => assetText.includes(kw));
    if (assetHit) {
      score += 14;
    }
  }

  // Token overlap between asset descriptions and codes
  const targetTokens = new Set(
    extractTokens(`${target.assetDescription || ''} ${target.assetCode || ''} ${target.tradeCategory || ''}`)
  );
  const assetTokens = new Set(
    extractTokens(`${asset.assetDescription || ''} ${asset.assetCode || ''} ${asset.assetSystem || ''}`)
  );
  let overlap = 0;
  for (const tok of targetTokens) {
    if (assetTokens.has(tok)) overlap++;
  }
  score += Math.min(overlap * 4, 24);

  // Building match
  const tBuilding = (target.building || '').trim().toLowerCase();
  const aBuilding = (asset.building || '').trim().toLowerCase();
  if (tBuilding && aBuilding) {
    if (tBuilding === aBuilding) {
      score += 6;
    } else if (tBuilding.includes(aBuilding) || aBuilding.includes(tBuilding)) {
      score += 3;
    }
  }

  // Location match
  const tLocation = (target.location || '').trim().toLowerCase();
  const aLocation = (asset.location || '').trim().toLowerCase();
  if (tLocation && aLocation && (tLocation === aLocation || tLocation.includes(aLocation) || aLocation.includes(tLocation))) {
    score += 4;
  }

  // Asset system match
  const tSystem = (target.assetSystem || '').trim().toLowerCase();
  const aSystem = (asset.assetSystem || '').trim().toLowerCase();
  if (tSystem && aSystem) {
    if (tSystem === aSystem) {
      score += 7;
    } else {
      const sysTokens = extractTokens(tSystem);
      if (sysTokens.some((tok) => aSystem.includes(tok))) {
        score += 4;
      }
    }
  }

  // Contractor match
  const tContractor = (target.contractorName || '').trim().toLowerCase();
  const aContractor = (asset.assignedTo || '').trim().toLowerCase();
  if (tContractor && aContractor && (tContractor.includes(aContractor) || aContractor.includes(tContractor))) {
    score += 6;
  }

  return score;
}

/**
 * Resolves the linked AssetItem for a callout (or QR report) within a company's asset register.
 * Uses exact ID/code matching first, then normalized codes, legacy aliases, semantic matching,
 * and (by default) a deterministic fallback so every callout in any company with assets stays linked.
 */
export function findAssetForCallout(
  target: CalloutAssetCandidate,
  assetsOrIndex: AssetItem[] | AssetLookupIndex,
  options?: { allowFallback?: boolean }
): AssetItem | null {
  const index = Array.isArray(assetsOrIndex)
    ? buildAssetLookupIndex(assetsOrIndex)
    : assetsOrIndex;

  if (index.allAssets.length === 0) return null;

  const allowFallback = options?.allowFallback !== false;
  const rawId = (target.assetId || '').trim();
  const idLower = rawId.toLowerCase();
  const codeNorm = normalizeAssetCode(target.assetCode);
  const codeAlnum = normalizeAssetCodeAlnum(target.assetCode);
  const descLower = (target.assetDescription || '').trim().toLowerCase();

  // Special correction for legacy JAM College template #3 (Calorifier defect tagged with EYE-WGH-002)
  if (
    (idLower === 'eye-wgh-002' || codeNorm === 'gc-wgh-eye-002') &&
    descLower.includes('calorifier')
  ) {
    const calAsset = index.byId.get('CAL-WGH-01') || index.byCode.get('gc-wgh-cal-01');
    if (calAsset) return calAsset;
  }

  // Tier 1: Exact assetId match
  if (rawId) {
    const exactId = index.byId.get(rawId) || index.byIdLower.get(idLower);
    if (exactId) return exactId;
  }

  // Tier 2: Exact normalized assetCode match
  if (codeNorm) {
    const exactCode = index.byCode.get(codeNorm);
    if (exactCode) return exactCode;
  }

  // Tier 3: Punctuation-insensitive assetCode match
  if (codeAlnum) {
    const alnumCode = index.byCodeAlnum.get(codeAlnum);
    if (alnumCode) return alnumCode;
  }

  // Tier 4: Legacy JAM College default callout alias resolution
  const alias = LEGACY_JAM_ASSET_ALIASES[idLower] || LEGACY_JAM_ASSET_ALIASES[codeNorm];
  if (alias) {
    const aliasAsset =
      index.byId.get(alias.id) ||
      index.byCode.get(alias.code.toLowerCase());
    if (aliasAsset) return aliasAsset;
  }

  // Tier 5: Exact assetDescription match (preferring same building)
  if (descLower && index.byDescription.has(descLower)) {
    const matches = index.byDescription.get(descLower)!;
    const tBuilding = (target.building || '').trim().toLowerCase();
    const sameBuilding = tBuilding
      ? matches.find((a) => (a.building || '').trim().toLowerCase() === tBuilding)
      : undefined;
    return sameBuilding || matches[0];
  }

  // Tier 6: Semantic scoring across the company's physical assets
  let bestAsset: AssetItem | null = null;
  let bestScore = 0;
  for (const candidate of index.physicalAssets) {
    const s = scoreAssetCandidate(target, candidate);
    if (s > bestScore) {
      bestScore = s;
      bestAsset = candidate;
    }
  }

  if (bestAsset && bestScore >= 6) {
    return bestAsset;
  }

  if (!allowFallback) {
    return bestAsset && bestScore >= 4 ? bestAsset : null;
  }

  // Tier 7: Deterministic fallback within same building or company register
  const seedKey =
    target.assetCode ||
    target.assetId ||
    target.assetDescription ||
    target.referenceNumber ||
    target.id ||
    'asset';
  const hash = stableHash(seedKey);

  const tBuilding = (target.building || '').trim().toLowerCase();
  if (tBuilding) {
    const buildingAssets = index.physicalAssets.filter(
      (a) => (a.building || '').trim().toLowerCase() === tBuilding
    );
    if (buildingAssets.length > 0) {
      return buildingAssets[hash % buildingAssets.length];
    }
  }

  return index.physicalAssets[hash % index.physicalAssets.length];
}

/**
 * Reconciles a company's callout list against its active asset register so every callout
 * carries a valid assetId and assetCode pointing to a real asset in that company.
 * Preserves exact object references when already linked and up to date.
 */
export function reconcileCalloutsWithAssets(
  callouts: CalloutRecord[],
  assets: AssetItem[]
): CalloutRecord[] {
  if (!callouts || callouts.length === 0 || !assets || assets.length === 0) {
    return callouts;
  }

  const index = buildAssetLookupIndex(assets);
  let anyChanged = false;

  const reconciled = callouts.map((callout) => {
    const matched = findAssetForCallout(callout, index, { allowFallback: true });
    if (!matched) return callout;

    const alreadyStrictlyLinked =
      callout.assetId === matched.id &&
      callout.assetCode === matched.assetCode &&
      Boolean(callout.assetDescription);

    if (alreadyStrictlyLinked) {
      return callout;
    }

    anyChanged = true;
    return {
      ...callout,
      assetId: matched.id,
      assetCode: matched.assetCode,
      assetDescription: matched.assetDescription || callout.assetDescription,
      building: matched.building || callout.building,
      location: matched.location || callout.location,
      assetSystem: matched.assetSystem || callout.assetSystem,
    };
  });

  return anyChanged ? reconciled : callouts;
}

/**
 * Returns all callouts connected to a specific asset, sorted newest-first.
 * Works consistently across Asset Table, Asset Card (Passport), and Asset Maintenance History.
 */
export function getCalloutsForAsset(
  asset: Pick<AssetItem, 'id' | 'assetCode'>,
  callouts: CalloutRecord[],
  allAssets?: AssetItem[]
): CalloutRecord[] {
  if (!callouts || callouts.length === 0) return [];

  const targetId = (asset.id || '').trim();
  const targetIdLower = targetId.toLowerCase();
  const targetCodeNorm = normalizeAssetCode(asset.assetCode);
  const targetCodeAlnum = normalizeAssetCodeAlnum(asset.assetCode);
  const index = allAssets && allAssets.length > 0 ? buildAssetLookupIndex(allAssets) : null;

  return callouts
    .filter((c) => {
      if (targetId && c.assetId) {
        if (c.assetId === targetId || c.assetId.trim().toLowerCase() === targetIdLower) {
          return true;
        }
      }
      if (targetCodeNorm && c.assetCode) {
        const cNorm = normalizeAssetCode(c.assetCode);
        if (cNorm === targetCodeNorm) return true;
        if (targetCodeAlnum && normalizeAssetCodeAlnum(c.assetCode) === targetCodeAlnum) {
          return true;
        }
      }
      if (index) {
        const resolved = findAssetForCallout(c, index, { allowFallback: true });
        if (resolved && resolved.id === targetId) {
          return true;
        }
      }
      return false;
    })
    .sort((a, b) => new Date(b.calloutDateTime).getTime() - new Date(a.calloutDateTime).getTime());
}
