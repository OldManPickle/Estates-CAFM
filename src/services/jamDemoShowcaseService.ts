import { doc, getDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import {
  AssetItem,
  CalloutRecord,
  ContractorSupplier,
  SessionChangeLogEntry,
} from '../types';

const SHOWCASE_COLLECTION = 'public_demo_showcase';
const LOCAL_SHOWCASE_CACHE_KEY = 'estates_cafm_jam_demo_showcase_cache_v2';
const LAST_PUBLISHED_SIGNATURE_KEY = 'estates_cafm_jam_demo_last_pub_sig_v2';
const ASSETS_PER_SHARD = 120;
const MAX_ASSET_SHARDS = 20; // Supports up to 2,400 live JAM College assets safely under 1MB/doc

export interface JamDemoShowcasePayload {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  changeLogs: SessionChangeLogEntry[];
  updatedAt: string;
}

interface DemoShowcaseMetaDoc {
  id: string;
  shardType: 'meta';
  companyName: string;
  assetShardCount: number;
  assetsCount: number;
  physicalAssetsCount: number;
  buildingsCount: number;
  statutoryAssetsCount: number;
  contractorsCount: number;
  calloutsCount: number;
  changeLogsCount: number;
  signature: string;
  updatedAt: string;
}

interface DemoShowcaseDataDoc {
  id: string;
  shardType: 'assets' | 'contractors' | 'callouts' | 'changelog';
  payload: string;
  itemCount: number;
  updatedAt: string;
}

function scrubEmailFromText(text?: string): string {
  if (!text) return '';
  return text.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, 'Estates Team');
}

function stripLegacyAssetFields(assets: AssetItem[]): AssetItem[] {
  return assets.map((asset) => {
    const clean = { ...asset } as Record<string, unknown>;
    delete clean.costCentre;
    return clean as unknown as AssetItem;
  });
}

function sanitizeCalloutsForDemo(callouts: CalloutRecord[]): CalloutRecord[] {
  return callouts.slice(0, 300).map((c) => {
    const clean = {
      ...c,
      loggedBy: scrubEmailFromText(c.loggedBy) || 'Estates Team',
      updatedBy: scrubEmailFromText(c.updatedBy) || 'Estates Team',
      signedOffBy: c.signedOffBy ? scrubEmailFromText(c.signedOffBy) : undefined,
    } as Record<string, unknown>;
    delete clean.costCentre;
    return clean as unknown as CalloutRecord;
  });
}

function sanitizeChangeLogsForDemo(logs: SessionChangeLogEntry[]): SessionChangeLogEntry[] {
  return logs.slice(0, 100).map((entry) => ({
    ...entry,
    userName: entry.userName ? scrubEmailFromText(entry.userName) : 'Estates Team',
    details: scrubEmailFromText(entry.details),
  }));
}

function buildShowcaseSignature(input: {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  changeLogs: SessionChangeLogEntry[];
}): string {
  const latestAssetTs = input.assets.reduce((acc, a) => (a.updatedAt && a.updatedAt > acc ? a.updatedAt : acc), '');
  const latestCalloutTs = input.callouts.reduce((acc, c) => (c.updatedAt && c.updatedAt > acc ? c.updatedAt : acc), '');
  const latestLogId = input.changeLogs[0]?.id || '';
  return [
    input.assets.length,
    input.contractors.length,
    input.callouts.length,
    input.changeLogs.length,
    latestAssetTs,
    latestCalloutTs,
    latestLogId,
  ].join('|');
}

