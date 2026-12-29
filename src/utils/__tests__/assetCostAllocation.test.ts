import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AssetItem,
  ComplianceDocument,
  ContractorQuote,
  ContractorSupplier,
  CostCodeBudget,
  PersonalJob,
  PurchaseOrderRecord,
} from '../../types';
import {
  buildEqualAssetCostAllocations,
  getPoAllocatedAmountForAsset,
  recomputeAllocationAmountsFromPercents,
  updateAllocationAmount,
  updateAllocationPercent,
} from '../assetCostAllocation';
import {
  resolveConnectedRecords,
  type RelationalDataset,
} from '../relationalGraph';

test('buildEqualAssetCostAllocations splits evenly and preserves 100% / exact gross sum', () => {
  const allocations = buildEqualAssetCostAllocations(
    [
      { id: 'A1', assetCode: 'BLR-01', assetDescription: 'Boiler 1', building: 'London House' },
      { id: 'A2', assetCode: 'BLR-02', assetDescription: 'Boiler 2', building: 'London House' },
      { id: 'A3', assetCode: 'BLR-03', assetDescription: 'Boiler 3', building: 'London House' },
    ],
    1000
  );

  assert.equal(allocations.length, 3);
  const pctSum = Number(allocations.reduce((s, a) => s + a.percent, 0).toFixed(2));
  const amtSum = Number(allocations.reduce((s, a) => s + a.amountGbp, 0).toFixed(2));
  assert.equal(pctSum, 100);
  assert.equal(amtSum, 1000);
});

test('updateAllocationPercent and updateAllocationAmount sync GBP amounts and percentages', () => {
  const initial = buildEqualAssetCostAllocations(
    [
      { id: 'A1', assetCode: 'BLR-01', assetDescription: 'Boiler 1', building: 'London House' },
      { id: 'A2', assetCode: 'BLR-02', assetDescription: 'Boiler 2', building: 'London House' },
    ],
    1000
  );

  let customPct = updateAllocationPercent(initial, 'A1', 60, 1000);
  customPct = updateAllocationPercent(customPct, 'A2', 40, 1000);
  assert.equal(customPct[0].percent, 60);
  assert.equal(customPct[0].amountGbp, 600);
  assert.equal(customPct[1].percent, 40);
  assert.equal(customPct[1].amountGbp, 400);

  const scaled = recomputeAllocationAmountsFromPercents(customPct, 888);
  assert.equal(scaled[0].amountGbp, 532.8);
  assert.equal(scaled[1].amountGbp, 355.2);

  const customAmt = updateAllocationAmount(customPct, 'A1', 250, 1000);
  assert.equal(customAmt[0].amountGbp, 250);
  assert.equal(customAmt[0].percent, 25);
});

test('getPoAllocatedAmountForAsset uses explicit assetCostAllocations and falls back to equal split', () => {
  const poWithSplit: PurchaseOrderRecord = {
    id: 'PO-SPLIT',
    orgId: 'tenant-1',
    poNumber: 'PO-2026-0099',
    title: 'Dual Boiler Works',
    status: 'approved',
    sourceType: 'callout',
    assetId: 'A1',
    assetCode: 'BLR-01',
    additionalAssetIds: ['A2'],
    assetCostAllocations: [
      { assetId: 'A1', assetCode: 'BLR-01', percent: 60, amountGbp: 532.8 },
      { assetId: 'A2', assetCode: 'BLR-02', percent: 40, amountGbp: 355.2 },
    ],
    contractorId: 'C1',
    contractorName: 'Thames HVAC',
    lineItems: [],
    netAmount: 740,
    vatAmount: 148,
    grossAmount: 888,
    requestedBy: 'Admin',
    requestedAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  };

  assert.deepEqual(getPoAllocatedAmountForAsset(poWithSplit, 'A1'), {
    amountGbp: 532.8,
    percent: 60,
  });
  assert.deepEqual(getPoAllocatedAmountForAsset(poWithSplit, 'A2'), {
    amountGbp: 355.2,
    percent: 40,
  });
  assert.deepEqual(getPoAllocatedAmountForAsset(poWithSplit, 'A3'), {
    amountGbp: 0,
    percent: 0,
  });

  const poWithoutExplicitSplit: PurchaseOrderRecord = {
    ...poWithSplit,
    assetCostAllocations: undefined,
  };
  assert.deepEqual(getPoAllocatedAmountForAsset(poWithoutExplicitSplit, 'A1'), {
    amountGbp: 444,
    percent: 50,
  });
  assert.deepEqual(getPoAllocatedAmountForAsset(poWithoutExplicitSplit, 'A2'), {
    amountGbp: 444,
    percent: 50,
  });
});

