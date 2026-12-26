import type { CompanyRecord, CompanySubscriptionStatus } from '../types';
import {
  DEFAULT_STRIPE_PRICE_PER_SEAT_GBP,
  formatEstimatedMonthlyTotalGbp,
} from './stripePaymentLinks';

const DEFAULT_ENDPOINTS = {
  createCheckoutSession: 'https://createcheckoutsession-dyqmh5r3oa-nw.a.run.app',
  createPortalSession: 'https://createportalsession-dyqmh5r3oa-nw.a.run.app',
  syncCompanySubscriptionSeats:
    'https://synccompanysubscriptionseats-dyqmh5r3oa-nw.a.run.app',
} as const;

function readEnv(key: string): string | undefined {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
  const val = metaEnv?.[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : undefined;
}

export function getStripeBillingEndpoints() {
  return {
    createCheckoutSession:
      readEnv('VITE_STRIPE_CHECKOUT_URL') || DEFAULT_ENDPOINTS.createCheckoutSession,
    createPortalSession:
      readEnv('VITE_STRIPE_PORTAL_SESSION_URL') || DEFAULT_ENDPOINTS.createPortalSession,
    syncCompanySubscriptionSeats:
      readEnv('VITE_STRIPE_SYNC_SEATS_URL') || DEFAULT_ENDPOINTS.syncCompanySubscriptionSeats,
  };
}

export function isCompanySubscriptionActive(company?: CompanyRecord | null): boolean {
  const status = company?.subscriptionStatus;
  return status === 'active' || status === 'trialing';
}

export function isCompanySubscriptionBlockedForNewSeats(company?: CompanyRecord | null): boolean {
  const status = company?.subscriptionStatus;
  return status === 'past_due' || status === 'unpaid' || status === 'canceled';
}

export interface SubscriptionStatusBadgeMeta {
  label: string;
  tone: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate';
}

export function getSubscriptionStatusMeta(
  status?: CompanySubscriptionStatus | null
): SubscriptionStatusBadgeMeta {
  switch (status) {
    case 'active':
      return { label: 'Active Subscription', tone: 'emerald' };
    case 'trialing':
      return { label: 'Trial Active', tone: 'blue' };
    case 'past_due':
      return { label: 'Payment Past Due', tone: 'amber' };
    case 'unpaid':
      return { label: 'Payment Unpaid', tone: 'rose' };
    case 'canceled':
      return { label: 'Subscription Canceled', tone: 'rose' };
    case 'incomplete':
      return { label: 'Checkout Incomplete', tone: 'amber' };
    default:
      return { label: 'Not Subscribed Yet', tone: 'slate' };
  }
}

export interface BillingReturnBanner {
  status: 'success' | 'canceled' | 'portal_return';
  companyId?: string;
}

export function parseBillingReturnFromSearch(search: string): BillingReturnBanner | null {
  if (!search) return null;
  try {
    const params = new URLSearchParams(search);
    const billing = params.get('billing');
    if (billing === 'success' || billing === 'canceled' || billing === 'portal_return') {
      return {
        status: billing,
        companyId: params.get('companyId') || undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function formatSeatChangePreview(
  currentActiveUsers: number,
  delta: 1 | -1,
  pricePerSeatGbp = DEFAULT_STRIPE_PRICE_PER_SEAT_GBP
): {
  currentBillableSeats: number;
  nextBillableSeats: number;
  nextMonthlyTotal: string;
} {
  const currentBillableSeats = Math.max(1, currentActiveUsers);
  const nextRaw = Math.max(0, currentActiveUsers + delta);
  const nextBillableSeats = Math.max(1, nextRaw);
  return {
    currentBillableSeats,
    nextBillableSeats,
    nextMonthlyTotal: formatEstimatedMonthlyTotalGbp(nextBillableSeats, pricePerSeatGbp),
  };
}
