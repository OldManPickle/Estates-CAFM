import type { Request, Response } from '@google-cloud/functions-framework';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import Stripe from 'stripe';

// ============================================================================
// Firebase Admin & Named Firestore Database Setup
// ============================================================================
const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  'ai-studio-goodenoughcolleg-a4fd536f-6929-4f6f-8d21-932e940519ab';
const DEFAULT_COMPANY_ID = 'goodenough';
const SUPER_ADMIN_EMAIL = 'cjvasta@gmail.com';
const DEFAULT_APP_URL = process.env.APP_URL || 'https://estatescafm.com';

const adminApp = getApps().length > 0 ? getApps()[0] : initializeApp();
const adminAuth = getAuth(adminApp);
const db = getFirestore(adminApp, FIRESTORE_DATABASE_ID);

type NormalizedSubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'canceled'
  | 'unpaid'
  | 'incomplete'
  | 'none';

interface CompanyDoc {
  id: string;
  name: string;
  code: string;
  status: 'active' | 'suspended';
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  subscriptionStatus?: NormalizedSubscriptionStatus;
  seatCount?: number;
  currentPeriodEnd?: Timestamp | string | null;
  cancelAtPeriodEnd?: boolean;
  billingUpdatedAt?: string;
}

// ============================================================================
// Stripe Client & Environment Helpers (Never Hardcode Secrets)
// ============================================================================
function getStripeClient(): Stripe {
  const key = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!key) {
    throw new Error('STRIPE_SECRET_KEY secret is not configured.');
  }
  return new Stripe(key);
}

function getStripePriceId(): string {
  const priceId = (process.env.STRIPE_PRICE_ID || '').trim();
  if (!priceId) {
    throw new Error('STRIPE_PRICE_ID secret is not configured.');
  }
  return priceId;
}

function getStripeWebhookSecret(): string {
  const secret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  if (!secret) {
    throw new Error('STRIPE_WEBHOOK_SECRET secret is not configured.');
  }
  return secret;
}

// ============================================================================
// CORS & Request Helpers
// ============================================================================
function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') return true;
    if (host === 'estatescafm.com' || host === 'www.estatescafm.com') return true;
    if (
      host.endsWith('.estatescafm.com') ||
      host.endsWith('.run.app') ||
      host.endsWith('.web.app') ||
      host.endsWith('.firebaseapp.com') ||
      host.endsWith('.googleusercontent.com') ||
      host.endsWith('.aistudio.google.com')
    ) {
      return parsed.protocol === 'https:';
    }
    return false;
  } catch {
    return false;
  }
}

function applyCors(req: Request, res: Response): boolean {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '3600');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return true;
  }
  return false;
}

function resolveReturnBaseUrl(req: Request, requestedOrigin?: unknown): string {
  const candidate =
    typeof requestedOrigin === 'string' && requestedOrigin.trim()
      ? requestedOrigin.trim()
      : typeof req.headers.origin === 'string'
        ? req.headers.origin.trim()
        : '';

  if (candidate && isAllowedOrigin(candidate)) {
    return candidate.replace(/\/+$/, '');
  }
  return DEFAULT_APP_URL.replace(/\/+$/, '');
}

function isValidCompanyId(companyId: unknown): companyId is string {
  return (
    typeof companyId === 'string' &&
    companyId.length >= 2 &&
    companyId.length <= 64 &&
    /^[a-zA-Z0-9_-]+$/.test(companyId)
  );
}

// ============================================================================
// Authentication & Tenant Authorization Helpers
// ============================================================================
async function verifyCaller(req: Request): Promise<DecodedIdToken> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    throw Object.assign(new Error('Missing or invalid Authorization Bearer token.'), {
      statusCode: 401,
    });
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    throw Object.assign(new Error('Empty Authorization Bearer token.'), { statusCode: 401 });
  }
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    throw Object.assign(new Error('Invalid or expired Firebase ID token.'), { statusCode: 401 });
  }
}

