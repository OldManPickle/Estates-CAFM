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
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  getDocs,
  getCountFromServer,
  deleteField,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';
import {
  AssetItem,
  AssetNameAliasRule,
  AssetPpmRegime,
  ChecklistTemplate,
  CommercialVisibilitySettings,
  ComplianceDocument,
  ComplianceRiskSnapshotItem,
  ContractorMagicLink,
  ContractorPortalSubmission,
  ContractorQuote,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  CostCodeBudget,
  DatabaseSnapshot,
  ExplicitAssetGroup,
  PermitToWorkRecord,
  PpmScheduleItem,
  PurchaseOrderRecord,
  CalloutRecord,
  SessionChangeLogEntry,
  PersonalJob,
  ManagedTeamMember,
  CompanyRecord,
  CompanyCodeLookup,
  CompanyStatus,
  UserMembershipRecord,
} from './types';
import { sanitizeDocId } from './utils/storage';
import { normalizeCompanyMemberRole } from './utils/userAuth';
import {
  filterSessionChangesForCompany,
  isSuperAdminChangeLogEntry,
} from './utils/releaseChangelogHelpers';
import {
  DEFAULT_COMPANY_CODE,
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_NAME,
  buildPinSyntheticEmail,
  generateNewCompanyId,
  getActiveCompanyId,
  needsLegacyBrandTextMigration,
  needsLegacyCompanyRename,
  normalizeCompanyCode,
  normalizeLegacyBrandText,
  normalizeLegacyCompanyName,
  sanitizeCompanyId,
  scopedStorageKey,
} from './utils/companyContext';
import {
  ACTIVE_SESSION_DOC_ID,
  ActiveUserSessionRecord,
  clearStoredSessionId,
  detectDeviceLabel,
  generateSessionId,
  getStoredSessionId,
  setStoredSessionId,
} from './utils/singleSession';

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// CRITICAL: The app will break without specifying firestoreDatabaseId
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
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

const QUOTA_COOLDOWN_STORAGE_KEY = 'estates_cafm_quota_cooldown_until_v1';
const DEFAULT_COMPANY_BOOTSTRAPPED_KEY = 'estates_cafm_default_company_bootstrapped_v2';
const LEGACY_COMPANY_RENAME_MIGRATED_KEY = 'jam_college_cloud_brand_migration_v2';
const QUOTA_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes cooldown before automatic retry (manual Retry probes with 1 read)

export function isQuotaCooldownActive(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const raw = localStorage.getItem(QUOTA_COOLDOWN_STORAGE_KEY);
    if (!raw) return false;
    const until = Number(raw);
    if (!Number.isFinite(until)) return false;
    if (Date.now() < until) return true;
    localStorage.removeItem(QUOTA_COOLDOWN_STORAGE_KEY);
    return false;
  } catch {
    return false;
  }
}

export function markQuotaExceededNow(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(QUOTA_COOLDOWN_STORAGE_KEY, String(Date.now() + QUOTA_COOLDOWN_MS));
    }
  } catch {
    // ignore storage errors
  }
}

export function clearQuotaCooldown(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(QUOTA_COOLDOWN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function isFirestoreQuotaError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const str =
    typeof error === 'string'
      ? error
      : error instanceof Error
      ? error.message
      : JSON.stringify(error);
  const combined = `${code} ${str}`.toLowerCase();
  return (
    combined.includes('quota limit exceeded') ||
    combined.includes('quota exceeded') ||
    combined.includes('quota metric') ||
    combined.includes('free daily read units') ||
    combined.includes('free daily write units') ||
    combined.includes('resource-exhausted') ||
    combined.includes('resource_exhausted')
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
  if (isFirestoreQuotaError(error)) {
    markQuotaExceededNow();
    console.warn(`Firestore quota paused (${operationType} ${path || ''}): falling back to local storage mode.`);
  } else {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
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
  if (isQuotaCooldownActive()) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      markQuotaExceededNow();
      return false;
    }
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is offline or network is limited:', error.message);
      return false;
    }
    // Expected if document doesn't exist yet, but server answered
    return true;
  }
}

/**
 * Lightweight 1-document read probe used by manual Retry Sync so we never blast
 * 7 full-collection reads while the free daily Firestore read quota is still exhausted.
 */
export async function probeFirestoreReadQuota(
  companyId?: string
): Promise<'ok' | 'quota_exceeded' | 'error'> {
  const cid = resolveCompanyId(companyId);
  try {
    await withTimeout(
      getDocs(query(companyCollectionRef(ASSETS_PATH, cid), limit(1))),
      5000,
      'Cloud probe timed out after 5 seconds'
    );
    clearQuotaCooldown();
    return 'ok';
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      markQuotaExceededNow();
      return 'quota_exceeded';
    }
    return 'error';
  }
}

// ============================================================================
// Single-Session ("One Device at a Time") Enforcement Helpers
// ============================================================================
const inFlightSessionClaims = new Map<string, Promise<string>>();

function getActiveUserSessionDocRef(uid: string) {
  return doc(db, 'users', uid, 'active_session', ACTIVE_SESSION_DOC_ID);
}

export function hasPendingSessionClaim(uid: string): boolean {
  return inFlightSessionClaims.has(uid);
}

export async function waitForPendingSessionClaim(uid: string): Promise<void> {
  const pending = inFlightSessionClaims.get(uid);
  if (pending) {
    try {
      await pending;
    } catch {
      // Non-fatal; caller proceeds cleanly
    }
  }
}

/**
 * Claims the single active session slot for `uid` in Firestore (`users/{uid}/active_session/current`)
 * and persists the matching sessionId to `localStorage` so other tabs on the same browser stay valid
 * while any older device immediately detects displacement and signs out.
 */
export async function claimActiveUserSession(
  uid: string,
  explicitSessionId?: string
): Promise<string> {
  const sessionId = explicitSessionId || generateSessionId();
  setStoredSessionId(uid, sessionId);

  const nowIso = new Date().toISOString();
  const payload: ActiveUserSessionRecord = {
    sessionId,
    ownerUid: uid,
    deviceLabel: detectDeviceLabel(),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const claimPromise = (async () => {
    if (isQuotaCooldownActive()) {
      return sessionId;
    }
    try {
      await setDoc(getActiveUserSessionDocRef(uid), payload);
    } catch (error) {
      if (isFirestoreQuotaError(error)) {
        markQuotaExceededNow();
      } else {
        console.warn('Could not write active session claim:', error);
      }
    }
    return sessionId;
  })();

  inFlightSessionClaims.set(uid, claimPromise);
  try {
    return await claimPromise;
  } finally {
    if (inFlightSessionClaims.get(uid) === claimPromise) {
      inFlightSessionClaims.delete(uid);
    }
  }
}

/**
 * Releases this device's active session slot on voluntary sign-out.
 * Verifies the remote session still belongs to this browser before deleting so a
 * displaced device never deletes the newly signed-in device's session.
 */
export async function releaseActiveUserSession(uid: string): Promise<void> {
  const localSessionId = getStoredSessionId(uid);
  clearStoredSessionId(uid);
  if (!uid || !localSessionId || isQuotaCooldownActive()) return;

  try {
    const ref = getActiveUserSessionDocRef(uid);
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data()?.sessionId === localSessionId) {
      await deleteDoc(ref);
    }
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      markQuotaExceededNow();
    }
    // Non-fatal: sign-out must always succeed even offline
  }
}

export interface ActiveSessionSnapshotUpdate {
  session: ActiveUserSessionRecord | null;
  fromCache: boolean;
  hasPendingWrites: boolean;
}

/**
 * Subscribes in real time to `users/{uid}/active_session/current` so older devices
 * detect a newer sign-in within 1–2 seconds.
 */
export function subscribeToActiveUserSession(
  uid: string,
  onUpdate: (update: ActiveSessionSnapshotUpdate) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    getActiveUserSessionDocRef(uid),
    (snapshot) => {
      const data = snapshot.exists()
        ? (snapshot.data() as ActiveUserSessionRecord)
        : null;
      onUpdate({
        session: data,
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (error) => {
      if (isFirestoreQuotaError(error)) {
        markQuotaExceededNow();
      }
      if (onError) onError(error);
    }
  );
}

// Auth helpers
export async function loginWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    await claimActiveUserSession(result.user.uid);
    return result.user;
  } catch (error) {
    console.error('Failed to sign in with Google:', error);
    throw error;
  }
}

/**
 * Identifies expected user-facing Firebase Auth errors (e.g., invalid PIN,
 * uncreated account under Email Enumeration Protection, duplicate account,
 * or rate limiting) so they are surfaced cleanly in the sign-in UI rather than
 * logged as uncaught application console errors.
 */
export function isExpectedPinAuthError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/email-already-in-use' ||
    code === 'auth/too-many-requests' ||
    code === 'auth/invalid-email' ||
    code === 'auth/weak-password' ||
    msg.includes('auth/invalid-credential') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/user-not-found') ||
    msg.includes('auth/email-already-in-use') ||
    msg.includes('auth/too-many-requests')
  );
}

/**
 * Register a new team member with their chosen 6-digit PIN on first sign-in
 */
export async function createAccountWithPin(
  selectedUser: string,
  pin: string,
  companyId?: string
): Promise<User> {
  const syntheticEmail = buildPinSyntheticEmail(selectedUser, companyId);
  try {
    const result = await createUserWithEmailAndPassword(auth, syntheticEmail, pin);
    await claimActiveUserSession(result.user.uid);
    return result.user;
  } catch (error: unknown) {
    if (!isExpectedPinAuthError(error)) {
      console.error('Failed to create account with PIN:', error);
    }
    throw error;
  }
}

/**
 * Sign in using company-scoped synthetic email and 6-digit PIN behind the scenes
 */
export async function loginWithPin(
  selectedUser: string,
  pin: string,
  companyId?: string
): Promise<User> {
  const syntheticEmail = buildPinSyntheticEmail(selectedUser, companyId);
  try {
    const result = await signInWithEmailAndPassword(auth, syntheticEmail, pin);
    await claimActiveUserSession(result.user.uid);
    return result.user;
  } catch (error: unknown) {
    if (!isExpectedPinAuthError(error)) {
      console.error('Failed to sign in with PIN:', error);
    }
    throw error;
  }
}

export async function logoutUser(options?: { skipCloudRelease?: boolean }): Promise<void> {
  try {
    const currentUid = auth.currentUser?.uid;
    if (currentUid) {
      if (options?.skipCloudRelease) {
        clearStoredSessionId(currentUid);
      } else {
        await releaseActiveUserSession(currentUid);
      }
    }
    await signOut(auth);
  } catch (error) {
    console.error('Failed to sign out:', error);
    throw error;
  }
}

export function subscribeToAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

// ============================================================================
// Multi-Company Tenant Routing Helpers
// ============================================================================
export const COMPANIES_PATH = 'companies';
export const COMPANY_CODES_PATH = 'company_codes';
export const USER_MEMBERSHIPS_PATH = 'user_memberships';

export function resolveCompanyId(companyId?: string | null): string {
  return sanitizeCompanyId(companyId || getActiveCompanyId());
}

/**
 * Resolves a Firestore CollectionReference isolated by companyId.
 * - Primary default company ('goodenough'): maps cleanly to existing live root collections (zero data loss).
 * - Every additional company: maps strictly to isolated subcollections under /companies/{companyId}/{collectionName}.
 */
export function companyCollectionRef(collectionName: string, companyId?: string | null) {
  const cid = resolveCompanyId(companyId);
  if (cid === DEFAULT_COMPANY_ID) {
    return collection(db, collectionName);
  }
  return collection(db, COMPANIES_PATH, cid, collectionName);
}

export function companyDocRef(collectionName: string, docId: string, companyId?: string | null) {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(docId);
  if (cid === DEFAULT_COMPANY_ID) {
    return doc(db, collectionName, safeId);
  }
  return doc(db, COMPANIES_PATH, cid, collectionName, safeId);
}

export function companyPathLabel(collectionName: string, companyId?: string | null): string {
  const cid = resolveCompanyId(companyId);
  return cid === DEFAULT_COMPANY_ID ? collectionName : `${COMPANIES_PATH}/${cid}/${collectionName}`;
}

// ============================================================================
// Multi-Company Directory, Private Code Lookup & User Memberships
// ============================================================================

/**
 * Resolves a private Company Access Code via single-document get (list is blocked in Firestore rules).
 */
export async function lookupCompanyByCode(rawCode: string): Promise<CompanyCodeLookup | null> {
  const code = normalizeCompanyCode(rawCode);
  if (!code || code.length < 3) return null;

  try {
    const snap = await getDoc(doc(db, COMPANY_CODES_PATH, code));
    if (snap.exists()) {
      const data = snap.data() as CompanyCodeLookup;
      if (data && data.companyId) {
        return {
          code: data.code || code,
          companyId: data.companyId,
          companyName: normalizeLegacyCompanyName(data.companyName || data.companyId, data.companyId),
          status: data.status === 'suspended' ? 'suspended' : 'active',
          updatedAt: data.updatedAt || new Date().toISOString(),
        };
      }
    }
    return null;
  } catch (err) {
    console.warn('Company code lookup warning:', err);
  }

  return null;
}

/**
 * Ensures the primary default company ('goodenough') and its code lookup exist in Firestore.
 * Safe to invoke whenever the Platform Super Admin signs in.
 * Never falls through to overwrite an existing record if the existence read fails (e.g., quota/offline).
 */
