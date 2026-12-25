import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CompanyRecord } from '../../types';
import {
  createCheckoutSession,
  createPortalSession,
  evaluateSeatAllocation,
  getSubscriptionStatusMeta,
  updateSubscriptionSeats,
} from '../../services/billingService';

interface BillingSubscriptionCardProps {
  currentUser: User | null;
  company: CompanyRecord | null | undefined;
  activeSeats: number;
  isSuperAdmin?: boolean;
  isDemoMode?: boolean;
  highlightedForUpgrade?: boolean;
  onSubscriptionUpdated?: () => void;
}

function formatBillingDate(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const BillingSubscriptionCard: React.FC<BillingSubscriptionCardProps> = ({
  currentUser,
  company,
  activeSeats,
  isSuperAdmin = false,
  isDemoMode = false,
  highlightedForUpgrade = false,
  onSubscriptionUpdated,
}) => {
  const allocation = evaluateSeatAllocation({
    company,
    activeSeats,
    isSuperAdmin,
    isDemoMode,
  });
  const statusMeta = getSubscriptionStatusMeta(allocation.subscriptionStatus);

  const hasActiveSubscription =
    Boolean(company?.stripeSubscriptionId) &&
    (allocation.subscriptionStatus === 'active' ||
      allocation.subscriptionStatus === 'trialing' ||
      allocation.subscriptionStatus === 'past_due');
  const hasCustomerPortal = Boolean(company?.stripeCustomerId);

  const defaultSelectedSeats = hasActiveSubscription
    ? Math.max(allocation.billedSeats, activeSeats, 1)
    : Math.max(activeSeats, 1);

  const [selectedSeats, setSelectedSeats] = useState<number>(defaultSelectedSeats);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const [isPortalLoading, setIsPortalLoading] = useState(false);
  const [isSeatUpdateLoading, setIsSeatUpdateLoading] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(
    null
  );

  // Keep seat selector synced when server billing data or active seats change
  useEffect(() => {
    setSelectedSeats(
      hasActiveSubscription
        ? Math.max(allocation.billedSeats, activeSeats, 1)
        : Math.max(activeSeats, 1)
    );
  }, [company?.id, allocation.billedSeats, activeSeats, hasActiveSubscription]);

  // Surface Stripe Checkout / Portal redirect outcome once and clean query params
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const billingParam = params.get('billing');
    if (!billingParam) return;

    if (billingParam === 'success') {
      setBanner({
        type: 'success',
        message:
          'Stripe checkout completed. Your seats and subscription status sync automatically from Stripe within seconds.',
      });
      onSubscriptionUpdated?.();
    } else if (billingParam === 'canceled') {
      setBanner({
        type: 'info',
        message: 'Stripe checkout was canceled. No changes were made to your plan.',
      });
    } else if (billingParam === 'portal_return') {
      setBanner({
        type: 'info',
        message: 'Returned from Stripe Billing Portal. Any billing updates sync automatically.',
      });
      onSubscriptionUpdated?.();
    }

    params.delete('billing');
    params.delete('session_id');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);
  }, [onSubscriptionUpdated]);

  if (!company) return null;

  const renewalDateLabel = formatBillingDate(company.currentPeriodEnd);
  const minAllowedSeats = Math.max(1, activeSeats);
  const utilizationPct =
    allocation.billedSeats > 0
      ? Math.min(100, Math.round((activeSeats / allocation.billedSeats) * 100))
      : activeSeats > 0
      ? 100
      : 0;

  const progressBarClass =
    allocation.isOverLimit || allocation.subscriptionStatus === 'past_due' || allocation.subscriptionStatus === 'unpaid'
      ? 'bg-rose-600'
      : allocation.isAtLimit
      ? 'bg-amber-500'
      : 'bg-teal-600';

  const handleSubscribeOrUpgrade = async () => {
    if (isDemoMode) {
      setBanner({
        type: 'info',
        message: 'Stripe Checkout is disabled in the Live Demo sandbox. Sign in to a live workspace to test Stripe Checkout.',
      });
      return;
    }
    setIsCheckoutLoading(true);
    setBanner(null);
    try {
      const { url } = await createCheckoutSession(currentUser, company.id, selectedSeats);
      window.location.assign(url);
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to start Stripe Checkout session.',
      });
      setIsCheckoutLoading(false);
    }
  };

  const handleUpdateSeats = async () => {
    if (isDemoMode) {
      setBanner({
        type: 'info',
        message: 'Prorated seat updates run server-side via Stripe in live workspaces.',
      });
      return;
    }
    if (selectedSeats < activeSeats) {
      setBanner({
        type: 'error',
        message: `You currently have ${activeSeats} active users. Remove users first before lowering billed seats below ${activeSeats}.`,
      });
      return;
    }
    setIsSeatUpdateLoading(true);
    setBanner(null);
    try {
      const result = await updateSubscriptionSeats(currentUser, company.id, selectedSeats);
      setBanner({
        type: 'success',
        message: `Updated billed seats to ${result.seatCount} with automatic Stripe proration.`,
      });
      onSubscriptionUpdated?.();
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to update subscription seats.',
      });
    } finally {
      setIsSeatUpdateLoading(false);
    }
  };

  const handleManageBilling = async () => {
    if (isDemoMode) {
      setBanner({
        type: 'info',
        message: 'Stripe Billing Portal is available in live workspaces with an active Stripe customer.',
      });
      return;
    }
    setIsPortalLoading(true);
    setBanner(null);
    try {
      const { url } = await createPortalSession(currentUser, company.id);
      window.location.assign(url);
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to open Stripe Billing Portal.',
      });
      setIsPortalLoading(false);
    }
  };

  const isBusy = isCheckoutLoading || isPortalLoading || isSeatUpdateLoading;

  return (
    <div
      id="billing-subscription-card"
      className={`bg-white dark:bg-slate-900 border rounded-xl p-4 sm:p-5 transition-colors ${
        highlightedForUpgrade
          ? 'border-amber-400 ring-2 ring-amber-200/80 dark:border-amber-600 dark:ring-amber-900/40'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        {/* Left: Plan Status & Seat Usage */}
        <div className="space-y-3 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                  Billing &amp; Subscription
                </h3>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
                {company.cancelAtPeriodEnd && renewalDateLabel && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
                    Cancels {renewalDateLabel}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {statusMeta.description}
                {!company.cancelAtPeriodEnd && renewalDateLabel && (
                  <span> · Renews {renewalDateLabel}</span>
                )}
              </p>
            </div>
          </div>

          {/* Seat Usage Progress Bar */}
          <div className="max-w-md space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {activeSeats} of {allocation.billedSeats}
                </span>{' '}
                <span>{allocation.billedSeats === 1 ? 'seat' : 'seats'} used</span>
              </span>
              {allocation.billedSeats > 0 ? (
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {allocation.remainingSeats} available
                </span>
              ) : (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Per-seat plan
                </span>
              )}
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${progressBarClass}`}
                style={{ width: `${utilizationPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Seat Selector & Action Buttons */}
        <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          {/* Seat Stepper */}
          <div className="flex items-center justify-between sm:justify-start gap-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1">
              Seats
            </span>
            <button
              type="button"
              disabled={isBusy || selectedSeats <= minAllowedSeats}
              onClick={() => setSelectedSeats((prev) => Math.max(minAllowedSeats, prev - 1))}
              aria-label="Decrease seats"
              className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="number"
              min={minAllowedSeats}
              max={10000}
              value={selectedSeats}
              onChange={(e) => {
                const parsed = parseInt(e.target.value, 10);
                if (Number.isFinite(parsed)) {
                  setSelectedSeats(Math.max(1, Math.min(10000, parsed)));
                }
              }}
              aria-label="Number of seats"
              className="w-12 text-center text-xs font-mono font-bold text-slate-900 dark:text-white bg-transparent focus:outline-hidden"
            />
            <button
              type="button"
              disabled={isBusy || selectedSeats >= 10000}
              onClick={() => setSelectedSeats((prev) => Math.min(10000, prev + 1))}
              aria-label="Increase seats"
              className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Primary Action: Update Seats (active plan) OR Subscribe / Upgrade (new/canceled plan) */}
          {hasActiveSubscription ? (
            <button
              id="billing-update-seats-btn"
              type="button"
              disabled={isBusy || selectedSeats === allocation.billedSeats || selectedSeats < activeSeats}
              onClick={handleUpdateSeats}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {isSeatUpdateLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>
                {isSeatUpdateLoading
                  ? 'Updating...'
                  : selectedSeats > allocation.billedSeats
                  ? `Upgrade to ${selectedSeats} Seats`
                  : selectedSeats < allocation.billedSeats
                  ? `Update to ${selectedSeats} Seats`
                  : 'Seats Up to Date'}
              </span>
            </button>
          ) : (
            <button
              id="billing-subscribe-btn"
              type="button"
              disabled={isBusy}
              onClick={handleSubscribeOrUpgrade}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isCheckoutLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CreditCard className="w-3.5 h-3.5" />
              )}
              <span>{isCheckoutLoading ? 'Redirecting...' : 'Subscribe / Upgrade'}</span>
            </button>
          )}

          {/* Secondary Action: Manage Billing Portal */}
          <button
            id="billing-manage-portal-btn"
            type="button"
            disabled={isBusy || (!hasCustomerPortal && !isDemoMode)}
            onClick={handleManageBilling}
            title={
              hasCustomerPortal
                ? 'Update payment method, download invoices, or cancel/resume plan'
                : 'Available after starting a subscription'
            }
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
          >
            {isPortalLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ExternalLink className="w-3.5 h-3.5" />
            )}
            <span>{isPortalLoading ? 'Opening...' : 'Manage Billing'}</span>
          </button>
        </div>
      </div>

      {/* Entitlement Gate Warning / Feedback Banner */}
      {allocation.gateReason && !banner && (
        <div className="mt-3 flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>{allocation.gateReason}</span>
        </div>
      )}

      {banner && (
        <div
          className={`mt-3 flex items-start gap-2 px-3 py-2 rounded-lg border text-xs ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : banner.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
              : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-800/70 dark:border-slate-700 dark:text-slate-200'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : banner.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
          )}
          <span>{banner.message}</span>
        </div>
      )}
    </div>
  );
};
