import test from 'node:test';
import assert from 'node:assert/strict';
import type { SessionChangeLogEntry } from '../types';
import { GENERATED_RELEASE_CHANGELOG } from '../data/generatedReleaseChangelog';
import {
  extractReleasePhases,
  filterPlatformReleaseEntries,
  filterSessionChangesForCompany,
  formatReleaseChangelogCsv,
  formatReleaseChangelogTxt,
  isSuperAdminChangeLogEntry,
} from './releaseChangelogHelpers';

test('filterSessionChangesForCompany strictly isolates entries per company and hides Super Admin sign-ins', () => {
  const entries: SessionChangeLogEntry[] = [
    {
      id: 'chg-1',
      timestamp: '27 Dec 2026, 09:00:00',
      userName: 'Alice Smith (Company Admin)',
      action: 'create',
      title: 'Boiler Added',
      details: 'Company A boiler',
      orgId: 'company-a',
    },
    {
      id: 'chg-2',
      timestamp: '27 Dec 2026, 09:05:00',
      userName: 'Bob Jones (Engineer)',
      action: 'update',
      title: 'PO Approved',
      details: 'Company B PO',
      orgId: 'company-b',
    },
    {
      id: 'chg-3',
      timestamp: '27 Dec 2026, 09:10:00',
      userName: 'Marcus Bennett (Manager)',
      action: 'delete',
      title: 'Legacy Local Change',
      details: 'No orgId field',
    },
    {
      id: 'chg-4',
      timestamp: '28 Dec 2026, 10:00:00',
      userName: 'Chris Vasta (Super Admin)',
      action: 'update',
      title: 'Google Sign-In: Chris Vasta (Super Admin)',
      details: 'Authenticated via Google Account on 28 Dec 2026 at 10:00:00',
      orgId: 'company-a',
    },
    {
      id: 'chg-5',
      timestamp: '28 Dec 2026, 10:05:00',
      userName: 'Chris Vasta (Super Admin)',
      action: 'update',
      title: 'Sign-Out: Chris Vasta (Super Admin)',
      details: 'Signed out from CAFM portal on 28 Dec 2026 at 10:05:00',
      orgId: 'goodenough',
    },
    {
      id: 'chg-6',
      timestamp: '28 Dec 2026, 10:10:00',
      userName: 'Alice Smith (Company Admin · Super Admin Test)',
      action: 'update',
      title: 'Asset Edited in Test Mode',
      details: 'Impersonation test edit',
      orgId: 'company-a',
    },
  ];

  const companyAResults = filterSessionChangesForCompany(entries, 'company-a');
  assert.deepEqual(
    companyAResults.map((e) => e.id),
    ['chg-1']
  );

  const companyBResults = filterSessionChangesForCompany(entries, 'COMPANY-B');
  assert.deepEqual(
    companyBResults.map((e) => e.id),
    ['chg-2']
  );

  // Legacy primary tenant ('goodenough') still retains unstamped legacy company-user entries, but excludes Super Admin sign-out
  const legacyResults = filterSessionChangesForCompany(entries, 'goodenough');
  assert.deepEqual(
    legacyResults.map((e) => e.id),
    ['chg-3']
  );

  assert.equal(isSuperAdminChangeLogEntry(entries[3]), true);
  assert.equal(isSuperAdminChangeLogEntry(entries[4]), true);
  assert.equal(isSuperAdminChangeLogEntry(entries[5]), true);
  assert.equal(isSuperAdminChangeLogEntry(entries[0]), false);

  assert.deepEqual(filterSessionChangesForCompany(entries, ''), []);
});

test('GENERATED_RELEASE_CHANGELOG includes all milestones from Phase 1 onwards newest-first', () => {
  assert.ok(GENERATED_RELEASE_CHANGELOG.length >= 18, 'Expected at least 18 releases since Phase 1');

  const commits = GENERATED_RELEASE_CHANGELOG.map((r) => r.commitHash);
  assert.ok(commits.includes('cf62dba'), 'Phase 1 (cf62dba) must be included');
  assert.ok(commits.includes('fdea32d'), 'Phase 2 (fdea32d) must be included');
  assert.ok(commits.includes('3da8453'), 'Phase 3 (3da8453) must be included');
  assert.ok(commits.includes('05ec1ce'), 'Phase 4 (05ec1ce) must be included');
  assert.ok(commits.includes('a7c4948'), 'PR #17 Super User Console (a7c4948) must be included');

  // Phase 1 should be the oldest entry (last in newest-first order)
  assert.equal(
    GENERATED_RELEASE_CHANGELOG[GENERATED_RELEASE_CHANGELOG.length - 1].commitHash,
    'cf62dba'
  );
});

test('filterPlatformReleaseEntries filters by phase, category, PR number, and keyword', () => {
  const phase4 = filterPlatformReleaseEntries(GENERATED_RELEASE_CHANGELOG, {
    phaseFilter: 'Phase 4',
  });
  assert.ok(phase4.length >= 2);
  assert.ok(phase4.every((e) => e.phase === 'Phase 4'));

  const byPr = filterPlatformReleaseEntries(GENERATED_RELEASE_CHANGELOG, {
    searchQuery: 'PR #17',
  });
  assert.equal(byPr.length, 1);
  assert.equal(byPr[0].prNumber, 17);

  const complianceOnly = filterPlatformReleaseEntries(GENERATED_RELEASE_CHANGELOG, {
    typeFilter: 'compliance',
  });
  assert.ok(complianceOnly.length >= 3);
  assert.ok(complianceOnly.every((e) => e.type === 'compliance'));

  const phases = extractReleasePhases(GENERATED_RELEASE_CHANGELOG);
  assert.ok(phases.includes('Phase 1'));
  assert.ok(phases.includes('Super Admin'));
});

test('formatReleaseChangelogTxt and formatReleaseChangelogCsv produce structured exports', () => {
  const sample = GENERATED_RELEASE_CHANGELOG.slice(0, 2);
  const txt = formatReleaseChangelogTxt(sample);
  assert.match(txt, /SUPER USER PLATFORM SOFTWARE RELEASE CHANGE LOG/);
  assert.ok(txt.includes(sample[0].title));

  const csv = formatReleaseChangelogCsv(sample);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.match(lines[0], /"Version","Date","Phase","Type","PR","Commit"/);
  assert.ok(lines[1].includes(sample[0].version));
});
