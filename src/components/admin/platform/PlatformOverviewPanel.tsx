import React from 'react';
import {
  Building2,
  Users,
  Layers,
  Wrench,
  PoundSterling,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
  Loader2,
  UserCheck,
  Clock,
} from 'lucide-react';
import type {
  CompanyRecord,
  PlatformAdminModuleId,
  PlatformAuditLogEntry,
} from '../../../types';
import type {
  PlatformKpiSummary,
  PlatformSnapshotResponse,
} from '../../../utils/superAdminHelpers';
import { formatEstimatedMonthlyTotalGbp } from '../../../utils/stripePaymentLinks';

interface PlatformOverviewPanelProps {
  companies: CompanyRecord[];
  snapshot: PlatformSnapshotResponse | null;
  kpis: PlatformKpiSummary;
  isLoading: boolean;
  error: string | null;
  syncingSeatsCompanyId: string | null;
  onSyncSeats: (company: CompanyRecord) => void;
  onNavigateModule: (moduleId: PlatformAdminModuleId) => void;
  onRefresh: () => void;
}

function formatShortTime(iso?: string): string {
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

function actionBadgeTone(action: string, severity?: string): string {
  if (severity === 'critical' || action.includes('DELETE') || action.includes('SUSPEND') || action.includes('MAINTENANCE')) {
    return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800';
  }
  if (severity === 'warning' || action.includes('IMPERSONATION') || action.includes('PIN') || action.includes('GRACE')) {
    return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
  }
  return 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800';
}

export const PlatformOverviewPanel: React.FC<PlatformOverviewPanelProps> = ({
  companies,
  snapshot,
  kpis,
  isLoading,
  error,
  syncingSeatsCompanyId,
  onSyncSeats,
  onNavigateModule,
  onRefresh,
}) => {
  const recentAuditLogs: PlatformAuditLogEntry[] = snapshot?.recentAuditLogs || [];
  const mismatchedCompanies = companies.filter((c) =>
    kpis.mismatchedSeatCompanyIds.includes(c.id)
  );
  const pendingLeads = (snapshot?.pendingSignups || []).filter(
    (lead) => lead.status === 'pending_payment'
  );

  return (
    <div id="platform-overview-module" className="space-y-5">
      {/* 6-Card Platform KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* 1. Total Tenants */}
        <button
          type="button"
          onClick={() => onNavigateModule('tenants')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-700 rounded-xl p-4 transition cursor-pointer shadow-2xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total Tenants
            </span>
            <Building2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
            {kpis.totalCompanies}
          </div>
          <div className="mt-2 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 flex-wrap">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              {Math.max(0, kpis.activeCompanies - kpis.trialCompanies)} Active
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              {kpis.trialCompanies} Trial
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              {kpis.suspendedCompanies} Suspended
            </span>
          </div>
        </button>

        {/* 2. Total Active Users */}
        <button
          type="button"
          onClick={() => onNavigateModule('users-roles')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-700 rounded-xl p-4 transition cursor-pointer shadow-2xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total Active Users
            </span>
            <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
            {snapshot ? kpis.totalActiveUsers : isLoading ? '…' : '—'}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {snapshot
              ? `${kpis.activeDevicesCount} active single-session ${
                  kpis.activeDevicesCount === 1 ? 'device' : 'devices'
                } online`
              : 'Loading cross-tenant roster…'}
          </div>
        </button>

        {/* 3. Total Assets Logged */}
        <button
          type="button"
          onClick={() => onNavigateModule('tenants')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-700 rounded-xl p-4 transition cursor-pointer shadow-2xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total Assets Logged
            </span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
            {snapshot ? kpis.totalAssetsLogged.toLocaleString('en-GB') : isLoading ? '…' : '—'}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Across all isolated estate registers
          </div>
        </button>

        {/* 4. Open Work Orders */}
        <button
          type="button"
          onClick={() => onNavigateModule('tenants')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-700 rounded-xl p-4 transition cursor-pointer shadow-2xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Open Work Orders
            </span>
            <Wrench className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
            {snapshot ? kpis.openWorkOrders : isLoading ? '…' : '—'}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs">
            {kpis.urgentWorkOrders > 0 ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-semibold text-[11px]">
                {kpis.urgentWorkOrders} Urgent / Critical
              </span>
            ) : (
              <span className="text-slate-500 dark:text-slate-400">
                Reactive callouts &amp; work orders
              </span>
            )}
          </div>
        </button>

        {/* 5. Monthly Recurring Revenue */}
        <button
          type="button"
          onClick={() => onNavigateModule('billing-sync')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-700 rounded-xl p-4 transition cursor-pointer shadow-2xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Monthly Recurring Revenue
            </span>
            <PoundSterling className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              £{kpis.totalMrrGbp.toLocaleString('en-GB')}
            </span>
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">/mo</span>
          </div>
          <div className="mt-2 flex items-center gap-2 flex-wrap text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px]">
              {kpis.totalBilledSeats} billed seats · {kpis.payingCompanies} paying
            </span>
            {kpis.pastDueCompanies > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-bold text-[11px]">
                {kpis.pastDueCompanies} past due
              </span>
            )}
          </div>
        </button>

        {/* 6. Failed Jobs / Webhooks (24h) */}
        <button
          type="button"
          onClick={() => onNavigateModule('health-support')}
          className={`text-left rounded-xl p-4 border transition cursor-pointer shadow-2xs ${
            kpis.failedJobs24hCount > 0
              ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 hover:border-rose-400'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-400'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Failed Jobs / Webhooks (24h)
            </span>
            <ShieldAlert
              className={`w-4 h-4 ${
                kpis.failedJobs24hCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            />
          </div>
          <div
            className={`mt-2 text-3xl font-black font-mono tabular-nums ${
              kpis.failedJobs24hCount > 0
                ? 'text-rose-700 dark:text-rose-300'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {snapshot ? kpis.failedJobs24hCount : isLoading ? '…' : '0'}
          </div>
          <div className="mt-2 text-xs font-semibold text-blue-700 dark:text-blue-400 inline-flex items-center gap-1">
            <span>{kpis.failedJobs24hCount > 0 ? 'Inspect Error Monitor' : 'All systems nominal'}</span>
            <ArrowRight className="w-3 h-3" />
          </div>
        </button>
      </div>

      {/* Bottom Split: Recent Critical Audit Events + Billing & Pipeline Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Recent Critical Audit Events (7 cols) */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
          <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Recent Platform Audit Events
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Immutable log of Super User mutations, impersonations, PIN resets, and billing syncs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('health-support')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer shrink-0"
            >
              View all events
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Tenant / Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {error ? (
                  <tr>
                    <td colSpan={4} className="py-8 px-4 text-center text-rose-700 dark:text-rose-300">
                      <div className="inline-flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4" />
                        <span>{error}</span>
                        <button
                          type="button"
                          onClick={onRefresh}
                          className="underline font-semibold cursor-pointer"
                        >
                          Retry
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : isLoading && recentAuditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 px-4 text-center text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                        Loading platform audit events…
                      </span>
                    </td>
                  </tr>
                ) : recentAuditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 px-4 text-center text-slate-500 dark:text-slate-400">
                      No platform admin events logged yet. Every tenant suspension, PIN reset, impersonation, or feature flag change will appear here automatically.
                    </td>
                  </tr>
                ) : (
                  recentAuditLogs.slice(0, 8).map((ev) => (
                    <tr
                      key={ev.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {formatShortTime(ev.timestamp)}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap font-semibold text-slate-800 dark:text-slate-200">
                        {ev.actorName || ev.actorEmail || ev.actorId}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border font-mono text-[10px] font-bold ${actionBadgeTone(
                            ev.action,
                            ev.severity
                          )}`}
                        >
                          {ev.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                        <div className="font-medium text-slate-900 dark:text-white truncate max-w-[220px]">
                          {ev.tenantName || ev.tenantId || ev.targetId}
                        </div>
                        {ev.impersonatedUserId && (
                          <div className="text-[10px] text-amber-700 dark:text-amber-400 font-mono">
                            impersonated: {ev.impersonatedUserId}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Billing, Seat Sync & Self-Serve Pipeline Alerts (5 cols) */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Billing &amp; Seat Sync Alerts
              </h3>
              <button
                type="button"
                onClick={() => onNavigateModule('billing-sync')}
                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Open Billing Sync
              </button>
            </div>

            {mismatchedCompanies.length === 0 ? (
              <div className="flex items-center gap-2.5 p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>All active Stripe subscriptions match their active user seat counts.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {mismatchedCompanies.map((company) => {
                  const metrics = snapshot?.companiesMetrics?.[company.id];
                  const activeUsers = metrics?.activeUsersCount ?? 0;
                  const billed = company.seatCount ?? 0;
                  const isSyncing = syncingSeatsCompanyId === company.id;
                  return (
                    <div
                      key={company.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {company.name}
                        </div>
                        <div className="text-[11px] font-mono text-amber-800 dark:text-amber-300">
                          {activeUsers} active vs. {billed} billed seats
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => onSyncSeats(company)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                        <span>{isSyncing ? 'Syncing…' : 'Sync Seats'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pending Self-Serve Signups */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Self-Serve Onboarding Pipeline</span>
                </span>
                <span className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200">
                  £{kpis.pendingPipelineMrrGbp.toLocaleString('en-GB')}/mo
                </span>
              </div>

              {pendingLeads.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No organisations awaiting Stripe payment right now.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {pendingLeads.slice(0, 3).map((lead) => (
                    <div
                      key={lead.signupId}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {lead.companyName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          {lead.usersCount} users · {formatEstimatedMonthlyTotalGbp(lead.usersCount)}/mo
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 shrink-0">
                        <Clock className="w-3 h-3" />
                        Awaiting Payment
                      </span>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => onNavigateModule('billing-sync')}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Manage {pendingLeads.length} pending{' '}
                    {pendingLeads.length === 1 ? 'lead' : 'leads'} →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
