import type { Firestore } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';
import type Stripe from 'stripe';

export type SubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'canceled'
  | 'unpaid'
  | 'incomplete'
  | 'none';

export interface TenantBillingSnapshot {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: SubscriptionStatus;
  seatCount: number;
  currentPeriodEnd: Timestamp | null;
  cancelAtPeriodEnd: boolean;
}

export const DEFAULT_FIRESTORE_DATABASE_ID =
  'ai-studio-goodenoughcolleg-a4fd536f-6929-4f6f-8d21-932e940519ab';
export const COMPANIES_COLLECTION = 'companies';
export const USER_MEMBERSHIPS_COLLECTION = 'user_memberships';
export const ADMINS_COLLECTION = 'admins';
export const STRIPE_EVENTS_COLLECTION = '_stripe_webhook_events';
export const SUPER_ADMIN_EMAIL = 'cjvasta@gmail.com';

const VALID_TENANT_ID_RE = /^[a-zA-Z0-9_-]{2,64}$/;

export function isValidTenantId(tenantId: unknown): tenantId is string {
  return typeof tenantId === 'string' && VALID_TENANT_ID_RE.test(tenantId.trim());
}

export function normalizeRequestedSeatQuantity(quantity: unknown): number {
  const num = typeof quantity === 'number' ? quantity : Number(quantity);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1 || num > 10000) {
    throw new HttpError(400, 'Seat quantity must be a whole number between 1 and 10,000.');
  }
  return num;
}

export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'HttpError';
  }
}

export function normalizeStripeSubscriptionStatus(
  rawStatus: string | null | undefined
): SubscriptionStatus {
  switch (rawStatus) {
    case 'active':
      return 'active';
    case 'trialing':
      return 'trialing';
    case 'past_due':
      return 'past_due';
    case 'canceled':
      return 'canceled';
    case 'unpaid':
      return 'unpaid';
    case 'incomplete':
    case 'incomplete_expired':
    case 'paused':
      return 'incomplete';
    default:
      return 'none';
  }
}

/**
 * Extracts `current_period_end` safely across both pre-2025 (top-level) and
 * Stripe API 2025+ (subscription item-level) Stripe Subscription shapes.
 */
export function extractSubscriptionPeriodEndSeconds(subscription: Stripe.Subscription): number | null {
  const subRecord = subscription as unknown as {
    current_period_end?: unknown;
    items?: { data?: Array<{ current_period_end?: unknown }> };
  };
  if (typeof subRecord.current_period_end === 'number' && Number.isFinite(subRecord.current_period_end)) {
    return subRecord.current_period_end;
  }
  const itemEnd = subRecord.items?.data?.[0]?.current_period_end;
  if (typeof itemEnd === 'number' && Number.isFinite(itemEnd)) {
    return itemEnd;
  }
  return null;
}

export function extractSubscriptionSeatCount(subscription: Stripe.Subscription): number {
  const status = normalizeStripeSubscriptionStatus(subscription.status);
  if (status === 'canceled') {
    return 0;
  }
  const items = subscription.items?.data ?? [];
  if (items.length === 0) return 0;
  return items.reduce((sum, item) => sum + (typeof item.quantity === 'number' ? item.quantity : 0), 0);
}

export function extractCustomerId(
  customer: string | Stripe.Customer | Stripe.DeletedCustomer | null | undefined
): string | null {
  if (!customer) return null;
  if (typeof customer === 'string') return customer;
  return customer.id || null;
}

export function buildBillingSnapshotFromSubscription(
  subscription: Stripe.Subscription
): TenantBillingSnapshot {
  const status = normalizeStripeSubscriptionStatus(subscription.status);
  const periodEndSeconds = extractSubscriptionPeriodEndSeconds(subscription);
  return {
    stripeCustomerId: extractCustomerId(subscription.customer),
    stripeSubscriptionId: subscription.id || null,
    subscriptionStatus: status,
    seatCount: extractSubscriptionSeatCount(subscription),
    currentPeriodEnd:
      periodEndSeconds !== null ? Timestamp.fromMillis(periodEndSeconds * 1000) : null,
    cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
  };
}

export function normalizeBaseAppUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return 'http://localhost:5173';
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

