import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  ContractorSupplier,
  ManagedTeamMember,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import type { RelationalDataset } from '../relationalGraph';
import {
  buildUniversalTimeline,
  detectTrackClashes,
  evaluateTradeMatch,
} from '../universalTimeline';
import { buildTamperEvidentBundleManifest, sha256Hex } from '../auditBundleChecksum';
import { computePoCostBreakdown } from '../../components/shared/CostBreakdownBar';
import {
  createDefaultCommercialVisibilitySettings,
  projectQuoteForCustomerView,
} from '../commercialQuotes';

const REF_NOW = new Date('2026-12-29T12:00:00.000Z');

const CONTRACTOR_1: ContractorSupplier = {
  id: 'CON-1',
  orgId: 'tenant-a',
  companyName: 'Apex Boiler & HVAC Ltd',
  tradeCategory: 'HVAC',
  accountNumber: 'ACC-101',
  status: 'Active',
  primaryContactName: 'Sarah Jenkins',
  email: 'sarah@apexhvac.co.uk',
  officePhone: '020 7946 0001',
  emergencyPhone: '0800 555 0101',
  contractStartDate: '2026-01-01',
  contractEndDate: '2027-01-05', // Expires BEFORE the 2027-01-12 scheduled visit!
};

const ASSET_1: AssetItem = {
  id: 'AST-1',
  orgId: 'tenant-a',
  assetCode: 'BLR-01',
  assetDescription: 'Primary Condensing Boiler 1',
  building: 'London House',
  location: 'Basement Plantroom',
  assetSystem: 'Heating & Boilers',
  assetStatus: 'Active',
  assetGroup: 'Boiler Bank A',
  parentGroupId: 'GRP-BOILERS',
  parentGroupName: 'Primary Boiler Bank',
  isVirtualParent: false,
  assetQuantity: 1,
  sfg20Tier: 'Statutory',
  bsriaRisk: 'High',
  ppmFrequency: 'Quarterly',
  assignedTo: 'Apex Boiler & HVAC Ltd',
  contractorId: 'CON-1',
  nextDueDate: '2027-01-12',
};

const ASSET_2: AssetItem = {
  ...ASSET_1,
  id: 'AST-2',
  assetCode: 'BLR-02',
  assetDescription: 'Standby Condensing Boiler 2',
  nextDueDate: '2027-01-15',
};

const PPM_1: AssetPpmRegime = {
  id: 'PPM-1',
  orgId: 'tenant-a',
  assetId: 'AST-1',
  regimeName: 'Quarterly Gas Burner & Safety Check',
  sfg20Tier: 'Statutory',
  frequency: 'Quarterly',
  anchorMode: 'fixed_schedule',
  nextDueDate: '2027-01-12',
  lastCompletedDate: '2026-12-10',
  assignedTo: 'Apex Boiler & HVAC Ltd',
  contractorId: 'CON-1',
  requiresCertificate: true,
  estimatedHours: 3,
  active: true,
  updatedAt: '2026-12-10T10:00:00.000Z',
};

// Overlapping PPM on same day to test clash detection
const PPM_1_CLASH: AssetPpmRegime = {
  ...PPM_1,
  id: 'PPM-1-CLASH',
  regimeName: 'Annual Flue Gas Analyser Calibration',
  nextDueDate: '2027-01-12',
  lastCompletedDate: undefined,
};

// 3 breakdowns in the last 30 days on AST-1 to trigger repeat-fault cue (↻ 3x in 30d)
const CALLOUT_1: CalloutRecord = {
  id: 'CO-1',
  orgId: 'tenant-a',
  referenceNumber: 'CAL-2026-001',
  calloutDateTime: '2026-12-15T10:00:00.000Z',
  resolvedDateTime: '2026-12-15T13:00:00.000Z',
  assignmentType: 'contractor',
  contractorId: 'CON-1',
  contractorName: 'Apex Boiler & HVAC Ltd',
  assetId: 'AST-1',
  assetCode: 'BLR-01',
  assetDescription: 'Primary Condensing Boiler 1',
  building: 'London House',
  location: 'Basement Plantroom',
  defectDescription: 'Ignition lockout fault 1',
  priority: 'Urgent',
  contractorAttended: true,
  isResolved: true,
  status: 'closed',
  loggedBy: 'Admin',
  updatedAt: '2026-12-15T13:00:00.000Z',
  updatedBy: 'Admin',
};

const CALLOUT_2: CalloutRecord = {
  ...CALLOUT_1,
  id: 'CO-2',
  referenceNumber: 'CAL-2026-002',
  calloutDateTime: '2026-12-20T09:00:00.000Z',
  resolvedDateTime: '2026-12-20T12:00:00.000Z',
  defectDescription: 'Ignition lockout fault 2',
};

