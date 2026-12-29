import test from 'node:test';
import assert from 'node:assert/strict';
import type { CompanyRecord } from '../../types';
import { buildWorkingYearEnrichmentForCompany } from '../workingCompanyYearData';
import { buildCalendarYearPpmSchedule } from '../monthlyPpmSchedule';
import { isSuperAdminChangeLogEntry } from '../releaseChangelogHelpers';

const SAMPLE_COMPANY: CompanyRecord = {
  id: 'co-harbour-academy',
  name: 'Harbour Independent Academy',
  code: 'HARB',
  status: 'active',
  industry: 'Education Campus',
  createdAt: '2026-01-02T09:00:00.000Z',
  updatedAt: '2026-01-02T09:00:00.000Z',
};

test('buildWorkingYearEnrichmentForCompany creates a full realistic working year for an empty company', () => {
  const refDate = new Date('2026-08-18T11:00:00.000Z');
  const res = buildWorkingYearEnrichmentForCompany({
    company: SAMPLE_COMPANY,
    existingUsers: [],
    existingContractors: [],
    existingAssets: [],
    existingCallouts: [],
    existingReactiveJobs: [],
    existingPpmRegimes: [],
    existingPurchaseOrders: [],
    existingCostCodes: [],
    existingDocuments: [],
    existingChangeLogs: [],
    referenceDate: refDate,
  });

  assert.equal(res.year, 2026);
  assert.ok(res.users.length >= 4, 'Expected at least 4 realistic company users');
  assert.ok(res.contractors.length >= 5, 'Expected at least 5 specialist contractors');
  assert.ok(
    res.contractors.every((c) => Array.isArray(c.contracts) && c.contracts.length >= 1),
    'Every contractor should have structured service contracts'
  );
  assert.ok(res.assets.length >= 10, 'Expected starter multi-building asset register');
  assert.ok(
    res.assets.every((a) => Boolean(a.installDate && a.expectedLifeYears && a.parentGroupId)),
    'Every starter asset should carry Asset 360 lifecycle metadata and plant group linkage'
  );
  assert.ok(res.ppmLogsAdded > 0, 'Expected Jan..Jul 2026 PPM completion logs backfilled');
  assert.ok(res.ppmRegimes.length >= 4, 'Expected multi-frequency SFG20 regimes seeded');

  // Year-round call-outs: historical closed + current-month live
  assert.equal(res.callouts.length, 12);
  assert.ok(
    res.callouts.some((c) => c.status === 'closed' && c.calloutDateTime.startsWith('2026-0')),
    'Expected resolved historical call-outs in earlier months of 2026'
  );
  assert.ok(
    res.callouts.some((c) => c.status === 'active' || c.status === 'ongoing'),
    'Expected active/ongoing live call-outs in current month'
  );

  // Year-round reactive breakdown jobs: historical completed + current-month open/ongoing
  assert.equal(res.reactiveJobs.length, 12);
  assert.ok(res.reactiveJobs.some((j) => j.status === 'completed'));
  assert.ok(res.reactiveJobs.some((j) => j.status === 'reported' || j.status === 'ongoing'));

  // Cost codes, Purchase Orders & Compliance Certificates
  assert.equal(res.costCodes.length, 6);
  assert.equal(res.purchaseOrders.length, 8);
  assert.equal(res.documents.length, 8);

  // Company-isolated change logs: strictly company users, zero Super Admin attribution
  assert.equal(res.changeLogs.length, 8); // Jan..Aug 2026
  assert.ok(
    res.changeLogs.every((l) => l.orgId === SAMPLE_COMPANY.id && !isSuperAdminChangeLogEntry(l)),
    'All generated company change logs must belong strictly to the company with zero Super Admin entries'
  );
});