test('10-module resolveConnectedRecords links PersonalJob, Quote, CostCode, Document & Multi-Asset PO Split', () => {
  const asset1: AssetItem = {
    id: 'A1',
    orgId: 'tenant-1',
    assetCode: 'BLR-01',
    assetDescription: 'Main Boiler 1',
    building: 'London House',
    location: 'Basement Plantroom',
    assetSystem: 'Heating & Boilers',
    assetStatus: 'Active',
    assetGroup: 'Boilers',
    isVirtualParent: false,
    assetQuantity: 1,
    sfg20Tier: 'Statutory',
    bsriaRisk: 'High',
    ppmFrequency: 'Annual',
    assignedTo: 'Thames HVAC',
    contractorId: 'C1',
  };
  const asset2: AssetItem = {
    ...asset1,
    id: 'A2',
    assetCode: 'BLR-02',
    assetDescription: 'Standby Boiler 2',
  };
  const contractor: ContractorSupplier = {
    id: 'C1',
    orgId: 'tenant-1',
    companyName: 'Thames HVAC',
    tradeCategory: 'HVAC',
    accountNumber: 'ACC-100',
    status: 'Active',
    primaryContactName: 'Alex Reed',
    email: 'alex@thameshvac.co.uk',
    officePhone: '020 7946 0000',
    emergencyPhone: '0800 123 456',
  };
  const costCode: CostCodeBudget = {
    id: 'CC-6200',
    orgId: 'tenant-1',
    code: '6200',
    name: 'Reactive Mechanical & Boilers',
    annualBudget: 10000,
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
  const personalJob: PersonalJob = {
    id: 'PJ-01',
    companyId: 'tenant-1',
    ownerUid: 'u1',
    ownerName: 'Sam Engineer',
    title: 'Inspect boiler header valves before winter load',
    stage: 'ongoing',
    priority: 'High',
    linkedAssetId: 'A1',
    linkedAssetCode: 'BLR-01',
    linkedBuilding: 'London House',
    linkedContractorId: 'C1',
    linkedContractorName: 'Thames HVAC',
    linkedPoId: 'PO-1',
    linkedPoNumber: 'PO-2026-0002',
    linkedQuoteId: 'QT-1',
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
  };
  const quote: ContractorQuote = {
    id: 'QT-1',
    orgId: 'tenant-1',
    quoteNumber: 'QT-2026-0002',
    quoteGroupId: 'QG-1',
    version: 1,
    sourceType: 'callout',
    validUntil: '2027-01-31',
    title: 'Boiler 1 & 2 Valve Replacement Quote',
    status: 'converted_to_po',
    contractorId: 'C1',
    contractorName: 'Thames HVAC',
    assetId: 'A1',
    assetCode: 'BLR-01',
    building: 'London House',
    linkedPoId: 'PO-1',
    linkedPoNumber: 'PO-2026-0002',
    lineItems: [],
    netAmount: 740,
    vatAmount: 148,
    grossAmount: 888,
    submittedBy: 'Thames HVAC',
    submittedAt: '2026-12-01T09:30:00.000Z',
    updatedAt: '2026-12-01T09:30:00.000Z',
  };
  const po: PurchaseOrderRecord = {
    id: 'PO-1',
    orgId: 'tenant-1',
    poNumber: 'PO-2026-0002',
    title: 'Boiler 1 & 2 Valve Replacement',
    status: 'issued',
    sourceType: 'callout',
    assetId: 'A1',
    assetCode: 'BLR-01',
    additionalAssetIds: ['A2'],
    assetCostAllocations: [
      { assetId: 'A1', assetCode: 'BLR-01', percent: 60, amountGbp: 532.8 },
      { assetId: 'A2', assetCode: 'BLR-02', percent: 40, amountGbp: 355.2 },
    ],
    personalJobId: 'PJ-01',
    personalJobTitle: personalJob.title,
    quoteId: 'QT-1',
    quoteNumber: 'QT-2026-0002',
    contractorId: 'C1',
    contractorName: 'Thames HVAC',
    costCodeId: 'CC-6200',
    costCodeLabel: '6200 · Reactive Mechanical & Boilers',
    lineItems: [],
    netAmount: 740,
    vatAmount: 148,
    grossAmount: 888,
    requestedBy: 'Estates Manager',
    requestedAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  };
  const doc: ComplianceDocument = {
    id: 'DOC-1',
    orgId: 'tenant-1',
    title: 'CP12 Commercial Gas Safety Certificate',
    category: 'statutory_certificate',
    entityType: 'asset',
    entityId: 'A1',
    assetId: 'A1',
    assetCode: 'BLR-01',
    contractorId: 'C1',
    fileName: 'cp12-blr01.pdf',
    fileSizeBytes: 120000,
    contentType: 'application/pdf',
    downloadUrl: 'https://example.com/cp12.pdf',
    storagePath: 'docs/cp12.pdf',
    uploadedBy: 'Admin',
    uploadedAt: '2026-12-01T11:00:00.000Z',
    expiryDate: '2027-12-01',
  };

  const dataset: RelationalDataset = {
    assets: [asset1, asset2],
    contractors: [contractor],
    ppmRegimes: [],
    callouts: [],
    reactiveJobs: [],
    personalJobs: [personalJob],
    quotes: [quote],
    purchaseOrders: [po],
    costCodes: [costCode],
    documents: [doc],
  };

  // 1. PO center resolves both assets with allocated amounts, personalJob, quote, costCode, contractor, document
  const fromPo = resolveConnectedRecords({
    entityType: 'po',
    entityId: 'PO-1',
    tenantId: 'tenant-1',
    dataset,
  });
  assert.equal(fromPo.found, true);
  assert.equal(fromPo.counts.assets, 2);
  assert.equal(fromPo.counts.personalJobs, 1);
  assert.equal(fromPo.counts.quotes, 1);
  assert.equal(fromPo.counts.costCodes, 1);
  assert.equal(fromPo.counts.contractors, 1);
  assert.equal(fromPo.counts.documents, 1);
  assert.equal(fromPo.costCodes[0].utilizationPct, 8.9);

  // 2. Asset A2 gets its proportional 40% share (£355.20) in costSummary
  const fromAsset2 = resolveConnectedRecords({
    entityType: 'asset',
    entityId: 'A2',
    tenantId: 'tenant-1',
    dataset,
  });
  assert.equal(fromAsset2.found, true);
  assert.equal(fromAsset2.counts.purchaseOrders, 1);
  assert.equal(fromAsset2.purchaseOrders[0].allocatedAmountGbp, 355.2);
  assert.equal(fromAsset2.purchaseOrders[0].allocatedPercent, 40);
  assert.equal(fromAsset2.costSummary.totalGrossGbp, 355.2);

  // 3. PersonalJob center resolves Asset, Contractor, Quote, PO, CostCode
  const fromPj = resolveConnectedRecords({
    entityType: 'personal_job',
    entityId: 'PJ-01',
    tenantId: 'tenant-1',
    dataset,
  });
  assert.equal(fromPj.found, true);
  assert.equal(fromPj.counts.assets, 1);
  assert.equal(fromPj.counts.contractors, 1);
  assert.equal(fromPj.counts.quotes, 1);
  assert.equal(fromPj.counts.purchaseOrders, 1);
  assert.equal(fromPj.counts.costCodes, 1);

  // 4. CostCode center resolves PO, both Assets, Contractor, Quote, PersonalJob
  const fromCc = resolveConnectedRecords({
    entityType: 'cost_code',
    entityId: 'CC-6200',
    tenantId: 'tenant-1',
    dataset,
  });
  assert.equal(fromCc.found, true);
  assert.equal(fromCc.counts.purchaseOrders, 1);
  assert.equal(fromCc.counts.assets, 2);
  assert.equal(fromCc.counts.contractors, 1);
  assert.equal(fromCc.counts.personalJobs, 1);

  // 5. Document center resolves Asset, Contractor, PO
  const fromDoc = resolveConnectedRecords({
    entityType: 'document',
    entityId: 'DOC-1',
    tenantId: 'tenant-1',
    dataset,
  });
  assert.equal(fromDoc.found, true);
  assert.equal(fromDoc.counts.assets, 1);
  assert.equal(fromDoc.counts.contractors, 1);
  assert.equal(fromDoc.counts.purchaseOrders, 1);
});
