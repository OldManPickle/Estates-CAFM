import test from 'node:test';
import assert from 'node:assert/strict';
import type { AssetItem, AssetPpmRegime, ContractorSupplier } from '../../types';
import {
  SYSTEM_SFG20_CHECKLIST_TEMPLATES,
  getChecklistTemplateById,
  suggestDefaultRegimesForAsset,
} from '../../data/sfg20ChecklistTemplates';
import {
  buildChecklistFailureSummary,
  evaluateChecklistResponses,
  syncAssetSummaryFromRegimes,
} from '../ppmRegimeService';
import { generateAnnualPpmSchedule } from '../../utils/ppmScheduler';
import { buildRolling12MonthPpmSchedule } from '../../utils/monthlyPpmSchedule';
import {
  applyPpmCompletionToAsset,
  applyPpmCompletionToRegime,
  getAssetPpmCompletionForMonth,
  type CompletePpmPayload,
} from '../../utils/ppmCompletion';

function makeAsset(overrides: Partial<AssetItem> = {}): AssetItem {
  return {
    id: 'asset-fire-01',
    assetCode: 'FIR-001',
    building: 'London House',
    location: 'Main Reception',
    assetSystem: 'Fire Detection & Alarm',
    assetDescription: 'Addressable Fire Alarm Control Panel',
    assetGroup: 'Physical Asset',
    isVirtualParent: false,
    assetQuantity: 1,
    sfg20Code: '12-01',
    sfg20Tier: 'Statutory',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Semi-Annual',
    nextDueDate: '2026-06-15',
    lastCompletedDate: '2025-12-15',
    assignedTo: 'FireSafe BAFE Ltd',
    assetStatus: 'Active',
    estimatedHours: 2,
    maintenanceLogs: [],
    ...overrides,
  };
}

function makeContractor(overrides: Partial<ContractorSupplier> = {}): ContractorSupplier {
  return {
    id: 'con-firesafe',
    companyName: 'FireSafe BAFE Ltd',
    tradeCategory: 'Fire & Security',
    accountNumber: 'ACC-FIRE-01',
    status: 'Active',
    primaryContactName: 'Alex Carter',
    officePhone: '020 7946 0100',
    emergencyPhone: '020 7946 0999',
    email: 'service@firesafe.co.uk',
    ...overrides,
  };
}

function makeRegime(overrides: Partial<AssetPpmRegime> = {}): AssetPpmRegime {
  return {
    id: 'reg-default',
    orgId: 'goodenough',
    assetId: 'asset-fire-01',
    regimeName: 'Weekly Call Point Test (BS 5839)',
    sfg20ScheduleCode: '12-01',
    sfg20Tier: 'Statutory',
    frequency: 'Weekly',
    anchorMode: 'from_completion',
    nextDueDate: '2026-06-05',
    assignedTo: 'In-House Estates Team',
    checklistTemplateId: 'sfg20-fire-weekly-mcp',
    requiresCertificate: false,
    estimatedHours: 0.25,
    active: true,
    updatedAt: '2026-06-01T09:00:00.000Z',
    ...overrides,
  };
}

test('generateAnnualPpmSchedule emits concurrent regimes and falls back for legacy assets', () => {
  const fireAsset = makeAsset();
  const legacyAsset = makeAsset({
    id: 'asset-ahu-legacy',
    assetCode: 'AHU-009',
    assetSystem: 'HVAC & Ventilation',
    assetDescription: 'Roof Air Handling Unit 1',
    ppmFrequency: 'Quarterly',
    nextDueDate: '2026-04-10',
  });

  const regimes: AssetPpmRegime[] = [
    makeRegime({
      id: 'reg-fire-weekly',
      assetId: fireAsset.id,
      regimeName: 'Weekly Call Point Test (BS 5839)',
      frequency: 'Weekly',
      nextDueDate: '2026-06-05',
      assignedTo: 'In-House Estates Team',
      checklistTemplateId: 'sfg20-fire-weekly-mcp',
      requiresCertificate: false,
      active: true,
    }),
    makeRegime({
      id: 'reg-fire-6m',
      assetId: fireAsset.id,
      regimeName: '6-Monthly BAFE Servicing',
      frequency: 'Semi-Annual',
      nextDueDate: '2026-06-20',
      assignedTo: 'FireSafe BAFE Ltd',
      estimatedHours: 3,
      checklistTemplateId: 'sfg20-fire-6m-bafe',
      requiresCertificate: true,
      active: true,
    }),
    makeRegime({
      id: 'reg-fire-paused',
      assetId: fireAsset.id,
      regimeName: 'Paused Auxiliary Check',
      frequency: 'Monthly',
      sfg20Tier: 'Discretionary',
      nextDueDate: '2026-06-12',
      active: false,
    }),
  ];

  const tasks = generateAnnualPpmSchedule([fireAsset, legacyAsset], 2026, regimes);

  const weeklyTasks = tasks.filter((t) => t.regime_id === 'reg-fire-weekly');
  const sixMonthTasks = tasks.filter((t) => t.regime_id === 'reg-fire-6m');
  const pausedTasks = tasks.filter((t) => t.regime_id === 'reg-fire-paused');
  const legacyTasks = tasks.filter((t) => t.asset_id === legacyAsset.id);

  assert.ok(weeklyTasks.length >= 12, 'Weekly regime should generate tasks across the year');
  assert.equal(sixMonthTasks.length, 2, 'Semi-Annual regime should generate 2 tasks in 2026');
  assert.equal(sixMonthTasks[0].requires_certificate, true);
  assert.equal(sixMonthTasks[0].checklist_template_id, 'sfg20-fire-6m-bafe');
  assert.equal(pausedTasks.length, 0, 'Paused regimes must not emit tasks');
  assert.equal(legacyTasks.length, 4, 'Legacy single-frequency Quarterly asset should emit 4 tasks');
  assert.equal(legacyTasks[0].regime_id, undefined);
});

