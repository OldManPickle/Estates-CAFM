import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildComplianceMatrixRows,
  getLeftRailGroupsForActor,
  selectHeroShiftJob,
  sortReactiveTriageQueue,
} from '../uxSprintHelpers';
import { resolveRbacActor } from '../rbac';
import type { AssetItem, CompanyRecord } from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import type { FilteredMonthProjection } from '../../components/ppm/ppmScheduleTypes';

const TEST_COMPANY: CompanyRecord = {
  id: 'co-ux',
  name: 'JAM College Estates',
  code: 'JAM',
  status: 'active',
  allowEngineerSelfAssign: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  createdBy: 'Admin',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function makeAsset(id: string, building: string, tier: 'Statutory' | 'Mandatory' | 'Discretionary'): AssetItem {
  return {
    id,
    assetCode: id.toUpperCase(),
    building,
    location: 'Plant Room B1',
    assetSystem: 'Heating & Boilers',
    assetGroup: 'Boiler Bank A',
    isVirtualParent: false,
    assetQuantity: 1,
    assetDescription: `Boiler ${id}`,
    assetStatus: 'Active',
    sfg20Tier: tier,
    sfg20Code: '05-01',
    bsriaRisk: 'High',
    bsriaScore: 16,
    ppmFrequency: 'Quarterly',
    nextDueDate: '2026-10-12',
    lastCompletedDate: '2026-07-12',
    assignedTo: 'Apex Gas Ltd',
    permitRequired: 'No',
    estimatedHours: 2,
    maintenanceNotes: '',
    clocOwner: 'Estates',
  };
}

function makeJob(overrides: Partial<ReactiveBreakdownJob> = {}): ReactiveBreakdownJob {
  const now = '2026-10-15T09:00:00.000Z';
  return {
    id: overrides.id || 'j-1',
    tenantId: 'co-ux',
    tenantSlug: 'jam',
    referenceNumber: overrides.referenceNumber || 'BRK-3101',
    source: 'manual',
    site: overrides.site || 'JAM College House',
    location: overrides.location || 'Plant Room B1',
    category: overrides.category || 'HVAC',
    urgency: overrides.urgency || 'Routine',
    description: overrides.description || 'Fan belt slipping',
    status: overrides.status || 'reported',
    isPaused: overrides.isPaused ?? false,
    accumulatedWorkSeconds: 0,
    createdAt: overrides.createdAt || now,
    updatedAt: overrides.updatedAt || now,
    notes: [],
    ...overrides,
  };
}

test('Left Workspace Rail strictly enforces RBAC visibility across Admin, Engineer, and Standard User', () => {
  const admin = resolveRbacActor({
    rawRole: 'company_admin',
    isSuperAdmin: false,
    displayName: 'Admin Boss',
    company: TEST_COMPANY,
  });
  const engineer = resolveRbacActor({
    rawRole: 'engineer',
    isSuperAdmin: false,
    displayName: 'Callum Davies',
    company: TEST_COMPANY,
  });
  const standardUser = resolveRbacActor({
    rawRole: 'standard',
    isSuperAdmin: false,
    displayName: 'Sarah Occupant',
    company: TEST_COMPANY,
  });

  const adminGroups = getLeftRailGroupsForActor(admin);
  assert.deepEqual(
    adminGroups.map((g) => g.title),
    ['COMMAND', 'PLANT & COMPLIANCE', 'COMMERCIAL', 'GOVERNANCE']
  );

  const engIds = getLeftRailGroupsForActor(engineer).flatMap((g) => g.items.map((i) => i.id));
  assert.ok(engIds.includes('engineer-workspace'));
  assert.equal(engIds.includes('job-costing'), false);
  assert.equal(engIds.includes('contractors'), false);
  assert.equal(engIds.includes('users'), false);

  // Plain Standard User sees zero sidebar/rail
  assert.deepEqual(getLeftRailGroupsForActor(standardUser), []);
});

test('Split-Pane Triage Sorter puts SLA breaches, Emergencies, and Unassigned jobs at the top', () => {
  const items = [
    { id: 'done', stage: 'completed' as const, urgency: 'Emergency' as const, isUnassigned: false, isPaused: false, createdAtMs: 100 },
    { id: 'routine', stage: 'reported' as const, urgency: 'Routine' as const, isUnassigned: false, isPaused: false, createdAtMs: 100 },
    { id: 'urgent-unassigned', stage: 'reported' as const, urgency: 'Urgent' as const, isUnassigned: true, isPaused: false, createdAtMs: 200 },
    { id: 'sla-breached', stage: 'reported' as const, urgency: 'Urgent' as const, isUnassigned: true, isPaused: false, createdAtMs: 300, isSlaBreached: true },
    { id: 'emergency', stage: 'ongoing' as const, urgency: 'Emergency' as const, isUnassigned: false, isPaused: false, createdAtMs: 400 },
  ];

  const sorted = sortReactiveTriageQueue(items);
  assert.deepEqual(
    sorted.map((i) => i.id),
    ['sla-breached', 'emergency', 'urgent-unassigned', 'routine', 'done']
  );
});

test('12-Month Compliance Matrix groups by Building/Asset Group/Contractor with risk-honest overdue/due-soon states and Statutory/Exceptions filters', () => {
  const statutoryAsset = makeAsset('blr-01', 'JAM College House', 'Statutory');
  const discretionaryAsset = makeAsset('rad-02', 'London House', 'Discretionary');

  const months: FilteredMonthProjection[] = [
    {
      bucket: {
        id: '2026-10',
        year: 2026,
        month: 10,
        shortLabel: 'Oct',
        monthName: 'October',
        fullLabel: 'October 2026',
        shortYearLabel: 'Oct 2026',
        isCurrentMonth: true,
        groups: [],
        totalTasks: 2,
        uniqueAssetsCount: 2,
        completedAssetsCount: 1,
        remainingAssetsCount: 1,
        servicingCompaniesCount: 1,
        unassignedCount: 0,
        statutoryCount: 1,
        mandatoryCount: 0,
        majorAnnualCount: 0,
        overdueCount: 1,
        totalEstimatedHours: 4,
      },
      groups: [
        {
          key: 'con-apex',
          displayName: 'Apex Gas Ltd',
          kind: 'contractor',
          contractor: null,
          tradeCategory: 'Heating & Boilers',
          entries: [
            {
              asset: statutoryAsset,
              task: {
                id: 't1',
                asset_id: statutoryAsset.id,
                asset_code: statutoryAsset.assetCode,
                asset_type: statutoryAsset.assetSystem,
                asset_description: statutoryAsset.assetDescription,
                group_category: 'Heating',
                task_frequency: 'Quarterly',
                scheduled_month: 10,
                scheduled_week_num: 41,
                target_date: '2026-10-10',
                building: statutoryAsset.building,
                location: statutoryAsset.location,
                sfg20_tier: 'Statutory',
                bsria_risk: 'High',
                regime_name: 'CP12 Gas Safety',
              },
              isOverdue: true,
              isCompletedForMonth: false,
              assignedLabel: 'Apex Gas Ltd',
            },
            {
              asset: discretionaryAsset,
              task: {
                id: 't2',
                asset_id: discretionaryAsset.id,
                asset_code: discretionaryAsset.assetCode,
                asset_type: discretionaryAsset.assetSystem,
                asset_description: discretionaryAsset.assetDescription,
                group_category: 'Heating',
                task_frequency: 'Annual',
                scheduled_month: 10,
                scheduled_week_num: 43,
                target_date: '2026-10-25',
                building: discretionaryAsset.building,
                location: discretionaryAsset.location,
                sfg20_tier: 'Discretionary',
                bsria_risk: 'Low',
                regime_name: 'Visual Radiator Check',
              },
              isOverdue: false,
              isCompletedForMonth: true,
              assignedLabel: 'Apex Gas Ltd',
            },
          ],
          uniqueAssetCount: 2,
          completedAssetCount: 1,
          remainingAssetCount: 1,
          isGroupComplete: false,
          taskCount: 2,
          statutoryCount: 1,
          mandatoryCount: 0,
          discretionaryCount: 1,
          majorAnnualCount: 0,
          overdueCount: 1,
          totalEstimatedHours: 4,
          buildings: ['JAM College House', 'London House'],
        },
      ],
      taskCount: 2,
      uniqueAssetsCount: 2,
      completedAssetsCount: 1,
      remainingAssetsCount: 1,
      servicingCompaniesCount: 1,
      unassignedCount: 0,
      statutoryCount: 1,
      mandatoryCount: 0,
      discretionaryCount: 1,
      majorAnnualCount: 0,
      overdueCount: 1,
      atRiskCount: 0,
      statutoryBreachCount: 1,
      totalEstimatedHours: 4,
    },
  ];

  const byBuilding = buildComplianceMatrixRows(months, {
    groupBy: 'building',
    todayIso: '2026-10-15',
  });
  assert.equal(byBuilding.rows.length, 2);
  assert.equal(byBuilding.rows[0].label, 'JAM College House');
  assert.equal(byBuilding.rows[0].cellsByMonth.get('2026-10')?.state, 'overdue');
  assert.equal(byBuilding.rows[1].cellsByMonth.get('2026-10')?.state, 'completed');
  assert.equal(byBuilding.overdueStatutoryCount, 1);

  const exceptionsOnly = buildComplianceMatrixRows(months, {
    groupBy: 'building',
    statutoryOnly: true,
    exceptionsOnly: true,
    todayIso: '2026-10-15',
  });
  assert.equal(exceptionsOnly.rows.length, 1);
  assert.equal(exceptionsOnly.rows[0].label, 'JAM College House');
});

test('selectHeroShiftJob elevates live running timer job first, supports pinned hero focus, and lists remaining jobs in Later Today', () => {
  const engineer = resolveRbacActor({
    rawRole: 'engineer',
    isSuperAdmin: false,
    displayName: 'Callum Davies',
    company: TEST_COMPANY,
    member: {
      id: 'eng-callum',
      name: 'Callum Davies',
      username: 'callum',
      role: 'engineer',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  });

  const routineJob = makeJob({
    id: 'j-routine',
    assignedEngineerId: 'eng-callum',
    assignedEngineerName: 'Callum Davies',
    status: 'reported',
    urgency: 'Routine',
  });
  const activeTimerJob = makeJob({
    id: 'j-running',
    assignedEngineerId: 'eng-callum',
    assignedEngineerName: 'Callum Davies',
    status: 'ongoing',
    isPaused: false,
    urgency: 'Urgent',
  });
  const urgentQueued = makeJob({
    id: 'j-urgent',
    assignedEngineerId: 'eng-callum',
    assignedEngineerName: 'Callum Davies',
    status: 'reported',
    urgency: 'Emergency',
  });

  const result = selectHeroShiftJob([routineJob, activeTimerJob, urgentQueued], engineer);
  assert.equal(result.heroJob?.id, 'j-running');
  assert.deepEqual(
    result.laterJobs.map((j) => j.id),
    ['j-urgent', 'j-routine']
  );

  // Tapping a Later Today row pins it as the hero job cleanly
  const pinnedResult = selectHeroShiftJob(
    [routineJob, activeTimerJob, urgentQueued],
    engineer,
    'j-routine'
  );
  assert.equal(pinnedResult.heroJob?.id, 'j-routine');
  assert.equal(pinnedResult.laterJobs.length, 2);
});
