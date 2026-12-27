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
        if (
          session.metadata?.flow === 'self_serve_onboarding' &&
          session.metadata?.signupId
        ) {
          await provisionCompanyFromPendingSignup(stripe, session.metadata.signupId, session);
          break;
        }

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
      currentPeriodEnd =
        typeof sub.current_period_end === 'number'
          ? new Date(sub.current_period_end * 1000).toISOString()
          : null;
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
          db.collection('companies').doc(companyId).collection('cost_code_budgets').doc(cc.id),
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
