import * as crypto from 'node:crypto';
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

function extractSubscriptionPeriodEndIso(subscription: Stripe.Subscription): string | null {
  const configuredPriceId = (process.env.STRIPE_PRICE_ID || '').trim();
  const matchedItem =
    subscription.items.data.find((item) => item.price?.id === configuredPriceId) ||
    subscription.items.data[0];
  const legacyPeriodEnd = (subscription as unknown as { current_period_end?: number })
    .current_period_end;
  const periodEndUnix =
    typeof matchedItem?.current_period_end === 'number'
      ? matchedItem.current_period_end
      : typeof legacyPeriodEnd === 'number'
        ? legacyPeriodEnd
        : null;
  return periodEndUnix !== null ? new Date(periodEndUnix * 1000).toISOString() : null;
}

function extractInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const parentSub = invoice.parent?.subscription_details?.subscription;
  if (typeof parentSub === 'string' && parentSub) return parentSub;
  if (parentSub && typeof parentSub === 'object' && typeof parentSub.id === 'string') {
    return parentSub.id;
  }
  const legacySub = (invoice as unknown as { subscription?: string | { id?: string } | null })
    .subscription;
  if (typeof legacySub === 'string' && legacySub) return legacySub;
  if (legacySub && typeof legacySub === 'object' && typeof legacySub.id === 'string') {
    return legacySub.id;
  }
  return null;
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
  const periodEndIso = extractSubscriptionPeriodEndIso(subscription);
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

  let matchedCompanyId: string | null = null;
  let eventSummary = `Processed ${event.type}`;

  try {
    // Idempotency check
    const eventDocRef = db.collection('stripe_webhook_events').doc(event.id);
    const existingEventSnap = await eventDocRef.get();
    if (existingEventSnap.exists && existingEventSnap.data()?.status !== 'failed') {
      res.status(200).json({ received: true, duplicate: true });
      return;
    }

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        if (
          session.metadata?.flow === 'self_serve_onboarding' &&
          session.metadata?.signupId
        ) {
          const provisioned = await provisionCompanyFromPendingSignup(
            stripe,
            session.metadata.signupId,
            session
          );
          matchedCompanyId = provisioned.companyId || null;
          eventSummary = `Self-serve company provisioned (${provisioned.companyName})`;
          break;
        }

        const companyId =
          session.metadata?.companyId ||
          (isValidCompanyId(session.client_reference_id) ? session.client_reference_id : null) ||
          (typeof session.customer === 'string'
            ? await findCompanyIdForStripeCustomer(session.customer)
            : null);

        if (companyId && isValidCompanyId(companyId)) {
          matchedCompanyId = companyId;
          if (typeof session.subscription === 'string') {
            const sub = await stripe.subscriptions.retrieve(session.subscription);
            const synced = await syncSubscriptionToCompanyDoc(companyId, sub);
            eventSummary = `Checkout completed · ${synced.seatCount} seats (${synced.subscriptionStatus})`;
          } else if (typeof session.customer === 'string') {
            await db.collection('companies').doc(companyId).set(
              {
                stripeCustomerId: session.customer,
                billingUpdatedAt: new Date().toISOString(),
              },
              { merge: true }
            );
            eventSummary = `Linked Stripe customer ${session.customer}`;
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
          matchedCompanyId = companyId;
          const synced = await syncSubscriptionToCompanyDoc(companyId, subscription);
          eventSummary = `Subscription ${synced.subscriptionStatus} · ${synced.seatCount} seats`;
        }
        break;
      }

      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === 'string'
            ? invoice.customer
            : invoice.customer?.id || '';
        const subId = extractInvoiceSubscriptionId(invoice);
        const amountGbp =
          typeof invoice.amount_paid === 'number' && invoice.amount_paid > 0
            ? `£${(invoice.amount_paid / 100).toFixed(2)}`
            : typeof invoice.amount_due === 'number'
              ? `£${(invoice.amount_due / 100).toFixed(2)}`
              : '';

        if (subId) {
          const sub = await stripe.subscriptions.retrieve(subId);
          const companyId =
            sub.metadata?.companyId || (await findCompanyIdForStripeCustomer(customerId));
          if (companyId && isValidCompanyId(companyId)) {
            matchedCompanyId = companyId;
            const synced = await syncSubscriptionToCompanyDoc(companyId, sub);
            eventSummary =
              event.type === 'invoice.paid'
                ? `Invoice paid ${amountGbp} · ${synced.seatCount} seats (${synced.subscriptionStatus})`.trim()
                : `Invoice payment failed ${amountGbp} · status ${synced.subscriptionStatus}`.trim();
          }
        } else if (customerId) {
          const companyId = await findCompanyIdForStripeCustomer(customerId);
          if (companyId && isValidCompanyId(companyId)) {
            matchedCompanyId = companyId;
            if (event.type === 'invoice.payment_failed') {
              await db.collection('companies').doc(companyId).set(
                {
                  subscriptionStatus: 'past_due',
                  billingUpdatedAt: new Date().toISOString(),
                },
                { merge: true }
              );
              eventSummary = `Invoice payment failed ${amountGbp} · marked past_due`.trim();
            } else {
              eventSummary = `Invoice paid ${amountGbp}`.trim();
            }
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
      status: 'success',
      companyId: matchedCompanyId,
      summary: eventSummary,
      errorMessage: null,
      processedAt: new Date().toISOString(),
    });

    res.status(200).json({ received: true });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Webhook processing failed';
    console.error('[stripeWebhook] Processing error:', err);
    const nowIso = new Date().toISOString();
    await db
      .collection('stripe_webhook_events')
      .doc(event.id)
      .set(
        {
          id: event.id,
          type: event.type,
          status: 'failed',
          companyId: matchedCompanyId,
          summary: eventSummary,
          errorMessage: errMsg.slice(0, 400),
          processedAt: nowIso,
        },
        { merge: true }
      )
      .catch(() => {});
    const jobId = `job_wh_${crypto.randomBytes(6).toString('hex')}`;
    await db
      .collection('platform_background_jobs')
      .doc(jobId)
      .set({
        id: jobId,
        jobType: 'stripe_webhook',
        status: 'failed',
        tenantId: matchedCompanyId,
        tenantName: null,
        summary: `Stripe webhook ${event.type} failed`,
        errorMessage: errMsg.slice(0, 400),
        attempts: 1,
        canSafeRetry: Boolean(matchedCompanyId),
        payloadSummary: `Event ${event.id} (${event.type})`,
        createdAt: nowIso,
        lastAttemptAt: nowIso,
        resolvedAt: null,
      })
      .catch(() => {});
    res.status(500).json({ error: 'Webhook processing failed' });
  }
}

// ============================================================================
// Self-Serve Company Sign-Up & Onboarding Engine (Immediate Payment via Stripe)
// ============================================================================
type OnboardingRole = 'company_admin' | 'manager' | 'engineer' | 'standard';

interface PendingSignupUserInput {
  name: string;
  username: string;
  role: OnboardingRole;
  jobTitle?: string;
  initialPin?: string;
}

interface StoredPendingSignupUser {
  name: string;
  username: string;
  role: OnboardingRole;
  jobTitle?: string;
  encryptedPin?: string;
  hasPin?: boolean;
}

interface PendingSignupDoc {
  signupId: string;
  status: 'pending_payment' | 'provisioning' | 'provisioned' | 'failed';
  companyName: string;
  companyCode: string;
  sector: string;
  billingEmail: string;
  vatNumber?: string;
  poPrefix?: string;
  buildings: string[];
  includeStarterPack: boolean;
  users: StoredPendingSignupUser[];
  acceptedTermsAt: string;
  createdAt: string;
  expiresAt: string;
  stripeCustomerId?: string;
  stripeCheckoutSessionId?: string;
  provisionedCompanyId?: string;
  provisionedCompanyCode?: string;
  provisionedAt?: string;
  errorMessage?: string;
}

const STARTER_UK_COST_CODES = [
  {
    id: 'cc-6100-statutory-ppm',
    code: '6100',
    name: 'Statutory PPM & Compliance',
    annualBudget: 25000,
    notes: 'SFG20 statutory inspections, gas safety, EICR, and statutory certificates.',
  },
  {
    id: 'cc-6200-hvac-mechanical',
    code: '6200',
    name: 'HVAC & Mechanical Plant',
    annualBudget: 30000,
    notes: 'Boilers, chillers, AHUs, F-Gas inspections, and BMS controls.',
  },
  {
    id: 'cc-6300-fire-life-safety',
    code: '6300',
    name: 'Fire & Life Safety',
    annualBudget: 18000,
    notes: 'BS 5839 fire alarms, emergency lighting, sprinklers, and fire doors.',
  },
  {
    id: 'cc-6400-water-hygiene',
    code: '6400',
    name: 'Water Hygiene & Legionella',
    annualBudget: 12000,
    notes: 'ACOP L8 temperature monitoring, TMV servicing, and tank chlorination.',
  },
  {
    id: 'cc-6500-lifts-access',
    code: '6500',
    name: 'Lifts & Vertical Transport',
    annualBudget: 15000,
    notes: 'LOLER 6-monthly examinations, lift servicing, and passenger release callouts.',
  },
  {
    id: 'cc-6600-fabric-reactive',
    code: '6600',
    name: 'Building Fabric & Reactive Repairs',
    annualBudget: 20000,
    notes: 'Day-to-day reactive breakdowns, roofing, glazing, and minor fabric works.',
  },
] as const;