test('buildRolling12MonthPpmSchedule routes multi-frequency regimes to separate servicing groups and isolates completion', () => {
  const fireAsset = makeAsset({
    maintenanceLogs: [
      {
        id: 'log-weekly-done',
        completedDate: '2026-06-05',
        performedBy: 'In-House Estates Team',
        notes: 'Weekly call point tested OK.',
        conditionFound: 'Satisfactory / Pass',
        scheduledMonth: '2026-06',
        regimeId: 'reg-fire-weekly',
        regimeName: 'Weekly Call Point Test',
      },
    ],
  });

  const regimes: AssetPpmRegime[] = [
    makeRegime({
      id: 'reg-fire-weekly',
      assetId: fireAsset.id,
      regimeName: 'Weekly Call Point Test',
      frequency: 'Weekly',
      assignedTo: 'In-House Estates Team',
      nextDueDate: '2026-06-05',
      checklistTemplateId: 'sfg20-fire-weekly-mcp',
    }),
    makeRegime({
      id: 'reg-fire-6m',
      assetId: fireAsset.id,
      regimeName: '6-Monthly BAFE Service',
      frequency: 'Semi-Annual',
      assignedTo: 'FireSafe BAFE Ltd',
      nextDueDate: '2026-06-22',
      checklistTemplateId: 'sfg20-fire-6m-bafe',
      requiresCertificate: true,
    }),
  ];

  const contractors = [makeContractor()];
  const schedule = buildRolling12MonthPpmSchedule(
    [fireAsset],
    contractors,
    new Date('2026-06-01T09:00:00Z'),
    regimes
  );

  const juneBucket = schedule.find((b) => b.id === '2026-06');
  assert.ok(juneBucket, 'June 2026 bucket should exist');

  const inHouseGroup = juneBucket.groups.find((g) => g.kind === 'in_house');
  const contractorGroup = juneBucket.groups.find((g) => g.kind === 'contractor');

  assert.ok(inHouseGroup, 'Weekly In-House regime should route to in_house group');
  assert.ok(contractorGroup, '6M BAFE regime should route to contractor group');
  assert.equal(contractorGroup.displayName, 'FireSafe BAFE Ltd');

  const weeklyEntry = inHouseGroup.entries.find((e) => e.task.regime_id === 'reg-fire-weekly');
  const bafeEntry = contractorGroup.entries.find((e) => e.task.regime_id === 'reg-fire-6m');
  assert.ok(weeklyEntry);
  assert.ok(bafeEntry);

  assert.equal(weeklyEntry.isCompletedForMonth, true, 'Weekly regime should be marked completed');
  assert.equal(
    bafeEntry.isCompletedForMonth,
    false,
    'Completing the weekly regime must NOT mark the 6M BAFE regime completed'
  );
  assert.equal(getAssetPpmCompletionForMonth(fireAsset, '2026-06', 'reg-fire-weekly').isCompleted, true);
  assert.equal(getAssetPpmCompletionForMonth(fireAsset, '2026-06', 'reg-fire-6m').isCompleted, false);
});

