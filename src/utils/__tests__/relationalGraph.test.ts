import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ContractorSupplier,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { sanitizeDocId } from '../storage';
import {
  resolveConnectedRecords,
  type RelationalDataset,
} from '../relationalGraph';
import {
  parseDrawerEntryFromSearch,
  pushEntryToStack,
  serializeDrawerEntryToParam,
  type DrawerStackEntry,
} from '../../hooks/useDrawerStack';

const CONTRACTOR_A: ContractorSupplier = {
  id: 'CON-HVAC-1',
  orgId: 'tenant-1',
  companyName: 'Apex HVAC Ltd',
  tradeCategory: 'HVAC',
  accountNumber: 'ACC-001',
  status: 'Active',
  primaryContactName: 'Sarah Jenkins',
  email: 'sarah@apexhvac.co.uk',
  officePhone: '020 7946 0100',
  emergencyPhone: '0800 442 9911',
  contractStartDate: '2026-01-01',
  contractEndDate: '2026-12-31',
};

const ASSET_A: AssetItem = {
  id: 'AST-AHU-03',
  orgId: 'tenant-1',
  assetCode: 'AHU-03',
  assetDescription: 'Roof Air Handling Unit 3',
  building: 'London House',
  location: 'Roof Plantroom',
  assetSystem: 'Ventilation & Air Handling',
  assetStatus: 'Active',
  assetGroup: 'HVAC',
  isVirtualParent: false,
  assetQuantity: 1,
  sfg20Tier: 'Statutory',
  bsriaRisk: 'High',
  ppmFrequency: 'Quarterly',
  assignedTo: 'Apex HVAC Ltd',
  contractorId: CONTRACTOR_A.id,
  nextDueDate: '2027-01-15',
};

