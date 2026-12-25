import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STRIPE_CUSTOMER_PORTAL_URL,
  DEFAULT_STRIPE_PAYMENT_LINK_URL,
  DEFAULT_STRIPE_PRICE_LABEL,
  DEFAULT_STRIPE_PRICE_PER_SEAT_GBP,
  buildStripeCustomerPortalUrl,
  buildStripePaymentLinkUrl,
  formatEstimatedMonthlyTotalGbp,
  getStripeCustomerPortalUrl,
  getStripePaymentLinkBaseUrl,
  isPrefillableCustomerEmail,
  isValidStripeHostedUrl,
  sanitizeStripeClientReferenceId,
} from './stripePaymentLinks';

test('getStripePaymentLinkBaseUrl returns live default Stripe Payment Link and rejects non-Stripe URLs', () => {
  assert.equal(getStripePaymentLinkBaseUrl(), DEFAULT_STRIPE_PAYMENT_LINK_URL);
  assert.equal(
    getStripePaymentLinkBaseUrl('https://evil.example.com/phish'),
    DEFAULT_STRIPE_PAYMENT_LINK_URL
  );
  assert.equal(
    getStripePaymentLinkBaseUrl('http://buy.stripe.com/insecure'),
    DEFAULT_STRIPE_PAYMENT_LINK_URL
  );
  assert.equal(
    getStripePaymentLinkBaseUrl('https://buy.stripe.com/test_abc123'),
    'https://buy.stripe.com/test_abc123'
  );
});

test('sanitizeStripeClientReferenceId normalizes company ID and code to Stripe-safe characters', () => {
  assert.equal(
    sanitizeStripeClientReferenceId('co-st-marys-9f2a', 'ST-MARYS'),
    'co-st-marys-9f2a__ST-MARYS'
  );
  assert.equal(
    sanitizeStripeClientReferenceId('co/bad space!@#', 'CODE 1'),
    'co-bad-space-__CODE-1'
  );
  assert.equal(sanitizeStripeClientReferenceId('', null), null);
});

test('isPrefillableCustomerEmail accepts real emails and excludes @ppm-tracker.local PIN shadow accounts', () => {
  assert.equal(isPrefillableCustomerEmail('estates.director@college.ac.uk'), true);
  assert.equal(isPrefillableCustomerEmail('chris.vasta@ppm-tracker.local'), false);
  assert.equal(isPrefillableCustomerEmail('eng1--co-demo@ppm-tracker.local'), false);
  assert.equal(isPrefillableCustomerEmail('not-an-email'), false);
  assert.equal(isPrefillableCustomerEmail(null), false);
});

test('buildStripePaymentLinkUrl appends client_reference_id and prefilled_email safely', () => {
  const url = buildStripePaymentLinkUrl({
    companyId: 'goodenough',
    companyCode: 'ESTATES-HQ',
    email: 'bursar@goodenough.ac.uk',
  });
  const parsed = new URL(url);
  assert.equal(parsed.origin + parsed.pathname, DEFAULT_STRIPE_PAYMENT_LINK_URL);
  assert.equal(parsed.searchParams.get('client_reference_id'), 'goodenough__ESTATES-HQ');
  assert.equal(parsed.searchParams.get('prefilled_email'), 'bursar@goodenough.ac.uk');
});

test('buildStripePaymentLinkUrl omits internal PIN shadow email while retaining client_reference_id', () => {
  const url = buildStripePaymentLinkUrl({
    companyId: 'co-college-1',
    companyCode: 'COLL-01',
    email: 'admin--co-college-1@ppm-tracker.local',
  });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('client_reference_id'), 'co-college-1__COLL-01');
  assert.equal(parsed.searchParams.get('prefilled_email'), null);
});

test('getStripeCustomerPortalUrl returns default live portal URL and validates overrides', () => {
  assert.equal(getStripeCustomerPortalUrl(), DEFAULT_STRIPE_CUSTOMER_PORTAL_URL);
  assert.equal(getStripeCustomerPortalUrl('https://example.com/portal'), null);
  assert.equal(
    getStripeCustomerPortalUrl('https://billing.stripe.com/p/login/test_123'),
    'https://billing.stripe.com/p/login/test_123'
  );
  assert.equal(isValidStripeHostedUrl('https://billing.stripe.com/p/login/abc'), true);
  assert.equal(isValidStripeHostedUrl('javascript:alert(1)'), false);
});

test('buildStripeCustomerPortalUrl appends prefilled_email for real emails and skips PIN shadow emails', () => {
  const realUrl = buildStripeCustomerPortalUrl({ email: 'finance@college.ac.uk' });
  assert.ok(realUrl);
  const parsedReal = new URL(realUrl);
  assert.equal(parsedReal.origin + parsedReal.pathname, DEFAULT_STRIPE_CUSTOMER_PORTAL_URL);
  assert.equal(parsedReal.searchParams.get('prefilled_email'), 'finance@college.ac.uk');

  const shadowUrl = buildStripeCustomerPortalUrl({ email: 'admin@ppm-tracker.local' });
  assert.equal(shadowUrl, DEFAULT_STRIPE_CUSTOMER_PORTAL_URL);
});

test('formatEstimatedMonthlyTotalGbp computes GBP totals cleanly using £166 / per user / per month', () => {
  assert.equal(DEFAULT_STRIPE_PRICE_PER_SEAT_GBP, 166);
  assert.equal(DEFAULT_STRIPE_PRICE_LABEL, '£166 / per user / per month');
  assert.equal(formatEstimatedMonthlyTotalGbp(0), '£166');
  assert.equal(formatEstimatedMonthlyTotalGbp(1), '£166');
  assert.equal(formatEstimatedMonthlyTotalGbp(5), '£830');
  assert.equal(formatEstimatedMonthlyTotalGbp(10), '£1,660');
});
