/**
 * Stripe Payment Links & Customer Portal helpers (Option A — zero-backend billing).
 *
 * Uses Stripe's official Payment Link URL query parameters:
 * - `client_reference_id`: attaches the Estates CAFM company ID/code to the Checkout
 *   Session so Stripe payment notifications and Dashboard clearly identify which
 *   organisation paid.
 * - `prefilled_email`: pre-populates the admin's real email address (skipping internal
 *   `@ppm-tracker.local` PIN shadow accounts).
 */

export const DEFAULT_STRIPE_PAYMENT_LINK_URL =
  'https://buy.stripe.com/7sY00la3GgZo2Dd6Soasg00';

export const DEFAULT_STRIPE_CUSTOMER_PORTAL_URL =
  'https://billing.stripe.com/p/login/7sY00la3GgZo2Dd6Soasg00';

export const DEFAULT_STRIPE_PRICE_PER_SEAT_GBP = 166;
export const DEFAULT_STRIPE_PRICE_LABEL = '£166 / per user / per month';

/**
 * Formats the estimated monthly subscription total in GBP for a given seat count.
 */
export function formatEstimatedMonthlyTotalGbp(
  seatCount: number,
  pricePerSeatGbp = DEFAULT_STRIPE_PRICE_PER_SEAT_GBP
): string {
  const safeSeats = Math.max(1, Math.floor(Number.isFinite(seatCount) ? seatCount : 1));
  const total = safeSeats * pricePerSeatGbp;
  return `£${total.toLocaleString('en-GB')}`;
}

const INTERNAL_PIN_EMAIL_DOMAIN = '@ppm-tracker.local';

function readEnvVar(key: string): string | undefined {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
  const raw = metaEnv?.[key];
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : undefined;
}

/**
 * Validates that a URL is a safe HTTPS Stripe-hosted URL.
 */
export function isValidStripeHostedUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname === 'buy.stripe.com' ||
      parsed.hostname === 'billing.stripe.com' ||
      parsed.hostname.endsWith('.stripe.com')
    );
  } catch {
    return false;
  }
}

/**
 * Returns the configured Stripe Payment Link base URL, falling back to the
 * default live Estates CAFM Payment Link.
 */
export function getStripePaymentLinkBaseUrl(overrideUrl?: string): string {
  const candidate =
    overrideUrl?.trim() ||
    readEnvVar('VITE_STRIPE_PAYMENT_LINK_URL') ||
    DEFAULT_STRIPE_PAYMENT_LINK_URL;
  return isValidStripeHostedUrl(candidate) ? candidate : DEFAULT_STRIPE_PAYMENT_LINK_URL;
}

/**
 * Returns the configured Stripe Customer Portal URL if set and valid, or null.
 */
export function getStripeCustomerPortalUrl(overrideUrl?: string): string | null {
  const candidate =
    overrideUrl?.trim() ||
    readEnvVar('VITE_STRIPE_PORTAL_URL') ||
    DEFAULT_STRIPE_CUSTOMER_PORTAL_URL;
  return isValidStripeHostedUrl(candidate) ? candidate : null;
}

/**
 * Stripe requires `client_reference_id` to contain only alphanumeric characters,
 * underscores, or hyphens, with a maximum length of 200 characters.
 */
export function sanitizeStripeClientReferenceId(
  companyId?: string | null,
  companyCode?: string | null
): string | null {
  const parts = [companyId, companyCode]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter((part) => part.length > 0);

  if (parts.length === 0) return null;

  const combined = parts.join('__');
  const cleaned = combined
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 200);

  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Returns true only for real, customer-facing email addresses (excludes internal
 * Firebase PIN shadow emails like `john.smith@ppm-tracker.local`).
 */
export function isPrefillableCustomerEmail(email?: string | null): boolean {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || trimmed.endsWith(INTERNAL_PIN_EMAIL_DOMAIN)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export interface BuildStripePaymentLinkOptions {
  companyId?: string | null;
  companyCode?: string | null;
  email?: string | null;
  baseUrl?: string;
}

/**
 * Builds the Stripe Payment Link URL enriched with optional `client_reference_id`
 * and `prefilled_email` query parameters.
 */
export function buildStripePaymentLinkUrl(options: BuildStripePaymentLinkOptions = {}): string {
  const base = getStripePaymentLinkBaseUrl(options.baseUrl);
  const url = new URL(base);

  const clientRef = sanitizeStripeClientReferenceId(options.companyId, options.companyCode);
  if (clientRef) {
    url.searchParams.set('client_reference_id', clientRef);
  }

  if (isPrefillableCustomerEmail(options.email)) {
    url.searchParams.set('prefilled_email', options.email!.trim());
  }

  return url.toString();
}

/**
 * Builds the Stripe Customer Portal login URL with optional `prefilled_email`
 * (skipping internal `@ppm-tracker.local` PIN shadow accounts).
 */
export function buildStripeCustomerPortalUrl(options?: {
  email?: string | null;
  baseUrl?: string;
}): string | null {
  const base = getStripeCustomerPortalUrl(options?.baseUrl);
  if (!base) return null;

  const url = new URL(base);
  if (isPrefillableCustomerEmail(options?.email)) {
    url.searchParams.set('prefilled_email', options!.email!.trim());
  }
  return url.toString();
}
