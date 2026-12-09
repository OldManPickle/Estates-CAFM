import { initializeApp, deleteApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  fetchSignInMethodsForEmail,
  updatePassword,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  query,
  where,
  onSnapshot,
  setDoc,
  deleteDoc,
  writeBatch,
  getDocs,
  Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  AssetItem,
  ContractorSupplier,
  DatabaseSnapshot,
  PpmScheduleItem,
  CalloutRecord,
  SessionChangeLogEntry,
  PersonalJob,
  ManagedTeamMember,
} from './types';
import { sanitizeDocId } from './utils/storage';

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// CRITICAL: The app will break without specifying firestoreDatabaseId
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isFirestoreQuotaError(error: unknown): boolean {
  if (!error) return false;
  const str =
    typeof error === 'string'
      ? error
      : error instanceof Error
      ? error.message
      : JSON.stringify(error);
  return (
    str.includes('Quota limit exceeded') ||
    str.includes('Quota exceeded') ||
    str.includes('quota metric') ||
    str.includes('Free daily read units')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Executes a promise with an enforced timeout (default 5000ms).
 */
export function withTimeout<T>(
  promise: Promise<T>,
  ms: number = 5000,
  timeoutMessage: string = 'Cloud operation timed out after 5 seconds'
): Promise<T> {
  let timer: NodeJS.Timeout | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);
  });

  return Promise.race([
    promise.then((res) => {
      if (timer) clearTimeout(timer);
      return res;
    }),
    timeoutPromise,
  ]);
}

// Connection test on boot (per skill requirement)
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is offline or network is limited:', error.message);
      return false;
    }
    // Expected if document doesn't exist yet, but server answered
    return true;
  }
}

// Auth helpers
export async function loginWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error('Failed to sign in with Google:', error);
    throw error;
  }
}

/**
 * Check whether a team member account has already created a PIN
 */
export async function checkUserHasPin(selectedUser: string): Promise<boolean> {
  const syntheticEmail = `${selectedUser}@ppm-tracker.local`;
  try {
    const methods = await fetchSignInMethodsForEmail(auth, syntheticEmail);
    return methods.length > 0;
  } catch (error) {
    console.warn('Could not check user sign-in methods:', error);
    return false;
  }
}

/**
 * Register a new team member with their chosen 6-digit PIN on first sign-in
 */
export async function createAccountWithPin(selectedUser: string, pin: string): Promise<User> {
  const syntheticEmail = `${selectedUser}@ppm-tracker.local`;
  try {
    const result = await createUserWithEmailAndPassword(auth, syntheticEmail, pin);
    return result.user;
  } catch (error: unknown) {
    console.error('Failed to create account with PIN:', error);
    throw error;
  }
}

/**
 * Sign in using synthetic email and 6-digit PIN behind the scenes
 */
export async function loginWithPin(selectedUser: string, pin: string): Promise<User> {
  const syntheticEmail = `${selectedUser}@ppm-tracker.local`;
  try {
    const result = await signInWithEmailAndPassword(auth, syntheticEmail, pin);
    return result.user;
  } catch (error: unknown) {
    console.error('Failed to sign in with PIN:', error);
    throw error;
  }
}

/**
 * Update security PIN for current authenticated team member
 */
export async function updateCurrentPin(newPin: string): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('No user is currently signed in to update PIN.');
  }
  try {
    await updatePassword(auth.currentUser, newPin);
  } catch (error: unknown) {
    console.error('Failed to update PIN:', error);
    throw error;
  }
}

export async function logoutUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch (error) {
    console.error('Failed to sign out:', error);
    throw error;
  }
}

export function subscribeToAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

// Cloud Purge Mutex Lock to avoid race conditions with real-time listeners during deletion
let isCloudPurgeActive = false;

export function setCloudPurgeActive(active: boolean): void {
  isCloudPurgeActive = active;
  if (typeof localStorage !== 'undefined') {
    if (active) {
      localStorage.setItem('goodenough_purge_in_progress', 'true');
    } else {
      localStorage.removeItem('goodenough_purge_in_progress');
    }
  }
}

