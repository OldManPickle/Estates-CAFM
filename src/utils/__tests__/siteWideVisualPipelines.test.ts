import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSET_LIFECYCLE_STAGES,
  COMMERCIAL_PIPELINE_STAGES,
  COMPLIANCE_VAULT_STAGES,
  CONTRACTOR_GATE_STAGES,
  PERSONAL_JOBS_STAGES,
  PPM_PIPELINE_STAGES,
  buildAssetLifecyclePipeline,
  buildCommercialPoPipeline,
  buildComplianceVaultPipeline,
  buildContractorAccessPipeline,
  buildPersonalJobsPipeline,
  buildPpmLifecyclePipeline,
} from '../siteWideVisualPipelines';
import type {
  AssetItem,
  ComplianceDocument,
  ContractorQuote,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  ExplicitAssetGroup,
  PermitToWorkRecord,
  PersonalJob,
  PurchaseOrderRecord,
} from '../../types';

const NOW = new Date('2027-01-15T12:00:00Z');

const SAMPLE_ASSETS: AssetItem[] = [
  {
    id: 'ast-b1',
    assetCode: 'LH-BLR-01',
    assetDescription: 'Commercial Gas Boiler',
    building: 'London House',
    location: 'Basement Plant Room',
    assetSystem: 'HVAC & Heating',
    sfg20Tier: 'Red (Statutory)',
    sfg20Code: 'SFG20 05-01',
    bsriaRisk: 'High',
    ppmFrequency: 'Annual',
    nextDueDate: '2027-01-01',
    lastCompletedDate: '2026-01-01',
    installDate: '2014-01-01',
    expectedLifeYears: 15,
    assignedTo: 'Apex Mechanical Services Ltd',
    assetStatus: 'Active',
  },
  {
    id: 'ast-b2',
    assetCode: 'LH-BLR-02',
    assetDescription: 'Commercial Gas Boiler',
    building: 'London House',
    location: 'Basement Plant Room',
    assetSystem: 'HVAC & Heating',
    sfg20Tier: 'Red (Statutory)',
    sfg20Code: 'SFG20 05-01',
    bsriaRisk: 'High',
    ppmFrequency: 'Annual',
    nextDueDate: '2027-03-01',
    lastCompletedDate: '2026-03-01',
    installDate: '2016-01-01',
    expectedLifeYears: 15,
    assignedTo: 'Apex Mechanical Services Ltd',
    assetStatus: 'Active',
  },
  {
    id: 'ast-ahu-1',
    assetCode: 'WGH-AHU-01',
    assetDescription: 'Main Hall Air Handling Unit',
    building: 'William Goodenough House',
    location: 'Roof Plant',
    assetSystem: 'HVAC & Heating',
    sfg20Tier: 'Amber (Optimal)',
    bsriaRisk: 'Medium',
    ppmFrequency: 'Quarterly',
    nextDueDate: '2027-04-01',
    lastCompletedDate: '2027-01-05',
    installDate: '2022-01-01',
    expectedLifeYears: 20,
    assignedTo: 'In-House Estates',
    assetStatus: 'Active',
  },
] as unknown as AssetItem[];

