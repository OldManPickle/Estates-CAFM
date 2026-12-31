import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AssetItem,
  AssetPpmRegime,
  ComplianceDocument,
  ContractorSupplier,
  InventorySkuItem,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  buildTransitionedPo,
  getNextPrimaryPoAction,
  validatePoTransition,
} from '../poWorkflow';
import { evaluateContractorDispatchGate } from '../contractorComplianceGate';
import {
  applyPpmCompletionToAsset,
  applyPpmCompletionToRegime,
  isPpmInspectionFailed,
} from '../ppmCompletion';
import { buildAsset360Data } from '../asset360';
import { computeAssetSpendSummary } from '../../services/jobCostingService';
import { buildBoardCompliancePack } from '../boardCompliancePack';
import { computeDualSlaMetrics } from '../../components/reactive/ReactiveBreakdownView';
import { consumeInventorySkuStock } from '../../services/inventoryService';

const makePo = (overrides: Partial<PurchaseOrderRecord> = {}): PurchaseOrderRecord => ({
  id: 'po-1',
  orgId: 'goodenough',
  poNumber: 'PO-2026-0001',
  title: 'Boiler Burner Replacement',
  status: 'draft',
  sourceType: 'callout',
  contractorId: 'con-1',
  contractorName: 'Thames Thermal Ltd',
  assetId: 'asset-1',
  assetCode: 'BLR-01',
  building: 'Main Building',
  lineItems: [
    {
      id: 'li-1',
      description: 'Burner assembly & labour',
      category: 'labour',
      quantity: 1,
      unitCost: 1000,
      vatRate: 20,
    },
  ],
  netAmount: 1000,
  vatAmount: 200,
  grossAmount: 1200,
  requestedBy: 'Alex Manager',
  requestedAt: '2026-06-10T09:00:00.000Z',
  updatedAt: '2026-06-10T09:00:00.000Z',
  ...overrides,
});

const makeAsset = (overrides: Partial<AssetItem> = {}): AssetItem => ({
  id: 'asset-1',
  orgId: 'goodenough',
  assetCode: 'BLR-01',
  assetDescription: 'Main LTHW Boiler 1',
  building: 'Main Building',
  location: 'Plant Room A',
  assetSystem: 'Heating & Hot Water',
  assetStatus: 'Active',
  assetGroup: 'Physical Asset',
  isVirtualParent: false,
  assetQuantity: 1,
  sfg20Tier: 'Statutory',
  bsriaRisk: 'Critical',
  ppmFrequency: 'Annual',
  nextDueDate: '2026-07-01',
  assignedTo: 'Thames Thermal Ltd',
  ...overrides,
});

test('P2 PO Workflow blocks illegal status jumps (draft -> paid, paid -> cancelled)', () => {
  const draftPo = makePo({ status: 'draft' });
  const jump = validatePoTransition(draftPo, 'paid', 'Sarah Finance');
  assert.equal(jump.allowed, false);
  assert.ok(jump.reason?.includes('Cannot move PO-2026-0001'));

  const paidPo = makePo({ status: 'paid' });
  const cancelPaid = validatePoTransition(paidPo, 'cancelled', 'Sarah Finance');
  assert.equal(cancelPaid.allowed, false);
});

test('P2 PO Workflow enforces Segregation of Duties above delegated threshold', () => {
  const pending = makePo({
    status: 'pending_approval',
    grossAmount: 1200,
    requestedBy: 'Alex Manager',
  });

  const selfApprove = validatePoTransition(pending, 'approved', 'Alex Manager', {
    approvalThresholdGbp: 500,
    requireSegregationOfDuties: true,
    isAdmin: false,
  });
  assert.equal(selfApprove.allowed, false);
  assert.ok(selfApprove.reason?.includes('Segregation of Duties'));

  const peerApprove = validatePoTransition(pending, 'approved', 'Sarah Finance', {
    approvalThresholdGbp: 500,
    requireSegregationOfDuties: true,
    isAdmin: false,
  });
  assert.equal(peerApprove.allowed, true);

  const adminOverride = validatePoTransition(pending, 'approved', 'Alex Manager', {
    approvalThresholdGbp: 500,
    requireSegregationOfDuties: true,
    isAdmin: true,
  });
  assert.equal(adminOverride.allowed, true);
});