export async function ensureDefaultCompanyBootstrapped(createdBy: string): Promise<CompanyRecord> {
  const existingRef = doc(db, COMPANIES_PATH, DEFAULT_COMPANY_ID);
  const nowIso = new Date().toISOString();

  // Fast path: already verified in this browser — avoid redundant Firestore reads on every page load
  try {
    if (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(DEFAULT_COMPANY_BOOTSTRAPPED_KEY) === 'true'
    ) {
      return {
        id: DEFAULT_COMPANY_ID,
        name: DEFAULT_COMPANY_NAME,
        code: DEFAULT_COMPANY_CODE,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: nowIso,
      };
    }
  } catch {
    // ignore storage errors
  }

  let snap;
  try {
    snap = await getDoc(existingRef);
  } catch (err) {
    // CRITICAL: Never fall through to batch.set() if the existence check itself failed
    // (doing so would attempt to overwrite an existing document with a new createdAt and fail security rules).
    if (isFirestoreQuotaError(err)) {
      markQuotaExceededNow();
    }
    throw err;
  }

  if (snap.exists()) {
    const data = snap.data() as CompanyRecord;
    const normalizedName = normalizeLegacyCompanyName(data.name, DEFAULT_COMPANY_ID);
    const normalizedCode = normalizeCompanyCode(data.code || DEFAULT_COMPANY_CODE);
    const codeRef = doc(db, COMPANY_CODES_PATH, normalizedCode);
    const codeSnap = await getDoc(codeRef);

    const needsCompanyDocRename = needsLegacyCompanyRename(data.name, DEFAULT_COMPANY_ID);
    const codeData = codeSnap.exists() ? (codeSnap.data() as CompanyCodeLookup) : null;
    const needsCodeDocSync =
      !codeSnap.exists() ||
      (codeData?.companyName || '').trim() !== normalizedName;

    let finalRecord: CompanyRecord = {
      ...data,
      name: normalizedName,
    };

    if (needsCompanyDocRename || needsCodeDocSync) {
      const syncBatch = writeBatch(db);
      if (needsCompanyDocRename) {
        finalRecord = {
          ...data,
          name: normalizedName,
          updatedAt: nowIso,
        };
        syncBatch.set(existingRef, cleanForFirestore(finalRecord));
      }
      if (needsCodeDocSync) {
        syncBatch.set(codeRef, {
          code: normalizedCode,
          companyId: DEFAULT_COMPANY_ID,
          companyName: normalizedName,
          status: data.status || 'active',
          updatedAt: nowIso,
        });
      }
      await syncBatch.commit();
    }

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(DEFAULT_COMPANY_BOOTSTRAPPED_KEY, 'true');
      }
    } catch {
      // ignore
    }
    return finalRecord;
  }

  // If other companies already exist in Firestore, do not auto-recreate the default company
  // (it was intentionally deleted by the Platform Super Admin).
  try {
    const anyExistingSnap = await getDocs(query(collection(db, COMPANIES_PATH), limit(1)));
    if (!anyExistingSnap.empty) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(DEFAULT_COMPANY_BOOTSTRAPPED_KEY, 'true');
        }
      } catch {
        // ignore
      }
      return anyExistingSnap.docs[0].data() as CompanyRecord;
    }
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markQuotaExceededNow();
    }
    throw err;
  }

  const defaultRecord: CompanyRecord = {
    id: DEFAULT_COMPANY_ID,
    name: DEFAULT_COMPANY_NAME,
    code: DEFAULT_COMPANY_CODE,
    status: 'active',
    industry: 'Estates & Facilities Management',
    notes: 'Primary default company workspace containing existing register and compliance data.',
    createdAt: nowIso,
    createdBy: createdBy.slice(0, 128),
    updatedAt: nowIso,
  };

  const batch = writeBatch(db);
  batch.set(existingRef, cleanForFirestore(defaultRecord));
  batch.set(doc(db, COMPANY_CODES_PATH, DEFAULT_COMPANY_CODE), {
    code: DEFAULT_COMPANY_CODE,
    companyId: DEFAULT_COMPANY_ID,
    companyName: defaultRecord.name,
    status: 'active',
    updatedAt: nowIso,
  });

  try {
    await batch.commit();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(DEFAULT_COMPANY_BOOTSTRAPPED_KEY, 'true');
      }
    } catch {
      // ignore
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${COMPANIES_PATH}/${DEFAULT_COMPANY_ID}`);
  }
  return defaultRecord;
}

function normalizeCompanyBillingFields(data: CompanyRecord, cid: string): CompanyRecord {
  const rawPeriodEnd = data.currentPeriodEnd as unknown;
  let normalizedPeriodEnd: string | null | undefined = data.currentPeriodEnd;
  if (
    rawPeriodEnd &&
    typeof rawPeriodEnd === 'object' &&
    'toDate' in rawPeriodEnd &&
    typeof (rawPeriodEnd as { toDate?: unknown }).toDate === 'function'
  ) {
    try {
      normalizedPeriodEnd = (rawPeriodEnd as { toDate: () => Date }).toDate().toISOString();
    } catch {
      normalizedPeriodEnd = null;
    }
  }
  return {
    ...data,
    name: normalizeLegacyCompanyName(data.name, data.id || cid),
    notes: data.notes ? normalizeLegacyBrandText(data.notes) : data.notes,
    industry: data.industry ? normalizeLegacyBrandText(data.industry) : data.industry,
    currentPeriodEnd: normalizedPeriodEnd,
  };
}

export async function fetchCompanyById(companyId: string): Promise<CompanyRecord | null> {
  const cid = resolveCompanyId(companyId);
  try {
    const snap = await getDoc(doc(db, COMPANIES_PATH, cid));
    if (snap.exists()) {
      return normalizeCompanyBillingFields(snap.data() as CompanyRecord, cid);
    }
    return null;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markQuotaExceededNow();
    } else {
      console.warn(`Could not fetch company ${cid}:`, err);
    }
  }
  return null;
}

export function subscribeToCompanyById(
  companyId: string,
  onData: (company: CompanyRecord | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const cid = resolveCompanyId(companyId);
  return onSnapshot(
    doc(db, COMPANIES_PATH, cid),
    (snap) => {
      if (snap.exists()) {
        onData(normalizeCompanyBillingFields(snap.data() as CompanyRecord, cid));
      } else {
        onData(null);
      }
    },
    (error) => {
      if (isFirestoreQuotaError(error)) {
        markQuotaExceededNow();
      }
      if (onError) onError(error);
    }
  );
}

function sortCompaniesList(items: CompanyRecord[]): CompanyRecord[] {
  return [...items].sort((a, b) => {
    if (a.id === DEFAULT_COMPANY_ID) return -1;
    if (b.id === DEFAULT_COMPANY_ID) return 1;
    return a.name.localeCompare(b.name, 'en-GB', { sensitivity: 'base' });
  });
}

/**
 * One-time Super Admin migration: updates any Firestore company record, company code lookup,
 * user_memberships entry, or primary team roster entry still referencing legacy
 * "Goodenough College" / "William Goodenough House" / "@goodenough.ac.uk" to "JAM College".
 */
export async function migrateLegacyCompanyNamesInCloud(): Promise<void> {
  try {
    if (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(LEGACY_COMPANY_RENAME_MIGRATED_KEY) === 'true'
    ) {
      return;
    }
  } catch {
    // ignore storage errors
  }

  try {
    // 1. Migrate /companies and synced /company_codes documents
    const snapshot = await getDocs(query(collection(db, COMPANIES_PATH), limit(100)));
    const companyTargets: CompanyRecord[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as CompanyRecord;
      if (
        data &&
        data.id &&
        (needsLegacyCompanyRename(data.name, data.id) ||
          needsLegacyBrandTextMigration(data.notes) ||
          needsLegacyBrandTextMigration(data.industry))
      ) {
        companyTargets.push(data);
      }
    });

    for (const company of companyTargets) {
      await updateCompanyInCloud(company, {
        name: normalizeLegacyCompanyName(company.name, company.id),
        notes: company.notes ? normalizeLegacyBrandText(company.notes) : company.notes,
        industry: company.industry ? normalizeLegacyBrandText(company.industry) : company.industry,
      });
    }

    // 2. Migrate /user_memberships documents (preserving immutable uid, companyId, createdAt)
    const membershipsSnap = await getDocs(
      query(collection(db, USER_MEMBERSHIPS_PATH), limit(200))
    );
    const membershipTargets: UserMembershipRecord[] = [];
    membershipsSnap.forEach((docSnap) => {
      const data = docSnap.data() as UserMembershipRecord;
      if (
        data &&
        data.uid &&
        (needsLegacyBrandTextMigration(data.displayName) ||
          needsLegacyBrandTextMigration(data.email))
      ) {
        membershipTargets.push(data);
      }
    });

    const nowIso = new Date().toISOString();
    for (const membership of membershipTargets) {
      await upsertUserMembership({
        ...membership,
        displayName: normalizeLegacyBrandText(membership.displayName),
        email: membership.email ? normalizeLegacyBrandText(membership.email) : membership.email,
        updatedAt: nowIso,
      });
    }

    // 3. Migrate primary default company /team_members roster entries if any mention legacy branding
    const teamSnap = await getDocs(
      query(companyCollectionRef(TEAM_MEMBERS_PATH, DEFAULT_COMPANY_ID), limit(200))
    );
    const teamTargets: ManagedTeamMember[] = [];
    teamSnap.forEach((docSnap) => {
      const data = docSnap.data() as ManagedTeamMember;
      if (
        data &&
        data.id &&
        data.username &&
        (needsLegacyBrandTextMigration(data.name) ||
          needsLegacyBrandTextMigration(data.jobTitle) ||
          needsLegacyBrandTextMigration(data.email))
      ) {
        teamTargets.push(data);
      }
    });

    for (const member of teamTargets) {
      await saveTeamMemberToCloud(
        {
          ...member,
          name: normalizeLegacyBrandText(member.name),
          jobTitle: member.jobTitle ? normalizeLegacyBrandText(member.jobTitle) : member.jobTitle,
          email: member.email ? normalizeLegacyBrandText(member.email) : member.email,
          updatedAt: nowIso,
        },
        DEFAULT_COMPANY_ID
      );
    }

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LEGACY_COMPANY_RENAME_MIGRATED_KEY, 'true');
      }
    } catch {
      // ignore storage errors
    }
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markQuotaExceededNow();
    }
    console.warn('Could not migrate legacy brand references in Firestore:', err);
  }
}

/**
 * Quota-efficient one-time fetch of all companies (Super Admin only).
 */
export async function fetchCompaniesOnce(): Promise<CompanyRecord[]> {
  try {
    const snapshot = await getDocs(query(collection(db, COMPANIES_PATH), limit(100)));
    const items: CompanyRecord[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as CompanyRecord;
      if (data && data.id && data.name) {
        items.push({
          ...data,
          name: normalizeLegacyCompanyName(data.name, data.id),
          notes: data.notes ? normalizeLegacyBrandText(data.notes) : data.notes,
          industry: data.industry ? normalizeLegacyBrandText(data.industry) : data.industry,
        });
      }
    });
    return sortCompaniesList(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COMPANIES_PATH);
  }
}

export function subscribeToCompanies(
  onData: (companies: CompanyRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, COMPANIES_PATH), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CompanyRecord[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as CompanyRecord;
        if (data && data.id && data.name) {
          items.push({
            ...data,
            name: normalizeLegacyCompanyName(data.name, data.id),
            notes: data.notes ? normalizeLegacyBrandText(data.notes) : data.notes,
            industry: data.industry ? normalizeLegacyBrandText(data.industry) : data.industry,
          });
        }
      });
      onData(sortCompaniesList(items));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, COMPANIES_PATH);
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function createCompanyInCloud(input: {
  name: string;
  code: string;
  industry?: string;
  notes?: string;
  createdBy: string;
}): Promise<CompanyRecord> {
  const cleanName = input.name.trim().slice(0, 128);
  const cleanCode = normalizeCompanyCode(input.code);
  if (cleanName.length < 2) {
    throw new Error('Company name must be at least 2 characters.');
  }
  if (cleanCode.length < 3 || !/^[A-Z0-9-]+$/.test(cleanCode)) {
    throw new Error('Company Code must be 3-32 characters using uppercase letters, numbers, or hyphens.');
  }

  // Ensure code is unique
  const existingCodeSnap = await getDoc(doc(db, COMPANY_CODES_PATH, cleanCode));
  if (existingCodeSnap.exists()) {
    throw new Error(`Company Code "${cleanCode}" is already in use. Please choose another unique code.`);
  }

  const nowIso = new Date().toISOString();
  const companyId = generateNewCompanyId(cleanName);
  const record: CompanyRecord = {
    id: companyId,
    name: cleanName,
    code: cleanCode,
    status: 'active',
    industry: input.industry?.trim().slice(0, 128) || undefined,
    notes: input.notes?.trim().slice(0, 500) || undefined,
    createdAt: nowIso,
    createdBy: input.createdBy.slice(0, 128),
    updatedAt: nowIso,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, COMPANIES_PATH, companyId), cleanForFirestore(record));
  batch.set(doc(db, COMPANY_CODES_PATH, cleanCode), {
    code: cleanCode,
    companyId,
    companyName: cleanName,
    status: 'active',
    updatedAt: nowIso,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${COMPANIES_PATH}/${companyId}`);
  }
  return record;
}