async function assertCompanyBillingAdmin(
  decoded: DecodedIdToken,
  companyId: string
): Promise<void> {
  if (decoded.email_verified === true && decoded.email === SUPER_ADMIN_EMAIL) {
    return;
  }
  const adminDoc = await db.collection('admins').doc(decoded.uid).get();
  if (decoded.email_verified === true && adminDoc.exists) {
    return;
  }

  const membershipSnap = await db.collection('user_memberships').doc(decoded.uid).get();
  if (!membershipSnap.exists) {
    throw Object.assign(new Error('Administrator rights required for company billing.'), {
      statusCode: 403,
    });
  }
  const membership = membershipSnap.data() || {};
  const isAuthorized =
    membership.status === 'active' &&
    membership.companyId === companyId &&
    membership.role === 'company_admin';

  if (!isAuthorized) {
    throw Object.assign(
      new Error('Only a Company Administrator or Platform Super Admin can manage billing.'),
      { statusCode: 403 }
    );
  }
}

// ============================================================================
// Server-Side Active User Counting & Firestore Billing Sync
// ============================================================================
async function countActiveCompanyUsers(companyId: string): Promise<number> {
  const collectionRef =
    companyId === DEFAULT_COMPANY_ID
      ? db.collection('team_members')
      : db.collection('companies').doc(companyId).collection('team_members');

  const snap = await collectionRef.get();
  let activeCount = 0;
  snap.forEach((docSnap) => {
    const data = docSnap.data();
    if (data?.status !== 'suspended') {
      activeCount += 1;
    }
  });
  return activeCount;
}