test('P2 PO Workflow triggers 3-Way Invoice Match Hold above tolerance unless override given', () => {
  const issued = makePo({ status: 'issued', grossAmount: 1000 });
  const hold = validatePoTransition(issued, 'invoiced', 'Sarah Finance', {
    invoiceVarianceTolerancePct: 10,
    invoicedGrossAmount: 1180,
  });
  assert.equal(hold.allowed, false);
  assert.equal(hold.varianceHoldRequired, true);
  assert.equal(hold.variancePct, 18);

  const withOverride = validatePoTransition(issued, 'invoiced', 'Sarah Finance', {
    invoiceVarianceTolerancePct: 10,
    invoicedGrossAmount: 1180,
    varianceOverrideReason: 'Approved extra isolation valve replacement on site',
  });
  assert.equal(withOverride.allowed, true);
});

test('P2 PO Workflow routes primary actions and stamps invoice/paid fields cleanly', () => {
  const highValueDraft = makePo({ status: 'draft', grossAmount: 950 });
  assert.equal(getNextPrimaryPoAction(highValueDraft, 500)?.nextStatus, 'pending_approval');

  const lowValueDraft = makePo({ status: 'draft', grossAmount: 300 });
  assert.equal(getNextPrimaryPoAction(lowValueDraft, 500)?.nextStatus, 'approved');

  const invoiced = buildTransitionedPo(
    makePo({ status: 'issued', netAmount: 1000, vatAmount: 200, grossAmount: 1200 }),
    'invoiced',
    'Sarah Finance',
    { invoiceNumber: 'INV-9001', invoicedGrossAmount: 1200 }
  );
  assert.equal(invoiced.status, 'invoiced');
  assert.equal(invoiced.invoiceNumber, 'INV-9001');
  assert.equal(invoiced.invoicedNetAmount, 1000);

  const paid = buildTransitionedPo(invoiced, 'paid', 'Sarah Finance');
  assert.equal(paid.status, 'paid');
  assert.match(paid.paidDate || '', /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(paid.paidAt);
});

test('P2 Hard Compliance Gate blocks Suspended suppliers and expired PLI, honours renewed Vault cert', () => {
  const refDate = new Date('2026-06-15T12:00:00.000Z');
  const baseContractor = {
    id: 'con-1',
    companyName: 'Thames Thermal Ltd',
    tradeCategory: 'HVAC & Mechanical',
    accountNumber: 'ACC-001',
    primaryContactName: 'Gary Watts',
    email: 'gary@thamesthermal.co.uk',
    officePhone: '020 7946 0100',
    emergencyPhone: '020 7946 0999',
    status: 'Active',
    insuranceExpiry: '2026-12-31',
  } as unknown as ContractorSupplier;

  const suspended = evaluateContractorDispatchGate(
    { ...baseContractor, status: 'Suspended' },
    [],
    { referenceDate: refDate }
  );
  assert.equal(suspended.blocked, true);
  assert.equal(suspended.requiresAdminOverride, true);

  const expiredIns = evaluateContractorDispatchGate(
    { ...baseContractor, insuranceExpiry: '2026-06-01' },
    [],
    { referenceDate: refDate }
  );
  assert.equal(expiredIns.blocked, true);
  assert.ok((expiredIns.insuranceDaysRemaining ?? 0) < 0);

  const expiringSoon = evaluateContractorDispatchGate(
    { ...baseContractor, insuranceExpiry: '2026-07-05' },
    [],
    { referenceDate: refDate }
  );
  assert.equal(expiringSoon.blocked, false);
  assert.ok(expiringSoon.warnings.length > 0);

  const renewedDoc: ComplianceDocument = {
    id: 'doc-ins-1',
    orgId: 'goodenough',
    entityType: 'contractor',
    entityId: 'con-1',
    contractorId: 'con-1',
    contractorName: 'Thames Thermal Ltd',
    category: 'insurance',
    title: 'Public Liability £10m 2026-2027',
    expiryDate: '2027-06-01',
    storagePath: 'tenants/goodenough/contractor/con-1/pli.pdf',
    downloadUrl: 'https://example.test/pli.pdf',
    fileName: 'pli.pdf',
    contentType: 'application/pdf',
    fileSizeBytes: 12000,
    uploadedBy: 'Admin',
    uploadedAt: '2026-06-02T10:00:00.000Z',
  };
  const rescued = evaluateContractorDispatchGate(
    { ...baseContractor, insuranceExpiry: '2026-05-01' },
    [renewedDoc],
    { referenceDate: refDate }
  );
  assert.equal(rescued.blocked, false);
  assert.ok((rescued.insuranceDaysRemaining ?? 0) > 300);
});

test('P1 Failed-Statutory PPM Quarantine holds nextDueDate and marks asset Under Repair', () => {
  const asset = makeAsset({ nextDueDate: '2026-06-01', assetStatus: 'Active' });
  const regime: AssetPpmRegime = {
    id: 'reg-1',
    orgId: 'goodenough',
    assetId: 'asset-1',
    regimeName: 'Annual Gas Safety CP12',
    sfg20Tier: 'Statutory',
    frequency: 'Annual',
    anchorMode: 'fixed_schedule',
    nextDueDate: '2026-06-01',
    assignedTo: 'Thames Thermal Ltd',
    requiresCertificate: true,
    estimatedHours: 2,
    active: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const failPayload = {
    assetIds: ['asset-1'],
    completedDate: '2026-06-15',
    scheduleMode: 'from_completion' as const,
    performedBy: 'Thames Thermal Ltd',
    performedByType: 'contractor' as const,
    contractorId: 'con-1',
    conditionFound: 'Remedial Action Required',
    notes: 'Flue gas analyser failed CO2 ratio limit.',
    certificateOutcome: 'Fail' as const,
    failedStepCount: 1,
    holdNextDueOnFail: true,
    markUnderRepairOnFail: true,
  };

  assert.equal(isPpmInspectionFailed(failPayload, 'asset-1'), true);

  const updatedRegime = applyPpmCompletionToRegime(regime, failPayload, '2026-06-15T12:00:00.000Z');
  assert.equal(updatedRegime.nextDueDate, '2026-06-01');

  const updatedAsset = applyPpmCompletionToAsset(asset, failPayload, '2026-06-15T12:00:00.000Z');
  assert.equal(updatedAsset.nextDueDate, '2026-06-01');
  assert.equal(updatedAsset.assetStatus, 'Under Repair');

  const passPayload = {
    ...failPayload,
    conditionFound: 'Satisfactory',
    certificateOutcome: 'Pass' as const,
    failedStepCount: 0,
  };
  const passedRegime = applyPpmCompletionToRegime(regime, passPayload, '2026-06-15T13:00:00.000Z');
  assert.equal(passedRegime.nextDueDate, '2027-06-15');
});

test('P1 4-Way Spend Alignment excludes draft POs, splits allocations, uses invoiced gross, folds in-house TCO', () => {
  const asset1 = makeAsset({ id: 'asset-1', assetCode: 'BLR-01' });
  const asset2 = makeAsset({ id: 'asset-2', assetCode: 'BLR-02', assetDescription: 'Main LTHW Boiler 2' });

  const draftPo = makePo({
    id: 'po-draft',
    status: 'draft',
    assetId: 'asset-1',
    grossAmount: 9999,
  });
  const sharedInvoicedPo = makePo({
    id: 'po-shared',
    poNumber: 'PO-2026-0099',
    status: 'invoiced',
    assetId: 'asset-1',
    assetCode: 'BLR-01',
    additionalAssetIds: ['asset-2'],
    assetCostAllocations: [
      { assetId: 'asset-1', assetCode: 'BLR-01', percent: 60, amountGbp: 600 },
      { assetId: 'asset-2', assetCode: 'BLR-02', percent: 40, amountGbp: 400 },
    ],
    netAmount: 833.33,
    vatAmount: 166.67,
    grossAmount: 1000,
    invoicedNetAmount: 900,
    invoicedGrossAmount: 1080, // 60% for asset-1 = £648
    invoiceDate: '2026-06-10',
    requestedAt: '2026-06-05T09:00:00.000Z',
  });
  const priorYearPo = makePo({
    id: 'po-2025',
    poNumber: 'PO-2025-0010',
    status: 'paid',
    assetId: 'asset-1',
    grossAmount: 500,
    invoicedGrossAmount: 500,
    invoiceDate: '2025-04-01',
    requestedAt: '2025-03-20T09:00:00.000Z',
  });

  const inHouseJob: ReactiveBreakdownJob = {
    id: 'job-ih-1',
    referenceNumber: 'BRK-1001',
    tenantId: 'goodenough',
    tenantSlug: 'jam-college',
    source: 'manual',
    site: 'Main Building',
    location: 'Plant Room A',
    assetId: 'asset-1',
    assetCode: 'BLR-01',
    category: 'HVAC',
    urgency: 'Urgent',
    description: 'Replaced relief valve in-house',
    status: 'completed',
    isPaused: false,
    accumulatedWorkSeconds: 3600,
    inHouseLabourCost: 45,
    partsCost: 64,
    notes: [],
    createdAt: '2026-06-12T08:00:00.000Z',
    completedAt: '2026-06-12T09:30:00.000Z',
    updatedAt: '2026-06-12T09:30:00.000Z',
  };

  const allPos = [draftPo, sharedInvoicedPo, priorYearPo];

  // 1. Job Costing summary for asset-1 (excludes draft, splits shared PO 60% = £648 + £500 = £1,148)
  const costing = computeAssetSpendSummary(allPos, 'asset-1', 'BLR-01');
  assert.equal(costing.poCount, 2);
  assert.equal(costing.lifetimeSpendGross, 1148);

  // 2. Asset 360° summary for asset-1 (PO share £1,148 + In-House £45 labour + £64 parts = £1,257)
  const a360 = buildAsset360Data({
    mode: 'single',
    activeAsset: asset1,
    dataset: {
      assets: [asset1, asset2],
      contractors: [],
      ppmRegimes: [],
      callouts: [],
      reactiveJobs: [inHouseJob],
      purchaseOrders: allPos,
      quotes: [],
    },
    documents: [],
    changeLogs: [],
    tenantId: 'goodenough',
    referenceDate: new Date('2026-06-20T12:00:00.000Z'),
  });
  assert.equal(a360.costing.lifetimeSpendGross, 1257);
  assert.equal(a360.costing.ytdSpendGross, 648 + 45 + 64);

  // 3. Board Compliance Pack for 2026 (excludes draft PO and 2025 PO from 2026 YTD)
  const pack = buildBoardCompliancePack({
    companyName: 'Test College',
    periodType: 'annual',
    reportMonth: '2026-06',
    reportYear: '2026',
    todayIso: '2026-06-20',
    assets: [asset1, asset2],
    ppmRegimes: [],
    documents: [],
    callouts: [],
    reactiveJobs: [inHouseJob],
    purchaseOrders: allPos,
    costCodes: [],
    contractors: [],
  });
  assert.equal(pack.headlines.ytdCommittedGross, 1080);
  assert.equal(pack.headlines.periodSpendGross, 1080);
});

test('P2 SLA Pause-on-Hold clock excludes paused duration from Fix SLA breach', () => {
  const createdMs = Date.parse('2026-06-15T08:00:00.000Z');
  const pausedAtIso = '2026-06-15T10:00:00.000Z';
  const nowMs = Date.parse('2026-06-15T14:00:00.000Z'); // 6h raw elapsed (> 4h Emergency fix SLA)

  const unpaused = computeDualSlaMetrics(
    {
      urgency: 'Emergency',
      createdAtMs: createdMs,
      stage: 'ongoing',
      isUnassigned: false,
      isPaused: false,
      totalPausedSeconds: 0,
    },
    nowMs
  );
  assert.equal(unpaused.fixBreached, true);

  const paused = computeDualSlaMetrics(
    {
      urgency: 'Emergency',
      createdAtMs: createdMs,
      stage: 'ongoing',
      isUnassigned: false,
      isPaused: true,
      pausedAt: pausedAtIso,
      totalPausedSeconds: 0,
    },
    nowMs
  );
  assert.equal(paused.fixBreached, false);
});

test('P2 Spares Inventory auto-deduction updates stock, calculates line cost, and triggers low-stock alert', async () => {
  const store = new Map<string, string>();
  const origLS = (globalThis as Record<string, unknown>).localStorage;
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  };

  try {
    const skus: InventorySkuItem[] = [
      {
        id: 'sku-belt-a42',
        orgId: 'goodenough',
        skuCode: 'BELT-A42',
        name: 'AHU Drive V-Belt',
        category: 'HVAC',
        unit: 'each',
        unitCostGbp: 18.5,
        quantityOnHand: 5,
        reorderLevel: 3,
        updatedAt: '2026-06-01T00:00:00.000Z',
      },
    ];

    const res = await consumeInventorySkuStock(skus, 'belt-a42', 2, 'Sam Engineer', {
      isDemoMode: true,
      companyId: 'goodenough',
    });

    assert.equal(res.matchedSku?.id, 'sku-belt-a42');
    assert.equal(res.updatedSku?.quantityOnHand, 3);
    assert.equal(res.unitCostGbp, 18.5);
    assert.equal(res.lineCostGbp, 37);
    assert.equal(res.isNowLowStock, true);
  } finally {
    if (origLS === undefined) {
      delete (globalThis as Record<string, unknown>).localStorage;
    } else {
      (globalThis as Record<string, unknown>).localStorage = origLS;
    }
  }
});