const SAMPLE_EXPLICIT_GROUPS: ExplicitAssetGroup[] = [
  {
    id: 'grp-boilers',
    orgId: 'org-1',
    name: 'London House Commercial Gas Boilers',
    building: 'London House',
    location: 'Basement Plant Room',
    assetSystem: 'HVAC & Heating',
    assetIds: ['ast-b1', 'ast-b2'],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
] as unknown as ExplicitAssetGroup[];

const SAMPLE_CONTRACTORS: ContractorSupplier[] = [
  {
    id: 'con-apex',
    companyName: 'Apex Mechanical Services Ltd',
    tradeCategory: 'Gas & Heating',
    primaryContact: 'Dave Miller',
    email: 'dave@apexmech.co.uk',
    phone: '020 7946 0111',
    insuranceExpiryDate: '2027-12-31',
    ramsExpiryDate: '2027-12-31',
    accreditations: ['Gas Safe'],
    status: 'Active',
  },
  {
    id: 'con-spark',
    companyName: 'SparkSafe Electrical Ltd',
    tradeCategory: 'Electrical',
    primaryContact: 'Sarah Lee',
    email: 'sarah@sparksafe.co.uk',
    phone: '020 7946 0222',
    insuranceExpiryDate: '2026-12-01',
    ramsExpiryDate: '2027-08-01',
    accreditations: ['NICEIC'],
    status: 'Active',
  },
] as unknown as ContractorSupplier[];

const SAMPLE_POS: PurchaseOrderRecord[] = [
  {
    id: 'po-1',
    poNumber: 'PO-2027-088',
    title: 'Annual Boiler Plant Service (Grouped Split)',
    contractorId: 'con-apex',
    contractorName: 'Apex Mechanical Services Ltd',
    assetId: 'ast-b1',
    assetCode: 'LH-BLR-01',
    additionalAssetIds: ['ast-b2'],
    building: 'London House',
    costCodeLabel: 'HVAC-MAINT',
    status: 'invoiced',
    netAmount: 1100,
    vatAmount: 220,
    grossAmount: 1320,
    quotedAmount: 1200,
    invoicedGrossAmount: 1450,
    requestedAt: '2027-01-05T09:00:00Z',
    updatedAt: '2027-01-14T15:00:00Z',
  },
  {
    id: 'po-2',
    poNumber: 'PO-2027-091',
    title: 'AHU Belt & Filter Pack',
    contractorId: 'con-apex',
    contractorName: 'Apex Mechanical Services Ltd',
    assetId: 'ast-ahu-1',
    assetCode: 'WGH-AHU-01',
    building: 'William Goodenough House',
    status: 'pending_approval',
    netAmount: 400,
    vatAmount: 80,
    grossAmount: 480,
    requestedAt: '2027-01-14T09:00:00Z',
    updatedAt: '2027-01-14T09:00:00Z',
  },
] as unknown as PurchaseOrderRecord[];

const SAMPLE_QUOTES: ContractorQuote[] = [
  {
    id: 'q-1',
    quoteNumber: 'QT-2027-014',
    title: 'Emergency Expansion Vessel Replacement',
    contractorId: 'con-apex',
    contractorName: 'Apex Mechanical Services Ltd',
    assetId: 'ast-b1',
    assetCode: 'LH-BLR-01',
    building: 'London House',
    status: 'submitted',
    netAmount: 950,
    vatAmount: 190,
    grossAmount: 1140,
    submittedAt: '2027-01-13T10:00:00Z',
    updatedAt: '2027-01-13T10:00:00Z',
  },
] as unknown as ContractorQuote[];

const SAMPLE_DOCS: ComplianceDocument[] = [
  {
    id: 'doc-exp',
    title: 'CP12 Commercial Gas Safety Certificate',
    category: 'gas_safety',
    certificateType: 'CP12 Commercial Gas Safety',
    certificateNumber: 'CP12-2026-004',
    entityType: 'asset',
    assetId: 'ast-b1',
    assetCode: 'LH-BLR-01',
    additionalAssetIds: ['ast-b2'],
    building: 'London House',
    contractorId: 'con-apex',
    contractorName: 'Apex Mechanical Services Ltd',
    fileName: 'cp12-london-house.pdf',
    uploadedAt: '2026-01-10T10:00:00Z',
    uploadedBy: 'Estates Manager',
    expiryDate: '2027-01-05',
  },
  {
    id: 'doc-ok',
    title: 'AHU Filter Service Record',
    category: 'ppm_certificate',
    certificateType: 'SFG20 Service Certificate',
    entityType: 'asset',
    assetId: 'ast-ahu-1',
    assetCode: 'WGH-AHU-01',
    building: 'William Goodenough House',
    fileName: 'ahu-q1-2027.pdf',
    uploadedAt: '2027-01-05T14:00:00Z',
    uploadedBy: 'In-House Engineer',
    expiryDate: '2027-12-31',
    verifiedBy: 'Head of Estates',
    verifiedAt: '2027-01-06T09:00:00Z',
  },
] as unknown as ComplianceDocument[];

const SAMPLE_PERMITS: PermitToWorkRecord[] = [
  {
    id: 'ptw-1',
    permitNumber: 'PTW-2027-0014',
    permitType: 'hot_works',
    status: 'fire_watch',
    building: 'London House',
    location: 'Basement Plant Room',
    contractorId: 'con-apex',
    contractorName: 'Apex Mechanical Services Ltd',
    assetId: 'ast-b1',
    assetCode: 'LH-BLR-01',
    hotWorksFireWatchMinutes: 60,
    fireWatchStartedAt: '2027-01-15T11:30:00Z',
    createdAt: '2027-01-15T08:30:00Z',
    updatedAt: '2027-01-15T11:30:00Z',
  },
] as unknown as PermitToWorkRecord[];

const SAMPLE_VISITS: ContractorSiteVisitRecord[] = [
  {
    id: 'vis-blocked',
    badgeCode: 'CON-9901',
    contractorId: 'con-spark',
    contractorName: 'SparkSafe Electrical Ltd',
    engineerName: 'Mark Owen',
    building: 'London House',
    purpose: 'Distribution Board Thermal Scan',
    assetId: 'ast-b1',
    assetCode: 'LH-BLR-01',
    signedInAt: '2027-01-15T09:15:00Z',
    gateStatus: 'blocked',
    pliCheckPassed: false,
    pliStatusLabel: 'PLI Expired 45d ago',
    ramsCheckPassed: true,
  },
  {
    id: 'vis-active',
    badgeCode: 'CON-9902',
    contractorId: 'con-apex',
    contractorName: 'Apex Mechanical Services Ltd',
    engineerName: 'Dave Miller',
    building: 'London House',
    location: 'Basement Plant Room',
    purpose: 'Boiler Header Brazing & Annual Service',
    assetId: 'ast-b1',
    assetCode: 'LH-BLR-01',
    permitId: 'ptw-1',
    purchaseOrderId: 'po-1',
    purchaseOrderNumber: 'PO-2027-088',
    signedInAt: '2027-01-15T08:45:00Z',
    gateStatus: 'on_site',
    pliCheckPassed: true,
    ramsCheckPassed: true,
  },
] as unknown as ContractorSiteVisitRecord[];

const SAMPLE_PERSONAL_JOBS: PersonalJob[] = [
  {
    id: 'pj-1',
    title: 'Inspect Basement Pump Seal Leak',
    stage: 'started',
    priority: 'High',
    ownerName: 'Alex Carter',
    dueDate: '2027-01-10',
    linkedAssetId: 'ast-b1',
    linkedAssetCode: 'LH-BLR-01',
    linkedBuilding: 'London House',
    linkedPoId: 'po-1',
    linkedPoNumber: 'PO-2027-088',
    createdAt: '2027-01-08T08:00:00Z',
    updatedAt: '2027-01-12T10:00:00Z',
  },
  {
    id: 'pj-2',
    title: 'Replace Lobby Emergency Bulkhead',
    stage: 'completed',
    priority: 'Medium',
    ownerName: 'Alex Carter',
    dueDate: '2027-01-14',
    linkedBuilding: 'William Goodenough House',
    createdAt: '2027-01-10T08:00:00Z',
    updatedAt: '2027-01-14T16:00:00Z',
  },
] as unknown as PersonalJob[];

test('buildPpmLifecyclePipeline builds 6-stage PPM lifecycle including Grouped Assets and Single Assets', () => {
  const res = buildPpmLifecyclePipeline({
    assets: SAMPLE_ASSETS,
    explicitGroups: SAMPLE_EXPLICIT_GROUPS,
    contractors: SAMPLE_CONTRACTORS,
    purchaseOrders: SAMPLE_POS,
    documents: SAMPLE_DOCS,
    siteVisits: SAMPLE_VISITS,
    now: NOW,
  });

  assert.equal(PPM_PIPELINE_STAGES.length, 6);
  assert.ok(res.rows.length >= 4);
  const groupRow = res.rows.find((r) => r.meta.kind === 'group');
  assert.ok(groupRow);
  assert.equal(groupRow.assetOrGroupChip?.isGroup, true);
  assert.equal(groupRow.stages.length, 6);
  assert.equal(Boolean(res.rows[0].isBlockedRow || res.rows[0].hasException), true);
});

test('buildCommercialPoPipeline builds 6-stage Commercial PO pipeline with variance alerts and grouped multi-asset splits', () => {
  const res = buildCommercialPoPipeline({
    purchaseOrders: SAMPLE_POS,
    quotes: SAMPLE_QUOTES,
    contractors: SAMPLE_CONTRACTORS,
    assets: SAMPLE_ASSETS,
    explicitGroups: SAMPLE_EXPLICIT_GROUPS,
    siteVisits: SAMPLE_VISITS,
  });

  assert.equal(COMMERCIAL_PIPELINE_STAGES.length, 6);
  assert.equal(res.rows.length, 3);
  const splitPoRow = res.rows.find((r) => r.reference === 'PO-2027-088');
  assert.ok(splitPoRow);
  assert.equal(splitPoRow.assetOrGroupChip?.isGroup, true);
  assert.ok(splitPoRow.filterTags.includes('grouped_split'));
  assert.ok(splitPoRow.filterTags.includes('variance'));
  assert.equal(res.totalValueGbp, 1320 + 480);
});

test('buildComplianceVaultPipeline builds 5-stage Compliance Vault pipeline prioritising expired group certs first', () => {
  const res = buildComplianceVaultPipeline({
    documents: SAMPLE_DOCS,
    assets: SAMPLE_ASSETS,
    explicitGroups: SAMPLE_EXPLICIT_GROUPS,
    contractors: SAMPLE_CONTRACTORS,
    now: NOW,
  });

  assert.equal(COMPLIANCE_VAULT_STAGES.length, 5);
  assert.equal(res.rows.length, 2);
  assert.equal(res.rows[0].isBlockedRow, true);
  assert.equal(res.rows[0].assetOrGroupChip?.isGroup, true);
  assert.equal(res.rows[0].stages[3].state, 'blocked');
  assert.equal(res.rows[0].stages[4].state, 'pending');
  assert.equal(res.rows[1].isCompleted, true);
});

test('buildContractorAccessPipeline builds 5-stage Contractor Access & PTW pipeline with grouped asset linkage', () => {
  const res = buildContractorAccessPipeline({
    visits: SAMPLE_VISITS,
    permits: SAMPLE_PERMITS,
    contractors: SAMPLE_CONTRACTORS,
    purchaseOrders: SAMPLE_POS,
    assets: SAMPLE_ASSETS,
    explicitGroups: SAMPLE_EXPLICIT_GROUPS,
    now: NOW,
  });

  assert.equal(CONTRACTOR_GATE_STAGES.length, 5);
  assert.equal(res.rows.length, 2);
  assert.equal(res.rows[0].isBlockedRow, true);
  assert.equal(res.rows[0].nextAction.id, 'send_renewal');
  assert.equal(res.rows[0].assetOrGroupChip?.isGroup, true);
  const activePtwRow = res.rows.find((r) => r.reference === 'CON-9902');
  assert.equal(activePtwRow?.stages[3].state, 'warning');
  assert.equal(activePtwRow?.nextAction.id, 'inspect_ptw');
});

test('buildAssetLifecyclePipeline builds 5-stage Asset & Grouped Plant Lifecycle pipeline', () => {
  const res = buildAssetLifecyclePipeline({
    assets: SAMPLE_ASSETS,
    explicitGroups: SAMPLE_EXPLICIT_GROUPS,
    purchaseOrders: SAMPLE_POS,
    documents: SAMPLE_DOCS,
    contractors: SAMPLE_CONTRACTORS,
    now: NOW,
  });

  assert.equal(ASSET_LIFECYCLE_STAGES.length, 5);
  const groupRow = res.rows.find((r) => r.meta.kind === 'group');
  const singleRow = res.rows.find((r) => r.meta.kind === 'single');
  assert.ok(groupRow);
  assert.ok(singleRow);
  assert.equal(groupRow.assetOrGroupChip?.isGroup, true);
  assert.ok(res.filterTabs.some((t) => t.id === 'group' && t.count >= 1));
});

test('buildPersonalJobsPipeline builds 4-stage Personal / In-House Jobs pipeline surfacing overdue and escalated tasks', () => {
  const res = buildPersonalJobsPipeline({
    jobs: SAMPLE_PERSONAL_JOBS,
    now: NOW,
  });

  assert.equal(PERSONAL_JOBS_STAGES.length, 4);
  assert.equal(res.rows.length, 2);
  assert.equal(res.rows[0].id, 'myjob-pj-1');
  assert.equal(res.rows[0].hasException, true);
  assert.equal(res.rows[1].isCompleted, true);
});
