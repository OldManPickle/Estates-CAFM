import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStripeCustomerDashboardUrl,
  bumpTemplateMinorVersion,
  DEFAULT_GLOBAL_SETTINGS,
  deriveTenantLifecycleStatus,
  filterActiveBroadcastsForContext,
  getEffectiveSeatCapacity,
  parseAndValidateStagingImport,
  resolveEffectiveFeatureFlags,
} from './platformAdminHelpers.ts';
import type { CompanyRecord, PlatformBroadcast } from '../types.ts';

test('deriveTenantLifecycleStatus distinguishes Active, Trial, Past Due, and Suspended cleanly', () => {
  const base: CompanyRecord = {
    id: 'co-1',
    name: 'Meridian Estates',
    code: 'MERIDIAN',
    status: 'active',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  assert.equal(deriveTenantLifecycleStatus({ ...base, status: 'suspended' }), 'Suspended');
  assert.equal(deriveTenantLifecycleStatus({ ...base, subscriptionStatus: 'past_due' }), 'Past Due');
  assert.equal(deriveTenantLifecycleStatus({ ...base, subscriptionStatus: 'trialing' }), 'Trial');
  assert.equal(deriveTenantLifecycleStatus({ ...base, planTier: 'trial' }), 'Trial');
  assert.equal(deriveTenantLifecycleStatus({ ...base, subscriptionStatus: 'active' }), 'Active');
});

test('getEffectiveSeatCapacity applies unexpired grace overrides and drops expired overrides', () => {
  const nowMs = Date.parse('2026-06-15T12:00:00Z');
  const activeGrace = getEffectiveSeatCapacity(
    {
      id: 'co-1',
      name: 'Test',
      code: 'TEST',
      status: 'active',
      seatCount: 5,
      graceSeatOverride: 3,
      graceSeatOverrideExpiresAt: '2026-07-01T00:00:00Z',
      createdAt: '',
      updatedAt: '',
    },
    nowMs
  );
  assert.equal(activeGrace.totalCapacity, 8);
  assert.equal(activeGrace.activeGraceSeats, 3);
  assert.equal(activeGrace.graceExpired, false);

  const expiredGrace = getEffectiveSeatCapacity(
    {
      id: 'co-1',
      name: 'Test',
      code: 'TEST',
      status: 'active',
      seatCount: 5,
      graceSeatOverride: 3,
      graceSeatOverrideExpiresAt: '2026-06-01T00:00:00Z',
      createdAt: '',
      updatedAt: '',
    },
    nowMs
  );
  assert.equal(expiredGrace.totalCapacity, 5);
  assert.equal(expiredGrace.activeGraceSeats, 0);
  assert.equal(expiredGrace.graceExpired, true);
});

test('bumpTemplateMinorVersion increments v1.0 -> v1.1 and Stripe deep link handles test/live modes', () => {
  assert.equal(bumpTemplateMinorVersion('v1.0'), 'v1.1');
  assert.equal(bumpTemplateMinorVersion('v2.9'), 'v2.10');
  assert.equal(
    buildStripeCustomerDashboardUrl('cus_ABC123', 'test'),
    'https://dashboard.stripe.com/test/customers/cus_ABC123'
  );
  assert.equal(
    buildStripeCustomerDashboardUrl('cus_ABC123', 'live'),
    'https://dashboard.stripe.com/customers/cus_ABC123'
  );
  assert.equal(buildStripeCustomerDashboardUrl('invalid'), null);
});

test('filterActiveBroadcastsForContext respects audience targeting and active schedule windows', () => {
  const nowMs = Date.parse('2026-06-15T12:00:00Z');
  const broadcasts: PlatformBroadcast[] = [
    {
      id: 'b-all',
      title: 'Maintenance',
      message: 'Tonight',
      severity: 'info',
      targetType: 'all',
      isActive: true,
      dismissible: true,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'b-admins',
      title: 'Admin Notice',
      message: 'Invoices updated',
      severity: 'warning',
      targetType: 'tenant_admins',
      isActive: true,
      dismissible: true,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'b-tenant',
      title: 'Specific',
      message: 'Only for co-1',
      severity: 'critical',
      targetType: 'specific_tenant',
      targetTenantId: 'co-1',
      isActive: true,
      dismissible: false,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'b-expired',
      title: 'Old',
      message: 'Expired',
      severity: 'info',
      targetType: 'all',
      endsAt: '2026-06-01T00:00:00Z',
      isActive: true,
      dismissible: true,
      createdAt: '',
      updatedAt: '',
    },
  ];

  const adminInCo1 = filterActiveBroadcastsForContext(broadcasts, {
    companyId: 'co-1',
    isCompanyAdmin: true,
    nowMs,
  });
  assert.deepEqual(
    adminInCo1.map((b) => b.id),
    ['b-all', 'b-admins', 'b-tenant']
  );

  const techInCo2 = filterActiveBroadcastsForContext(broadcasts, {
    companyId: 'co-2',
    isCompanyAdmin: false,
    nowMs,
  });
  assert.deepEqual(
    techInCo2.map((b) => b.id),
    ['b-all']
  );
});

test('resolveEffectiveFeatureFlags prioritizes tenant override over canary and global defaults', () => {
  const settings = {
    ...DEFAULT_GLOBAL_SETTINGS,
    featureFlags: {
      ...DEFAULT_GLOBAL_SETTINGS.featureFlags,
      betaModules: { enabledGlobally: false, canaryTenantId: 'co-canary' },
    },
  };

  const canaryCompany: CompanyRecord = {
    id: 'co-canary',
    name: 'Canary',
    code: 'CANARY',
    status: 'active',
    createdAt: '',
    updatedAt: '',
    featureFlags: { poModule: false },
  };

  const resolved = resolveEffectiveFeatureFlags(settings, canaryCompany);
  assert.equal(resolved.betaModules, true);
  assert.equal(resolved.poModule, false);
  assert.equal(resolved.qrReactivePortal, true);
});

test('parseAndValidateStagingImport validates CSV rows and flags duplicates & missing required fields', () => {
  const csv = [
    'assetCode,assetDescription,building,location,assetSystem,ppmFrequency,sfg20Code',
    'AHU-01,Main Supply AHU,West Wing,Roof Plant,HVAC,Quarterly,03-01',
    'AHU-01,Duplicate AHU,West Wing,Roof Plant,HVAC,Quarterly,03-01',
    ',Missing Code Boiler,East Wing,Basement,Heating,Annual,05-01',
  ].join('\n');

  const res = parseAndValidateStagingImport(csv, 'csv');
  assert.equal(res.rows.length, 3);
  assert.equal(res.validCount, 1);
  assert.equal(res.invalidCount, 2);
  assert.equal(res.rows[0].valid, true);
  assert.match(res.rows[1].errors[0], /Duplicate assetCode/);
  assert.match(res.rows[2].errors[0], /Missing assetCode/);
});
