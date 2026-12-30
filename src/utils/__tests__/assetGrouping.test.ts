import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AssetItem,
  AssetNameAliasRule,
  ComplianceDocument,
  ExplicitAssetGroup,
  PurchaseOrderRecord,
} from '../../types';
import {
  extractBaseAssetDisplayName,
  matchesExplicitAutoMatchRules,
  normalizeAssetNameForGrouping,
  resolveCanonicalAssetName,
  resolveGroupedAssetSets,
  suggestPotentialTypoAliases,
} from '../assetGrouping';
import { applyPpmCompletionToAsset } from '../ppmCompletion';
import { buildUniversalTimeline } from '../universalTimeline';

const REF_DATE = new Date('2026-12-30T12:00:00.000Z');

const FE_1: AssetItem = {
  id: 'FE-1',
  orgId: 'tenant-a',
  assetCode: 'LH-FE-01',
  assetDescription: '6kg CO2 Fire Extinguisher - Ground Floor Reception',
  building: 'London House',
  location: 'Ground Floor Reception',
  assetSystem: 'Fire & Life Safety',
  assetStatus: 'Active',
  assetGroup: 'Physical Asset',
  isVirtualParent: false,
  assetQuantity: 1,
  sfg20Tier: 'Statutory',
  bsriaRisk: 'High',
  ppmFrequency: 'Annual',
  nextDueDate: '2027-01-20',
  serialNumber: 'SN-FE-001',
};

const FE_2: AssetItem = {
  ...FE_1,
  id: 'FE-2',
  assetCode: 'LH-FE-02',
  assetDescription: '  6kg co2 fire extinguishers #2  ',
  location: 'Level 1 Riser',
  nextDueDate: '2026-12-15', // 15 days overdue (SFG20 Red Statutory!)
  serialNumber: 'SN-FE-002',
};

const FE_3_TYPO: AssetItem = {
  ...FE_1,
  id: 'FE-3',
  assetCode: 'LH-FE-03',
  assetDescription: '6kg CO2 Fire Extingusher - Level 3 Landing',
  location: 'Level 3 Landing',
  nextDueDate: '2027-01-20',
  serialNumber: 'SN-FE-003',
};

const FE_OTHER_SITE: AssetItem = {
  ...FE_1,
  id: 'FE-4',
  assetCode: 'NW-FE-01',
  building: 'North Wing',
  location: 'Main Lobby',
  serialNumber: 'SN-FE-004',
};

const FE_OTHER_TENANT: AssetItem = {
  ...FE_1,
  id: 'FE-99',
  orgId: 'tenant-b',
  assetCode: 'OTHER-FE-01',
  serialNumber: 'SN-OTHER-99',
};

const PO_FE: PurchaseOrderRecord = {
  id: 'PO-FE-1',
  orgId: 'tenant-a',
  poNumber: 'PO-2026-0901',
  title: 'Annual CO2 Extinguisher Servicing',
  sourceType: 'ppm',
  contractorId: 'CON-CHUBB',
  contractorName: 'Chubb Fire UK',
  assetId: 'FE-1',
  assetCode: 'LH-FE-01',
  assetCostAllocations: [
    { assetId: 'FE-1', assetCode: 'LH-FE-01', assetDescription: FE_1.assetDescription, percent: 50, amountGbp: 120 },
    { assetId: 'FE-2', assetCode: 'LH-FE-02', assetDescription: FE_2.assetDescription, percent: 50, amountGbp: 120 },
  ],
  costCodeId: 'CC-FIRE',
  lineItems: [],
  netAmount: 200,
  vatAmount: 40,
  grossAmount: 240,
  status: 'issued',
  requestedBy: 'Admin',
  requestedAt: '2026-11-15T10:00:00.000Z',
  updatedAt: '2026-11-15T10:00:00.000Z',
};

const DOC_EXPIRED: ComplianceDocument = {
  id: 'DOC-FE-1',
  orgId: 'tenant-a',
  entityType: 'asset',
  entityId: 'FE-2',
  assetId: 'FE-2',
  assetCode: 'LH-FE-02',
  category: 'statutory_certificate',
  title: 'BS 5306 Annual Fire Extinguisher Cert',
  fileName: 'bs5306.pdf',
  fileSizeBytes: 24000,
  contentType: 'application/pdf',
  downloadUrl: 'https://example.com/bs5306.pdf',
  storagePath: 'docs/bs5306.pdf',
  uploadedBy: 'Admin',
  uploadedAt: '2025-12-10T10:00:00.000Z',
  expiryDate: '2026-12-20', // Expired 10 days before REF_DATE
};

