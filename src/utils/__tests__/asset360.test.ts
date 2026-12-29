import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAsset360Data,
  resolveAssetGroups,
  resolveGroupForAsset,
} from '../asset360';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  ContractorSupplier,
  PurchaseOrderRecord,
  SessionChangeLogEntry,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';

const TENANT_A = 'company-alpha';
const TENANT_B = 'company-beta';

function makeAsset(overrides: Partial<AssetItem>): AssetItem {
  return {
    id: 'AST-1',
    assetCode: 'GC-LH-BOIL-01',
    assetDescription: 'Modular Boiler 01',
    building: 'London House',
    location: 'Basement Plant Room',
    assetSystem: 'HVAC & Heating',
    assetStatus: 'Active',
    assetGroup: 'Physical Asset',
    isVirtualParent: false,
    assetQuantity: 1,
    sfg20Tier: 'Statutory',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Annual',
    nextDueDate: '2026-09-20',
    orgId: TENANT_A,
    ...overrides,
  };
}

test('resolveAssetGroups handles explicit parent groups, empty groups, single-item groups, and tenant isolation', () => {
  const assets: AssetItem[] = [
    makeAsset({
      id: 'PAR-BOIL',
      assetCode: 'GC-PAR-BOIL',
      assetDescription: 'London House Boiler Bank',
      assetGroup: 'Parent Asset',
      isVirtualParent: true,
    }),
    makeAsset({
      id: 'PAR-EMPTY',
      assetCode: 'GC-PAR-EMPTY',
      assetDescription: 'Empty Riser Bank',
      assetGroup: 'Parent Asset',
      isVirtualParent: true,
    }),
    makeAsset({
      id: 'PAR-SINGLE',
      assetCode: 'GC-PAR-SINGLE',
      assetDescription: 'Single AHU Plant',
      assetGroup: 'Parent Asset',
      isVirtualParent: true,
    }),
    makeAsset({ id: 'BOIL-1', assetCode: 'GC-B1', parentGroupId: 'PAR-BOIL' }),
    makeAsset({ id: 'BOIL-2', assetCode: 'GC-B2', parentGroupId: 'PAR-BOIL' }),
    makeAsset({ id: 'AHU-1', assetCode: 'GC-AHU1', parentGroupId: 'PAR-SINGLE' }),
    // Foreign tenant asset attempting to attach to PAR-BOIL
    makeAsset({
      id: 'FOREIGN-1',
      assetCode: 'EXT-B1',
      parentGroupId: 'PAR-BOIL',
      orgId: TENANT_B,
    }),
  ];

  const groups = resolveAssetGroups(assets, TENANT_A);
  assert.equal(groups.length, 3);

  const boilerGroup = groups.find((g) => g.id === 'PAR-BOIL')!;
  assert.equal(boilerGroup.memberAssets.length, 2);
  assert.ok(!boilerGroup.memberAssets.some((m) => m.id === 'FOREIGN-1'));

  const emptyGroup = groups.find((g) => g.id === 'PAR-EMPTY')!;
  assert.equal(emptyGroup.memberAssets.length, 0);

  const singleGroup = groups.find((g) => g.id === 'PAR-SINGLE')!;
  assert.equal(singleGroup.memberAssets.length, 1);

  assert.equal(resolveGroupForAsset(assets[3], groups)?.id, 'PAR-BOIL');
});

