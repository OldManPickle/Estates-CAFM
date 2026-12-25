import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret, defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import Stripe from 'stripe';
import {
  DEFAULT_FIRESTORE_DATABASE_ID,
  HttpError,
  assertTenantAdminAuthorized,
  buildBillingSnapshotFromSubscription,
  isValidTenantId,
  normalizeBaseAppUrl,
  normalizeRequestedSeatQuantity,
  processStripeWebhookEvent,
  syncTenantBillingSnapshot,
} from './billing';

// Firebase Secret Manager bindings (never hardcode secrets in source)
const STRIPE_SECRET_KEY = defineSecret('STRIPE_SECRET_KEY');
const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET');
const STRIPE_PRICE_ID = defineSecret('STRIPE_PRICE_ID');

// Non-secret runtime parameters (overridable via functions/.env.local or Firebase deploy params)
const APP_URL = defineString('APP_URL', { default: 'http://localhost:5173' });
const FIRESTORE_DATABASE_ID = defineString('FIRESTORE_DATABASE_ID', {
  default: DEFAULT_FIRESTORE_DATABASE_ID,
});

const FUNCTION_REGION = 'europe-west2';

function getAdminApp() {
  return getApps().length > 0 ? getApps()[0] : initializeApp();
}

function getDb() {
  const dbId = (process.env.FIRESTORE_DATABASE_ID || FIRESTORE_DATABASE_ID.value() || '').trim();
  return getFirestore(getAdminApp(), dbId || DEFAULT_FIRESTORE_DATABASE_ID);
}

function getStripeClient(): Stripe {
  const secretKey = (process.env.STRIPE_SECRET_KEY || STRIPE_SECRET_KEY.value() || '').trim();
  if (!secretKey) {
    throw new HttpError(500, 'Stripe secret key is not configured on the server.');
  }
  return new Stripe(secretKey);
}

function getStripePriceId(): string {
  const priceId = (process.env.STRIPE_PRICE_ID || STRIPE_PRICE_ID.value() || '').trim();
  if (!priceId || priceId.includes('REPLACE') || priceId.includes('XXXXX')) {
    throw new HttpError(
      500,
      'STRIPE_PRICE_ID is not configured. Set your Stripe per-seat recurring Price ID in Firebase Secrets.'
    );
  }
  return priceId;
}

function getAppUrl(): string {
  return normalizeBaseAppUrl(process.env.APP_URL || APP_URL.value());
}

async function authenticateBearerToken(authorizationHeader: string | undefined) {
  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    throw new HttpError(401, 'Missing Authorization Bearer token.');
  }
  const idToken = authorizationHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    throw new HttpError(401, 'Empty Authorization Bearer token.');
  }
  try {
    return await getAuth(getAdminApp()).verifyIdToken(idToken);
  } catch (err) {
    logger.warn('Firebase ID token verification failed', err);
    throw new HttpError(401, 'Invalid or expired authentication token.');
  }
}

function sendErrorResponse(
  res: { status: (code: number) => { json: (body: unknown) => void } },
  err: unknown
) {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Internal server error';
  logger.error('Billing endpoint error', err);
  res.status(500).json({ error: message });
}

/**
 * 1. createCheckoutSession
 * Verifies Firebase Auth + tenant admin permissions, finds or creates a Stripe Customer
 * bound to `tenantId`, and returns a Stripe Checkout URL in `subscription` mode.
 */