/**
 * Verifies whether a decoded Firebase Auth user has Super Admin or active `company_admin`
 * privileges for the specified `tenantId` (`companies/{tenantId}`).
 */
export async function assertTenantAdminAuthorized(
  db: Firestore,
  decodedToken: { uid: string; email?: string; email_verified?: boolean },
  tenantId: string
): Promise<{ companyData: Record<string, unknown>; isSuperAdmin: boolean }> {
  const companyRef = db.collection(COMPANIES_COLLECTION).doc(tenantId);
  const companySnap = await companyRef.get();
  if (!companySnap.exists) {
    throw new HttpError(404, `Tenant organization "${tenantId}" was not found.`);
  }
  const companyData = (companySnap.data() || {}) as Record<string, unknown>;

  // 1. Super Admin check (verified owner email or admins/{uid} doc)
  const isOwnerEmail =
    decodedToken.email_verified === true &&
    typeof decodedToken.email === 'string' &&
    decodedToken.email.toLowerCase() === SUPER_ADMIN_EMAIL;

  if (isOwnerEmail) {
    return { companyData, isSuperAdmin: true };
  }

  const adminDoc = await db.collection(ADMINS_COLLECTION).doc(decodedToken.uid).get();
  if (decodedToken.email_verified === true && adminDoc.exists) {
    return { companyData, isSuperAdmin: true };
  }

  // 2. Tenant Company Admin check via user_memberships/{uid}
  const membershipSnap = await db
    .collection(USER_MEMBERSHIPS_COLLECTION)
    .doc(decodedToken.uid)
    .get();
  if (!membershipSnap.exists) {
    throw new HttpError(403, 'You do not have administrator permissions for this organization.');
  }

  const membership = membershipSnap.data() as {
    companyId?: string;
    role?: string;
    status?: string;
  };
  if (
    membership.status !== 'active' ||
    membership.companyId !== tenantId ||
    membership.role !== 'company_admin'
  ) {
    throw new HttpError(403, 'Only an active Company Admin can manage billing and seats.');
  }

  return { companyData, isSuperAdmin: false };
}

/**
 * Resolves `tenantId` from metadata first, then falls back to finding the matching
 * `companies/{companyId}` document by `stripeSubscriptionId` or `stripeCustomerId`.
 */
export async function resolveTenantIdForStripeObject(
  db: Firestore,
  options: {
    metadata?: Stripe.Metadata | null;
    stripeSubscriptionId?: string | null;
    stripeCustomerId?: string | null;
  }
): Promise<string | null> {
  const metaTenant = options.metadata?.tenantId || options.metadata?.companyId;
  if (isValidTenantId(metaTenant)) {
    return metaTenant.trim();
  }

  if (options.stripeSubscriptionId) {
    const bySub = await db
      .collection(COMPANIES_COLLECTION)
      .where('stripeSubscriptionId', '==', options.stripeSubscriptionId)
      .limit(1)
      .get();
    if (!bySub.empty) {
      return bySub.docs[0].id;
    }
  }

  if (options.stripeCustomerId) {
    const byCust = await db
      .collection(COMPANIES_COLLECTION)
      .where('stripeCustomerId', '==', options.stripeCustomerId)
      .limit(1)
      .get();
    if (!byCust.empty) {
      return byCust.docs[0].id;
    }
  }

  return null;
}

/**
 * Writes server-authoritative billing fields to `companies/{tenantId}` via Admin SDK.
 */
export async function syncTenantBillingSnapshot(
  db: Firestore,
  tenantId: string,
  snapshot: Partial<TenantBillingSnapshot>
): Promise<void> {
  const updatePayload: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };

  if (snapshot.stripeCustomerId !== undefined) {
    updatePayload.stripeCustomerId = snapshot.stripeCustomerId;
  }
  if (snapshot.stripeSubscriptionId !== undefined) {
    updatePayload.stripeSubscriptionId = snapshot.stripeSubscriptionId;
  }
  if (snapshot.subscriptionStatus !== undefined) {
    updatePayload.subscriptionStatus = snapshot.subscriptionStatus;
  }
  if (snapshot.seatCount !== undefined) {
    updatePayload.seatCount = snapshot.seatCount;
  }
  if (snapshot.currentPeriodEnd !== undefined) {
    updatePayload.currentPeriodEnd = snapshot.currentPeriodEnd;
  }
  if (snapshot.cancelAtPeriodEnd !== undefined) {
    updatePayload.cancelAtPeriodEnd = snapshot.cancelAtPeriodEnd;
  }

  await db.collection(COMPANIES_COLLECTION).doc(tenantId).set(updatePayload, { merge: true });
}