export function isCloudPurgeInProgress(): boolean {
  if (isCloudPurgeActive) return true;
  if (typeof localStorage !== 'undefined') {
    return localStorage.getItem('goodenough_purge_in_progress') === 'true';
  }
  return false;
}

// Assets Real-Time Synchronization
const ASSETS_PATH = 'assets';

export function subscribeToAssets(
  onData: (assets: AssetItem[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const assetsCollectionRef = collection(db, ASSETS_PATH);
  return onSnapshot(
    assetsCollectionRef,
    (snapshot) => {
      if (isCloudPurgeInProgress()) {
        return;
      }
      const items: AssetItem[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as AssetItem);
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, ASSETS_PATH);
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

// Helper to recursively remove undefined values which Firestore rejects
export function cleanForFirestore<T>(data: T): T {
  if (data === null || data === undefined) {
    return null as unknown as T;
  }
  if (Array.isArray(data)) {
    return data.map((item) => cleanForFirestore(item)) as unknown as T;
  }
  if (typeof data === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      if (value !== undefined) {
        cleaned[key] = cleanForFirestore(value);
      }
    }
    return cleaned as T;
  }
  return data;
}

export async function saveAssetToCloud(asset: AssetItem, authorName?: string): Promise<void> {
  const safeId = sanitizeDocId(asset.id);
  const docRef = doc(db, ASSETS_PATH, safeId);
  const payload = cleanForFirestore({
    ...asset,
    id: safeId,
    updatedAt: asset.updatedAt || new Date().toISOString(),
    updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
    orgId: 'goodenough',
  });
  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ASSETS_PATH}/${safeId}`);
  }
}

export async function deleteAssetFromCloud(assetId: string): Promise<void> {
  const safeId = sanitizeDocId(assetId);
  const docRef = doc(db, ASSETS_PATH, safeId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ASSETS_PATH}/${safeId}`);
  }
}

export async function seedAssetsToCloud(assets: AssetItem[], authorName?: string): Promise<void> {
  const batchSize = 400;
  for (let i = 0; i < assets.length; i += batchSize) {
    const chunk = assets.slice(i, i + batchSize);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const safeId = sanitizeDocId(item.id);
      const docRef = doc(db, ASSETS_PATH, safeId);
      const payload = cleanForFirestore({
        ...item,
        id: safeId,
        updatedAt: item.updatedAt || new Date().toISOString(),
        updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
        orgId: 'goodenough',
      });
      batch.set(docRef, payload, { merge: true });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, ASSETS_PATH);
    }
  }
}

// Contractors Real-Time Synchronization
const CONTRACTORS_PATH = 'contractors';

// PPM Schedules Dedicated Cloud Synchronization
const PPM_SCHEDULES_PATH = 'ppm_schedules';

/**
 * Extracts isolated PPM schedule records from the full asset list.
 */
export function extractPpmScheduleItems(assets: AssetItem[]): PpmScheduleItem[] {
  return assets
    .filter((a) => !a.isVirtualParent && a.assetStatus !== 'Decommissioned' && a.assetStatus !== 'Redundant' && a.assetStatus !== 'Inactive')
    .map((a) => {
      const safeId = sanitizeDocId(a.id);
      return {
        id: safeId,
        assetId: a.id,
        assetCode: a.assetCode,
        assetDescription: a.assetDescription,
        building: a.building,
        assetSystem: a.assetSystem,
        location: a.location,
        ppmFrequency: a.ppmFrequency || 'None',
        nextDueDate: a.nextDueDate || '',
        lastCompletedDate: a.lastCompletedDate || '',
        assignedTo: a.assignedTo || '',
        estimatedHours: a.estimatedHours,
        sfg20Code: a.sfg20Code || '',
        sfg20Tier: a.sfg20Tier,
        maintenanceNotes: a.maintenanceNotes || '',
        updatedAt: a.updatedAt || new Date().toISOString(),
        updatedBy: auth.currentUser?.email || 'Estates Team',
        orgId: 'goodenough',
      };
    });
}

