import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AssetItem,
  CalloutRecord,
  ComplianceDocument,
  ContractorQuote,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  PermitToWorkRecord,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  buildJobLifecyclePipeline,
  buildJobLifecyclePipelineCsv,
} from '../jobLifecyclePipelineEngine';

const NOW = new Date('2027-01-01T12:00:00Z');

const assets: AssetItem[] = [
  {
    id: 'ast-1',
    assetCode: 'GC-LH-BOIL-01',
    assetDescription: 'Primary Boiler #1',
    assetSystem: 'Heating',
    building: 'London House',
    location: 'Basement Plant Room',
  } as AssetItem,
];

const contractors: ContractorSupplier[] = [
  {
    id: 'con-1',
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
];

const reactiveJobs: ReactiveBreakdownJob[] = [
  {
    id: 'rx-1',
    orgId: 'goodenough',
    referenceNumber: 'BRK-3104',
    title: 'Boiler #1 Flow-Header Leak',
    description: 'Active leak on flow header isolation valve',
    site: 'London House',
    location: 'Plant Room 2',
    urgency: 'Urgent',
    status: 'in_progress',
    assetId: 'ast-1',
    assetCode: 'GC-LH-BOIL-01',
    assignedEngineerName: 'M. Vance',
    createdAt: '2027-01-01T08:14:00Z',
    assignedAt: '2027-01-01T09:30:00Z',
    updatedAt: '2027-01-01T11:45:00Z',
  } as unknown as ReactiveBreakdownJob,
  {
    id: 'rx-2',
    orgId: 'goodenough',
    referenceNumber: 'IH-2010',
    title: 'Radiator TRV Valve Replacement',
    description: 'In-house valve swap in Room 204',
    site: 'London House',
    location: 'Room 204',
    urgency: 'Medium',
    status: 'in_progress',
    assignedEngineerName: 'Tom Reid',
    createdAt: '2027-01-01T09:00:00Z',
    assignedAt: '2027-01-01T09:15:00Z',
    updatedAt: '2027-01-01T10:00:00Z',
  } as unknown as ReactiveBreakdownJob,
];

const quotes: ContractorQuote[] = [
  {
    id: 'qt-1',
    orgId: 'goodenough',
    quoteNumber: 'QT-2027-001',
    quoteGroupId: 'qg-1',
    version: 1,
    title: 'Boiler Brazing',
    status: 'converted_to_po',
    sourceType: 'reactive',
    reactiveJobId: 'rx-1',
    contractorId: 'con-1',
    contractorName: 'Thermex Heating UK Ltd',
    linkedPoId: 'po-1',
    lineItems: [],
    netAmount: 1100,
    vatAmount: 220,
    grossAmount: 1320,
    validUntil: '2027-02-01',
    submittedBy: 'Mark Davies',
    submittedAt: '2027-01-01T10:00:00Z',
    updatedAt: '2027-01-01T11:15:00Z',
  } as ContractorQuote,
];

const purchaseOrders: PurchaseOrderRecord[] = [
  {
    id: 'po-1',
    orgId: 'goodenough',
    poNumber: 'PO-2027-088',
    title: 'Boiler #1 Flow-Header Brazing',
    status: 'approved',
    sourceType: 'reactive',
    reactiveJobId: 'rx-1',
    quoteId: 'qt-1',
    contractorId: 'con-1',
    contractorName: 'Thermex Heating UK Ltd',
    lineItems: [],
    netAmount: 1100,
    vatAmount: 220,
    grossAmount: 1320,
    requestedBy: 'Sarah Jenkins',
    requestedAt: '2027-01-01T11:20:00Z',
    approvedAt: '2027-01-01T11:30:00Z',
    updatedAt: '2027-01-01T11:30:00Z',
  } as PurchaseOrderRecord,
];

const permitsToWork: PermitToWorkRecord[] = [
  {
    id: 'ptw-1',
    orgId: 'goodenough',
    permitNumber: 'PTW-2027-014',
    permitType: 'hot_works',
    title: 'Boiler Brazing Hot Works',
    scopeDescription: 'Copper header brazing',
    status: 'fire_watch',
    building: 'London House',
    location: 'Plant Room 2',
    contractorId: 'con-1',
    contractorName: 'Thermex Heating UK Ltd',
    engineerName: 'Mark Davies',
    reactiveJobId: 'rx-1',
    purchaseOrderId: 'po-1',
    validFrom: '2027-01-01T09:30:00Z',
    validUntil: '2027-01-01T16:30:00Z',
    asbestosAcknowledged: true,
    checklist: [],
    fireWatchDurationMinutes: 60,
    fireWatchStartedAt: '2027-01-01T11:42:00Z',
    fireWatchEndsAt: '2027-01-01T12:42:00Z', // 42m remaining at NOW
    issuerName: 'Sarah Jenkins',
    acceptorName: 'Mark Davies',
    createdAt: '2027-01-01T09:30:00Z',
    updatedAt: '2027-01-01T11:42:00Z',
  } as PermitToWorkRecord,
];

const siteVisits: ContractorSiteVisitRecord[] = [
  {
    id: 'vis-1',
    orgId: 'goodenough',
    badgeCode: 'VIS-041',
    contractorId: 'con-1',
    contractorName: 'Thermex Heating UK Ltd',
    engineerName: 'Mark Davies',
    building: 'London House',
    location: 'Plant Room 2',
    purpose: 'Boiler brazing',
    reactiveJobId: 'rx-1',
    purchaseOrderId: 'po-1',
    permitId: 'ptw-1',
    gateStatus: 'on_site',
    pliCheckPassed: true,
    accreditationCheckPassed: true,
    ramsCheckPassed: true,
    asbestosAcknowledged: true,
    blockedReasons: [],
    signedInAt: '2027-01-01T09:30:00Z',
    createdAt: '2027-01-01T09:30:00Z',
    updatedAt: '2027-01-01T11:42:00Z',
  },
  {
    id: 'vis-blocked',
    orgId: 'goodenough',
    badgeCode: 'VIS-040',
    contractorName: 'Apex Roofers Ltd',
    engineerName: 'Mark Vance',
    building: 'London House',
    location: 'East Wing Roof',
    purpose: 'Roof leak flashings repair',
    reactiveJobRef: 'BRK-3109',
    gateStatus: 'blocked',
    pliCheckPassed: false,
    pliStatusLabel: 'PLI Expired',
    accreditationCheckPassed: true,
    ramsCheckPassed: true,
    asbestosAcknowledged: true,
    blockedReasons: ['PLI expired 4d ago'],
    signedInAt: '2027-01-01T11:08:00Z',
    createdAt: '2027-01-01T11:08:00Z',
    updatedAt: '2027-01-01T11:08:00Z',
  },
];

const callouts: CalloutRecord[] = [];
const documents: ComplianceDocument[] = [];

test('buildJobLifecyclePipeline merges live reactive jobs, quotes, POs, Hot Works fire-watch, blocked gate visits, and in-house jobs into 7 stages', () => {
  const snapshot = buildJobLifecyclePipeline({
    reactiveJobs,
    callouts,
    quotes,
    purchaseOrders,
    permitsToWork,
    siteVisits,
    documents,
    assets,
    contractors,
    now: NOW,
  });

  assert.equal(snapshot.rows.length, 3);
  assert.equal(snapshot.counts.contractor, 2);
  assert.equal(snapshot.counts.inHouse, 1);
  assert.equal(snapshot.counts.exceptions, 2); // Blocked at gate + active Hot Works fire-watch

  // Row 0 should be the Blocked at Gate exception (highest priority sort)
  const blockedRow = snapshot.rows[0];
  assert.equal(blockedRow.reference, 'BRK-3109');
  assert.equal(blockedRow.stages[4].state, 'blocked');
  assert.equal(blockedRow.nextAction.kind, 'resolve_block');
  assert.equal(blockedRow.nextAction.tone, 'danger');

  // Row 1 should be BRK-3104 with Steps 1-4 completed, Step 5 pulsing warning (42m Fire Watch), Steps 6-7 pending
  const fireWatchRow = snapshot.rows[1];
  assert.equal(fireWatchRow.reference, 'BRK-3104');
  assert.equal(fireWatchRow.stages[0].state, 'completed');
  assert.equal(fireWatchRow.stages[1].state, 'completed');
  assert.equal(fireWatchRow.stages[2].state, 'completed');
  assert.equal(fireWatchRow.stages[3].state, 'completed');
  assert.equal(fireWatchRow.stages[4].state, 'warning');
  assert.ok(fireWatchRow.stages[4].sublabel.includes('42:00'));
  assert.equal(fireWatchRow.stages[5].state, 'pending');
  assert.equal(fireWatchRow.stages[6].state, 'pending');
  assert.equal(fireWatchRow.valueGbp, 1320);
  assert.equal(fireWatchRow.nextAction.kind, 'view_ptw');

  // Row 2 should be the In-House Direct job (Steps 3-4 gracefully skipped_inhouse, Step 5 active)
  const inHouseRow = snapshot.rows[2];
  assert.equal(inHouseRow.ownershipType, 'in_house');
  assert.equal(inHouseRow.stages[2].state, 'skipped_inhouse');
  assert.equal(inHouseRow.stages[3].state, 'skipped_inhouse');
  assert.equal(inHouseRow.stages[4].state, 'active');

  const csv = buildJobLifecyclePipelineCsv(snapshot.rows);
  assert.ok(csv.includes('BRK-3104'));
  assert.ok(csv.includes('Resolve Block'));
});
