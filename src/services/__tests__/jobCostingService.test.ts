import test from 'node:test';
import assert from 'node:assert/strict';
import type { ContractorSupplier, CostCodeBudget, PurchaseOrderRecord } from '../../types';
import {
  DEFAULT_APPROVAL_THRESHOLD_GBP,
  buildFinanceLedgerCsv,
  calculateLineTotals,
  computeAssetSpendSummary,
  computeCostCodeSpendSummaries,
  computeInvoiceVariance,
  createDefaultUkCostCodes,
  evaluateApprovalRequirement,
  generateNextPoNumber,
  loadApprovalThresholdGbp,
  summarizeEstateFinance,
} from '../jobCostingService';

function makePo(overrides: Partial<PurchaseOrderRecord> = {}): PurchaseOrderRecord {
  return {
    id: 'po-1',
    orgId: 'goodenough',
    poNumber: 'PO-2026-0001',
    title: 'Boiler Burner Service',
    status: 'issued',
    sourceType: 'asset',
    assetId: 'asset-blr-1',
    assetCode: 'BLR-01',
    building: 'London House',
    contractorId: 'con-1',
    contractorName: 'Apex HVAC Ltd',
    costCodeId: 'cc-6300',
    costCodeLabel: '6300 - Heating, Boilers & HVAC',
    lineItems: [
      {
        id: 'li-1',
        description: 'Boiler overhaul',
        category: 'labour',
        quantity: 1,
        unitCost: 500,
        vatRate: 20,
      },
    ],
    netAmount: 500,
    vatAmount: 100,
    grossAmount: 600,
    requestedBy: 'Devon Patel',
    requestedAt: '2026-10-01T09:00:00.000Z',
    updatedAt: '2026-10-01T09:00:00.000Z',
    ...overrides,
  };
}

test('calculateLineTotals computes mixed UK VAT rates (20%, 5%, 0%) with penny rounding', () => {
  const totals = calculateLineTotals([
    { id: '1', description: 'Engineer labour', category: 'labour', quantity: 2.5, unitCost: 85, vatRate: 20 },
    { id: '2', description: 'Energy-saving valve', category: 'parts', quantity: 1, unitCost: 120.33, vatRate: 5 },
    { id: '3', description: 'Statutory exemption fee', category: 'other', quantity: 1, unitCost: 50, vatRate: 0 },
  ]);

  assert.equal(totals.netAmount, 382.83);
  assert.equal(totals.vatAmount, 48.52);
  assert.equal(totals.grossAmount, 431.35);
});

test('computeInvoiceVariance evaluates 3-way match variance thresholds accurately', () => {
  assert.equal(computeInvoiceVariance({ grossAmount: 600 }).status, 'none');
  assert.equal(computeInvoiceVariance({ grossAmount: 600, invoicedGrossAmount: 600 }).status, 'on_budget');
  assert.equal(computeInvoiceVariance({ grossAmount: 600, invoicedGrossAmount: 550 }).status, 'under_budget');

  // Small overrun (+5%, +£30) => amber warning
  const warn = computeInvoiceVariance({ grossAmount: 600, invoicedGrossAmount: 630 });
  assert.equal(warn.status, 'over_warning');
  assert.equal(warn.varianceAmount, 30);
  assert.equal(warn.variancePct, 5);

  // >10% overrun => rose critical
  const critPct = computeInvoiceVariance({ grossAmount: 888, invoicedGrossAmount: 1044 });
  assert.equal(critPct.status, 'over_critical');
  assert.equal(critPct.varianceAmount, 156);

  // >£250 overrun even if <10% => rose critical
  const critAmt = computeInvoiceVariance({ grossAmount: 4000, invoicedGrossAmount: 4260 });
  assert.equal(critAmt.status, 'over_critical');
  assert.equal(critAmt.varianceAmount, 260);
});

test('evaluateApprovalRequirement enforces delegated spend thresholds by user role', () => {
  assert.deepEqual(
    evaluateApprovalRequirement({
      grossAmount: 950,
      approvalThresholdGbp: 1000,
      isAdminOrDirector: false,
    }),
    { requiresApproval: false, recommendedStatus: 'approved' }
  );

  assert.deepEqual(
    evaluateApprovalRequirement({
      grossAmount: 1860,
      approvalThresholdGbp: 1000,
      isAdminOrDirector: false,
    }),
    { requiresApproval: true, recommendedStatus: 'pending_approval' }
  );

  assert.deepEqual(
    evaluateApprovalRequirement({
      grossAmount: 1860,
      approvalThresholdGbp: 1000,
      isAdminOrDirector: true,
    }),
    { requiresApproval: false, recommendedStatus: 'approved' }
  );

  assert.equal(loadApprovalThresholdGbp('test-unset-company'), DEFAULT_APPROVAL_THRESHOLD_GBP);
});