export const createCheckoutSession = onRequest(
  {
    region: FUNCTION_REGION,
    cors: true,
    secrets: [STRIPE_SECRET_KEY, STRIPE_PRICE_ID],
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed. Use POST.' });
      return;
    }

    try {
      const decoded = await authenticateBearerToken(req.headers.authorization);
      const { tenantId, quantity } = (req.body || {}) as {
        tenantId?: unknown;
        quantity?: unknown;
      };

      if (!isValidTenantId(tenantId)) {
        throw new HttpError(400, 'A valid tenantId is required.');
      }
      const seatQuantity = normalizeRequestedSeatQuantity(quantity ?? 1);

      const db = getDb();
      const { companyData } = await assertTenantAdminAuthorized(db, decoded, tenantId);
      const stripe = getStripeClient();
      const priceId = getStripePriceId();
      const appUrl = getAppUrl();

      let stripeCustomerId =
        typeof companyData.stripeCustomerId === 'string' && companyData.stripeCustomerId.trim()
          ? companyData.stripeCustomerId.trim()
          : null;

      if (!stripeCustomerId) {
        const customer = await stripe.customers.create({
          name: typeof companyData.name === 'string' ? companyData.name : tenantId,
          email: decoded.email || undefined,
          metadata: {
            tenantId,
            companyId: tenantId,
          },
        });
        stripeCustomerId = customer.id;
        await syncTenantBillingSnapshot(db, tenantId, { stripeCustomerId });
      } else {
        // Ensure customer metadata always carries tenantId for webhook reconciliation
        await stripe.customers.update(stripeCustomerId, {
          metadata: {
            tenantId,
            companyId: tenantId,
          },
        });
      }

      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer: stripeCustomerId,
        line_items: [
          {
            price: priceId,
            quantity: seatQuantity,
          },
        ],
        allow_promotion_codes: true,
        metadata: {
          tenantId,
          companyId: tenantId,
        },
        subscription_data: {
          metadata: {
            tenantId,
            companyId: tenantId,
          },
        },
        success_url: `${appUrl}/?billing=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appUrl}/?billing=canceled`,
      });

      if (!session.url) {
        throw new HttpError(500, 'Stripe Checkout did not return a redirect URL.');
      }

      res.status(200).json({
        url: session.url,
        sessionId: session.id,
      });
    } catch (err) {
      sendErrorResponse(res, err);
    }
  }
);

/**
 * 2. createPortalSession
 * Verifies Firebase Auth + tenant admin permissions and returns a Stripe Billing Portal URL.
 */
export const createPortalSession = onRequest(
  {
    region: FUNCTION_REGION,
    cors: true,
    secrets: [STRIPE_SECRET_KEY],
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed. Use POST.' });
      return;
    }

    try {
      const decoded = await authenticateBearerToken(req.headers.authorization);
      const { tenantId } = (req.body || {}) as { tenantId?: unknown };

      if (!isValidTenantId(tenantId)) {
        throw new HttpError(400, 'A valid tenantId is required.');
      }

      const db = getDb();
      const { companyData } = await assertTenantAdminAuthorized(db, decoded, tenantId);
      const stripeCustomerId =
        typeof companyData.stripeCustomerId === 'string' && companyData.stripeCustomerId.trim()
          ? companyData.stripeCustomerId.trim()
          : null;

      if (!stripeCustomerId) {
        throw new HttpError(
          400,
          'No Stripe billing profile exists for this organization yet. Please subscribe first.'
        );
      }

      const stripe = getStripeClient();
      const appUrl = getAppUrl();

      const portalSession = await stripe.billingPortal.sessions.create({
        customer: stripeCustomerId,
        return_url: `${appUrl}/?billing=portal_return`,
      });

      res.status(200).json({ url: portalSession.url });
    } catch (err) {
      sendErrorResponse(res, err);
    }
  }
);

/**
 * 3. updateSubscriptionSeats
 * Verifies Firebase Auth + tenant admin permissions and updates the Stripe subscription
 * seat quantity with `proration_behavior: 'create_prorations'`, then syncs Firestore.
 */