test('buildWorkingYearEnrichmentForCompany is idempotent and preserves existing user PINs', () => {
  const refDate = new Date('2026-12-29T10:00:00.000Z');
  const existingAdmin = {
    id: 'usr-jane-smith',
    username: 'jane.smith',
    name: 'Jane Smith',
    role: 'company_admin' as const,
    companyId: SAMPLE_COMPANY.id,
    status: 'active' as const,
    jobTitle: 'Bursar',
    hasPinConfigured: true,
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: '2026-01-01T09:00:00.000Z',
  };

  const first = buildWorkingYearEnrichmentForCompany({
    company: SAMPLE_COMPANY,
    existingUsers: [existingAdmin],
    existingContractors: [],
    existingAssets: [],
    existingCallouts: [],
    existingReactiveJobs: [],
    existingPpmRegimes: [],
    existingPurchaseOrders: [],
    existingCostCodes: [],
    existingDocuments: [],
    existingChangeLogs: [],
    referenceDate: refDate,
  });

  // Confirm December still keeps a live open subset of current-month PPMs for interactive demos
  const liveDecAssets = first.assets.filter(
    (a) => typeof a.nextDueDate === 'string' && a.nextDueDate.startsWith('2026-12')
  );
  assert.ok(liveDecAssets.length >= 1, 'Expected live open December PPM visits for interactive demos');

  // Existing admin PIN flag must be untouched
  const keptAdmin = first.users.find((u) => u.id === existingAdmin.id);
  assert.equal(keptAdmin?.hasPinConfigured, true);

  // Second run must add zero duplicate records
  const second = buildWorkingYearEnrichmentForCompany({
    company: SAMPLE_COMPANY,
    existingUsers: first.users,
    existingContractors: first.contractors,
    existingAssets: first.assets,
    existingCallouts: first.callouts,
    existingReactiveJobs: first.reactiveJobs,
    existingPpmRegimes: first.ppmRegimes,
    existingPurchaseOrders: first.purchaseOrders,
    existingCostCodes: first.costCodes,
    existingDocuments: first.documents,
    existingChangeLogs: first.changeLogs,
    referenceDate: refDate,
  });

  assert.equal(second.addedUsers.length, 0);
  assert.equal(second.changedContractors.length, 0);
  assert.equal(second.addedPpmRegimes.length, 0);
  assert.equal(second.addedCallouts.length, 0);
  assert.equal(second.addedReactiveJobs.length, 0);
  assert.equal(second.addedCostCodes.length, 0);
  assert.equal(second.addedPurchaseOrders.length, 0);
  assert.equal(second.addedDocuments.length, 0);
  assert.equal(second.addedChangeLogs.length, 0);
});

test('buildCalendarYearPpmSchedule produces all 12 months Jan-Dec with completed history and live active month', () => {
  const refDate = new Date('2026-08-18T11:00:00.000Z');
  const enriched = buildWorkingYearEnrichmentForCompany({
    company: SAMPLE_COMPANY,
    existingUsers: [],
    existingContractors: [],
    existingAssets: [],
    existingCallouts: [],
    existingReactiveJobs: [],
    existingPpmRegimes: [],
    existingPurchaseOrders: [],
    existingCostCodes: [],
    existingDocuments: [],
    existingChangeLogs: [],
    referenceDate: refDate,
  });

  const yearBuckets = buildCalendarYearPpmSchedule(
    enriched.assets,
    enriched.contractors,
    2026,
    refDate,
    enriched.ppmRegimes
  );

  assert.equal(yearBuckets.length, 12);
  assert.equal(yearBuckets[0].id, '2026-01');
  assert.equal(yearBuckets[11].id, '2026-12');
  assert.equal(yearBuckets.filter((b) => b.isCurrentMonth).length, 1);
  assert.equal(yearBuckets[7].id, '2026-08');
  assert.equal(yearBuckets[7].isCurrentMonth, true);

  // Earlier months of 2026 should show completed PPM visits
  const q1Completed = yearBuckets
    .slice(0, 3)
    .reduce((sum, b) => sum + b.completedAssetsCount, 0);
  assert.ok(q1Completed > 0, 'Expected Q1 2026 completed PPM tasks on the calendar-year schedule');

  // Remaining months of 2026 should show upcoming scheduled PPM tasks
  const q4Tasks = yearBuckets.slice(9, 12).reduce((sum, b) => sum + b.totalTasks, 0);
  assert.ok(q4Tasks > 0, 'Expected Q4 2026 upcoming scheduled PPM tasks');
});
