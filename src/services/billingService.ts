import type { User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CompanyRecord, ManagedTeamMember, SubscriptionStatus } from '../types';

export interface CheckoutSessionResponse {
  url: string;
  sessionId: string;
}

export interface PortalSessionResponse {
  url: string;
}

export interface UpdateSeatsResponse {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: SubscriptionStatus;
  seatCount: number;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface SeatAllocationEvaluation {
  subscriptionStatus: SubscriptionStatus;
  billedSeats: number;
  activeSeats: number;
  remainingSeats: number;
  isAtLimit: boolean;
  isOverLimit: boolean;
  canAddUser: boolean;
  requiresSubscription: boolean;
  recommendedSeats: number;
  gateReason: string | null;
}

export interface SubscriptionStatusMeta {
  label: string;
  badgeClass: string;
  dotClass: string;
  description: string;
}

const DEFAULT_FUNCTIONS_REGION = 'europe-west2';

/**
 * Resolves the Firebase Cloud Functions v2 base URL for server-side Stripe endpoints.
 * Override with `VITE_BILLING_API_BASE_URL` in `.env.local` for local emulator testing:
 *   VITE_BILLING_API_BASE_URL="http://127.0.0.1:5001/local-alchemy-b07pf/europe-west2"
 */
export function resolveBillingApiBaseUrl(): string {
  const envUrl =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_BILLING_API_BASE_URL === 'string'
      ? import.meta.env.VITE_BILLING_API_BASE_URL.trim()
      : '';
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  const projectId = firebaseConfig?.projectId || 'local-alchemy-b07pf';
  return `https://${DEFAULT_FUNCTIONS_REGION}-${projectId}.cloudfunctions.net`;
}

export function countActiveTeamSeats(teamMembers: ManagedTeamMember[]): number {
  return teamMembers.filter((m) => m.status !== 'suspended').length;
}

export function getSubscriptionStatusMeta(
  rawStatus?: SubscriptionStatus | null
): SubscriptionStatusMeta {
  const status: SubscriptionStatus = rawStatus || 'none';
  switch (status) {
    case 'active':
      return {
        label: 'Active',
        badgeClass:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
        dotClass: 'bg-emerald-500',
        description: 'Subscription active and billing per seat.',
      };
    case 'trialing':
      return {
        label: 'Trialing',
        badgeClass:
          'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
        dotClass: 'bg-sky-500',
        description: 'Trial period active with seat entitlements enabled.',
      };
    case 'past_due':
      return {
        label: 'Past Due',
        badgeClass:
          'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
        dotClass: 'bg-amber-500',
        description: 'Payment failed. Update your payment method in Manage Billing.',
      };
    case 'canceled':
      return {
        label: 'Canceled',
        badgeClass:
          'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
        dotClass: 'bg-rose-500',
        description: 'Subscription canceled. Subscribe again to add seats.',
      };
    case 'unpaid':
      return {
        label: 'Unpaid',
        badgeClass:
          'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
        dotClass: 'bg-rose-500',
        description: 'Invoices unpaid. Update billing details to restore seats.',
      };
    case 'incomplete':
      return {
        label: 'Incomplete',
        badgeClass:
          'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
        dotClass: 'bg-amber-500',
        description: 'Checkout incomplete. Finish checkout to activate seats.',
      };
    case 'none':
    default:
      return {
        label: 'Not Subscribed',
        badgeClass:
          'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        dotClass: 'bg-slate-400',
        description: 'No active Stripe seat subscription configured yet.',
      };
  }
}

/**
 * Evaluates seat allocation and UI gating for adding a new user.
 * Authoritative billing state always originates from server-written Firestore fields.
 */
export function evaluateSeatAllocation(options: {
  company?: CompanyRecord | null;
  activeSeats: number;
  isSuperAdmin?: boolean;
  isDemoMode?: boolean;
}): SeatAllocationEvaluation {
  const { company, activeSeats, isSuperAdmin = false, isDemoMode = false } = options;
  const subscriptionStatus: SubscriptionStatus = company?.subscriptionStatus || 'none';
  const billedSeats =
    typeof company?.seatCount === 'number' && Number.isFinite(company.seatCount)
      ? Math.max(0, Math.floor(company.seatCount))
      : 0;
  const remainingSeats = Math.max(0, billedSeats - activeSeats);
  const isPaidActive = subscriptionStatus === 'active' || subscriptionStatus === 'trialing';
  const isOverLimit = billedSeats > 0 && activeSeats > billedSeats;
  const isAtLimit = isPaidActive && activeSeats >= billedSeats;
  const recommendedSeats = Math.max(1, billedSeats + 1, activeSeats + 1);

  if (isDemoMode) {
    return {
      subscriptionStatus,
      billedSeats,
      activeSeats,
      remainingSeats,
      isAtLimit: false,
      isOverLimit: false,
      canAddUser: true,
      requiresSubscription: false,
      recommendedSeats,
      gateReason: null,
    };
  }

  if (isPaidActive) {
    if (activeSeats >= billedSeats) {
      return {
        subscriptionStatus,
        billedSeats,
        activeSeats,
        remainingSeats: 0,
        isAtLimit: true,
        isOverLimit,
        canAddUser: false,
        requiresSubscription: false,
        recommendedSeats,
        gateReason: `Seat limit reached (${activeSeats} of ${billedSeats} billed ${
          billedSeats === 1 ? 'seat' : 'seats'
        } used). Increase seats in Billing & Subscription before adding another user.`,
      };
    }
    return {
      subscriptionStatus,
      billedSeats,
      activeSeats,
      remainingSeats,
      isAtLimit: false,
      isOverLimit: false,
      canAddUser: true,
      requiresSubscription: false,
      recommendedSeats,
      gateReason: null,
    };
  }

  // Payment delinquent or canceled plans block seat expansion for tenant admins
  if (
    subscriptionStatus === 'past_due' ||
    subscriptionStatus === 'unpaid' ||
    subscriptionStatus === 'canceled' ||
    subscriptionStatus === 'incomplete'
  ) {
    if (isSuperAdmin) {
      return {
        subscriptionStatus,
        billedSeats,
        activeSeats,
        remainingSeats: 0,
        isAtLimit: true,
        isOverLimit: activeSeats > billedSeats,
        canAddUser: true,
        requiresSubscription: true,
        recommendedSeats,
        gateReason: null,
      };
    }
    return {
      subscriptionStatus,
      billedSeats,
      activeSeats,
      remainingSeats: 0,
      isAtLimit: true,
      isOverLimit: activeSeats > billedSeats,
      canAddUser: false,
      requiresSubscription: true,
      recommendedSeats,
      gateReason:
        subscriptionStatus === 'past_due' || subscriptionStatus === 'unpaid'
          ? 'Subscription payment is past due. Open Manage Billing to update your payment method before adding users.'
          : 'Your subscription is not active. Subscribe with enough seats in Billing & Subscription before adding users.',
    };
  }

  // subscriptionStatus === 'none'
  if (isSuperAdmin) {
    return {
      subscriptionStatus: 'none',
      billedSeats,
      activeSeats,
      remainingSeats: 0,
      isAtLimit: false,
      isOverLimit: false,
      canAddUser: true,
      requiresSubscription: true,
      recommendedSeats,
      gateReason: null,
    };
  }

  return {
    subscriptionStatus: 'none',
    billedSeats,
    activeSeats,
    remainingSeats: 0,
    isAtLimit: true,
    isOverLimit: activeSeats > 0,
    canAddUser: false,
    requiresSubscription: true,
    recommendedSeats,
    gateReason: `No active seat subscription yet (${activeSeats} active ${
      activeSeats === 1 ? 'user' : 'users'
    }). Subscribe with at least ${recommendedSeats} seats in Billing & Subscription to add new users.`,
  };
}

async function postBillingEndpoint<T>(
  currentUser: User | null,
  endpointName: 'createCheckoutSession' | 'createPortalSession' | 'updateSubscriptionSeats',
  payload: Record<string, unknown>
): Promise<T> {
  if (!currentUser) {
    throw new Error('You must be signed in as a Company Admin to manage billing.');
  }
  const idToken = await currentUser.getIdToken();
  const baseUrl = resolveBillingApiBaseUrl();
  const response = await fetch(`${baseUrl}/${endpointName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof (body as { error?: unknown }).error === 'string'
        ? (body as { error: string }).error
        : `Billing request failed (HTTP ${response.status}).`;
    throw new Error(message);
  }

  return body as T;
}

export async function createCheckoutSession(
  currentUser: User | null,
  tenantId: string,
  quantity: number
): Promise<CheckoutSessionResponse> {
  const safeQty = Math.max(1, Math.min(10000, Math.floor(quantity)));
  return postBillingEndpoint<CheckoutSessionResponse>(currentUser, 'createCheckoutSession', {
    tenantId,
    quantity: safeQty,
  });
}

export async function createPortalSession(
  currentUser: User | null,
  tenantId: string
): Promise<PortalSessionResponse> {
  return postBillingEndpoint<PortalSessionResponse>(currentUser, 'createPortalSession', {
    tenantId,
  });
}

export async function updateSubscriptionSeats(
  currentUser: User | null,
  tenantId: string,
  quantity: number
): Promise<UpdateSeatsResponse> {
  const safeQty = Math.max(1, Math.min(10000, Math.floor(quantity)));
  return postBillingEndpoint<UpdateSeatsResponse>(currentUser, 'updateSubscriptionSeats', {
    tenantId,
    quantity: safeQty,
  });
}