test('generateNextPoNumber produces sequential year-scoped PO references', () => {
  assert.equal(generateNextPoNumber([], 2026), 'PO-2026-0001');
  assert.equal(
    generateNextPoNumber(
      [
        { poNumber: 'PO-2025-0099' },
        { poNumber: 'PO-2026-0004' },
        { poNumber: 'PO-2026-0012' },
        { poNumber: 'EXT-FIN-88412' },
      ],
      2026
    ),
    'PO-2026-0013'
  );
});

test('computeCostCodeSpendSummaries separates Committed vs Actual spend and ignores cancelled/rejected POs', () => {
  const codes: CostCodeBudget[] = createDefaultUkCostCodes('goodenough');
  const pos: PurchaseOrderRecord[] = [
    makePo({ id: '1', costCodeId: 'cc-6300', status: 'issued', grossAmount: 1000 }),
    makePo({ id: '2', costCodeId: 'cc-6300', status: 'paid', grossAmount: 800, invoicedGrossAmount: 850 }),
    makePo({ id: '3', costCodeId: 'cc-6300', status: 'cancelled', grossAmount: 5000 }),
    makePo({ id: '4', costCodeId: 'cc-6300', status: 'rejected', grossAmount: 3000 }),
  ];

  const summaries = computeCostCodeSpendSummaries(pos, codes);
  const hvac = summaries.find((s) => s.costCode.id === 'cc-6300');
  assert.ok(hvac);
  assert.equal(hvac.committedGross, 1000);
  assert.equal(hvac.actualGross, 850);
  assert.equal(hvac.totalExposureGross, 1850);
  assert.equal(hvac.remainingBudget, 23150);
  assert.equal(hvac.poCount, 2);
});

test('computeAssetSpendSummary computes 12-Month vs Lifetime Asset TCO and Open Committed', () => {
  const refDate = new Date('2026-12-24T12:00:00.000Z');
  const pos: PurchaseOrderRecord[] = [
    makePo({
      id: 'old-paid',
      assetId: 'asset-blr-1',
      status: 'paid',
      grossAmount: 1200,
      invoicedGrossAmount: 1200,
      invoiceDate: '2025-02-10',
      requestedAt: '2025-02-01T09:00:00.000Z',
    }),
    makePo({
      id: 'recent-invoiced',
      assetId: 'asset-blr-1',
      status: 'invoiced',
      grossAmount: 800,
      invoicedGrossAmount: 920,
      invoiceDate: '2026-11-15',
      requestedAt: '2026-11-01T09:00:00.000Z',
    }),
    makePo({
      id: 'open-po',
      assetId: 'asset-blr-1',
      status: 'issued',
      grossAmount: 600,
      requestedAt: '2026-12-10T09:00:00.000Z',
    }),
    makePo({
      id: 'cancelled-po',
      assetId: 'asset-blr-1',
      status: 'cancelled',
      grossAmount: 9999,
    }),
  ];

  const tco = computeAssetSpendSummary(pos, 'asset-blr-1', 'BLR-01', refDate);
  assert.equal(tco.lifetimeSpendGross, 2720);
  assert.equal(tco.last12MonthsSpendGross, 1520);
  assert.equal(tco.openCommittedGross, 600);
  assert.equal(tco.overBudgetCount, 1);
  assert.equal(tco.poCount, 3);
});

test('summarizeEstateFinance and buildFinanceLedgerCsv produce accurate KPIs and Sage/Xero CSV output', () => {
  const codes = createDefaultUkCostCodes('goodenough');
  const contractors: ContractorSupplier[] = [
    {
      id: 'con-1',
      companyName: 'Apex HVAC, Ltd',
      tradeCategory: 'HVAC',
      accountNumber: 'ACC-7710',
      status: 'Active',
      primaryContactName: 'Sam Jones',
      email: 'billing@apex.co.uk',
      officePhone: '020 7946 0100',
      emergencyPhone: '020 7946 0999',
    },
  ];
  const pos: PurchaseOrderRecord[] = [
    makePo({
      id: 'p1',
      poNumber: 'PO-2026-0001',
      contractorName: 'Apex HVAC, Ltd',
      status: 'pending_approval',
      grossAmount: 1860,
    }),
    makePo({
      id: 'p2',
      poNumber: 'PO-2026-0002',
      isExternalPo: true,
      externalPoReference: 'FIN-88412',
      contractorName: 'Apex HVAC, Ltd',
      status: 'invoiced',
      grossAmount: 888,
      invoicedGrossAmount: 1044,
      invoiceNumber: 'INV-50922',
    }),
  ];

  const summary = summarizeEstateFinance(pos, codes);
  assert.equal(summary.totalCommittedGross, 1860);
  assert.equal(summary.totalActualGross, 1044);
  assert.equal(summary.pendingApprovalCount, 1);
  assert.equal(summary.varianceAlertCount, 1);

  const csv = buildFinanceLedgerCsv(pos, contractors);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].includes('PO Number,External PO Ref,Status'));
  assert.ok(lines[2].includes('PO-2026-0002,FIN-88412,Invoiced'));
  assert.ok(lines[2].includes('"Apex HVAC, Ltd",ACC-7710'));
  assert.ok(lines[2].includes('156.00'));
});
