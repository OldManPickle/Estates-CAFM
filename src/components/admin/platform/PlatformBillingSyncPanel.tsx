import React, { useState } from 'react';
import {
  CreditCard,
  ExternalLink,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ShieldPlus,
  Loader2,
  X,
  Webhook,
} from 'lucide-react';
import type { CompanyRecord } from '../../../types';
import type { PlatformSnapshotResponse } from '../../../utils/superAdminHelpers';
import {
  buildStripeCustomerDashboardUrl,
  getEffectiveSeatCapacity,
} from '../../../utils/platformAdminHelpers';
import { getSubscriptionStatusMeta } from '../../../utils/stripeBillingHelpers';
import { formatEstimatedMonthlyTotalGbp } from '../../../utils/stripePaymentLinks';
import {
  resyncTenantBillingAsSuperAdmin,
  updateGraceCapacityAsSuperAdmin,
} from '../../../services/superAdminService';
import { SuperAdminPendingLeadsPanel } from '../SuperAdminPendingLeadsPanel';
import { SlideOverDrawer } from '../../shared/SlideOverDrawer';

interface PlatformBillingSyncPanelProps {
  companies: CompanyRecord[];
  snapshot: PlatformSnapshotResponse | null;
  isLoading: boolean;
  error: string | null;
  syncingSeatsCompanyId: string | null;
  onSyncSeats: (company: CompanyRecord) => void;
  onImpersonateTenant: (companyId: string) => void;
  onRefresh: () => void;
}

function formatUkDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatUkDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const PlatformBillingSyncPanel: React.FC<PlatformBillingSyncPanelProps> = ({
  companies,
  snapshot,
  isLoading,
  error,
  syncingSeatsCompanyId,
  onSyncSeats,
  onImpersonateTenant,
  onRefresh,
}) => {
  const [resyncingId, setResyncingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Grace Capacity modal state
  const [graceTarget, setGraceTarget] = useState<CompanyRecord | null>(null);
  const [graceSeats, setGraceSeats] = useState('');
  const [graceExpiry, setGraceExpiry] = useState('');
  const [savingGrace, setSavingGrace] = useState(false);

  const stripeMode = snapshot?.stripeMode || 'test';
  const webhookLogs = snapshot?.webhookLogs || [];

  const handleResyncTenant = async (companyId: string, label?: string) => {
    setResyncingId(companyId);
    setNotice(null);
    try {
      const res = await resyncTenantBillingAsSuperAdmin(companyId);
      setNotice({
        type: 'success',
        message: `${label ? `${label}: ` : ''}${res.message}`,
      });
      onRefresh();
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to re-sync tenant billing from Stripe.',
      });
    } finally {
      setResyncingId(null);
    }
  };

  const openGraceModal = (company: CompanyRecord) => {
    setGraceTarget(company);
    setGraceSeats(
      typeof company.graceSeatOverride === 'number' && company.graceSeatOverride > 0
        ? String(company.graceSeatOverride)
        : '2'
    );
    setGraceExpiry(
      company.graceSeatOverrideExpiresAt ? company.graceSeatOverrideExpiresAt.slice(0, 10) : ''
    );
  };

  const handleSaveGrace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!graceTarget) return;
    setSavingGrace(true);
    setNotice(null);
    try {
      const parsed = graceSeats.trim() ? Number(graceSeats.trim()) : null;
      const expiryIso = graceExpiry.trim()
        ? new Date(`${graceExpiry.trim()}T23:59:59.000Z`).toISOString()
        : null;
      await updateGraceCapacityAsSuperAdmin({
        companyId: graceTarget.id,
        graceSeatOverride: parsed,
        graceSeatOverrideExpiresAt: expiryIso,
      });
      setNotice({
        type: 'success',
        message:
          parsed && parsed > 0
            ? `Granted +${parsed} temporary grace seats to ${graceTarget.name}${
                expiryIso ? ` until ${formatUkDate(expiryIso)}` : ''
              }.`
            : `Cleared temporary grace capacity override for ${graceTarget.name}.`,
      });
      setGraceTarget(null);
      onRefresh();
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not update grace capacity.',
      });
    } finally {
      setSavingGrace(false);
    }
  };

  return (
    <div id="platform-billing-sync-module" className="space-y-5">
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
            notice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. Subscription Health Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-blue-600" />
              <span>Subscription Health &amp; Seat Overage Monitor</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Stripe mode:{' '}
              <span className="font-mono font-bold uppercase">{stripeMode}</span> · Overages are
              highlighted in amber/red with 1-click proration sync or temporary grace overrides.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Tenant</th>
                <th className="py-2.5 px-3">Plan</th>
                <th className="py-2.5 px-3">Stripe Status</th>
                <th className="py-2.5 px-3">Renewal Date</th>
                <th className="py-2.5 px-3">Paid vs. Active Seats</th>
                <th className="py-2.5 px-3">Stripe Customer</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {error && companies.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-rose-700">
                    {error}
                  </td>
                </tr>
              ) : isLoading && companies.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-blue-600" />
                    Loading subscription health…
                  </td>
                </tr>
              ) : companies.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-slate-500">
                    No tenants registered yet.
                  </td>
                </tr>
              ) : (
                companies.map((company) => {
                  const meta = getSubscriptionStatusMeta(company.subscriptionStatus);
                  const metrics = snapshot?.companiesMetrics?.[company.id];
                  const activeUsers = metrics?.activeUsersCount ?? 0;
                  const cap = getEffectiveSeatCapacity(company);
                  const isSubActive =
                    company.subscriptionStatus === 'active' ||
                    company.subscriptionStatus === 'trialing';
                  const isOverage = isSubActive && activeUsers > cap.totalCapacity;
                  const isMismatch = isSubActive && Math.max(1, activeUsers) !== cap.paidSeats;
                  const stripeUrl = buildStripeCustomerDashboardUrl(
                    company.stripeCustomerId,
                    stripeMode
                  );
                  const isResyncing = resyncingId === company.id;
                  const isSyncingSeats = syncingSeatsCompanyId === company.id;

                  return (
                    <tr
                      key={company.id}
                      className={`transition-colors ${
                        isOverage
                          ? 'bg-rose-50/40 dark:bg-rose-950/20'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {company.name}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">{company.code}</div>
                      </td>

                      <td className="py-3 px-3 capitalize text-slate-700 dark:text-slate-300">
                        {company.planTier || (isSubActive ? 'Standard' : 'Trial')}
                        {isSubActive && (
                          <div className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                            {formatEstimatedMonthlyTotalGbp(cap.paidSeats)}/mo
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            company.subscriptionStatus === 'active'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                              : company.subscriptionStatus === 'past_due' ||
                                  company.subscriptionStatus === 'unpaid'
                                ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                                : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                          }`}
                        >
                          {meta.label}
                        </span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {formatUkDate(company.currentPeriodEnd)}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={
                              isOverage
                                ? 'font-bold text-rose-700 dark:text-rose-400'
                                : isMismatch
                                  ? 'font-bold text-amber-700 dark:text-amber-400'
                                  : 'text-slate-800 dark:text-slate-200'
                            }
                          >
                            {cap.paidSeats} paid / {metrics ? activeUsers : '—'} active
                          </span>
                          {cap.activeGraceSeats > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                              +{cap.activeGraceSeats} grace
                            </span>
                          )}
                          {isOverage && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 text-[10px] font-bold">
                              Overage
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {stripeUrl ? (
                          <a
                            href={stripeUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            <span>{company.stripeCustomerId?.slice(0, 14)}…</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Not linked</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isMismatch && (
                            <button
                              type="button"
                              disabled={isSyncingSeats}
                              onClick={() => onSyncSeats(company)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-md cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw className={`w-3 h-3 ${isSyncingSeats ? 'animate-spin' : ''}`} />
                              <span>Sync Seats</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openGraceModal(company)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 rounded-md cursor-pointer"
                            title="Grant temporary grace capacity seats"
                          >
                            <ShieldPlus className="w-3 h-3" />
                            <span>Grace</span>
                          </button>

                          <button
                            type="button"
                            disabled={isResyncing || (!company.stripeCustomerId && !company.stripeSubscriptionId)}
                            onClick={() => void handleResyncTenant(company.id, company.name)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-blue-800 dark:text-blue-300 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-md cursor-pointer disabled:opacity-40"
                            title="Re-sync latest subscription status from Stripe"
                          >
                            <RefreshCw className={`w-3 h-3 ${isResyncing ? 'animate-spin' : ''}`} />
                            <span>Re-sync</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Billing Webhook & Event Logs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Webhook className="w-4 h-4 text-indigo-600" />
              <span>Stripe Webhook &amp; Event Logs</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Read-only stream of `invoice.paid`, `invoice.payment_failed`, `customer.subscription.*`, and checkout webhook deliveries.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500">{webhookLogs.length} events</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Processed</th>
                <th className="py-2.5 px-3">Event Type</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Payload Summary</th>
                <th className="py-2.5 px-4 text-right">Recovery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {isLoading && webhookLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-blue-600" />
                    Loading Stripe webhook logs…
                  </td>
                </tr>
              ) : webhookLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No Stripe webhook events recorded yet. Live subscription checkouts and renewals will appear here automatically.
                  </td>
                </tr>
              ) : (
                webhookLogs.map((ev) => {
                  const matchedCompany = companies.find((c) => c.id === ev.companyId);
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-500">
                        {formatUkDateTime(ev.processedAt)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {ev.type}
                        <div className="text-[10px] font-normal text-slate-400">{ev.id}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            ev.status === 'failed'
                              ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                          }`}
                        >
                          {ev.status === 'failed' ? 'Failed' : 'Success'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                        <div>{ev.summary || '—'}</div>
                        {matchedCompany && (
                          <div className="text-[10px] text-slate-500 font-mono">
                            Tenant: {matchedCompany.name} ({matchedCompany.code})
                          </div>
                        )}
                        {ev.errorMessage && (
                          <div className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5">
                            {ev.errorMessage}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {ev.companyId ? (
                          <button
                            type="button"
                            disabled={resyncingId === ev.companyId}
                            onClick={() =>
                              void handleResyncTenant(ev.companyId!, matchedCompany?.name)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-800 dark:text-blue-300 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${resyncingId === ev.companyId ? 'animate-spin' : ''}`}
                            />
                            <span>Re-sync Tenant Status</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Self-Serve Onboarding Leads */}
      <SuperAdminPendingLeadsPanel
        leads={snapshot?.pendingSignups || []}
        isLoading={isLoading}
        onSwitchCompany={onImpersonateTenant}
      />

      {/* Grace Capacity Override Drawer */}
      <SlideOverDrawer
        isOpen={Boolean(graceTarget)}
        onClose={() => {
          if (!savingGrace) setGraceTarget(null);
        }}
        closeOnBackdropClick={!savingGrace}
        closeOnEscape={!savingGrace}
        size="md"
        ariaLabel="Grace Capacity Override"
      >
        {graceTarget && (
          <>
            <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-widest text-blue-300">
                  BILLING GRACE OVERRIDE
                </div>
                <h3 className="text-sm font-bold text-white truncate">
                  Grace Capacity — {graceTarget.name}
                </h3>
              </div>
              <button
                type="button"
                disabled={savingGrace}
                onClick={() => setGraceTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </header>
            <form onSubmit={handleSaveGrace} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Temporarily grant extra seat capacity above billed Stripe seats (set to 0 or blank to remove override).
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Extra Grace Seats
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={graceSeats}
                    onChange={(e) => setGraceSeats(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Optional Expiry Date
                  </label>
                  <input
                    type="date"
                    value={graceExpiry}
                    onChange={(e) => setGraceExpiry(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <footer className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  disabled={savingGrace}
                  onClick={() => setGraceTarget(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingGrace}
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {savingGrace ? 'Saving…' : 'Save Override'}
                </button>
              </footer>
            </form>
          </>
        )}
      </SlideOverDrawer>
    </div>
  );
};
