import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canActorAccessNavSection,
  canHardDeleteRecord,
  findAnonymousDuplicateAlert,
  getDefaultViewForActor,
  getRbacPermissions,
  isJobEligibleForEngineerOpenPool,
  redactAssetForActor,
  redactPurchaseOrderForActor,
  redactQuoteForActor,
  redactReactiveJobForActor,
  resolveBaseRole,
  resolveGuardedView,
  resolveRbacActor,
  scopeAssetsForActor,
  scopeComplianceDocumentsForActor,
  scopePurchaseOrdersForActor,
  scopeQuotesForActor,
  scopeReactiveJobsForActor,
  validateVoidArchiveReason,
} from '../../utils/rbac';
import {
  claimOpenPoolJobAtomically,
  confirmCompletedJobByRequester,
} from '../reactiveJobsService';
import {
  removeCompanyPurchaseOrder,
  voidOrArchivePurchaseOrder,
} from '../jobCostingService';
import {
  archiveComplianceDocument,
  deleteComplianceDocument,
} from '../documentVaultService';
import type {
  AssetItem,
  CompanyRecord,
  ComplianceDocument,
  ContractorQuote,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';

const BASE_COMPANY: CompanyRecord = {
  id: 'co-test',
  name: 'Oakridge College',
  code: 'OAK',
  status: 'active',
  allowEngineerSelfAssign: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  createdBy: 'admin',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const SAMPLE_ASSET: AssetItem = {
  id: 'asset-ahu-01',
  assetCode: 'AHU-01',
  building: 'North Block',
  location: 'Plant Room B1',
  assetSystem: 'HVAC',
  assetGroup: 'AHU Bank A',
  isVirtualParent: false,
  assetQuantity: 1,
  assetDescription: 'Main Air Handling Unit 01',
  manufacturer: 'Daikin',
  modelNumber: 'D-AHU-400',
  serialNumber: 'SN-99281',
  assetStatus: 'Active',
  sfg20Tier: 'Statutory',
  sfg20Code: '03-01',
  bsriaRisk: 'High',
  bsriaScore: 16,
  ppmFrequency: 'Quarterly',
  nextDueDate: '2026-06-15',
  lastCompletedDate: '2026-03-15',
  assignedTo: 'HVAC Solutions Ltd',
  permitRequired: 'No',
  estimatedHours: 2.5,
  maintenanceNotes: 'Internal engineering note: belts due at next service',
  clocOwner: 'Estates Manager',
  replacementCost: 48500,
};

function makeReactiveJob(overrides: Partial<ReactiveBreakdownJob> = {}): ReactiveBreakdownJob {
  const now = new Date().toISOString();
  return {
    id: overrides.id || 'job-1',
    tenantId: 'co-test',
    tenantSlug: 'oak',
    referenceNumber: overrides.referenceNumber || 'BRK-2026-101',
    source: 'qr_portal',
    site: overrides.site || 'North Block',
    location: overrides.location || 'Room 204',
    category: overrides.category || 'HVAC',
    urgency: overrides.urgency || 'Routine',
    description: overrides.description || 'Radiator valve dripping slightly',
    reporterName: overrides.reporterName || 'Sarah Jenkins',
    reporterEmail: overrides.reporterEmail || 'sarah.jenkins@oakridge.ac.uk',
    reporterUid: overrides.reporterUid || 'uid-sarah',
    status: overrides.status || 'reported',
    isPaused: false,
    accumulatedWorkSeconds: 0,
    createdAt: overrides.createdAt || now,
    updatedAt: overrides.updatedAt || now,
    internalNotes: overrides.internalNotes ?? 'Internal triage: check contractor warranty margin',
    internalMargin: overrides.internalMargin ?? 420,
    costCentreNotes: overrides.costCentreNotes ?? 'Charge to CC-4100 CAPEX reserve',
    supplierRawQuotes: overrides.supplierRawQuotes ?? [
      { contractorName: 'Alpha HVAC', amount: 850 },
      { contractorName: 'Beta Mech', amount: 910 },
    ],
    notes: overrides.notes ?? [
      {
        id: 'n1',
        type: 'note',
        authorName: 'Admin Dispatch',
        createdAt: now,
        text: 'Internal margin note: keep spend under £900',
      },
      {
        id: 'n2',
        type: 'completed',
        authorName: 'Alex Morgan',
        createdAt: now,
        text: 'Completed valve adjustment and pressure test.',
      },
    ],
    ...overrides,
  };
}

function makePO(overrides: Partial<PurchaseOrderRecord> = {}): PurchaseOrderRecord {
  return {
    id: overrides.id || 'po-1',
    orgId: 'co-test',
    poNumber: overrides.poNumber || 'PO-2026-001',
    title: overrides.title || 'AHU-01 Fan Belt & Bearing Replacement',
    contractorName: 'HVAC Solutions Ltd',
    costCodeId: 'cc-hvac-01',
    costCodeLabel: 'HVAC-01',
    status: overrides.status || 'approved',
    sourceType: 'reactive',
    netAmount: 1200,
    vatAmount: 240,
    grossAmount: 1440,
    invoicedNetAmount: 1200,
    internalNotes: 'Internal procurement notes: do not share raw supplier rebate',
    internalMargin: 185,
    costCentreNotes: 'Internal finance: negotiate 10% rebate at Q4',
    supplierRawQuotes: [{ contractorName: 'Rival Mech Ltd', amount: 1510 }],
    lineItems: [
      {
        id: 'li-1',
        description: 'Engineer labour (4 hrs)',
        quantity: 4,
        unitCost: 85,
        vatRate: 20,
        category: 'labour',
      },
      {
        id: 'li-2',
        description: 'OEM Drive Belt & Bearing Kit',
        quantity: 1,
        unitCost: 860,
        vatRate: 20,
        category: 'parts',
      },
    ],
    requestedBy: 'Admin',
    requestedAt: '2026-04-01T09:00:00.000Z',
    updatedAt: '2026-04-02T09:00:00.000Z',
    ...overrides,
  };
}

function makeQuote(overrides: Partial<ContractorQuote> = {}): ContractorQuote {
  return {
    id: overrides.id || 'q-1',
    orgId: 'co-test',
    quoteNumber: 'QT-2026-001',
    quoteGroupId: 'qg-1',
    version: 1,
    sourceType: 'reactive',
    title: 'AHU-01 Remedial Works',
    contractorId: 'con-1',
    contractorName: 'HVAC Solutions Ltd',
    status: overrides.status || 'approved',
    lineItems: [
      {
        id: 'qli-1',
        category: 'labour',
        description: 'Mechanical fitter labour',
        quantity: 6,
        unitCost: 75,
        vatRate: 20,
      },
    ],
    netAmount: 450,
    vatAmount: 90,
    grossAmount: 540,
    clientGrossAmount: 610,
    internalNotes: 'Internal commercial note: £70 markup included',
    submittedBy: 'HVAC Solutions Ltd',
    submittedAt: '2026-04-01T10:00:00.000Z',
    validUntil: '2026-05-01',
    updatedAt: '2026-04-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeComplianceDoc(overrides: Partial<ComplianceDocument> = {}): ComplianceDocument {
  return {
    id: overrides.id || 'doc-1',
    orgId: 'co-test',
    entityType: 'asset',
    entityId: 'asset-ahu-01',
    category: overrides.category || 'statutory_certificate',
    title: overrides.title || 'CP12 Annual Gas Safety Certificate',
    storagePath: 'companies/co-test/documents/cp12.pdf',
    downloadUrl: 'https://example.com/cp12.pdf',
    fileName: 'cp12.pdf',
    contentType: 'application/pdf',
    fileSizeBytes: 120400,
    uploadedBy: 'Admin',
    uploadedAt: '2026-03-01T10:00:00.000Z',
    verifiedAt: overrides.verifiedAt,
    verifiedBy: overrides.verifiedBy,
    ...overrides,
  };
}

test('3-tier RBAC maps legacy roles cleanly onto admin, engineer, and standard_user', () => {
  assert.equal(resolveBaseRole('super_admin'), 'admin');
  assert.equal(resolveBaseRole('company_admin'), 'admin');
  assert.equal(resolveBaseRole('manager'), 'admin');
  assert.equal(resolveBaseRole('engineer'), 'engineer');
  assert.equal(resolveBaseRole('standard'), 'standard_user');
  assert.equal(resolveBaseRole('standard_user'), 'standard_user');
  assert.equal(resolveBaseRole('guest'), 'standard_user');
});

test('route guards redirect unauthorized views cleanly per role without broken screens', () => {
  const engineer = resolveRbacActor({
    rawRole: 'engineer',
    isSuperAdmin: false,
    displayName: 'Alex Engineer',
    company: BASE_COMPANY,
  });
  const standardUser = resolveRbacActor({
    rawRole: 'standard',
    isSuperAdmin: false,
    displayName: 'Sarah Occupant',
    company: BASE_COMPANY,
  });
  const clientApprover = resolveRbacActor({
    rawRole: 'standard',
    isSuperAdmin: false,
    displayName: 'Claire Bursar',
    company: BASE_COMPANY,
    member: {
      id: 'm-bursar',
      name: 'Claire Bursar',
      username: 'claire',
      role: 'standard',
      isReadOnlyClientApprover: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  });

  assert.equal(getDefaultViewForActor(engineer), 'engineer-workspace');
  assert.equal(getDefaultViewForActor(standardUser), 'standard-portal');

  // Engineer cannot access Admin users, billing/job-costing, contractors, or companies
  assert.deepEqual(resolveGuardedView('users', engineer), {
    view: 'engineer-workspace',
    redirected: true,
    deniedView: 'users',
  });
  assert.deepEqual(resolveGuardedView('job-costing', engineer), {
    view: 'engineer-workspace',
    redirected: true,
    deniedView: 'job-costing',
  });
  assert.equal(canActorAccessNavSection('job-costing', engineer), false);
  assert.equal(canActorAccessNavSection('contractors', engineer), false);

  // Standard User cannot access PPM, Assets register, Document Vault, Job Costing, or Users
  assert.deepEqual(resolveGuardedView('ppm-schedule', standardUser), {
    view: 'standard-portal',
    redirected: true,
    deniedView: 'ppm-schedule',
  });
  assert.deepEqual(resolveGuardedView('job-costing', standardUser), {
    view: 'standard-portal',
    redirected: true,
    deniedView: 'job-costing',
  });
  assert.equal(canActorAccessNavSection('ppm-schedule', standardUser), false);

  // Standard User with isReadOnlyClientApprover CAN view job-costing (read-only redacted)
  assert.equal(resolveGuardedView('job-costing', clientApprover).redirected, false);
  assert.equal(getRbacPermissions(clientApprover).canViewReadOnlyClientCommercial, true);
  assert.equal(getRbacPermissions(clientApprover).canManageContractorsAndCommercial, false);
});

test('query-layer redaction strips internalNotes, internalMargin, costCentreNotes, and supplierRawQuotes for standard_user and engineer', () => {
  const admin = resolveRbacActor({
    rawRole: 'company_admin',
    isSuperAdmin: false,
    displayName: 'Admin Boss',
    company: BASE_COMPANY,
  });
  const engineer = resolveRbacActor({
    rawRole: 'engineer',
    isSuperAdmin: false,
    displayName: 'Alex Morgan',
    company: BASE_COMPANY,
    member: {
      id: 'eng-1',
      name: 'Alex Morgan',
      username: 'alex',
      role: 'engineer',
      tradeTags: ['HVAC', 'Mechanical'],
      siteIds: ['North Block'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  });
  const standardUser = resolveRbacActor({
    rawRole: 'standard',
    isSuperAdmin: false,
    uid: 'uid-sarah',
    displayName: 'Sarah Jenkins',
    email: 'sarah.jenkins@oakridge.ac.uk',
    company: BASE_COMPANY,
  });

  const rawJob = makeReactiveJob({
    assignedEngineerId: 'eng-1',
    assignedEngineerName: 'Alex Morgan',
  });

  // Admin sees full record
  const adminJob = redactReactiveJobForActor(rawJob, admin);
  assert.match(adminJob.internalNotes || '', /warranty margin/);
  assert.equal(adminJob.internalMargin, 420);
  assert.match(adminJob.costCentreNotes || '', /CAPEX/);
  assert.equal(adminJob.supplierRawQuotes?.length, 2);

  // Engineer retains internal work notes on assigned job, but commercial margin/cost-centre/raw quotes are stripped
  const engJob = redactReactiveJobForActor(rawJob, engineer);
  assert.match(engJob.internalNotes || '', /warranty margin/);
  assert.equal(engJob.internalMargin, undefined);
  assert.equal(engJob.costCentreNotes, undefined);
  assert.equal(engJob.supplierRawQuotes, undefined);

  // Standard User has ALL internal notes, commercial margins, costCentreNotes, and supplierRawQuotes stripped
  const stdJob = redactReactiveJobForActor(rawJob, standardUser);
  assert.equal(stdJob.internalNotes, undefined);
  assert.equal(stdJob.internalMargin, undefined);
  assert.equal(stdJob.costCentreNotes, undefined);
  assert.equal(stdJob.supplierRawQuotes, undefined);
  // Internal staff 'note' entries are stripped; client-safe milestone notes survive
  assert.equal(
    (stdJob.notes || []).some((n) => n.text.includes('Internal margin')),
    false
  );
});

test('reactive jobs, assets, POs, quotes, and compliance documents are strictly scoped & redacted per role', () => {
  const engineer = resolveRbacActor({
    rawRole: 'engineer',
    isSuperAdmin: false,
    displayName: 'Alex Morgan',
    company: BASE_COMPANY,
    member: {
      id: 'eng-1',
      name: 'Alex Morgan',
      username: 'alex',
      role: 'engineer',
      tradeTags: ['HVAC', 'Mechanical'],
      siteIds: ['North Block'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  });
  const standardUser = resolveRbacActor({
    rawRole: 'standard',
    isSuperAdmin: false,
    uid: 'uid-sarah',
    displayName: 'Sarah Jenkins',
    email: 'sarah.jenkins@oakridge.ac.uk',
    company: BASE_COMPANY,
  });
  const clientApprover = resolveRbacActor({
    rawRole: 'standard',
    isSuperAdmin: false,
    uid: 'uid-claire',
    displayName: 'Claire Bursar',
    company: BASE_COMPANY,
    member: {
      id: 'm-claire',
      name: 'Claire Bursar',
      username: 'claire',
      role: 'standard',
      isReadOnlyClientApprover: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  });

  // Reactive jobs scoped strictly to own tickets for standard_user
  const ownJob = makeReactiveJob({ id: 'j-own', reporterUid: 'uid-sarah' });
  const otherJob = makeReactiveJob({
    id: 'j-other',
    reporterUid: 'uid-someone-else',
    reporterName: 'David Smith',
    reporterEmail: 'david@oakridge.ac.uk',
  });
  assert.deepEqual(
    scopeReactiveJobsForActor([ownJob, otherJob], standardUser).map((j) => j.id),
    ['j-own']
  );

  // Asset redaction
  const stdAsset = redactAssetForActor(SAMPLE_ASSET, standardUser);
  assert.equal(stdAsset.assetCode, 'AHU-01');
  assert.equal(stdAsset.building, 'North Block');
  assert.equal(stdAsset.replacementCost, undefined);
  assert.equal(stdAsset.maintenanceNotes, '');
  assert.equal(stdAsset.lastCompletedDate, '');
  assert.equal(stdAsset.assignedTo, '');

  const engAsset = redactAssetForActor(SAMPLE_ASSET, engineer);
  assert.equal(engAsset.manufacturer, 'Daikin');
  assert.match(engAsset.maintenanceNotes || '', /belts due/);
  assert.equal(engAsset.replacementCost, undefined);
  assert.equal(scopeAssetsForActor([SAMPLE_ASSET], standardUser).length, 1);

  // PO & Quote scoping and redaction
  const po = makePO();
  const approvedQuote = makeQuote({ id: 'q-approved', status: 'approved' });
  const draftQuote = makeQuote({ id: 'q-draft', status: 'draft' });

  assert.deepEqual(scopePurchaseOrdersForActor([po], engineer), []);
  assert.deepEqual(scopePurchaseOrdersForActor([po], standardUser), []);
  assert.deepEqual(scopeQuotesForActor([approvedQuote, draftQuote], engineer), []);
  assert.deepEqual(scopeQuotesForActor([approvedQuote, draftQuote], standardUser), []);

  const clientPos = scopePurchaseOrdersForActor([po], clientApprover);
  assert.equal(clientPos.length, 1);
  assert.equal(clientPos[0].internalNotes, undefined);
  assert.equal(clientPos[0].internalMargin, undefined);
  assert.equal(clientPos[0].costCentreNotes, undefined);
  assert.equal(clientPos[0].supplierRawQuotes, undefined);
  assert.equal(clientPos[0].lineItems[0].unitCost, 0);
  assert.equal(redactPurchaseOrderForActor(po, clientApprover)?.grossAmount, 1440);

  const clientQuotes = scopeQuotesForActor([approvedQuote, draftQuote], clientApprover);
  assert.deepEqual(
    clientQuotes.map((q) => q.id),
    ['q-approved']
  );
  const redactedQuote = redactQuoteForActor(approvedQuote, clientApprover);
  assert.equal(redactedQuote?.internalNotes, undefined);
  assert.equal(redactedQuote?.grossAmount, 610);
  assert.equal(redactedQuote?.lineItems[0].unitCost, 0);

  // Compliance documents scoping
  const ramsDoc = makeComplianceDoc({ id: 'd-rams', category: 'rams', building: 'North Block' });
  const invoiceDoc = makeComplianceDoc({ id: 'd-inv', category: 'invoice', building: 'North Block' });
  const quoteDoc = makeComplianceDoc({ id: 'd-quote', category: 'contractor_quote', building: 'North Block' });

  assert.deepEqual(scopeComplianceDocumentsForActor([ramsDoc, invoiceDoc, quoteDoc], standardUser), []);
  assert.deepEqual(
    scopeComplianceDocumentsForActor([ramsDoc, invoiceDoc, quoteDoc], engineer).map((d) => d.id),
    ['d-rams']
  );
});

test('allowEngineerSelfAssign OFF vs ON enforces trade/site scoping, excludes Emergency/Urgent/statutory, and atomically locks claims', async () => {
  const makeEngineer = (allowSelfAssign: boolean, id = 'eng-1', name = 'Alex Morgan') =>
    resolveRbacActor({
      rawRole: 'engineer',
      isSuperAdmin: false,
      displayName: name,
      company: { ...BASE_COMPANY, allowEngineerSelfAssign: allowSelfAssign },
      member: {
        id,
        name,
        username: id,
        role: 'engineer',
        tradeTags: ['HVAC', 'Mechanical'],
        siteIds: ['North Block'],
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    });

  // 1. Default OFF blocks Open Pool visibility and claiming
  const engOff = makeEngineer(false);
  const routineJob = makeReactiveJob({
    id: 'pool-off-1',
    urgency: 'Routine',
    category: 'HVAC',
    site: 'North Block',
  });
  assert.equal(isJobEligibleForEngineerOpenPool(routineJob, engOff).eligible, false);
  assert.deepEqual(scopeReactiveJobsForActor([routineJob], engOff), []);
  await assert.rejects(
    () => claimOpenPoolJobAtomically(routineJob, engOff, { syncToCloud: false }),
    /disabled/i
  );

  // 2. ON excludes Emergency, Urgent, Statutory, wrong-trade, and wrong-site jobs
  const engOn = makeEngineer(true);
  const eligible = makeReactiveJob({ id: 'j-ok', urgency: 'Routine', category: 'HVAC', site: 'North Block' });
  const emergency = makeReactiveJob({ id: 'j-emerg', urgency: 'Emergency', category: 'HVAC', site: 'North Block' });
  const urgent = makeReactiveJob({ id: 'j-urg', urgency: 'Urgent', category: 'HVAC', site: 'North Block' });
  const statutory = makeReactiveJob({ id: 'j-stat', urgency: 'Routine', isStatutory: true, category: 'HVAC', site: 'North Block' });
  const wrongTrade = makeReactiveJob({ id: 'j-elec', urgency: 'Routine', category: 'Electrical', site: 'North Block' });
  const wrongSite = makeReactiveJob({ id: 'j-south', urgency: 'Routine', category: 'HVAC', site: 'South Annex' });

  assert.equal(isJobEligibleForEngineerOpenPool(eligible, engOn).eligible, true);
  assert.equal(isJobEligibleForEngineerOpenPool(emergency, engOn).eligible, false);
  assert.equal(isJobEligibleForEngineerOpenPool(urgent, engOn).eligible, false);
  assert.equal(isJobEligibleForEngineerOpenPool(statutory, engOn).eligible, false);
  assert.equal(isJobEligibleForEngineerOpenPool(wrongTrade, engOn).eligible, false);
  assert.equal(isJobEligibleForEngineerOpenPool(wrongSite, engOn).eligible, false);

  assert.deepEqual(
    scopeReactiveJobsForActor(
      [eligible, emergency, urgent, statutory, wrongTrade, wrongSite],
      engOn
    ).map((j) => j.id),
    ['j-ok']
  );

  // 3. Atomic claim logs claimedByEngineerAt and blocks second engineer from double-claiming
  const engA = makeEngineer(true, 'eng-a', 'Alex Morgan');
  const engB = makeEngineer(true, 'eng-b', 'Sam Patel');
  const poolJob = makeReactiveJob({
    id: `pool-atomic-${Date.now()}`,
    urgency: 'Routine',
    category: 'HVAC',
    site: 'North Block',
  });

  const claimed = await claimOpenPoolJobAtomically(poolJob, engA, { syncToCloud: false });
  assert.equal(claimed.assignedEngineerId, 'eng-a');
  assert.equal(claimed.assignedEngineerName, 'Alex Morgan');
  assert.equal(claimed.claimedByEngineerId, 'eng-a');
  assert.ok(claimed.claimedByEngineerAt);

  await assert.rejects(
    () => claimOpenPoolJobAtomically(claimed, engB, { syncToCloud: false }),
    /already assigned/i
  );
});

test('Audit Guardrail blocks hard-delete on SFG20 audit logs, approved POs, and verified/statutory docs while allowing void/archive with mandatory reason', async () => {
  const approvedPo = makePO({ id: 'po-approved-guard', status: 'approved' });
  const draftPo = makePO({ id: 'po-draft-guard', status: 'draft' });
  const verifiedDoc = makeComplianceDoc({
    id: 'doc-verified-guard',
    category: 'service_sheet',
    verifiedAt: '2026-03-10T12:00:00.000Z',
    verifiedBy: 'Admin',
  });
  const statutoryDoc = makeComplianceDoc({
    id: 'doc-stat-guard',
    category: 'statutory_certificate',
  });

  assert.equal(canHardDeleteRecord('sfg20_audit_log', { status: 'completed' }).allowed, false);
  assert.equal(canHardDeleteRecord('purchase_order', approvedPo).allowed, false);
  assert.equal(canHardDeleteRecord('purchase_order', draftPo).allowed, true);
  assert.equal(canHardDeleteRecord('compliance_document', verifiedDoc).allowed, false);
  assert.equal(canHardDeleteRecord('compliance_document', statutoryDoc).allowed, false);

  await assert.rejects(
    () =>
      removeCompanyPurchaseOrder(approvedPo.id, {
        isDemoMode: true,
        existingStatus: approvedPo.status,
      }),
    /cannot be hard-deleted/i
  );
  await assert.rejects(
    () => deleteComplianceDocument(statutoryDoc, { isDemoMode: true }),
    /cannot be hard-deleted/i
  );

  assert.equal(validateVoidArchiveReason('').valid, false);
  assert.equal(validateVoidArchiveReason('dup').valid, false);
  assert.equal(validateVoidArchiveReason('Superseded by revised PO-2026-009').valid, true);

  const voidedPo = await voidOrArchivePurchaseOrder(
    approvedPo,
    'Duplicate PO raised in error; superseded by PO-2026-009',
    'Admin Boss',
    { isDemoMode: true }
  );
  assert.equal(voidedPo.status, 'cancelled');
  assert.match(voidedPo.voidReason || '', /Duplicate PO/);
  assert.ok(voidedPo.voidedAt);

  const archivedDoc = await archiveComplianceDocument(
    statutoryDoc,
    'Superseded by renewed 2026 CP12 certificate',
    'Admin Boss',
    { isDemoMode: true }
  );
  assert.equal(archivedDoc.recordStatus, 'archived');
  assert.match(archivedDoc.archiveReason || '', /renewed 2026 CP12/);
  assert.ok(archivedDoc.archivedAt);
});

test('Standard User anonymous duplicate deflection & 1-tap Fixed / Still an issue confirmation work cleanly', async () => {
  const todayJob = makeReactiveJob({
    id: 'j-dup-1',
    referenceNumber: 'BRK-2026-555',
    site: 'North Block',
    location: 'Room 204',
    reporterName: 'Confidential Staff Member',
    reporterEmail: 'secret@oakridge.ac.uk',
    status: 'reported',
  });

  const alert = findAnonymousDuplicateAlert([todayJob], {
    site: 'North Block',
    location: 'Room 204',
  });
  assert.ok(alert);
  assert.equal(alert?.referenceNumber, 'BRK-2026-555');
  assert.equal((alert as unknown as Record<string, unknown>).reporterName, undefined);
  assert.equal((alert as unknown as Record<string, unknown>).reporterEmail, undefined);

  const completedJob = makeReactiveJob({
    id: 'j-confirm-1',
    status: 'completed',
    reporterUid: 'uid-sarah',
  });

  const fixed = await confirmCompletedJobByRequester(
    completedJob,
    'fixed',
    { uid: 'uid-sarah', name: 'Sarah Jenkins' },
    undefined,
    { syncToCloud: false }
  );
  assert.equal(fixed.requesterConfirmation, 'fixed');
  assert.equal(fixed.status, 'completed');

  const reopened = await confirmCompletedJobByRequester(
    completedJob,
    'still_an_issue',
    { uid: 'uid-sarah', name: 'Sarah Jenkins' },
    'Still leaking when heating turns on',
    { syncToCloud: false }
  );
  assert.equal(reopened.requesterConfirmation, 'still_an_issue');
  assert.equal(reopened.status, 'reported');
  assert.match(reopened.requesterConfirmationNote || '', /Still leaking/);
});
