import test from 'node:test';
import assert from 'node:assert/strict';
import type { Firestore } from 'firebase-admin/firestore';
import type Stripe from 'stripe';
import {
  HttpError,
  buildBillingSnapshotFromSubscription,
  extractSubscriptionPeriodEndSeconds,
  isValidTenantId,
  normalizeBaseAppUrl,
  normalizeRequestedSeatQuantity,
  normalizeStripeSubscriptionStatus,
  processStripeWebhookEvent,
} from '../billing';

function createMockFirestore() {
  const store = new Map<string, Record<string, unknown>>();
  const db = {
    collection(colName: string) {
      return {
        doc(docId: string) {
          const key = `${colName}/${docId}`;
          return {
            id: docId,
            async get() {
              const data = store.get(key);
              return {
                id: docId,
                exists: data !== undefined,
                data: () => data,
              };
            },
            async set(payload: Record<string, unknown>, opts?: { merge?: boolean }) {
              const prev = opts?.merge ? store.get(key) || {} : {};
              store.set(key, { ...prev, ...payload });
            },
          };
        },
        where(field: string, _op: string, value: unknown) {
          return {
            limit() {
              return {
                async get() {
                  const matches: Array<{ id: string; data: () => Record<string, unknown> }> = [];
                  for (const [k, v] of store.entries()) {
                    if (k.startsWith(`${colName}/`) && v[field] === value) {
                      matches.push({ id: k.slice(colName.length + 1), data: () => v });
                      break;
                    }
                  }
                  return { empty: matches.length === 0, docs: matches };
                },
              };
            },
          };
        },
      };
    },
  };
  return { db: db as unknown as Firestore, store };
}

test('isValidTenantId and normalizeRequestedSeatQuantity enforce safe bounds', () => {
  assert.equal(isValidTenantId('goodenough'), true);
  assert.equal(isValidTenantId('co-oakridge-7ab1'), true);
  assert.equal(isValidTenantId('x'), false);
  assert.equal(isValidTenantId('bad/path'), false);

  assert.equal(normalizeRequestedSeatQuantity(1), 1);
  assert.equal(normalizeRequestedSeatQuantity('12'), 12);
  assert.throws(() => normalizeRequestedSeatQuantity(0), HttpError);
  assert.throws(() => normalizeRequestedSeatQuantity(-3), HttpError);
  assert.throws(() => normalizeRequestedSeatQuantity(2.5), HttpError);
});

test('normalizeStripeSubscriptionStatus and normalizeBaseAppUrl handle edge cases', () => {
  assert.equal(normalizeStripeSubscriptionStatus('active'), 'active');
  assert.equal(normalizeStripeSubscriptionStatus('trialing'), 'trialing');
  assert.equal(normalizeStripeSubscriptionStatus('past_due'), 'past_due');
  assert.equal(normalizeStripeSubscriptionStatus('canceled'), 'canceled');
  assert.equal(normalizeStripeSubscriptionStatus('unpaid'), 'unpaid');
  assert.equal(normalizeStripeSubscriptionStatus('incomplete_expired'), 'incomplete');
  assert.equal(normalizeStripeSubscriptionStatus(undefined), 'none');

  assert.equal(normalizeBaseAppUrl('https://estatescafm.com///'), 'https://estatescafm.com');
  assert.equal(normalizeBaseAppUrl(''), 'http://localhost:5173');
});

