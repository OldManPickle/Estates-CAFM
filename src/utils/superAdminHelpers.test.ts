import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPendingLeadFollowUpMailto,
  buildPinResetHandoverMessage,
  computePlatformKpis,
  generateRandomSixDigitPin,
  mergeCrossCompanyChangeLogs,
  type PlatformSnapshotResponse,
} from './superAdminHelpers';
import type { CompanyRecord } from '../types';

test('computePlatformKpis aggregates MRR, paying companies, seat mismatches, active devices, and pending pipeline', () => {
  const companies: CompanyRecord[] = [
    {
      id: 'co-a',
      name: 'College A',
      code: 'COL-A',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      subscriptionStatus: 'active',
      seatCount: 5,
    },
    {
      id: 'co-b',
      name: 'Estate B',
      code: 'EST-B',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      subscriptionStatus: 'past_due',
      seatCount: 3,
    },
    {
      id: 'co-c',
      name: 'Hotel C',
      code: 'HOT-C',
      status: 'suspended',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      subscriptionStatus: 'none',
    },
  ];

  const snapshot: PlatformSnapshotResponse = {
    generatedAt: '2026-12-27T10:00:00.000Z',
    companiesMetrics: {
      'co-a': {
        companyId: 'co-a',
        usersCount: 6,
        activeUsersCount: 6, // mismatch vs 5 billed seats!
        assetsCount: 120,
        contractorsCount: 10,
        calloutsCount: 4,
        documentsCount: 25,
      },
      'co-b': {
        companyId: 'co-b',
        usersCount: 3,
        activeUsersCount: 3,
        assetsCount: 40,
        contractorsCount: 5,
        calloutsCount: 1,
        documentsCount: 2,
      },
    },
    users: [
      {
        id: 'u1',
        companyId: 'co-a',
        companyName: 'College A',
        companyCode: 'COL-A',
        companyStatus: 'active',
        username: 'sarah.jones',
        name: 'Sarah Jones',
        role: 'company_admin',
        status: 'active',
        authUid: 'uid-1',
        hasPinConfigured: true,
        activeDeviceLabel: 'Windows · Chrome',
      },
    ],
    pendingSignups: [
      {
        signupId: 'sig_1',
        status: 'pending_payment',
        companyName: 'St Jude School',
        companyCode: 'ST-JUDE',
        sector: 'Independent School / College',
        billingEmail: 'bursar@stjude.ac.uk',
        usersCount: 4,
        monthlyTotalGbp: 664,
        createdAt: '2026-12-27T09:00:00.000Z',
        expiresAt: '2026-12-28T09:00:00.000Z',
        provisionedCompanyId: null,
        provisionedAt: null,
      },
      {
        signupId: 'sig_2',
        status: 'provisioned',
        companyName: 'College A',
        companyCode: 'COL-A',
        sector: 'Independent School / College',
        billingEmail: 'estates@cola.ac.uk',
        usersCount: 5,
        monthlyTotalGbp: 830,
        createdAt: '2026-12-26T09:00:00.000Z',
        expiresAt: '2026-12-27T09:00:00.000Z',
        provisionedCompanyId: 'co-a',
        provisionedAt: '2026-12-26T09:05:00.000Z',
      },
    ],
  };

  const kpis = computePlatformKpis(companies, snapshot);
  assert.equal(kpis.totalCompanies, 3);
  assert.equal(kpis.activeCompanies, 2);
  assert.equal(kpis.suspendedCompanies, 1);
  assert.equal(kpis.payingCompanies, 1);
  assert.equal(kpis.pastDueCompanies, 1);
  assert.equal(kpis.totalBilledSeats, 5);
  assert.equal(kpis.totalMrrGbp, 830);
  assert.equal(kpis.totalActiveUsers, 9);
  assert.deepEqual(kpis.mismatchedSeatCompanyIds, ['co-a']);
  assert.equal(kpis.pendingLeadsCount, 1);
  assert.equal(kpis.pendingPipelineMrrGbp, 664);
  assert.equal(kpis.activeDevicesCount, 1);
});

test('generateRandomSixDigitPin produces valid non-trivial 6-digit numeric PINs', () => {
  for (let i = 0; i < 20; i += 1) {
    const pin = generateRandomSixDigitPin();
    assert.match(pin, /^\d{6}$/);
    assert.notEqual(pin, '123456');
    assert.notEqual(pin, '000000');
  }
});

test('buildPinResetHandoverMessage and buildPendingLeadFollowUpMailto format clean support text', () => {
  const msg = buildPinResetHandoverMessage({
    companyName: 'College A',
    companyCode: 'COL-A',
    memberName: 'Sarah Jones',
    username: 'sarah.jones',
    newPin: '739204',
  });
  assert.match(msg, /COL-A/);
  assert.match(msg, /sarah\.jones/);
  assert.match(msg, /739204/);

  const mailto = buildPendingLeadFollowUpMailto({
    signupId: 'sig_1',
    status: 'pending_payment',
    companyName: 'St Jude School',
    companyCode: 'ST-JUDE',
    sector: 'Independent School / College',
    billingEmail: 'bursar@stjude.ac.uk',
    usersCount: 4,
    monthlyTotalGbp: 664,
    createdAt: '2026-12-27T09:00:00.000Z',
    expiresAt: '2026-12-28T09:00:00.000Z',
    provisionedCompanyId: null,
    provisionedAt: null,
  });
  assert.match(mailto, /^mailto:bursar%40stjude\.ac\.uk\?subject=/);
});

test('mergeCrossCompanyChangeLogs merges entries and sorts newest first with company tags', () => {
  const merged = mergeCrossCompanyChangeLogs([
    {
      companyId: 'co-a',
      companyName: 'College A',
      companyCode: 'COL-A',
      entries: [
        {
          id: 'c1',
          timestamp: '27 Dec 2026',
          isoTimestamp: '2026-12-27T08:00:00.000Z',
          action: 'update',
          title: 'Older event',
          details: 'Updated boiler',
        },
      ],
    },
    {
      companyId: 'co-b',
      companyName: 'Estate B',
      companyCode: 'EST-B',
      entries: [
        {
          id: 'c2',
          timestamp: '27 Dec 2026',
          isoTimestamp: '2026-12-27T11:30:00.000Z',
          action: 'create',
          title: 'Newer event',
          details: 'Added asset',
        },
      ],
    },
  ]);

  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'c2');
  assert.equal(merged[0].companyCode, 'EST-B');
  assert.equal(merged[1].id, 'c1');
  assert.equal(merged[1].companyName, 'College A');
});
