import React from 'react';
import {
  Mail,
  Clock,
  CheckCircle2,
  AlertCircle,
  Users,
  Building2,
  ArrowUpRight,
  Loader2,
} from 'lucide-react';
import {
  buildPendingLeadFollowUpMailto,
  type PendingSignupLead,
} from '../../utils/superAdminHelpers';

interface SuperAdminPendingLeadsPanelProps {
  leads: PendingSignupLead[];
  isLoading: boolean;
  onSwitchCompany: (companyId: string) => void;
}

function formatUkDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const SuperAdminPendingLeadsPanel: React.FC<SuperAdminPendingLeadsPanelProps> = ({
  leads,
  isLoading,
  onSwitchCompany,
}) => {
  return (
    <div id="super-admin-pending-leads-panel" className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Self-Serve Onboarding Pipeline &amp; Completed Sign-Ups
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Organisations that completed your 4-step sign-up wizard. Follow up directly with any awaiting Finance/Bursar payment.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
            {leads.length} {leads.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Organisation &amp; Contact</th>
                <th className="py-2.5 px-4">Seats &amp; Monthly Value</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Started</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {isLoading && leads.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      Loading self-serve onboarding records...
                    </span>
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No self-serve sign-ups recorded yet. Any organisation using your 4-step wizard will appear here automatically.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr
                    key={lead.signupId}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{lead.companyName}</span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {lead.companyCode}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {lead.billingEmail}
                        {lead.sector ? ` · ${lead.sector}` : ''}
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono tabular-nums">
                      <div className="font-bold text-slate-900 dark:text-white">
                        £{lead.monthlyTotalGbp.toLocaleString('en-GB')}/mo
                      </div>
                      <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        <span>
                          {lead.usersCount} {lead.usersCount === 1 ? 'user' : 'users'}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      {lead.status === 'provisioned' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          Paid &amp; Active
                        </span>
                      ) : lead.status === 'pending_payment' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                          <Clock className="w-3 h-3" />
                          Awaiting Payment
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                          <AlertCircle className="w-3 h-3" />
                          {lead.status}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-[11px] font-mono text-slate-500 tabular-nums">
                      {formatUkDateTime(lead.createdAt)}
                    </td>

                    <td className="py-3 px-4 text-right">
                      {lead.status === 'provisioned' && lead.provisionedCompanyId ? (
                        <button
                          type="button"
                          onClick={() => onSwitchCompany(lead.provisionedCompanyId!)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition cursor-pointer"
                        >
                          <span>Open Workspace</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <a
                          href={buildPendingLeadFollowUpMailto(lead)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 transition"
                        >
                          <Mail className="w-3.5 h-3.5 text-blue-600" />
                          <span>Follow Up</span>
                        </a>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