export async function updateCompanyInCloud(
  existing: CompanyRecord,
  updates: {
    name?: string;
    code?: string;
    status?: CompanyStatus;
    industry?: string;
    notes?: string;
    allowEngineerSelfAssign?: boolean;
  }
): Promise<CompanyRecord> {
  const nextName = (updates.name !== undefined ? updates.name : existing.name).trim().slice(0, 128);
  const prevCode = normalizeCompanyCode(existing.code);
  const nextCode = updates.code !== undefined ? normalizeCompanyCode(updates.code) : prevCode;
  const nextStatus: CompanyStatus = updates.status || existing.status || 'active';

  if (nextName.length < 2) {
    throw new Error('Company name must be at least 2 characters.');
  }
  if (nextCode.length < 3 || !/^[A-Z0-9-]+$/.test(nextCode)) {
    throw new Error('Company Code must be 3-32 characters using uppercase letters, numbers, or hyphens.');
  }

  if (nextCode !== prevCode) {
    const conflictSnap = await getDoc(doc(db, COMPANY_CODES_PATH, nextCode));
    if (conflictSnap.exists() && conflictSnap.data()?.companyId !== existing.id) {
      throw new Error(`Company Code "${nextCode}" is already assigned to another company.`);
    }
  }

  const nowIso = new Date().toISOString();
  const updated: CompanyRecord = {
    ...existing,
    name: nextName,
    code: nextCode,
    status: nextStatus,
    industry: updates.industry !== undefined ? updates.industry.trim().slice(0, 128) || undefined : existing.industry,
    notes: updates.notes !== undefined ? updates.notes.trim().slice(0, 500) || undefined : existing.notes,
    allowEngineerSelfAssign:
      updates.allowEngineerSelfAssign !== undefined
        ? Boolean(updates.allowEngineerSelfAssign)
        : existing.allowEngineerSelfAssign,
    updatedAt: nowIso,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, COMPANIES_PATH, existing.id), cleanForFirestore(updated));
  if (prevCode && prevCode !== nextCode) {
    batch.delete(doc(db, COMPANY_CODES_PATH, prevCode));
  }
  batch.set(doc(db, COMPANY_CODES_PATH, nextCode), {
    code: nextCode,
    companyId: existing.id,
    companyName: nextName,
    status: nextStatus,
    updatedAt: nowIso,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COMPANIES_PATH}/${existing.id}`);
  }
  return updated;
}

/**
 * Tenant-level Company Admin toggle for controlled Engineer Self-Assignment (Open Pool).
 * Writes only to /companies/{companyId} without touching billing fields or /company_codes.
 */
export async function updateCompanySelfAssignSetting(
  existing: CompanyRecord,
  allowEngineerSelfAssign: boolean
): Promise<CompanyRecord> {
  const nowIso = new Date().toISOString();
  const updated: CompanyRecord = {
    ...existing,
    allowEngineerSelfAssign: Boolean(allowEngineerSelfAssign),
    updatedAt: nowIso,
  };
  try {
    await setDoc(doc(db, COMPANIES_PATH, existing.id), cleanForFirestore(updated));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COMPANIES_PATH}/${existing.id}`);
  }
  return updated;
}

/**
 * Persists tenant-scoped Company Logo & White-Label Branding settings on /companies/{companyId}.
 * Does not touch billing fields or /company_codes so Company Admins can customise their own workspace.
 */
export async function updateCompanyBrandingInCloud(
  existing: CompanyRecord,
  branding: NonNullable<CompanyRecord['branding']>
): Promise<CompanyRecord> {
  const nowIso = new Date().toISOString();
  const updated: CompanyRecord = {
    ...existing,
    branding: {
      ...branding,
      updatedAt: nowIso,
    },
    updatedAt: nowIso,
  };
  try {
    await setDoc(doc(db, COMPANIES_PATH, existing.id), cleanForFirestore(updated));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COMPANIES_PATH}/${existing.id}`);
  }
  return updated;
}

export async function deleteCompanyInCloud(company: CompanyRecord): Promise<void> {
  const code = normalizeCompanyCode(company.code);
  const batch = writeBatch(db);
  batch.delete(doc(db, COMPANIES_PATH, company.id));
  if (code) {
    batch.delete(doc(db, COMPANY_CODES_PATH, code));
  }
  try {
    await batch.commit();
    if (company.id === DEFAULT_COMPANY_ID) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(DEFAULT_COMPANY_BOOTSTRAPPED_KEY, 'true');
        }
      } catch {
        // ignore storage errors
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COMPANIES_PATH}/${company.id}`);
  }
}

function normalizeUserMembershipRecord(data: UserMembershipRecord): UserMembershipRecord {
  return {
    ...data,
    role: normalizeCompanyMemberRole(data.role),
    displayName: normalizeLegacyBrandText(data.displayName),
    email: data.email ? normalizeLegacyBrandText(data.email) : data.email,
  };
}

export async function fetchUserMembership(uid: string): Promise<UserMembershipRecord | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, USER_MEMBERSHIPS_PATH, uid));
    if (snap.exists()) {
      return normalizeUserMembershipRecord(snap.data() as UserMembershipRecord);
    }
    return null;
  } catch (err) {
    console.warn('Could not read user membership:', err);
    return null;
  }
}

export function subscribeToUserMembership(
  uid: string,
  onData: (membership: UserMembershipRecord | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const ref = doc(db, USER_MEMBERSHIPS_PATH, uid);
  return onSnapshot(
    ref,
    (snap) => {
      onData(
        snap.exists()
          ? normalizeUserMembershipRecord(snap.data() as UserMembershipRecord)
          : null
      );
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
    }
  );
}

export async function upsertUserMembership(record: UserMembershipRecord): Promise<void> {
  const cleanTags = (vals?: string[]) =>
    Array.isArray(vals)
      ? vals
          .map((v) => String(v || '').trim().slice(0, 64))
          .filter(Boolean)
          .slice(0, 20)
      : undefined;
  const payload = cleanForFirestore({
    uid: record.uid.slice(0, 128),
    companyId: resolveCompanyId(record.companyId),
    memberId: sanitizeDocId(record.memberId),
    username: record.username.trim().toLowerCase().slice(0, 64),
    displayName: normalizeLegacyBrandText(record.displayName).trim().slice(0, 128),
    role: normalizeCompanyMemberRole(record.role),
    status: record.status === 'revoked' ? 'revoked' : 'active',
    email: record.email
      ? normalizeLegacyBrandText(record.email).trim().toLowerCase().slice(0, 200)
      : undefined,
    canApprovePOs: typeof record.canApprovePOs === 'boolean' ? record.canApprovePOs : undefined,
    canManageCompliance:
      typeof record.canManageCompliance === 'boolean' ? record.canManageCompliance : undefined,
    isReadOnlyClientApprover:
      typeof record.isReadOnlyClientApprover === 'boolean'
        ? record.isReadOnlyClientApprover
        : undefined,
    tradeTags: cleanTags(record.tradeTags),
    siteIds: cleanTags(record.siteIds),
    createdAt: (record.createdAt || new Date().toISOString()).slice(0, 64),
    updatedAt: (record.updatedAt || new Date().toISOString()).slice(0, 64),
  });
  try {
    await setDoc(doc(db, USER_MEMBERSHIPS_PATH, record.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${USER_MEMBERSHIPS_PATH}/${record.uid}`);
  }
}

export async function revokeUserMembership(uid: string): Promise<void> {
  if (!uid) return;
  try {
    await deleteDoc(doc(db, USER_MEMBERSHIPS_PATH, uid));
  } catch (err) {
    console.warn('Could not delete user membership record:', err);
  }
}

/**
 * Ensures a signed-in PIN user has a verified /user_memberships/{uid} binding in Firestore
 * matching their company roster entry so Firestore Security Rules grant isolated company access.
 */
export async function ensurePinUserMembership(
  user: User,
  member: ManagedTeamMember,
  companyId: string
): Promise<UserMembershipRecord> {
  const cid = resolveCompanyId(companyId);
  const existing = await fetchUserMembership(user.uid);
  if (existing && existing.companyId === cid && existing.status === 'active') {
    return existing;
  }

  const nowIso = new Date().toISOString();
  const membership: UserMembershipRecord = {
    uid: user.uid,
    companyId: cid,
    memberId: sanitizeDocId(member.id),
    username: member.username.trim().toLowerCase(),
    displayName: member.name.trim(),
    role: normalizeCompanyMemberRole(member.role),
    status: 'active',
    email: user.email || buildPinSyntheticEmail(member.username, cid),
    canApprovePOs: member.canApprovePOs,
    canManageCompliance: member.canManageCompliance,
    isReadOnlyClientApprover: member.isReadOnlyClientApprover,
    tradeTags: member.tradeTags,
    siteIds: member.siteIds,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  await upsertUserMembership(membership);
  return membership;
}

// Cloud Purge Mutex Lock to avoid race conditions with real-time listeners during deletion
let isCloudPurgeActive = false;

export function setCloudPurgeActive(active: boolean, companyId?: string): void {
  isCloudPurgeActive = active;
  if (typeof localStorage !== 'undefined') {
    const key = scopedStorageKey('jam_college_purge_in_progress', companyId);
    if (active) {
      localStorage.setItem(key, 'true');
    } else {
      localStorage.removeItem(key);
    }
  }
}

export function isCloudPurgeInProgress(companyId?: string): boolean {
  if (isCloudPurgeActive) return true;
  if (typeof localStorage !== 'undefined') {
    const key = scopedStorageKey('jam_college_purge_in_progress', companyId);
    return localStorage.getItem(key) === 'true';
  }
  return false;
}

// Assets Real-Time Synchronization
const ASSETS_PATH = 'assets';

export function subscribeToAssets(
  onData: (assets: AssetItem[]) => void,
  onError?: (error: Error) => void,
  companyId?: string
): Unsubscribe {
  const cid = resolveCompanyId(companyId);
  const assetsQuery = query(companyCollectionRef(ASSETS_PATH, cid), limit(1500));
  return onSnapshot(
    assetsQuery,
    (snapshot) => {
      if (isCloudPurgeInProgress(cid)) {
        return;
      }
      const items: AssetItem[] = [];
      snapshot.forEach((docSnap) => {
        const raw = docSnap.data() as Record<string, unknown>;
        if ('costCentre' in raw) {
          const clean = { ...raw };
          delete clean.costCentre;
          items.push(clean as unknown as AssetItem);
        } else {
          items.push(raw as unknown as AssetItem);
        }
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, companyPathLabel(ASSETS_PATH, cid));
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
  if (data instanceof Timestamp || data instanceof Date) {
    return data;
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

export async function saveAssetToCloud(
  asset: AssetItem,
  authorName?: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(asset.id);
  const docRef = companyDocRef(ASSETS_PATH, safeId, cid);
  const payload = cleanForFirestore({
    ...asset,
    id: safeId,
    updatedAt: asset.updatedAt || new Date().toISOString(),
    updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
    orgId: cid,
  }) as Record<string, unknown>;
  delete payload.costCentre;
  payload.costCentre = deleteField();
  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${companyPathLabel(ASSETS_PATH, cid)}/${safeId}`);
  }
}

export async function deleteAssetFromCloud(assetId: string, companyId?: string): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(assetId);
  const docRef = companyDocRef(ASSETS_PATH, safeId, cid);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${companyPathLabel(ASSETS_PATH, cid)}/${safeId}`);
  }
}

export async function seedAssetsToCloud(
  assets: AssetItem[],
  authorName?: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const batchSize = 400;
  for (let i = 0; i < assets.length; i += batchSize) {
    const chunk = assets.slice(i, i + batchSize);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const safeId = sanitizeDocId(item.id);
      const docRef = companyDocRef(ASSETS_PATH, safeId, cid);
      const payload = cleanForFirestore({
        ...item,
        id: safeId,
        updatedAt: item.updatedAt || new Date().toISOString(),
        updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
        orgId: cid,
      }) as Record<string, unknown>;
      delete payload.costCentre;
      payload.costCentre = deleteField();
      batch.set(docRef, payload, { merge: true });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, companyPathLabel(ASSETS_PATH, cid));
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
        orgId: resolveCompanyId(),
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

/**
 * Extracts Compliance & Risk Intelligence attributes (SFG20, BSRIA risk, PPM schedule, permits, CLOC, maintenance logs)
 * from the Asset Register so they can be backed up and restored independently of physical register records.
 */
export function extractComplianceRiskItems(assets: AssetItem[]): ComplianceRiskSnapshotItem[] {
  return assets.map((a) => ({
    id: sanitizeDocId(a.id),
    assetId: a.id,
    assetCode: a.assetCode,
    assetDescription: a.assetDescription,
    building: a.building,
    assetSystem: a.assetSystem,
    sfg20Tier: a.sfg20Tier,
    sfg20Code: a.sfg20Code || '',
    bsriaRisk: a.bsriaRisk,
    bsriaScore: a.bsriaScore,
    ppmFrequency: a.ppmFrequency || 'None',
    lastCompletedDate: a.lastCompletedDate || '',
    nextDueDate: a.nextDueDate || '',
    assignedTo: a.assignedTo || '',
    permitRequired: a.permitRequired || '',
    estimatedHours: a.estimatedHours,
    maintenanceNotes: a.maintenanceNotes || '',
    clocOwner: a.clocOwner || '',
    maintenanceLogs: a.maintenanceLogs || [],
    updatedAt: a.updatedAt || new Date().toISOString(),
  }));
}

/**
 * Merges Compliance & Risk Intelligence records back onto matching assets without overwriting core Register details.
 */
export function applyComplianceRiskItemsToAssets(
  assets: AssetItem[],
  items: ComplianceRiskSnapshotItem[]
): AssetItem[] {
  const byAssetId = new Map<string, ComplianceRiskSnapshotItem>();
  const byAssetCode = new Map<string, ComplianceRiskSnapshotItem>();

  items.forEach((item) => {
    if (item.assetId) byAssetId.set(item.assetId, item);
    if (item.assetCode) byAssetCode.set(item.assetCode.toLowerCase().trim(), item);
  });

  const nowIso = new Date().toISOString();

  return assets.map((asset) => {
    const matched =
      byAssetId.get(asset.id) ||
      byAssetCode.get((asset.assetCode || '').toLowerCase().trim());

    if (!matched) return asset;

    return {
      ...asset,
      sfg20Tier: matched.sfg20Tier || asset.sfg20Tier,
      sfg20Code: matched.sfg20Code !== undefined ? matched.sfg20Code : asset.sfg20Code,
      bsriaRisk: matched.bsriaRisk || asset.bsriaRisk,
      bsriaScore: matched.bsriaScore !== undefined ? matched.bsriaScore : asset.bsriaScore,
      ppmFrequency: matched.ppmFrequency || asset.ppmFrequency,
      lastCompletedDate: matched.lastCompletedDate !== undefined ? matched.lastCompletedDate : asset.lastCompletedDate,
      nextDueDate: matched.nextDueDate !== undefined ? matched.nextDueDate : asset.nextDueDate,
      assignedTo: matched.assignedTo !== undefined ? matched.assignedTo : asset.assignedTo,
      permitRequired: matched.permitRequired !== undefined ? matched.permitRequired : asset.permitRequired,
      estimatedHours: matched.estimatedHours !== undefined ? matched.estimatedHours : asset.estimatedHours,
      maintenanceNotes: matched.maintenanceNotes !== undefined ? matched.maintenanceNotes : asset.maintenanceNotes,
      clocOwner: matched.clocOwner !== undefined ? matched.clocOwner : asset.clocOwner,
      maintenanceLogs: matched.maintenanceLogs !== undefined ? matched.maintenanceLogs : asset.maintenanceLogs,
      updatedAt: nowIso,
    };
  });
}

export async function seedPpmSchedulesToCloud(
  schedules: PpmScheduleItem[],
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const batchSize = 400;
  for (let i = 0; i < schedules.length; i += batchSize) {
    const chunk = schedules.slice(i, i + batchSize);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const safeId = sanitizeDocId(item.id || item.assetId);
      const docRef = companyDocRef(PPM_SCHEDULES_PATH, safeId, cid);
      const payload = cleanForFirestore({
        ...item,
        id: safeId,
        updatedAt: item.updatedAt || new Date().toISOString(),
        updatedBy: auth.currentUser?.email || 'Estates Team',
        orgId: cid,
      });
      batch.set(docRef, payload, { merge: true });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, companyPathLabel(PPM_SCHEDULES_PATH, cid));
    }
  }
}

export async function fetchPpmSchedulesFromCloud(companyId?: string): Promise<PpmScheduleItem[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(PPM_SCHEDULES_PATH, cid), limit(1500))
    );
    const items: PpmScheduleItem[] = [];
    snapshot.forEach((docSnap) => {
      items.push(docSnap.data() as PpmScheduleItem);
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, companyPathLabel(PPM_SCHEDULES_PATH, cid));
  }
}

export async function getCloudPpmScheduleCount(companyId?: string): Promise<number> {
  const cid = resolveCompanyId(companyId);
  try {
    const snap = await getCountFromServer(companyCollectionRef(PPM_SCHEDULES_PATH, cid));
    return snap.data().count;
  } catch (error) {
    console.warn('Could not read PPM schedule count from cloud:', error);
    return 0;
  }
}

export function subscribeToContractors(
  onData: (contractors: ContractorSupplier[]) => void,
  onError?: (error: Error) => void,
  companyId?: string
): Unsubscribe {
  const cid = resolveCompanyId(companyId);
  const contractorsQuery = query(companyCollectionRef(CONTRACTORS_PATH, cid), limit(500));
  return onSnapshot(
    contractorsQuery,
    (snapshot) => {
      if (isCloudPurgeInProgress(cid)) {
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
        handleFirestoreError(error, OperationType.GET, companyPathLabel(CONTRACTORS_PATH, cid));
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function saveContractorToCloud(
  contractor: ContractorSupplier,
  authorName?: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(contractor.id);
  const docRef = companyDocRef(CONTRACTORS_PATH, safeId, cid);
  const payload = cleanForFirestore({
    ...contractor,
    id: safeId,
    updatedAt: contractor.updatedAt || new Date().toISOString(),
    updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
    orgId: cid,
  });
  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${companyPathLabel(CONTRACTORS_PATH, cid)}/${safeId}`);
  }
}

