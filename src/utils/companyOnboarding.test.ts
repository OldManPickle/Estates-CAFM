import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBursarPaymentShareText,
  buildStaffWelcomeShareText,
  formatOnboardingUsername,
  normalizeOnboardingCode,
  parseBuildingsList,
  parseOnboardingReturnFromSearch,
  suggestCodeFromCompanyName,
  validateStep1Company,
  validateStep2Users,
  type OnboardingDraftUser,
} from './companyOnboarding';

test('suggestCodeFromCompanyName and normalizeOnboardingCode produce clean uppercase codes', () => {
  assert.equal(suggestCodeFromCompanyName("St Mary's College Estates"), 'ST-MARYS');
  assert.equal(suggestCodeFromCompanyName('The Royal Heritage Trust Ltd'), 'ROYAL-HERITAGE');
  assert.equal(normalizeOnboardingCode('  st marys 2026! '), 'ST-MARYS-2026');
});

test('parseBuildingsList deduplicates and splits comma or newline building lists cleanly', () => {
  const parsed = parseBuildingsList('Main Hall, Science Block\nSports Centre\nmain hall; Plant Room A');
  assert.deepEqual(parsed, ['Main Hall', 'Science Block', 'Sports Centre', 'Plant Room A']);
});

test('validateStep1Company validates required name, code, and work email', () => {
  assert.equal(
    validateStep1Company({
      companyName: 'St Marys College',
      companyCode: 'ST-MARYS',
      billingEmail: 'bursar@stmarys.ac.uk',
    }),
    null
  );
  assert.match(
    validateStep1Company({
      companyName: 'A',
      companyCode: 'ST-MARYS',
      billingEmail: 'bursar@stmarys.ac.uk',
    }) || '',
    /at least 2 characters/i
  );
  assert.match(
    validateStep1Company({
      companyName: 'St Marys',
      companyCode: 'AB',
      billingEmail: 'bursar@stmarys.ac.uk',
    }) || '',
    /3–32 characters/i
  );
  assert.match(
    validateStep1Company({
      companyName: 'St Marys',
      companyCode: 'ST-MARYS',
      billingEmail: 'invalid-email',
    }) || '',
    /valid work\/billing email/i
  );
});

test('validateStep2Users enforces admin 6-digit PIN, unique handles, and optional staff PINs', () => {
  const validUsers: OnboardingDraftUser[] = [
    {
      id: 'u1',
      name: 'Sarah Jones',
      username: formatOnboardingUsername('Sarah Jones'),
      role: 'company_admin',
      jobTitle: 'Estates Director',
      initialPin: '482910',
    },
    {
      id: 'u2',
      name: 'David Patel',
      username: 'david.patel',
      role: 'engineer',
      jobTitle: 'Lead Engineer',
      initialPin: '',
    },
  ];
  assert.equal(validateStep2Users(validUsers), null);

  // Missing admin PIN rejected
  assert.match(
    validateStep2Users([{ ...validUsers[0], initialPin: '' }]) || '',
    /6-digit PIN for the Primary Administrator/i
  );

  // Duplicate handle rejected
  assert.match(
    validateStep2Users([
      validUsers[0],
      { ...validUsers[1], username: 'sarah.jones' },
    ]) || '',
    /Duplicate sign-in handle/i
  );
});

test('parseOnboardingReturnFromSearch parses Stripe onboarding return query params', () => {
  assert.deepEqual(
    parseOnboardingReturnFromSearch('?onboarding=success&signupId=sig_123&session_id=cs_test_999'),
    {
      status: 'success',
      signupId: 'sig_123',
      sessionId: 'cs_test_999',
    }
  );
  assert.deepEqual(parseOnboardingReturnFromSearch('?onboarding=canceled&signupId=sig_123'), {
    status: 'canceled',
    signupId: 'sig_123',
    sessionId: undefined,
  });
  assert.equal(parseOnboardingReturnFromSearch('?billing=success'), null);
});

test('share message builders format Finance payment email and Staff welcome notice cleanly', () => {
  const bursar = buildBursarPaymentShareText({
    companyName: 'St Marys College',
    companyCode: 'ST-MARYS',
    userCount: 4,
    checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_123',
  });
  assert.match(bursar.subject, /4 users/);
  assert.match(bursar.body, /£664 \/ month/);
  assert.match(bursar.body, /ST-MARYS/);
  assert.match(bursar.mailtoHref, /^mailto:\?subject=/);

  const staffMsg = buildStaffWelcomeShareText({
    companyName: 'St Marys College',
    companyCode: 'ST-MARYS',
  });
  assert.match(staffMsg, /ST-MARYS/);
  assert.match(staffMsg, /6-digit PIN/);
});
