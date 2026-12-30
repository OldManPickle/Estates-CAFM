import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConnectedWorkstreams,
  buildConnectorBoardData,
  buildEntityPeekSummary,
  computeEntityCompleteness,
  evaluateThreadCompleteness,
  getConnectorHighlightSet,
} from '../connectedHubEngine';
import type { RelationalDataset } from '../relationalGraph';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  ContractorQuote,
  ContractorSupplier,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';

const SAMPLE_ASSETS: AssetItem[] = [
  {
    id: 'asset-blr-1',
    assetCode: 'GC-BLR-01',
    building: 'London House',
    location: 'Basement Boiler Room',
    assetSystem: 'HVAC & Heating',
    assetGroup: 'Boiler Bank #1',
    parentGroupName: 'Boiler Bank #1',
    isVirtualParent: false,
    assetQuantity: 1,
    assetDescription: 'Commercial Condensing Boiler #1',
    manufacturer: 'Ideal',
    modelNumber: 'Evomax 2',
    serialNumber: 'SN-1001',
    assetStatus: 'Active',
    sfg20Tier: 'Statutory',
    sfg20Code: '05-01',
    bsriaRisk: 'High',
    bsriaScore: 16,
    ppmFrequency: 'Annual',
    nextDueDate: '2026-12-01',
    lastCompletedDate: '2025-12-01',
    assignedTo: 'Apex HVAC Services',
    permitRequired: 'Yes',
    estimatedHours: 3,
    maintenanceNotes: '',
    clocOwner: 'Estates Manager',
    replacementCost: 32000,
  },
  {
    id: 'asset-fa-1',
    assetCode: 'GC-FA-01',
    building: 'London House',
    location: 'Main Reception',
    assetSystem: 'Fire & Life Safety',
    assetGroup: 'Fire Alarm System',
    isVirtualParent: false,
    assetQuantity: 1,
    assetDescription: 'Addressable Fire Alarm Panel',
    manufacturer: 'Advanced',
    modelNumber: 'MxPro 5',
    serialNumber: 'SN-2002',
    assetStatus: 'Active',
    sfg20Tier: 'Statutory',
    sfg20Code: '12-01',
    bsriaRisk: 'High',
    bsriaScore: 20,
    ppmFrequency: 'Semi-Annual',
    nextDueDate: '2027-02-15',
    lastCompletedDate: '2026-08-15',
    assignedTo: 'SafeFire UK',
    permitRequired: 'No',
    estimatedHours: 2,
    maintenanceNotes: '',
    clocOwner: 'Estates Manager',
    replacementCost: 14000,
  },
];

const SAMPLE_CONTRACTORS: ContractorSupplier[] = [
  {
    id: 'con-apex',
    companyName: 'Apex HVAC Services',
    tradeCategory: 'HVAC & Mechanical',
    accountNumber: 'ACC-101',
    status: 'Active',
    primaryContactName: 'Alex Reid',
    email: 'ops@apexhvac.co.uk',
    officePhone: '020 7946 0001',
    emergencyPhone: '07700 900111',
    contracts: [
      {
        contractId: 'ctr-1',
        title: 'Annual Boiler & HVAC SLA',
        startDate: '2026-01-01',
        endDate: '2027-01-10',
        status: 'Active',
      },
    ],
  },
  {
    id: 'con-safefire',
    companyName: 'SafeFire UK',
    tradeCategory: 'Fire & Life Safety',
    accountNumber: 'ACC-102',
    status: 'Active',
    primaryContactName: 'Hannah Lee',
    email: 'desk@safefire.co.uk',
    officePhone: '020 7946 0002',
    emergencyPhone: '07700 900222',
  },
];

const SAMPLE_CALLOUTS: CalloutRecord[] = [
  {
    id: 'cal-1',
    referenceNumber: 'CAL-2026-001',
    calloutDateTime: '2026-12-28T09:00:00Z',
    contractorId: 'con-apex',
    contractorName: 'Apex HVAC Services',
    assetId: 'asset-blr-1',
    assetCode: 'GC-BLR-01',
    assetDescription: 'Commercial Condensing Boiler #1',
    building: 'London House',
    location: 'Basement Boiler Room',
    defectDescription: 'Boiler lockout on thermal relay',
    priority: 'Emergency',
    contractorAttended: true,
    isResolved: false,
    status: 'ongoing',
    loggedBy: 'Estates Director',
    updatedAt: '2026-12-29T10:00:00Z',
    updatedBy: 'Estates Director',
  },
  {
    id: 'cal-2',
    referenceNumber: 'CAL-2026-002',
    calloutDateTime: '2026-12-20T09:00:00Z',
    contractorId: 'con-safefire',
    contractorName: 'SafeFire UK',
    assetId: 'asset-fa-1',
    assetCode: 'GC-FA-01',
    assetDescription: 'Addressable Fire Alarm Panel',
    building: 'London House',
    location: 'Main Reception',
    defectDescription: 'Loop 2 zone fault cleared & certified',
    priority: 'Urgent',
    contractorAttended: true,
    isResolved: true,
    status: 'closed',
    loggedBy: 'Estates Director',
    updatedAt: '2026-12-21T14:00:00Z',
    updatedBy: 'Estates Director',
  },
];