function normalizeStripeStatus(
  status?: Stripe.Subscription.Status | string | null
): NormalizedSubscriptionStatus {
  switch (status) {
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

function extractSubscriptionSeatCount(subscription: Stripe.Subscription): number {
  const configuredPriceId = (process.env.STRIPE_PRICE_ID || '').trim();
  const matchedItem =
    subscription.items.data.find((item) => item.price?.id === configuredPriceId) ||
    subscription.items.data[0];
  return typeof matchedItem?.quantity === 'number' && matchedItem.quantity >= 0
    ? matchedItem.quantity
    : 0;
}

async function syncSubscriptionToCompanyDoc(
  companyId: string,
  subscription: Stripe.Subscription
): Promise<{
  stripeCustomerId: string | null;
  stripeSubscriptionId: string;
  subscriptionStatus: NormalizedSubscriptionStatus;
  seatCount: number;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}> {
  const stripeCustomerId =
    typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer?.id || null;
  const subscriptionStatus = normalizeStripeStatus(subscription.status);
  const seatCount =
    subscriptionStatus === 'canceled' ? 0 : extractSubscriptionSeatCount(subscription);
  const periodEndIso =
    typeof subscription.current_period_end === 'number'
      ? new Date(subscription.current_period_end * 1000).toISOString()
      : null;
  const cancelAtPeriodEnd = Boolean(subscription.cancel_at_period_end);
  const nowIso = new Date().toISOString();

  await db
    .collection('companies')
    .doc(companyId)
    .set(
      {
        stripeCustomerId,
        stripeSubscriptionId: subscription.id,
        subscriptionStatus,
        seatCount,
        currentPeriodEnd: periodEndIso,
        cancelAtPeriodEnd,
        billingUpdatedAt: nowIso,
      },
      { merge: true }
    );

  return {
    stripeCustomerId,
    stripeSubscriptionId: subscription.id,
    subscriptionStatus,
    seatCount,
    currentPeriodEnd: periodEndIso,
    cancelAtPeriodEnd,
  };
}

async function findCompanyIdForStripeCustomer(customerId: string): Promise<string | null> {
  if (!customerId) return null;
  const snap = await db
    .collection('companies')
    .where('stripeCustomerId', '==', customerId)
    .limit(1)
    .get();
  if (snap.empty) return null;
  return snap.docs[0].id;
}

function isRealCustomerEmail(email?: string | null): boolean {
  if (!email) return false;
  const lower = email.trim().toLowerCase();
  return Boolean(lower && !lower.endsWith('@ppm-tracker.local') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lower));
}

async function ensureStripeCustomerForCompany(
  stripe: Stripe,
  companyId: string,
  company: CompanyDoc,
  callerEmail?: string | null
): Promise<string> {
  if (company.stripeCustomerId) {
    try {
      const existing = await stripe.customers.retrieve(company.stripeCustomerId);
      if (!('deleted' in existing) || !existing.deleted) {
        return existing.id;
      }
    } catch {
      // Customer ID might belong to a different Stripe mode (test vs live); recreate below
    }
  }

  const created = await stripe.customers.create({
    name: company.name,
    email: isRealCustomerEmail(callerEmail) ? callerEmail!.trim() : undefined,
    metadata: {
      companyId,
      companyCode: company.code || '',
    },
  });

  await db
    .collection('companies')
    .doc(companyId)
    .set(
      {
        stripeCustomerId: created.id,
        billingUpdatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

  return created.id;
}

function sendError(res: Response, err: unknown): void {
  const statusCode =
    typeof err === 'object' &&
    err !== null &&
    'statusCode' in err &&
    typeof (err as { statusCode?: unknown }).statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : 500;
  const message = err instanceof Error ? err.message : 'Unexpected billing server error.';
  if (statusCode >= 500) {
    console.error('[Stripe Billing Error]', err);
  }
  res.status(statusCode).json({ error: message });
}

// ============================================================================
// 1. createCheckoutSession
// Counts the company's real active users in Firestore and creates a locked
// Stripe Checkout Session for exact quantity = max(1, activeUsers).
// ============================================================================
export async function createCheckoutSession(req: Request, res: Response): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const decoded = await verifyCaller(req);
    const body = (req.body || {}) as { companyId?: string; returnOrigin?: string };
    const companyId = body.companyId;
    if (!isValidCompanyId(companyId)) {
      res.status(400).json({ error: 'Valid companyId is required.' });
      return;
    }

    await assertCompanyBillingAdmin(decoded, companyId);

    const companySnap = await db.collection('companies').doc(companyId).get();
    if (!companySnap.exists) {
      res.status(404).json({ error: 'Company workspace not found.' });
      return;
    }
    const company = companySnap.data() as CompanyDoc;

    const stripe = getStripeClient();
    const priceId = getStripePriceId();
    const activeUserCount = await countActiveCompanyUsers(companyId);
    const billableSeats = Math.max(1, activeUserCount);
    const customerId = await ensureStripeCustomerForCompany(
      stripe,
      companyId,
      company,
      decoded.email
    );

    // If the company already has an active/trialing subscription, open Billing Portal instead of double-charging
    if (
      company.stripeSubscriptionId &&
      (company.subscriptionStatus === 'active' || company.subscriptionStatus === 'trialing')
    ) {
      const returnBase = resolveReturnBaseUrl(req, body.returnOrigin);
      const portal = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${returnBase}/?billing=portal_return&companyId=${encodeURIComponent(companyId)}`,
      });
      res.status(200).json({
        url: portal.url,
        mode: 'portal',
        activeUserCount,
        billableSeats,
      });
      return;
    }

    const returnBase = resolveReturnBaseUrl(req, body.returnOrigin);
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [
        {
          price: priceId,
          quantity: billableSeats,
        },
      ],
      allow_promotion_codes: true,
      client_reference_id: companyId,
      metadata: {
        companyId,
        companyCode: company.code || '',
        activeUserCount: String(activeUserCount),
        billableSeats: String(billableSeats),
      },
      subscription_data: {
        metadata: {
          companyId,
          companyCode: company.code || '',
        },
      },
      success_url: `${returnBase}/?billing=success&companyId=${encodeURIComponent(companyId)}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${returnBase}/?billing=canceled&companyId=${encodeURIComponent(companyId)}`,
    });

    res.status(200).json({
      url: session.url,
      mode: 'checkout',
      activeUserCount,
      billableSeats,
    });
  } catch (err) {
    sendError(res, err);
  }
}

// ============================================================================
// 2. createPortalSession
// Opens Stripe Billing Portal for the company admin to manage cards, download
// VAT invoices, or cancel/resume their subscription.
// ============================================================================
export async function createPortalSession(req: Request, res: Response): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const decoded = await verifyCaller(req);
    const body = (req.body || {}) as { companyId?: string; returnOrigin?: string };
    const companyId = body.companyId;
    if (!isValidCompanyId(companyId)) {
      res.status(400).json({ error: 'Valid companyId is required.' });
      return;
    }

    await assertCompanyBillingAdmin(decoded, companyId);

    const companySnap = await db.collection('companies').doc(companyId).get();
    if (!companySnap.exists) {
      res.status(404).json({ error: 'Company workspace not found.' });
      return;
    }
    const company = companySnap.data() as CompanyDoc;

    const stripe = getStripeClient();
    const customerId = await ensureStripeCustomerForCompany(
      stripe,
      companyId,
      company,
      decoded.email
    );
    const returnBase = resolveReturnBaseUrl(req, body.returnOrigin);

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${returnBase}/?billing=portal_return&companyId=${encodeURIComponent(companyId)}`,
    });

    res.status(200).json({ url: portalSession.url });
  } catch (err) {
    sendError(res, err);
  }
}