/**
 * Merges standalone PPM schedule items back onto an asset list, preserving core asset identity and specifications.
 */
export function applyPpmSchedulesToAssets(assets: AssetItem[], schedules: PpmScheduleItem[]): AssetItem[] {
  const scheduleByAssetId = new Map<string, PpmScheduleItem>();
  const scheduleByAssetCode = new Map<string, PpmScheduleItem>();

  schedules.forEach((s) => {
    if (s.assetId) scheduleByAssetId.set(s.assetId, s);
    if (s.assetCode) scheduleByAssetCode.set(s.assetCode.toLowerCase().trim(), s);
  });

  const nowIso = new Date().toISOString();

  return assets.map((asset) => {
    const matched =
      scheduleByAssetId.get(asset.id) ||
      scheduleByAssetCode.get((asset.assetCode || '').toLowerCase().trim());

    if (!matched) return asset;

    return {
      ...asset,
      ppmFrequency: matched.ppmFrequency || asset.ppmFrequency,
      nextDueDate: matched.nextDueDate !== undefined ? matched.nextDueDate : asset.nextDueDate,
      lastCompletedDate: matched.lastCompletedDate !== undefined ? matched.lastCompletedDate : asset.lastCompletedDate,
      assignedTo: matched.assignedTo !== undefined ? matched.assignedTo : asset.assignedTo,
      estimatedHours: matched.estimatedHours !== undefined ? matched.estimatedHours : asset.estimatedHours,
      sfg20Code: matched.sfg20Code || asset.sfg20Code,
      sfg20Tier: matched.sfg20Tier || asset.sfg20Tier,
      maintenanceNotes: matched.maintenanceNotes || asset.maintenanceNotes,
      updatedAt: nowIso,
    };
  });
}

export function subscribeToPpmSchedules(
  onData: (schedules: PpmScheduleItem[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const colRef = collection(db, PPM_SCHEDULES_PATH);
  return onSnapshot(
    colRef,
    (snapshot) => {
      if (isCloudPurgeInProgress()) {
        return;
      }
      const items: PpmScheduleItem[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as PpmScheduleItem);
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, PPM_SCHEDULES_PATH);
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function savePpmScheduleItemToCloud(item: PpmScheduleItem): Promise<void> {
  const safeId = sanitizeDocId(item.id || item.assetId);
  const docRef = doc(db, PPM_SCHEDULES_PATH, safeId);
  const payload = cleanForFirestore({
    ...item,
    id: safeId,
    updatedAt: item.updatedAt || new Date().toISOString(),
    updatedBy: auth.currentUser?.email || 'Estates Team',
    orgId: 'goodenough',
  });
  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${PPM_SCHEDULES_PATH}/${safeId}`);
  }
}

export async function deletePpmScheduleFromCloud(scheduleId: string): Promise<void> {
  const safeId = sanitizeDocId(scheduleId);
  const docRef = doc(db, PPM_SCHEDULES_PATH, safeId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${PPM_SCHEDULES_PATH}/${safeId}`);
  }
}

export async function seedPpmSchedulesToCloud(schedules: PpmScheduleItem[]): Promise<void> {
  const batchSize = 400;
  for (let i = 0; i < schedules.length; i += batchSize) {
    const chunk = schedules.slice(i, i + batchSize);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const safeId = sanitizeDocId(item.id || item.assetId);
      const docRef = doc(db, PPM_SCHEDULES_PATH, safeId);
      const payload = cleanForFirestore({
        ...item,
        id: safeId,
        updatedAt: item.updatedAt || new Date().toISOString(),
        updatedBy: auth.currentUser?.email || 'Estates Team',
        orgId: 'goodenough',
      });
      batch.set(docRef, payload, { merge: true });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, PPM_SCHEDULES_PATH);
    }
  }
}

