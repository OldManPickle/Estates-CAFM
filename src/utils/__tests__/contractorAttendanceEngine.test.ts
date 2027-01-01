import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AssetItem,
  ContractorQuote,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  PermitToWorkRecord,
  PurchaseOrderRecord,
} from '../../types';
import {
  buildAttendanceLedgerCsv,
  buildContractorAttendanceSnapshot,
  computeSingleContractorAttendanceSummary,
} from '../contractorAttendanceEngine';

const NOW = new Date('2027-01-15T14:00:00Z');

const contractors: ContractorSupplier[] = [
  {
    id: 'con-gas',
    companyName: 'Thermex Heating UK Ltd',
    tradeCategory: 'HVAC',
    status: 'Active',
    accountNumber: 'ACC-001',
    primaryContactName: 'Mark Davies',
    officePhone: '020 7946 0100',
    emergencyPhone: '07700 900100',
    email: 'ops@thermex.co.uk',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  } as ContractorSupplier,
  {
    id: 'con-elec',
    companyName: 'Metro Electrical Services Ltd',
    tradeCategory: 'Electrical',
    status: 'Active',
    accountNumber: 'ACC-002',
    primaryContactName: 'Paul Hargreaves',
    officePhone: '020 7946 0200',
    emergencyPhone: '07700 900200',
    email: 'ops@metroelec.co.uk',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  } as ContractorSupplier,
];

const assets: AssetItem[] = [
  {
    id: 'ast-boil-1',
    assetCode: 'GC-LH-BOIL-01',
    assetDescription: 'Primary LTHW Boiler #1',
    assetSystem: 'Heating',
    building: 'London House',
    location: 'Basement Plant Room',
  } as AssetItem,
];

const quotes: ContractorQuote[] = [
  {
    id: 'qt-1',
    orgId: 'goodenough',
    quoteNumber: 'QT-2027-001',
    quoteGroupId: 'qg-1',
    version: 1,
    title: 'Boiler #1 Flow-Header Brazing',
    status: 'converted_to_po',
    sourceType: 'reactive',
    contractorId: 'con-gas',
    contractorName: 'Thermex Heating UK Ltd',
    assetId: 'ast-boil-1',
    assetCode: 'GC-LH-BOIL-01',
    building: 'London House',
    linkedPoId: 'po-1',
    linkedPoNumber: 'PO-2027-088',
    lineItems: [],
    netAmount: 1000,
    vatAmount: 200,
    grossAmount: 1200,
    validUntil: '2027-02-15',
    submittedBy: 'Mark Davies',
    submittedAt: '2027-01-05T10:00:00Z',
    updatedAt: '2027-01-05T10:00:00Z',
  } as ContractorQuote,
];

const purchaseOrders: PurchaseOrderRecord[] = [
  {
    id: 'po-1',
    orgId: 'goodenough',
    poNumber: 'PO-2027-088',
    title: 'Boiler #1 Reactive Brazing & Valve',
    status: 'invoiced',
    sourceType: 'reactive',
    quoteId: 'qt-1',
    quoteNumber: 'QT-2027-001',
    contractorId: 'con-gas',
    contractorName: 'Thermex Heating UK Ltd',
    assetId: 'ast-boil-1',
    assetCode: 'GC-LH-BOIL-01',
    building: 'London House',
    lineItems: [],
    netAmount: 1100,
    vatAmount: 220,
    grossAmount: 1320,
    quotedAmount: 1200,
    invoicedGrossAmount: 1320,
    requestedBy: 'Sarah Jenkins',
    requestedAt: '2027-01-06T09:00:00Z',
    updatedAt: '2027-01-12T10:00:00Z',
  } as PurchaseOrderRecord,
  {
    id: 'po-2',
    orgId: 'goodenough',
    poNumber: 'PO-2027-140',
    title: 'Q2 Electrical PPM Switchboard Service',
    status: 'approved',
    sourceType: 'ppm',
    contractorId: 'con-elec',
    contractorName: 'Metro Electrical Services Ltd',
    building: 'William Goodenough House',
    lineItems: [],
    netAmount: 800,
    vatAmount: 160,
    grossAmount: 960,
    requestedBy: 'Sarah Jenkins',
    requestedAt: '2027-04-08T09:00:00Z',
    updatedAt: '2027-04-08T09:00:00Z',
  } as PurchaseOrderRecord,
];