function normalizeCompanyCodeServer(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function isValidCompanyCodeServer(code: string): boolean {
  return code.length >= 3 && code.length <= 32 && /^[A-Z0-9-]+$/.test(code);
}

function formatUsernameFromNameServer(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s._-]+/g, '')
    .replace(/\s+/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 48);
  return cleaned.length >= 2 ? cleaned : `user-${crypto.randomBytes(2).toString('hex')}`;
}

function teamMemberDocIdFromUsernameServer(username: string): string {
  const cleaned = username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  return (cleaned || `member-${Date.now()}`).slice(0, 128);
}

function generateCompanyIdFromNameServer(companyName: string): string {
  const slug = companyName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const rand = crypto.randomBytes(3).toString('hex');
  return `co-${slug || 'estate'}-${rand}`.slice(0, 64);
}

function derivePinEncryptionKey(): Buffer {
  const seed = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!seed) {
    throw new Error('Server secret unavailable for PIN encryption.');
  }
  return crypto.createHash('sha256').update(`${seed}:estates-cafm-pending-pin-v1`).digest();
}

function encryptPendingPin(pin: string): string {
  const key = derivePinEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(pin, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}.${tag.toString('hex')}.${encrypted.toString('hex')}`;
}

function decryptPendingPin(encoded: string): string | null {
  try {
    const parts = encoded.split('.');
    if (parts.length !== 3) return null;
    const [ivHex, tagHex, dataHex] = parts;
    const key = derivePinEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]).toString('utf8');
    return /^\d{6}$/.test(decrypted) ? decrypted : null;
  } catch {
    return null;
  }
}

async function suggestAvailableCompanyCode(baseCode: string): Promise<string> {
  const cleanBase = (normalizeCompanyCodeServer(baseCode) || 'ESTATE').slice(0, 24);
  const candidates = [
    cleanBase,
    `${cleanBase}-UK`,
    `${cleanBase}-HQ`,
    `${cleanBase}-2`,
    `${cleanBase}-3`,
    `${cleanBase}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
  ];
  for (const candidate of candidates) {
    if (!isValidCompanyCodeServer(candidate)) continue;
    const snap = await db.collection('company_codes').doc(candidate).get();
    if (!snap.exists) return candidate;
  }
  return `EST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function buildOnboardingHandoverSummary(docData: PendingSignupDoc) {
  const adminUser =
    docData.users.find((u) => u.role === 'company_admin') || docData.users[0];
  return {
    status: docData.status,
    companyId: docData.provisionedCompanyId || null,
    companyName: docData.companyName,
    companyCode: docData.provisionedCompanyCode || docData.companyCode,
    adminName: adminUser?.name || 'Administrator',
    adminUsername: adminUser?.username || '',
    adminHasPin: Boolean(adminUser?.hasPin),
    usersCount: docData.users.length,
    seatCount: docData.users.length,
    starterPackLoaded: Boolean(docData.includeStarterPack),
    buildings: docData.buildings || [],
    billingEmail: docData.billingEmail,
  };
}

/**
 * Idempotently provisions a newly paid company workspace from `pending_signups/{signupId}`.
 * Safe to call concurrently from both `stripeWebhook` and `getOnboardingStatus`.
 */
async function provisionCompanyFromPendingSignup(
  stripe: Stripe,
  signupId: string,
  session: Stripe.Checkout.Session
): Promise<ReturnType<typeof buildOnboardingHandoverSummary>> {
  const signupRef = db.collection('pending_signups').doc(signupId);

  const lockResult = await db.runTransaction(async (tx) => {
    const snap = await tx.get(signupRef);
    if (!snap.exists) {
      throw Object.assign(new Error('Onboarding draft not found.'), { statusCode: 404 });
    }
    const data = snap.data() as PendingSignupDoc;
    if (data.status === 'provisioned') {
      return { state: 'already_provisioned' as const, data };
    }
    if (data.status === 'provisioning') {
      return { state: 'in_progress' as const, data };
    }
    tx.update(signupRef, { status: 'provisioning' });
    return { state: 'claimed' as const, data };
  });

  if (lockResult.state === 'already_provisioned') {
    return buildOnboardingHandoverSummary(lockResult.data);
  }

  if (lockResult.state === 'in_progress') {
    // Another worker (webhook or status endpoint) is finishing provisioning; wait briefly and return result
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const refreshed = await signupRef.get();
    const refreshedData = refreshed.data() as PendingSignupDoc;
    return buildOnboardingHandoverSummary(refreshedData);
  }

  const draft = lockResult.data;
  const nowIso = new Date().toISOString();

  try {
    // 1. Ensure company code is unique (auto-suffix cleanly if taken during checkout)
    let finalCode = draft.companyCode;
    const existingCodeSnap = await db.collection('company_codes').doc(finalCode).get();
    if (existingCodeSnap.exists) {
      finalCode = await suggestAvailableCompanyCode(finalCode);
    }

    // 2. Retrieve full Stripe subscription for accurate billing fields
    const stripeCustomerId =
      typeof session.customer === 'string'
        ? session.customer
        : session.customer?.id || draft.stripeCustomerId || null;
    const stripeSubscriptionId =
      typeof session.subscription === 'string'
        ? session.subscription
        : session.subscription?.id || null;

    let subscriptionStatus: NormalizedSubscriptionStatus = 'active';
    let seatCount = Math.max(1, draft.users.length);
    let currentPeriodEnd: string | null = null;
    let cancelAtPeriodEnd = false;

    if (stripeSubscriptionId) {
      const sub = await stripe.subscriptions.retrieve(stripeSubscriptionId);
      subscriptionStatus = normalizeStripeStatus(sub.status);
      seatCount = extractSubscriptionSeatCount(sub) || Math.max(1, draft.users.length);
      currentPeriodEnd = extractSubscriptionPeriodEndIso(sub);
      cancelAtPeriodEnd = Boolean(sub.cancel_at_period_end);
    }

    const companyId = generateCompanyIdFromNameServer(draft.companyName);

    // 3. Tag Stripe Customer & Subscription metadata with the newly provisioned companyId
    if (stripeCustomerId) {
      await stripe.customers
        .update(stripeCustomerId, {
          metadata: {
            companyId,
            companyCode: finalCode,
            signupId,
          },
        })
        .catch((err) => console.warn('[onboarding] Could not update Stripe customer metadata:', err));
    }
    if (stripeSubscriptionId) {
      await stripe.subscriptions
        .update(stripeSubscriptionId, {
          metadata: {
            companyId,
            companyCode: finalCode,
            signupId,
          },
        })
        .catch((err) =>
          console.warn('[onboarding] Could not update Stripe subscription metadata:', err)
        );
    }

    // 4. Assemble concise company notes (VAT / PO prefix / buildings summary — stays <= 500 chars)
    const noteParts: string[] = [
      `Self-serve onboarding (${draft.billingEmail})`,
    ];
    if (draft.vatNumber) noteParts.push(`VAT: ${draft.vatNumber}`);
    if (draft.poPrefix) noteParts.push(`PO Prefix: ${draft.poPrefix}`);
    if (draft.buildings.length > 0) {
      noteParts.push(`Sites: ${draft.buildings.slice(0, 6).join(', ')}`);
    }
    const companyNotes = noteParts.join(' · ').slice(0, 500);

    // 5. Write /companies/{companyId} and /company_codes/{finalCode}
    const batch = db.batch();
    batch.set(db.collection('companies').doc(companyId), {
      id: companyId,
      name: draft.companyName,
      code: finalCode,
      status: 'active',
      industry: draft.sector || 'UK Estates & Facilities',
      notes: companyNotes,
      createdAt: nowIso,
      createdBy: draft.billingEmail.slice(0, 128),
      updatedAt: nowIso,
      stripeCustomerId,
      stripeSubscriptionId,
      subscriptionStatus,
      seatCount,
      currentPeriodEnd,
      cancelAtPeriodEnd,
      billingUpdatedAt: nowIso,
    });

    batch.set(db.collection('company_codes').doc(finalCode), {
      code: finalCode,
      companyId,
      companyName: draft.companyName,
      status: 'active',
      updatedAt: nowIso,
    });

    // 6. Provision team members & optional initial 6-digit PIN Firebase Auth accounts
    const sanitizedUsersForArchive: StoredPendingSignupUser[] = [];
    for (const userEntry of draft.users) {
      const memberId = teamMemberDocIdFromUsernameServer(userEntry.username);
      let authUid: string | undefined;
      let hasPinConfigured = false;

      if (userEntry.encryptedPin) {
        const plainPin = decryptPendingPin(userEntry.encryptedPin);
        if (plainPin) {
          const syntheticEmail = `${userEntry.username}--${companyId}@ppm-tracker.local`;
          try {
            const createdAuthUser = await adminAuth.createUser({
              email: syntheticEmail,
              password: plainPin,
              displayName: userEntry.name,
            });
            authUid = createdAuthUser.uid;
            hasPinConfigured = true;
          } catch (authErr) {
            console.warn(
              `[onboarding] Could not pre-provision PIN auth user for ${userEntry.username}:`,
              authErr
            );
          }
        }
      }

      const memberDoc: Record<string, unknown> = {
        id: memberId,
        username: userEntry.username,
        name: userEntry.name,
        role: userEntry.role,
        companyId,
        status: 'active',
        hasPinConfigured,
        createdAt: nowIso,
        createdBy: 'Self-Serve Onboarding',
        updatedAt: nowIso,
      };
      if (authUid) memberDoc.authUid = authUid;
      if (userEntry.jobTitle) memberDoc.jobTitle = userEntry.jobTitle;

      batch.set(
        db.collection('companies').doc(companyId).collection('team_members').doc(memberId),
        memberDoc
      );

      if (authUid) {
        batch.set(db.collection('user_memberships').doc(authUid), {
          uid: authUid,
          companyId,
          memberId,
          username: userEntry.username,
          displayName: userEntry.name,
          role: userEntry.role,
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      // Wipe encryptedPin ciphertext from archived signup record
      const archivedUser: StoredPendingSignupUser = {
        name: userEntry.name,
        username: userEntry.username,
        role: userEntry.role,
        hasPin: hasPinConfigured,
      };
      if (userEntry.jobTitle) archivedUser.jobTitle = userEntry.jobTitle;
      sanitizedUsersForArchive.push(archivedUser);
    }

    // 7. Seed UK Estates Starter Pack (6 standard Cost Code Budgets) if selected
    if (draft.includeStarterPack) {
      const primaryBuilding = draft.buildings[0] || undefined;
      for (const cc of STARTER_UK_COST_CODES) {
        const budgetDoc: Record<string, unknown> = {
          id: cc.id,
          orgId: companyId,
          code: cc.code,
          name: cc.name,
          annualBudget: cc.annualBudget,
          notes: cc.notes,
          updatedAt: nowIso,
        };
        if (primaryBuilding) {
          budgetDoc.building = primaryBuilding;
        }
        batch.set(
          db.collection('companies').doc(companyId).collection('cost_codes').doc(cc.id),
          budgetDoc
        );
      }
    }

    // 8. Mark pending signup as provisioned and remove all encrypted PIN material
    batch.update(signupRef, {
      status: 'provisioned',
      provisionedCompanyId: companyId,
      provisionedCompanyCode: finalCode,
      provisionedAt: nowIso,
      users: sanitizedUsersForArchive,
    });

    await batch.commit();

    const completedDoc: PendingSignupDoc = {
      ...draft,
      status: 'provisioned',
      provisionedCompanyId: companyId,
      provisionedCompanyCode: finalCode,
      provisionedAt: nowIso,
      users: sanitizedUsersForArchive,
    };
    return buildOnboardingHandoverSummary(completedDoc);
  } catch (err) {
    await signupRef
      .update({
        status: 'failed',
        errorMessage: err instanceof Error ? err.message.slice(0, 300) : 'Provisioning failed',
      })
      .catch(() => {});
    throw err;
  }
}

// ============================================================================
// 5. checkCompanyCodeAvailability
// Checks if a requested private Company Code is available before Stripe checkout.
// ============================================================================
export async function checkCompanyCodeAvailability(req: Request, res: Response): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  try {
    const rawCode =
      req.method === 'GET'
        ? String(req.query?.code || '')
        : String(((req.body || {}) as { code?: string }).code || '');
    const normalizedCode = normalizeCompanyCodeServer(rawCode);
    if (!isValidCompanyCodeServer(normalizedCode)) {
      res.status(200).json({
        available: false,
        normalizedCode,
        reason: 'Code must be 3–32 characters using uppercase letters, numbers, or hyphens.',
      });
      return;
    }

    const existing = await db.collection('company_codes').doc(normalizedCode).get();
    if (!existing.exists) {
      res.status(200).json({
        available: true,
        normalizedCode,
      });
      return;
    }

    const suggestion = await suggestAvailableCompanyCode(normalizedCode);
    res.status(200).json({
      available: false,
      normalizedCode,
      suggestion,
      reason: 'That Company Code is already in use.',
    });
  } catch (err) {
    sendError(res, err);
  }
}

// ============================================================================
// 6. startSelfServeCompanySignup
// Validates a new company's onboarding details + team roster, stores an encrypted
// pending draft, and creates an immediate-payment Stripe Checkout Session locked
// to exact quantity = users.length (£166 / per user / per month).
// ============================================================================
export async function startSelfServeCompanySignup(req: Request, res: Response): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const body = (req.body || {}) as {
      companyName?: string;
      companyCode?: string;
      sector?: string;
      billingEmail?: string;
      vatNumber?: string;
      poPrefix?: string;
      buildings?: string[];
      includeStarterPack?: boolean;
      users?: PendingSignupUserInput[];
      acceptedTerms?: boolean;
      returnOrigin?: string;
    };

    const companyName = (body.companyName || '').trim().slice(0, 128);
    if (companyName.length < 2) {
      res.status(400).json({ error: 'Company / Estate name must be at least 2 characters.' });
      return;
    }

    const companyCode = normalizeCompanyCodeServer(body.companyCode || companyName);
    if (!isValidCompanyCodeServer(companyCode)) {
      res.status(400).json({
        error: 'Company Code must be 3–32 characters using uppercase letters, numbers, or hyphens.',
      });
      return;
    }

    const codeSnap = await db.collection('company_codes').doc(companyCode).get();
    if (codeSnap.exists) {
      const suggestion = await suggestAvailableCompanyCode(companyCode);
      res.status(409).json({
        error: `Company Code "${companyCode}" is already taken. Try "${suggestion}" instead.`,
        suggestion,
      });
      return;
    }

    const billingEmail = (body.billingEmail || '').trim().toLowerCase();
    if (!isRealCustomerEmail(billingEmail)) {
      res.status(400).json({ error: 'Please enter a valid work/billing email address.' });
      return;
    }

    if (body.acceptedTerms !== true) {
      res.status(400).json({
        error: 'Please accept the Terms of Service and UK GDPR data processing notice to continue.',
      });
      return;
    }

    const rawUsers = Array.isArray(body.users) ? body.users : [];
    if (rawUsers.length < 1 || rawUsers.length > 100) {
      res.status(400).json({ error: 'Please add between 1 and 100 initial users.' });
      return;
    }

    const validRoles = new Set<OnboardingRole>([
      'company_admin',
      'manager',
      'engineer',
      'standard',
    ]);
    const seenUsernames = new Set<string>();
    const storedUsers: StoredPendingSignupUser[] = [];

    for (let i = 0; i < rawUsers.length; i += 1) {
      const entry = rawUsers[i];
      const name = String(entry?.name || '').trim().slice(0, 128);
      if (name.length < 2) {
        res.status(400).json({ error: `User #${i + 1} must have a full name (min 2 characters).` });
        return;
      }

      const candidateHandle = String(entry?.username || '').trim().toLowerCase()
        ? String(entry.username).trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '').slice(0, 64)
        : formatUsernameFromNameServer(name);

      if (!/^[a-z0-9._-]{2,64}$/.test(candidateHandle)) {
        res.status(400).json({
          error: `User "${name}" has an invalid sign-in handle. Use lowercase letters, numbers, dots, underscores, or hyphens.`,
        });
        return;
      }

      if (seenUsernames.has(candidateHandle)) {
        res.status(400).json({
          error: `Duplicate sign-in handle "${candidateHandle}". Each team member needs a unique handle.`,
        });
        return;
      }
      seenUsernames.add(candidateHandle);

      const role: OnboardingRole =
        i === 0
          ? 'company_admin'
          : validRoles.has(entry?.role as OnboardingRole)
            ? (entry.role as OnboardingRole)
            : 'standard';

      const jobTitle = String(entry?.jobTitle || '').trim().slice(0, 128) || undefined;
      const rawPin = String(entry?.initialPin || '').trim();
      if (rawPin && !/^\d{6}$/.test(rawPin)) {
        res.status(400).json({
          error: `Initial PIN for "${name}" must be exactly 6 numeric digits (or leave blank).`,
        });
        return;
      }
      if (i === 0 && !rawPin) {
        res.status(400).json({
          error: 'Please set a 6-digit PIN for the Primary Administrator so you can sign in immediately after payment.',
        });
        return;
      }

      const storedEntry: StoredPendingSignupUser = {
        name,
        username: candidateHandle,
        role,
        hasPin: Boolean(rawPin),
      };
      if (jobTitle) storedEntry.jobTitle = jobTitle;
      if (rawPin) storedEntry.encryptedPin = encryptPendingPin(rawPin);
      storedUsers.push(storedEntry);
    }

    const sector = String(body.sector || 'UK Estates & Facilities').trim().slice(0, 128);
    const vatNumber = String(body.vatNumber || '').trim().toUpperCase().slice(0, 32) || undefined;
    const poPrefix =
      String(body.poPrefix || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9-]+/g, '')
        .slice(0, 16) || undefined;

    const buildings = (Array.isArray(body.buildings) ? body.buildings : [])
      .map((b) => String(b || '').trim().slice(0, 80))
      .filter((b) => b.length >= 2)
      .slice(0, 25);

    const includeStarterPack = body.includeStarterPack !== false;
    const now = new Date();
    const nowIso = now.toISOString();
    const expiresIso = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const signupId = `sig_${crypto.randomBytes(12).toString('hex')}`;

    const stripe = getStripeClient();
    const priceId = getStripePriceId();
    const returnBase = resolveReturnBaseUrl(req, body.returnOrigin);

    const customer = await stripe.customers.create({
      name: companyName,
      email: billingEmail,
      metadata: {
        signupId,
        companyCode,
        flow: 'self_serve_onboarding',
      },
    });

    const billableSeats = storedUsers.length;
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customer.id,
      payment_method_collection: 'always',
      billing_address_collection: 'required',
      tax_id_collection: { enabled: true },
      allow_promotion_codes: true,
      line_items: [
        {
          price: priceId,
          quantity: billableSeats,
        },
      ],
      client_reference_id: signupId,
      metadata: {
        flow: 'self_serve_onboarding',
        signupId,
        companyCode,
        billableSeats: String(billableSeats),
      },
      subscription_data: {
        metadata: {
          flow: 'self_serve_onboarding',
          signupId,
          companyCode,
        },
      },
      success_url: `${returnBase}/?onboarding=success&signupId=${encodeURIComponent(signupId)}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${returnBase}/?onboarding=canceled&signupId=${encodeURIComponent(signupId)}`,
    });

    const draftDoc: PendingSignupDoc = {
      signupId,
      status: 'pending_payment',
      companyName,
      companyCode,
      sector,
      billingEmail,
      vatNumber,
      poPrefix,
      buildings,
      includeStarterPack,
      users: storedUsers,
      acceptedTermsAt: nowIso,
      createdAt: nowIso,
      expiresAt: expiresIso,
      stripeCustomerId: customer.id,
      stripeCheckoutSessionId: session.id,
    };

    // Strip undefined fields cleanly for Firestore
    const cleanDraft = Object.fromEntries(
      Object.entries(draftDoc).filter(([, value]) => value !== undefined)
    );
    await db.collection('pending_signups').doc(signupId).set(cleanDraft);

    res.status(200).json({
      signupId,
      checkoutUrl: session.url,
      companyName,
      companyCode,
      userCount: billableSeats,
      monthlyTotalGbp: billableSeats * 166,
    });
  } catch (err) {
    sendError(res, err);
  }
}