export function loadCachedJamDemoShowcase(): JamDemoShowcasePayload | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(LOCAL_SHOWCASE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<JamDemoShowcasePayload>;
    if (!parsed || !Array.isArray(parsed.assets) || parsed.assets.length === 0) {
      return null;
    }
    return {
      assets: stripLegacyAssetFields(parsed.assets),
      contractors: Array.isArray(parsed.contractors) ? parsed.contractors : [],
      callouts: Array.isArray(parsed.callouts) ? sanitizeCalloutsForDemo(parsed.callouts) : [],
      changeLogs: Array.isArray(parsed.changeLogs) ? parsed.changeLogs : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveCachedJamDemoShowcase(payload: JamDemoShowcasePayload): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LOCAL_SHOWCASE_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/**
 * Mirrors JAM College's complete live workspace dataset to /public_demo_showcase/{shardId}
 * so the Interactive Live Demo uses ALL available JAM College assets and operational data
 * even for unauthenticated visitors on fresh browsers.
 */
export async function publishJamCollegeLiveShowcase(input: {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  changeLogs: SessionChangeLogEntry[];
}): Promise<boolean> {
  if (!input.assets || input.assets.length === 0) {
    return false;
  }

  const signature = buildShowcaseSignature(input);
  try {
    if (typeof localStorage !== 'undefined') {
      const lastSig = localStorage.getItem(LAST_PUBLISHED_SIGNATURE_KEY);
      if (lastSig === signature) {
        return false;
      }
    }
  } catch {
    // proceed
  }

  const nowIso = new Date().toISOString();
  const cappedAssets = stripLegacyAssetFields(
    input.assets.slice(0, ASSETS_PER_SHARD * MAX_ASSET_SHARDS)
  );
  const assetShards: AssetItem[][] = [];
  for (let i = 0; i < cappedAssets.length; i += ASSETS_PER_SHARD) {
    assetShards.push(cappedAssets.slice(i, i + ASSETS_PER_SHARD));
  }

  const cleanCallouts = sanitizeCalloutsForDemo(input.callouts);
  const cleanLogs = sanitizeChangeLogsForDemo(input.changeLogs);
  const physicalAssets = cappedAssets.filter((a) => !a.isVirtualParent);
  const buildings = new Set(
    physicalAssets
      .map((a) => (a.building || '').trim())
      .filter((b) => Boolean(b) && b.toLowerCase() !== 'unassigned')
  );

  const metaDoc: DemoShowcaseMetaDoc = {
    id: 'meta',
    shardType: 'meta',
    companyName: 'JAM College',
    assetShardCount: assetShards.length,
    assetsCount: cappedAssets.length,
    physicalAssetsCount: physicalAssets.length,
    buildingsCount: buildings.size,
    statutoryAssetsCount: physicalAssets.filter((a) => a.sfg20Tier === 'Statutory').length,
    contractorsCount: input.contractors.length,
    calloutsCount: cleanCallouts.length,
    changeLogsCount: cleanLogs.length,
    signature,
    updatedAt: nowIso,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, SHOWCASE_COLLECTION, 'meta'), metaDoc);

  assetShards.forEach((shardAssets, idx) => {
    const shardId = `assets_${idx}`;
    const shardDoc: DemoShowcaseDataDoc = {
      id: shardId,
      shardType: 'assets',
      payload: JSON.stringify(shardAssets),
      itemCount: shardAssets.length,
      updatedAt: nowIso,
    };
    batch.set(doc(db, SHOWCASE_COLLECTION, shardId), shardDoc);
  });

  const auxDocs: Array<{ id: string; shardType: DemoShowcaseDataDoc['shardType']; items: unknown[] }> = [
    { id: 'contractors', shardType: 'contractors', items: input.contractors },
    { id: 'callouts', shardType: 'callouts', items: cleanCallouts },
    { id: 'changelog', shardType: 'changelog', items: cleanLogs },
  ];

  for (const aux of auxDocs) {
    const serialized = JSON.stringify(aux.items);
    // Keep safely under 850KB Firestore document limit
    const safePayload = serialized.length <= 850000 ? serialized : '[]';
    const docBody: DemoShowcaseDataDoc = {
      id: aux.id,
      shardType: aux.shardType,
      payload: safePayload,
      itemCount: safePayload === '[]' ? 0 : aux.items.length,
      updatedAt: nowIso,
    };
    batch.set(doc(db, SHOWCASE_COLLECTION, aux.id), docBody);
  }

  await batch.commit();

  const fullPayload: JamDemoShowcasePayload = {
    assets: cappedAssets,
    contractors: input.contractors,
    callouts: cleanCallouts,
    changeLogs: cleanLogs,
    updatedAt: nowIso,
  };
  saveCachedJamDemoShowcase(fullPayload);

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LAST_PUBLISHED_SIGNATURE_KEY, signature);
    }
  } catch {
    // ignore
  }

  return true;
}

function safeParseArray<T>(raw?: string): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

/**
 * Fetches JAM College's published live showcase using exact-ID getDoc reads (zero list queries).
 */
export async function fetchJamCollegeLiveShowcase(): Promise<JamDemoShowcasePayload | null> {
  try {
    const metaSnap = await getDoc(doc(db, SHOWCASE_COLLECTION, 'meta'));
    if (!metaSnap.exists()) {
      return null;
    }

    const meta = metaSnap.data() as Partial<DemoShowcaseMetaDoc>;
    const shardCount = Math.min(
      Math.max(0, Number(meta.assetShardCount) || 0),
      MAX_ASSET_SHARDS
    );

    if (shardCount === 0) {
      return null;
    }

    const assetShardIds = Array.from({ length: shardCount }, (_, idx) => `assets_${idx}`);
    const auxIds = ['contractors', 'callouts', 'changelog'] as const;

    const [assetSnaps, auxSnaps] = await Promise.all([
      Promise.all(assetShardIds.map((id) => getDoc(doc(db, SHOWCASE_COLLECTION, id)))),
      Promise.all(auxIds.map((id) => getDoc(doc(db, SHOWCASE_COLLECTION, id)))),
    ]);

    const rawAssets: AssetItem[] = [];
    for (const snap of assetSnaps) {
      if (snap.exists()) {
        const data = snap.data() as Partial<DemoShowcaseDataDoc>;
        rawAssets.push(...safeParseArray<AssetItem>(data.payload));
      }
    }

    if (rawAssets.length === 0) {
      return null;
    }

    const [contractorsSnap, calloutsSnap, logsSnap] = auxSnaps;

    const payload: JamDemoShowcasePayload = {
      assets: stripLegacyAssetFields(rawAssets),
      contractors: contractorsSnap.exists()
        ? safeParseArray<ContractorSupplier>((contractorsSnap.data() as Partial<DemoShowcaseDataDoc>).payload)
        : [],
      callouts: calloutsSnap.exists()
        ? sanitizeCalloutsForDemo(
            safeParseArray<CalloutRecord>((calloutsSnap.data() as Partial<DemoShowcaseDataDoc>).payload)
          )
        : [],
      changeLogs: logsSnap.exists()
        ? safeParseArray<SessionChangeLogEntry>((logsSnap.data() as Partial<DemoShowcaseDataDoc>).payload)
        : [],
      updatedAt: typeof meta.updatedAt === 'string' ? meta.updatedAt : new Date().toISOString(),
    };

    saveCachedJamDemoShowcase(payload);
    return payload;
  } catch (err) {
    console.warn('Could not load JAM College public showcase from Firestore:', err);
    return null;
  }
}
