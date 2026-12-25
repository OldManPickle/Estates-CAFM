import test from 'node:test';
import assert from 'node:assert/strict';
import type { CompanyRecord, ManagedTeamMember } from '../../types';
import {
  countActiveTeamSeats,
  evaluateSeatAllocation,
  getSubscriptionStatusMeta,
} from '../billingService';

function makeCompany(overrides: Partial<CompanyRecord> = {}): CompanyRecord {
  return {
    id: 'co-oakridge-01',
    name: 'Oakridge Estates',
    code: 'OAKRIDGE-01',
    status: 'active',
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: '2026-01-01T09:00:00.000Z',
    stripeCustomerId: 'cus_test_1',
    stripeSubscriptionId: 'sub_test_1',
    subscriptionStatus: 'active',
    seatCount: 5,
    currentPeriodEnd: '2027-01-01T00:00:00.000Z',
    cancelAtPeriodEnd: false,
    ...overrides,
  };
}

test('countActiveTeamSeats excludes suspended team members', () => {
  const members: ManagedTeamMember[] = [
    {
      id: 'm1',
      username: 'alex',
      name: 'Alex',
      role: 'company_admin',
      status: 'active',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'm2',
      username: 'sam',
      name: 'Sam',
      role: 'engineer',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'm3',
      username: 'former',
      name: 'Former',
      role: 'standard',
      status: 'suspended',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];
  assert.equal(countActiveTeamSeats(members), 2);
});

test('evaluateSeatAllocation allows adding users below seatCount and gates at/above seatCount', () => {
  const withinLimit = evaluateSeatAllocation({
    company: makeCompany({ seatCount: 5, subscriptionStatus: 'active' }),
    activeSeats: 4,
  });
  assert.equal(withinLimit.canAddUser, true);
  assert.equal(withinLimit.remainingSeats, 1);
  assert.equal(withinLimit.isAtLimit, false);
  assert.equal(withinLimit.gateReason, null);

  const atLimit = evaluateSeatAllocation({
    company: makeCompany({ seatCount: 5, subscriptionStatus: 'active' }),
    activeSeats: 5,
  });
  assert.equal(atLimit.canAddUser, false);
  assert.equal(atLimit.remainingSeats, 0);
  assert.equal(atLimit.isAtLimit, true);
  assert.equal(atLimit.recommendedSeats, 6);
  assert.match(atLimit.gateReason || '', /5 of 5 billed seats used/);
});

test('evaluateSeatAllocation gates delinquent/unsubscribed tenant admins while keeping demo mode interactive', () => {
  const pastDue = evaluateSeatAllocation({
    company: makeCompany({ subscriptionStatus: 'past_due', seatCount: 5 }),
    activeSeats: 2,
    isSuperAdmin: false,
  });
  assert.equal(pastDue.canAddUser, false);
  assert.match(pastDue.gateReason || '', /past due/i);

  const unsubscribedAdmin = evaluateSeatAllocation({
    company: makeCompany({ subscriptionStatus: 'none', seatCount: 0 }),
    activeSeats: 2,
    isSuperAdmin: false,
  });
  assert.equal(unsubscribedAdmin.canAddUser, false);
  assert.equal(unsubscribedAdmin.requiresSubscription, true);

  const demoEval = evaluateSeatAllocation({
    company: makeCompany({ subscriptionStatus: 'active', seatCount: 2 }),
    activeSeats: 5,
    isDemoMode: true,
  });
  assert.equal(demoEval.canAddUser, true);
});

test('getSubscriptionStatusMeta returns clear labels for every Stripe status', () => {
  assert.equal(getSubscriptionStatusMeta('active').label, 'Active');
  assert.equal(getSubscriptionStatusMeta('trialing').label, 'Trialing');
  assert.equal(getSubscriptionStatusMeta('past_due').label, 'Past Due');
  assert.equal(getSubscriptionStatusMeta('canceled').label, 'Canceled');
  assert.equal(getSubscriptionStatusMeta('unpaid').label, 'Unpaid');
  assert.equal(getSubscriptionStatusMeta('incomplete').label, 'Incomplete');
  assert.equal(getSubscriptionStatusMeta('none').label, 'Not Subscribed');
});