export async function deleteContractorFromCloud(contractorId: string, companyId?: string): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(contractorId);
  const docRef = companyDocRef(CONTRACTORS_PATH, safeId, cid);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${companyPathLabel(CONTRACTORS_PATH, cid)}/${safeId}`);
  }
}

export async function seedContractorsToCloud(
  contractors: ContractorSupplier[],
  authorName?: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const batch = writeBatch(db);
  for (const c of contractors) {
    const safeId = sanitizeDocId(c.id);
    const docRef = companyDocRef(CONTRACTORS_PATH, safeId, cid);
    const payload = cleanForFirestore({
      ...c,
      id: safeId,
      updatedAt: c.updatedAt || new Date().toISOString(),
      updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
      orgId: cid,
    });
    batch.set(docRef, payload, { merge: true });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, companyPathLabel(CONTRACTORS_PATH, cid));
  }
}

// Fetch all assets from cloud on-demand
export async function fetchAssetsFromCloud(companyId?: string): Promise<AssetItem[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(ASSETS_PATH, cid), limit(1500))
    );
    const items: AssetItem[] = [];
    snapshot.forEach((docSnap) => {
      const raw = docSnap.data() as Record<string, unknown>;
      if ('costCentre' in raw) {
        const clean = { ...raw };
        delete clean.costCentre;
        items.push(clean as unknown as AssetItem);
      } else {
        items.push(raw as unknown as AssetItem);
      }
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, companyPathLabel(ASSETS_PATH, cid));
  }
}

// Fetch all contractors from cloud on-demand
export async function fetchContractorsFromCloud(companyId?: string): Promise<ContractorSupplier[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(CONTRACTORS_PATH, cid), limit(500))
    );
    const items: ContractorSupplier[] = [];
    snapshot.forEach((docSnap) => {
      items.push(docSnap.data() as ContractorSupplier);
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, companyPathLabel(CONTRACTORS_PATH, cid));
  }
}

// Check collection counts via lightweight server-side aggregation (1 read instead of downloading full collections)
export async function getCloudAssetCount(companyId?: string): Promise<number> {
  const cid = resolveCompanyId(companyId);
  try {
    const snap = await getCountFromServer(companyCollectionRef(ASSETS_PATH, cid));
    return snap.data().count;
  } catch (error) {
    console.warn('Could not read asset count from cloud:', error);
    return 0;
  }
}

export async function getCloudContractorCount(companyId?: string): Promise<number> {
  const cid = resolveCompanyId(companyId);
  try {
    const snap = await getCountFromServer(companyCollectionRef(CONTRACTORS_PATH, cid));
    return snap.data().count;
  } catch (error) {
    console.warn('Could not read contractor count from cloud:', error);
    return 0;
  }
}

export async function getCloudCalloutsCount(companyId?: string): Promise<number> {
  const cid = resolveCompanyId(companyId);
  try {
    const snap = await getCountFromServer(companyCollectionRef(CALLOUTS_PATH, cid));
    return snap.data().count;
  } catch (error) {
    console.warn('Could not read callouts count from cloud:', error);
    return 0;
  }
}

export async function getCloudChangeLogsCount(companyId?: string): Promise<number> {
  const cid = resolveCompanyId(companyId);
  try {
    const snap = await getCountFromServer(companyCollectionRef(CHANGELOG_PATH, cid));
    return snap.data().count;
  } catch (error) {
    console.warn('Could not read change log count from cloud:', error);
    return 0;
  }
}

export async function getCloudPersonalJobsCount(ownerUid: string, companyId?: string): Promise<number> {
  if (!ownerUid) return 0;
  const cid = resolveCompanyId(companyId);
  try {
    const q = query(companyCollectionRef(PERSONAL_JOBS_PATH, cid), where('ownerUid', '==', ownerUid));
    const snap = await getCountFromServer(q);
    return snap.data().count;
  } catch (error) {
    console.warn('Could not read personal jobs count from cloud:', error);
    return 0;
  }
}

export async function getCloudTeamMembersCount(companyId?: string): Promise<number> {
  const cid = resolveCompanyId(companyId);
  try {
    const snap = await getCountFromServer(companyCollectionRef(TEAM_MEMBERS_PATH, cid));
    return snap.data().count;
  } catch (error) {
    console.warn('Could not read team members count from cloud:', error);
    return 0;
  }
}

// Snapshots Firestore Integration (3 isolated collections: shared /snapshots, private /personal_job_snapshots, Admin-only /admin_snapshots)
const SNAPSHOTS_PATH = 'snapshots';
const PERSONAL_JOB_SNAPSHOTS_PATH = 'personal_job_snapshots';
const ADMIN_SNAPSHOTS_PATH = 'admin_snapshots';

function buildSharedSnapshotPayload(
  snapshot: DatabaseSnapshot,
  safeId: string,
  companyId: string
): Record<string, unknown> {
  const nowIso = new Date().toISOString().slice(0, 64);
  const sharedIncluded = (snapshot.includedSections || []).filter(
    (s) => s !== 'my_jobs' && s !== 'users'
  );
  const sharedBackupType =
    snapshot.backupType === 'my_jobs' || snapshot.backupType === 'users'
      ? 'all'
      : snapshot.backupType || 'all';

  return cleanForFirestore({
    id: safeId,
    fileName: (snapshot.fileName || `estates_cafm_backup_${snapshot.snapshotDate}.json`).slice(0, 128),
    snapshotDate: (snapshot.snapshotDate || nowIso.slice(0, 10)).slice(0, 32),
    createdAt: (snapshot.createdAt || nowIso).slice(0, 64),
    updatedAt: nowIso,
    version: (snapshot.version || '3.0.0').slice(0, 32),
    organization: (snapshot.organization || 'Estates CAFM').slice(0, 128),
    companyId,
    assetsCount: typeof snapshot.assetsCount === 'number' ? snapshot.assetsCount : (snapshot.assets?.length || 0),
    contractorsCount: typeof snapshot.contractorsCount === 'number' ? snapshot.contractorsCount : (snapshot.contractors?.length || 0),
    ppmScheduleCount: typeof snapshot.ppmScheduleCount === 'number' ? snapshot.ppmScheduleCount : (snapshot.ppmScheduleItems?.length || 0),
    complianceRiskCount: typeof snapshot.complianceRiskCount === 'number' ? snapshot.complianceRiskCount : (snapshot.complianceRiskItems?.length || 0),
    calloutsCount: typeof snapshot.calloutsCount === 'number' ? snapshot.calloutsCount : (snapshot.callouts?.length || 0),
    changeLogCount: typeof snapshot.changeLogCount === 'number' ? snapshot.changeLogCount : (snapshot.changeLogEntries?.length || 0),
    fileSizeBytes: typeof snapshot.fileSizeBytes === 'number' ? snapshot.fileSizeBytes : 0,
    target: (snapshot.target || 'firestore_cloud').slice(0, 64),
    backupType: sharedBackupType,
    includedSections: sharedIncluded.length > 0 ? sharedIncluded.slice(0, 12) : undefined,
    triggeredBy: (snapshot.triggeredBy || 'Estates Staff').slice(0, 128),
    autoTriggered: Boolean(snapshot.autoTriggered),
    orgId: companyId,
    stats: snapshot.stats,
    metadata: snapshot.metadata,
    assets: snapshot.assets || [],
    contractors: snapshot.contractors || [],
    ppmScheduleItems: snapshot.ppmScheduleItems || [],
    complianceRiskItems: snapshot.complianceRiskItems || [],
    callouts: snapshot.callouts || [],
    changeLogEntries: snapshot.changeLogEntries || [],
  });
}

function buildPersonalJobSnapshotPayload(
  snapshot: DatabaseSnapshot,
  safeId: string,
  ownerUid: string,
  companyId: string
): Record<string, unknown> {
  const nowIso = new Date().toISOString().slice(0, 64);
  const ownedJobs = (snapshot.personalJobs || [])
    .filter((j) => j.ownerUid === ownerUid)
    .slice(0, 500);

  return cleanForFirestore({
    id: safeId,
    ownerUid: ownerUid.slice(0, 128),
    ownerName: (snapshot.ownerName || snapshot.triggeredBy || 'Estates Staff').slice(0, 128),
    companyId,
    fileName: (snapshot.fileName || `estates_cafm_my_jobs_backup_${snapshot.snapshotDate}.json`).slice(0, 128),
    snapshotDate: (snapshot.snapshotDate || nowIso.slice(0, 10)).slice(0, 32),
    createdAt: (snapshot.createdAt || nowIso).slice(0, 64),
    updatedAt: nowIso,
    version: (snapshot.version || '3.0.0').slice(0, 32),
    organization: (snapshot.organization || 'Estates CAFM').slice(0, 128),
    fileSizeBytes: typeof snapshot.fileSizeBytes === 'number' ? snapshot.fileSizeBytes : 0,
    target: (snapshot.target || 'firestore_cloud').slice(0, 64),
    triggeredBy: (snapshot.triggeredBy || 'Estates Staff').slice(0, 128),
    autoTriggered: Boolean(snapshot.autoTriggered),
    backupType: 'my_jobs',
    includedSections: ['my_jobs'],
    personalJobsCount: ownedJobs.length,
    personalJobs: ownedJobs,
    metadata: snapshot.metadata,
  });
}

function buildAdminUsersSnapshotPayload(
  snapshot: DatabaseSnapshot,
  safeId: string,
  companyId: string
): Record<string, unknown> {
  const nowIso = new Date().toISOString().slice(0, 64);
  const members = (snapshot.teamMembers || []).slice(0, 500);

  return cleanForFirestore({
    id: safeId,
    companyId,
    fileName: (snapshot.fileName || `estates_cafm_users_backup_${snapshot.snapshotDate}.json`).slice(0, 128),
    snapshotDate: (snapshot.snapshotDate || nowIso.slice(0, 10)).slice(0, 32),
    createdAt: (snapshot.createdAt || nowIso).slice(0, 64),
    updatedAt: nowIso,
    version: (snapshot.version || '3.0.0').slice(0, 32),
    organization: (snapshot.organization || 'Estates CAFM').slice(0, 128),
    fileSizeBytes: typeof snapshot.fileSizeBytes === 'number' ? snapshot.fileSizeBytes : 0,
    target: (snapshot.target || 'firestore_cloud').slice(0, 64),
    triggeredBy: (snapshot.triggeredBy || 'Estates Administrator').slice(0, 128),
    autoTriggered: Boolean(snapshot.autoTriggered),
    backupType: 'users',
    includedSections: ['users'],
    usersCount: members.length,
    teamMembers: members,
    metadata: snapshot.metadata,
  });
}

export async function saveSnapshotToCloud(
  snapshot: DatabaseSnapshot,
  options?: { ownerUid?: string; isAdmin?: boolean; companyId?: string }
): Promise<void> {
  const cid = resolveCompanyId(options?.companyId || snapshot.companyId);
  const safeId = sanitizeDocId(snapshot.id);
  const scope = snapshot.backupType || 'all';
  const effectiveUid = options?.ownerUid || snapshot.ownerUid || auth.currentUser?.uid;

  // Strictly route private My Jobs backups to company + owner-isolated collection
  if (scope === 'my_jobs') {
    if (!effectiveUid) {
      throw new Error('You must be signed in to upload private My Jobs backups to Cloud DB.');
    }
    const payload = buildPersonalJobSnapshotPayload(snapshot, safeId, effectiveUid, cid);
    const docRef = companyDocRef(PERSONAL_JOB_SNAPSHOTS_PATH, safeId, cid);
    try {
      await setDoc(docRef, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${companyPathLabel(PERSONAL_JOB_SNAPSHOTS_PATH, cid)}/${safeId}`);
    }
    return;
  }

  // Strictly route Admin-only Users roster backups to company-scoped admin_snapshots collection
  if (scope === 'users') {
    if (!options?.isAdmin) {
      throw new Error('Only a Company or Platform Administrator can upload Users roster backups to Cloud DB.');
    }
    const payload = buildAdminUsersSnapshotPayload(snapshot, safeId, cid);
    const docRef = companyDocRef(ADMIN_SNAPSHOTS_PATH, safeId, cid);
    try {
      await setDoc(docRef, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${companyPathLabel(ADMIN_SNAPSHOTS_PATH, cid)}/${safeId}`);
    }
    return;
  }

  // Shared snapshot (register, compliance_risk, contractors, callouts, changelog, all, or legacy)
  const sharedPayload = buildSharedSnapshotPayload(snapshot, safeId, cid);
  const sharedDocRef = companyDocRef(SNAPSHOTS_PATH, safeId, cid);
  try {
    await setDoc(sharedDocRef, sharedPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${companyPathLabel(SNAPSHOTS_PATH, cid)}/${safeId}`);
  }

  // When uploading an "All Sections" backup, also isolate My Jobs & Users into their secure collections
  if (scope === 'all' || scope === 'full') {
    const companionWrites: Promise<void>[] = [];

    if (effectiveUid && snapshot.personalJobs && snapshot.personalJobs.length > 0) {
      const privateId = sanitizeDocId(`${safeId}-my-jobs`);
      const privatePayload = buildPersonalJobSnapshotPayload(
        {
          ...snapshot,
          id: privateId,
          fileName: snapshot.fileName.replace(/all_sections|db_snapshot/, 'my_jobs_backup'),
          backupType: 'my_jobs',
          ownerUid: effectiveUid,
        },
        privateId,
        effectiveUid,
        cid
      );
      companionWrites.push(
        setDoc(companyDocRef(PERSONAL_JOB_SNAPSHOTS_PATH, privateId, cid), privatePayload).catch((err) => {
          console.warn('Could not save paired private My Jobs cloud snapshot:', err);
        })
      );
    }

    if (options?.isAdmin && snapshot.teamMembers && snapshot.teamMembers.length > 0) {
      const adminId = sanitizeDocId(`${safeId}-users`);
      const adminPayload = buildAdminUsersSnapshotPayload(
        {
          ...snapshot,
          id: adminId,
          fileName: snapshot.fileName.replace(/all_sections|db_snapshot/, 'users_backup'),
          backupType: 'users',
        },
        adminId,
        cid
      );
      companionWrites.push(
        setDoc(companyDocRef(ADMIN_SNAPSHOTS_PATH, adminId, cid), adminPayload).catch((err) => {
          console.warn('Could not save paired Admin Users cloud snapshot:', err);
        })
      );
    }

    if (companionWrites.length > 0) {
      await Promise.all(companionWrites);
    }
  }
}