// ============================================================================
// 7. getOnboardingStatus
// Called on return from Stripe Checkout (?onboarding=success&signupId=...&session_id=...)
// Ensures immediate workspace provisioning even before webhook latency completes.
// ============================================================================
export async function getOnboardingStatus(req: Request, res: Response): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const body = (req.body || {}) as { signupId?: string; sessionId?: string };
    const signupId = String(body.signupId || '').trim();
    const sessionId = String(body.sessionId || '').trim();

    if (!/^sig_[a-f0-9]{24}$/.test(signupId) || !sessionId.startsWith('cs_')) {
      res.status(400).json({ error: 'Invalid onboarding reference or checkout session ID.' });
      return;
    }

    const signupSnap = await db.collection('pending_signups').doc(signupId).get();
    if (!signupSnap.exists) {
      res.status(404).json({ error: 'Onboarding record not found.' });
      return;
    }

    const draft = signupSnap.data() as PendingSignupDoc;
    if (draft.stripeCheckoutSessionId !== sessionId) {
      res.status(403).json({ error: 'Checkout session mismatch.' });
      return;
    }

    if (draft.status === 'provisioned') {
      res.status(200).json(buildOnboardingHandoverSummary(draft));
      return;
    }

    // Verify directly with Stripe so the user never has to wait if webhook is still in flight
    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status === 'paid' || session.status === 'complete') {
      const handover = await provisionCompanyFromPendingSignup(stripe, signupId, session);
      res.status(200).json(handover);
      return;
    }

    res.status(200).json(buildOnboardingHandoverSummary(draft));
  } catch (err) {
    sendError(res, err);
  }
}

