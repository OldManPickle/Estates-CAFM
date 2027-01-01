import test from 'node:test';
import assert from 'node:assert/strict';
import type { AssetItem, AssetPpmRegime, ContractorSupplier, ManagedTeamMember } from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  SAMPLE_BESA_SFG20_CSV,
  SFG20_FOUR_COLOUR_TIERS,
  buildSfg20ClosedLoopTracks,
  buildSfg20GovernanceSummary,
  buildSfg20LabourForecast,
  checkRegimeCompetencyMatch,
  diffBesaImportAgainstRegimes,
  evaluateSfg20ToleranceStatus,
  inferSfg20SkillSet,
  parseBesaSfg20Csv,
} from '../sfg20ComplianceEngine';

const REF_DATE = new Date('2027-01-15T10:00:00Z');

const boilerAsset: AssetItem = {
  id: 'ast-boil-1',
  orgId: 'org-1',
  assetCode: 'GC-LH-BOIL-01',
  assetDescription: 'Main Commercial Gas Boiler 01',
  assetSystem: 'Heating & Hot Water',
  assetStatus: 'Active',
  assetGroup: 'Physical Asset',
  isVirtualParent: false,
  assetQuantity: 1,
  building: 'London House',
  location: 'Plant Room',
  bsriaRisk: 'Critical',
  sfg20Tier: 'Statutory',
  sfg20Code: 'COMB',
  ppmFrequency: 'Annual',
  nextDueDate: '2027-01-10',
  assignedTo: 'Thames Gas Services',
};

const ahuAsset: AssetItem = {
  id: 'ast-ahu-1',
  orgId: 'org-1',
  assetCode: 'GC-LH-AHU-01',
  assetDescription: 'Roof Air Handling Unit 01',
  assetSystem: 'HVAC & Ventilation',
  assetStatus: 'Active',
  assetGroup: 'Physical Asset',
  isVirtualParent: false,
  assetQuantity: 1,
  building: 'London House',
  location: 'Roof',
  bsriaRisk: 'Medium',
  sfg20Tier: 'Optimal',
  sfg20Code: 'ACON',
  ppmFrequency: 'Quarterly',
  nextDueDate: '2027-03-01',
  assignedTo: 'In-House Estates Team',
};

const gasRegime: AssetPpmRegime = {
  id: 'reg-gas-1',
  orgId: 'org-1',
  assetId: 'ast-boil-1',
  regimeName: 'Commercial Gas Boiler Annual CP15 Safety Service',
  sfg20ScheduleCode: '05-01',
  sfg20Tier: 'Statutory',
  sfg20SkillSet: 'Gas Safe',
  frequency: 'Annual',
  anchorMode: 'fixed_schedule',
  nextDueDate: '2027-01-10', // 5d past due -> Within ±30d SFG20 Tolerance!
  assignedTo: 'Thames Gas Services',
  contractorId: 'con-gas',
  requiresCertificate: true,
  estimatedHours: 3,
  active: true,
  updatedAt: '2027-01-01T00:00:00Z',
};

const tailoredAhuRegime: AssetPpmRegime = {
  id: 'reg-ahu-1',
  orgId: 'org-1',
  assetId: 'ast-ahu-1',
  regimeName: 'Air Handling Unit Filter & Belt Inspection',
  sfg20ScheduleCode: '08-01',
  sfg20Tier: 'Optimal',
  sfg20SkillSet: 'F-Gas / HVAC',
  frequency: 'Semi-Annual',
  baselineFrequency: 'Quarterly',
  tailoredReason: 'Low run-hours on lecture theatre wing, BMS vibration monitored',
  riskAssessmentRef: 'RA-HVAC-2027-04',
  tailoredApprovedBy: 'Estates Director',
  tailoredApprovedAt: '2027-01-02',
  tailoredReviewDate: '2028-01-02',
  anchorMode: 'fixed_schedule',
  nextDueDate: '2027-04-01',
  assignedTo: 'In-House Estates Team',
  requiresCertificate: false,
  estimatedHours: 2,
  active: true,
  updatedAt: '2027-01-02T00:00:00Z',
};

const gasContractor: ContractorSupplier = {
  id: 'con-gas',
  companyName: 'Thames Gas Services',
  tradeCategory: 'HVAC & Mechanical',
  accountNumber: 'ACC-01',
  primaryContactName: 'Sam',
  email: 'sam@thamesgas.co.uk',
  officePhone: '020 7946 0000',
  emergencyPhone: '020 7946 0999',
  status: 'Active',
};

