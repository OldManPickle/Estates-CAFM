import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBoardCompliancePack,
  formatReportMonthLabel,
  getRecentReportMonths,
} from '../boardCompliancePack';
import type {
  AssetItem,
  CalloutRecord,
  ComplianceDocument,
  CostCodeBudget,
  PurchaseOrderRecord,
} from '../../types';

function makeAsset(overrides: Partial<AssetItem> = {}): AssetItem {
  return {
    id: 'asset-1',
    assetCode: 'GC-LH-BOIL-01',
    assetDescription: 'Primary Gas Condensing Boiler',
    building: 'London House',
    location: 'Basement Plant Room',
    assetSystem: 'Heating & Boilers',
    assetGroup: 'Mechanical',
    isVirtualParent: false,
    assetStatus: 'Active',
    assetQuantity: 1,
    sfg20Tier: 'Statutory',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Monthly',
    nextDueDate: '2027-01-15',
    assignedTo: 'Combustion Services Ltd',
    ...overrides,
  };
}

function makeDoc(overrides: Partial<ComplianceDocument> = {}): ComplianceDocument {
  return {
    id: 'doc-1',
    orgId: 'goodenough',
    entityType: 'asset',
    entityId: 'asset-1',
    building: 'London House',
    category: 'statutory_certificate',
    title: 'CP15 Commercial Gas Safety Certificate',
    certificateType: 'CP15 Gas Safety',
    expiryDate: '2027-06-01',
    storagePath: 'tenants/goodenough/asset/asset-1/cp15.pdf',
    downloadUrl: 'https://example.test/cp15.pdf',
    fileName: 'cp15.pdf',
    contentType: 'application/pdf',
    fileSizeBytes: 12000,
    uploadedBy: 'Admin',
    uploadedAt: '2026-12-01T09:00:00Z',
    ...overrides,
  };
}

test('buildBoardCompliancePack returns GREEN assurance when all statutory PPMs, certs, and budgets are healthy', () => {
  const pack = buildBoardCompliancePack({
    companyName: 'JAM College',
    reportMonth: '2026-12',
    todayIso: '2026-12-28',
    slaTargetPct: 95,
    assets: [
      makeAsset({ id: 'a1', nextDueDate: '2027-02-10' }),
      makeAsset({ id: 'a2', assetCode: 'GC-LH-FA-01', building: 'JAM College House', nextDueDate: '2027-01-20' }),
    ],
    callouts: [],
    documents: [makeDoc({ expiryDate: '2027-08-01' })],
    costCodes: [
      {
        id: 'cc-1',
        orgId: 'goodenough',
        code: '6100',
        name: 'Statutory PPM',
        annualBudget: 50000,
        updatedAt: '2026-12-01T00:00:00Z',
      } as CostCodeBudget,
    ],
    purchaseOrders: [
      {
        id: 'po-1',
        orgId: 'goodenough',
        poNumber: 'PO-2026-0001',
        title: 'Annual Boiler Service',
        status: 'approved',
        sourceType: 'ppm',
        contractorName: 'Combustion Services Ltd',
        costCodeId: 'cc-1',
        building: 'London House',
        lineItems: [],
        netAmount: 10000,
        vatAmount: 2000,
        grossAmount: 12000,
        requestedBy: 'Admin',
        requestedAt: '2026-12-10T10:00:00Z',
        updatedAt: '2026-12-10T10:00:00Z',
      } as PurchaseOrderRecord,
    ],
  });

  assert.equal(pack.overallRag, 'GREEN');
  assert.equal(pack.headlines.compliancePct, 100);
  assert.equal(pack.headlines.certValidPct, 100);
  assert.equal(pack.headlines.budgetUtilizationPct, 24);
  assert.equal(pack.buildingScorecards.length, 2);
  assert.equal(pack.autoRisks.length, 0);
  assert.ok(pack.autoExecutiveCommentary.includes('December 2026'));
});