// ============================================================================
// Platform Super Admin Control Centre Functions
// Strictly restricted to verified Platform Super Admin (super_admin claim,
// verified founder email, or /admins/{uid}).
// ============================================================================
async function assertSuperAdminOnly(decoded: DecodedIdToken): Promise<void> {
  if ((decoded as unknown as { super_admin?: boolean }).super_admin === true) {
    return;
  }
  if (decoded.email_verified === true && decoded.email === SUPER_ADMIN_EMAIL) {
    return;
  }
  if (decoded.email_verified === true) {
    const adminDoc = await db.collection('admins').doc(decoded.uid).get();
    if (adminDoc.exists) return;
  }
  throw Object.assign(new Error('Platform Super Administrator access required.'), {
    statusCode: 403,
  });
}

async function logAdminActionServer(params: {
  actorId: string;
  actorEmail?: string;
  actorName?: string;
  impersonatedUserId?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  tenantId?: string | null;
  tenantName?: string | null;
  metadata?: Record<string, unknown>;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  severity?: 'info' | 'warning' | 'critical';
}): Promise<string> {
  const logId = `pal_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  const timestamp = new Date().toISOString();
  await db
    .collection('platform_audit_logs')
    .doc(logId)
    .set({
      id: logId,
      actorId: params.actorId,
      actorEmail: params.actorEmail || null,
      actorName: params.actorName || params.actorEmail || 'Platform Super Admin',
      impersonatedUserId: params.impersonatedUserId ?? null,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      tenantId: params.tenantId ?? null,
      tenantName: params.tenantName ?? null,
      metadata: params.metadata || {},
      before: params.before ?? null,
      after: params.after ?? null,
      severity: params.severity || 'info',
      timestamp,
    });
  return logId;
}

function getTenantCollectionRef(companyId: string, collectionName: string) {
  return companyId === DEFAULT_COMPANY_ID
    ? db.collection(collectionName)
    : db.collection('companies').doc(companyId).collection(collectionName);
}

function buildSyntheticPinEmailServer(username: string, companyId: string): string {
  const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '');
  if (companyId === DEFAULT_COMPANY_ID) {
    return `${cleanUser}@ppm-tracker.local`;
  }
  return `${cleanUser}--${companyId}@ppm-tracker.local`;
}

// ============================================================================
// 8. superAdminGetPlatformSnapshot
// Returns cross-company adoption & open work order counts, global user directory
// (with auth method & live single-session device status), Stripe webhook logs,
// recent critical audit events, background job failures, and pending sign-ups.
// ============================================================================
export async function superAdminGetPlatformSnapshot(req: Request, res: Response): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const decoded = await verifyCaller(req);
    await assertSuperAdminOnly(decoded);

    const companiesSnap = await db.collection('companies').get();
    const companies: CompanyDoc[] = companiesSnap.docs.map((d) => d.data() as CompanyDoc);

    interface SnapshotUserRow {
      id: string;
      companyId: string;
      companyName: string;
      companyCode: string;
      companyStatus: 'active' | 'suspended';
      username: string;
      name: string;
      email?: string;
      authMethod: 'Google' | '6-Digit PIN' | 'Email/Password';
      role: string;
      jobTitle?: string;
      status: string;
      authUid?: string;
      hasPinConfigured: boolean;
      activeDeviceLabel?: string | null;
      activeSessionUpdatedAt?: string | null;
      lastActiveAt?: string | null;
      updatedAt?: string;
    }

    interface CompanyAdoptionRow {
      companyId: string;
      usersCount: number;
      activeUsersCount: number;
      assetsCount: number;
      contractorsCount: number;
      calloutsCount: number;
      openWorkOrdersCount: number;
      urgentWorkOrdersCount: number;
      documentsCount: number;
    }

    const allUsers: SnapshotUserRow[] = [];
    const companiesMetrics: Record<string, CompanyAdoptionRow> = {};

    await Promise.all(
      companies.map(async (company) => {
        const cid = company.id;
        const [membersSnap, assetsAgg, contractorsAgg, calloutsSnap, workOrdersSnap, docsAgg] =
          await Promise.all([
            getTenantCollectionRef(cid, 'team_members').get(),
            getTenantCollectionRef(cid, 'assets').count().get(),
            getTenantCollectionRef(cid, 'contractors').count().get(),
            getTenantCollectionRef(cid, 'callouts').get(),
            getTenantCollectionRef(cid, 'workOrders').get(),
            getTenantCollectionRef(cid, 'documents').count().get(),
          ]);

        let openWorkOrdersCount = 0;
        let urgentWorkOrdersCount = 0;

        calloutsSnap.forEach((docSnap) => {
          const c = docSnap.data() || {};
          const st = String(c.status || '').toLowerCase();
          if (st !== 'completed' && st !== 'closed' && st !== 'cancelled' && st !== 'resolved') {
            openWorkOrdersCount += 1;
            const prio = String(c.priority || '').toLowerCase();
            if (prio.includes('critical') || prio.includes('emergency') || prio.includes('urgent')) {
              urgentWorkOrdersCount += 1;
            }
          }
        });

        workOrdersSnap.forEach((docSnap) => {
          const w = docSnap.data() || {};
          const st = String(w.status || '').toLowerCase();
          if (st !== 'completed' && st !== 'closed' && st !== 'cancelled' && st !== 'resolved') {
            openWorkOrdersCount += 1;
            const prio = String(w.priority || '').toLowerCase();
            if (prio.includes('critical') || prio.includes('emergency') || prio.includes('urgent')) {
              urgentWorkOrdersCount += 1;
            }
          }
        });

        let activeUsersCount = 0;
        membersSnap.forEach((docSnap) => {
          const m = docSnap.data() || {};
          const memberStatus = typeof m.status === 'string' ? m.status : 'active';
          if (memberStatus !== 'suspended') activeUsersCount += 1;
          const memberEmail = typeof m.email === 'string' && m.email.trim() ? m.email.trim() : undefined;
          const isRealEmail = Boolean(memberEmail && !memberEmail.endsWith('@ppm-tracker.local'));
          const authMethod: 'Google' | '6-Digit PIN' | 'Email/Password' = isRealEmail
            ? 'Google'
            : '6-Digit PIN';

          allUsers.push({
            id: String(m.id || docSnap.id),
            companyId: cid,
            companyName: company.name || cid,
            companyCode: company.code || '',
            companyStatus: company.status || 'active',
            username: String(m.username || ''),
            name: String(m.name || m.username || 'Unnamed User'),
            email: memberEmail,
            authMethod,
            role: String(m.role || 'standard'),
            jobTitle: typeof m.jobTitle === 'string' ? m.jobTitle : undefined,
            status: memberStatus,
            authUid: typeof m.authUid === 'string' ? m.authUid : undefined,
            hasPinConfigured: Boolean(m.hasPinConfigured || m.authUid),
            lastActiveAt: typeof m.updatedAt === 'string' ? m.updatedAt : null,
            updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : undefined,
          });
        });

        companiesMetrics[cid] = {
          companyId: cid,
          usersCount: membersSnap.size,
          activeUsersCount,
          assetsCount: assetsAgg.data().count,
          contractorsCount: contractorsAgg.data().count,
          calloutsCount: calloutsSnap.size,
          openWorkOrdersCount,
          urgentWorkOrdersCount,
          documentsCount: docsAgg.data().count,
        };
      })
    );

    // Enrich users with live single-session active device status (batch getAll for efficiency)
    const usersWithUid = allUsers.filter((u) => Boolean(u.authUid));
    if (usersWithUid.length > 0) {
      const sessionRefs = usersWithUid.map((u) =>
        db.collection('users').doc(u.authUid!).collection('active_session').doc('current')
      );
      try {
        const sessionSnaps = await db.getAll(...sessionRefs);
        sessionSnaps.forEach((snap, idx) => {
          if (snap.exists) {
            const sData = snap.data() || {};
            usersWithUid[idx].activeDeviceLabel =
              typeof sData.deviceLabel === 'string' ? sData.deviceLabel : 'Active device';
            const updatedAtStr = typeof sData.updatedAt === 'string' ? sData.updatedAt : null;
            usersWithUid[idx].activeSessionUpdatedAt = updatedAtStr;
            if (updatedAtStr) {
              usersWithUid[idx].lastActiveAt = updatedAtStr;
            }
          }
        });
      } catch (sessionErr) {
        console.warn('[superAdminGetPlatformSnapshot] Could not read active sessions:', sessionErr);
      }
    }

    allUsers.sort((a, b) => {
      const coCmp = a.companyName.localeCompare(b.companyName);
      if (coCmp !== 0) return coCmp;
      return a.name.localeCompare(b.name);
    });

    // Load recent self-serve signups, Stripe webhook logs, background jobs & audit logs in parallel
    const [pendingSnap, webhooksSnap, jobsSnap, auditSnap] = await Promise.all([
      db.collection('pending_signups').limit(100).get(),
      db.collection('stripe_webhook_events').limit(100).get(),
      db.collection('platform_background_jobs').limit(100).get(),
      db.collection('platform_audit_logs').limit(100).get(),
    ]);

    const pendingSignups = pendingSnap.docs
      .map((docSnap) => {
        const d = docSnap.data() as PendingSignupDoc;
        const usersList = Array.isArray(d.users) ? d.users : [];
        return {
          signupId: d.signupId || docSnap.id,
          status: d.status || 'pending_payment',
          companyName: d.companyName || 'Unnamed Organisation',
          companyCode: d.provisionedCompanyCode || d.companyCode || '',
          sector: d.sector || '',
          billingEmail: d.billingEmail || '',
          usersCount: usersList.length,
          monthlyTotalGbp: Math.max(1, usersList.length) * 166,
          createdAt: d.createdAt || '',
          expiresAt: d.expiresAt || '',
          provisionedCompanyId: d.provisionedCompanyId || null,
          provisionedAt: d.provisionedAt || null,
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .slice(0, 50);

    const webhookLogs = webhooksSnap.docs
      .map((docSnap) => {
        const d = docSnap.data() || {};
        return {
          id: String(d.id || docSnap.id),
          type: String(d.type || 'unknown'),
          status: d.status === 'failed' ? 'failed' : 'success',
          companyId: typeof d.companyId === 'string' ? d.companyId : null,
          summary: typeof d.summary === 'string' ? d.summary : `Processed ${d.type || 'event'}`,
          errorMessage: typeof d.errorMessage === 'string' ? d.errorMessage : null,
          processedAt: typeof d.processedAt === 'string' ? d.processedAt : '',
        };
      })
      .sort((a, b) => (b.processedAt || '').localeCompare(a.processedAt || ''))
      .slice(0, 40);

    const backgroundJobs = jobsSnap.docs
      .map((docSnap) => docSnap.data())
      .sort((a, b) => String(b.lastAttemptAt || b.createdAt || '').localeCompare(String(a.lastAttemptAt || a.createdAt || '')))
      .slice(0, 50);

    const recentAuditLogs = auditSnap.docs
      .map((docSnap) => docSnap.data())
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
      .slice(0, 40);

    const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;
    const failedJobs24hCount =
      backgroundJobs.filter(
        (j) => j.status === 'failed' && Date.parse(String(j.lastAttemptAt || j.createdAt || '')) >= cutoff24h
      ).length +
      webhookLogs.filter(
        (w) => w.status === 'failed' && Date.parse(w.processedAt || '') >= cutoff24h
      ).length;

    const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
    const stripeMode: 'live' | 'test' = stripeKey.startsWith('sk_live_') ? 'live' : 'test';

    res.status(200).json({
      generatedAt: new Date().toISOString(),
      stripeMode,
      companiesMetrics,
      users: allUsers,
      pendingSignups,
      webhookLogs,
      backgroundJobs,
      recentAuditLogs,
      failedJobs24hCount,
    });
  } catch (err) {
    sendError(res, err);
  }
}

// ============================================================================
// 9. superAdminResetUserPin
// Resets (or creates) any user's 6-digit PIN across any company via Admin SDK,
// revokes old device sessions, and records audited Change Log + Platform Audit entries.
// ============================================================================
export async function superAdminResetUserPin(req: Request, res: Response): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const decoded = await verifyCaller(req);
    await assertSuperAdminOnly(decoded);

    const body = (req.body || {}) as {
      companyId?: string;
      memberId?: string;
      newPin?: string;
    };

    const companyId = body.companyId;
    const memberId = String(body.memberId || '').trim();
    const newPin = String(body.newPin || '').trim();

    if (!isValidCompanyId(companyId)) {
      res.status(400).json({ error: 'Valid companyId is required.' });
      return;
    }
    if (!memberId || memberId.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(memberId)) {
      res.status(400).json({ error: 'Valid memberId is required.' });
      return;
    }
    if (!/^\d{6}$/.test(newPin)) {
      res.status(400).json({ error: 'New PIN must be exactly 6 numeric digits.' });
      return;
    }

    const [companySnap, memberSnap] = await Promise.all([
      db.collection('companies').doc(companyId).get(),
      getTenantCollectionRef(companyId, 'team_members').doc(memberId).get(),
    ]);

    if (!companySnap.exists) {
      res.status(404).json({ error: 'Company workspace not found.' });
      return;
    }
    if (!memberSnap.exists) {
      res.status(404).json({ error: 'Team member not found in that company.' });
      return;
    }

    const company = companySnap.data() as CompanyDoc;
    const member = memberSnap.data() || {};
    const username = String(member.username || '').trim().toLowerCase();
    const memberName = String(member.name || username || 'Team Member').trim();
    const memberRole = String(member.role || 'standard');
    if (!username) {
      res.status(400).json({ error: 'Team member record is missing a valid sign-in handle.' });
      return;
    }

    const syntheticEmail = buildSyntheticPinEmailServer(username, companyId);
    let targetUid: string | null = typeof member.authUid === 'string' ? member.authUid : null;

    if (targetUid) {
      try {
        await adminAuth.getUser(targetUid);
      } catch {
        targetUid = null;
      }
    }
    if (!targetUid) {
      try {
        const byEmail = await adminAuth.getUserByEmail(syntheticEmail);
        targetUid = byEmail.uid;
      } catch {
        targetUid = null;
      }
    }

    if (targetUid) {
      await adminAuth.updateUser(targetUid, {
        password: newPin,
        displayName: memberName,
      });
      await adminAuth.revokeRefreshTokens(targetUid);
    } else {
      const created = await adminAuth.createUser({
        email: syntheticEmail,
        password: newPin,
        displayName: memberName,
      });
      targetUid = created.uid;
    }

    const nowIso = new Date().toISOString();
    const nowUk = new Date().toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const batch = db.batch();
    batch.set(
      getTenantCollectionRef(companyId, 'team_members').doc(memberId),
      {
        authUid: targetUid,
        hasPinConfigured: true,
        updatedAt: nowIso,
      },
      { merge: true }
    );
    batch.set(
      db.collection('user_memberships').doc(targetUid),
      {
        uid: targetUid,
        companyId,
        memberId,
        username,
        displayName: memberName,
        role: memberRole,
        status: member.status === 'suspended' ? 'revoked' : 'active',
        createdAt: typeof member.createdAt === 'string' ? member.createdAt : nowIso,
        updatedAt: nowIso,
      },
      { merge: true }
    );
    batch.delete(db.collection('users').doc(targetUid).collection('active_session').doc('current'));

    const logId = `chg_pin_${crypto.randomBytes(6).toString('hex')}`;
    batch.set(getTenantCollectionRef(companyId, 'changelog').doc(logId), {
      id: logId,
      timestamp: nowUk,
      isoTimestamp: nowIso,
      userName: decoded.email || 'Platform Super Admin',
      action: 'update',
      title: `PIN Reset: ${memberName}`,
      details: `Platform Super Admin reset the 6-digit sign-in PIN for ${memberName} (@${username}) and cleared active sessions.`,
      orgId: companyId,
    });

    await batch.commit();

    await logAdminActionServer({
      actorId: decoded.uid,
      actorEmail: decoded.email,
      action: 'RESET_USER_PIN',
      targetType: 'user',
      targetId: memberId,
      tenantId: companyId,
      tenantName: company.name,
      severity: 'warning',
      metadata: { username, memberName, uid: targetUid, forcedSignOut: true },
    }).catch(() => {});

    res.status(200).json({
      ok: true,
      uid: targetUid,
      companyId,
      companyName: company.name,
      companyCode: company.code,
      memberId,
      memberName,
      username,
      forcedSignOut: true,
    });
  } catch (err) {
    sendError(res, err);
  }
}

// ============================================================================
// 10. superAdminForceSignOutUser
// Immediately revokes refresh tokens & clears active single-session device slot
// for a user across any company.
// ============================================================================
export async function superAdminForceSignOutUser(req: Request, res: Response): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const decoded = await verifyCaller(req);
    await assertSuperAdminOnly(decoded);

    const body = (req.body || {}) as {
      uid?: string;
      companyId?: string;
      memberName?: string;
      username?: string;
    };

    const uid = String(body.uid || '').trim();
    if (!uid || uid.length > 128) {
      res.status(400).json({ error: 'Valid user authUid is required.' });
      return;
    }

    await adminAuth.revokeRefreshTokens(uid).catch(() => {});
    await db
      .collection('users')
      .doc(uid)
      .collection('active_session')
      .doc('current')
      .delete()
      .catch(() => {});

    if (body.companyId && isValidCompanyId(body.companyId)) {
      const nowIso = new Date().toISOString();
      const nowUk = new Date().toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      const logId = `chg_signout_${crypto.randomBytes(6).toString('hex')}`;
      const label = body.memberName || body.username || uid;
      await getTenantCollectionRef(body.companyId, 'changelog')
        .doc(logId)
        .set({
          id: logId,
          timestamp: nowUk,
          isoTimestamp: nowIso,
          userName: decoded.email || 'Platform Super Admin',
          action: 'update',
          title: `Force Sign-Out: ${label}`,
          details: `Platform Super Admin cleared active device session and revoked tokens for ${label}.`,
          orgId: body.companyId,
        })
        .catch(() => {});
    }

    await logAdminActionServer({
      actorId: decoded.uid,
      actorEmail: decoded.email,
      action: 'FORCE_SIGN_OUT_USER',
      targetType: 'user',
      targetId: uid,
      tenantId: body.companyId || null,
      severity: 'warning',
      metadata: { memberName: body.memberName || null, username: body.username || null },
    }).catch(() => {});

    res.status(200).json({ ok: true, uid });
  } catch (err) {
    sendError(res, err);
  }
}

// ============================================================================
// 11. superAdminPlatformAction
// Unified strictly-locked Super Admin action router with mandatory audit logging
// for tenant governance, billing overrides/resync, user support, job retry,
// GDPR data export, guarded deletion, and impersonation telemetry.
// ============================================================================
export async function superAdminPlatformAction(req: Request, res: Response): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const decoded = await verifyCaller(req);
    await assertSuperAdminOnly(decoded);

    const body = (req.body || {}) as Record<string, unknown>;
    const action = String(body.action || '').trim();
    const nowIso = new Date().toISOString();

    switch (action) {
      case 'update_tenant_status': {
        const companyId = String(body.companyId || '');
        const nextStatus = body.status === 'suspended' ? 'suspended' : 'active';
        const reason = String(body.reason || '').trim();
        if (!isValidCompanyId(companyId)) {
          res.status(400).json({ error: 'Valid companyId is required.' });
          return;
        }
        if (reason.length < 3) {
          res.status(400).json({ error: 'A brief reason note (at least 3 characters) is required.' });
          return;
        }
        const ref = db.collection('companies').doc(companyId);
        const snap = await ref.get();
        if (!snap.exists) {
          res.status(404).json({ error: 'Organisation not found.' });
          return;
        }
        const prev = snap.data() as CompanyDoc & { suspensionReason?: string | null };
        const updates = {
          status: nextStatus,
          suspensionReason: nextStatus === 'suspended' ? reason.slice(0, 500) : null,
          updatedAt: nowIso,
        };
        const batch = db.batch();
        batch.set(ref, updates, { merge: true });
        if (prev.code) {
          batch.set(
            db.collection('company_codes').doc(prev.code),
            { status: nextStatus, updatedAt: nowIso },
            { merge: true }
          );
        }
        await batch.commit();

        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          action: nextStatus === 'suspended' ? 'SUSPEND_TENANT' : 'REACTIVATE_TENANT',
          targetType: 'tenant',
          targetId: companyId,
          tenantId: companyId,
          tenantName: prev.name,
          severity: nextStatus === 'suspended' ? 'critical' : 'warning',
          before: { status: prev.status, suspensionReason: prev.suspensionReason || null },
          after: { status: nextStatus, suspensionReason: updates.suspensionReason },
          metadata: { reason },
        });

        res.status(200).json({ ok: true, companyId, ...updates });
        return;
      }

      case 'extend_tenant_trial': {
        const companyId = String(body.companyId || '');
        const trialEndsAt = typeof body.trialEndsAt === 'string' && body.trialEndsAt.trim() ? body.trialEndsAt.trim() : null;
        if (!isValidCompanyId(companyId)) {
          res.status(400).json({ error: 'Valid companyId is required.' });
          return;
        }
        const ref = db.collection('companies').doc(companyId);
        const snap = await ref.get();
        if (!snap.exists) {
          res.status(404).json({ error: 'Organisation not found.' });
          return;
        }
        const prev = snap.data() as CompanyDoc & { trialEndsAt?: string | null; planTier?: string };
        const nextPlanTier =
          typeof body.planTier === 'string' && ['trial', 'starter', 'standard', 'enterprise'].includes(body.planTier)
            ? body.planTier
            : prev.planTier || (prev.subscriptionStatus === 'active' ? 'standard' : 'trial');

        const updates = {
          trialEndsAt,
          planTier: nextPlanTier,
          updatedAt: nowIso,
        };
        await ref.set(updates, { merge: true });

        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          action: 'EXTEND_TENANT_TRIAL',
          targetType: 'tenant',
          targetId: companyId,
          tenantId: companyId,
          tenantName: prev.name,
          severity: 'info',
          before: { trialEndsAt: prev.trialEndsAt || null, planTier: prev.planTier || null },
          after: { trialEndsAt, planTier: nextPlanTier },
        });

        res.status(200).json({ ok: true, companyId, ...updates });
        return;
      }

      case 'update_tenant_feature_flags': {
        const companyId = String(body.companyId || '');
        const flagsRaw = (body.featureFlags || {}) as Record<string, unknown>;
        if (!isValidCompanyId(companyId)) {
          res.status(400).json({ error: 'Valid companyId is required.' });
          return;
        }
        const allowedKeys = ['qrReactivePortal', 'poModule', 'contractorPortal', 'documentVault', 'betaModules'];
        const cleanedFlags: Record<string, boolean> = {};
        for (const k of allowedKeys) {
          if (typeof flagsRaw[k] === 'boolean') {
            cleanedFlags[k] = flagsRaw[k] as boolean;
          }
        }
        const ref = db.collection('companies').doc(companyId);
        const snap = await ref.get();
        if (!snap.exists) {
          res.status(404).json({ error: 'Organisation not found.' });
          return;
        }
        const prev = snap.data() as CompanyDoc & { featureFlags?: Record<string, boolean> };
        await ref.set({ featureFlags: cleanedFlags, updatedAt: nowIso }, { merge: true });

        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          action: 'UPDATE_TENANT_FEATURE_FLAGS',
          targetType: 'tenant',
          targetId: companyId,
          tenantId: companyId,
          tenantName: prev.name,
          severity: 'info',
          before: { featureFlags: prev.featureFlags || {} },
          after: { featureFlags: cleanedFlags },
        });

        res.status(200).json({ ok: true, companyId, featureFlags: cleanedFlags });
        return;
      }

      case 'update_grace_capacity': {
        const companyId = String(body.companyId || '');
        const extraSeatsRaw = body.graceSeatOverride;
        const extraSeats =
          extraSeatsRaw === null || extraSeatsRaw === '' || extraSeatsRaw === undefined
            ? null
            : Math.max(0, Math.min(5000, Math.floor(Number(extraSeatsRaw))));
        const expiresAt =
          typeof body.graceSeatOverrideExpiresAt === 'string' && body.graceSeatOverrideExpiresAt.trim()
            ? body.graceSeatOverrideExpiresAt.trim()
            : null;
        if (!isValidCompanyId(companyId)) {
          res.status(400).json({ error: 'Valid companyId is required.' });
          return;
        }
        const ref = db.collection('companies').doc(companyId);
        const snap = await ref.get();
        if (!snap.exists) {
          res.status(404).json({ error: 'Organisation not found.' });
          return;
        }
        const prev = snap.data() as CompanyDoc & {
          graceSeatOverride?: number | null;
          graceSeatOverrideExpiresAt?: string | null;
        };
        const updates = {
          graceSeatOverride: extraSeats && extraSeats > 0 ? extraSeats : null,
          graceSeatOverrideExpiresAt: extraSeats && extraSeats > 0 ? expiresAt : null,
          updatedAt: nowIso,
        };
        await ref.set(updates, { merge: true });

        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          action: 'UPDATE_GRACE_CAPACITY',
          targetType: 'billing',
          targetId: companyId,
          tenantId: companyId,
          tenantName: prev.name,
          severity: 'warning',
          before: {
            graceSeatOverride: prev.graceSeatOverride || null,
            graceSeatOverrideExpiresAt: prev.graceSeatOverrideExpiresAt || null,
          },
          after: {
            graceSeatOverride: updates.graceSeatOverride,
            graceSeatOverrideExpiresAt: updates.graceSeatOverrideExpiresAt,
          },
        });

        res.status(200).json({ ok: true, companyId, ...updates });
        return;
      }

      case 'update_tenant_plan_tier': {
        const companyId = String(body.companyId || '');
        const planTier = String(body.planTier || '');
        if (!isValidCompanyId(companyId) || !['trial', 'starter', 'standard', 'enterprise'].includes(planTier)) {
          res.status(400).json({ error: 'Valid companyId and planTier are required.' });
          return;
        }
        const ref = db.collection('companies').doc(companyId);
        const snap = await ref.get();
        if (!snap.exists) {
          res.status(404).json({ error: 'Organisation not found.' });
          return;
        }
        const prev = snap.data() as CompanyDoc & { planTier?: string };
        await ref.set({ planTier, updatedAt: nowIso }, { merge: true });

        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          action: 'UPDATE_PLAN_TIER',
          targetType: 'tenant',
          targetId: companyId,
          tenantId: companyId,
          tenantName: prev.name,
          before: { planTier: prev.planTier || null },
          after: { planTier },
        });
        res.status(200).json({ ok: true, companyId, planTier });
        return;
      }

      case 'toggle_user_status': {
        const companyId = String(body.companyId || '');
        const memberId = String(body.memberId || '').trim();
        const nextStatus = body.status === 'suspended' ? 'suspended' : 'active';
        if (!isValidCompanyId(companyId) || !memberId || !/^[a-zA-Z0-9_-]+$/.test(memberId)) {
          res.status(400).json({ error: 'Valid companyId and memberId are required.' });
          return;
        }
        const [companySnap, memberSnap] = await Promise.all([
          db.collection('companies').doc(companyId).get(),
          getTenantCollectionRef(companyId, 'team_members').doc(memberId).get(),
        ]);
        if (!memberSnap.exists) {
          res.status(404).json({ error: 'User record not found.' });
          return;
        }
        const prev = memberSnap.data() || {};
        const companyName = (companySnap.data() as CompanyDoc | undefined)?.name || companyId;
        const authUid = typeof prev.authUid === 'string' ? prev.authUid : null;

        const batch = db.batch();
        batch.set(
          getTenantCollectionRef(companyId, 'team_members').doc(memberId),
          { status: nextStatus, updatedAt: nowIso },
          { merge: true }
        );
        if (authUid) {
          batch.set(
            db.collection('user_memberships').doc(authUid),
            { status: nextStatus === 'suspended' ? 'revoked' : 'active', updatedAt: nowIso },
            { merge: true }
          );
          if (nextStatus === 'suspended') {
            batch.delete(db.collection('users').doc(authUid).collection('active_session').doc('current'));
          }
        }
        await batch.commit();

        if (authUid) {
          await adminAuth
            .updateUser(authUid, { disabled: nextStatus === 'suspended' })
            .catch(() => {});
          if (nextStatus === 'suspended') {
            await adminAuth.revokeRefreshTokens(authUid).catch(() => {});
          }
        }

        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          action: nextStatus === 'suspended' ? 'DISABLE_USER' : 'ENABLE_USER',
          targetType: 'user',
          targetId: memberId,
          tenantId: companyId,
          tenantName: companyName,
          severity: nextStatus === 'suspended' ? 'warning' : 'info',
          before: { status: prev.status || 'active', username: prev.username },
          after: { status: nextStatus, username: prev.username },
        });

        res.status(200).json({ ok: true, companyId, memberId, status: nextStatus });
        return;
      }

      case 'generate_user_reset_link': {
        const companyId = String(body.companyId || '');
        const memberId = String(body.memberId || '').trim();
        if (!isValidCompanyId(companyId) || !memberId || !/^[a-zA-Z0-9_-]+$/.test(memberId)) {
          res.status(400).json({ error: 'Valid companyId and memberId are required.' });
          return;
        }
        const [companySnap, memberSnap] = await Promise.all([
          db.collection('companies').doc(companyId).get(),
          getTenantCollectionRef(companyId, 'team_members').doc(memberId).get(),
        ]);
        if (!memberSnap.exists) {
          res.status(404).json({ error: 'User not found.' });
          return;
        }
        const member = memberSnap.data() || {};
        const company = companySnap.data() as CompanyDoc | undefined;
        const email = typeof member.email === 'string' && !member.email.endsWith('@ppm-tracker.local')
          ? member.email.trim()
          : null;

        let resetLink: string | null = null;
        let deliveryNote: string;
        if (email) {
          try {
            resetLink = await adminAuth.generatePasswordResetLink(email);
            deliveryNote =
              'Firebase password reset link generated (copy and send to user — external SMTP queue is not yet connected).';
          } catch {
            deliveryNote =
              'User authenticates via Google Sign-In or has not registered an email/password credential yet. Share their Company Code and Portal URL directly.';
          }
        } else {
          deliveryNote =
            'This user signs in with a Company Code + 6-Digit PIN (no external email password). Use Reset 6-Digit PIN to issue a fresh PIN.';
        }

        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          action: 'TRIGGER_PASSWORD_RESET',
          targetType: 'user',
          targetId: memberId,
          tenantId: companyId,
          tenantName: company?.name || companyId,
          metadata: { email: email || null, hasResetLink: Boolean(resetLink) },
        });

        res.status(200).json({
          ok: true,
          email,
          resetLink,
          deliveryNote,
          companyCode: company?.code || '',
          portalUrl: (process.env.APP_URL || 'https://estatescafm.com').replace(/\/+$/, ''),
        });
        return;
      }

      case 'resync_tenant_billing': {
        const companyId = String(body.companyId || '');
        if (!isValidCompanyId(companyId)) {
          res.status(400).json({ error: 'Valid companyId is required.' });
          return;
        }
        const snap = await db.collection('companies').doc(companyId).get();
        if (!snap.exists) {
          res.status(404).json({ error: 'Organisation not found.' });
          return;
        }
        const company = snap.data() as CompanyDoc;
        const stripe = getStripeClient();

        let sub: Stripe.Subscription | null = null;
        if (company.stripeSubscriptionId) {
          sub = await stripe.subscriptions.retrieve(company.stripeSubscriptionId).catch(() => null);
        }
        if (!sub && company.stripeCustomerId) {
          const list = await stripe.subscriptions.list({
            customer: company.stripeCustomerId,
            limit: 1,
            status: 'all',
          });
          sub = list.data[0] || null;
        }

        if (!sub) {
          await logAdminActionServer({
            actorId: decoded.uid,
            actorEmail: decoded.email,
            action: 'RESYNC_TENANT_BILLING',
            targetType: 'billing',
            targetId: companyId,
            tenantId: companyId,
            tenantName: company.name,
            metadata: { result: 'no_stripe_subscription_found' },
          });
          res.status(200).json({
            ok: true,
            synced: false,
            message: 'No active or historical Stripe subscription was found for this organisation.',
          });
          return;
        }

        const syncedState = await syncSubscriptionToCompanyDoc(companyId, sub);
        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          action: 'RESYNC_TENANT_BILLING',
          targetType: 'billing',
          targetId: companyId,
          tenantId: companyId,
          tenantName: company.name,
          before: {
            subscriptionStatus: company.subscriptionStatus || 'none',
            seatCount: company.seatCount ?? 0,
          },
          after: {
            subscriptionStatus: syncedState.subscriptionStatus,
            seatCount: syncedState.seatCount,
          },
        });

        res.status(200).json({
          ok: true,
          synced: true,
          state: syncedState,
          message: `Synced from Stripe: ${syncedState.subscriptionStatus} (${syncedState.seatCount} billed seats).`,
        });
        return;
      }

      case 'retry_background_job': {
        const jobId = String(body.jobId || '').trim();
        if (!jobId || !/^[a-zA-Z0-9_-]+$/.test(jobId)) {
          res.status(400).json({ error: 'Valid jobId is required.' });
          return;
        }
        const jobRef = db.collection('platform_background_jobs').doc(jobId);
        const jobSnap = await jobRef.get();
        if (!jobSnap.exists) {
          res.status(404).json({ error: 'Background job record not found.' });
          return;
        }
        const job = jobSnap.data() || {};
        const nextAttempts = (typeof job.attempts === 'number' ? job.attempts : 1) + 1;

        if (job.jobType === 'stripe_webhook' && typeof job.tenantId === 'string' && isValidCompanyId(job.tenantId)) {
          const companySnap = await db.collection('companies').doc(job.tenantId).get();
          const company = companySnap.data() as CompanyDoc | undefined;
          if (company?.stripeSubscriptionId) {
            const stripe = getStripeClient();
            const sub = await stripe.subscriptions.retrieve(company.stripeSubscriptionId);
            await syncSubscriptionToCompanyDoc(job.tenantId, sub);
          }
        }

        await jobRef.set(
          {
            status: 'resolved',
            attempts: nextAttempts,
            lastAttemptAt: nowIso,
            resolvedAt: nowIso,
          },
          { merge: true }
        );

        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          action: 'RETRY_BACKGROUND_JOB',
          targetType: 'background_job',
          targetId: jobId,
          tenantId: typeof job.tenantId === 'string' ? job.tenantId : null,
          metadata: { jobType: job.jobType, attempts: nextAttempts },
        });

        res.status(200).json({ ok: true, jobId, status: 'resolved', attempts: nextAttempts });
        return;
      }

      case 'export_tenant_data': {
        const companyId = String(body.companyId || '');
        if (!isValidCompanyId(companyId)) {
          res.status(400).json({ error: 'Valid companyId is required.' });
          return;
        }
        const companySnap = await db.collection('companies').doc(companyId).get();
        if (!companySnap.exists) {
          res.status(404).json({ error: 'Organisation not found.' });
          return;
        }
        const company = companySnap.data() as CompanyDoc;
        const collectionNames = [
          'assets',
          'contractors',
          'callouts',
          'workOrders',
          'documents',
          'ppm_regimes',
          'checklist_templates',
          'purchase_orders',
          'cost_codes',
          'team_members',
          'changelog',
        ];
        const exportedCollections: Record<string, unknown[]> = {};
        await Promise.all(
          collectionNames.map(async (col) => {
            const snap = await getTenantCollectionRef(companyId, col).limit(1000).get();
            exportedCollections[col] = snap.docs.map((d) => d.data());
          })
        );

        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          action: 'EXPORT_TENANT_DATA',
          targetType: 'tenant',
          targetId: companyId,
          tenantId: companyId,
          tenantName: company.name,
          severity: 'warning',
          metadata: {
            counts: Object.fromEntries(
              Object.entries(exportedCollections).map(([k, arr]) => [k, arr.length])
            ),
          },
        });

        res.status(200).json({
          ok: true,
          exportedAt: nowIso,
          company,
          collections: exportedCollections,
        });
        return;
      }

      case 'delete_tenant_data': {
        const companyId = String(body.companyId || '');
        const confirmCompanyName = String(body.confirmCompanyName || '').trim();
        if (!isValidCompanyId(companyId)) {
          res.status(400).json({ error: 'Valid companyId is required.' });
          return;
        }
        if (companyId === DEFAULT_COMPANY_ID) {
          res.status(400).json({
            error: 'The primary default platform workspace cannot be deleted via bulk purge.',
          });
          return;
        }
        const companyRef = db.collection('companies').doc(companyId);
        const companySnap = await companyRef.get();
        if (!companySnap.exists) {
          res.status(404).json({ error: 'Organisation not found.' });
          return;
        }
        const company = companySnap.data() as CompanyDoc;
        if (confirmCompanyName !== company.name) {
          res.status(400).json({
            error: `Confirmation name does not match "${company.name}". Deletion aborted.`,
          });
          return;
        }

        const subcollections = [
          'assets',
          'contractors',
          'callouts',
          'workOrders',
          'documents',
          'ppm_regimes',
          'checklist_templates',
          'purchase_orders',
          'cost_codes',
          'team_members',
          'changelog',
          'personal_jobs',
          'contractor_links',
          'contractor_submissions',
        ];

        let deletedDocsCount = 0;
        for (const col of subcollections) {
          const snap = await db.collection('companies').doc(companyId).collection(col).limit(400).get();
          if (snap.empty) continue;
          const batch = db.batch();
          snap.docs.forEach((docSnap) => {
            batch.delete(docSnap.ref);
            deletedDocsCount += 1;
          });
          await batch.commit();
        }

        // Revoke user memberships tied to this tenant
        const membershipsSnap = await db
          .collection('user_memberships')
          .where('companyId', '==', companyId)
          .limit(300)
          .get();
        if (!membershipsSnap.empty) {
          const mBatch = db.batch();
          membershipsSnap.docs.forEach((d) => mBatch.delete(d.ref));
          await mBatch.commit();
        }

        const finalBatch = db.batch();
        if (company.code) {
          finalBatch.delete(db.collection('company_codes').doc(company.code));
        }
        finalBatch.delete(companyRef);
        await finalBatch.commit();

        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          action: 'DELETE_TENANT_DATA',
          targetType: 'tenant',
          targetId: companyId,
          tenantId: companyId,
          tenantName: company.name,
          severity: 'critical',
          before: { name: company.name, code: company.code, status: company.status },
          after: null,
          metadata: { deletedDocsCount, revokedMemberships: membershipsSnap.size },
        });

        res.status(200).json({
          ok: true,
          companyId,
          deletedDocsCount,
          revokedMemberships: membershipsSnap.size,
        });
        return;
      }

      case 'log_impersonation': {
        const phase = body.phase === 'end' ? 'end' : 'start';
        const companyId = String(body.companyId || '');
        const companyName = String(body.companyName || companyId);
        const impersonatedUserId =
          typeof body.impersonatedUserId === 'string' ? body.impersonatedUserId : null;
        const impersonatedUserName =
          typeof body.impersonatedUserName === 'string' ? body.impersonatedUserName : null;

        await logAdminActionServer({
          actorId: decoded.uid,
          actorEmail: decoded.email,
          impersonatedUserId,
          action: phase === 'start' ? 'IMPERSONATION_START' : 'IMPERSONATION_END',
          targetType: 'tenant',
          targetId: companyId || 'platform',
          tenantId: companyId || null,
          tenantName: companyName || null,
          severity: phase === 'start' ? 'warning' : 'info',
          metadata: {
            mode: 'read_write',
            impersonatedUserName,
          },
        });
        res.status(200).json({ ok: true });
        return;
      }

      default:
        res.status(400).json({ error: `Unsupported platform admin action: "${action}".` });
        return;
    }
  } catch (err) {
    sendError(res, err);
  }
}
