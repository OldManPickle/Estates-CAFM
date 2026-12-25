import React, { useMemo, useState } from 'react';
import {
  CreditCard,
  ExternalLink,
  Copy,
  Check,
  Users,
  ShieldCheck,
  Receipt,
} from 'lucide-react';
import { CompanyRecord } from '../../types';
import {
  DEFAULT_STRIPE_PRICE_LABEL,
  buildStripeCustomerPortalUrl,
  buildStripePaymentLinkUrl,
  formatEstimatedMonthlyTotalGbp,
  sanitizeStripeClientReferenceId,
} from '../../utils/stripePaymentLinks';

interface WorkspaceBillingCardProps {
  activeCompany?: CompanyRecord | null;
  activeSeatCount: number;
  adminEmail?: string | null;
}

export const WorkspaceBillingCard: React.FC<WorkspaceBillingCardProps> = ({
  activeCompany,
  activeSeatCount,
  adminEmail,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  const companyName = activeCompany?.name || 'Estates Workspace';
  const companyId = activeCompany?.id || 'goodenough';
  const companyCode = activeCompany?.code || '';
  const workspaceStatus = activeCompany?.status || 'active';

  const checkoutUrl = useMemo(
    () =>
      buildStripePaymentLinkUrl({
        companyId,
        companyCode,
        email: adminEmail,
      }),
    [companyId, companyCode, adminEmail]
  );

  const portalUrl = useMemo(
    () => buildStripeCustomerPortalUrl({ email: adminEmail }),
    [adminEmail]
  );
  const stripeReferenceId = useMemo(
    () => sanitizeStripeClientReferenceId(companyId, companyCode),
    [companyId, companyCode]
  );

  const recommendedSeats = Math.max(1, activeSeatCount);
  const estimatedMonthlyTotal = formatEstimatedMonthlyTotalGbp(recommendedSeats);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(checkoutUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback ignored if clipboard permissions are restricted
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
              Billing &amp; Seat Subscription
            </h3>
            <span className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 border border-blue-200/80 dark:border-blue-800/80 font-mono tabular-nums">
              {DEFAULT_STRIPE_PRICE_LABEL}
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                workspaceStatus === 'active'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80'
                  : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/80'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  workspaceStatus === 'active' ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {workspaceStatus === 'active' ? 'Workspace Active' : 'Workspace Suspended'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage per-seat subscription billing for <strong className="text-slate-700 dark:text-slate-200">{companyName}</strong> at <strong className="text-slate-700 dark:text-slate-200">{DEFAULT_STRIPE_PRICE_LABEL}</strong> via Stripe Hosted Checkout.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            id="copy-stripe-checkout-link-btn"
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap"
            title="Copy your company's pre-tagged Stripe Checkout link to share with Finance or Accounts Payable"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Copy Link for Finance</span>
              </>
            )}
          </button>

          {portalUrl && (
            <a
              id="open-stripe-portal-btn"
              href={portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition whitespace-nowrap"
            >
              <Receipt className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Manage Billing</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
          )}

          <a
            id="open-stripe-checkout-btn"
            href={checkoutUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs whitespace-nowrap"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Subscribe / Upgrade Seats</span>
            <ExternalLink className="w-3 h-3 opacity-85" />
          </a>
        </div>
      </div>

      {/* Compact Usage & Stripe Reference Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
          <div className="w-7 h-7 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-blue-700 dark:text-blue-400 shrink-0 mt-0.5">
            <Users className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Current Active Team Seats
            </div>
            <div className="flex flex-wrap items-baseline gap-2 mt-0.5">
              <span className="text-sm font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                {activeSeatCount} {activeSeatCount === 1 ? 'active user' : 'active users'}
              </span>
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 font-mono tabular-nums">
                ({estimatedMonthlyTotal} / month for {recommendedSeats} {recommendedSeats === 1 ? 'seat' : 'seats'})
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Select at least <strong className="text-slate-700 dark:text-slate-200">{recommendedSeats}</strong>{' '}
              {recommendedSeats === 1 ? 'seat' : 'seats'} on Stripe Checkout ({DEFAULT_STRIPE_PRICE_LABEL}).
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
          <div className="w-7 h-7 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5">
            <ShieldCheck className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Stripe Workspace Reference
            </div>
            <div className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 truncate mt-1">
              {stripeReferenceId || companyId}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Automatically passed to Stripe Checkout so your payment and VAT invoice match this company workspace.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