test('buildBillingSnapshotFromSubscription reads both legacy top-level and 2025 item-level period end', () => {
  const legacySub = {
    id: 'sub_legacy_1',
    customer: 'cus_123',
    status: 'active',
    current_period_end: 1767225600,
    cancel_at_period_end: false,
    items: { data: [{ id: 'si_1', quantity: 5 }] },
  } as unknown as Stripe.Subscription;

  assert.equal(extractSubscriptionPeriodEndSeconds(legacySub), 1767225600);
  const legacySnap = buildBillingSnapshotFromSubscription(legacySub);
  assert.equal(legacySnap.seatCount, 5);
  assert.equal(legacySnap.subscriptionStatus, 'active');
  assert.equal(legacySnap.currentPeriodEnd?.toMillis(), 1767225600 * 1000);

  const v2025Sub = {
    id: 'sub_v2025_2',
    customer: 'cus_456',
    status: 'trialing',
    cancel_at_period_end: true,
    items: { data: [{ id: 'si_2', quantity: 10, current_period_end: 1770000000 }] },
  } as unknown as Stripe.Subscription;

  assert.equal(extractSubscriptionPeriodEndSeconds(v2025Sub), 1770000000);
  const v2025Snap = buildBillingSnapshotFromSubscription(v2025Sub);
  assert.equal(v2025Snap.seatCount, 10);
  assert.equal(v2025Snap.cancelAtPeriodEnd, true);
});

test('processStripeWebhookEvent handles subscription updates, failures, deletions, and idempotency', async () => {
  const { db, store } = createMockFirestore();
  store.set('companies/co-acme-01', {
    id: 'co-acme-01',
    name: 'Acme Estates',
    code: 'ACME-01',
    status: 'active',
  });

  const mockStripe = {
    subscriptions: {
      async retrieve(id: string) {
        return {
          id,
          customer: 'cus_acme_1',
          status: 'active',
          cancel_at_period_end: false,
          items: { data: [{ id: 'si_1', quantity: 6, current_period_end: 1769904000 }] },
        } as unknown as Stripe.Subscription;
      },
    },
  } as unknown as Stripe;

  // 1. checkout.session.completed syncs all 6 billing fields
  const checkoutEvent = {
    id: 'evt_checkout_1',
    type: 'checkout.session.completed',
    data: {
      object: {
        customer: 'cus_acme_1',
        subscription: 'sub_acme_1',
        metadata: { tenantId: 'co-acme-01' },
      },
    },
  } as unknown as Stripe.Event;

  const firstRes = await processStripeWebhookEvent(db, mockStripe, checkoutEvent);
  assert.equal(firstRes.handled, true);
  assert.equal(firstRes.duplicate, false);
  assert.equal(firstRes.tenantId, 'co-acme-01');
  const afterCheckout = store.get('companies/co-acme-01');
  assert.equal(afterCheckout?.stripeCustomerId, 'cus_acme_1');
  assert.equal(afterCheckout?.stripeSubscriptionId, 'sub_acme_1');
  assert.equal(afterCheckout?.subscriptionStatus, 'active');
  assert.equal(afterCheckout?.seatCount, 6);

  // 2. Duplicate delivery of same event ID is safely ignored
  const dupRes = await processStripeWebhookEvent(db, mockStripe, checkoutEvent);
  assert.equal(dupRes.duplicate, true);

  // 3. invoice.payment_failed surfaces past_due
  const failEvent = {
    id: 'evt_fail_2',
    type: 'invoice.payment_failed',
    data: {
      object: {
        customer: 'cus_acme_1',
        subscription: 'sub_acme_1',
        metadata: {},
      },
    },
  } as unknown as Stripe.Event;
  await processStripeWebhookEvent(db, mockStripe, failEvent);
  assert.equal(store.get('companies/co-acme-01')?.subscriptionStatus, 'past_due');

  // 4. customer.subscription.deleted cancels subscription and sets seatCount to 0
  const deleteEvent = {
    id: 'evt_del_3',
    type: 'customer.subscription.deleted',
    data: {
      object: {
        id: 'sub_acme_1',
        customer: 'cus_acme_1',
        status: 'canceled',
        cancel_at_period_end: false,
        metadata: { tenantId: 'co-acme-01' },
        items: { data: [{ id: 'si_1', quantity: 6 }] },
      },
    },
  } as unknown as Stripe.Event;
  await processStripeWebhookEvent(db, mockStripe, deleteEvent);
  assert.equal(store.get('companies/co-acme-01')?.subscriptionStatus, 'canceled');
  assert.equal(store.get('companies/co-acme-01')?.seatCount, 0);
});