const visits: ContractorSiteVisitRecord[] = [
  {
    id: 'vis-1',
    orgId: 'goodenough',
    badgeCode: 'VIS-041',
    contractorId: 'con-gas',
    contractorName: 'Thermex Heating UK Ltd',
    engineerName: 'Mark Davies',
    building: 'London House',
    location: 'Basement Plant Room',
    purpose: 'Boiler #1 flow-header brazing',
    assetId: 'ast-boil-1',
    assetCode: 'GC-LH-BOIL-01',
    purchaseOrderId: 'po-1',
    purchaseOrderNumber: 'PO-2027-088',
    gateStatus: 'on_site',
    pliCheckPassed: true,
    accreditationCheckPassed: true,
    ramsCheckPassed: true,
    asbestosAcknowledged: true,
    blockedReasons: [],
    signedInAt: '2027-01-15T10:00:00Z', // 4h = 240m at NOW
    createdAt: '2027-01-15T10:00:00Z',
    updatedAt: '2027-01-15T10:00:00Z',
  },
  {
    id: 'vis-2',
    orgId: 'goodenough',
    badgeCode: 'VIS-042',
    contractorId: 'con-elec',
    contractorName: 'Metro Electrical Services Ltd',
    engineerName: 'Paul Hargreaves',
    building: 'William Goodenough House',
    location: 'Electrical Intake Room',
    purpose: 'Unplanned circuit fault check (no PO raised yet)',
    gateStatus: 'signed_out',
    pliCheckPassed: true,
    accreditationCheckPassed: true,
    ramsCheckPassed: true,
    asbestosAcknowledged: true,
    blockedReasons: [],
    signedInAt: '2027-01-10T09:00:00Z',
    signedOutAt: '2027-01-10T11:00:00Z',
    durationMinutes: 120,
    createdAt: '2027-01-10T09:00:00Z',
    updatedAt: '2027-01-10T11:00:00Z',
  },
  {
    id: 'vis-3',
    orgId: 'goodenough',
    badgeCode: 'VIS-080',
    contractorId: 'con-elec',
    contractorName: 'Metro Electrical Services Ltd',
    engineerName: 'Paul Hargreaves',
    building: 'William Goodenough House',
    location: 'Main Switchboard',
    purpose: 'Q2 Electrical PPM',
    purchaseOrderId: 'po-2',
    purchaseOrderNumber: 'PO-2027-140',
    gateStatus: 'signed_out',
    pliCheckPassed: true,
    accreditationCheckPassed: true,
    ramsCheckPassed: true,
    asbestosAcknowledged: true,
    blockedReasons: [],
    signedInAt: '2027-04-12T08:30:00Z',
    signedOutAt: '2027-04-12T12:30:00Z',
    durationMinutes: 240,
    createdAt: '2027-04-12T08:30:00Z',
    updatedAt: '2027-04-12T12:30:00Z',
  },
];

const permits: PermitToWorkRecord[] = [];

test('buildContractorAttendanceSnapshot computes monthly day buckets, quote-to-PO variance, unlinked visits, and CSV cleanly', () => {
  const jan = buildContractorAttendanceSnapshot({
    visits,
    contractors,
    assets,
    permits,
    purchaseOrders,
    quotes,
    periodMode: 'month',
    selectedYear: 2027,
    selectedMonth: 0, // Jan
    now: NOW,
  });

  assert.equal(jan.periodVisitCount, 2);
  assert.equal(jan.onSiteNowCount, 1);
  assert.equal(jan.unlinkedVisitsCount, 1);
  assert.equal(jan.totalVerifiedMinutes, 360); // 240 + 120
  assert.equal(jan.totalQuotedGbp, 1200);
  assert.equal(jan.totalPoCommittedGbp, 1320);
  assert.equal(jan.totalInvoicedGbp, 1320);
  assert.equal(jan.quoteToPoVarianceGbp, 120); // +£120 over quote
  assert.equal(jan.dailyBuckets.length, 31);
  assert.equal(jan.dailyBuckets[14].visitCount, 1); // Jan 15
  assert.equal(jan.dailyBuckets[9].visitCount, 1); // Jan 10
  assert.equal(jan.buildingPresence.length, 2);

  const csv = buildAttendanceLedgerCsv(jan);
  assert.ok(csv.includes('PO-2027-088'));
  assert.ok(csv.includes('QT-2027-001'));
  assert.ok(csv.includes('Thermex Heating UK Ltd'));
});

test('buildContractorAttendanceSnapshot computes yearly 12-month rollups and contractor matrix accurately', () => {
  const yearly = buildContractorAttendanceSnapshot({
    visits,
    contractors,
    assets,
    permits,
    purchaseOrders,
    quotes,
    periodMode: 'year',
    selectedYear: 2027,
    selectedMonth: 0,
    now: NOW,
  });

  assert.equal(yearly.periodVisitCount, 3);
  assert.equal(yearly.totalVerifiedMinutes, 600); // 240 + 120 + 240
  assert.equal(yearly.totalPoCommittedGbp, 2280); // 1320 + 960
  assert.equal(yearly.monthlyBuckets.length, 12);
  assert.equal(yearly.monthlyBuckets[0].visitCount, 2); // Jan
  assert.equal(yearly.monthlyBuckets[3].visitCount, 1); // Apr
  assert.equal(yearly.monthlyBuckets[3].poCommittedGbp, 960);

  const gasRollup = yearly.contractorRollups.find((r) => r.contractorId === 'con-gas');
  assert.ok(gasRollup);
  assert.equal(gasRollup.onSiteNowCount, 1);
  assert.equal(gasRollup.poCommittedGbp, 1320);
  assert.equal(gasRollup.costPerHourGbp, 330); // £1320 / 4h

  const singleSummary = computeSingleContractorAttendanceSummary({
    contractor: contractors[1],
    visits,
    year: 2027,
    now: NOW,
  });
  assert.equal(singleSummary.yearVisitCount, 2);
  assert.equal(singleSummary.yearTotalMinutes, 360);
  assert.equal(singleSummary.monthlyCounts[0], 1);
  assert.equal(singleSummary.monthlyCounts[3], 1);
});