export async function fetchSnapshotsFromCloud(options?: {
  ownerUid?: string;
  isAdmin?: boolean;
  companyId?: string;
}): Promise<DatabaseSnapshot[]> {
  const cid = resolveCompanyId(options?.companyId);
  const effectiveUid = options?.ownerUid || auth.currentUser?.uid;
  const items: DatabaseSnapshot[] = [];

  // 1. Fetch shared company snapshots (bounded)
  try {
    const sharedSnap = await getDocs(query(companyCollectionRef(SNAPSHOTS_PATH, cid), limit(50)));
    sharedSnap.forEach((docSnap) => {
      const data = docSnap.data() as DatabaseSnapshot;
      items.push({ ...data, companyId: data.companyId || cid });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, companyPathLabel(SNAPSHOTS_PATH, cid));
  }

  // 2. Fetch strictly private My Jobs snapshots for the signed-in user only (bounded)
  if (effectiveUid) {
    try {
      const privateQuery = query(
        companyCollectionRef(PERSONAL_JOB_SNAPSHOTS_PATH, cid),
        where('ownerUid', '==', effectiveUid),
        limit(50)
      );
      const privateSnap = await getDocs(privateQuery);
      privateSnap.forEach((docSnap) => {
        const raw = docSnap.data() as Partial<DatabaseSnapshot>;
        if (raw && raw.ownerUid === effectiveUid) {
          items.push({
            id: raw.id || docSnap.id,
            fileName: raw.fileName || `estates_cafm_my_jobs_backup_${raw.snapshotDate || ''}.json`,
            snapshotDate: raw.snapshotDate || '',
            createdAt: raw.createdAt || new Date().toISOString(),
            version: raw.version || '3.0.0',
            organization: raw.organization || 'Estates CAFM',
            companyId: raw.companyId || cid,
            backupType: 'my_jobs',
            includedSections: ['my_jobs'],
            ownerUid: raw.ownerUid,
            ownerName: raw.ownerName,
            assetsCount: 0,
            contractorsCount: 0,
            personalJobsCount: raw.personalJobsCount ?? raw.personalJobs?.length ?? 0,
            fileSizeBytes: raw.fileSizeBytes,
            target: raw.target || 'firestore_cloud',
            triggeredBy: raw.triggeredBy || raw.ownerName || 'Private User',
            autoTriggered: raw.autoTriggered,
            assets: [],
            contractors: [],
            personalJobs: (raw.personalJobs || []).filter((j) => j.ownerUid === effectiveUid),
            metadata: raw.metadata,
          });
        }
      });
    } catch (err) {
      console.warn('Could not fetch private My Jobs snapshots from cloud:', err);
    }
  }

  // 3. Fetch Administrator-only Users roster snapshots (bounded)
  if (options?.isAdmin) {
    try {
      const adminSnap = await getDocs(query(companyCollectionRef(ADMIN_SNAPSHOTS_PATH, cid), limit(50)));
      adminSnap.forEach((docSnap) => {
        const raw = docSnap.data() as Partial<DatabaseSnapshot>;
        if (raw) {
          items.push({
            id: raw.id || docSnap.id,
            fileName: raw.fileName || `estates_cafm_users_backup_${raw.snapshotDate || ''}.json`,
            snapshotDate: raw.snapshotDate || '',
            createdAt: raw.createdAt || new Date().toISOString(),
            version: raw.version || '3.0.0',
            organization: raw.organization || 'Estates CAFM',
            companyId: raw.companyId || cid,
            backupType: 'users',
            includedSections: ['users'],
            assetsCount: 0,
            contractorsCount: 0,
            usersCount: raw.usersCount ?? raw.teamMembers?.length ?? 0,
            fileSizeBytes: raw.fileSizeBytes,
            target: raw.target || 'firestore_cloud',
            triggeredBy: raw.triggeredBy || 'Estates Administrator',
            autoTriggered: raw.autoTriggered,
            assets: [],
            contractors: [],
            teamMembers: raw.teamMembers || [],
            metadata: raw.metadata,
          });
        }
      });
    } catch (err) {
      console.warn('Could not fetch Admin Users snapshots from cloud:', err);
    }
  }

  return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function deleteSnapshotFromCloud(
  snapshotOrId: DatabaseSnapshot | string,
  companyId?: string
): Promise<void> {
  const isObj = typeof snapshotOrId !== 'string';
  const cid = resolveCompanyId(companyId || (isObj ? snapshotOrId.companyId : undefined));
  const safeId = sanitizeDocId(isObj ? snapshotOrId.id : snapshotOrId);
  const scope = isObj ? snapshotOrId.backupType : undefined;

  const targetCollection =
    scope === 'my_jobs'
      ? PERSONAL_JOB_SNAPSHOTS_PATH
      : scope === 'users'
      ? ADMIN_SNAPSHOTS_PATH
      : SNAPSHOTS_PATH;

  const docRef = companyDocRef(targetCollection, safeId, cid);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${companyPathLabel(targetCollection, cid)}/${safeId}`);
  }
}

/**
 * Permanently deletes all documents from a specific company-scoped Firestore collection in batched operations.
 */
export async function purgeCollectionFromCloud(
  collectionName: string,
  companyId?: string
): Promise<number> {
  const cid = resolveCompanyId(companyId);
  try {
    const colRef = companyCollectionRef(collectionName, cid);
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
    handleFirestoreError(error, OperationType.DELETE, companyPathLabel(collectionName, cid));
  }
}

/**
 * Permanently purges all operational collections for the active company from Firestore Cloud DB.
 */
export async function purgeAllCloudData(companyId?: string): Promise<{
  assets: number;
  ppmSchedules: number;
  contractors: number;
  snapshots: number;
  changelogs: number;
}> {
  const cid = resolveCompanyId(companyId);
  setCloudPurgeActive(true, cid);
  try {
    const [assets, ppmSchedules, contractors, snapshots, changelogs] = await Promise.all([
      purgeCollectionFromCloud(ASSETS_PATH, cid),
      purgeCollectionFromCloud(PPM_SCHEDULES_PATH, cid),
      purgeCollectionFromCloud(CONTRACTORS_PATH, cid),
      purgeCollectionFromCloud(SNAPSHOTS_PATH, cid),
      purgeCollectionFromCloud(CHANGELOG_PATH, cid),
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
      setCloudPurgeActive(false, cid);
    }, 1500);
  }
}

// Callouts Dedicated Cloud Synchronization
export const CALLOUTS_PATH = 'callouts';

export function subscribeToCallouts(
  onData: (callouts: CalloutRecord[]) => void,
  onError?: (error: Error) => void,
  companyId?: string
): Unsubscribe {
  const cid = resolveCompanyId(companyId);
  const calloutsQuery = query(companyCollectionRef(CALLOUTS_PATH, cid), limit(500));
  return onSnapshot(
    calloutsQuery,
    (snapshot) => {
      if (isCloudPurgeInProgress(cid)) return;
      const items: CalloutRecord[] = [];
      snapshot.forEach((docSnap) => {
        const raw = docSnap.data() as Record<string, unknown>;
        if ('costCentre' in raw) {
          const clean = { ...raw };
          delete clean.costCentre;
          items.push(clean as unknown as CalloutRecord);
        } else {
          items.push(raw as unknown as CalloutRecord);
        }
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, companyPathLabel(CALLOUTS_PATH, cid));
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function saveCalloutToCloud(
  callout: CalloutRecord,
  authorName?: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(callout.id);
  const docRef = companyDocRef(CALLOUTS_PATH, safeId, cid);
  const payload = cleanForFirestore({
    ...callout,
    id: safeId,
    updatedAt: callout.updatedAt || new Date().toISOString(),
    updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
    orgId: cid,
  }) as Record<string, unknown>;
  delete payload.costCentre;
  payload.costCentre = deleteField();
  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${companyPathLabel(CALLOUTS_PATH, cid)}/${safeId}`);
  }
}

export async function deleteCalloutFromCloud(calloutId: string, companyId?: string): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(calloutId);
  const docRef = companyDocRef(CALLOUTS_PATH, safeId, cid);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${companyPathLabel(CALLOUTS_PATH, cid)}/${safeId}`);
  }
}

export async function seedCalloutsToCloud(
  callouts: CalloutRecord[],
  authorName?: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const batchSize = 400;
  for (let i = 0; i < callouts.length; i += batchSize) {
    const chunk = callouts.slice(i, i + batchSize);
    const batch = writeBatch(db);
    for (const c of chunk) {
      const safeId = sanitizeDocId(c.id);
      const docRef = companyDocRef(CALLOUTS_PATH, safeId, cid);
      const payload = cleanForFirestore({
        ...c,
        id: safeId,
        updatedAt: c.updatedAt || new Date().toISOString(),
        updatedBy: authorName || (auth.currentUser?.email ? auth.currentUser.email : 'Estates Team'),
        orgId: cid,
      }) as Record<string, unknown>;
      delete payload.costCentre;
      payload.costCentre = deleteField();
      batch.set(docRef, payload, { merge: true });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, companyPathLabel(CALLOUTS_PATH, cid));
    }
  }
}

export async function fetchCalloutsFromCloud(companyId?: string): Promise<CalloutRecord[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(CALLOUTS_PATH, cid), limit(500))
    );
    const items: CalloutRecord[] = [];
    snapshot.forEach((docSnap) => {
      const raw = docSnap.data() as Record<string, unknown>;
      if ('costCentre' in raw) {
        const clean = { ...raw };
        delete clean.costCentre;
        items.push(clean as unknown as CalloutRecord);
      } else {
        items.push(raw as unknown as CalloutRecord);
      }
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, companyPathLabel(CALLOUTS_PATH, cid));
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

function buildChangeLogPayload(entry: SessionChangeLogEntry, companyId: string): Record<string, unknown> {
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
    orgId: companyId,
  });
}

export function subscribeToChangeLogs(
  onData: (entries: SessionChangeLogEntry[]) => void,
  onError?: (error: Error) => void,
  companyId?: string
): Unsubscribe {
  const cid = resolveCompanyId(companyId);
  const logsQuery = query(companyCollectionRef(CHANGELOG_PATH, cid), limit(300));
  return onSnapshot(
    logsQuery,
    (snapshot) => {
      if (isCloudPurgeInProgress(cid)) return;
      const items: SessionChangeLogEntry[] = [];
      snapshot.forEach((docSnap) => {
        const raw = docSnap.data() as SessionChangeLogEntry;
        items.push({ ...raw, orgId: raw.orgId || cid });
      });
      onData(sortChangeLogsDesc(filterSessionChangesForCompany(items, cid)));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, companyPathLabel(CHANGELOG_PATH, cid));
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function saveChangeLogEntryToCloud(
  entry: SessionChangeLogEntry,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || entry.orgId);
  if (isSuperAdminChangeLogEntry(entry)) return;
  const payload = buildChangeLogPayload(entry, cid);
  const safeId = payload.id as string;
  const docRef = companyDocRef(CHANGELOG_PATH, safeId, cid);
  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${companyPathLabel(CHANGELOG_PATH, cid)}/${safeId}`);
  }
}

