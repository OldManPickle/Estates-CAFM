import { auth } from '../firebase';
import type { CompanySubscriptionStatus } from '../types';
import { getStripeBillingEndpoints } from '../utils/stripeBillingHelpers';

export {
  formatSeatChangePreview,
  getStripeBillingEndpoints,
  getSubscriptionStatusMeta,
  isCompanySubscriptionActive,
  isCompanySubscriptionBlockedForNewSeats,
  parseBillingReturnFromSearch,
  type BillingReturnBanner,
  type SubscriptionStatusBadgeMeta,
} from '../utils/stripeBillingHelpers';

export interface CheckoutSessionResponse {
  url: string;
  mode: 'checkout' | 'portal';
  activeUserCount: number;
  billableSeats: number;
}

export interface PortalSessionResponse {
  url: string;
}

export interface SyncSeatsResponse {
  synced: boolean;
  reason: 'updated' | 'already_in_sync' | 'no_subscription' | 'subscription_not_active';
  activeUserCount: number;
  previousSeats?: number;
  seatCount: number;
  targetSeats: number;
  subscriptionStatus: CompanySubscriptionStatus;
  currentPeriodEnd?: string | null;
}

async function postAuthedBillingEndpoint<T>(
  url: string,
  payload: Record<string, unknown>
): Promise<T> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in as a Company Administrator to manage billing.');
  }

  const idToken = await currentUser.getIdToken();
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(
      data?.error || `Billing service request failed (HTTP ${response.status}).`
    );
  }
  return data;
}

export async function startCompanyStripeCheckout(
  companyId: string
): Promise<CheckoutSessionResponse> {
  const endpoints = getStripeBillingEndpoints();
  const returnOrigin = typeof window !== 'undefined' ? window.location.origin : undefined;
  return postAuthedBillingEndpoint<CheckoutSessionResponse>(endpoints.createCheckoutSession, {
    companyId,
    returnOrigin,
  });
}

export async function openCompanyBillingPortal(
  companyId: string
): Promise<PortalSessionResponse> {
  const endpoints = getStripeBillingEndpoints();
  const returnOrigin = typeof window !== 'undefined' ? window.location.origin : undefined;
  return postAuthedBillingEndpoint<PortalSessionResponse>(endpoints.createPortalSession, {
    companyId,
    returnOrigin,
  });
}

export async function syncCompanySeatsWithStripe(
  companyId: string
): Promise<SyncSeatsResponse> {
  const endpoints = getStripeBillingEndpoints();
  return postAuthedBillingEndpoint<SyncSeatsResponse>(endpoints.syncCompanySubscriptionSeats, {
    companyId,
  });
}
