import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ContractorContract,
  ContractorSupplier,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { sanitizeDocId } from '../storage';
import {
  aggregateContractorCalloutHistory,
  evaluateContractStatus,
  formatContractDateUk,
  getContractorContractsList,
  resolvePrimaryContractorContract,
  syncContractorWithContracts,
  validateContractorContract,
} from '../contractorContracts';

const BASE_CONTRACTOR: ContractorSupplier = {
  id: 'CON-TEST-1',
  orgId: 'tenant-alpha',
  companyName: 'Apex HVAC Services Ltd',
  tradeCategory: 'HVAC',
  accountNumber: 'ACC-HVAC-001',
  status: 'Active',
  primaryContactName: 'Sarah Jenkins',
  email: 'service@apexhvac.co.uk',
  officePhone: '020 7946 0100',
  emergencyPhone: '0800 442 9911',
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const BASE_ASSET: AssetItem = {
  id: 'AST-101',
  assetCode: 'HVAC-AHU-01',
  assetDescription: 'Main Roof Air Handling Unit 1',
  assetQuantity: 1,
  building: 'London House',
  location: 'Roof Plantroom',
  assetGroup: 'HVAC',
  assetSystem: 'Ventilation & Air Handling',
  isVirtualParent: false,
  assetStatus: 'Active',
  ppmFrequency: 'Quarterly',
  sfg20Tier: 'Statutory',
  bsriaRisk: 'High',
  assignedTo: 'Apex HVAC Services Ltd',
  nextDueDate: '2026-12-20',
  maintenanceLogs: [
    {
      id: 'LOG-PPM-1',
      completedDate: '2026-09-15',
      performedBy: 'Apex HVAC Services Ltd',
      workOrderNumber: 'PPM-2026-Q3',
      regimeName: 'Quarterly AHU Filter & Belt Service',
      notes: 'Replaced panel filters and tensioned drive belts.',
      conditionFound: 'Satisfactory',
      createdAt: '2026-09-15T11:30:00.000Z',
    },
    {
      id: 'LOG-ASSET-1',
      completedDate: '2026-10-02',
      performedBy: 'Apex HVAC Services Ltd',
      workOrderNumber: 'SRV-901',
      notes: 'Attended actuator recalibration and damper balance check.',
      conditionFound: 'Satisfactory',
      createdAt: '2026-10-02T14:00:00.000Z',
    },
    {
      id: 'LOG-DUP-CALLOUT',
      completedDate: '2026-11-10',
      performedBy: 'Apex HVAC Services Ltd',
      workOrderNumber: 'CO-2026-0042',
      notes: 'Mirrored log of breakdown callout CO-2026-0042',
      conditionFound: 'Satisfactory',
      createdAt: '2026-11-10T16:00:00.000Z',
    },
  ],
};

test('evaluateContractStatus computes Expired, Expiring Soon (30/60d), Active, Renewed, and null endDate', () => {
  const todayIso = '2026-12-28';

  const expired = evaluateContractStatus(
    {
      contractId: 'c1',
      title: 'Expired SLA',
      startDate: '2025-11-01',
      endDate: '2026-12-18',
      status: 'Active',
    },
    { todayIso, warningThresholdDays: 30 }
  );
  assert.equal(expired.computedStatus, 'Expired');
  assert.equal(expired.daysRemaining, -10);
  assert.equal(expired.daysOverdue, 10);

  const expiring30 = evaluateContractStatus(
    {
      contractId: 'c2',
      title: 'Expiring Soon SLA',
      startDate: '2026-01-01',
      endDate: '2027-01-15',
      status: 'Active',
    },
    { todayIso, warningThresholdDays: 30 }
  );
  assert.equal(expiring30.computedStatus, 'Expiring Soon');
  assert.equal(expiring30.daysRemaining, 18);

  const c45: ContractorContract = {
    contractId: 'c3',
    title: '45-Day SLA',
    startDate: '2026-02-11',
    endDate: '2027-02-11',
    status: 'Active',
  };
  assert.equal(
    evaluateContractStatus(c45, { todayIso, warningThresholdDays: 30 }).computedStatus,
    'Active'
  );
  assert.equal(
    evaluateContractStatus(c45, { todayIso, warningThresholdDays: 60 }).computedStatus,
    'Expiring Soon'
  );

  const rolling = evaluateContractStatus(
    {
      contractId: 'c4',
      title: 'Rolling Agreement',
      startDate: '2026-01-01',
      endDate: null,
      status: 'Active',
    },
    { todayIso }
  );
  assert.equal(rolling.computedStatus, 'Active');
  assert.equal(rolling.hasEndDate, false);
  assert.equal(rolling.daysRemaining, null);
  assert.equal(formatContractDateUk(null), 'No end date set');

  const renewed = evaluateContractStatus(
    {
      contractId: 'c5',
      title: 'Prior 2025 SLA',
      startDate: '2025-01-01',
      endDate: '2025-12-31',
      status: 'Renewed',
    },
    { todayIso }
  );
  assert.equal(renewed.computedStatus, 'Renewed');
});

test('getContractorContractsList synthesizes virtual legacy contract and syncContractorWithContracts syncs fields', () => {
  const legacyContractor: ContractorSupplier = {
    ...BASE_CONTRACTOR,
    contractRenewalDate: '2027-01-10',
  };
  const list = getContractorContractsList(legacyContractor, {
    todayIso: '2026-12-28',
    warningThresholdDays: 30,
  });
  assert.equal(list.length, 1);
  assert.equal(list[0].isVirtualLegacy, true);
  assert.equal(list[0].computedStatus, 'Expiring Soon');

  const synced = syncContractorWithContracts(
    legacyContractor,
    [
      {
        contractId: 'CTR-NEW',
        title: '2027 HVAC SLA',
        startDate: '2027-01-11',
        endDate: '2028-01-10',
        noticePeriodDays: 60,
        status: 'Active',
        isPrimary: true,
      },
    ],
    { todayIso: '2026-12-28' }
  );

  assert.equal(synced.contractStartDate, '2027-01-11');
  assert.equal(synced.contractEndDate, '2028-01-10');
  assert.equal(synced.contractRenewalDate, '2028-01-10');
  assert.equal(synced.contractNoticePeriodDays, 60);
  assert.equal(
    resolvePrimaryContractorContract(synced, { todayIso: '2026-12-28' })?.computedStatus,
    'Active'
  );
});

test('validateContractorContract blocks endDate < startDate and overlapping active contracts', () => {
  const existing: ContractorContract[] = [
    {
      contractId: 'CTR-2026',
      title: '2026 Maintenance SLA',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      status: 'Active',
    },
  ];

  const invalidOrder = validateContractorContract(
    {
      title: 'Invalid Range',
      startDate: '2026-06-01',
      endDate: '2026-05-01',
      status: 'Active',
    },
    []
  );
  assert.equal(invalidOrder.valid, false);
  assert.ok(invalidOrder.errors.some((e) => e.includes('cannot be earlier')));

  const overlapping = validateContractorContract(
    {
      title: 'Overlapping SLA',
      startDate: '2026-10-01',
      endDate: '2027-09-30',
      status: 'Active',
    },
    existing
  );
  assert.equal(overlapping.valid, false);
  assert.ok(overlapping.errors.some((e) => e.includes('overlap')));

  const renewal = validateContractorContract(
    {
      title: '2027 Maintenance SLA',
      startDate: '2027-01-01',
      endDate: '2027-12-31',
      status: 'Active',
    },
    existing,
    { ignoreContractIds: ['CTR-2026'] }
  );
  assert.equal(renewal.valid, true);

  const historical = validateContractorContract(
    {
      title: '2025 Historical SLA',
      startDate: '2025-01-01',
      endDate: '2026-01-15',
      status: 'Renewed',
    },
    existing
  );
  assert.equal(historical.valid, true);
});

test('aggregateContractorCalloutHistory deduplicates records and enforces tenant isolation', () => {
  const callout: CalloutRecord = {
    id: 'CALL-42',
    referenceNumber: 'CO-2026-0042',
    calloutDateTime: '2026-11-10T09:15:00.000Z',
    assignmentType: 'contractor',
    contractorId: BASE_CONTRACTOR.id,
    contractorName: BASE_CONTRACTOR.companyName,
    building: 'London House',
    location: 'Roof Plantroom',
    assetId: BASE_ASSET.id,
    assetCode: BASE_ASSET.assetCode,
    assetDescription: BASE_ASSET.assetDescription,
    defectDescription: 'Chiller compressor trip fault code E4',
    priority: 'Urgent',
    status: 'closed',
    isResolved: true,
    contractorAttended: true,
    loggedBy: 'Duty Engineer',
    updatedBy: 'Duty Engineer',
    updatedAt: '2026-11-10T15:30:00.000Z',
  };

  const inHouseCallout: CalloutRecord = {
    ...callout,
    id: 'CALL-INHOUSE',
    referenceNumber: 'IH-2026-0001',
    assignmentType: 'in_house',
    contractorName: BASE_CONTRACTOR.companyName,
  };

  const mirroredReactiveJob: ReactiveBreakdownJob = {
    id: sanitizeDocId(`callout-${callout.id}`),
    referenceNumber: 'CO-2026-0042',
    tenantId: 'tenant-alpha',
    tenantSlug: 'tenant-alpha',
    source: 'manual',
    category: 'HVAC',
    site: 'London House',
    location: 'Roof Plantroom',
    assetId: BASE_ASSET.id,
    assetCode: BASE_ASSET.assetCode,
    assetDescription: BASE_ASSET.assetDescription,
    description: 'Mirrored breakdown record',
    urgency: 'Urgent',
    status: 'completed',
    assignedEngineerName: BASE_CONTRACTOR.companyName,
    isPaused: false,
    accumulatedWorkSeconds: 3600,
    notes: [],
    createdAt: '2026-11-10T09:15:00.000Z',
    updatedAt: '2026-11-10T15:30:00.000Z',
  };

  const regime: AssetPpmRegime = {
    id: 'REG-1',
    orgId: 'tenant-alpha',
    assetId: BASE_ASSET.id,
    regimeName: 'Quarterly SFG20 AHU Service',
    frequency: 'Quarterly',
    sfg20Tier: 'Statutory',
    anchorMode: 'fixed_schedule',
    assignedTo: BASE_CONTRACTOR.companyName,
    nextDueDate: '2026-12-20',
    requiresCertificate: true,
    estimatedHours: 2,
    active: true,
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  const result = aggregateContractorCalloutHistory({
    contractor: BASE_CONTRACTOR,
    tenantId: 'tenant-alpha',
    assets: [BASE_ASSET],
    ppmRegimes: [regime],
    callouts: [callout, inHouseCallout],
    reactiveJobs: [mirroredReactiveJob],
    todayIso: '2026-12-28',
  });

  assert.equal(result.counts.breakdowns, 1);
  assert.equal(result.counts.ppms, 2);
  assert.equal(result.counts.assets, 1);
  assert.equal(result.counts.total, 4);
  assert.equal(result.counts.assetsAffected, 1);

  const otherTenant = aggregateContractorCalloutHistory({
    contractor: BASE_CONTRACTOR,
    tenantId: 'tenant-beta',
    assets: [BASE_ASSET],
    ppmRegimes: [regime],
    callouts: [callout],
    reactiveJobs: [mirroredReactiveJob],
    todayIso: '2026-12-28',
  });
  assert.equal(otherTenant.items.length, 0);
  assert.equal(otherTenant.counts.total, 0);
});