test('SFG20 L8 Legionella numeric checklist flags threshold breaches and triggers auto-escalation', () => {
  const l8Template = getChecklistTemplateById('sfg20-l8-monthly-temps');
  assert.ok(l8Template, 'L8 Monthly Sentinel Temperature template should exist');
  assert.ok(SYSTEM_SFG20_CHECKLIST_TEMPLATES.length >= 12);

  // Passing readings: Flow 62°C (>=60), Return 52°C (>=50), Sentinel Hot 55°C (>=50), Cold 16°C (<=20)
  const passEval = evaluateChecklistResponses(l8Template, {
    'l8-hot-flow': '62',
    'l8-hot-return': '52',
    'l8-sentinel-hot': '55',
    'l8-sentinel-cold': '16',
    'l8-little-used-flushed': 'Pass',
  });

  assert.equal(passEval.answeredCount, 5);
  assert.equal(passEval.failedCount, 0);
  assert.equal(passEval.autoEscalationTriggered, false);
  assert.equal(buildChecklistFailureSummary(l8Template.name, passEval.failedResults), '');

  // Failing readings: Hot sentinel drops to 44°C (<50°C) and Cold rises to 23°C (>20°C)
  const failEval = evaluateChecklistResponses(l8Template, {
    'l8-hot-flow': '61',
    'l8-hot-return': '51',
    'l8-sentinel-hot': '44',
    'l8-sentinel-cold': '23',
    'l8-little-used-flushed': 'Pass',
  });

  assert.equal(failEval.answeredCount, 5);
  assert.equal(failEval.failedCount, 2);
  assert.equal(failEval.autoEscalationTriggered, true);

  const summary = buildChecklistFailureSummary(l8Template.name, failEval.failedResults);
  assert.match(summary, /44 °C/);
  assert.match(summary, /23 °C/);
});

test('applyPpmCompletionToRegime and syncAssetSummaryFromRegimes advance only target regime and persist checklist results', () => {
  const asset = makeAsset({ nextDueDate: '2026-06-05' });
  const weeklyRegime = makeRegime({
    id: 'reg-fire-weekly',
    assetId: asset.id,
    regimeName: 'Weekly Call Point Test',
    frequency: 'Weekly',
    assignedTo: 'In-House Estates Team',
    nextDueDate: '2026-06-05',
  });
  const sixMonthRegime = makeRegime({
    id: 'reg-fire-6m',
    assetId: asset.id,
    regimeName: '6-Monthly BAFE Servicing',
    frequency: 'Semi-Annual',
    assignedTo: 'FireSafe BAFE Ltd',
    nextDueDate: '2026-06-18',
    requiresCertificate: true,
  });

  const payload: CompletePpmPayload = {
    assetIds: [asset.id],
    completedDate: '2026-06-05',
    performedBy: 'In-House Estates Team',
    conditionFound: 'Satisfactory / Pass',
    workOrderNumber: 'WO-2026-088',
    notes: 'MCP #04 tested and reset cleanly.',
    scheduleMode: 'from_completion',
    scheduledMonth: '2026-06',
    regimeId: weeklyRegime.id,
    regimeName: weeklyRegime.regimeName,
    checklistTemplateId: 'sfg20-fire-weekly-mcp',
    checklistResults: [
      {
        stepId: 'fire-mcp-sounders',
        label: 'Sounders & visual beacons activated cleanly',
        value: 'Pass',
        passed: true,
      },
    ],
    failedStepCount: 0,
  };

  const updatedWeekly = applyPpmCompletionToRegime(weeklyRegime, payload, '2026-06-05T10:00:00.000Z');
  assert.equal(updatedWeekly.lastCompletedDate, '2026-06-05');
  assert.equal(updatedWeekly.nextDueDate, '2026-06-12');

  const updatedAssetRaw = applyPpmCompletionToAsset(asset, payload, '2026-06-05T10:00:00.000Z');
  const syncedAsset = syncAssetSummaryFromRegimes(updatedAssetRaw, [updatedWeekly, sixMonthRegime]);

  assert.equal(syncedAsset.nextDueDate, '2026-06-12', 'Parent asset nextDueDate should track earliest active regime');
  assert.equal(syncedAsset.maintenanceLogs?.[0].regimeId, weeklyRegime.id);
  assert.equal(syncedAsset.maintenanceLogs?.[0].regimeName, weeklyRegime.regimeName);
  assert.equal(syncedAsset.maintenanceLogs?.[0].checklistResults?.length, 1);
  assert.equal(syncedAsset.maintenanceLogs?.[0].failedStepCount, 0);
});

test('suggestDefaultRegimesForAsset proposes multi-frequency UK starter regimes for key plant types', () => {
  const boilerRegimes = suggestDefaultRegimesForAsset(
    makeAsset({
      id: 'asset-boiler-1',
      assetSystem: 'Heating & Boilers',
      assetDescription: 'Commercial Condensing Gas Boiler 1',
    }),
    'goodenough'
  );
  assert.equal(boilerRegimes.length, 2);
  assert.ok(boilerRegimes.some((r) => r.frequency === 'Monthly'));
  assert.ok(boilerRegimes.some((r) => r.frequency === 'Annual' && r.requiresCertificate));

  const waterRegimes = suggestDefaultRegimesForAsset(
    makeAsset({
      id: 'asset-water-1',
      assetSystem: 'Domestic Water & Legionella (L8)',
      assetDescription: 'DHW Calorifier & Sentinel Outlets',
    }),
    'goodenough'
  );
  assert.ok(waterRegimes.length >= 2);
  assert.ok(waterRegimes.some((r) => r.checklistTemplateId === 'sfg20-l8-monthly-temps'));
});