// ============================================================================
// 3. syncCompanySubscriptionSeats
// Automatically called whenever a Company Admin adds or removes a user (or clicks
// Sync Seats). Counts the real active users in Firestore server-side and updates
// the Stripe subscription item quantity with automatic proration.
// ============================================================================
export async function syncCompanySubscriptionSeats(req: Request, res: Response): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const decoded = await verifyCaller(req);
    const body = (req.body || {}) as { companyId?: string };
    const companyId = body.companyId;
    if (!isValidCompanyId(companyId)) {
      res.status(400).json({ error: 'Valid companyId is required.' });
      return;
    }

    await assertCompanyBillingAdmin(decoded, companyId);

    const companySnap = await db.collection('companies').doc(companyId).get();
    if (!companySnap.exists) {
      res.status(404).json({ error: 'Company workspace not found.' });
      return;
    }
    const company = companySnap.data() as CompanyDoc;
    const activeUserCount = await countActiveCompanyUsers(companyId);
    const targetSeats = Math.max(1, activeUserCount);

    if (!company.stripeSubscriptionId) {
      res.status(200).json({
        synced: false,
        reason: 'no_subscription',
        activeUserCount,
        seatCount: company.seatCount ?? 0,
        targetSeats,
        subscriptionStatus: company.subscriptionStatus || 'none',
      });
      return;
    }

    const stripe = getStripeClient();
    const subscription = await stripe.subscriptions.retrieve(company.stripeSubscriptionId);
    const normalizedStatus = normalizeStripeStatus(subscription.status);

    if (normalizedStatus !== 'active' && normalizedStatus !== 'trialing') {
      const syncedState = await syncSubscriptionToCompanyDoc(companyId, subscription);
      res.status(200).json({
        synced: false,
        reason: 'subscription_not_active',
        activeUserCount,
        seatCount: syncedState.seatCount,
        targetSeats,
        subscriptionStatus: syncedState.subscriptionStatus,
      });
      return;
    }

    const configuredPriceId = (process.env.STRIPE_PRICE_ID || '').trim();
    const targetItem =
      subscription.items.data.find((item) => item.price?.id === configuredPriceId) ||
      subscription.items.data[0];

    if (!targetItem) {
      res.status(400).json({ error: 'No subscription item found on Stripe subscription.' });
      return;
    }

    const previousSeats = targetItem.quantity ?? 1;
    if (previousSeats === targetSeats) {
      const syncedState = await syncSubscriptionToCompanyDoc(companyId, subscription);
      res.status(200).json({
        synced: false,
        reason: 'already_in_sync',
        activeUserCount,
        previousSeats,
        seatCount: syncedState.seatCount,
        targetSeats,
        subscriptionStatus: syncedState.subscriptionStatus,
      });
      return;
    }

    const updatedSub = await stripe.subscriptions.update(subscription.id, {
      items: [
        {
          id: targetItem.id,
          quantity: targetSeats,
        },
      ],
      proration_behavior: 'create_prorations',
    });

    const syncedState = await syncSubscriptionToCompanyDoc(companyId, updatedSub);
    res.status(200).json({
      synced: true,
      reason: 'updated',
      activeUserCount,
      previousSeats,
      seatCount: syncedState.seatCount,
      targetSeats,
      subscriptionStatus: syncedState.subscriptionStatus,
      currentPeriodEnd: syncedState.currentPeriodEnd,
    });
  } catch (err) {
    sendError(res, err);
  }
}