const SAMPLE_REACTIVE_JOBS: ReactiveBreakdownJob[] = [
  {
    id: 'brk-1',
    tenantId: 'co-demo',
    tenantSlug: 'demo',
    referenceNumber: 'BRK-3105',
    source: 'qr_portal',
    site: 'London House',
    location: 'Main Reception',
    assetId: 'asset-fa-1',
    assetCode: 'GC-FA-01',
    category: 'Fire/Safety',
    urgency: 'Urgent',
    isStatutory: true,
    description: 'Door mag-lock sounder chirp on reception fire panel',
    reporterName: 'Reception Desk',
    status: 'reported',
    isPaused: false,
    accumulatedWorkSeconds: 0,
    notes: [],
    createdAt: '2026-12-29T11:00:00Z',
    updatedAt: '2026-12-29T11:00:00Z',
  },
];

const SAMPLE_PPMS: AssetPpmRegime[] = [
  {
    id: 'ppm-cp15',
    orgId: 'co-demo',
    assetId: 'asset-blr-1',
    regimeName: 'Annual Gas Safe CP15 Service',
    sfg20Tier: 'Statutory',
    frequency: 'Annual',
    anchorMode: 'fixed_schedule',
    nextDueDate: '2026-12-01',
    assignedTo: 'Apex HVAC Services',
    contractorId: 'con-apex',
    sfg20ScheduleCode: '05-01',
    requiresCertificate: true,
    estimatedHours: 3,
    active: true,
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

const SAMPLE_QUOTES: ContractorQuote[] = [
  {
    id: 'qt-1',
    orgId: 'co-demo',
    quoteNumber: 'QT-2026-001',
    quoteGroupId: 'qg-1',
    version: 1,
    title: 'Replace mag-lock relay board',
    status: 'submitted',
    sourceType: 'reactive',
    contractorId: 'con-safefire',
    contractorName: 'SafeFire UK',
    assetId: 'asset-fa-1',
    assetCode: 'GC-FA-01',
    reactiveJobId: 'brk-1',
    lineItems: [],
    netAmount: 350,
    vatAmount: 70,
    grossAmount: 420,
    validUntil: '2027-01-30',
    leadTime: '2 working days',
    submittedBy: 'SafeFire UK',
    submittedAt: '2026-12-29T12:00:00Z',
    updatedAt: '2026-12-29T12:00:00Z',
  },
];

const SAMPLE_POS: PurchaseOrderRecord[] = [
  {
    id: 'po-1',
    orgId: 'co-demo',
    poNumber: 'PO-2026-0004',
    title: 'Emergency boiler lockout repair',
    status: 'issued',
    sourceType: 'callout',
    calloutId: 'cal-1',
    calloutRef: 'CAL-2026-001',
    assetId: 'asset-blr-1',
    assetCode: 'GC-BLR-01',
    building: 'London House',
    contractorId: 'con-apex',
    contractorName: 'Apex HVAC Services',
    costCodeLabel: '6200 · Reactive HVAC',
    lineItems: [],
    netAmount: 740,
    vatAmount: 148,
    grossAmount: 888,
    invoicedGrossAmount: 888,
    invoiceNumber: 'INV-888',
    requestedBy: 'Estates Director',
    requestedAt: '2026-12-28T10:00:00Z',
    updatedAt: '2026-12-29T10:00:00Z',
  },
  {
    id: 'po-2',
    orgId: 'co-demo',
    poNumber: 'PO-2026-0011',
    title: 'Fire panel loop fault & BS 5839 cert',
    status: 'invoiced',
    sourceType: 'callout',
    calloutId: 'cal-2',
    calloutRef: 'CAL-2026-002',
    assetId: 'asset-fa-1',
    assetCode: 'GC-FA-01',
    building: 'London House',
    contractorId: 'con-safefire',
    contractorName: 'SafeFire UK',
    lineItems: [],
    netAmount: 350,
    vatAmount: 70,
    grossAmount: 420,
    invoicedGrossAmount: 420,
    invoiceNumber: 'INV-420',
    requestedBy: 'Estates Director',
    requestedAt: '2026-12-20T10:00:00Z',
    updatedAt: '2026-12-21T15:00:00Z',
  },
];

const SAMPLE_DOCS: ComplianceDocument[] = [
  {
    id: 'doc-rams-apex',
    orgId: 'co-demo',
    entityType: 'contractor',
    entityId: 'con-apex',
    contractorId: 'con-apex',
    contractorName: 'Apex HVAC Services',
    category: 'rams',
    title: 'Apex HVAC Boiler Plant RAMS',
    expiryDate: '2027-06-01',
    storagePath: 'tenants/co-demo/rams/apex.pdf',
    downloadUrl: 'https://example.com/apex-rams.pdf',
    fileName: 'RAMS_Apex_Boiler.pdf',
    contentType: 'application/pdf',
    fileSizeBytes: 120000,
    verifiedAt: '2026-12-28T10:00:00Z',
    verifiedBy: 'Estates Director',
    uploadedBy: 'Apex HVAC Services',
    uploadedAt: '2026-12-28T09:30:00Z',
  },
  {
    id: 'doc-rams-fire',
    orgId: 'co-demo',
    entityType: 'callout',
    entityId: 'cal-2',
    assetId: 'asset-fa-1',
    contractorId: 'con-safefire',
    category: 'rams',
    title: 'SafeFire UK RAMS',
    expiryDate: '2027-08-01',
    storagePath: 'tenants/co-demo/rams/fire.pdf',
    downloadUrl: 'https://example.com/fire-rams.pdf',
    fileName: 'RAMS_SafeFire.pdf',
    contentType: 'application/pdf',
    fileSizeBytes: 98000,
    verifiedAt: '2026-12-20T11:00:00Z',
    uploadedBy: 'SafeFire UK',
    uploadedAt: '2026-12-20T10:30:00Z',
  },
  {
    id: 'doc-cert-fire',
    orgId: 'co-demo',
    entityType: 'callout',
    entityId: 'cal-2',
    assetId: 'asset-fa-1',
    assetCode: 'GC-FA-01',
    contractorId: 'con-safefire',
    category: 'statutory_certificate',
    title: 'BS 5839-1 Fire Alarm Servicing Cert',
    expiryDate: '2027-12-20',
    storagePath: 'tenants/co-demo/certs/bs5839.pdf',
    downloadUrl: 'https://example.com/bs5839.pdf',
    fileName: 'BS5839_Cert.pdf',
    contentType: 'application/pdf',
    fileSizeBytes: 240000,
    verifiedAt: '2026-12-21T16:00:00Z',
    uploadedBy: 'SafeFire UK',
    uploadedAt: '2026-12-21T15:30:00Z',
  },
];

const DATASET: RelationalDataset = {
  assets: SAMPLE_ASSETS,
  contractors: SAMPLE_CONTRACTORS,
  ppmRegimes: SAMPLE_PPMS,
  callouts: SAMPLE_CALLOUTS,
  reactiveJobs: SAMPLE_REACTIVE_JOBS,
  purchaseOrders: SAMPLE_POS,
  quotes: SAMPLE_QUOTES,
  documents: SAMPLE_DOCS,
};

test('evaluateThreadCompleteness flags missing certificate on Boiler callout while marking fully matched Fire callout ready to approve', () => {
  const cal1 = computeEntityCompleteness('callout', 'cal-1', DATASET, true, '2026-12-30');
  assert.equal(cal1.rams.state, 'ok');
  assert.equal(cal1.cert.state, 'missing');
  assert.equal(cal1.po.state, 'ok');
  assert.equal(cal1.inv.state, 'ok');
  assert.equal(cal1.hasMissingPaperwork, true);
  assert.equal(cal1.isReadyToApprove, false);

  const cal2 = computeEntityCompleteness('callout', 'cal-2', DATASET, true, '2026-12-30');
  assert.equal(cal2.rams.state, 'ok');
  assert.equal(cal2.cert.state, 'ok');
  assert.equal(cal2.po.state, 'ok');
  assert.equal(cal2.inv.state, 'ok');
  assert.equal(cal2.hasMissingPaperwork, false);
  assert.equal(cal2.isReadyToApprove, true);
});

test('buildConnectedWorkstreams surfaces Missing PO, Missing Paperwork, Overdue PPM, and redacts PO/Quote data when commercial access is false', () => {
  const adminSummary = buildConnectedWorkstreams(DATASET, {
    canViewCommercial: true,
    todayIso: '2026-12-30',
  });
  assert.equal(adminSummary.counts.all, 4); // cal-1, cal-2, brk-1, ppm-cp15
  assert.equal(adminSummary.counts.overduePpm, 1);
  assert.ok(adminSummary.counts.missingPo >= 1); // brk-1 has quote ready -> convert_quote
  assert.equal(adminSummary.counts.readyToApprove, 1); // cal-2

  const brkThread = adminSummary.threads.find((t) => t.reactiveJob?.id === 'brk-1');
  assert.ok(brkThread);
  assert.equal(brkThread.missingPoAction, 'convert_quote');
  assert.equal(brkThread.quotes.length, 1);

  // Commercial redaction for Engineer / non-commercial actor
  const redactedSummary = buildConnectedWorkstreams(DATASET, {
    canViewCommercial: false,
    todayIso: '2026-12-30',
  });
  assert.equal(redactedSummary.counts.missingPo, 0);
  assert.equal(redactedSummary.counts.readyToApprove, 0);
  for (const t of redactedSummary.threads) {
    assert.equal(t.po, undefined);
    assert.equal(t.quotes.length, 0);
    assert.equal(t.completeness.po.state, 'na');
    assert.equal(t.completeness.inv.state, 'na');
  }
});

test('buildConnectorBoardData and getConnectorHighlightSet illuminate upstream and downstream connected nodes cleanly', () => {
  const board = buildConnectorBoardData(DATASET, {
    building: 'London House',
    canViewCommercial: true,
    todayIso: '2026-12-30',
  });

  assert.equal(board.columns.assets.length, 2);
  assert.ok(board.columns.work.length >= 3);
  assert.equal(board.columns.contractors.length, 2);
  assert.ok(board.columns.commercial.length >= 2);
  assert.ok(board.edges.length >= 4);

  // Focusing Boiler Bank #1 illuminates its callout, PPM, Apex HVAC, PO-2026-0004, and RAMS doc — NOT SafeFire UK
  const highlight = getConnectorHighlightSet(board, 'asset:asset-blr-1');
  assert.ok(highlight.nodeIds.has('asset:asset-blr-1'));
  assert.ok(highlight.nodeIds.has('contractor:con-apex'));
  assert.ok(highlight.nodeIds.has('po:po-1'));
  assert.equal(highlight.nodeIds.has('contractor:con-safefire'), false);
  assert.ok(highlight.summary);
  assert.equal(highlight.summary.poCommittedGbp, 888);
  assert.equal(highlight.summary.contractorCount, 1);
});

test('buildEntityPeekSummary returns rich Hover-Peek data and strictly hides PO/Quote peeks when commercial access is false', () => {
  const assetPeek = buildEntityPeekSummary('asset', 'asset-blr-1', DATASET, true, '2026-12-30');
  assert.ok(assetPeek);
  assert.match(assetPeek.title, /GC-BLR-01/);
  assert.equal(assetPeek.statusTone, 'critical'); // overdue PPM 2026-12-01
  assert.ok(assetPeek.metrics.some((m) => m.label === 'PO Spend' && m.value === '£888'));

  const poPeekAdmin = buildEntityPeekSummary('po', 'po-1', DATASET, true, '2026-12-30');
  assert.ok(poPeekAdmin);
  assert.match(poPeekAdmin.title, /PO-2026-0004/);
  assert.ok(poPeekAdmin.completeness);

  // Strict RBAC redaction for non-commercial viewers
  const poPeekRestricted = buildEntityPeekSummary('po', 'po-1', DATASET, false, '2026-12-30');
  assert.equal(poPeekRestricted, null);
  const quotePeekRestricted = buildEntityPeekSummary('quote', 'qt-1', DATASET, false, '2026-12-30');
  assert.equal(quotePeekRestricted, null);

  const assetPeekRestricted = buildEntityPeekSummary('asset', 'asset-blr-1', DATASET, false, '2026-12-30');
  assert.ok(assetPeekRestricted);
  assert.equal(
    assetPeekRestricted.metrics.some((m) => m.label === 'PO Spend'),
    false
  );
});

test('evaluateThreadCompleteness flags invoice variance warning when invoiced amount differs from PO gross', () => {
  const variancePo: PurchaseOrderRecord = {
    ...SAMPLE_POS[0],
    grossAmount: 888,
    invoicedGrossAmount: 960,
  };
  const status = evaluateThreadCompleteness({
    docs: [SAMPLE_DOCS[0]],
    po: variancePo,
    canViewCommercial: true,
    todayIso: '2026-12-30',
  });
  assert.equal(status.inv.state, 'warning');
  assert.equal(status.inv.varianceGbp, 72);
});