export const updateSubscriptionSeats = onRequest(
  {
    region: FUNCTION_REGION,
    cors: true,
    secrets: [STRIPE_SECRET_KEY, STRIPE_PRICE_ID],
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed. Use POST.' });
      return;
    }

    try {
      const decoded = await authenticateBearerToken(req.headers.authorization);
      const { tenantId, quantity } = (req.body || {}) as {
        tenantId?: unknown;
        quantity?: unknown;
      };

      if (!isValidTenantId(tenantId)) {
        throw new HttpError(400, 'A valid tenantId is required.');
      }
      const nextQuantity = normalizeRequestedSeatQuantity(quantity);

      const db = getDb();
      const { companyData } = await assertTenantAdminAuthorized(db, decoded, tenantId);
      const stripeSubscriptionId =
        typeof companyData.stripeSubscriptionId === 'string' &&
        companyData.stripeSubscriptionId.trim()
          ? companyData.stripeSubscriptionId.trim()
          : null;

      if (!stripeSubscriptionId) {
        throw new HttpError(
          400,
          'This organization does not have an active Stripe subscription yet. Start a subscription first.'
        );
      }

      const stripe = getStripeClient();
      const configuredPriceId = (
        process.env.STRIPE_PRICE_ID ||
        STRIPE_PRICE_ID.value() ||
        ''
      ).trim();

      const existingSub = await stripe.subscriptions.retrieve(stripeSubscriptionId);
      if (existingSub.status === 'canceled' || existingSub.status === 'incomplete_expired') {
        throw new HttpError(
          400,
          'Cannot update seats on a canceled subscription. Please start a new subscription.'
        );
      }

      const targetItem =
        existingSub.items.data.find((item) => item.price?.id === configuredPriceId) ||
        existingSub.items.data[0];

      if (!targetItem) {
        throw new HttpError(500, 'Stripe subscription has no billable seat item to update.');
      }

      const updatedSub = await stripe.subscriptions.update(stripeSubscriptionId, {
        items: [
          {
            id: targetItem.id,
            quantity: nextQuantity,
          },
        ],
        proration_behavior: 'create_prorations',
      });

      const snapshot = buildBillingSnapshotFromSubscription(updatedSub);
      await syncTenantBillingSnapshot(db, tenantId, snapshot);

      res.status(200).json({
        stripeCustomerId: snapshot.stripeCustomerId,
        stripeSubscriptionId: snapshot.stripeSubscriptionId,
        subscriptionStatus: snapshot.subscriptionStatus,
        seatCount: snapshot.seatCount,
        currentPeriodEnd: snapshot.currentPeriodEnd
          ? snapshot.currentPeriodEnd.toDate().toISOString()
          : null,
        cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
      });
    } catch (err) {
      sendErrorResponse(res, err);
    }
  }
);

/**
 * 4. stripeWebhook
 * Verifies raw request body signature with `STRIPE_WEBHOOK_SECRET`, rejects invalid
 * signatures with HTTP 400, and idempotently syncs subscription entitlements to Firestore.
 */
export const stripeWebhook = onRequest(
  {
    region: FUNCTION_REGION,
    cors: false,
    secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET],
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }

    const signature = req.headers['stripe-signature'];
    const webhookSecret = (
      process.env.STRIPE_WEBHOOK_SECRET ||
      STRIPE_WEBHOOK_SECRET.value() ||
      ''
    ).trim();

    if (!signature || typeof signature !== 'string') {
      res.status(400).json({ error: 'Missing stripe-signature header.' });
      return;
    }
    if (!webhookSecret) {
      logger.error('STRIPE_WEBHOOK_SECRET is not configured.');
      res.status(500).json({ error: 'Webhook secret not configured.' });
      return;
    }

    let event: Stripe.Event;
    let stripe: Stripe;
    try {
      stripe = getStripeClient();
      // Firebase Cloud Functions provides req.rawBody as a Buffer for signature verification
      const rawBody = req.rawBody;
      if (!rawBody) {
        res.status(400).json({ error: 'Missing raw request body for Stripe signature verification.' });
        return;
      }
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid Stripe webhook signature.';
      logger.warn('Stripe webhook signature verification failed:', msg);
      res.status(400).json({ error: `Webhook signature verification failed: ${msg}` });
      return;
    }

    try {
      const db = getDb();
      const result = await processStripeWebhookEvent(db, stripe, event);
      res.status(200).json({
        received: true,
        eventId: event.id,
        type: event.type,
        ...result,
      });
    } catch (err) {
      logger.error('Failed processing verified Stripe webhook event', {
        eventId: event.id,
        type: event.type,
        err,
      });
      res.status(500).json({ error: 'Failed to process Stripe webhook event.' });
    }
  }
);