// ============================================================================
// 4. stripeWebhook
// Verifies Stripe webhook signatures against rawBody and idempotently syncs
// subscription status, seat count, and renewal dates to companies/{companyId}.
// ============================================================================
export async function stripeWebhook(req: Request, res: Response): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).send('Method not allowed');
    return;
  }

  const signature = req.headers['stripe-signature'];
  if (!signature || typeof signature !== 'string') {
    res.status(400).send('Missing stripe-signature header');
    return;
  }

  const rawBody = req.rawBody;
  if (!rawBody) {
    res.status(400).send('Missing raw request body for signature verification');
    return;
  }

  let event: Stripe.Event;
  const stripe = getStripeClient();
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, getStripeWebhookSecret());
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid signature';
    console.warn('[stripeWebhook] Signature verification failed:', msg);
    res.status(400).send(`Webhook Error: ${msg}`);
    return;
  }

  try {
    // Idempotency check
    const eventDocRef = db.collection('stripe_webhook_events').doc(event.id);
    const existingEventSnap = await eventDocRef.get();
    if (existingEventSnap.exists) {
      res.status(200).json({ received: true, duplicate: true });
      return;
    }

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const companyId =
          session.metadata?.companyId ||
          (isValidCompanyId(session.client_reference_id) ? session.client_reference_id : null) ||
          (typeof session.customer === 'string'
            ? await findCompanyIdForStripeCustomer(session.customer)
            : null);

        if (companyId && isValidCompanyId(companyId)) {
          if (typeof session.subscription === 'string') {
            const sub = await stripe.subscriptions.retrieve(session.subscription);
            await syncSubscriptionToCompanyDoc(companyId, sub);
          } else if (typeof session.customer === 'string') {
            await db.collection('companies').doc(companyId).set(
              {
                stripeCustomerId: session.customer,
                billingUpdatedAt: new Date().toISOString(),
              },
              { merge: true }
            );
          }
        }
        break;
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId =
          typeof subscription.customer === 'string'
            ? subscription.customer
            : subscription.customer?.id || '';
        const companyId =
          subscription.metadata?.companyId ||
          (await findCompanyIdForStripeCustomer(customerId));

        if (companyId && isValidCompanyId(companyId)) {
          await syncSubscriptionToCompanyDoc(companyId, subscription);
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === 'string'
            ? invoice.customer
            : invoice.customer?.id || '';
        const subId =
          typeof invoice.subscription === 'string'
            ? invoice.subscription
            : invoice.subscription?.id || null;

        if (subId) {
          const sub = await stripe.subscriptions.retrieve(subId);
          const companyId =
            sub.metadata?.companyId || (await findCompanyIdForStripeCustomer(customerId));
          if (companyId && isValidCompanyId(companyId)) {
            await syncSubscriptionToCompanyDoc(companyId, sub);
          }
        } else if (customerId) {
          const companyId = await findCompanyIdForStripeCustomer(customerId);
          if (companyId && isValidCompanyId(companyId)) {
            await db.collection('companies').doc(companyId).set(
              {
                subscriptionStatus: 'past_due',
                billingUpdatedAt: new Date().toISOString(),
              },
              { merge: true }
            );
          }
        }
        break;
      }

      default:
        break;
    }

    await eventDocRef.set({
      id: event.id,
      type: event.type,
      processedAt: new Date().toISOString(),
    });

    res.status(200).json({ received: true });
  } catch (err) {
    console.error('[stripeWebhook] Processing error:', err);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
}
