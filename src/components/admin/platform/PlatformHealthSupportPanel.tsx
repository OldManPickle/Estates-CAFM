import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSearch,
  Activity,
  Database,
  ShieldCheck,
  Search,
  RefreshCw,
  Download,
  Upload,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  GitCommit,
} from 'lucide-react';
import type {
  CompanyRecord,
  PlatformAuditLogEntry,
  PlatformBackgroundJob,
} from '../../../types';
import type { ProvisionedCompanyPinUser } from '../../../data/demoCompaniesSeeder';
import {
  parseAndValidateStagingImport,
  type StagedImportResult,
} from '../../../utils/platformAdminHelpers';
import {
  commitStagedImportToTenant,
  fetchBackgroundJobs,
  fetchPlatformAuditLogs,
} from '../../../services/platformAdminService';
import {
  deleteTenantDataAsSuperAdmin,
  exportTenantDataAsSuperAdmin,
  retryBackgroundJobAsSuperAdmin,
} from '../../../services/superAdminService';
import { RlsIsolationAuditPanel } from '../RlsIsolationAuditPanel';
import { DEFAULT_COMPANY_ID } from '../../../utils/companyContext';
import { APP_CHANGELOG } from '../../../data/appChanges';
import { PlatformReleaseChangelogPanel } from '../../changelog/PlatformReleaseChangelogPanel';
import { SlideOverDrawer } from '../../shared/SlideOverDrawer';

interface PlatformHealthSupportPanelProps {
  companies: CompanyRecord[];
  provisionedPinUsers?: ProvisionedCompanyPinUser[];
  onEnsurePinUsers?: () => Promise<void>;
  onRefresh: () => void;
}

const AUDIT_PAGE_SIZE = 15;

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