export async function seedChangeLogsToCloud(
  entries: SessionChangeLogEntry[],
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeEntries = filterSessionChangesForCompany(entries, cid);
  const batchSize = 400;
  for (let i = 0; i < safeEntries.length; i += batchSize) {
    const chunk = safeEntries.slice(i, i + batchSize);
    const batch = writeBatch(db);
    for (const entry of chunk) {
      const payload = buildChangeLogPayload(entry, cid);
      const safeId = payload.id as string;
      const docRef = companyDocRef(CHANGELOG_PATH, safeId, cid);
      batch.set(docRef, payload, { merge: true });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, companyPathLabel(CHANGELOG_PATH, cid));
    }
  }
}

export async function fetchChangeLogsFromCloud(
  companyId?: string,
  maxCount = 150
): Promise<SessionChangeLogEntry[]> {
  const cid = resolveCompanyId(companyId);
  const safeLimit = Math.max(25, Math.min(300, maxCount));
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(CHANGELOG_PATH, cid), limit(safeLimit))
    );
    const items: SessionChangeLogEntry[] = [];
    snapshot.forEach((docSnap) => {
      const raw = docSnap.data() as SessionChangeLogEntry;
      items.push({ ...raw, orgId: raw.orgId || cid });
    });
    return sortChangeLogsDesc(filterSessionChangesForCompany(items, cid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, companyPathLabel(CHANGELOG_PATH, cid));
  }
}

export async function clearChangeLogsFromCloud(companyId?: string): Promise<number> {
  return purgeCollectionFromCloud(CHANGELOG_PATH, companyId);
}

// Private Personal Job Tracker Synchronization (strictly company + ownerUid-scoped)
export const PERSONAL_JOBS_PATH = 'personal_jobs';

function buildPersonalJobPayload(
  job: PersonalJob,
  ownerUid: string,
  companyId: string
): Record<string, unknown> {
  const safeId = sanitizeDocId(job.id);
  const nowIso = new Date().toISOString().slice(0, 64);
  const dueDateTrimmed = job.dueDate?.trim();
  const notesTrimmed = job.notes?.trim();
  const linkedAssetIdTrimmed = job.linkedAssetId?.trim();
  const linkedAssetCodeTrimmed = job.linkedAssetCode?.trim();
  const linkedBuildingTrimmed = job.linkedBuilding?.trim();
  const ownerMemberIdRaw = job.ownerMemberId?.trim();
  const safeOwnerMemberId = ownerMemberIdRaw ? sanitizeDocId(ownerMemberIdRaw).slice(0, 128) : undefined;
  const ownerUsernameRaw = job.ownerUsername?.trim().toLowerCase();
  const safeOwnerUsername =
    ownerUsernameRaw && /^[a-z0-9._-]{2,64}$/.test(ownerUsernameRaw)
      ? ownerUsernameRaw
      : undefined;
  const assignedByUidTrimmed = job.assignedByUid?.trim();
  const assignedByNameTrimmed = job.assignedByName?.trim();

  return cleanForFirestore({
    id: safeId,
    ownerUid: ownerUid.slice(0, 128),
    ownerName: (job.ownerName || 'Estates Staff').slice(0, 128),
    ownerMemberId: safeOwnerMemberId,
    ownerUsername: safeOwnerUsername,
    assignedByUid: assignedByUidTrimmed ? assignedByUidTrimmed.slice(0, 128) : undefined,
    assignedByName: assignedByNameTrimmed ? assignedByNameTrimmed.slice(0, 128) : undefined,
    companyId,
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
  onError?: (error: Error) => void,
  companyId?: string,
  ownerMemberId?: string
): Unsubscribe {
  const cid = resolveCompanyId(companyId);
  const safeMemberId = ownerMemberId?.trim() ? sanitizeDocId(ownerMemberId.trim()) : '';

  const byUidMap = new Map<string, PersonalJob>();
  const byMemberMap = new Map<string, PersonalJob>();

  const emitMerged = () => {
    const merged = new Map<string, PersonalJob>();
    for (const [id, item] of byMemberMap.entries()) {
      merged.set(id, item);
    }
    for (const [id, item] of byUidMap.entries()) {
      merged.set(id, item);
    }
    onData(Array.from(merged.values()));
  };

  const uidQuery = query(
    companyCollectionRef(PERSONAL_JOBS_PATH, cid),
    where('ownerUid', '==', ownerUid),
    limit(300)
  );

  const unsubUid = onSnapshot(
    uidQuery,
    (snapshot) => {
      byUidMap.clear();
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as PersonalJob;
        if (data && data.ownerUid === ownerUid) {
          byUidMap.set(data.id, data);
        }
      });
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, companyPathLabel(PERSONAL_JOBS_PATH, cid));
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );

  let unsubMember: Unsubscribe | null = null;
  if (safeMemberId) {
    const memberQuery = query(
      companyCollectionRef(PERSONAL_JOBS_PATH, cid),
      where('ownerMemberId', '==', safeMemberId),
      limit(300)
    );
    unsubMember = onSnapshot(
      memberQuery,
      (snapshot) => {
        byMemberMap.clear();
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as PersonalJob;
          if (data && data.ownerMemberId === safeMemberId) {
            byMemberMap.set(data.id, data);
          }
        });
        emitMerged();
      },
      (error) => {
        if (isFirestoreQuotaError(error) && onError) {
          onError(error instanceof Error ? error : new Error(String(error)));
        } else {
          console.warn('Firestore member-assigned personal jobs listener notice:', error);
        }
      }
    );
  }

  return () => {
    unsubUid();
    if (unsubMember) unsubMember();
  };
}

export function subscribeToAssignedPersonalJobs(
  assignedByUid: string,
  onData: (jobs: PersonalJob[]) => void,
  onError?: (error: Error) => void,
  companyId?: string
): Unsubscribe {
  const cid = resolveCompanyId(companyId);
  const q = query(
    companyCollectionRef(PERSONAL_JOBS_PATH, cid),
    where('assignedByUid', '==', assignedByUid),
    limit(300)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PersonalJob[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as PersonalJob;
        if (data && data.assignedByUid === assignedByUid) {
          items.push(data);
        }
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, companyPathLabel(PERSONAL_JOBS_PATH, cid));
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function savePersonalJobToCloud(
  job: PersonalJob,
  ownerUid: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || job.companyId);
  const payload = buildPersonalJobPayload(job, ownerUid, cid);
  const safeId = payload.id as string;
  const docRef = companyDocRef(PERSONAL_JOBS_PATH, safeId, cid);
  try {
    // Use full replace setDoc (without merge) so cleared optional fields (completedAt, dueDate, linkedAsset*) are removed cleanly
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${companyPathLabel(PERSONAL_JOBS_PATH, cid)}/${safeId}`);
  }
}

export async function deletePersonalJobFromCloud(jobId: string, companyId?: string): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(jobId);
  const docRef = companyDocRef(PERSONAL_JOBS_PATH, safeId, cid);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${companyPathLabel(PERSONAL_JOBS_PATH, cid)}/${safeId}`);
  }
}

export async function seedPersonalJobsToCloud(
  jobs: PersonalJob[],
  ownerUid: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const scoped = jobs.filter((j) => j.ownerUid === ownerUid);
  if (scoped.length === 0) return;

  const batchSize = 400;
  for (let i = 0; i < scoped.length; i += batchSize) {
    const chunk = scoped.slice(i, i + batchSize);
    const batch = writeBatch(db);
    for (const job of chunk) {
      const payload = buildPersonalJobPayload(job, ownerUid, cid);
      const safeId = payload.id as string;
      const docRef = companyDocRef(PERSONAL_JOBS_PATH, safeId, cid);
      batch.set(docRef, payload);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, companyPathLabel(PERSONAL_JOBS_PATH, cid));
    }
  }
}

export async function fetchPersonalJobsFromCloud(
  ownerUid: string,
  companyId?: string,
  ownerMemberId?: string
): Promise<PersonalJob[]> {
  const cid = resolveCompanyId(companyId);
  const safeMemberId = ownerMemberId?.trim() ? sanitizeDocId(ownerMemberId.trim()) : '';
  try {
    const q = query(
      companyCollectionRef(PERSONAL_JOBS_PATH, cid),
      where('ownerUid', '==', ownerUid),
      limit(300)
    );
    const snapshot = await getDocs(q);
    const merged = new Map<string, PersonalJob>();
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as PersonalJob;
      if (data && data.ownerUid === ownerUid) {
        merged.set(data.id, data);
      }
    });

    if (safeMemberId) {
      try {
        const memberQuery = query(
          companyCollectionRef(PERSONAL_JOBS_PATH, cid),
          where('ownerMemberId', '==', safeMemberId),
          limit(300)
        );
        const memberSnap = await getDocs(memberQuery);
        memberSnap.forEach((docSnap) => {
          const data = docSnap.data() as PersonalJob;
          if (data && data.ownerMemberId === safeMemberId && !merged.has(data.id)) {
            merged.set(data.id, data);
          }
        });
      } catch (memberErr) {
        console.warn('Could not fetch member-assigned personal jobs:', memberErr);
      }
    }

    return Array.from(merged.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, companyPathLabel(PERSONAL_JOBS_PATH, cid));
  }
}

export async function replacePersonalJobsInCloud(
  jobs: PersonalJob[],
  ownerUid: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  try {
    const existing = await fetchPersonalJobsFromCloud(ownerUid, cid);
    const nextIds = new Set(jobs.map((j) => sanitizeDocId(j.id)));
    const toDelete = existing.filter((e) => !nextIds.has(sanitizeDocId(e.id)));

    if (toDelete.length > 0) {
      const batch = writeBatch(db);
      for (const oldJob of toDelete) {
        batch.delete(companyDocRef(PERSONAL_JOBS_PATH, sanitizeDocId(oldJob.id), cid));
      }
      await batch.commit();
    }
    await seedPersonalJobsToCloud(jobs, ownerUid, cid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, companyPathLabel(PERSONAL_JOBS_PATH, cid));
  }
}

// Company-Scoped Team Members Roster Synchronization
export const TEAM_MEMBERS_PATH = 'team_members';

function buildTeamMemberPayload(
  member: ManagedTeamMember,
  companyId: string
): Record<string, unknown> {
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
  const cleanAuthUid = member.authUid?.trim();
  const cleanEmail = member.email?.trim().toLowerCase();

  const cleanStringList = (vals?: string[]) =>
    Array.isArray(vals)
      ? vals
          .map((v) => String(v || '').trim().slice(0, 64))
          .filter(Boolean)
          .slice(0, 20)
      : undefined;

  return cleanForFirestore({
    id: safeId,
    username: cleanUsername,
    name: cleanName,
    role: normalizeCompanyMemberRole(member.role),
    companyId,
    authUid: cleanAuthUid ? cleanAuthUid.slice(0, 128) : undefined,
    email: cleanEmail ? cleanEmail.slice(0, 200) : undefined,
    status: member.status === 'suspended' ? 'suspended' : 'active',
    jobTitle: cleanJobTitle ? cleanJobTitle.slice(0, 128) : undefined,
    hasPinConfigured:
      typeof member.hasPinConfigured === 'boolean' ? member.hasPinConfigured : undefined,
    canApprovePOs:
      typeof member.canApprovePOs === 'boolean' ? member.canApprovePOs : undefined,
    canManageCompliance:
      typeof member.canManageCompliance === 'boolean' ? member.canManageCompliance : undefined,
    isReadOnlyClientApprover:
      typeof member.isReadOnlyClientApprover === 'boolean'
        ? member.isReadOnlyClientApprover
        : undefined,
    tradeTags: cleanStringList(member.tradeTags),
    siteIds: cleanStringList(member.siteIds),
    createdAt: (member.createdAt || nowIso).slice(0, 64),
    createdBy: cleanCreatedBy ? cleanCreatedBy.slice(0, 128) : undefined,
    updatedAt: (member.updatedAt || nowIso).slice(0, 64),
  });
}

