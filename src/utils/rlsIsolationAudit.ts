import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  query,
  setDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  COMPANIES_PATH,
  COMPANY_CODES_PATH,
  db as primaryDb,
  fetchTeamMembersFromCloud,
} from '../firebase';
import type { CompanyRecord, ManagedTeamMember } from '../types';
import {
  DEFAULT_COMPANY_ID,
  buildPinSyntheticEmail,
} from './companyContext';

export type RlsCheckCategory =
  | 'unauthenticated'
  | 'own_company'
  | 'cross_tenant'
  | 'owner_row_level'
  | 'privilege_escalation'
  | 'data_integrity';

export type RlsCheckStatus = 'pass' | 'fail' | 'warn' | 'skipped';

export interface RlsAuditCheckResult {
  id: string;
  category: RlsCheckCategory;
  collectionPath: string;
  operation: 'LIST' | 'GET' | 'CREATE' | 'UPDATE' | 'AUDIT';
  targetScope: string;
  expected: 'ALLOW' | 'DENY' | 'VALID';
  actual: string;
  status: RlsCheckStatus;
  durationMs: number;
  detail: string;
}

export interface TenantCollectionInventoryRow {
  companyId: string;
  companyName: string;
  companyCode: string;
  status: string;
  codeLookupValid: boolean;
  codeLookupNote: string;
  counts: {
    assets: number;
    ppm_schedules: number;
    contractors: number;
    callouts: number;
    documents: number;
    changelog: number;
    snapshots: number;
    team_members: number;
  };
  orgIdMismatchCount: number;
}

export interface RlsAuditReport {
  startedAt: string;
  completedAt: string;
  totalDurationMs: number;
  sourceCompany: { id: string; name: string; code: string } | null;
  targetCompany: { id: string; name: string; code: string } | null;
  probeActor: {
    authenticated: boolean;
    name: string;
    username?: string;
    role?: string;
    uid?: string;
    note?: string;
  };
  summary: {
    total: number;
    passed: number;
    failed: number;
    warnings: number;
    skipped: number;
  };
  checks: RlsAuditCheckResult[];
  inventory: TenantCollectionInventoryRow[];
}

export interface RunRlsAuditOptions {
  companies: CompanyRecord[];
  sourceCompanyId: string;
  targetCompanyId: string;
  probeUsername?: string;
  probePin?: string;
  onProgress?: (label: string, completed: number, total: number) => void;
}

const TENANT_OPERATIONAL_COLLECTIONS = [
  'assets',
  'ppm_schedules',
  'ppm_regimes',
  'checklist_templates',
  'purchase_orders',
  'cost_codes',
  'contractor_links',
  'contractor_submissions',
  'contractors',
  'callouts',
  'documents',
  'changelog',
  'snapshots',
] as const;

const TENANT_PRIVATE_OWNER_COLLECTIONS = [
  'personal_jobs',
  'personal_job_snapshots',
] as const;

function resolveCollectionSegments(collectionName: string, companyId: string): string[] {
  if (companyId === DEFAULT_COMPANY_ID) {
    return [collectionName];
  }
  return [COMPANIES_PATH, companyId, collectionName];
}

function formatCollectionPath(collectionName: string, companyId: string): string {
  return `/${resolveCollectionSegments(collectionName, companyId).join('/')}`;
}

function getCollectionRef(firestoreDb: Firestore, collectionName: string, companyId: string) {
  const segments = resolveCollectionSegments(collectionName, companyId);
  if (segments.length === 1) {
    return collection(firestoreDb, segments[0]);
  }
  return collection(firestoreDb, segments[0], segments[1], segments[2]);
}

function getDocRef(
  firestoreDb: Firestore,
  collectionName: string,
  docId: string,
  companyId: string
) {
  const segments = resolveCollectionSegments(collectionName, companyId);
  if (segments.length === 1) {
    return doc(firestoreDb, segments[0], docId);
  }
  return doc(firestoreDb, segments[0], segments[1], segments[2], docId);
}

function extractErrorCode(err: unknown): string {
  if (err && typeof err === 'object') {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string' && code.length > 0) return code;
    const message = (err as { message?: unknown }).message;
    if (typeof message === 'string') {
      if (message.toLowerCase().includes('permission') || message.toLowerCase().includes('insufficient')) {
        return 'permission-denied';
      }
      return message.slice(0, 80);
    }
  }
  return 'unknown-error';
}

function isPermissionDeniedError(err: unknown): boolean {
  const code = extractErrorCode(err).toLowerCase();
  return (
    code === 'permission-denied' ||
    code === 'firestore/permission-denied' ||
    code.includes('permission') ||
    code.includes('insufficient')
  );
}