export const PlatformHealthSupportPanel: React.FC<PlatformHealthSupportPanelProps> = ({
  companies,
  provisionedPinUsers = [],
  onEnsurePinUsers,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<'audit' | 'releases' | 'jobs' | 'import-export' | 'rls'>('audit');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // 1. Audit Log state
  const [auditLogs, setAuditLogs] = useState<PlatformAuditLogEntry[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(true);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditTenantFilter, setAuditTenantFilter] = useState('all');
  const [auditActionFilter, setAuditActionFilter] = useState('all');
  const [auditRange, setAuditRange] = useState<'all' | '24h' | '7d' | '30d'>('all');
  const [auditPage, setAuditPage] = useState(1);
  const [inspectingLog, setInspectingLog] = useState<PlatformAuditLogEntry | null>(null);

  // 2. Background Job Monitor state
  const [jobs, setJobs] = useState<PlatformBackgroundJob[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);

  // 3. Import / Export / Guarded Delete state
  const [targetTenantId, setTargetTenantId] = useState<string>(companies[0]?.id || DEFAULT_COMPANY_ID);
  const [importFormat, setImportFormat] = useState<'csv' | 'json'>('csv');
  const [rawImportText, setRawImportText] = useState('');
  const [stagedResult, setStagedResult] = useState<StagedImportResult | null>(null);
  const [isCommittingImport, setIsCommittingImport] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeletingTenant, setIsDeletingTenant] = useState(false);

  const loadAuditAndJobs = async () => {
    setLoadingAudit(true);
    setLoadingJobs(true);
    setAuditError(null);
    try {
      const [logsData, jobsData] = await Promise.all([
        fetchPlatformAuditLogs(250),
        fetchBackgroundJobs(),
      ]);
      setAuditLogs(logsData);
      setJobs(jobsData);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Could not load audit & health telemetry.');
    } finally {
      setLoadingAudit(false);
      setLoadingJobs(false);
    }
  };

  useEffect(() => {
    void loadAuditAndJobs();
  }, []);

  const distinctActions = useMemo(() => {
    const set = new Set<string>();
    auditLogs.forEach((l) => set.add(l.action));
    return Array.from(set).sort();
  }, [auditLogs]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    const now = Date.now();
    const rangeMs =
      auditRange === '24h'
        ? 86400000
        : auditRange === '7d'
          ? 7 * 86400000
          : auditRange === '30d'
            ? 30 * 86400000
            : null;

    return auditLogs.filter((l) => {
      if (auditTenantFilter !== 'all' && l.tenantId !== auditTenantFilter) return false;
      if (auditActionFilter !== 'all' && l.action !== auditActionFilter) return false;
      if (rangeMs !== null) {
        const ts = Date.parse(l.timestamp);
        if (!Number.isNaN(ts) && now - ts > rangeMs) return false;
      }
      if (!q) return true;
      return [
        l.actorName || '',
        l.actorEmail || '',
        l.actorId,
        l.action,
        l.targetType,
        l.targetId,
        l.tenantName || '',
        l.tenantId || '',
        l.impersonatedUserId || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [auditLogs, auditSearch, auditTenantFilter, auditActionFilter, auditRange]);

  const totalAuditPages = Math.max(1, Math.ceil(filteredAuditLogs.length / AUDIT_PAGE_SIZE));
  const pagedAuditLogs = useMemo(() => {
    const safePage = Math.min(auditPage, totalAuditPages);
    const start = (safePage - 1) * AUDIT_PAGE_SIZE;
    return filteredAuditLogs.slice(start, start + AUDIT_PAGE_SIZE);
  }, [filteredAuditLogs, auditPage, totalAuditPages]);

  const handleRetryJob = async (job: PlatformBackgroundJob) => {
    setRetryingJobId(job.id);
    setNotice(null);
    try {
      await retryBackgroundJobAsSuperAdmin(job.id);
      setNotice({ type: 'success', message: `Retried and resolved job "${job.summary}".` });
      await loadAuditAndJobs();
      onRefresh();
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to retry background job.',
      });
    } finally {
      setRetryingJobId(null);
    }
  };

  const handleStageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isJson = file.name.toLowerCase().endsWith('.json');
    const nextFmt: 'csv' | 'json' = isJson ? 'json' : 'csv';
    setImportFormat(nextFmt);
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setRawImportText(content);
      setStagedResult(parseAndValidateStagingImport(content, nextFmt));
    };
    reader.readAsText(file);
  };

  const handleValidatePreview = () => {
    setStagedResult(parseAndValidateStagingImport(rawImportText, importFormat));
  };

  const handleCommitStaged = async () => {
    if (!stagedResult || stagedResult.validCount === 0) return;
    const targetCompany = companies.find((c) => c.id === targetTenantId);
    if (!targetCompany) return;
    setIsCommittingImport(true);
    setNotice(null);
    try {
      const res = await commitStagedImportToTenant({
        companyId: targetCompany.id,
        companyName: targetCompany.name,
        rows: stagedResult.rows,
      });
      setNotice({
        type: 'success',
        message: `Committed ${res.committedCount} validated onboarding assets to "${targetCompany.name}" (audited).`,
      });
      setStagedResult(null);
      setRawImportText('');
      onRefresh();
      await loadAuditAndJobs();
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to commit staged import.',
      });
    } finally {
      setIsCommittingImport(false);
    }
  };

  const handleExportTenant = async (format: 'json' | 'csv') => {
    const targetCompany = companies.find((c) => c.id === targetTenantId);
    if (!targetCompany) return;
    setIsExporting(true);
    setNotice(null);
    try {
      const data = await exportTenantDataAsSuperAdmin(targetCompany.id);
      const slug = targetCompany.code.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const dateStamp = new Date().toISOString().slice(0, 10);

      if (format === 'json') {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${slug}_gdpr_backup_${dateStamp}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const assets = (data.collections.assets || []) as Array<Record<string, unknown>>;
        const headers = ['assetCode', 'assetDescription', 'building', 'location', 'assetSystem', 'assetStatus', 'ppmFrequency', 'sfg20Code'];
        const csvLines = [
          headers.join(','),
          ...assets.map((row) =>
            headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
          ),
        ];
        const blob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${slug}_assets_export_${dateStamp}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }
      setNotice({
        type: 'success',
        message: `Exported ${format.toUpperCase()} data pack for "${targetCompany.name}" (audited in platform_audit_logs).`,
      });
      await loadAuditAndJobs();
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to export tenant data.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const deleteTargetCompany = companies.find((c) => c.id === deleteTargetId) || null;
  const canExecuteDelete = Boolean(
    deleteTargetCompany &&
      deleteTargetCompany.id !== DEFAULT_COMPANY_ID &&
      deleteConfirmText.trim() === deleteTargetCompany.name
  );

  const handleDeleteTenantData = async () => {
    if (!deleteTargetCompany || !canExecuteDelete) return;
    setIsDeletingTenant(true);
    setNotice(null);
    try {
      const res = await deleteTenantDataAsSuperAdmin({
        companyId: deleteTargetCompany.id,
        confirmCompanyName: deleteConfirmText.trim(),
      });
      setNotice({
        type: 'success',
        message: `Permanently purged "${deleteTargetCompany.name}" (${res.deletedDocsCount} tenant records & ${res.revokedMemberships} memberships removed; audited).`,
      });
      setDeleteTargetId('');
      setDeleteConfirmText('');
      onRefresh();
      await loadAuditAndJobs();
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to delete tenant data.',
      });
    } finally {
      setIsDeletingTenant(false);
    }
  };

  return (
    <div id="platform-health-support-module" className="space-y-4">
      {/* Sub-Tabs */}
      <div className="flex items-center gap-1.5 flex-wrap border-b border-slate-200 dark:border-slate-800 pb-2">
        {(
          [
            { id: 'audit', label: `Global Audit Log (${auditLogs.length})`, icon: FileSearch },
            {
              id: 'releases',
              label: `Software Releases · Phase 1+ (${APP_CHANGELOG.length})`,
              icon: GitCommit,
            },
            {
              id: 'jobs',
              label: `Error & Job Monitor (${jobs.filter((j) => j.status === 'failed').length})`,
              icon: Activity,
            },
            { id: 'import-export', label: 'Import / Export & Purge', icon: Database },
            { id: 'rls', label: 'Security & RLS Audit', icon: ShieldCheck },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                active
                  ? 'bg-slate-900 dark:bg-blue-700 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'releases' && <PlatformReleaseChangelogPanel isSuperAdmin />}

      {notice && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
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
          <button type="button" onClick={() => setNotice(null)} className="p-1 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* SUB-TAB 1: Global Audit Log */}
      {subTab === 'audit' && (
        <div className="space-y-3">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center gap-2.5 shadow-2xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={auditSearch}
                onChange={(e) => {
                  setAuditSearch(e.target.value);
                  setAuditPage(1);
                }}
                placeholder="Filter by actor, target ID, action, or tenant..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <select
              value={auditRange}
              onChange={(e) => {
                setAuditRange(e.target.value as any);
                setAuditPage(1);
              }}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="all">All Time</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>

            <select
              value={auditTenantFilter}
              onChange={(e) => {
                setAuditTenantFilter(e.target.value);
                setAuditPage(1);
              }}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="all">All Tenants</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={auditActionFilter}
              onChange={(e) => {
                setAuditActionFilter(e.target.value);
                setAuditPage(1);
              }}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="all">All Actions</option>
              {distinctActions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void loadAuditAndJobs()}
              className="p-1.5 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
              title="Refresh Audit Logs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4">Timestamp</th>
                    <th className="py-2.5 px-3">Actor</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3">Tenant</th>
                    <th className="py-2.5 px-3">Target</th>
                    <th className="py-2.5 px-4 text-right">Diff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {auditError ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-rose-700">
                        {auditError}
                      </td>
                    </tr>
                  ) : loadingAudit ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-blue-600" />
                        Loading immutable platform audit trail…
                      </td>
                    </tr>
                  ) : pagedAuditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No audit events match your current filters.
                      </td>
                    </tr>
                  ) : (
                    pagedAuditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-500">
                          {formatUkDateTime(log.timestamp)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {log.actorName || log.actorEmail || log.actorId}
                          </div>
                          {log.impersonatedUserId && (
                            <div className="font-mono text-[10px] text-amber-700">
                              as: {log.impersonatedUserId}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                            {log.action}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {log.tenantName || log.tenantId || 'Platform'}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {log.targetType}:{log.targetId}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setInspectingLog(log)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 rounded cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {filteredAuditLogs.length > AUDIT_PAGE_SIZE && (
              <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>
                  Page {auditPage} of {totalAuditPages} ({filteredAuditLogs.length} events)
                </span>
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={auditPage <= 1}
                    onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    className="p-1 border border-slate-300 rounded disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={auditPage >= totalAuditPages}
                    onClick={() => setAuditPage((p) => Math.min(totalAuditPages, p + 1))}
                    className="p-1 border border-slate-300 rounded disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: Error & Background Job Monitor */}
      {subTab === 'jobs' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Background Job &amp; Delivery Failure Monitor
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Monitors Stripe webhook errors, recurring PPM jobs, and email/SMS/push delivery queues (SMTP/SMS provider slots ready for wiring).
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAuditAndJobs()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingJobs ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Last Attempt</th>
                  <th className="py-2.5 px-3">Job Type</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Error / Summary</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {jobs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto mb-1.5" />
                      No failed background jobs or broken webhook triggers recorded.
                    </td>
                  </tr>
                ) : (
                  jobs.map((job) => (
                    <tr key={job.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-500">
                        {formatUkDateTime(job.lastAttemptAt || job.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] font-semibold">
                        {job.jobType}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            job.status === 'failed'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {job.status} ({job.attempts}x)
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {job.summary}
                        </div>
                        <div className="text-[11px] text-rose-700 dark:text-rose-400">
                          {job.errorMessage}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {job.status === 'failed' && job.canSafeRetry ? (
                          <button
                            type="button"
                            disabled={retryingJobId === job.id}
                            onClick={() => void handleRetryJob(job)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${retryingJobId === job.id ? 'animate-spin' : ''}`}
                            />
                            <span>Retry</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {job.status === 'resolved' ? 'Resolved' : 'Manual check'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: Safe Data Import / Export Staging & Guarded Delete */}
      {subTab === 'import-export' && (
        <div className="space-y-5">
          {/* Bulk Onboarding Staging Import */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-blue-600" />
                  <span>Safe Bulk Onboarding Staging (CSV / JSON)</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Upload, validate, and preview locations, assets, and PPM frequencies before committing to a tenant.
                </p>
              </div>
              <select
                value={targetTenantId}
                onChange={(e) => setTargetTenantId(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    Target: {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-lg cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload CSV / JSON File</span>
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleStageFileUpload}
                  className="hidden"
                />
              </label>

              <select
                value={importFormat}
                onChange={(e) => setImportFormat(e.target.value as 'csv' | 'json')}
                className="px-2.5 py-1.5 text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="csv">CSV Format</option>
                <option value="json">JSON Format</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  const sample = [
                    'assetCode,assetDescription,building,location,assetSystem,ppmFrequency,sfg20Code',
                    'AHU-STG-01,Main Roof Supply AHU,West Wing,Roof Plant,HVAC / Ventilation,Quarterly,03-01',
                    'BLR-STG-02,Primary LTHW Gas Boiler,Central Block,Basement Plantroom,Heating & Hot Water,Annual,05-01',
                  ].join('\n');
                  setImportFormat('csv');
                  setRawImportText(sample);
                  setStagedResult(parseAndValidateStagingImport(sample, 'csv'));
                }}
                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Load Sample CSV
              </button>
            </div>

            <textarea
              rows={4}
              value={rawImportText}
              onChange={(e) => setRawImportText(e.target.value)}
              placeholder="Paste CSV (assetCode,assetDescription,building,location,assetSystem,ppmFrequency,sfg20Code) or JSON array..."
              className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleValidatePreview}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
              >
                Validate &amp; Preview Staging
              </button>

              {stagedResult && stagedResult.validCount > 0 && (
                <button
                  type="button"
                  disabled={isCommittingImport}
                  onClick={() => void handleCommitStaged()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {isCommittingImport
                      ? 'Committing…'
                      : `Commit ${stagedResult.validCount} Valid Rows to Tenant`}
                  </span>
                </button>
              )}
            </div>

            {stagedResult && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {stagedResult.parseError ? (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    {stagedResult.parseError}
                  </div>
                ) : (
                  <>
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Staging Preview:{' '}
                      <span className="text-emerald-700 font-mono">{stagedResult.validCount} valid</span>{' '}
                      ·{' '}
                      <span className="text-rose-700 font-mono">{stagedResult.invalidCount} invalid</span>
                    </div>
                    <div className="overflow-x-auto max-h-56 border border-slate-200 dark:border-slate-800 rounded-lg">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                            <th className="py-1.5 px-3">#</th>
                            <th className="py-1.5 px-3">Asset Code</th>
                            <th className="py-1.5 px-3">Description</th>
                            <th className="py-1.5 px-3">Building</th>
                            <th className="py-1.5 px-3">Validation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {stagedResult.rows.slice(0, 50).map((r) => (
                            <tr key={r.rowNumber}>
                              <td className="py-1.5 px-3 font-mono">{r.rowNumber}</td>
                              <td className="py-1.5 px-3 font-mono font-bold">{r.assetCode || '—'}</td>
                              <td className="py-1.5 px-3">{r.assetDescription || '—'}</td>
                              <td className="py-1.5 px-3">{r.building || '—'}</td>
                              <td className="py-1.5 px-3">
                                {r.valid ? (
                                  <span className="text-emerald-700 font-semibold">Valid</span>
                                ) : (
                                  <span className="text-rose-700 font-semibold">
                                    {r.errors.join('; ')}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* 1-Click Tenant Backup / GDPR Export + Guarded Delete */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 shadow-2xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Download className="w-4 h-4 text-emerald-600" />
                <span>One-Click Tenant Data Export (GDPR / Backup)</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Exports full tenant profile, assets, contractors, work orders, documents, POs, users, and audit trail for the selected target tenant above.
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleExportTenant('json')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isExporting ? 'Exporting…' : 'Export Full JSON Bundle'}</span>
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleExportTenant('csv')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Assets CSV</span>
                </button>
              </div>
            </div>

            <div className="bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900 rounded-xl p-5 space-y-3 shadow-2xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                <Trash2 className="w-4 h-4 text-rose-600" />
                <span>Guarded Delete Tenant Data (GDPR Erasure)</span>
              </h3>
              <p className="text-[11px] text-rose-800/80 dark:text-rose-200/80">
                Permanently erases all subcollections, user memberships, sign-in code, and company record. Type the exact organisation name to unlock deletion.
              </p>
              <select
                value={deleteTargetId}
                onChange={(e) => {
                  setDeleteTargetId(e.target.value);
                  setDeleteConfirmText('');
                }}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 rounded-lg"
              >
                <option value="">Select tenant to erase…</option>
                {companies
                  .filter((c) => c.id !== DEFAULT_COMPANY_ID)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
              </select>

              {deleteTargetCompany && (
                <div className="space-y-2">
                  <input
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder={`Type "${deleteTargetCompany.name}" exactly to confirm`}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={!canExecuteDelete || isDeletingTenant}
                    onClick={() => void handleDeleteTenantData()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded-lg cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {isDeletingTenant ? 'Purging Tenant Data…' : 'Permanently Delete Tenant Data'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: Security & RLS Isolation Audit */}
      {subTab === 'rls' && (
        <RlsIsolationAuditPanel
          companies={companies}
          provisionedPinUsers={provisionedPinUsers}
          onEnsurePinUsers={onEnsurePinUsers}
        />
      )}

      {/* Audit Log Before/After JSON Diff Detail Drawer */}
      <SlideOverDrawer
        isOpen={Boolean(inspectingLog)}
        onClose={() => setInspectingLog(null)}
        size="2xl"
        ariaLabel="Audit Event Diff Inspector"
      >
        {inspectingLog && (
          <>
            <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="font-mono text-[11px] font-bold text-blue-300 truncate">
                  {inspectingLog.action}
                </div>
                <h3 className="text-sm font-bold text-white truncate">
                  Audit Event {inspectingLog.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingLog(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </header>
            <div className="flex-1 p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px]">
                <div>
                  <span className="text-slate-400 block">Actor ID</span>
                  <span className="font-bold">{inspectingLog.actorId}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Impersonated User ID</span>
                  <span className="font-bold">{inspectingLog.impersonatedUserId || 'None'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Tenant</span>
                  <span>{inspectingLog.tenantName || inspectingLog.tenantId || 'Platform'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Timestamp</span>
                  <span>{formatUkDateTime(inspectingLog.timestamp)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">Before</div>
                  <pre className="p-3 rounded-lg bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-[11px] font-mono overflow-x-auto">
                    {JSON.stringify(inspectingLog.before ?? null, null, 2)}
                  </pre>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">After</div>
                  <pre className="p-3 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-[11px] font-mono overflow-x-auto">
                    {JSON.stringify(inspectingLog.after ?? null, null, 2)}
                  </pre>
                </div>
              </div>

              {inspectingLog.metadata && Object.keys(inspectingLog.metadata).length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Metadata
                  </div>
                  <pre className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-mono overflow-x-auto">
                    {JSON.stringify(inspectingLog.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
            <footer className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setInspectingLog(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
              >
                Close
              </button>
            </footer>
          </>
        )}
      </SlideOverDrawer>
    </div>
  );
};
