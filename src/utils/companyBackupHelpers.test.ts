import test from 'node:test';
import assert from 'node:assert/strict';
import type { CompanyBackupCounts, CompanyBackupRecord } from '../types';
import {
  buildCompanyBackupCounts,
  buildCompanyBackupFileName,
  computeRollbackDiffRows,
  enforceRollingBackupSlots,
  formatBackupFileSize,
  getBackupSlotLabel,
  shouldRunAutoDailyCompanyBackup,
  validateImportedBackupJson,
} from './companyBackupHelpers';

function makeRecord(id: string, createdAt: string): CompanyBackupRecord {
  return {
    id,
    companyId: 'acme',
    companyName: 'Acme Estates',
    createdAt,
    createdBy: 'Admin',
    trigger: 'manual',
    fileName: `${id}.json`,
    fileSizeBytes: 1024,
    counts: buildCompanyBackupCounts({}),
    schemaVersion: 2,
  };
}

test('enforceRollingBackupSlots keeps strictly the 3 newest backups and prunes older ones', () => {
  const input = [
    makeRecord('b-1', '2026-12-25T08:00:00.000Z'),
    makeRecord('b-4', '2026-12-28T08:00:00.000Z'),
    makeRecord('b-2', '2026-12-26T08:00:00.000Z'),
    makeRecord('b-3', '2026-12-27T08:00:00.000Z'),
    makeRecord('b-3', '2026-12-27T08:00:00.000Z'), // duplicate ID should dedupe
  ];

  const { kept, pruned } = enforceRollingBackupSlots(input, 3);
  assert.deepEqual(
    kept.map((r) => r.id),
    ['b-4', 'b-3', 'b-2']
  );
  assert.deepEqual(
    pruned.map((r) => r.id),
    ['b-1']
  );
  assert.equal(getBackupSlotLabel(0), 'Slot 1 · Latest');
  assert.equal(getBackupSlotLabel(1), 'Slot 2 · Previous');
  assert.equal(getBackupSlotLabel(2), 'Slot 3 · Oldest');
});

test('shouldRunAutoDailyCompanyBackup triggers only when no backup exists for today', () => {
  const now = new Date(2026, 11, 28, 9, 30, 0);
  const yesterday = new Date(2026, 11, 27, 18, 0, 0).toISOString();
  const earlierToday = new Date(2026, 11, 28, 7, 15, 0).toISOString();

  assert.equal(shouldRunAutoDailyCompanyBackup([], now), true);
  assert.equal(shouldRunAutoDailyCompanyBackup([{ createdAt: yesterday }], now), true);
  assert.equal(
    shouldRunAutoDailyCompanyBackup([{ createdAt: yesterday }, { createdAt: earlierToday }], now),
    false
  );
});

test('computeRollbackDiffRows accurately reports changed modules and deltas', () => {
  const current: CompanyBackupCounts = {
    assets: 140,
    ppmRegimes: 35,
    checklistTemplates: 4,
    documents: 50,
    contractors: 22,
    callouts: 10,
    reactiveJobs: 8,
    purchaseOrders: 18,
    costCodes: 6,
    contractorLinks: 5,
    contractorSubmissions: 3,
    teamMembers: 9,
    changeLogs: 120,
  };
  const backup: CompanyBackupCounts = {
    ...current,
    assets: 142,
    contractors: 24,
    purchaseOrders: 17,
  };

  const diff = computeRollbackDiffRows(current, backup);
  const assetsRow = diff.find((r) => r.label === 'Assets');
  const poRow = diff.find((r) => r.label === 'Purchase Orders');
  const docsRow = diff.find((r) => r.label === 'Compliance Documents');

  assert.equal(assetsRow?.delta, 2);
  assert.equal(assetsRow?.changed, true);
  assert.equal(poRow?.delta, -1);
  assert.equal(poRow?.changed, true);
  assert.equal(docsRow?.changed, false);
});

test('validateImportedBackupJson accepts v2 payloads, warns on company mismatch, and rejects invalid JSON', () => {
  assert.equal(validateImportedBackupJson('not json', 'acme').valid, false);

  const validV2 = JSON.stringify({
    schemaVersion: 2,
    exportedAt: '2026-12-28T08:00:00.000Z',
    meta: makeRecord('bak-1', '2026-12-28T08:00:00.000Z'),
    data: {
      assets: [{ id: 'a1', assetCode: 'BLR-01' }],
      contractors: [{ id: 'c1', companyName: 'HeatCo' }],
    },
  });

  const okSame = validateImportedBackupJson(validV2, 'acme');
  assert.equal(okSame.valid, true);
  assert.equal(okSame.companyMismatchWarning, undefined);
  assert.equal(okSame.payload?.meta.counts.assets, 1);

  const okMismatch = validateImportedBackupJson(validV2, 'other-company');
  assert.equal(okMismatch.valid, true);
  assert.match(okMismatch.companyMismatchWarning || '', /Acme Estates/);
});

test('buildCompanyBackupFileName and formatBackupFileSize format cleanly', () => {
  const dt = new Date(2026, 11, 28, 8, 5, 0);
  assert.equal(
    buildCompanyBackupFileName('ACME-UK', dt),
    'acme-uk_full_backup_2026-12-28_08-05.json'
  );
  assert.equal(formatBackupFileSize(512), '512 B');
  assert.equal(formatBackupFileSize(2048), '2.0 KB');
  assert.equal(formatBackupFileSize(2 * 1024 * 1024), '2.00 MB');
});