test('normalizeAssetNameForGrouping normalizes case, whitespace, plurals, unit indices & location suffixes while keeping serials intact', () => {
  assert.equal(
    normalizeAssetNameForGrouping('6kg CO2 Fire Extinguisher - Ground Floor Reception'),
    '6kg co2 fire extinguisher'
  );
  assert.equal(
    normalizeAssetNameForGrouping('  6kg co2 fire extinguishers #2  '),
    '6kg co2 fire extinguisher'
  );
  assert.equal(
    normalizeAssetNameForGrouping('Hamworthy Wessex ModuMax Modular Gas Condensing Boiler 01'),
    normalizeAssetNameForGrouping('Hamworthy Wessex ModuMax Modular Gas Condensing Boiler 02')
  );
  assert.equal(
    extractBaseAssetDisplayName('Safety Eyebolt Anchor - North Quad Parapet Point A1'),
    'Safety Eyebolt Anchor'
  );
});

test('suggestPotentialTypoAliases detects near-duplicate spelling typos and resolveCanonicalAssetName merges them cleanly', () => {
  const assets = [FE_1, FE_2, FE_3_TYPO, FE_OTHER_SITE, FE_OTHER_TENANT];
  const suggestions = suggestPotentialTypoAliases(assets, [], 'tenant-a');

  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].canonicalName, '6kg CO2 Fire Extinguisher');
  assert.equal(suggestions[0].variantName, '6kg CO2 Fire Extingusher');
  assert.equal(suggestions[0].building, 'London House');
  assert.equal(suggestions[0].editDistance, 1);

  const aliasRule: AssetNameAliasRule = {
    id: 'ALIAS-1',
    orgId: 'tenant-a',
    canonicalName: '6kg CO2 Fire Extinguisher',
    canonicalNormalizedKey: '6kg co2 fire extinguisher',
    aliases: ['6kg CO2 Fire Extingusher'],
    building: 'London House',
    updatedAt: '2026-12-30T00:00:00.000Z',
  };

  const resolved = resolveCanonicalAssetName(
    FE_3_TYPO.assetDescription,
    FE_3_TYPO.building,
    [aliasRule],
    'tenant-a'
  );
  assert.equal(resolved.wasAliased, true);
  assert.equal(resolved.canonicalKey, '6kg co2 fire extinguisher');

  // After applying alias rule, zero unmerged typo suggestions remain
  assert.equal(suggestPotentialTypoAliases(assets, [aliasRule], 'tenant-a').length, 0);
});

