import React, { useState, useMemo, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Play,
  Download,
  Lock,
  CheckCircle2,
  XCircle,
  MinusCircle,
  RefreshCw,
  Database,
  KeyRound,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { CompanyRecord } from '../../types';
import {
  runMultiTenantRlsAudit,
  type RlsAuditReport,
  type RlsCheckCategory,
} from '../../utils/rlsIsolationAudit';
import type { ProvisionedCompanyPinUser } from '../../data/demoCompaniesSeeder';

interface RlsIsolationAuditPanelProps {
  companies: CompanyRecord[];
  provisionedPinUsers?: ProvisionedCompanyPinUser[];
  onEnsurePinUsers?: () => Promise<void>;
}

const CATEGORY_LABELS: Record<'all' | RlsCheckCategory, string> = {
  all: 'All Probes',
  cross_tenant: 'Cross-Tenant',
  owner_row_level: 'Row-Level Owner',
  unauthenticated: 'Unauthenticated',
  privilege_escalation: 'Privilege Guards',
  own_company: 'Own Tenant',
  data_integrity: 'Data Integrity',
};

const CATEGORY_ORDER: Array<'all' | RlsCheckCategory> = [
  'all',
  'cross_tenant',
  'owner_row_level',
  'unauthenticated',
  'privilege_escalation',
  'own_company',
  'data_integrity',
];

function formatAuditTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const EMPTY_PROVISIONED_PIN_USERS: ProvisionedCompanyPinUser[] = [];

export const RlsIsolationAuditPanel: React.FC<RlsIsolationAuditPanelProps> = ({
  companies,
  provisionedPinUsers = EMPTY_PROVISIONED_PIN_USERS,
  onEnsurePinUsers,
}) => {
  const activeCompanies = useMemo(
    () => companies.filter((c) => c.status === 'active'),
    [companies]
  );

  const [sourceCompanyId, setSourceCompanyId] = useState<string>('');
  const [targetCompanyId, setTargetCompanyId] = useState<string>('');
  const [probePin, setProbePin] = useState<string>('123456');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ label: string; completed: number; total: number } | null>(null);
  const [report, setReport] = useState<RlsAuditReport | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'all' | RlsCheckCategory>('all');
  const [showInventory, setShowInventory] = useState<boolean>(true);
  const [isProvisioningFirst, setIsProvisioningFirst] = useState<boolean>(false);

  // Pick smart default source & target companies whenever company list updates
  useEffect(() => {
    if (activeCompanies.length === 0) return;

    if (!sourceCompanyId || !activeCompanies.some((c) => c.id === sourceCompanyId)) {
      // Prefer a company that already has a known provisioned PIN user, else second company or first
      const preferred =
        activeCompanies.find((c) =>
          provisionedPinUsers.some((p) => p.companyId === c.id)
        ) || activeCompanies[0];
      setSourceCompanyId(preferred.id);
    }
  }, [activeCompanies, sourceCompanyId, provisionedPinUsers]);

  useEffect(() => {
    if (activeCompanies.length < 2) {
      setTargetCompanyId('');
      return;
    }
    if (
      !targetCompanyId ||
      targetCompanyId === sourceCompanyId ||
      !activeCompanies.some((c) => c.id === targetCompanyId)
    ) {
      const other = activeCompanies.find((c) => c.id !== sourceCompanyId);
      if (other) setTargetCompanyId(other.id);
    }
  }, [activeCompanies, sourceCompanyId, targetCompanyId]);

  const filteredChecks = useMemo(() => {
    if (!report) return [];
    if (activeCategory === 'all') return report.checks;
    return report.checks.filter((c) => c.category === activeCategory);
  }, [report, activeCategory]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, { total: number; failed: number }> = {
      all: { total: 0, failed: 0 },
    };
    if (!report) return counts;
    counts.all = { total: report.checks.length, failed: report.summary.failed };
    for (const c of report.checks) {
      if (!counts[c.category]) counts[c.category] = { total: 0, failed: 0 };
      counts[c.category].total += 1;
      if (c.status === 'fail') counts[c.category].failed += 1;
    }
    return counts;
  }, [report]);

  const handleRunAudit = async () => {
    if (isRunning || activeCompanies.length === 0) return;
    setIsRunning(true);
    setAuditError(null);
    setProgress({ label: 'Initialising isolated secondary probe client...', completed: 0, total: 36 });

    try {
      const matchedProvisioned = provisionedPinUsers.find(
        (u) => u.companyId === sourceCompanyId
      );

      const nextReport = await runMultiTenantRlsAudit({
        companies,
        sourceCompanyId,
        targetCompanyId,
        probeUsername: matchedProvisioned?.member.username,
        probePin: probePin.trim() || '123456',
        onProgress: (label, completed, total) => {
          setProgress({ label, completed, total });
        },
      });
      setReport(nextReport);
      setActiveCategory('all');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to execute RLS isolation audit.';
      setAuditError(msg);
    } finally {
      setIsRunning(false);
      setProgress(null);
    }
  };

  const handleProvisionAndRerun = async () => {
    if (!onEnsurePinUsers || isProvisioningFirst) return;
    setIsProvisioningFirst(true);
    setAuditError(null);
    try {
      await onEnsurePinUsers();
      await handleRunAudit();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to provision PIN users before re-running audit.';
      setAuditError(msg);
    } finally {
      setIsProvisioningFirst(false);
    }
  };

  const handleExportReportJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    link.href = url;
    link.download = `estates-cafm-rls-isolation-audit-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const progressPercent =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.completed / progress.total) * 100))
      : 0;

  return (
    <div
      id="super-admin-rls-audit-panel"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Panel Header */}
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Lock className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Row-Level Security &amp; Tenant Isolation Diagnostic Audit
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-3xl">
              Executes live Firestore security probes via an isolated secondary client session without affecting your Super Admin login. Verifies unauthenticated denial, cross-tenant read/write isolation across all 10 company collections, owner-only row-level locking on private My Jobs, privilege escalation guards, and company-code pointer integrity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {report && (
              <button
                id="rls-audit-export-btn"
                type="button"
                onClick={handleExportReportJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>
            )}

            <button
              id="rls-audit-run-btn"
              type="button"
              disabled={isRunning || activeCompanies.length === 0}
              onClick={handleRunAudit}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {isRunning ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{isRunning ? 'Running Live Probes...' : 'Run Live RLS Audit'}</span>
            </button>
          </div>
        </div>

        {/* Probe Configuration Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label
              htmlFor="rls-source-company-select"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
            >
              Actor Tenant (Company A)
            </label>
            <select
              id="rls-source-company-select"
              value={sourceCompanyId}
              disabled={isRunning || activeCompanies.length === 0}
              onChange={(e) => setSourceCompanyId(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
            >
              {activeCompanies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="rls-target-company-select"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
            >
              Isolated Target (Company B)
            </label>
            <select
              id="rls-target-company-select"
              value={targetCompanyId}
              disabled={isRunning || activeCompanies.length < 2}
              onChange={(e) => setTargetCompanyId(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
            >
              {activeCompanies.length < 2 ? (
                <option value="">Add at least 2 companies to test cross-tenant</option>
              ) : (
                activeCompanies
                  .filter((c) => c.id !== sourceCompanyId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="rls-probe-pin-input"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
            >
              Actor Standard User PIN
            </label>
            <div className="relative">
              <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="rls-probe-pin-input"
                type="password"
                inputMode="numeric"
                maxLength={6}
                disabled={isRunning}
                value={probePin}
                onChange={(e) => setProbePin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full pl-8 pr-3 py-1.5 text-xs font-mono tracking-widest bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
        </div>

        {/* Live Progress Indicator */}
        {isRunning && progress && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span className="truncate">{progress.label}</span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0 ml-2">
                {progressPercent}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {auditError && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-800 dark:text-rose-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{auditError}</span>
          </div>
        )}
      </div>

      {/* Empty Pre-Run Prompt */}
      {!report && !isRunning && (
        <div className="px-5 py-8 text-center space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Ready to verify live Firestore security rules across {activeCompanies.length} active{' '}
            {activeCompanies.length === 1 ? 'company' : 'companies'}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl mx-auto">
            Probes run on demand to conserve daily Firestore quota. Click <strong className="text-slate-700 dark:text-slate-200">Run Live RLS Audit</strong> to test real permission denials across assets, PPM schedules, contractors, callouts, change logs, snapshots, private My Jobs, admin snapshots, team rosters, and platform directories.
          </p>
        </div>
      )}

      {/* Results View */}
      {report && (
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {/* Executive Verdict & Metrics Strip */}
          <div className="p-4 sm:p-5 bg-slate-50/70 dark:bg-slate-950/40 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="flex items-start gap-3">
                {report.summary.failed === 0 && report.summary.warnings === 0 && report.summary.skipped === 0 ? (
                  <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : report.summary.failed > 0 ? (
                  <ShieldAlert className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {report.summary.failed > 0
                      ? `Isolation Breach Detected (${report.summary.failed} check${report.summary.failed === 1 ? '' : 's'} failed)`
                      : report.summary.warnings > 0 || report.summary.skipped > 0
                      ? 'Audit Completed with Warnings — Review Actor Sign-In'
                      : 'All Row-Level & Multi-Tenant Isolation Checks Passed'}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    <span>
                      Actor:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {report.probeActor.name}
                      </strong>
                      {report.probeActor.username ? ` (${report.probeActor.username})` : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Pair: {report.sourceCompany?.code || '—'} → {report.targetCompany?.code || '—'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Completed {formatAuditTime(report.completedAt)} ({report.totalDurationMs}ms)
                    </span>
                  </div>
                </div>
              </div>

              {/* Crisp Unboxed Numeric Readout */}
              <div className="flex items-center gap-5 text-xs shrink-0">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Passed
                  </div>
                  <div className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {report.summary.passed}/{report.summary.total}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Failed
                  </div>
                  <div
                    className={`text-base font-bold font-mono tabular-nums ${
                      report.summary.failed > 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {report.summary.failed}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Warnings
                  </div>
                  <div
                    className={`text-base font-bold font-mono tabular-nums ${
                      report.summary.warnings + report.summary.skipped > 0
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {report.summary.warnings + report.summary.skipped}
                  </div>
                </div>
              </div>
            </div>

            {/* Actionable helper if actor PIN user wasn't authenticated */}
            {!report.probeActor.authenticated && report.probeActor.note && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                <span>{report.probeActor.note}</span>
                {onEnsurePinUsers && (
                  <button
                    type="button"
                    disabled={isProvisioningFirst || isRunning}
                    onClick={handleProvisionAndRerun}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>
                      {isProvisioningFirst ? 'Provisioning...' : 'Provision PIN 123456 & Re-Run'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Interactive Category Filter Bar + Probe Matrix Table */}
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800 w-fit max-w-full overflow-x-auto">
              {CATEGORY_ORDER.map((cat) => {
                const stat = categoryCounts[cat] || { total: 0, failed: 0 };
                const isSelected = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <span>{CATEGORY_LABELS[cat]}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        stat.failed > 0
                          ? 'text-rose-600 dark:text-rose-400 font-bold'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {stat.total}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-3.5">Verdict</th>
                    <th className="py-2.5 px-3.5">Collection Path</th>
                    <th className="py-2.5 px-3">Op</th>
                    <th className="py-2.5 px-3">Expected → Actual</th>
                    <th className="py-2.5 px-3 text-right">Latency</th>
                    <th className="py-2.5 px-3.5">Diagnostic Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {filteredChecks.map((check) => (
                    <tr
                      key={check.id}
                      className={
                        check.status === 'fail'
                          ? 'bg-rose-50/50 dark:bg-rose-950/20'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }
                    >
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        {check.status === 'pass' ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Pass</span>
                          </span>
                        ) : check.status === 'fail' ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-400">
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>Fail</span>
                          </span>
                        ) : check.status === 'warn' ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>Warn</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
                            <MinusCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>Skipped</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        <div>{check.collectionPath}</div>
                        <div className="font-sans text-[10px] text-slate-400 dark:text-slate-500">
                          {check.targetScope}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {check.operation}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                        <span className="text-slate-500 dark:text-slate-400">{check.expected}</span>
                        <span className="mx-1 text-slate-400">→</span>
                        <span
                          className={
                            check.status === 'pass'
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : check.status === 'fail'
                              ? 'text-rose-700 dark:text-rose-400 font-bold'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {check.actual}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {check.durationMs}ms
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-300 min-w-[240px]">
                        {check.detail}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Multi-Tenant Collection Isolation Inventory */}
          {report.inventory.length > 0 && (
            <div className="p-4 sm:p-5 space-y-3">
              <button
                type="button"
                onClick={() => setShowInventory((prev) => !prev)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Tenant Collection Inventory &amp; orgId Integrity ({report.inventory.length}{' '}
                    {report.inventory.length === 1 ? 'company' : 'companies'})
                  </h4>
                </div>
                {showInventory ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {showInventory && (
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <th className="py-2 px-3.5">Company</th>
                        <th className="py-2 px-3">Code Pointer</th>
                        <th className="py-2 px-2.5 text-right">Assets</th>
                        <th className="py-2 px-2.5 text-right">PPMs</th>
                        <th className="py-2 px-2.5 text-right">Contractors</th>
                        <th className="py-2 px-2.5 text-right">Callouts</th>
                        <th className="py-2 px-2.5 text-right">Docs</th>
                        <th className="py-2 px-2.5 text-right">Logs</th>
                        <th className="py-2 px-2.5 text-right">Snapshots</th>
                        <th className="py-2 px-2.5 text-right">Users</th>
                        <th className="py-2 px-3.5 text-right">orgId Leaks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                      {report.inventory.map((row) => (
                        <tr
                          key={row.companyId}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                        >
                          <td className="py-2.5 px-3.5">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {row.companyName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                              {row.companyCode} · {row.companyId}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {row.codeLookupValid ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Verified</span>
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-semibold"
                                title={row.codeLookupNote}
                              >
                                <XCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>Mismatch</span>
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.counts.assets}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.counts.ppm_schedules}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.counts.contractors}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.counts.callouts}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.counts.documents}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.counts.changelog}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.counts.snapshots}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.counts.team_members}
                          </td>
                          <td className="py-2.5 px-3.5 text-right font-mono tabular-nums">
                            {row.orgIdMismatchCount === 0 ? (
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                0
                              </span>
                            ) : (
                              <span className="text-rose-700 dark:text-rose-400 font-bold">
                                {row.orgIdMismatchCount}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