export function subscribeToTeamMembers(
  onData: (members: ManagedTeamMember[]) => void,
  onError?: (error: Error) => void,
  companyId?: string
): Unsubscribe {
  const cid = resolveCompanyId(companyId);
  const teamQuery = query(companyCollectionRef(TEAM_MEMBERS_PATH, cid), limit(200));
  return onSnapshot(
    teamQuery,
    (snapshot) => {
      const items: ManagedTeamMember[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ManagedTeamMember;
        if (data && data.username && data.name) {
          items.push({
            ...data,
            name: normalizeLegacyBrandText(data.name),
            jobTitle: data.jobTitle ? normalizeLegacyBrandText(data.jobTitle) : data.jobTitle,
            email: data.email ? normalizeLegacyBrandText(data.email) : data.email,
            role: normalizeCompanyMemberRole(data.role),
            companyId: data.companyId || cid,
          });
        }
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, companyPathLabel(TEAM_MEMBERS_PATH, cid));
      } catch (handled) {
        if (onError) {
          onError(handled instanceof Error ? handled : new Error(String(handled)));
        }
      }
    }
  );
}

export async function saveTeamMemberToCloud(
  member: ManagedTeamMember,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || member.companyId);
  const payload = buildTeamMemberPayload(member, cid);
  const safeId = payload.id as string;
  const docRef = companyDocRef(TEAM_MEMBERS_PATH, safeId, cid);
  try {
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${companyPathLabel(TEAM_MEMBERS_PATH, cid)}/${safeId}`);
  }
}

export async function deleteTeamMemberFromCloud(
  memberId: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(memberId);
  const docRef = companyDocRef(TEAM_MEMBERS_PATH, safeId, cid);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${companyPathLabel(TEAM_MEMBERS_PATH, cid)}/${safeId}`);
  }
}

export async function seedTeamMembersToCloud(
  members: ManagedTeamMember[],
  companyId?: string
): Promise<void> {
  if (members.length === 0) return;
  const cid = resolveCompanyId(companyId);
  const batch = writeBatch(db);
  for (const member of members) {
    const payload = buildTeamMemberPayload(member, cid);
    const safeId = payload.id as string;
    const docRef = companyDocRef(TEAM_MEMBERS_PATH, safeId, cid);
    batch.set(docRef, payload);
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, companyPathLabel(TEAM_MEMBERS_PATH, cid));
  }
}

export async function fetchTeamMembersFromCloud(companyId?: string): Promise<ManagedTeamMember[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(TEAM_MEMBERS_PATH, cid), limit(200))
    );
    const items: ManagedTeamMember[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as ManagedTeamMember;
      if (data && data.username && data.name) {
        items.push({
          ...data,
          name: normalizeLegacyBrandText(data.name),
          jobTitle: data.jobTitle ? normalizeLegacyBrandText(data.jobTitle) : data.jobTitle,
          email: data.email ? normalizeLegacyBrandText(data.email) : data.email,
          role: normalizeCompanyMemberRole(data.role),
          companyId: data.companyId || cid,
        });
      }
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, companyPathLabel(TEAM_MEMBERS_PATH, cid));
  }
}

export async function replaceTeamMembersInCloud(
  members: ManagedTeamMember[],
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  try {
    const existing = await fetchTeamMembersFromCloud(cid);
    const nextIds = new Set(members.map((m) => sanitizeDocId(m.id)));
    const toDelete = existing.filter((e) => !nextIds.has(sanitizeDocId(e.id)));

    if (toDelete.length > 0) {
      const batch = writeBatch(db);
      for (const oldMember of toDelete) {
        batch.delete(companyDocRef(TEAM_MEMBERS_PATH, sanitizeDocId(oldMember.id), cid));
      }
      await batch.commit();
    }
    await seedTeamMembersToCloud(members, cid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, companyPathLabel(TEAM_MEMBERS_PATH, cid));
  }
}

/**
 * Provisions a new team member's initial 6-digit PIN account using an isolated
 * secondary Firebase App instance so the Administrator's current session stays intact.
 * Uses company-scoped synthetic email so usernames never collide across companies.
 */
export async function provisionPinAccountForUser(
  username: string,
  pin: string,
  companyId?: string
): Promise<{ status: 'created' | 'already_exists'; uid?: string }> {
  const cid = resolveCompanyId(companyId);
  const secondaryAppName = `pin-provisioner-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
  const secondaryAuth = getAuth(secondaryApp);
  const syntheticEmail = buildPinSyntheticEmail(username, cid);

  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, syntheticEmail, pin);
    const createdUid = cred.user.uid;
    await signOut(secondaryAuth);
    return { status: 'created', uid: createdUid };
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      return { status: 'already_exists' };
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

// ============================================================================
// Compliance Certificate & Document Vault (Firestore Metadata)
// ============================================================================
export const DOCUMENTS_PATH = 'documents';

export async function fetchComplianceDocumentsFromCloud(
  companyId?: string
): Promise<ComplianceDocument[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(DOCUMENTS_PATH, cid), limit(500))
    );
    const items: ComplianceDocument[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as ComplianceDocument;
      if (data && data.id && data.title && data.storagePath) {
        items.push({
          ...data,
          orgId: data.orgId || cid,
        });
      }
    });
    return items.sort((a, b) => (b.uploadedAt || '').localeCompare(a.uploadedAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, companyPathLabel(DOCUMENTS_PATH, cid));
  }
}

export async function saveComplianceDocumentToCloud(
  docItem: ComplianceDocument,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || docItem.orgId);
  const safeId = sanitizeDocId(docItem.id);
  const nowIso = new Date().toISOString();
  const payload: ComplianceDocument = {
    ...docItem,
    id: safeId,
    orgId: cid,
    updatedAt: nowIso,
  };
  try {
    await setDoc(
      companyDocRef(DOCUMENTS_PATH, safeId, cid),
      cleanForFirestore(payload)
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${companyPathLabel(DOCUMENTS_PATH, cid)}/${safeId}`
    );
  }
}

export async function deleteComplianceDocumentFromCloud(
  documentId: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(documentId);
  try {
    await deleteDoc(companyDocRef(DOCUMENTS_PATH, safeId, cid));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${companyPathLabel(DOCUMENTS_PATH, cid)}/${safeId}`
    );
  }
}

// ============================================================================
// Multi-Frequency PPM Regimes & SFG20 Checklist Templates
// ============================================================================
export const PPM_REGIMES_PATH = 'ppm_regimes';
export const CHECKLIST_TEMPLATES_PATH = 'checklist_templates';

export async function fetchPpmRegimesFromCloud(companyId?: string): Promise<AssetPpmRegime[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(PPM_REGIMES_PATH, cid), limit(1000))
    );
    const items: AssetPpmRegime[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as AssetPpmRegime;
      if (data && data.id && data.assetId && data.regimeName) {
        items.push({
          ...data,
          orgId: data.orgId || cid,
        });
      }
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, companyPathLabel(PPM_REGIMES_PATH, cid));
  }
}

export async function savePpmRegimeToCloud(
  regime: AssetPpmRegime,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || regime.orgId);
  const safeId = sanitizeDocId(regime.id);
  const payload: AssetPpmRegime = {
    ...regime,
    id: safeId,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(companyDocRef(PPM_REGIMES_PATH, safeId, cid), cleanForFirestore(payload));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${companyPathLabel(PPM_REGIMES_PATH, cid)}/${safeId}`
    );
  }
}

export async function deletePpmRegimeFromCloud(
  regimeId: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(regimeId);
  try {
    await deleteDoc(companyDocRef(PPM_REGIMES_PATH, safeId, cid));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${companyPathLabel(PPM_REGIMES_PATH, cid)}/${safeId}`
    );
  }
}

export async function fetchChecklistTemplatesFromCloud(
  companyId?: string
): Promise<ChecklistTemplate[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(CHECKLIST_TEMPLATES_PATH, cid), limit(200))
    );
    const items: ChecklistTemplate[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as ChecklistTemplate;
      if (data && data.id && data.name && Array.isArray(data.steps)) {
        items.push({
          ...data,
          orgId: data.orgId || cid,
        });
      }
    });
    return items;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      companyPathLabel(CHECKLIST_TEMPLATES_PATH, cid)
    );
  }
}

export async function saveChecklistTemplateToCloud(
  template: ChecklistTemplate,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || template.orgId);
  const safeId = sanitizeDocId(template.id);
  const payload: ChecklistTemplate = {
    ...template,
    id: safeId,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(
      companyDocRef(CHECKLIST_TEMPLATES_PATH, safeId, cid),
      cleanForFirestore(payload)
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${companyPathLabel(CHECKLIST_TEMPLATES_PATH, cid)}/${safeId}`
    );
  }
}

// ============================================================================
// Phase 3: Job Costing, Purchase Orders & Cost Code Budgets
// ============================================================================
export const PURCHASE_ORDERS_PATH = 'purchase_orders';
export const COST_CODES_PATH = 'cost_codes';

export async function fetchPurchaseOrdersFromCloud(
  companyId?: string
): Promise<PurchaseOrderRecord[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(PURCHASE_ORDERS_PATH, cid), limit(1000))
    );
    const items: PurchaseOrderRecord[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as PurchaseOrderRecord;
      if (data && data.id && data.poNumber && data.title) {
        items.push({
          ...data,
          orgId: data.orgId || cid,
          lineItems: Array.isArray(data.lineItems) ? data.lineItems : [],
        });
      }
    });
    return items.sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || ''));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      companyPathLabel(PURCHASE_ORDERS_PATH, cid)
    );
  }
}

export async function savePurchaseOrderToCloud(
  po: PurchaseOrderRecord,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || po.orgId);
  const safeId = sanitizeDocId(po.id);
  const payload: PurchaseOrderRecord = {
    ...po,
    id: safeId,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(
      companyDocRef(PURCHASE_ORDERS_PATH, safeId, cid),
      cleanForFirestore(payload)
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${companyPathLabel(PURCHASE_ORDERS_PATH, cid)}/${safeId}`
    );
  }
}

export async function deletePurchaseOrderFromCloud(
  poId: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(poId);
  try {
    await deleteDoc(companyDocRef(PURCHASE_ORDERS_PATH, safeId, cid));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${companyPathLabel(PURCHASE_ORDERS_PATH, cid)}/${safeId}`
    );
  }
}

export async function fetchCostCodesFromCloud(
  companyId?: string
): Promise<CostCodeBudget[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(COST_CODES_PATH, cid), limit(200))
    );
    const items: CostCodeBudget[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as CostCodeBudget;
      if (data && data.id && data.code && data.name) {
        items.push({
          ...data,
          orgId: data.orgId || cid,
        });
      }
    });
    return items.sort((a, b) => a.code.localeCompare(b.code));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      companyPathLabel(COST_CODES_PATH, cid)
    );
  }
}

export async function saveCostCodeToCloud(
  costCode: CostCodeBudget,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || costCode.orgId);
  const safeId = sanitizeDocId(costCode.id);
  const payload: CostCodeBudget = {
    ...costCode,
    id: safeId,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(
      companyDocRef(COST_CODES_PATH, safeId, cid),
      cleanForFirestore(payload)
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${companyPathLabel(COST_CODES_PATH, cid)}/${safeId}`
    );
  }
}

export async function deleteCostCodeFromCloud(
  costCodeId: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(costCodeId);
  try {
    await deleteDoc(companyDocRef(COST_CODES_PATH, safeId, cid));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${companyPathLabel(COST_CODES_PATH, cid)}/${safeId}`
    );
  }
}

export const QUOTES_PATH = 'quotes';
export const COMMERCIAL_SETTINGS_PATH = 'commercial_settings';
export const COMMERCIAL_VISIBILITY_DOC_ID = 'visibility';

export async function fetchQuotesFromCloud(
  companyId?: string
): Promise<ContractorQuote[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(QUOTES_PATH, cid), limit(1000))
    );
    const items: ContractorQuote[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as ContractorQuote;
      if (data && data.id && data.quoteNumber && data.title) {
        items.push({
          ...data,
          orgId: data.orgId || cid,
          lineItems: Array.isArray(data.lineItems) ? data.lineItems : [],
        });
      }
    });
    return items.sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      companyPathLabel(QUOTES_PATH, cid)
    );
  }
}

export async function saveQuoteToCloud(
  quote: ContractorQuote,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || quote.orgId);
  const safeId = sanitizeDocId(quote.id);
  const payload: ContractorQuote = {
    ...quote,
    id: safeId,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(
      companyDocRef(QUOTES_PATH, safeId, cid),
      cleanForFirestore(payload)
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${companyPathLabel(QUOTES_PATH, cid)}/${safeId}`
    );
  }
}

export async function updateQuoteDecisionInCloud(
  quoteId: string,
  decision: {
    status: ContractorQuote['status'];
    customerDecisionBy?: string;
    customerDecisionAt?: string;
    customerDecisionNotes?: string;
    revisionRequestReason?: string;
    lockedAt?: string;
    updatedAt: string;
  },
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(quoteId);
  const patch: Record<string, unknown> = {
    status: decision.status,
    updatedAt: decision.updatedAt,
  };
  if (decision.customerDecisionBy !== undefined) patch.customerDecisionBy = decision.customerDecisionBy;
  if (decision.customerDecisionAt !== undefined) patch.customerDecisionAt = decision.customerDecisionAt;
  if (decision.customerDecisionNotes !== undefined) {
    patch.customerDecisionNotes = decision.customerDecisionNotes;
  } else {
    patch.customerDecisionNotes = deleteField();
  }
  if (decision.revisionRequestReason !== undefined) {
    patch.revisionRequestReason = decision.revisionRequestReason;
  } else {
    patch.revisionRequestReason = deleteField();
  }
  if (decision.lockedAt !== undefined) {
    patch.lockedAt = decision.lockedAt;
  }
  try {
    await updateDoc(companyDocRef(QUOTES_PATH, safeId, cid), patch);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${companyPathLabel(QUOTES_PATH, cid)}/${safeId}`
    );
  }
}