test('resolveGroupedAssetSets supports Same Name (Site-Scoped), Type/Category, and Explicit Groups with autoMatchRules & worst-case exceptions', () => {
  const aliasRule: AssetNameAliasRule = {
    id: 'ALIAS-1',
    orgId: 'tenant-a',
    canonicalName: '6kg CO2 Fire Extinguisher',
    canonicalNormalizedKey: '6kg co2 fire extinguisher',
    aliases: ['6kg CO2 Fire Extingusher'],
    building: 'London House',
    updatedAt: '2026-12-30T00:00:00.000Z',
  };

  const assets = [FE_1, FE_2, FE_3_TYPO, FE_OTHER_SITE, FE_OTHER_TENANT];
  const sameNameGroups = resolveGroupedAssetSets({
    mode: 'same_name_site',
    assets,
    aliasRules: [aliasRule],
    dataset: { purchaseOrders: [PO_FE] },
    documents: [DOC_EXPIRED],
    tenantId: 'tenant-a',
    referenceDate: REF_DATE,
  });

  // London House (3 units merged) and North Wing (1 unit) stay site-scoped; tenant-b excluded!
  assert.equal(sameNameGroups.length, 2);
  const londonGroup = sameNameGroups.find((g) => g.building === 'London House')!;
  assert.ok(londonGroup);
  assert.equal(londonGroup.memberAssets.length, 3);
  assert.deepEqual(
    londonGroup.memberAssets.map((m) => m.serialNumber).sort(),
    ['SN-FE-001', 'SN-FE-002', 'SN-FE-003']
  );
  assert.equal(londonGroup.ytdSpendGross, 240);
  assert.equal(londonGroup.linkedPos.length, 1);
  assert.equal(londonGroup.linkedPos[0].poNumber, 'PO-2026-0901');
  // Risk-honest worst-case roll-up: FE-2 overdue Red task + expired cert surfaced!
  assert.equal(londonGroup.exceptions.overdueRedPinkCount, 1);
  assert.equal(londonGroup.exceptions.oldestOverdueTask?.assetCode, 'LH-FE-02');
  assert.equal(londonGroup.exceptions.soonestCertExpiry?.status, 'expired');
  assert.equal(londonGroup.exceptions.worstSeverity, 'critical');

  // Explicit Group with autoMatchRules
  const explicitGrp: ExplicitAssetGroup = {
    id: 'GRP-FE-LH',
    orgId: 'tenant-a',
    name: 'London House CO2 Fleet',
    code: 'GRP-FE-LH',
    building: 'London House',
    assetSystem: 'Fire & Life Safety',
    assetIds: ['FE-1'],
    autoMatchRules: {
      building: 'London House',
      category: 'Fire & Life Safety',
      normalizedName: '6kg co2 fire extinguisher',
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  assert.equal(matchesExplicitAutoMatchRules(FE_2, explicitGrp.autoMatchRules, [aliasRule], 'tenant-a'), true);
  assert.equal(matchesExplicitAutoMatchRules(FE_OTHER_SITE, explicitGrp.autoMatchRules, [aliasRule], 'tenant-a'), false);

  const explicitCards = resolveGroupedAssetSets({
    mode: 'explicit_groups',
    assets,
    explicitGroups: [explicitGrp],
    aliasRules: [aliasRule],
    dataset: { purchaseOrders: [PO_FE] },
    documents: [DOC_EXPIRED],
    tenantId: 'tenant-a',
    referenceDate: REF_DATE,
  });
  assert.equal(explicitCards.length, 1);
  assert.equal(explicitCards[0].memberAssets.length, 3);
  assert.equal(explicitCards[0].autoMatchedAssetIds.length, 2); // FE-2 & FE-3 auto-matched alongside explicit FE-1
});

test('applyPpmCompletionToAsset records per-asset Pass / Fail / N/A sign-offs & serial snapshots cleanly', () => {
  const perAssetSignOffs = {
    'FE-1': { assetId: 'FE-1', assetCode: 'LH-FE-01', serialNumber: 'SN-FE-001', outcome: 'Pass' as const },
    'FE-2': { assetId: 'FE-2', assetCode: 'LH-FE-02', serialNumber: 'SN-FE-002', outcome: 'Fail' as const, note: 'Discharge horn cracked' },
    'FE-3': { assetId: 'FE-3', assetCode: 'LH-FE-03', serialNumber: 'SN-FE-003', outcome: 'N/A' as const, note: 'Room locked during visit' },
  };

  const basePayload = {
    completedDate: '2026-12-30',
    scheduleMode: 'from_completion' as const,
    performedBy: 'Chubb Fire UK',
    conditionFound: 'Satisfactory',
    notes: 'Annual BS 5306 inspection',
    perAssetSignOffs,
  };

  const updatedPass = applyPpmCompletionToAsset(FE_1, basePayload);
  assert.equal(updatedPass.maintenanceLogs?.[0]?.inspectionOutcome, 'Pass');
  assert.equal(updatedPass.maintenanceLogs?.[0]?.serialNumberSnapshot, 'SN-FE-001');
  assert.equal(updatedPass.nextDueDate, '2027-12-30');

  const updatedFail = applyPpmCompletionToAsset(FE_2, basePayload);
  assert.equal(updatedFail.maintenanceLogs?.[0]?.inspectionOutcome, 'Fail');
  assert.equal(updatedFail.maintenanceLogs?.[0]?.conditionFound, 'Remedial Action Required');
  assert.equal(updatedFail.maintenanceLogs?.[0]?.unitInspectionNote, 'Discharge horn cracked');
  // Failed unit does NOT silently advance past its overdue date!
  assert.equal(updatedFail.nextDueDate, '2026-12-15');

  const updatedNa = applyPpmCompletionToAsset(FE_3_TYPO, basePayload);
  assert.equal(updatedNa.maintenanceLogs?.[0]?.inspectionOutcome, 'N/A');
  assert.equal(updatedNa.maintenanceLogs?.[0]?.conditionFound, 'N/A — Not Inspected');
});

test('buildUniversalTimeline Global Assets & Groups renders collapsible Same-Name plant rows with sub-assets & strict tenant isolation', () => {
  const model = buildUniversalTimeline({
    scopeType: 'global',
    globalMode: 'assets',
    assetGroupKind: 'same_name_site',
    zoom: 'quarter',
    anchorDate: REF_DATE,
    referenceNow: REF_DATE,
    tenantId: 'tenant-a',
    dataset: {
      assets: [FE_1, FE_2, FE_OTHER_TENANT],
      contractors: [],
      ppmRegimes: [],
      callouts: [],
      reactiveJobs: [],
      purchaseOrders: [PO_FE],
      documents: [DOC_EXPIRED],
    },
  });

  const groupRow = model.rows.find((r) => r.rowKind === 'group');
  const childRows = model.rows.filter((r) => Boolean(r.parentRowId));
  assert.ok(groupRow, 'Expected collapsible Same-Name group row in Plant Timeline');
  assert.equal(groupRow.isCollapsible, true);
  assert.equal(childRows.length, 2);

  // Tenant-b gets zero rows for tenant-a assets
  const wrongTenant = buildUniversalTimeline({
    scopeType: 'global',
    globalMode: 'assets',
    assetGroupKind: 'same_name_site',
    zoom: 'quarter',
    anchorDate: REF_DATE,
    referenceNow: REF_DATE,
    tenantId: 'tenant-c',
    dataset: {
      assets: [FE_1, FE_2, FE_OTHER_TENANT],
      contractors: [],
      ppmRegimes: [],
      callouts: [],
      reactiveJobs: [],
      purchaseOrders: [PO_FE],
      documents: [DOC_EXPIRED],
    },
  });
  assert.equal(wrongTenant.rows.length, 0);
});