const PPM_A: AssetPpmRegime = {
  id: 'PPM-AHU-Q',
  orgId: 'tenant-1',
  assetId: ASSET_A.id,
  regimeName: 'Quarterly AHU Filter & Belt Service',
  sfg20Tier: 'Statutory',
  frequency: 'Quarterly',
  anchorMode: 'fixed_schedule',
  nextDueDate: '2027-01-15',
  assignedTo: 'Apex HVAC Ltd',
  contractorId: CONTRACTOR_A.id,
  requiresCertificate: true,
  estimatedHours: 2,
  active: true,
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const CALLOUT_A: CalloutRecord = {
  id: 'CO-100',
  orgId: 'tenant-1',
  referenceNumber: 'CO-2026-0100',
  calloutDateTime: '2026-12-10T10:00:00.000Z',
  assignmentType: 'contractor',
  contractorId: CONTRACTOR_A.id,
  contractorName: CONTRACTOR_A.companyName,
  assetId: ASSET_A.id,
  assetCode: ASSET_A.assetCode,
  assetDescription: ASSET_A.assetDescription,
  building: ASSET_A.building,
  location: ASSET_A.location,
  defectDescription: 'Drive belt tensioner failed following quarterly PPM inspection',
  priority: 'Urgent',
  contractorAttended: true,
  isResolved: true,
  status: 'closed',
  ppmRegimeId: PPM_A.id,
  ppmRegimeName: PPM_A.regimeName,
  loggedBy: 'Estates Manager',
  updatedAt: '2026-12-10T16:00:00.000Z',
  updatedBy: 'Estates Manager',
};

const MIRRORED_REACTIVE_A: ReactiveBreakdownJob = {
  id: sanitizeDocId(`callout-${CALLOUT_A.id}`),
  referenceNumber: CALLOUT_A.referenceNumber,
  tenantId: 'tenant-1',
  tenantSlug: 'tenant-1',
  source: 'manual',
  site: ASSET_A.building,
  location: ASSET_A.location,
  assetId: ASSET_A.id,
  assetCode: ASSET_A.assetCode,
  assetDescription: ASSET_A.assetDescription,
  category: 'HVAC',
  urgency: 'Urgent',
  description: 'Mirrored reactive record',
  status: 'completed',
  isPaused: false,
  accumulatedWorkSeconds: 1800,
  notes: [],
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T16:00:00.000Z',
};

const PO_A: PurchaseOrderRecord = {
  id: 'PO-1042',
  orgId: 'tenant-1',
  poNumber: 'PO-2026-1042',
  title: 'Emergency AHU-03 Drive Belt Replacement',
  status: 'approved',
  sourceType: 'callout',
  calloutId: CALLOUT_A.id,
  calloutRef: CALLOUT_A.referenceNumber,
  ppmRegimeId: PPM_A.id,
  ppmRegimeName: PPM_A.regimeName,
  // Intentionally omit assetId on PO to verify inherited Asset resolution via Callout/PPM
  contractorId: CONTRACTOR_A.id,
  contractorName: CONTRACTOR_A.companyName,
  costCodeLabel: '6200 - Reactive HVAC',
  lineItems: [
    {
      id: 'li-1',
      description: 'Belt kit & callout labour',
      category: 'parts',
      quantity: 1,
      unitCost: 450,
      vatRate: 20,
    },
  ],
  netAmount: 450,
  vatAmount: 90,
  grossAmount: 540,
  requestedBy: 'Estates Manager',
  requestedAt: '2026-12-10T12:00:00.000Z',
  updatedAt: '2026-12-10T14:00:00.000Z',
};

const DATASET: RelationalDataset = {
  assets: [ASSET_A],
  contractors: [CONTRACTOR_A],
  ppmRegimes: [PPM_A],
  callouts: [CALLOUT_A],
  reactiveJobs: [MIRRORED_REACTIVE_A],
  purchaseOrders: [PO_A],
};

test('resolveConnectedRecords resolves all 5 entity directions and deduplicates mirrored reactive jobs', () => {
  // 1. Asset -> Contractor, PPM, Call-Out (mirrored reactive deduplicated), inherited PO + spend
  const fromAsset = resolveConnectedRecords({
    entityType: 'asset',
    entityId: ASSET_A.id,
    tenantId: 'tenant-1',
    dataset: DATASET,
  });
  assert.equal(fromAsset.found, true);
  assert.equal(fromAsset.counts.contractors, 1);
  assert.equal(fromAsset.counts.ppms, 1);
  assert.equal(fromAsset.counts.callouts, 1);
  assert.equal(fromAsset.counts.reactiveJobs, 0); // deduplicated against synced callout
  assert.equal(fromAsset.counts.purchaseOrders, 1);
  assert.equal(fromAsset.purchaseOrders[0].relationship, 'inherited');
  assert.equal(fromAsset.costSummary.totalGrossGbp, 540);

  // 2. Contractor -> Contract Status, Assets, PPMs, Call-Outs, POs
  const fromContractor = resolveConnectedRecords({
    entityType: 'contractor',
    entityId: CONTRACTOR_A.id,
    tenantId: 'tenant-1',
    dataset: DATASET,
  });
  assert.equal(fromContractor.found, true);
  assert.ok(fromContractor.primaryContract);
  assert.equal(fromContractor.counts.assets, 1);
  assert.equal(fromContractor.counts.ppms, 1);
  assert.equal(fromContractor.counts.callouts, 1);
  assert.equal(fromContractor.counts.purchaseOrders, 1);

  // 3. PPM -> Target Asset, Contractor, Generated Call-Out, PO
  const fromPpm = resolveConnectedRecords({
    entityType: 'ppm',
    entityId: PPM_A.id,
    tenantId: 'tenant-1',
    dataset: DATASET,
  });
  assert.equal(fromPpm.found, true);
  assert.equal(fromPpm.counts.assets, 1);
  assert.equal(fromPpm.counts.contractors, 1);
  assert.equal(fromPpm.counts.callouts, 1);
  assert.equal(fromPpm.counts.purchaseOrders, 1);

  // 4. Call-Out -> Asset, Contractor, Source PPM, PO
  const fromCallout = resolveConnectedRecords({
    entityType: 'callout',
    entityId: CALLOUT_A.id,
    tenantId: 'tenant-1',
    dataset: DATASET,
  });
  assert.equal(fromCallout.found, true);
  assert.equal(fromCallout.counts.assets, 1);
  assert.equal(fromCallout.counts.contractors, 1);
  assert.equal(fromCallout.counts.ppms, 1);
  assert.equal(fromCallout.ppms[0].relationship, 'source');
  assert.equal(fromCallout.counts.purchaseOrders, 1);

  // 5. PO -> Contractor, Call-Out, PPM, and inherited Asset + Cost Allocation Summary
  const fromPo = resolveConnectedRecords({
    entityType: 'po',
    entityId: PO_A.id,
    tenantId: 'tenant-1',
    dataset: DATASET,
  });
  assert.equal(fromPo.found, true);
  assert.equal(fromPo.counts.contractors, 1);
  assert.equal(fromPo.counts.callouts, 1);
  assert.equal(fromPo.counts.ppms, 1);
  assert.equal(fromPo.counts.assets, 1);
  assert.equal(fromPo.assets[0].relationship, 'inherited');
  assert.equal(fromPo.costSummary.totalNetGbp, 450);
  assert.equal(fromPo.costSummary.totalGrossGbp, 540);
  assert.equal(fromPo.costSummary.costCodeLabel, '6200 - Reactive HVAC');
});

test('resolveConnectedRecords enforces strict tenant isolation and legacy text fallback', () => {
  // Wrong tenant returns not found and 0 linked records
  const wrongTenant = resolveConnectedRecords({
    entityType: 'asset',
    entityId: ASSET_A.id,
    tenantId: 'tenant-other',
    dataset: DATASET,
  });
  assert.equal(wrongTenant.found, false);
  assert.equal(wrongTenant.counts.total, 0);

  // Legacy asset without contractorId still resolves contractor by assignedTo name
  const legacyAsset: AssetItem = {
    ...ASSET_A,
    id: 'AST-LEGACY',
    contractorId: undefined,
    assignedTo: 'Apex HVAC Ltd',
  };
  const legacyRes = resolveConnectedRecords({
    entityType: 'asset',
    entityId: legacyAsset.id,
    tenantId: 'tenant-1',
    dataset: {
      ...DATASET,
      assets: [legacyAsset],
    },
  });
  assert.equal(legacyRes.found, true);
  assert.equal(legacyRes.counts.contractors, 1);
  assert.equal(legacyRes.contractors[0].contractor.id, CONTRACTOR_A.id);
});

test('drawer navigation stack prevents circular loops and parses URL deep-link params', () => {
  const eAsset: DrawerStackEntry = { type: 'asset', id: 'AST-AHU-03', label: 'AHU-03' };
  const eCallout: DrawerStackEntry = { type: 'callout', id: 'CO-100', label: 'CO-2026-0100' };
  const ePo: DrawerStackEntry = { type: 'po', id: 'PO-1042', label: 'PO-2026-1042' };

  let stack: DrawerStackEntry[] = [eAsset];
  stack = pushEntryToStack(stack, eCallout);
  stack = pushEntryToStack(stack, ePo);
  assert.equal(stack.length, 3);

  // Pushing an ancestor jumps back cleanly instead of duplicating
  stack = pushEntryToStack(stack, eAsset);
  assert.equal(stack.length, 1);
  assert.equal(stack[0].id, 'AST-AHU-03');

  // Deep-link round trip
  const serialized = serializeDrawerEntryToParam(ePo);
  assert.equal(serialized, 'po:PO-1042');
  const parsed = parseDrawerEntryFromSearch(`?record=${encodeURIComponent(serialized)}`);
  assert.ok(parsed);
  assert.equal(parsed.type, 'po');
  assert.equal(parsed.id, 'PO-1042');
  assert.equal(parseDrawerEntryFromSearch('?record=invalid:123'), null);
});
