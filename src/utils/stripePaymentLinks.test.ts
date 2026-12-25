import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STRIPE_PAYMENT_LINK_URL,
  buildStripePaymentLinkUrl,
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

test('getStripeCustomerPortalUrl validates HTTPS Stripe billing URLs', () => {
  assert.equal(getStripeCustomerPortalUrl(), null);
  assert.equal(getStripeCustomerPortalUrl('https://example.com/portal'), null);
  assert.equal(
    getStripeCustomerPortalUrl('https://billing.stripe.com/p/login/test_123'),
    'https://billing.stripe.com/p/login/test_123'
  );
  assert.equal(isValidStripeHostedUrl('https://billing.stripe.com/p/login/abc'), true);
  assert.equal(isValidStripeHostedUrl('javascript:alert(1)'), false);
});