const REACTIVE_3: ReactiveBreakdownJob = {
  id: 'RJ-3',
  referenceNumber: 'JOB-2026-003',
  tenantId: 'tenant-a',
  tenantSlug: 'tenant-a',
  source: 'manual',
  site: 'London House',
  location: 'Basement Plantroom',
  assetId: 'AST-1',
  assetCode: 'BLR-01',
  category: 'HVAC',
  urgency: 'Urgent',
  description: 'Pressure sensor spike during morning start',
  status: 'ongoing',
  assignedEngineerId: 'ENG-1',
  assignedEngineerName: 'Marcus Reid',
  isPaused: false,
  accumulatedWorkSeconds: 1800,
  notes: [],
  createdAt: '2026-12-29T09:00:00.000Z',
  startedAt: '2026-12-29T09:30:00.000Z',
  updatedAt: '2026-12-29T10:00:00.000Z',
};

const PO_1: PurchaseOrderRecord = {
  id: 'PO-1',
  orgId: 'tenant-a',
  poNumber: 'PO-2026-0501',
  title: 'Boiler Ignition Control Board & Call-Out',
  status: 'approved',
  sourceType: 'callout',
  calloutId: 'CO-1',
  assetId: 'AST-1',
  assetCode: 'BLR-01',
  contractorId: 'CON-1',
  contractorName: 'Apex Boiler & HVAC Ltd',
  lineItems: [
    { id: 'l1', description: 'Call-out labour', category: 'labour', quantity: 1, unitCost: 300, vatRate: 20 },
    { id: 'l2', description: 'Ignition control PCB', category: 'parts', quantity: 1, unitCost: 200, vatRate: 20 },
  ],
  netAmount: 500,
  vatAmount: 100,
  grossAmount: 600,
  requestedBy: 'Admin',
  requestedAt: '2026-12-15T14:00:00.000Z',
  updatedAt: '2026-12-15T14:00:00.000Z',
};

const DOC_EXPIRING: ComplianceDocument = {
  id: 'DOC-INS-1',
  orgId: 'tenant-a',
  title: 'Public Liability Insurance (£10M)',
  category: 'insurance',
  entityType: 'contractor',
  entityId: 'CON-1',
  contractorId: 'CON-1',
  fileName: 'pli-2026.pdf',
  fileSizeBytes: 50000,
  contentType: 'application/pdf',
  downloadUrl: 'https://example.com/pli.pdf',
  storagePath: 'docs/pli.pdf',
  uploadedBy: 'Admin',
  uploadedAt: '2026-01-10T10:00:00.000Z',
  expiryDate: '2027-01-03', // Expires BEFORE the 2027-01-12 scheduled visit!
};