test('SFG20 4-colour model and tolerance windows classify On Time, Within Tolerance, Breached, and Remedial Open', () => {
  assert.equal(SFG20_FOUR_COLOUR_TIERS.length, 4);
  assert.deepEqual(
    SFG20_FOUR_COLOUR_TIERS.map((t) => t.tier),
    ['Statutory', 'Mandatory', 'Optimal', 'Discretionary']
  );

  // Monthly ±7d tolerance: 5 days overdue -> within_tolerance; 10 days overdue -> breached
  const within = evaluateSfg20ToleranceStatus({
    nextDueDate: '2027-01-10',
    frequency: 'Monthly',
    referenceDate: REF_DATE,
  });
  assert.equal(within.status, 'within_tolerance');
  assert.equal(within.daysOverdue, 5);

  const breached = evaluateSfg20ToleranceStatus({
    nextDueDate: '2027-01-01',
    frequency: 'Monthly',
    referenceDate: REF_DATE,
  });
  assert.equal(breached.status, 'breached');

  const remedial = evaluateSfg20ToleranceStatus({
    nextDueDate: '2027-02-01',
    frequency: 'Monthly',
    closedLoopStatus: 'remedial_open',
    referenceDate: REF_DATE,
  });
  assert.equal(remedial.status, 'remedial_open');
});

test('SFG20 skill-set inference and competency matcher detect qualified contractors vs mismatched in-house assignments', () => {
  assert.equal(inferSfg20SkillSet(gasRegime, boilerAsset), 'Gas Safe');

  const matched = checkRegimeCompetencyMatch(gasRegime, boilerAsset, [gasContractor]);
  assert.equal(matched.isMatched, true);
  assert.equal(matched.assignedType, 'contractor');

  const mismatchedInHouse = checkRegimeCompetencyMatch(
    { ...gasRegime, assignedTo: 'Alex Caretaker', contractorId: undefined },
    boilerAsset,
    [gasContractor],
    [
      {
        id: 'u1',
        username: 'alex',
        name: 'Alex Caretaker',
        role: 'engineer',
        tradeTags: ['General'],
        createdAt: '2027-01-01T00:00:00Z',
        updatedAt: '2027-01-01T00:00:00Z',
      },
    ]
  );
  assert.equal(mismatchedInHouse.isMatched, false);
  assert.ok(mismatchedInHouse.warningMessage?.includes('Gas Safe'));
});

test('BESA SFG20 CSV importer parses schedules and diffs frequency/hours changes against active regimes', () => {
  const imported = parseBesaSfg20Csv(SAMPLE_BESA_SFG20_CSV);
  assert.equal(imported.length, 6);
  assert.equal(imported[0].scheduleCode, '55-01');
  assert.equal(imported[0].tier, 'Statutory');

  const diffs = diffBesaImportAgainstRegimes(
    imported,
    [gasRegime, tailoredAhuRegime],
    [boilerAsset, ahuAsset]
  );
  assert.equal(diffs.length, 2);
  const ahuDiff = diffs.find((d) => d.regime.id === 'reg-ahu-1');
  assert.ok(ahuDiff);
  assert.equal(ahuDiff.frequencyChanged, true);
  assert.ok(ahuDiff.changes.some((c) => c.includes('Semi-Annual → Quarterly')));
});

test('SFG20 governance summary, 12-month labour forecast, and closed-loop remedial tracks compute accurately', () => {
  const openRemedial: ReactiveBreakdownJob = {
    id: 'brk-l8-1',
    referenceNumber: 'BRK-4012',
    tenantId: 'org-1',
    tenantSlug: 'demo',
    source: 'manual',
    site: 'London House',
    location: 'Plant Room',
    assetId: 'ast-boil-1',
    category: 'HVAC',
    urgency: 'Urgent',
    description: 'PPM failed combustion flue reading — remedial gas valve replacement',
    status: 'ongoing',
    isPaused: false,
    accumulatedWorkSeconds: 0,
    notes: [],
    createdAt: '2027-01-12T08:00:00Z',
    updatedAt: '2027-01-12T08:00:00Z',
  };

  const gov = buildSfg20GovernanceSummary({
    assets: [boilerAsset, ahuAsset],
    ppmRegimes: [
      { ...gasRegime, closedLoopStatus: 'remedial_open', remedialJobId: 'brk-l8-1' },
      tailoredAhuRegime,
    ],
    contractors: [gasContractor],
    reactiveJobs: [openRemedial],
    referenceDate: REF_DATE,
  });

  assert.equal(gov.rows.length, 2);
  assert.equal(gov.tailoredCount, 1);
  assert.equal(gov.toleranceCounts.remedialOpen, 1);
  assert.equal(gov.toleranceCounts.onTime, 1);

  const forecast = buildSfg20LabourForecast(gov.rows, 2027);
  assert.equal(forecast.monthly.length, 12);
  // Gas regime: Annual 3h (contractor); AHU tailored Semi-Annual 2h * 2 = 4h (in-house)
  assert.equal(forecast.totalContractorHours, 3);
  assert.equal(forecast.totalInHouseHours, 4);
  assert.equal(forecast.totalAnnualHours, 7);

  const tracks = buildSfg20ClosedLoopTracks({
    assets: [boilerAsset, ahuAsset],
    ppmRegimes: [{ ...gasRegime, closedLoopStatus: 'remedial_open', remedialJobId: 'brk-l8-1' }],
    reactiveJobs: [openRemedial],
    documents: [],
  });
  assert.equal(tracks.length, 1);
  assert.equal(tracks[0].status, 'remedial_open');
  assert.equal(tracks[0].remedialJob?.referenceNumber, 'BRK-4012');
});
