import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSeatChangePreview,
  getStripeBillingEndpoints,
  getSubscriptionStatusMeta,
  isCompanySubscriptionActive,
  isCompanySubscriptionBlockedForNewSeats,
  parseBillingReturnFromSearch,
} from '../utils/stripeBillingHelpers';
import type { CompanyRecord } from '../types';

function makeCompany(status?: CompanyRecord['subscriptionStatus']): CompanyRecord {
  return {
    id: 'co-test-college',
    name: 'Test College Estates',
    code: 'TEST-01',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    subscriptionStatus: status,
  };
}

test('getStripeBillingEndpoints returns live HTTPS europe-west2 Cloud Function URLs', () => {
  const endpoints = getStripeBillingEndpoints();
  assert.match(endpoints.createCheckoutSession, /^https:\/\/createcheckoutsession-/);
  assert.match(endpoints.createPortalSession, /^https:\/\/createportalsession-/);
  assert.match(
    endpoints.syncCompanySubscriptionSeats,
    /^https:\/\/synccompanysubscriptionseats-/
  );
});

test('subscription status guards allow initial onboarding, detect active plans, and block past_due/canceled', () => {
  assert.equal(isCompanySubscriptionActive(makeCompany('active')), true);
  assert.equal(isCompanySubscriptionActive(makeCompany('trialing')), true);
  assert.equal(isCompanySubscriptionActive(makeCompany('none')), false);
  assert.equal(isCompanySubscriptionActive(makeCompany(undefined)), false);

  // Flexible onboarding: not-yet-subscribed companies can add initial users before checkout
  assert.equal(isCompanySubscriptionBlockedForNewSeats(makeCompany(undefined)), false);
  assert.equal(isCompanySubscriptionBlockedForNewSeats(makeCompany('none')), false);
  assert.equal(isCompanySubscriptionBlockedForNewSeats(makeCompany('active')), false);

  // Failed/canceled subscriptions pause adding extra seats until resolved
  assert.equal(isCompanySubscriptionBlockedForNewSeats(makeCompany('past_due')), true);
  assert.equal(isCompanySubscriptionBlockedForNewSeats(makeCompany('unpaid')), true);
  assert.equal(isCompanySubscriptionBlockedForNewSeats(makeCompany('canceled')), true);
});

test('getSubscriptionStatusMeta returns clear labels and badge tones', () => {
  assert.deepEqual(getSubscriptionStatusMeta('active'), {
    label: 'Active Subscription',
    tone: 'emerald',
  });
  assert.deepEqual(getSubscriptionStatusMeta('past_due'), {
    label: 'Payment Past Due',
    tone: 'amber',
  });
  assert.deepEqual(getSubscriptionStatusMeta('none'), {
    label: 'Not Subscribed Yet',
    tone: 'slate',
  });
});

test('formatSeatChangePreview computes accurate next seat count and £166/user monthly total', () => {
  assert.deepEqual(formatSeatChangePreview(5, 1), {
    currentBillableSeats: 5,
    nextBillableSeats: 6,
    nextMonthlyTotal: '£996',
  });
  assert.deepEqual(formatSeatChangePreview(5, -1), {
    currentBillableSeats: 5,
    nextBillableSeats: 4,
    nextMonthlyTotal: '£664',
  });
  // Minimum 1 seat floor on removal of last user
  assert.deepEqual(formatSeatChangePreview(1, -1), {
    currentBillableSeats: 1,
    nextBillableSeats: 1,
    nextMonthlyTotal: '£166',
  });
});

test('parseBillingReturnFromSearch parses Stripe Checkout and Portal return query params', () => {
  assert.deepEqual(parseBillingReturnFromSearch('?billing=success&companyId=goodenough'), {
    status: 'success',
    companyId: 'goodenough',
  });
  assert.deepEqual(parseBillingReturnFromSearch('?billing=canceled&companyId=co-1'), {
    status: 'canceled',
    companyId: 'co-1',
  });
  assert.equal(parseBillingReturnFromSearch('?other=1'), null);
});