/**
 * Idempotently handles verified Stripe webhook events and syncs tenant billing state.
 */
export async function processStripeWebhookEvent(
  db: Firestore,
  stripe: Stripe,
  event: Stripe.Event
): Promise<{ handled: boolean; duplicate?: boolean; tenantId?: string | null }> {
  const eventRef = db.collection(STRIPE_EVENTS_COLLECTION).doc(event.id);
  const existingEvent = await eventRef.get();
  if (existingEvent.exists) {
    return { handled: true, duplicate: true };
  }

  let tenantId: string | null = null;

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const customerId = extractCustomerId(session.customer);
      const subscriptionId =
        typeof session.subscription === 'string'
          ? session.subscription
          : session.subscription?.id || null;

      tenantId = await resolveTenantIdForStripeObject(db, {
        metadata: session.metadata,
        stripeSubscriptionId: subscriptionId,
        stripeCustomerId: customerId,
      });

      if (tenantId) {
        if (subscriptionId) {
          const subscription = await stripe.subscriptions.retrieve(subscriptionId);
          const snapshot = buildBillingSnapshotFromSubscription(subscription);
          await syncTenantBillingSnapshot(db, tenantId, snapshot);
        } else if (customerId) {
          await syncTenantBillingSnapshot(db, tenantId, {
            stripeCustomerId: customerId,
          });
        }
      }
      break;
    }

    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = extractCustomerId(subscription.customer);
      tenantId = await resolveTenantIdForStripeObject(db, {
        metadata: subscription.metadata,
        stripeSubscriptionId: subscription.id,
        stripeCustomerId: customerId,
      });

      if (tenantId) {
        const snapshot = buildBillingSnapshotFromSubscription(subscription);
        if (event.type === 'customer.subscription.deleted') {
          snapshot.subscriptionStatus = 'canceled';
          snapshot.seatCount = 0;
          snapshot.cancelAtPeriodEnd = false;
        }
        await syncTenantBillingSnapshot(db, tenantId, snapshot);
      }
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice & {
        subscription?: string | Stripe.Subscription | null;
        parent?: { subscription_details?: { subscription?: string | Stripe.Subscription | null } };
      };
      const customerId = extractCustomerId(invoice.customer);
      const rawSub =
        invoice.subscription ?? invoice.parent?.subscription_details?.subscription ?? null;
      const subscriptionId = typeof rawSub === 'string' ? rawSub : rawSub?.id || null;

      tenantId = await resolveTenantIdForStripeObject(db, {
        metadata: invoice.metadata,
        stripeSubscriptionId: subscriptionId,
        stripeCustomerId: customerId,
      });

      if (tenantId) {
        if (subscriptionId) {
          const subscription = await stripe.subscriptions.retrieve(subscriptionId);
          const snapshot = buildBillingSnapshotFromSubscription(subscription);
          // Ensure failed payment surfaces as past_due unless Stripe already moved to unpaid/canceled
          if (snapshot.subscriptionStatus === 'active' || snapshot.subscriptionStatus === 'trialing') {
            snapshot.subscriptionStatus = 'past_due';
          }
          await syncTenantBillingSnapshot(db, tenantId, snapshot);
        } else {
          await syncTenantBillingSnapshot(db, tenantId, {
            subscriptionStatus: 'past_due',
          });
        }
      }
      break;
    }

    default:
      // Unhandled event types still acknowledge cleanly
      return { handled: false, tenantId: null };
  }

  // Record processed event ID to guarantee idempotency across Stripe retries
  await eventRef.set({
    id: event.id,
    type: event.type,
    tenantId,
    processedAt: Timestamp.now(),
  });

  return { handled: true, duplicate: false, tenantId };
}