test('buildAsset360Data aggregates additive metrics while surfacing worst-case risks honestly', () => {
  const refDate = new Date('2026-06-15T12:00:00Z');

  const parentGroupAsset = makeAsset({
    id: 'PAR-HVAC',
    assetCode: 'GC-PAR-HVAC',
    assetDescription: 'London House Boiler & AHU Bank',
    assetGroup: 'Parent Asset',
    isVirtualParent: true,
  });

  // Boiler 1: newer, compliant, on-track
  const boil1 = makeAsset({
    id: 'BOIL-1',
    assetCode: 'GC-LH-BOIL-01',
    assetDescription: 'Boiler 01',
    parentGroupId: 'PAR-HVAC',
    installDate: '2022-01-01',
    expectedLifeYears: 15,
    warrantyExpiry: '2027-01-01',
    sfg20Tier: 'Statutory',
    nextDueDate: '2026-09-20',
    maintenanceLogs: [
      {
        id: 'log-1',
        completedDate: '2026-03-10',
        notes: 'Annual combustion check passed',
        performedBy: 'Premier Gas Ltd',
        regimeId: 'REG-1',
        regimeName: 'Annual CP15 Gas Service',
      },
    ],
  });

  // Boiler 2: older (near end-of-life at 92%), overdue statutory PPM!
  const boil2 = makeAsset({
    id: 'BOIL-2',
    assetCode: 'GC-LH-BOIL-02',
    assetDescription: 'Boiler 02',
    parentGroupId: 'PAR-HVAC',
    installDate: '2012-06-15',
    expectedLifeYears: 15,
    warrantyExpiry: '2017-06-15',
    midLifeOverhaulDate: '2020-01-10',
    sfg20Tier: 'Statutory',
    nextDueDate: '2026-05-01', // 45 days overdue!
  });

  // Discretionary AHU unit: compliant
  const ahu1 = makeAsset({
    id: 'AHU-1',
    assetCode: 'GC-LH-AHU-01',
    assetDescription: 'AHU 01',
    parentGroupId: 'PAR-HVAC',
    installDate: '2020-06-15',
    expectedLifeYears: 15,
    sfg20Tier: 'Discretionary',
    nextDueDate: '2026-08-01',
  });

  const assets = [parentGroupAsset, boil1, boil2, ahu1];
  const groups = resolveAssetGroups(assets, TENANT_A);
  const hvacGroup = groups.find((g) => g.id === 'PAR-HVAC')!;

  const ppmRegimes: AssetPpmRegime[] = [
    {
      id: 'REG-1',
      orgId: TENANT_A,
      assetId: 'BOIL-1',
      regimeName: 'Annual CP15 Gas Service',
      sfg20Tier: 'Statutory',
      frequency: 'Annual',
      anchorMode: 'fixed_schedule',
      nextDueDate: '2026-09-20',
      assignedTo: 'Premier Gas Ltd',
      requiresCertificate: true,
      estimatedHours: 4,
      active: true,
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'REG-2',
      orgId: TENANT_A,
      assetId: 'BOIL-2',
      regimeName: 'Annual CP15 Gas Service',
      sfg20Tier: 'Statutory',
      frequency: 'Annual',
      anchorMode: 'fixed_schedule',
      nextDueDate: '2026-05-01', // 45 days overdue
      assignedTo: 'Premier Gas Ltd',
      requiresCertificate: true,
      estimatedHours: 4,
      active: true,
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  const contractors: ContractorSupplier[] = [
    {
      id: 'CON-1',
      orgId: TENANT_A,
      companyName: 'Premier Gas Ltd',
      tradeCategory: 'HVAC',
      accountNumber: 'PG-001',
      status: 'Active',
      primaryContactName: 'Alex Smith',
      email: 'alex@premiergas.test',
      officePhone: '020 7946 0001',
      emergencyPhone: '020 7946 0099',
    },
  ];

  const callouts: CalloutRecord[] = [
    {
      id: 'CAL-1',
      orgId: TENANT_A,
      referenceNumber: 'CAL-2026-0101',
      calloutDateTime: '2026-06-01T09:00:00Z',
      contractorId: 'CON-1',
      contractorName: 'Premier Gas Ltd',
      assetId: 'BOIL-2',
      assetCode: 'GC-LH-BOIL-02',
      assetDescription: 'Boiler 02',
      building: 'London House',
      defectDescription: 'Burner lockout fault F22',
      priority: 'Urgent',
      contractorAttended: true,
      isResolved: false,
      status: 'ongoing',
      loggedBy: 'Estates Lead',
      updatedAt: '2026-06-02T10:00:00Z',
      updatedBy: 'Estates Lead',
    },
    // Mirrored callout that should be deduplicated against BRK-1
    {
      id: 'CAL-MIRROR',
      orgId: TENANT_A,
      referenceNumber: 'BRK-2026-0050',
      calloutDateTime: '2026-05-15T10:00:00Z',
      contractorId: 'CON-1',
      contractorName: 'Premier Gas Ltd',
      assetId: 'BOIL-1',
      assetCode: 'GC-LH-BOIL-01',
      assetDescription: 'Boiler 01',
      building: 'London House',
      defectDescription: 'Pressure drop check',
      priority: 'Routine',
      contractorAttended: true,
      isResolved: true,
      status: 'closed',
      loggedBy: 'Estates Lead',
      updatedAt: '2026-05-16T10:00:00Z',
      updatedBy: 'Estates Lead',
    },
  ];

  const reactiveJobs: ReactiveBreakdownJob[] = [
    {
      id: 'BRK-1',
      tenantId: TENANT_A,
      tenantSlug: 'company-alpha',
      source: 'manual',
      referenceNumber: 'BRK-2026-0050',
      assetId: 'BOIL-1',
      assetCode: 'GC-LH-BOIL-01',
      assetDescription: 'Boiler 01',
      site: 'London House',
      location: 'Basement',
      category: 'HVAC',
      urgency: 'Routine',
      description: 'Pressure drop check',
      status: 'completed',
      reporterName: 'Duty Engineer',
      escalatedCalloutId: 'CAL-MIRROR',
      accumulatedWorkSeconds: 3600,
      isPaused: false,
      notes: [],
      createdAt: '2026-05-15T09:30:00Z',
      updatedAt: '2026-05-16T10:00:00Z',
    },
  ];

  const purchaseOrders: PurchaseOrderRecord[] = [
    {
      id: 'PO-1',
      orgId: TENANT_A,
      poNumber: 'PO-2026-0010',
      title: 'Annual Gas PPM Visit',
      status: 'paid',
      sourceType: 'ppm',
      assetId: 'BOIL-1',
      assetCode: 'GC-LH-BOIL-01',
      contractorId: 'CON-1',
      contractorName: 'Premier Gas Ltd',
      lineItems: [
        { id: 'l1', description: 'Statutory Service Labour', category: 'labour', quantity: 1, unitCost: 500, vatRate: 20 },
      ],
      netAmount: 500,
      vatAmount: 100,
      grossAmount: 600,
      requestedBy: 'Admin',
      requestedAt: '2026-03-01T10:00:00Z',
      updatedAt: '2026-03-05T10:00:00Z',
    },
    {
      id: 'PO-2',
      orgId: TENANT_A,
      poNumber: 'PO-2026-0022',
      title: 'Burner PCB & Reactive Repair',
      status: 'issued',
      sourceType: 'callout',
      assetId: 'BOIL-2',
      assetCode: 'GC-LH-BOIL-02',
      calloutId: 'CAL-1',
      contractorId: 'CON-1',
      contractorName: 'Premier Gas Ltd',
      lineItems: [
        { id: 'l2', description: 'Replacement Ignition PCB', category: 'parts', quantity: 1, unitCost: 750, vatRate: 20 },
        { id: 'l3', description: 'Emergency Callout Labour', category: 'callout_fee', quantity: 1, unitCost: 250, vatRate: 20 },
      ],
      netAmount: 1000,
      vatAmount: 200,
      grossAmount: 1200,
      requestedBy: 'Admin',
      requestedAt: '2026-06-02T11:00:00Z',
      updatedAt: '2026-06-02T11:00:00Z',
    },
    // Foreign tenant PO must be ignored
    {
      id: 'PO-FOREIGN',
      orgId: TENANT_B,
      poNumber: 'PO-EXT-99',
      title: 'Other Tenant Spend',
      status: 'paid',
      sourceType: 'ppm',
      assetId: 'BOIL-1',
      contractorName: 'External Co',
      lineItems: [],
      netAmount: 9000,
      vatAmount: 1800,
      grossAmount: 10800,
      requestedBy: 'Other',
      requestedAt: '2026-06-01T00:00:00Z',
      updatedAt: '2026-06-01T00:00:00Z',
    },
  ];

  const documents: ComplianceDocument[] = [
    {
      id: 'DOC-EXP',
      orgId: TENANT_A,
      entityType: 'asset',
      entityId: 'BOIL-2',
      assetId: 'BOIL-2',
      assetCode: 'GC-LH-BOIL-02',
      category: 'statutory_certificate',
      title: 'CP15 Gas Safety Certificate (Boiler 02)',
      expiryDate: '2026-05-15', // Expired 31d ago
      storagePath: 'tenants/company-alpha/asset/BOIL-2/doc.pdf',
      downloadUrl: 'https://example.com/cp15-b2.pdf',
      fileName: 'cp15-b2.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 120000,
      uploadedBy: 'Admin',
      uploadedAt: '2025-05-15T10:00:00Z',
    },
    {
      id: 'DOC-OK',
      orgId: TENANT_A,
      entityType: 'asset',
      entityId: 'BOIL-1',
      assetId: 'BOIL-1',
      assetCode: 'GC-LH-BOIL-01',
      category: 'om_manual',
      title: 'Hamworthy ModuMax O&M Manual',
      storagePath: 'tenants/company-alpha/asset/BOIL-1/om.pdf',
      downloadUrl: 'https://example.com/om.pdf',
      fileName: 'om.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 420000,
      verifiedAt: '2026-02-10T10:00:00Z',
      verifiedBy: 'Compliance Lead',
      uploadedBy: 'Admin',
      uploadedAt: '2025-01-10T10:00:00Z',
    },
  ];

  const changeLogs: SessionChangeLogEntry[] = [
    {
      id: 'CL-1',
      orgId: TENANT_A,
      timestamp: '2026-06-10 14:00:00',
      isoTimestamp: '2026-06-10T14:00:00Z',
      action: 'update',
      title: 'Updated GC-LH-BOIL-02 maintenance notes',
      details: 'Flagged burner lockout for follow-up',
      assetCode: 'GC-LH-BOIL-02',
      userName: 'Estates Lead',
    },
  ];

  const data = buildAsset360Data({
    mode: 'group',
    activeGroup: hvacGroup,
    dataset: {
      assets,
      contractors,
      ppmRegimes,
      callouts,
      reactiveJobs,
      purchaseOrders,
    },
    documents,
    changeLogs,
    tenantId: TENANT_A,
    referenceDate: refDate,
  });

  // 1. Lifecycle surfaces oldest worst-case unit (BOIL-2 at 93%), never averaged down!
  assert.equal(data.lifecycle.hasData, true);
  assert.equal(data.lifecycle.worstCaseAsset?.assetId, 'BOIL-2');
  assert.ok(data.lifecycle.rawElapsedPct >= 90);
  assert.equal(data.lifecycle.isNearEndOfLife, true);
  assert.ok(data.lifecycle.midLifeMarkerPct !== null);

  // 2. PPM Compliance separates Statutory/Mandatory (1/2 = 50%) vs Discretionary (1/1 = 100%)
  assert.equal(data.ppmCompliance.statutoryMandatory.total, 2);
  assert.equal(data.ppmCompliance.statutoryMandatory.overdue, 1);
  assert.equal(data.ppmCompliance.statutoryMandatory.completionRatePct, 50);
  assert.equal(data.ppmCompliance.optimalDiscretionary.total, 1);
  assert.equal(data.ppmCompliance.optimalDiscretionary.completionRatePct, 100);
  assert.equal(data.ppmCompliance.oldestOverdueTask?.assetId, 'BOIL-2');
  assert.equal(data.ppmCompliance.oldestOverdueTask?.daysOverdue, 45);

  // 3. Reactives & Call-Outs deduplicated (1 reactive + 1 non-mirrored callout = 2), 1 open urgent remedial
  assert.equal(data.reactives.totalCount, 2);
  assert.equal(data.reactives.openRemedialsCount, 1);
  assert.equal(data.reactives.criticalOpenCount, 1);
  assert.equal(data.reactives.lastContractorCallout?.referenceNumber, 'CAL-2026-0101');

  // 4. Costing sums additive spend (600 + 1200 = 1800, excluding TENANT_B's 10800) & allocates buckets
  assert.equal(data.costing.lifetimeSpendGross, 1800);
  assert.equal(data.costing.ytdSpendGross, 1800);
  assert.equal(data.costing.allocation.ppmMaintenance.amount, 600);
  assert.equal(data.costing.allocation.reactiveRepairs.amount, 300);
  assert.equal(data.costing.allocation.sparesAndParts.amount, 900);
  assert.equal(
    data.costing.allocation.ppmMaintenance.pct +
      data.costing.allocation.reactiveRepairs.pct +
      data.costing.allocation.sparesAndParts.pct,
    100
  );

  // 5. Vault sorts expired cert first & surfaces soonestExpiringDoc
  assert.equal(data.vault.totalCount, 2);
  assert.equal(data.vault.expiredCount, 1);
  assert.equal(data.vault.verifiedCount, 1);
  assert.equal(data.vault.soonestExpiringDoc?.doc.id, 'DOC-EXP');
  assert.equal(data.vault.items[0].doc.id, 'DOC-EXP');

  // 6. Sub-asset risk indicators mark BOIL-2 critical and BOIL-1 clean
  assert.equal(data.subAssetRisks['BOIL-2'].riskLevel, 'critical');
  assert.equal(data.subAssetRisks['BOIL-1'].riskLevel, 'none');

  // 7. Unified timeline blends all 5 categories newest-first
  assert.equal(data.timelineCounts.ppm, 1);
  assert.equal(data.timelineCounts.reactive, 1);
  assert.equal(data.timelineCounts.callout, 1);
  assert.equal(data.timelineCounts.po, 2);
  assert.equal(data.timelineCounts.modification, 1);
  assert.equal(data.timelineCounts.all, 6);
  assert.ok(data.timeline[0].sortTime >= data.timeline[data.timeline.length - 1].sortTime);
});

test('buildAsset360Data handles empty groups and single-item groups cleanly without NaN', () => {
  const emptyParent = makeAsset({
    id: 'PAR-EMPTY',
    assetCode: 'GC-PAR-EMPTY',
    assetDescription: 'Empty Risers Group',
    isVirtualParent: true,
    assetGroup: 'Parent Asset',
  });
  const groups = resolveAssetGroups([emptyParent], TENANT_A);
  const emptyGroup = groups[0];

  const emptyData = buildAsset360Data({
    mode: 'group',
    activeGroup: emptyGroup,
    dataset: {
      assets: [emptyParent],
      contractors: [],
      ppmRegimes: [],
      callouts: [],
      reactiveJobs: [],
      purchaseOrders: [],
    },
    documents: [],
    changeLogs: [],
    tenantId: TENANT_A,
  });

  assert.equal(emptyData.isEmptyGroup, true);
  assert.equal(emptyData.lifecycle.hasData, false);
  assert.equal(emptyData.ppmCompliance.overallCompletionRatePct, null);
  assert.equal(emptyData.costing.lifetimeSpendGross, 0);
  assert.equal(emptyData.costing.allocation.ppmMaintenance.pct, 0);
  assert.equal(emptyData.timeline.length, 0);
});