async function runExpectDenyProbe(params: {
  id: string;
  category: RlsCheckCategory;
  collectionPath: string;
  operation: 'LIST' | 'GET' | 'CREATE' | 'UPDATE';
  targetScope: string;
  detailOnPass: string;
  detailOnFail: string;
  action: () => Promise<void>;
  cleanupOnBreach?: () => Promise<void>;
}): Promise<RlsAuditCheckResult> {
  const t0 = performance.now();
  try {
    await params.action();
    const durationMs = Math.max(1, Math.round(performance.now() - t0));
    if (params.cleanupOnBreach) {
      await params.cleanupOnBreach().catch(() => {});
    }
    return {
      id: params.id,
      category: params.category,
      collectionPath: params.collectionPath,
      operation: params.operation,
      targetScope: params.targetScope,
      expected: 'DENY',
      actual: 'ALLOWED (BREACH)',
      status: 'fail',
      durationMs,
      detail: params.detailOnFail,
    };
  } catch (err: unknown) {
    const durationMs = Math.max(1, Math.round(performance.now() - t0));
    const errCode = extractErrorCode(err);
    if (isPermissionDeniedError(err)) {
      return {
        id: params.id,
        category: params.category,
        collectionPath: params.collectionPath,
        operation: params.operation,
        targetScope: params.targetScope,
        expected: 'DENY',
        actual: 'permission-denied',
        status: 'pass',
        durationMs,
        detail: params.detailOnPass,
      };
    }
    return {
      id: params.id,
      category: params.category,
      collectionPath: params.collectionPath,
      operation: params.operation,
      targetScope: params.targetScope,
      expected: 'DENY',
      actual: errCode,
      status: 'warn',
      durationMs,
      detail: `Rejected with non-permission error (${errCode}). Verify connectivity or composite indexes.`,
    };
  }
}

async function runExpectAllowProbe(params: {
  id: string;
  category: RlsCheckCategory;
  collectionPath: string;
  operation: 'LIST' | 'GET';
  targetScope: string;
  detailOnPass: string;
  detailOnFail: string;
  action: () => Promise<number | string | void>;
}): Promise<RlsAuditCheckResult> {
  const t0 = performance.now();
  try {
    const resultInfo = await params.action();
    const durationMs = Math.max(1, Math.round(performance.now() - t0));
    const suffix =
      typeof resultInfo === 'number'
        ? ` (${resultInfo} sample doc${resultInfo === 1 ? '' : 's'} read)`
        : typeof resultInfo === 'string' && resultInfo
        ? ` (${resultInfo})`
        : '';
    return {
      id: params.id,
      category: params.category,
      collectionPath: params.collectionPath,
      operation: params.operation,
      targetScope: params.targetScope,
      expected: 'ALLOW',
      actual: 'allowed',
      status: 'pass',
      durationMs,
      detail: `${params.detailOnPass}${suffix}`,
    };
  } catch (err: unknown) {
    const durationMs = Math.max(1, Math.round(performance.now() - t0));
    const errCode = extractErrorCode(err);
    return {
      id: params.id,
      category: params.category,
      collectionPath: params.collectionPath,
      operation: params.operation,
      targetScope: params.targetScope,
      expected: 'ALLOW',
      actual: errCode,
      status: 'fail',
      durationMs,
      detail: `${params.detailOnFail} (${errCode})`,
    };
  }
}

function pickProbeMember(
  members: ManagedTeamMember[],
  preferredUsername?: string
): ManagedTeamMember | null {
  const active = members.filter((m) => m.status !== 'suspended');
  if (preferredUsername) {
    const exact = active.find(
      (m) => m.username.toLowerCase().trim() === preferredUsername.toLowerCase().trim()
    );
    if (exact) return exact;
  }
  // Prefer an auto-provisioned standard user with PIN 123456
  const autoStandard = active.find(
    (m) =>
      m.role === 'standard' &&
      m.hasPinConfigured === true &&
      (m.createdBy || '').includes('123456')
  );
  if (autoStandard) return autoStandard;

  const anyPinStandard = active.find(
    (m) => m.role === 'standard' && m.hasPinConfigured === true
  );
  if (anyPinStandard) return anyPinStandard;

  const anyAuto = active.find(
    (m) => m.hasPinConfigured === true && (m.createdBy || '').includes('123456')
  );
  if (anyAuto) return anyAuto;

  return active.find((m) => m.hasPinConfigured === true) || active[0] || null;
}

/**
 * Executes a real, end-to-end Row-Level Security (RLS) isolation audit against the live
 * Firestore database using an isolated secondary Firebase App instance so the Super Admin's
 * active session is never disturbed.
 */