const TEAM: ManagedTeamMember[] = [
  {
    id: 'ENG-1',
    name: 'Marcus Reid',
    username: 'mreid',
    role: 'engineer',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const DATASET: RelationalDataset = {
  assets: [ASSET_1, ASSET_2],
  contractors: [CONTRACTOR_1],
  ppmRegimes: [PPM_1, PPM_1_CLASH],
  callouts: [CALLOUT_1, CALLOUT_2],
  reactiveJobs: [REACTIVE_3],
  purchaseOrders: [PO_1],
  documents: [DOC_EXPIRING],
};

test('Universal Timeline Single Asset scope detects repeat-fault ↻ 3x in 30d and overlapping schedule clashes', () => {
  const model = buildUniversalTimeline({
    scopeType: 'asset',
    scopeId: 'AST-1',
    zoom: 'quarter',
    anchorDate: REF_NOW,
    referenceNow: REF_NOW,
    tenantId: 'tenant-a',
    dataset: DATASET,
  });

  assert.equal(model.rows.length, 1);
  assert.equal(model.repeatFaultCue, '↻ 3x in 30d');
  assert.ok(model.todayPct !== null && model.todayPct > 0 && model.todayPct < 100);
  assert.ok(model.totalClashes >= 1, 'Expected overlapping PPMs on 2027-01-12 to flag a clash');
});

test('Universal Timeline Group scope builds collapsible parent row with worst-case roll-ups & sub-asset rows', () => {
  const model = buildUniversalTimeline({
    scopeType: 'group',
    scopeId: 'GRP-BOILERS',
    zoom: 'quarter',
    anchorDate: REF_NOW,
    referenceNow: REF_NOW,
    tenantId: 'tenant-a',
    dataset: DATASET,
  });

  const parent = model.rows.find((r) => r.rowKind === 'group');
  const children = model.rows.filter((r) => Boolean(r.parentRowId));
  assert.ok(parent);
  assert.equal(parent.isCollapsible, true);
  assert.equal(parent.additiveSpendGbp, 600);
  assert.equal(children.length, 2);
});

test('Universal Timeline Contractor scope groups by Site/Asset, attaches PO chips, and raises amber accreditation expiry gate warnings', () => {
  const model = buildUniversalTimeline({
    scopeType: 'contractor',
    scopeId: 'CON-1',
    zoom: 'quarter',
    anchorDate: REF_NOW,
    referenceNow: REF_NOW,
    tenantId: 'tenant-a',
    dataset: DATASET,
  });

  assert.ok(model.rows.length >= 1);
  assert.equal(model.earliestAccreditationExpiryIso, '2027-01-03');
  assert.ok(
    model.accreditationExpiryWarning && model.accreditationExpiryWarning.includes('2027-01-03'),
    'Expected accreditation expiry gate warning before 2027-01-12 visit'
  );
  const allItems = model.rows.flatMap((r) => r.items);
  assert.ok(allItems.some((i) => i.poChip?.label === 'PO-2026-0501'));
  assert.ok(allItems.some((i) => i.isPendingConfirmation));
  assert.ok(allItems.some((i) => i.hasAccreditationExpiryWarning));
});

test('Universal Timeline Global scope supports People shift view (08:00–18:00), Assets & Groups mode, and strict tenant isolation', () => {
  const peopleDay = buildUniversalTimeline({
    scopeType: 'global',
    globalMode: 'people',
    zoom: 'day',
    anchorDate: REF_NOW,
    referenceNow: REF_NOW,
    tenantId: 'tenant-a',
    dataset: DATASET,
    teamMembers: TEAM,
  });
  assert.ok(peopleDay.windowLabel.includes('08:00–18:00 Shift'));
  assert.ok(peopleDay.rows.some((r) => r.title === 'Marcus Reid' && r.items.length === 1));

  // Cross-tenant isolation check: wrong tenant sees zero rows
  const wrongTenant = buildUniversalTimeline({
    scopeType: 'global',
    globalMode: 'assets',
    zoom: 'quarter',
    anchorDate: REF_NOW,
    referenceNow: REF_NOW,
    tenantId: 'tenant-other',
    dataset: DATASET,
  });
  assert.equal(wrongTenant.rows.length, 0);
});

test('evaluateTradeMatch, detectTrackClashes, computePoCostBreakdown & SHA-256 tamper-evident manifest behave deterministically', () => {
  assert.equal(evaluateTradeMatch('HVAC Engineer', 'HVAC'), 'matched');
  assert.equal(evaluateTradeMatch('Electrical Technician', 'Lighting'), 'matched');
  assert.equal(evaluateTradeMatch('Lift Specialist', 'Plumbing'), 'mismatch');

  const breakdown = computePoCostBreakdown([PO_1]);
  assert.equal(breakdown.totalAllocatedGbp, 600);
  assert.equal(breakdown.reactiveRepairs.amountGbp, 360); // 60% labour
  assert.equal(breakdown.sparesAndParts.amountGbp, 240); // 40% parts

  const m1 = buildTamperEvidentBundleManifest({
    scopeType: 'contractor',
    scopeLabel: 'Apex Boiler & HVAC Ltd',
    companyName: 'JAM College',
    exportedBy: 'Admin',
    exportedAtIso: '2026-12-29T12:00:00.000Z',
    recordIds: ['CON-1', 'AST-1', 'PO-1'],
  });
  const m2 = buildTamperEvidentBundleManifest({
    scopeType: 'contractor',
    scopeLabel: 'Apex Boiler & HVAC Ltd',
    companyName: 'JAM College',
    exportedBy: 'Admin',
    exportedAtIso: '2026-12-29T12:00:00.000Z',
    recordIds: ['PO-1', 'AST-1', 'CON-1'], // Different input order -> identical canonical digest
  });
  assert.equal(m1.sha256, m2.sha256);
  assert.equal(m1.sha256.length, 64);
  assert.notEqual(m1.sha256, sha256Hex('tampered'));

  // Verify strict client-facing redaction hides internal notes, labour rates & supplier net margins
  const strictVis = {
    ...createDefaultCommercialVisibilitySettings('tenant-a'),
    showInternalNotesToCustomer: false,
    showLabourRateBreakdown: false,
    showSupplierCostVsClientTotal: false,
  };
  const redacted = projectQuoteForCustomerView(
    {
      id: 'Q1',
      orgId: 'tenant-a',
      quoteNumber: 'QT-1',
      quoteGroupId: 'QG-1',
      version: 1,
      sourceType: 'callout',
      title: 'Boiler Works',
      status: 'submitted',
      contractorId: 'CON-1',
      contractorName: 'Apex',
      validUntil: '2027-01-31',
      internalNotes: 'SECRET INTERNAL MARGIN 22%',
      lineItems: [
        { id: 'li1', description: 'Engineer Labour', category: 'labour', quantity: 4, unitCost: 80, vatRate: 20 },
      ],
      netAmount: 320,
      vatAmount: 64,
      grossAmount: 384,
      clientNetAmount: 400,
      clientGrossAmount: 480,
      submittedBy: 'Apex',
      submittedAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
    },
    strictVis
  );
  assert.equal(redacted.visibleInternalNotes, null);
  assert.equal(redacted.supplierGross, null);
  assert.equal(redacted.marginAmount, null);
  assert.equal(redacted.labourBreakdownHidden, true);
  assert.equal(redacted.visibleLineItems[0].unitPrice, null);
  assert.equal(redacted.visibleLineItems[0].quantity, null);
  assert.equal(redacted.displayGross, 480);

  // Empty track clash check
  assert.equal(detectTrackClashes([]), 0);
});