test('buildBoardCompliancePack escalates RED assurance and auto-surfaces statutory, cert, and budget risks', () => {
  const callout: CalloutRecord = {
    id: 'co-1',
    referenceNumber: 'CO-9001',
    assetId: 'a1',
    assetCode: 'GC-LH-BOIL-01',
    assetDescription: 'Primary Boiler',
    building: 'London House',
    location: 'Plant Room',
    contractorId: 'con-1',
    contractorName: 'Combustion Services Ltd',
    priority: 'Emergency',
    status: 'active',
    defectDescription: 'Boiler lockout during cold snap',
    calloutDateTime: '2026-12-27T08:30:00Z',
    contractorAttended: false,
    isResolved: false,
    loggedBy: 'Admin',
    updatedBy: 'Admin',
    updatedAt: '2026-12-27T08:30:00Z',
  };

  const pack = buildBoardCompliancePack({
    companyName: 'JAM College',
    reportMonth: '2026-12',
    todayIso: '2026-12-28',
    assets: [
      makeAsset({ id: 'a1', sfg20Tier: 'Statutory', nextDueDate: '2026-12-10' }), // Overdue statutory
      makeAsset({ id: 'a2', sfg20Tier: 'Statutory', nextDueDate: '2027-01-05' }), // Due <=30d
    ],
    callouts: [callout],
    documents: [
      makeDoc({ id: 'd-exp', title: 'Expired CP15', expiryDate: '2026-11-30' }),
      makeDoc({ id: 'd-soon', title: 'Expiring LOLER', expiryDate: '2027-01-10' }),
    ],
    costCodes: [
      {
        id: 'cc-1',
        orgId: 'goodenough',
        code: '6200',
        name: 'Reactive Repairs',
        annualBudget: 10000,
        updatedAt: '2026-12-01T00:00:00Z',
      } as CostCodeBudget,
    ],
    purchaseOrders: [
      {
        id: 'po-over',
        orgId: 'goodenough',
        poNumber: 'PO-2026-0099',
        title: 'Emergency Chiller Overhaul',
        status: 'pending_approval',
        sourceType: 'callout',
        contractorName: 'HVAC Specialists',
        costCodeId: 'cc-1',
        building: 'London House',
        lineItems: [],
        netAmount: 9500,
        vatAmount: 1900,
        grossAmount: 11400,
        invoicedGrossAmount: 12000,
        requestedBy: 'Admin',
        requestedAt: '2026-12-20T10:00:00Z',
        updatedAt: '2026-12-20T10:00:00Z',
      } as PurchaseOrderRecord,
    ],
  });

  assert.equal(pack.overallRag, 'RED');
  assert.equal(pack.headlines.overdueStatutory, 1);
  assert.equal(pack.headlines.certExpiredCount, 1);
  assert.equal(pack.headlines.certExpiring30dCount, 1);
  assert.equal(pack.headlines.reactiveEmergencyOpen, 1);
  assert.equal(pack.headlines.pendingApprovalPosCount, 1);
  assert.equal(pack.headlines.threeWayVarianceGross, 600);
  assert.ok(pack.autoRisks.some((r) => r.id === 'risk-overdue-statutory'));
  assert.ok(pack.autoRisks.some((r) => r.id === 'risk-expired-certs'));
  assert.ok(pack.autoRisks.some((r) => r.id === 'risk-open-emergencies'));
  assert.ok(pack.autoRisks.some((r) => r.id === 'risk-budget-pressure'));
});

test('buildBoardCompliancePack scopes metrics strictly to the selected building', () => {
  const pack = buildBoardCompliancePack({
    companyName: 'JAM College',
    reportMonth: '2026-12',
    buildingScope: 'London House',
    todayIso: '2026-12-28',
    assets: [
      makeAsset({ id: 'a1', building: 'London House', nextDueDate: '2027-02-01' }),
      makeAsset({ id: 'a2', building: 'The Burn', nextDueDate: '2026-10-01' }), // Overdue in other building
    ],
    callouts: [],
    documents: [
      makeDoc({ id: 'd1', building: 'London House', expiryDate: '2027-09-01' }),
      makeDoc({ id: 'd2', building: 'The Burn', expiryDate: '2026-01-01' }), // Expired in other building
    ],
  });

  assert.equal(pack.buildingScope, 'London House');
  assert.equal(pack.headlines.totalPhysicalAssets, 1);
  assert.equal(pack.headlines.overdueTotal, 0);
  assert.equal(pack.headlines.certExpiredCount, 0);
  assert.equal(pack.overallRag, 'GREEN');
});

test('getRecentReportMonths and formatReportMonthLabel handle year boundaries cleanly', () => {
  const months = getRecentReportMonths('2026-02-15', 4);
  assert.deepEqual(
    months.map((m) => m.value),
    ['2026-02', '2026-01', '2025-12', '2025-11']
  );
  assert.equal(formatReportMonthLabel('2026-12'), 'December 2026');
});