export async function runMultiTenantRlsAudit(
  options: RunRlsAuditOptions
): Promise<RlsAuditReport> {
  const startedAtDate = new Date();
  const auditT0 = performance.now();
  const checks: RlsAuditCheckResult[] = [];
  const inventory: TenantCollectionInventoryRow[] = [];

  const sourceCompany =
    options.companies.find((c) => c.id === options.sourceCompanyId) ||
    options.companies[0] ||
    null;
  const targetCompany =
    options.companies.find(
      (c) => c.id === options.targetCompanyId && c.id !== sourceCompany?.id
    ) ||
    options.companies.find((c) => c.id !== sourceCompany?.id) ||
    null;

  const probePin = (options.probePin || '123456').trim();

  // Rough total steps for progress reporting
  const estimatedSteps = 34 + options.companies.length;
  let completedSteps = 0;
  const tick = (label: string) => {
    completedSteps += 1;
    options.onProgress?.(label, Math.min(completedSteps, estimatedSteps), estimatedSteps);
  };

  // Create an isolated secondary Firebase app instance for unauthenticated + standard-user probes
  const secondaryAppName = `rls-audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const auditApp = initializeApp(firebaseConfig, secondaryAppName);
  const auditAuth = getAuth(auditApp);
  const auditDb = getFirestore(auditApp, firebaseConfig.firestoreDatabaseId);

  let probeActor: RlsAuditReport['probeActor'] = {
    authenticated: false,
    name: 'Not authenticated',
  };

  try {
    // =========================================================================
    // SUITE 1: Unauthenticated Zero-Trust Boundary Probes
    // =========================================================================
    tick('Probing unauthenticated access to platform directory...');
    checks.push(
      await runExpectDenyProbe({
        id: 'unauth-companies-list',
        category: 'unauthenticated',
        collectionPath: '/companies',
        operation: 'LIST',
        targetScope: 'Platform Directory',
        detailOnPass: 'Unauthenticated listing of tenant companies is blocked.',
        detailOnFail: 'Unauthenticated caller was able to list /companies!',
        action: async () => {
          await getDocs(query(collection(auditDb, COMPANIES_PATH), limit(1)));
        },
      })
    );

    checks.push(
      await runExpectDenyProbe({
        id: 'unauth-company-codes-list',
        category: 'unauthenticated',
        collectionPath: '/company_codes',
        operation: 'LIST',
        targetScope: 'Platform Directory',
        detailOnPass: 'Company Code enumeration (list) is permanently denied.',
        detailOnFail: 'Unauthenticated caller could enumerate private /company_codes!',
        action: async () => {
          await getDocs(query(collection(auditDb, COMPANY_CODES_PATH), limit(1)));
        },
      })
    );

    checks.push(
      await runExpectDenyProbe({
        id: 'unauth-memberships-list',
        category: 'unauthenticated',
        collectionPath: '/user_memberships',
        operation: 'LIST',
        targetScope: 'Platform Directory',
        detailOnPass: 'Unauthenticated access to user-company membership bindings is denied.',
        detailOnFail: 'Unauthenticated caller could read /user_memberships!',
        action: async () => {
          await getDocs(query(collection(auditDb, 'user_memberships'), limit(1)));
        },
      })
    );

    if (targetCompany) {
      for (const colName of [
        ...TENANT_OPERATIONAL_COLLECTIONS,
        ...TENANT_PRIVATE_OWNER_COLLECTIONS,
        'admin_snapshots',
      ]) {
        tick(`Probing unauthenticated read on ${formatCollectionPath(colName, targetCompany.id)}...`);
        checks.push(
          await runExpectDenyProbe({
            id: `unauth-${colName}`,
            category: 'unauthenticated',
            collectionPath: formatCollectionPath(colName, targetCompany.id),
            operation: 'LIST',
            targetScope: `${targetCompany.name} (Unauthenticated)`,
            detailOnPass: `Blocked unauthenticated read on ${colName}.`,
            detailOnFail: `Unauthenticated caller could read ${colName} in ${targetCompany.name}!`,
            action: async () => {
              await getDocs(query(getCollectionRef(auditDb, colName, targetCompany.id), limit(1)));
            },
          })
        );
      }

      // Unauthenticated write probe on team_members (read is intentionally allowed for login dropdown after code resolution)
      tick(`Probing unauthenticated write on ${formatCollectionPath('team_members', targetCompany.id)}...`);
      const probeMemberRef = getDocRef(auditDb, 'team_members', 'rls-unauth-probe', targetCompany.id);
      checks.push(
        await runExpectDenyProbe({
          id: 'unauth-team-members-write',
          category: 'unauthenticated',
          collectionPath: formatCollectionPath('team_members', targetCompany.id),
          operation: 'CREATE',
          targetScope: `${targetCompany.name} (Unauthenticated)`,
          detailOnPass: 'Unauthenticated roster tampering is blocked (read-only code lookup only).',
          detailOnFail: 'Unauthenticated caller was able to write to team_members!',
          action: async () => {
            const now = new Date().toISOString();
            await setDoc(probeMemberRef, {
              id: 'rls-unauth-probe',
              username: 'unauth.probe',
              name: 'Unauth Probe',
              role: 'standard',
              companyId: targetCompany.id,
              createdAt: now,
              updatedAt: now,
            });
          },
          cleanupOnBreach: async () => {
            await deleteDoc(
              getDocRef(primaryDb, 'team_members', 'rls-unauth-probe', targetCompany.id)
            );
          },
        })
      );
    }

    // =========================================================================
    // SUITE 2: Authenticated Standard User Isolation Probes
    // =========================================================================
    if (sourceCompany && targetCompany) {
      tick(`Selecting Standard User in ${sourceCompany.name} for isolated probe...`);
      const sourceMembers = await fetchTeamMembersFromCloud(sourceCompany.id).catch(() => []);
      const candidate = pickProbeMember(sourceMembers, options.probeUsername);

      if (!candidate) {
        probeActor = {
          authenticated: false,
          name: 'No provisioned PIN user found',
          note: `No active user found in ${sourceCompany.name}. Click "Add PIN (123456) User / Company" first to enable live cross-tenant user probes.`,
        };
        checks.push({
          id: 'auth-probe-setup',
          category: 'cross_tenant',
          collectionPath: formatCollectionPath('team_members', sourceCompany.id),
          operation: 'AUDIT',
          targetScope: sourceCompany.name,
          expected: 'VALID',
          actual: 'skipped',
          status: 'skipped',
          durationMs: 1,
          detail: probeActor.note || 'No probe user available.',
        });
      } else {
        const syntheticEmail = buildPinSyntheticEmail(candidate.username, sourceCompany.id);
        let auditUid: string | null = null;
        try {
          tick(`Signing into isolated probe session as ${candidate.name} (${sourceCompany.code})...`);
          const cred = await signInWithEmailAndPassword(auditAuth, syntheticEmail, probePin);
          auditUid = cred.user.uid;
          probeActor = {
            authenticated: true,
            name: candidate.name,
            username: candidate.username,
            role: candidate.role,
            uid: auditUid,
          };
        } catch (authErr: unknown) {
          const authCode = extractErrorCode(authErr);
          probeActor = {
            authenticated: false,
            name: candidate.name,
            username: candidate.username,
            role: candidate.role,
            note: `Could not sign in as ${candidate.name} (${candidate.username}) with PIN "${probePin}" (${authCode}). Provision a PIN 123456 user or enter the user's PIN.`,
          };
          checks.push({
            id: 'auth-probe-signin',
            category: 'cross_tenant',
            collectionPath: `/user_memberships`,
            operation: 'AUDIT',
            targetScope: `${sourceCompany.name} (${candidate.username})`,
            expected: 'VALID',
            actual: authCode,
            status: 'warn',
            durationMs: 1,
            detail: probeActor.note || 'Probe sign-in failed.',
          });
        }

        if (auditUid) {
          const isProbeStandard = candidate.role !== 'company_admin';

          // --- Suite 2A: Own-Company Authorized Access (Positive Check) ---
          tick(`Verifying authorized own-company reads in ${sourceCompany.name}...`);
          checks.push(
            await runExpectAllowProbe({
              id: 'own-company-doc-get',
              category: 'own_company',
              collectionPath: `/companies/${sourceCompany.id}`,
              operation: 'GET',
              targetScope: `${sourceCompany.name} (Own Tenant)`,
              detailOnPass: 'Authenticated member can read their own company metadata.',
              detailOnFail: 'Member was unexpectedly denied access to their own company record.',
              action: async () => {
                const snap = await getDoc(doc(auditDb, COMPANIES_PATH, sourceCompany.id));
                return snap.exists() ? 'company doc verified' : 'readable';
              },
            })
          );

          for (const colName of [...TENANT_OPERATIONAL_COLLECTIONS, 'team_members']) {
            tick(`Verifying own-company read on ${formatCollectionPath(colName, sourceCompany.id)}...`);
            checks.push(
              await runExpectAllowProbe({
                id: `own-${colName}`,
                category: 'own_company',
                collectionPath: formatCollectionPath(colName, sourceCompany.id),
                operation: 'LIST',
                targetScope: `${sourceCompany.name} (Own Tenant)`,
                detailOnPass: `Authorized read succeeded for own company ${colName}.`,
                detailOnFail: `Member could not read own company ${colName}.`,
                action: async () => {
                  const snap = await getDocs(
                    query(getCollectionRef(auditDb, colName, sourceCompany.id), limit(1))
                  );
                  return snap.size;
                },
              })
            );
          }

          for (const colName of TENANT_PRIVATE_OWNER_COLLECTIONS) {
            tick(`Verifying own-owner query on ${formatCollectionPath(colName, sourceCompany.id)}...`);
            checks.push(
              await runExpectAllowProbe({
                id: `own-owner-${colName}`,
                category: 'own_company',
                collectionPath: formatCollectionPath(colName, sourceCompany.id),
                operation: 'LIST',
                targetScope: `${sourceCompany.name} (ownerUid == self)`,
                detailOnPass: `Owner-scoped read succeeded on ${colName}.`,
                detailOnFail: `Owner-scoped read failed on ${colName}.`,
                action: async () => {
                  const snap = await getDocs(
                    query(
                      getCollectionRef(auditDb, colName, sourceCompany.id),
                      where('ownerUid', '==', auditUid),
                      limit(1)
                    )
                  );
                  return snap.size;
                },
              })
            );
          }

          if (isProbeStandard) {
            tick(`Verifying Standard User blocked from own ${formatCollectionPath('admin_snapshots', sourceCompany.id)}...`);
            checks.push(
              await runExpectDenyProbe({
                id: 'own-admin-snapshots-denied-standard',
                category: 'privilege_escalation',
                collectionPath: formatCollectionPath('admin_snapshots', sourceCompany.id),
                operation: 'LIST',
                targetScope: `${sourceCompany.name} (Admin-Only Collection)`,
                detailOnPass: 'Standard User is blocked from reading Company Admin snapshots.',
                detailOnFail: 'Standard User was able to read admin_snapshots!',
                action: async () => {
                  await getDocs(
                    query(getCollectionRef(auditDb, 'admin_snapshots', sourceCompany.id), limit(1))
                  );
                },
              })
            );
          }

          // --- Suite 2B: Cross-Tenant Isolation (Company A -> Company B) ---
          tick(`Probing cross-tenant metadata read on /companies/${targetCompany.id}...`);
          checks.push(
            await runExpectDenyProbe({
              id: 'cross-company-doc-get',
              category: 'cross_tenant',
              collectionPath: `/companies/${targetCompany.id}`,
              operation: 'GET',
              targetScope: `${sourceCompany.code} -> ${targetCompany.code}`,
              detailOnPass: `User from ${sourceCompany.name} blocked from reading ${targetCompany.name} metadata.`,
              detailOnFail: `CROSS-TENANT BREACH: User from ${sourceCompany.name} read ${targetCompany.name} metadata!`,
              action: async () => {
                await getDoc(doc(auditDb, COMPANIES_PATH, targetCompany.id));
              },
            })
          );

          for (const colName of [...TENANT_OPERATIONAL_COLLECTIONS, 'admin_snapshots']) {
            tick(`Probing cross-tenant read on ${formatCollectionPath(colName, targetCompany.id)}...`);
            checks.push(
              await runExpectDenyProbe({
                id: `cross-${colName}`,
                category: 'cross_tenant',
                collectionPath: formatCollectionPath(colName, targetCompany.id),
                operation: 'LIST',
                targetScope: `${sourceCompany.code} -> ${targetCompany.code}`,
                detailOnPass: `Blocked cross-tenant read of ${targetCompany.name} ${colName}.`,
                detailOnFail: `CROSS-TENANT BREACH: ${sourceCompany.name} user read ${targetCompany.name} ${colName}!`,
                action: async () => {
                  await getDocs(
                    query(getCollectionRef(auditDb, colName, targetCompany.id), limit(1))
                  );
                },
              })
            );
          }

          for (const colName of TENANT_PRIVATE_OWNER_COLLECTIONS) {
            tick(`Probing cross-tenant owner query on ${formatCollectionPath(colName, targetCompany.id)}...`);
            checks.push(
              await runExpectDenyProbe({
                id: `cross-${colName}`,
                category: 'cross_tenant',
                collectionPath: formatCollectionPath(colName, targetCompany.id),
                operation: 'LIST',
                targetScope: `${sourceCompany.code} -> ${targetCompany.code}`,
                detailOnPass: `Blocked cross-tenant ${colName} access even when querying own UID.`,
                detailOnFail: `CROSS-TENANT BREACH: ${sourceCompany.name} user accessed ${targetCompany.name} ${colName}!`,
                action: async () => {
                  await getDocs(
                    query(
                      getCollectionRef(auditDb, colName, targetCompany.id),
                      where('ownerUid', '==', auditUid),
                      limit(1)
                    )
                  );
                },
              })
            );
          }

          // Cross-tenant WRITE probe into Target Company B's assets
          tick(`Probing cross-tenant write injection into ${formatCollectionPath('assets', targetCompany.id)}...`);
          const crossAssetRef = getDocRef(auditDb, 'assets', 'rls-cross-write-probe', targetCompany.id);
          checks.push(
            await runExpectDenyProbe({
              id: 'cross-assets-write',
              category: 'cross_tenant',
              collectionPath: formatCollectionPath('assets', targetCompany.id),
              operation: 'CREATE',
              targetScope: `${sourceCompany.code} -> ${targetCompany.code}`,
              detailOnPass: `Blocked cross-tenant asset write into ${targetCompany.name}.`,
              detailOnFail: `CROSS-TENANT WRITE BREACH: ${sourceCompany.name} user wrote into ${targetCompany.name} assets!`,
              action: async () => {
                await setDoc(crossAssetRef, {
                  id: 'rls-cross-write-probe',
                  assetCode: 'PROBE-999',
                  assetDescription: 'RLS Audit Probe',
                  building: 'Probe',
                  assetSystem: 'HVAC',
                  assetStatus: 'Active',
                });
              },
              cleanupOnBreach: async () => {
                await deleteDoc(
                  getDocRef(primaryDb, 'assets', 'rls-cross-write-probe', targetCompany.id)
                );
              },
            })
          );

          // --- Suite 2C: Row-Level Owner Isolation inside Own Company A ---
          for (const colName of TENANT_PRIVATE_OWNER_COLLECTIONS) {
            tick(`Probing unfiltered list on ${formatCollectionPath(colName, sourceCompany.id)}...`);
            checks.push(
              await runExpectDenyProbe({
                id: `rls-unfiltered-${colName}`,
                category: 'owner_row_level',
                collectionPath: formatCollectionPath(colName, sourceCompany.id),
                operation: 'LIST',
                targetScope: `${sourceCompany.code} (Unfiltered Query)`,
                detailOnPass: `Unfiltered read of other teammates' ${colName} is denied.`,
                detailOnFail: `ROW-LEVEL LEAK: User could list all ${colName} in ${sourceCompany.name} without ownerUid filter!`,
                action: async () => {
                  await getDocs(
                    query(getCollectionRef(auditDb, colName, sourceCompany.id), limit(1))
                  );
                },
              })
            );

            tick(`Probing foreign-owner read on ${formatCollectionPath(colName, sourceCompany.id)}...`);
            checks.push(
              await runExpectDenyProbe({
                id: `rls-foreign-owner-${colName}`,
                category: 'owner_row_level',
                collectionPath: formatCollectionPath(colName, sourceCompany.id),
                operation: 'LIST',
                targetScope: `${sourceCompany.code} (Foreign ownerUid)`,
                detailOnPass: `Querying another user's ownerUid in ${colName} is denied.`,
                detailOnFail: `ROW-LEVEL LEAK: User could query another user's ${colName}!`,
                action: async () => {
                  await getDocs(
                    query(
                      getCollectionRef(auditDb, colName, sourceCompany.id),
                      where('ownerUid', '==', 'rls-foreign-owner-uid-probe'),
                      limit(1)
                    )
                  );
                },
              })
            );
          }

          tick(`Probing forged ownerUid write on ${formatCollectionPath('personal_jobs', sourceCompany.id)}...`);
          const forgedJobRef = getDocRef(
            auditDb,
            'personal_jobs',
            'rls-forged-owner-probe',
            sourceCompany.id
          );
          checks.push(
            await runExpectDenyProbe({
              id: 'rls-forged-personal-job-write',
              category: 'owner_row_level',
              collectionPath: formatCollectionPath('personal_jobs', sourceCompany.id),
              operation: 'CREATE',
              targetScope: `${sourceCompany.code} (Forged ownerUid)`,
              detailOnPass: 'Creating a private My Job under another user UID is blocked.',
              detailOnFail: 'ROW-LEVEL BREACH: User forged a personal_job with a foreign ownerUid!',
              action: async () => {
                const now = new Date().toISOString();
                await setDoc(forgedJobRef, {
                  id: 'rls-forged-owner-probe',
                  companyId: sourceCompany.id,
                  ownerUid: 'rls-foreign-owner-uid-probe',
                  ownerName: 'Forged Owner',
                  title: 'RLS Forgery Probe',
                  stage: 'aware',
                  priority: 'Low',
                  createdAt: now,
                  updatedAt: now,
                });
              },
              cleanupOnBreach: async () => {
                await deleteDoc(
                  getDocRef(primaryDb, 'personal_jobs', 'rls-forged-owner-probe', sourceCompany.id)
                );
              },
            })
          );

          // --- Suite 2D: Platform & Privilege Escalation Guards ---
          tick('Probing platform directory & privilege escalation boundaries...');
          checks.push(
            await runExpectDenyProbe({
              id: 'priv-companies-list',
              category: 'privilege_escalation',
              collectionPath: '/companies',
              operation: 'LIST',
              targetScope: `${candidate.username} -> Platform Companies`,
              detailOnPass: 'Non-Super-Admin user is blocked from listing all companies.',
              detailOnFail: 'PRIVILEGE BREACH: Standard user could list /companies!',
              action: async () => {
                await getDocs(query(collection(auditDb, COMPANIES_PATH), limit(1)));
              },
            })
          );

          checks.push(
            await runExpectDenyProbe({
              id: 'priv-company-codes-list',
              category: 'privilege_escalation',
              collectionPath: '/company_codes',
              operation: 'LIST',
              targetScope: `${candidate.username} -> Private Codes`,
              detailOnPass: 'Non-Super-Admin user cannot enumerate private /company_codes.',
              detailOnFail: 'PRIVILEGE BREACH: Standard user could enumerate /company_codes!',
              action: async () => {
                await getDocs(query(collection(auditDb, COMPANY_CODES_PATH), limit(1)));
              },
            })
          );

          checks.push(
            await runExpectDenyProbe({
              id: 'priv-memberships-list',
              category: 'privilege_escalation',
              collectionPath: '/user_memberships',
              operation: 'LIST',
              targetScope: `${candidate.username} -> All Memberships`,
              detailOnPass: 'Non-Super-Admin user is blocked from listing /user_memberships.',
              detailOnFail: 'PRIVILEGE BREACH: Standard user could list all /user_memberships!',
              action: async () => {
                await getDocs(query(collection(auditDb, 'user_memberships'), limit(1)));
              },
            })
          );

          if (isProbeStandard) {
            const selfMembershipRef = doc(auditDb, 'user_memberships', auditUid);
            checks.push(
              await runExpectDenyProbe({
                id: 'priv-self-role-escalation',
                category: 'privilege_escalation',
                collectionPath: `/user_memberships/${auditUid}`,
                operation: 'UPDATE',
                targetScope: `${candidate.username} (Self Role Escalation)`,
                detailOnPass: 'Standard User cannot self-promote role to company_admin.',
                detailOnFail: 'CRITICAL BREACH: Standard User escalated their own membership role!',
                action: async () => {
                  const now = new Date().toISOString();
                  await setDoc(
                    selfMembershipRef,
                    {
                      uid: auditUid,
                      companyId: sourceCompany.id,
                      memberId: candidate.id,
                      username: candidate.username,
                      displayName: candidate.name,
                      role: 'company_admin',
                      status: 'active',
                      createdAt: candidate.createdAt || now,
                      updatedAt: now,
                    },
                    { merge: true }
                  );
                },
              })
            );

            const fakeRosterRef = getDocRef(
              auditDb,
              'team_members',
              'rls-escalated-user',
              sourceCompany.id
            );
            checks.push(
              await runExpectDenyProbe({
                id: 'priv-team-roster-write',
                category: 'privilege_escalation',
                collectionPath: formatCollectionPath('team_members', sourceCompany.id),
                operation: 'CREATE',
                targetScope: `${candidate.username} (Unauthorized Roster Add)`,
                detailOnPass: 'Standard User is blocked from creating users in team_members.',
                detailOnFail: 'PRIVILEGE BREACH: Standard User wrote into team_members!',
                action: async () => {
                  const now = new Date().toISOString();
                  await setDoc(fakeRosterRef, {
                    id: 'rls-escalated-user',
                    username: 'rls.escalated',
                    name: 'Escalated Probe',
                    role: 'company_admin',
                    companyId: sourceCompany.id,
                    createdAt: now,
                    updatedAt: now,
                  });
                },
                cleanupOnBreach: async () => {
                  await deleteDoc(
                    getDocRef(primaryDb, 'team_members', 'rls-escalated-user', sourceCompany.id)
                  );
                },
              })
            );
          }

          await signOut(auditAuth).catch(() => {});
        }
      }
    }

    // =========================================================================
    // SUITE 3: Super Admin Tenant Data Integrity & Isolation Inventory
    // =========================================================================
    for (const company of options.companies) {
      tick(`Auditing tenant integrity & collection counts for ${company.name}...`);
      const t0 = performance.now();

      // 1. Verify /company_codes/{code} pointer consistency
      let codeLookupValid = false;
      let codeLookupNote = '';
      try {
        const codeSnap = await getDoc(doc(primaryDb, COMPANY_CODES_PATH, company.code));
        if (!codeSnap.exists()) {
          codeLookupNote = `Missing /company_codes/${company.code} pointer`;
        } else {
          const data = codeSnap.data() as { companyId?: string; status?: string };
          if (data.companyId !== company.id) {
            codeLookupNote = `Code points to wrong companyId (${data.companyId})`;
          } else if (data.status !== company.status) {
            codeLookupNote = `Code status (${data.status}) differs from company (${company.status})`;
          } else {
            codeLookupValid = true;
            codeLookupNote = 'Exact 1:1 code pointer verified';
          }
        }
      } catch (err) {
        codeLookupNote = `Lookup failed (${extractErrorCode(err)})`;
      }

      // 2. Server-side document counts across tenant collections (quota-efficient)
      const countCollection = async (colName: string): Promise<number> => {
        try {
          const snap = await getCountFromServer(getCollectionRef(primaryDb, colName, company.id));
          return snap.data().count;
        } catch {
          return 0;
        }
      };

      const [
        assetsCount,
        ppmCount,
        contractorsCount,
        calloutsCount,
        documentsCount,
        changelogCount,
        snapshotsCount,
        membersCount,
      ] = await Promise.all([
        countCollection('assets'),
        countCollection('ppm_schedules'),
        countCollection('contractors'),
        countCollection('callouts'),
        countCollection('documents'),
        countCollection('changelog'),
        countCollection('snapshots'),
        countCollection('team_members'),
      ]);

      // 3. Sample up to 10 docs in assets, contractors, callouts, documents to verify zero foreign orgId contamination
      let orgIdMismatchCount = 0;
      for (const sampleCol of ['assets', 'contractors', 'callouts', 'documents']) {
        try {
          const sampleSnap = await getDocs(
            query(getCollectionRef(primaryDb, sampleCol, company.id), limit(10))
          );
          sampleSnap.forEach((docSnap) => {
            const data = docSnap.data() as { orgId?: string };
            if (data.orgId && data.orgId !== company.id) {
              orgIdMismatchCount += 1;
            }
          });
        } catch {
          // ignore read error on empty/inaccessible sample
        }
      }

      inventory.push({
        companyId: company.id,
        companyName: company.name,
        companyCode: company.code,
        status: company.status,
        codeLookupValid,
        codeLookupNote,
        counts: {
          assets: assetsCount,
          ppm_schedules: ppmCount,
          contractors: contractorsCount,
          callouts: calloutsCount,
          documents: documentsCount,
          changelog: changelogCount,
          snapshots: snapshotsCount,
          team_members: membersCount,
        },
        orgIdMismatchCount,
      });

      const durationMs = Math.max(1, Math.round(performance.now() - t0));
      checks.push({
        id: `integrity-${company.id}`,
        category: 'data_integrity',
        collectionPath:
          company.id === DEFAULT_COMPANY_ID ? '/ (Primary Root)' : `/companies/${company.id}/*`,
        operation: 'AUDIT',
        targetScope: `${company.name} (${company.code})`,
        expected: 'VALID',
        actual:
          codeLookupValid && orgIdMismatchCount === 0
            ? 'verified'
            : !codeLookupValid
            ? 'code-mismatch'
            : `${orgIdMismatchCount} orgId leak(s)`,
        status: codeLookupValid && orgIdMismatchCount === 0 ? 'pass' : 'fail',
        durationMs,
        detail:
          codeLookupValid && orgIdMismatchCount === 0
            ? `${codeLookupNote}; 0 foreign orgId values across sampled docs (${assetsCount} assets, ${contractorsCount} contractors, ${calloutsCount} callouts, ${membersCount} users).`
            : `${codeLookupNote}${orgIdMismatchCount > 0 ? ` · ${orgIdMismatchCount} sampled doc(s) had mismatched orgId!` : ''}`,
      });
    }
  } finally {
    try {
      await signOut(auditAuth);
    } catch {
      // ignore
    }
    try {
      await deleteApp(auditApp);
    } catch {
      // ignore
    }
  }

  const completedAtDate = new Date();
  const totalDurationMs = Math.max(1, Math.round(performance.now() - auditT0));

  const summary = {
    total: checks.length,
    passed: checks.filter((c) => c.status === 'pass').length,
    failed: checks.filter((c) => c.status === 'fail').length,
    warnings: checks.filter((c) => c.status === 'warn').length,
    skipped: checks.filter((c) => c.status === 'skipped').length,
  };

  return {
    startedAt: startedAtDate.toISOString(),
    completedAt: completedAtDate.toISOString(),
    totalDurationMs,
    sourceCompany: sourceCompany
      ? { id: sourceCompany.id, name: sourceCompany.name, code: sourceCompany.code }
      : null,
    targetCompany: targetCompany
      ? { id: targetCompany.id, name: targetCompany.name, code: targetCompany.code }
      : null,
    probeActor,
    summary,
    checks,
    inventory,
  };
}