export async function deleteQuoteFromCloud(
  quoteId: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(quoteId);
  try {
    await deleteDoc(companyDocRef(QUOTES_PATH, safeId, cid));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${companyPathLabel(QUOTES_PATH, cid)}/${safeId}`
    );
  }
}

export async function fetchCommercialVisibilitySettingsFromCloud(
  companyId?: string
): Promise<CommercialVisibilitySettings | null> {
  const cid = resolveCompanyId(companyId);
  try {
    const snap = await getDoc(
      companyDocRef(COMMERCIAL_SETTINGS_PATH, COMMERCIAL_VISIBILITY_DOC_ID, cid)
    );
    if (!snap.exists()) return null;
    const data = snap.data() as CommercialVisibilitySettings;
    return {
      ...data,
      orgId: data.orgId || cid,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${companyPathLabel(COMMERCIAL_SETTINGS_PATH, cid)}/${COMMERCIAL_VISIBILITY_DOC_ID}`
    );
  }
}

export async function saveCommercialVisibilitySettingsToCloud(
  settings: CommercialVisibilitySettings,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || settings.orgId);
  const payload: CommercialVisibilitySettings = {
    ...settings,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(
      companyDocRef(COMMERCIAL_SETTINGS_PATH, COMMERCIAL_VISIBILITY_DOC_ID, cid),
      cleanForFirestore(payload)
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${companyPathLabel(COMMERCIAL_SETTINGS_PATH, cid)}/${COMMERCIAL_VISIBILITY_DOC_ID}`
    );
  }
}

// ============================================================================
// Phase 4: Magic-Link Contractor Portal (Zero-Login External Uploads)
// ============================================================================
export const CONTRACTOR_LINKS_PATH = 'contractor_links';
export const CONTRACTOR_SUBMISSIONS_PATH = 'contractor_submissions';
export const PUBLIC_CONTRACTOR_MAGIC_LINKS_PATH = 'contractor_magic_links';

export async function fetchContractorLinksFromCloud(
  companyId?: string
): Promise<ContractorMagicLink[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(CONTRACTOR_LINKS_PATH, cid), limit(500))
    );
    const items: ContractorMagicLink[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as ContractorMagicLink;
      if (data && data.token && data.title) {
        items.push({ ...data, orgId: data.orgId || cid });
      }
    });
    return items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      companyPathLabel(CONTRACTOR_LINKS_PATH, cid)
    );
  }
}

export async function saveContractorLinkToCloud(
  link: ContractorMagicLink,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || link.orgId);
  const parsedExpiryMs = Date.parse(link.expiresAt);
  const expiryDate = Number.isFinite(parsedExpiryMs)
    ? new Date(parsedExpiryMs)
    : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const payload = {
    ...link,
    orgId: cid,
    expiresAt: expiryDate.toISOString(),
    expiresAtTimestamp: Timestamp.fromDate(expiryDate),
    updatedAt: new Date().toISOString(),
  };
  const cleaned = cleanForFirestore(payload);
  try {
    // Write both the tenant staff index and the exact-match public lookup doc
    await Promise.all([
      setDoc(companyDocRef(CONTRACTOR_LINKS_PATH, link.token, cid), cleaned),
      setDoc(doc(db, PUBLIC_CONTRACTOR_MAGIC_LINKS_PATH, link.token), cleaned),
    ]);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${companyPathLabel(CONTRACTOR_LINKS_PATH, cid)}/${link.token}`
    );
  }
}

export async function deleteContractorLinkFromCloud(
  token: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  try {
    await Promise.all([
      deleteDoc(companyDocRef(CONTRACTOR_LINKS_PATH, token, cid)),
      deleteDoc(doc(db, PUBLIC_CONTRACTOR_MAGIC_LINKS_PATH, token)),
    ]);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${companyPathLabel(CONTRACTOR_LINKS_PATH, cid)}/${token}`
    );
  }
}

/**
 * Public exact-match token fetch for zero-login contractors (never lists other links).
 */
export async function fetchPublicContractorMagicLink(
  token: string
): Promise<ContractorMagicLink | null> {
  if (!/^c_[a-zA-Z0-9]{16,48}$/.test(token)) return null;
  try {
    const snap = await getDoc(doc(db, PUBLIC_CONTRACTOR_MAGIC_LINKS_PATH, token));
    if (!snap.exists()) return null;
    return snap.data() as ContractorMagicLink;
  } catch (error) {
    console.warn('Public contractor magic link fetch warning:', error);
    return null;
  }
}

/**
 * Fetches submissions scoped strictly to a single magic link token.
 */
export async function fetchPublicContractorSubmissionsForToken(
  token: string
): Promise<ContractorPortalSubmission[]> {
  if (!/^c_[a-zA-Z0-9]{16,48}$/.test(token)) return [];
  try {
    const snapshot = await getDocs(
      query(
        collection(db, PUBLIC_CONTRACTOR_MAGIC_LINKS_PATH, token, 'submissions'),
        limit(100)
      )
    );
    const items: ContractorPortalSubmission[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as ContractorPortalSubmission;
      if (data && data.id && data.token === token) {
        items.push(data);
      }
    });
    return items.sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
  } catch (error) {
    console.warn('Public contractor submissions fetch warning:', error);
    return [];
  }
}

/**
 * Public zero-login contractor submission write (strictly pending_review under the active token).
 */
export async function createPublicContractorSubmission(
  submission: ContractorPortalSubmission
): Promise<void> {
  const safeId = sanitizeDocId(submission.id);
  const payload: ContractorPortalSubmission = {
    ...submission,
    id: safeId,
    reviewStatus: 'pending_review',
    updatedAt: new Date().toISOString(),
  };
  await setDoc(
    doc(db, PUBLIC_CONTRACTOR_MAGIC_LINKS_PATH, submission.token, 'submissions', safeId),
    cleanForFirestore(payload)
  );
}

/**
 * Estates staff fetch: aggregates tenant submissions and merges any newly arrived token submissions.
 */
export async function fetchContractorSubmissionsFromCloud(
  links: ContractorMagicLink[],
  companyId?: string
): Promise<ContractorPortalSubmission[]> {
  const cid = resolveCompanyId(companyId);
  const byId = new Map<string, ContractorPortalSubmission>();
  try {
    const tenantSnap = await getDocs(
      query(companyCollectionRef(CONTRACTOR_SUBMISSIONS_PATH, cid), limit(500))
    );
    tenantSnap.forEach((docSnap) => {
      const data = docSnap.data() as ContractorPortalSubmission;
      if (data && data.id) byId.set(data.id, { ...data, orgId: data.orgId || cid });
    });

    // Poll submissions from active AND recently expired (90-day) magic links in batches of 10 (up to 50 links)
    // so companies with >10 open links or late submissions right before expiry never miss contractor uploads.
    const ninetyDaysAgoIso = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const candidateTokens = [...links]
      .filter((l) => l.status === 'active' || (l.expiresAt && l.expiresAt >= ninetyDaysAgoIso))
      .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''))
      .slice(0, 50)
      .map((l) => l.token);

    for (let i = 0; i < candidateTokens.length; i += 10) {
      const batchTokens = candidateTokens.slice(i, i + 10);
      const tokenResults = await Promise.all(
        batchTokens.map((t) => fetchPublicContractorSubmissionsForToken(t))
      );
      for (const list of tokenResults) {
        for (const sub of list) {
          const existing = byId.get(sub.id);
          if (!existing || (sub.updatedAt || '') > (existing.updatedAt || '')) {
            byId.set(sub.id, sub);
          }
        }
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      (b.submittedAt || '').localeCompare(a.submittedAt || '')
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      companyPathLabel(CONTRACTOR_SUBMISSIONS_PATH, cid)
    );
  }
}

export async function saveContractorSubmissionReviewToCloud(
  submission: ContractorPortalSubmission,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || submission.orgId);
  const safeId = sanitizeDocId(submission.id);
  const payload: ContractorPortalSubmission = {
    ...submission,
    id: safeId,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  const cleaned = cleanForFirestore(payload);
  try {
    await Promise.all([
      setDoc(companyDocRef(CONTRACTOR_SUBMISSIONS_PATH, safeId, cid), cleaned),
      setDoc(
        doc(db, PUBLIC_CONTRACTOR_MAGIC_LINKS_PATH, submission.token, 'submissions', safeId),
        cleaned
      ),
    ]);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${companyPathLabel(CONTRACTOR_SUBMISSIONS_PATH, cid)}/${safeId}`
    );
  }
}

export const ASSET_GROUPS_PATH = 'asset_groups';
export const ASSET_GROUP_ALIASES_PATH = 'asset_group_aliases';

export async function fetchAssetGroupsFromCloud(
  companyId?: string
): Promise<ExplicitAssetGroup[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(ASSET_GROUPS_PATH, cid), limit(500))
    );
    const items: ExplicitAssetGroup[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as ExplicitAssetGroup;
      if (data && data.id && data.name) {
        items.push({
          ...data,
          orgId: data.orgId || cid,
          assetIds: Array.isArray(data.assetIds) ? data.assetIds : [],
        });
      }
    });
    return items.sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      companyPathLabel(ASSET_GROUPS_PATH, cid)
    );
    return [];
  }
}

export async function saveAssetGroupToCloud(
  group: ExplicitAssetGroup,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || group.orgId);
  const safeId = sanitizeDocId(group.id);
  const payload: ExplicitAssetGroup = {
    ...group,
    id: safeId,
    orgId: cid,
    assetIds: Array.isArray(group.assetIds) ? Array.from(new Set(group.assetIds)) : [],
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(
      companyDocRef(ASSET_GROUPS_PATH, safeId, cid),
      cleanForFirestore(payload)
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${companyPathLabel(ASSET_GROUPS_PATH, cid)}/${safeId}`
    );
  }
}

export async function deleteAssetGroupFromCloud(
  groupId: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(groupId);
  try {
    await deleteDoc(companyDocRef(ASSET_GROUPS_PATH, safeId, cid));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${companyPathLabel(ASSET_GROUPS_PATH, cid)}/${safeId}`
    );
  }
}

export async function fetchAssetGroupAliasesFromCloud(
  companyId?: string
): Promise<AssetNameAliasRule[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(ASSET_GROUP_ALIASES_PATH, cid), limit(500))
    );
    const items: AssetNameAliasRule[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as AssetNameAliasRule;
      if (data && data.id && data.canonicalName) {
        items.push({
          ...data,
          orgId: data.orgId || cid,
          aliases: Array.isArray(data.aliases) ? data.aliases : [],
        });
      }
    });
    return items.sort((a, b) => a.canonicalName.localeCompare(b.canonicalName));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      companyPathLabel(ASSET_GROUP_ALIASES_PATH, cid)
    );
    return [];
  }
}

export async function saveAssetGroupAliasToCloud(
  rule: AssetNameAliasRule,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || rule.orgId);
  const safeId = sanitizeDocId(rule.id);
  const payload: AssetNameAliasRule = {
    ...rule,
    id: safeId,
    orgId: cid,
    aliases: Array.isArray(rule.aliases) ? Array.from(new Set(rule.aliases.map((a) => a.trim()).filter(Boolean))) : [],
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(
      companyDocRef(ASSET_GROUP_ALIASES_PATH, safeId, cid),
      cleanForFirestore(payload)
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${companyPathLabel(ASSET_GROUP_ALIASES_PATH, cid)}/${safeId}`
    );
  }
}

export async function deleteAssetGroupAliasFromCloud(
  ruleId: string,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId);
  const safeId = sanitizeDocId(ruleId);
  try {
    await deleteDoc(companyDocRef(ASSET_GROUP_ALIASES_PATH, safeId, cid));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${companyPathLabel(ASSET_GROUP_ALIASES_PATH, cid)}/${safeId}`
    );
  }
}

export const PERMITS_TO_WORK_PATH = 'permits_to_work';
export const CONTRACTOR_VISITS_PATH = 'contractor_site_visits';

export async function fetchPermitsToWorkFromCloud(
  companyId?: string
): Promise<PermitToWorkRecord[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(PERMITS_TO_WORK_PATH, cid), limit(500))
    );
    const items: PermitToWorkRecord[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as PermitToWorkRecord;
      if (data && data.id && data.permitNumber) {
        items.push({
          ...data,
          orgId: data.orgId || cid,
          checklist: Array.isArray(data.checklist) ? data.checklist : [],
        });
      }
    });
    return items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  } catch {
    return [];
  }
}

export async function savePermitToWorkToCloud(
  permit: PermitToWorkRecord,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || permit.orgId);
  const safeId = sanitizeDocId(permit.id);
  const payload: PermitToWorkRecord = {
    ...permit,
    id: safeId,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  await setDoc(
    companyDocRef(PERMITS_TO_WORK_PATH, safeId, cid),
    cleanForFirestore(payload)
  );
}

export async function fetchContractorSiteVisitsFromCloud(
  companyId?: string
): Promise<ContractorSiteVisitRecord[]> {
  const cid = resolveCompanyId(companyId);
  try {
    const snapshot = await getDocs(
      query(companyCollectionRef(CONTRACTOR_VISITS_PATH, cid), limit(500))
    );
    const items: ContractorSiteVisitRecord[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as ContractorSiteVisitRecord;
      if (data && data.id && data.badgeCode) {
        items.push({
          ...data,
          orgId: data.orgId || cid,
          blockedReasons: Array.isArray(data.blockedReasons) ? data.blockedReasons : [],
        });
      }
    });
    return items.sort((a, b) => (b.signedInAt || '').localeCompare(a.signedInAt || ''));
  } catch {
    return [];
  }
}

export async function saveContractorSiteVisitToCloud(
  visit: ContractorSiteVisitRecord,
  companyId?: string
): Promise<void> {
  const cid = resolveCompanyId(companyId || visit.orgId);
  const safeId = sanitizeDocId(visit.id);
  const payload: ContractorSiteVisitRecord = {
    ...visit,
    id: safeId,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  await setDoc(
    companyDocRef(CONTRACTOR_VISITS_PATH, safeId, cid),
    cleanForFirestore(payload)
  );
}