export async function fetchPpmSchedulesFromCloud(): Promise<PpmScheduleItem[]> {
  try {
    const snapshot = await getDocs(collection(db, PPM_SCHEDULES_PATH));
    const items: PpmScheduleItem[] = [];
    snapshot.forEach((docSnap) => {
      items.push(docSnap.data() as PpmScheduleItem);
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, PPM_SCHEDULES_PATH);
  }
}

export async function getCloudPpmScheduleCount(): Promise<number> {
  try {
    const snapshot = await getDocs(collection(db, PPM_SCHEDULES_PATH));
    return snapshot.size;
  } catch (error) {
    console.warn('Could not read PPM schedule count from cloud:', error);
    return 0;
  }
}

export function subscribeToContractors(
  onData: (contractors: ContractorSupplier[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const colRef = collection(db, CONTRACTORS_PATH);
  return onSnapshot(
    colRef,
    (snapshot) => {
      if (isCloudPurgeInProgress()) {
        return;
      }
      const items: ContractorSupplier[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as ContractorSupplier);
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, CONTRACTORS_PATH);
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function saveContractorToCloud(contractor: ContractorSupplier, authorName?: string): Promise<void> {
  const safeId = sanitizeDocId(contractor.id);
  const docRef = doc(db, CONTRACTORS_PATH, safeId);
  const payload = cleanForFirestore({
    ...contractor,
    id: safeId,
    updatedAt: contractor.updatedAt || new Date().toISOString(),
    updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
    orgId: 'goodenough',
  });
  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${CONTRACTORS_PATH}/${safeId}`);
  }
}

export async function deleteContractorFromCloud(contractorId: string): Promise<void> {
  const safeId = sanitizeDocId(contractorId);
  const docRef = doc(db, CONTRACTORS_PATH, safeId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${CONTRACTORS_PATH}/${safeId}`);
  }
}

export async function seedContractorsToCloud(contractors: ContractorSupplier[], authorName?: string): Promise<void> {
  const batch = writeBatch(db);
  for (const c of contractors) {
    const safeId = sanitizeDocId(c.id);
    const docRef = doc(db, CONTRACTORS_PATH, safeId);
    const payload = cleanForFirestore({
      ...c,
      id: safeId,
      updatedAt: c.updatedAt || new Date().toISOString(),
      updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
      orgId: 'goodenough',
    });
    batch.set(docRef, payload, { merge: true });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, CONTRACTORS_PATH);
  }
}

// Fetch all assets from cloud on-demand
export async function fetchAssetsFromCloud(): Promise<AssetItem[]> {
  try {
    const snapshot = await getDocs(collection(db, ASSETS_PATH));
    const items: AssetItem[] = [];
    snapshot.forEach((docSnap) => {
      items.push(docSnap.data() as AssetItem);
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, ASSETS_PATH);
  }
}

// Fetch all contractors from cloud on-demand
export async function fetchContractorsFromCloud(): Promise<ContractorSupplier[]> {
  try {
    const snapshot = await getDocs(collection(db, CONTRACTORS_PATH));
    const items: ContractorSupplier[] = [];
    snapshot.forEach((docSnap) => {
      items.push(docSnap.data() as ContractorSupplier);
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, CONTRACTORS_PATH);
  }
}

// Check if collections already have data
export async function getCloudAssetCount(): Promise<number> {
  try {
    const snapshot = await getDocs(collection(db, ASSETS_PATH));
    return snapshot.size;
  } catch (error) {
    console.warn('Could not read asset count from cloud:', error);
    return 0;
  }
}

export async function getCloudContractorCount(): Promise<number> {
  try {
    const snapshot = await getDocs(collection(db, CONTRACTORS_PATH));
    return snapshot.size;
  } catch (error) {
    console.warn('Could not read contractor count from cloud:', error);
    return 0;
  }
}

// Snapshots Firestore Integration
const SNAPSHOTS_PATH = 'snapshots';

export async function saveSnapshotToCloud(snapshot: DatabaseSnapshot): Promise<void> {
  const safeId = sanitizeDocId(snapshot.id);
  const docRef = doc(db, SNAPSHOTS_PATH, safeId);
  const payload = cleanForFirestore({
    ...snapshot,
    id: safeId,
    orgId: 'goodenough',
    updatedAt: new Date().toISOString(),
  });
  try {
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SNAPSHOTS_PATH}/${safeId}`);
  }
}

export async function fetchSnapshotsFromCloud(): Promise<DatabaseSnapshot[]> {
  try {
    const snapshot = await getDocs(collection(db, SNAPSHOTS_PATH));
    const items: DatabaseSnapshot[] = [];
    snapshot.forEach((docSnap) => {
      items.push(docSnap.data() as DatabaseSnapshot);
    });
    return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, SNAPSHOTS_PATH);
  }
}

export async function deleteSnapshotFromCloud(snapshotId: string): Promise<void> {
  const safeId = sanitizeDocId(snapshotId);
  const docRef = doc(db, SNAPSHOTS_PATH, safeId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${SNAPSHOTS_PATH}/${safeId}`);
  }
}

/**
 * Permanently deletes all documents from a specific Firestore collection in batched operations.
 */
export async function purgeCollectionFromCloud(collectionName: string): Promise<number> {
  try {
    const colRef = collection(db, collectionName);
    const snap = await getDocs(colRef);
    if (snap.empty) return 0;

    let deletedCount = 0;
    const batchSize = 400;
    const docs = snap.docs;

    for (let i = 0; i < docs.length; i += batchSize) {
      const chunk = docs.slice(i, i + batchSize);
      const batch = writeBatch(db);
      for (const d of chunk) {
        batch.delete(d.ref);
      }
      await batch.commit();
      deletedCount += chunk.length;
    }
    return deletedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionName);
  }
}

/**
 * Permanently purges all collections (assets, ppm_schedules, contractors, snapshots, changelog) from Firestore Cloud DB.
 */
export async function purgeAllCloudData(): Promise<{
  assets: number;
  ppmSchedules: number;
  contractors: number;
  snapshots: number;
  changelogs: number;
}> {
  setCloudPurgeActive(true);
  try {
    const [assets, ppmSchedules, contractors, snapshots, changelogs] = await Promise.all([
      purgeCollectionFromCloud(ASSETS_PATH),
      purgeCollectionFromCloud(PPM_SCHEDULES_PATH),
      purgeCollectionFromCloud(CONTRACTORS_PATH),
      purgeCollectionFromCloud(SNAPSHOTS_PATH),
      purgeCollectionFromCloud(CHANGELOG_PATH),
    ]);
    return {
      assets: assets || 0,
      ppmSchedules: ppmSchedules || 0,
      contractors: contractors || 0,
      snapshots: snapshots || 0,
      changelogs: changelogs || 0,
    };
  } finally {
    // Keep purge lock active briefly so any trailing listener events are cleanly dropped
    setTimeout(() => {
      setCloudPurgeActive(false);
    }, 1500);
  }
}

// Callouts Dedicated Cloud Synchronization
export const CALLOUTS_PATH = 'callouts';

export function subscribeToCallouts(
  onData: (callouts: CalloutRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const colRef = collection(db, CALLOUTS_PATH);
  return onSnapshot(
    colRef,
    (snapshot) => {
      if (isCloudPurgeInProgress()) return;
      const items: CalloutRecord[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as CalloutRecord);
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, CALLOUTS_PATH);
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function saveCalloutToCloud(callout: CalloutRecord, authorName?: string): Promise<void> {
  const safeId = sanitizeDocId(callout.id);
  const docRef = doc(db, CALLOUTS_PATH, safeId);
  const payload = cleanForFirestore({
    ...callout,
    id: safeId,
    updatedAt: callout.updatedAt || new Date().toISOString(),
    updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
    orgId: 'goodenough',
  });
  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${CALLOUTS_PATH}/${safeId}`);
  }
}

export async function deleteCalloutFromCloud(calloutId: string): Promise<void> {
  const safeId = sanitizeDocId(calloutId);
  const docRef = doc(db, CALLOUTS_PATH, safeId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${CALLOUTS_PATH}/${safeId}`);
  }
}

export async function seedCalloutsToCloud(callouts: CalloutRecord[], authorName?: string): Promise<void> {
  const batchSize = 400;
  for (let i = 0; i < callouts.length; i += batchSize) {
    const chunk = callouts.slice(i, i + batchSize);
    const batch = writeBatch(db);
    for (const c of chunk) {
      const safeId = sanitizeDocId(c.id);
      const docRef = doc(db, CALLOUTS_PATH, safeId);
      const payload = cleanForFirestore({
        ...c,
        id: safeId,
        updatedAt: c.updatedAt || new Date().toISOString(),
        updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
        orgId: 'goodenough',
      });
      batch.set(docRef, payload, { merge: true });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, CALLOUTS_PATH);
    }
  }
}

export async function fetchCalloutsFromCloud(): Promise<CalloutRecord[]> {
  try {
    const snapshot = await getDocs(collection(db, CALLOUTS_PATH));
    const items: CalloutRecord[] = [];
    snapshot.forEach((docSnap) => {
      items.push(docSnap.data() as CalloutRecord);
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, CALLOUTS_PATH);
  }
}

// Estates CAFM Change Log Shared Real-Time Synchronization
export const CHANGELOG_PATH = 'changelog';

function sortChangeLogsDesc(entries: SessionChangeLogEntry[]): SessionChangeLogEntry[] {
  return [...entries].sort((a, b) => {
    const timeA = a.isoTimestamp ? Date.parse(a.isoTimestamp) : 0;
    const timeB = b.isoTimestamp ? Date.parse(b.isoTimestamp) : 0;
    if (timeB !== timeA) return timeB - timeA;
    return (b.id || '').localeCompare(a.id || '');
  });
}

function buildChangeLogPayload(entry: SessionChangeLogEntry): Record<string, unknown> {
  const safeId = sanitizeDocId(entry.id);
  return cleanForFirestore({
    id: safeId,
    timestamp: (entry.timestamp || new Date().toLocaleString('en-GB')).slice(0, 64),
    isoTimestamp: (entry.isoTimestamp || new Date().toISOString()).slice(0, 64),
    userName: (entry.userName || 'Estates Staff').slice(0, 128),
    action: entry.action,
    title: (entry.title || 'CAFM Change').slice(0, 300),
    details: (entry.details || '').slice(0, 4000),
    assetCode: entry.assetCode ? entry.assetCode.slice(0, 64) : undefined,
    count: typeof entry.count === 'number' ? entry.count : undefined,
    orgId: 'goodenough',
  });
}

export function subscribeToChangeLogs(
  onData: (entries: SessionChangeLogEntry[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const colRef = collection(db, CHANGELOG_PATH);
  return onSnapshot(
    colRef,
    (snapshot) => {
      if (isCloudPurgeInProgress()) return;
      const items: SessionChangeLogEntry[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as SessionChangeLogEntry);
      });
      onData(sortChangeLogsDesc(items));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, CHANGELOG_PATH);
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function saveChangeLogEntryToCloud(entry: SessionChangeLogEntry): Promise<void> {
  const payload = buildChangeLogPayload(entry);
  const safeId = payload.id as string;
  const docRef = doc(db, CHANGELOG_PATH, safeId);
  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${CHANGELOG_PATH}/${safeId}`);
  }
}

export async function seedChangeLogsToCloud(entries: SessionChangeLogEntry[]): Promise<void> {
  const batchSize = 400;
  for (let i = 0; i < entries.length; i += batchSize) {
    const chunk = entries.slice(i, i + batchSize);
    const batch = writeBatch(db);
    for (const entry of chunk) {
      const payload = buildChangeLogPayload(entry);
      const safeId = payload.id as string;
      const docRef = doc(db, CHANGELOG_PATH, safeId);
      batch.set(docRef, payload, { merge: true });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, CHANGELOG_PATH);
    }
  }
}

export async function fetchChangeLogsFromCloud(): Promise<SessionChangeLogEntry[]> {
  try {
    const snapshot = await getDocs(collection(db, CHANGELOG_PATH));
    const items: SessionChangeLogEntry[] = [];
    snapshot.forEach((docSnap) => {
      items.push(docSnap.data() as SessionChangeLogEntry);
    });
    return sortChangeLogsDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, CHANGELOG_PATH);
  }
}

export async function clearChangeLogsFromCloud(): Promise<number> {
  return purgeCollectionFromCloud(CHANGELOG_PATH);
}

// Private Personal Job Tracker Synchronization (strictly ownerUid-scoped)
export const PERSONAL_JOBS_PATH = 'personal_jobs';

function buildPersonalJobPayload(job: PersonalJob, ownerUid: string): Record<string, unknown> {
  const safeId = sanitizeDocId(job.id);
  const nowIso = new Date().toISOString().slice(0, 64);
  const dueDateTrimmed = job.dueDate?.trim();
  const notesTrimmed = job.notes?.trim();
  const linkedAssetIdTrimmed = job.linkedAssetId?.trim();
  const linkedAssetCodeTrimmed = job.linkedAssetCode?.trim();
  const linkedBuildingTrimmed = job.linkedBuilding?.trim();

  return cleanForFirestore({
    id: safeId,
    ownerUid: ownerUid.slice(0, 128),
    ownerName: (job.ownerName || 'Estates Staff').slice(0, 128),
    title: (job.title || 'Untitled Job').trim().slice(0, 200),
    stage: job.stage,
    priority: job.priority,
    dueDate: dueDateTrimmed ? dueDateTrimmed.slice(0, 32) : undefined,
    notes: notesTrimmed ? notesTrimmed.slice(0, 2000) : undefined,
    linkedAssetId: linkedAssetIdTrimmed ? linkedAssetIdTrimmed.slice(0, 128) : undefined,
    linkedAssetCode: linkedAssetCodeTrimmed ? linkedAssetCodeTrimmed.slice(0, 64) : undefined,
    linkedBuilding: linkedBuildingTrimmed ? linkedBuildingTrimmed.slice(0, 128) : undefined,
    createdAt: (job.createdAt || nowIso).slice(0, 64),
    updatedAt: (job.updatedAt || nowIso).slice(0, 64),
    completedAt:
      job.stage === 'completed'
        ? (job.completedAt || nowIso).slice(0, 64)
        : undefined,
  });
}

export function subscribeToPersonalJobs(
  ownerUid: string,
  onData: (jobs: PersonalJob[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, PERSONAL_JOBS_PATH),
    where('ownerUid', '==', ownerUid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PersonalJob[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as PersonalJob;
        if (data && data.ownerUid === ownerUid) {
          items.push(data);
        }
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PERSONAL_JOBS_PATH);
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function savePersonalJobToCloud(job: PersonalJob, ownerUid: string): Promise<void> {
  const payload = buildPersonalJobPayload(job, ownerUid);
  const safeId = payload.id as string;
  const docRef = doc(db, PERSONAL_JOBS_PATH, safeId);
  try {
    // Use full replace setDoc (without merge) so cleared optional fields (completedAt, dueDate, linkedAsset*) are removed cleanly
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${PERSONAL_JOBS_PATH}/${safeId}`);
  }
}

export async function deletePersonalJobFromCloud(jobId: string): Promise<void> {
  const safeId = sanitizeDocId(jobId);
  const docRef = doc(db, PERSONAL_JOBS_PATH, safeId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${PERSONAL_JOBS_PATH}/${safeId}`);
  }
}

export async function seedPersonalJobsToCloud(jobs: PersonalJob[], ownerUid: string): Promise<void> {
  const scoped = jobs.filter((j) => j.ownerUid === ownerUid);
  if (scoped.length === 0) return;

  const batchSize = 400;
  for (let i = 0; i < scoped.length; i += batchSize) {
    const chunk = scoped.slice(i, i + batchSize);
    const batch = writeBatch(db);
    for (const job of chunk) {
      const payload = buildPersonalJobPayload(job, ownerUid);
      const safeId = payload.id as string;
      const docRef = doc(db, PERSONAL_JOBS_PATH, safeId);
      batch.set(docRef, payload);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, PERSONAL_JOBS_PATH);
    }
  }
}

// Admin-Managed Team Members Roster Synchronization
export const TEAM_MEMBERS_PATH = 'team_members';

function buildTeamMemberPayload(member: ManagedTeamMember): Record<string, unknown> {
  const safeId = sanitizeDocId(member.id);
  const nowIso = new Date().toISOString().slice(0, 64);
  const cleanUsername = member.username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '')
    .slice(0, 64);
  const cleanName = member.name.trim().slice(0, 128);
  const cleanJobTitle = member.jobTitle?.trim();
  const cleanCreatedBy = member.createdBy?.trim();

  return cleanForFirestore({
    id: safeId,
    username: cleanUsername,
    name: cleanName,
    role: 'standard',
    jobTitle: cleanJobTitle ? cleanJobTitle.slice(0, 128) : undefined,
    hasPinConfigured:
      typeof member.hasPinConfigured === 'boolean' ? member.hasPinConfigured : undefined,
    createdAt: (member.createdAt || nowIso).slice(0, 64),
    createdBy: cleanCreatedBy ? cleanCreatedBy.slice(0, 128) : undefined,
    updatedAt: (member.updatedAt || nowIso).slice(0, 64),
  });
}

export function subscribeToTeamMembers(
  onData: (members: ManagedTeamMember[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const colRef = collection(db, TEAM_MEMBERS_PATH);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: ManagedTeamMember[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ManagedTeamMember;
        if (data && data.username && data.name) {
          items.push(data);
        }
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, TEAM_MEMBERS_PATH);
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function saveTeamMemberToCloud(member: ManagedTeamMember): Promise<void> {
  const payload = buildTeamMemberPayload(member);
  const safeId = payload.id as string;
  const docRef = doc(db, TEAM_MEMBERS_PATH, safeId);
  try {
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${TEAM_MEMBERS_PATH}/${safeId}`);
  }
}

export async function deleteTeamMemberFromCloud(memberId: string): Promise<void> {
  const safeId = sanitizeDocId(memberId);
  const docRef = doc(db, TEAM_MEMBERS_PATH, safeId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${TEAM_MEMBERS_PATH}/${safeId}`);
  }
}

export async function seedTeamMembersToCloud(members: ManagedTeamMember[]): Promise<void> {
  if (members.length === 0) return;
  const batch = writeBatch(db);
  for (const member of members) {
    const payload = buildTeamMemberPayload(member);
    const safeId = payload.id as string;
    const docRef = doc(db, TEAM_MEMBERS_PATH, safeId);
    batch.set(docRef, payload);
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, TEAM_MEMBERS_PATH);
  }
}

/**
 * Provisions a new team member's initial 6-digit PIN account using an isolated
 * secondary Firebase App instance so the Administrator's current session stays intact.
 */
export async function provisionPinAccountForUser(
  username: string,
  pin: string
): Promise<'created' | 'already_exists'> {
  const secondaryAppName = `pin-provisioner-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
  const secondaryAuth = getAuth(secondaryApp);
  const syntheticEmail = `${username.trim().toLowerCase()}@ppm-tracker.local`;

  try {
    await createUserWithEmailAndPassword(secondaryAuth, syntheticEmail, pin);
    await signOut(secondaryAuth);
    return 'created';
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      return 'already_exists';
    }
    throw error;
  } finally {
    try {
      await deleteApp(secondaryApp);
    } catch {
      // Ignore secondary app cleanup errors
    }
  }
}


