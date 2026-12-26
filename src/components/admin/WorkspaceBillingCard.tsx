import React, { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  ExternalLink,
  Users,
  ShieldCheck,
  Receipt,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Loader2,
} from 'lucide-react';
import { CompanyRecord } from '../../types';
import {
  DEFAULT_STRIPE_PRICE_LABEL,
  buildStripeCustomerPortalUrl,
  formatEstimatedMonthlyTotalGbp,
} from '../../utils/stripePaymentLinks';
import {
  getSubscriptionStatusMeta,
  isCompanySubscriptionActive,
  isCompanySubscriptionBlockedForNewSeats,
  openCompanyBillingPortal,
  parseBillingReturnFromSearch,
  startCompanyStripeCheckout,
  syncCompanySeatsWithStripe,
} from '../../services/stripeBillingService';

interface WorkspaceBillingCardProps {
  activeCompany?: CompanyRecord | null;
  activeSeatCount: number;
  adminEmail?: string | null;
  isDemoMode?: boolean;
}

function formatUkDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const WorkspaceBillingCard: React.FC<WorkspaceBillingCardProps> = ({
  activeCompany,
  activeSeatCount,
  adminEmail,
  isDemoMode = false,
}) => {
  const [isStartingCheckout, setIsStartingCheckout] = useState(false);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [isSyncingSeats, setIsSyncingSeats] = useState(false);
  const [actionNotice, setActionNotice] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  const companyName = activeCompany?.name || 'Estates Workspace';
  const companyId = activeCompany?.id || 'goodenough';
  const subscriptionStatus = activeCompany?.subscriptionStatus || 'none';
  const isActive = isCompanySubscriptionActive(activeCompany);
  const isBlocked = isCompanySubscriptionBlockedForNewSeats(activeCompany);
  const billedSeats = typeof activeCompany?.seatCount === 'number' ? activeCompany.seatCount : 0;
  const billableActiveSeats = Math.max(1, activeSeatCount);
  const estimatedMonthlyTotal = formatEstimatedMonthlyTotalGbp(billableActiveSeats);
  const billedMonthlyTotal =
    billedSeats > 0 ? formatEstimatedMonthlyTotalGbp(billedSeats) : estimatedMonthlyTotal;
  const seatsOutOfSync = isActive && billedSeats !== billableActiveSeats;

  const statusMeta = useMemo(
    () => getSubscriptionStatusMeta(subscriptionStatus),
    [subscriptionStatus]
  );

  const fallbackPortalUrl = useMemo(
    () => buildStripeCustomerPortalUrl({ email: adminEmail }),
    [adminEmail]
  );

  // Surface Stripe Checkout return status (?billing=success / canceled) cleanly once
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ret = parseBillingReturnFromSearch(window.location.search);
    if (!ret) return;
    if (ret.status === 'success') {
      setActionNotice({
        type: 'success',
        message:
          'Stripe checkout completed! Your subscription status and billed user seats will update automatically within seconds.',
      });
    } else if (ret.status === 'canceled') {
      setActionNotice({
        type: 'info',
        message: 'Stripe checkout was canceled. No payment was taken.',
      });
    }
    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('billing');
      cleanUrl.searchParams.delete('companyId');
      cleanUrl.searchParams.delete('session_id');
      window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    } catch {
      // ignore history errors
    }
  }, []);

  const statusBadgeClasses: Record<typeof statusMeta.tone, string> = {
    emerald:
      'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80',
    blue: 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/80',
    amber:
      'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/80',
    rose: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/80',
    slate:
      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  };

  const statusDotClasses: Record<typeof statusMeta.tone, string> = {
    emerald: 'bg-emerald-500',
    blue: 'bg-blue-500',
    amber: 'bg-amber-500',
    rose: 'bg-rose-500',
    slate: 'bg-slate-400',
  };

  const handleStartCheckout = async () => {
    if (isDemoMode) {
      setActionNotice({
        type: 'info',
        message: 'Sign in to a live company workspace to start a Stripe subscription.',
      });
      return;
    }
    setIsStartingCheckout(true);
    setActionNotice(null);
    try {
      const result = await startCompanyStripeCheckout(companyId);
      if (result.url) {
        window.location.href = result.url;
        return;
      }
      throw new Error('Stripe Checkout did not return a redirect URL.');
    } catch (err) {
      setActionNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to start Stripe Checkout right now. Please try again.',
      });
      setIsStartingCheckout(false);
    }
  };

  const handleOpenPortal = async () => {
    if (isDemoMode) {
      setActionNotice({
        type: 'info',
        message: 'Sign in to a live company workspace to open the Stripe Billing Portal.',
      });
      return;
    }
    if (!activeCompany?.stripeCustomerId && fallbackPortalUrl) {
      window.open(fallbackPortalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setIsOpeningPortal(true);
    setActionNotice(null);
    try {
      const result = await openCompanyBillingPortal(companyId);
      if (result.url) {
        window.location.href = result.url;
        return;
      }
      throw new Error('Stripe Billing Portal did not return a URL.');
    } catch (err) {
      if (fallbackPortalUrl) {
        window.open(fallbackPortalUrl, '_blank', 'noopener,noreferrer');
        setIsOpeningPortal(false);
        return;
      }
      setActionNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to open Stripe Billing Portal right now.',
      });
      setIsOpeningPortal(false);
    }
  };

  const handleSyncSeatsNow = async () => {
    if (isDemoMode) return;
    setIsSyncingSeats(true);
    setActionNotice(null);
    try {
      const result = await syncCompanySeatsWithStripe(companyId);
      if (result.synced) {
        setActionNotice({
          type: 'success',
          message: `Synced Stripe subscription from ${result.previousSeats ?? billedSeats} to ${result.seatCount} ${result.seatCount === 1 ? 'seat' : 'seats'} (${formatEstimatedMonthlyTotalGbp(result.seatCount)} / month, pro-rated automatically).`,
        });
      } else if (result.reason === 'already_in_sync') {
        setActionNotice({
          type: 'success',
          message: `Stripe subscription is already synced at ${result.seatCount} ${result.seatCount === 1 ? 'seat' : 'seats'}.`,
        });
      } else {
        setActionNotice({
          type: 'info',
          message: 'No active Stripe subscription found to sync yet.',
        });
      }
    } catch (err) {
      setActionNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to sync seat count with Stripe right now.',
      });
    } finally {
      setIsSyncingSeats(false);
    }
  };

  return (
    <div
      id="workspace-billing-card"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/70 flex items-center justify-center text-blue-700 dark:text-blue-300 shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              Billing &amp; Automatic Per-User Subscription
            </h3>
            <span className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 border border-blue-200/80 dark:border-blue-800/80 font-mono tabular-nums">
              {DEFAULT_STRIPE_PRICE_LABEL}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${statusBadgeClasses[statusMeta.tone]}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusDotClasses[statusMeta.tone]}`} />
              {statusMeta.label}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isActive ? (
              <>
                Automatic seat billing is active for{' '}
                <strong className="text-slate-700 dark:text-slate-200">{companyName}</strong>.
                Adding or removing users automatically adjusts your Stripe subscription with pro-rated invoicing.
              </>
            ) : (
              <>
                Add your initial team members for{' '}
                <strong className="text-slate-700 dark:text-slate-200">{companyName}</strong> first
                to see your full monthly total, then click <strong>Start Subscription</strong> to
                pay securely on Stripe for your exact active user count.
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {seatsOutOfSync && (
            <button
              id="sync-stripe-seats-btn"
              type="button"
              disabled={isSyncingSeats}
              onClick={handleSyncSeatsNow}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 border border-amber-300 dark:border-amber-800 rounded-lg transition cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSeats ? 'animate-spin' : ''}`} />
              <span>
                {isSyncingSeats
                  ? 'Syncing...'
                  : `Sync ${billableActiveSeats} ${billableActiveSeats === 1 ? 'Seat' : 'Seats'} Now`}
              </span>
            </button>
          )}

          {(isActive || isBlocked || Boolean(activeCompany?.stripeCustomerId) || Boolean(fallbackPortalUrl)) && (
            <button
              id="open-stripe-portal-btn"
              type="button"
              disabled={isOpeningPortal}
              onClick={handleOpenPortal}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {isOpeningPortal ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />
              ) : (
                <Receipt className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              )}
              <span>{isOpeningPortal ? 'Opening Portal...' : 'Manage Billing'}</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </button>
          )}

          {!isActive && (
            <button
              id="open-stripe-checkout-btn"
              type="button"
              disabled={isStartingCheckout}
              onClick={handleStartCheckout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {isStartingCheckout ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CreditCard className="w-3.5 h-3.5" />
              )}
              <span>
                {isStartingCheckout
                  ? 'Creating Checkout...'
                  : subscriptionStatus === 'canceled'
                    ? `Resubscribe (${estimatedMonthlyTotal}/mo)`
                    : `Start Subscription (${estimatedMonthlyTotal}/mo)`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Return / Action Feedback */}
      {actionNotice && (
        <div
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-lg border text-xs font-medium ${
            actionNotice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : actionNotice.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200'
          }`}
        >
          {actionNotice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{actionNotice.message}</span>
        </div>
      )}

      {/* Past Due / Canceled Warning */}
      {isBlocked && (
        <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>
            Adding new users is paused while your subscription is{' '}
            <strong>{statusMeta.label.toLowerCase()}</strong>. Update your payment method via{' '}
            <strong>Manage Billing</strong> or click <strong>Resubscribe</strong> to continue adding team seats.
          </span>
        </div>
      )}

      {/* Live Usage & Stripe Sync Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
          <div className="w-7 h-7 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-blue-700 dark:text-blue-400 shrink-0 mt-0.5">
            <Users className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Active Users &amp; Monthly Cost
            </div>
            <div className="flex flex-wrap items-baseline gap-2 mt-0.5">
              <span className="text-sm font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                {activeSeatCount} {activeSeatCount === 1 ? 'active user' : 'active users'}
              </span>
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 font-mono tabular-nums">
                {estimatedMonthlyTotal} / month
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isActive
                ? `Billed automatically at ${DEFAULT_STRIPE_PRICE_LABEL} (min 1 seat).`
                : `Checkout locks automatically to ${billableActiveSeats} ${billableActiveSeats === 1 ? 'user' : 'users'} × £166/mo.`}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
          <div className="w-7 h-7 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5">
            {isActive ? <Calendar className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Stripe Billed Seats &amp; Renewal
            </div>
            <div className="flex flex-wrap items-baseline gap-2 mt-0.5">
              <span className="text-sm font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                {isActive
                  ? `${billedSeats} billed ${billedSeats === 1 ? 'seat' : 'seats'} (${billedMonthlyTotal}/mo)`
                  : 'No active plan yet'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isActive && activeCompany?.currentPeriodEnd ? (
                activeCompany.cancelAtPeriodEnd ? (
                  <>
                    Scheduled to cancel on{' '}
                    <strong className="text-amber-700 dark:text-amber-300">
                      {formatUkDate(activeCompany.currentPeriodEnd)}
                    </strong>
                    .
                  </>
                ) : (
                  <>
                    Next renewal:{' '}
                    <strong className="text-slate-700 dark:text-slate-200">
                      {formatUkDate(activeCompany.currentPeriodEnd)}
                    </strong>{' '}
                    · Pro-rated automatically when staff join or leave.
                  </>
                )
              ) : (
                'Stripe locks seat billing server-side and syncs payment status automatically.'
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
