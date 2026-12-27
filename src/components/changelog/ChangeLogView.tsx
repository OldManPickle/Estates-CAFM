import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  History,
  Search,
  FileSpreadsheet,
  FileText,
  Trash2,
  CheckCircle2,
  Calendar,
  Clock,
  AlertTriangle,
  ExternalLink,
  X,
  Building2,
  RefreshCw,
  ArrowUpRight,
  Loader2,
  GitCommit,
  ShieldCheck,
} from 'lucide-react';
import {
  AssetItem,
  CompanyRecord,
  ManagedTeamMember,
  SessionChangeLogEntry,
} from '../../types';
import { getUserInitials, parseUserAttribution } from '../../utils/userAuth';
import { APP_CHANGELOG, formatChangeLogDateTime } from '../../data/appChanges';
import { generateChangeLogTxt, openAndSaveChangeLogTxt } from '../../utils/changeLogTxt';
import { formatShortUkDate } from '../../utils/ppmCompletion';
import { fetchChangeLogsFromCloud } from '../../firebase';
import {
  mergeCrossCompanyChangeLogs,
  type TaggedChangeLogEntry,
} from '../../utils/superAdminHelpers';
import { filterSessionChangesForCompany } from '../../utils/releaseChangelogHelpers';
import { PlatformReleaseChangelogPanel } from './PlatformReleaseChangelogPanel';

interface ChangeLogViewProps {
  sessionChanges: SessionChangeLogEntry[];
  assets?: AssetItem[];
  onClearLog?: () => void;
  onViewAsset?: (assetCode: string) => void;
  currentUser?: string | null;
  teamMembers?: ManagedTeamMember[];
  isSuperAdmin?: boolean;
  companies?: CompanyRecord[];
  activeCompanyId?: string;
  onSwitchCompany?: (companyId: string) => void;
}

type ScopedChangeLogEntry = SessionChangeLogEntry & {
  companyId?: string;
  companyName?: string;
  companyCode?: string;
};

function isPpmCompletionEntry(entry: SessionChangeLogEntry): boolean {
  const title = entry.title || '';
  return /\bppm\b.*\b(completed|done)\b|\b(completed|done)\b.*\bppm\b/i.test(title);
}

export const ChangeLogView: React.FC<ChangeLogViewProps> = ({
  sessionChanges,
  assets = [],
  onClearLog,
  onViewAsset,
  currentUser,
  teamMembers,
  isSuperAdmin = false,
  companies = [],
  activeCompanyId,
  onSwitchCompany,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedUserFilter, setSelectedUserFilter] = useState<string>('all');
  const [selectedActionFilter, setSelectedActionFilter] = useState<string>('all');
  const [selectedDateFilter, setSelectedDateFilter] = useState<'all' | 'today' | '7days' | '30days'>('all');
  const [showClearConfirm, setShowClearConfirm] = useState<boolean>(false);
  const [activeLogTab, setActiveLogTab] = useState<'company_audit' | 'platform_releases'>('company_audit');

  // Ensure non-super-admins can never stay on the Super User software release tab
  useEffect(() => {
    if (!isSuperAdmin && activeLogTab !== 'company_audit') {
      setActiveLogTab('company_audit');
    }
  }, [isSuperAdmin, activeLogTab]);

  // Super Admin multi-company Change Log scope ('all' or a specific companyId)
  const canSwitchCompanies = Boolean(isSuperAdmin && companies.length > 0 && activeCompanyId);
  const [selectedScope, setSelectedScope] = useState<string>(activeCompanyId || 'current');
  const [remoteEntries, setRemoteEntries] = useState<TaggedChangeLogEntry[] | null>(null);
  const [isLoadingScope, setIsLoadingScope] = useState<boolean>(false);
  const [scopeError, setScopeError] = useState<string | null>(null);

  useEffect(() => {
    if (activeCompanyId && selectedScope !== 'all') {
      setSelectedScope(activeCompanyId);
    }
  }, [activeCompanyId]); // eslint-disable-line react-hooks/exhaustive-deps

  const isViewingActiveSingleCompany =
    !canSwitchCompanies || selectedScope === activeCompanyId || selectedScope === 'current';

  const selectedCompanyRecord = useMemo(
    () =>
      selectedScope === 'all'
        ? null
        : companies.find((c) => c.id === selectedScope) ||
          companies.find((c) => c.id === activeCompanyId) ||
          null,
    [companies, selectedScope, activeCompanyId]
  );

  const loadScopedChangeLogs = useCallback(async () => {
    if (!canSwitchCompanies || isViewingActiveSingleCompany) {
      setRemoteEntries(null);
      setScopeError(null);
      return;
    }

    setIsLoadingScope(true);
    setScopeError(null);
    try {
      if (selectedScope === 'all') {
        const groups = await Promise.all(
          companies.map(async (c) => {
            try {
              const entries = await fetchChangeLogsFromCloud(c.id);
              return {
                companyId: c.id,
                companyName: c.name,
                companyCode: c.code,
                entries,
              };
            } catch {
              return {
                companyId: c.id,
                companyName: c.name,
                companyCode: c.code,
                entries: [] as SessionChangeLogEntry[],
              };
            }
          })
        );
        setRemoteEntries(mergeCrossCompanyChangeLogs(groups));
      } else {
        const target = companies.find((c) => c.id === selectedScope);
        const entries = await fetchChangeLogsFromCloud(selectedScope);
        setRemoteEntries(
          mergeCrossCompanyChangeLogs([
            {
              companyId: selectedScope,
              companyName: target?.name || selectedScope,
              companyCode: target?.code || selectedScope.toUpperCase(),
              entries,
            },
          ])
        );
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to load company change logs right now.';
      setScopeError(msg);
      setRemoteEntries([]);
    } finally {
      setIsLoadingScope(false);
    }
  }, [canSwitchCompanies, isViewingActiveSingleCompany, selectedScope, companies]);

  useEffect(() => {
    void loadScopedChangeLogs();
  }, [loadScopedChangeLogs]);

  // Reset user filter when switching company scope so stale user names don't hide results
  const handleChangeScope = (nextScope: string) => {
    setSelectedScope(nextScope);
    setSelectedUserFilter('all');
  };

  // Merge live session changes with recorded PPM completions stored on asset maintenanceLogs (deduplicated)
  const combinedEntries = useMemo<ScopedChangeLogEntry[]>(() => {
    if (!isViewingActiveSingleCompany) {
      return remoteEntries || [];
    }

    // Strict defense-in-depth tenant isolation: only display entries belonging to activeCompanyId
    const scopedSessionChanges = activeCompanyId
      ? filterSessionChangesForCompany(sessionChanges, activeCompanyId)
      : sessionChanges;

    const coveredPpmKeys = new Set<string>();
    const ukDateRegex = /\b\d{2}\s+[A-Z][a-z]{2}\s+\d{4}\b/;

    for (const entry of scopedSessionChanges) {
      if (!isPpmCompletionEntry(entry)) continue;
      const detailDateMatch = (entry.details || '').match(ukDateRegex);
      const { dateStr } = formatChangeLogDateTime(entry);
      const datesToCover = [detailDateMatch?.[0], dateStr].filter(Boolean) as string[];

      if (entry.assetCode) {
        const codeKey = entry.assetCode.trim().toUpperCase();
        datesToCover.forEach((d) => coveredPpmKeys.add(`${codeKey}::${d}`));
      }

      const assetsMatch = (entry.details || '').match(/Assets:\s*([^•]+)/i);
      if (assetsMatch && assetsMatch[1]) {
        const parsedCodes = assetsMatch[1]
          .replace(/\(\+\d+\s+more\)/i, '')
          .split(',')
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean);
        for (const codeKey of parsedCodes) {
          datesToCover.forEach((d) => coveredPpmKeys.add(`${codeKey}::${d}`));
        }
      }
    }

    const ppmLogEntries: SessionChangeLogEntry[] = [];
    for (const asset of assets) {
      const logs = Array.isArray(asset.maintenanceLogs) ? asset.maintenanceLogs : [];
      for (const log of logs) {
        if (!log.completedDate) continue;
        const completedUk = formatShortUkDate(log.completedDate);
        const dedupKey = `${(asset.assetCode || '').trim().toUpperCase()}::${completedUk}`;
        if (coveredPpmKeys.has(dedupKey)) continue;
        coveredPpmKeys.add(dedupKey);

        const detailParts = [
          asset.assetDescription,
          `Completed ${completedUk}`,
          log.performedBy ? `by ${log.performedBy}` : null,
          log.conditionFound ? `(${log.conditionFound})` : null,
          log.workOrderNumber ? `WO: ${log.workOrderNumber}` : null,
          log.notes ? log.notes : null,
        ].filter(Boolean);

        ppmLogEntries.push({
          id: `ppm-log-${asset.id}-${log.id}`,
          timestamp: completedUk,
          isoTimestamp:
            log.createdAt ||
            (/^\d{4}-\d{2}-\d{2}$/.test(log.completedDate)
              ? `${log.completedDate}T09:00:00.000Z`
              : undefined),
          action: 'update',
          title: `PPM Completed: ${asset.assetCode}`,
          details: detailParts.join(' • '),
          assetCode: asset.assetCode,
          count: 1,
          userName: log.performedBy || asset.assignedTo || 'Estates Team',
          orgId: activeCompanyId,
        });
      }
    }

    const merged: ScopedChangeLogEntry[] = [...scopedSessionChanges, ...ppmLogEntries];
    merged.sort((a, b) => {
      const aTime = formatChangeLogDateTime(a).parsedDate?.getTime() || 0;
      const bTime = formatChangeLogDateTime(b).parsedDate?.getTime() || 0;
      return bTime - aTime;
    });
    return merged;
  }, [isViewingActiveSingleCompany, remoteEntries, sessionChanges, assets, activeCompanyId]);

  // Authorized users for the User Attribution filter dropdown (active team roster + cross-company log authors)
  const allowedUsers = useMemo(() => {
    const seen = new Set<string>();
    const names: string[] = [];
    const addName = (raw?: string | null) => {
      const cleaned = (raw || '').trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        names.push(cleaned);
      }
    };

    if (isViewingActiveSingleCompany) {
      addName('Chris Vasta');
      if (currentUser) {
        addName(parseUserAttribution(currentUser).name);
      }
      if (teamMembers && teamMembers.length > 0) {
        teamMembers.forEach((m) => addName(m.name));
      } else if (!teamMembers) {
        ['Chris Vasta', 'Sarfraz Arfan', 'Margarita Miller'].forEach(addName);
      }
    }

    // Include every distinct author present in the currently viewed log entries
    combinedEntries.forEach((entry) => {
      addName(parseUserAttribution(entry.userName).name);
    });

    return names;
  }, [isViewingActiveSingleCompany, teamMembers, currentUser, combinedEntries]);

  const userEntryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    allowedUsers.forEach((name) => counts.set(name.toLowerCase(), 0));
    combinedEntries.forEach((e) => {
      const key = parseUserAttribution(e.userName).name.toLowerCase();
      if (counts.has(key)) {
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    });
    return counts;
  }, [combinedEntries, allowedUsers]);

  // Overall Statistics computation
  const stats = useMemo(() => {
    const todayFormattedUk = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    let todayCount = 0;
    let ppmCompletedCount = 0;
    let createCount = 0;
    let updateCount = 0;
    let deleteCount = 0;

    combinedEntries.forEach((entry) => {
      const { dateStr } = formatChangeLogDateTime(entry);
      if (dateStr === todayFormattedUk) {
        todayCount++;
      }

      if (isPpmCompletionEntry(entry)) {
        ppmCompletedCount++;
      }

      switch (entry.action) {
        case 'create':
        case 'clone':
          createCount++;
          break;
        case 'update':
        case 'batch_edit':
        case 'sfg20_assign':
          updateCount++;
          break;
        case 'delete':
          deleteCount++;
          break;
        default:
          break;
      }
    });

    return {
      total: combinedEntries.length,
      today: todayCount,
      ppmCompletedCount,
      createCount,
      updateCount,
      deleteCount,
    };
  }, [combinedEntries]);

  // Filtered entries pipeline
  const filteredEntries = useMemo(() => {
    const now = new Date();
    const todayFormattedUk = now.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const ms7Days = 7 * 24 * 60 * 60 * 1000;
    const ms30Days = 30 * 24 * 60 * 60 * 1000;

    return combinedEntries.filter((entry) => {
      const userAttr = parseUserAttribution(entry.userName);
      const dateTime = formatChangeLogDateTime(entry);

      // 1. User filter (matched by canonical user name)
      if (selectedUserFilter !== 'all') {
        if (userAttr.name.toLowerCase() !== selectedUserFilter.toLowerCase()) {
          return false;
        }
      }

      // 2. Action filter
      if (selectedActionFilter !== 'all') {
        if (selectedActionFilter === 'ppm_completed') {
          if (!isPpmCompletionEntry(entry)) return false;
        } else if (selectedActionFilter === 'create_clone') {
          if (entry.action !== 'create' && entry.action !== 'clone') return false;
        } else if (selectedActionFilter === 'update_batch') {
          if (entry.action !== 'update' && entry.action !== 'batch_edit' && entry.action !== 'sfg20_assign') return false;
        } else if (entry.action !== selectedActionFilter) {
          return false;
        }
      }

      // 3. Date filter
      if (selectedDateFilter !== 'all') {
        if (selectedDateFilter === 'today') {
          if (dateTime.dateStr !== todayFormattedUk) return false;
        } else if (selectedDateFilter === '7days') {
          if (dateTime.parsedDate && now.getTime() - dateTime.parsedDate.getTime() > ms7Days) return false;
        } else if (selectedDateFilter === '30days') {
          if (dateTime.parsedDate && now.getTime() - dateTime.parsedDate.getTime() > ms30Days) return false;
        }
      }

      // 4. Keyword Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = (entry.title || '').toLowerCase().includes(q);
        const matchesDetails = (entry.details || '').toLowerCase().includes(q);
        const matchesUser = userAttr.fullLabel.toLowerCase().includes(q) || (entry.userName || '').toLowerCase().includes(q);
        const matchesAsset = (entry.assetCode || '').toLowerCase().includes(q);
        const matchesCompany =
          (entry.companyName || '').toLowerCase().includes(q) ||
          (entry.companyCode || '').toLowerCase().includes(q);
        const matchesTime =
          dateTime.combined.toLowerCase().includes(q) ||
          (entry.timestamp || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesDetails && !matchesUser && !matchesAsset && !matchesCompany && !matchesTime) {
          return false;
        }
      }

      return true;
    });
  }, [combinedEntries, selectedUserFilter, selectedActionFilter, selectedDateFilter, searchQuery]);

  const exportScopeSlug = useMemo(() => {
    if (canSwitchCompanies && selectedScope === 'all') return 'all_companies';
    if (selectedCompanyRecord?.code) {
      return selectedCompanyRecord.code.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    }
    return 'estates_cafm';
  }, [canSwitchCompanies, selectedScope, selectedCompanyRecord]);

  // Export as CSV
  const handleDownloadCsv = () => {
    const includeCompanyCol = canSwitchCompanies && selectedScope === 'all';
    const headers = includeCompanyCol
      ? ['ID', 'Company', 'Company_Code', 'Date', 'Time', 'Date_And_Time', 'ISO_Timestamp', 'User_Name', 'User_Role', 'Action', 'Asset_Code', 'Title', 'Details']
      : ['ID', 'Date', 'Time', 'Date_And_Time', 'ISO_Timestamp', 'User_Name', 'User_Role', 'Action', 'Asset_Code', 'Title', 'Details'];
    const rows = filteredEntries.map((e) => {
      const { dateStr, timeStr, combined } = formatChangeLogDateTime(e);
      const userAttr = parseUserAttribution(e.userName);
      const baseCols = [
        `"${dateStr.replace(/"/g, '""')}"`,
        `"${timeStr.replace(/"/g, '""')}"`,
        `"${combined.replace(/"/g, '""')}"`,
        `"${(e.isoTimestamp || '').replace(/"/g, '""')}"`,
        `"${userAttr.name.replace(/"/g, '""')}"`,
        `"${(userAttr.role || '').replace(/"/g, '""')}"`,
        `"${e.action}"`,
        `"${(e.assetCode || '').replace(/"/g, '""')}"`,
        `"${(e.title || '').replace(/"/g, '""')}"`,
        `"${(e.details || '').replace(/"/g, '""')}"`,
      ];
      if (includeCompanyCol) {
        return [
          e.id,
          `"${(e.companyName || '').replace(/"/g, '""')}"`,
          `"${(e.companyCode || '').replace(/"/g, '""')}"`,
          ...baseCols,
        ];
      }
      return [e.id, ...baseCols];
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${exportScopeSlug}_change_log_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Export as TXT directly
  const handleDownloadTxt = () => {
    const txtContent = generateChangeLogTxt(filteredEntries);
    const blob = new Blob([txtContent], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${exportScopeSlug}_change_log_${new Date().toISOString().split('T')[0]}.txt`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getActionBadge = (entry: SessionChangeLogEntry) => {
    if (isPpmCompletionEntry(entry)) {
      return {
        label: entry.action === 'batch_edit' ? 'Group PPM Done' : 'PPM Completed',
        color:
          'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
        isPpm: true,
      };
    }

    switch (entry.action) {
      case 'create':
        return {
          label: 'Created',
          color: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80',
          isPpm: false,
        };
      case 'clone':
        return {
          label: 'Cloned',
          color: 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800/80',
          isPpm: false,
        };
      case 'update':
        return {
          label: 'Updated',
          color: 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800/80',
          isPpm: false,
        };
      case 'batch_edit':
        return {
          label: 'Batch Edit',
          color: 'bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800/80',
          isPpm: false,
        };
      case 'sfg20_assign':
        return {
          label: 'SFG20 Aligned',
          color: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/80',
          isPpm: false,
        };
      case 'delete':
        return {
          label: 'Deleted',
          color: 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/80',
          isPpm: false,
        };
      case 'reset':
        return {
          label: 'Reverted',
          color: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/80',
          isPpm: false,
        };
      case 'export':
        return {
          label: 'Exported',
          color: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700',
          isPpm: false,
        };
      default:
        return {
          label: 'Change',
          color: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700',
          isPpm: false,
        };
    }
  };

  const isCombinedAllCompaniesMode = canSwitchCompanies && selectedScope === 'all';

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Super Admin Only: Switch between Company User Audit Trail and Platform Software Releases (Phase 1+) */}
      {isSuperAdmin && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2 shadow-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              id="changelog-tab-company-audit"
              type="button"
              onClick={() => setActiveLogTab('company_audit')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                activeLogTab === 'company_audit'
                  ? 'bg-slate-900 dark:bg-blue-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Company User Change Log</span>
            </button>
            <button
              id="changelog-tab-platform-releases"
              type="button"
              onClick={() => setActiveLogTab('platform_releases')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                activeLogTab === 'platform_releases'
                  ? 'bg-slate-900 dark:bg-blue-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <GitCommit className="w-3.5 h-3.5" />
              <span>Software Releases (Phase 1+)</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                  activeLogTab === 'platform_releases'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {APP_CHANGELOG.length}
              </span>
            </button>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 px-2 hidden sm:inline">
            Super User View · Release log is hidden from tenant users
          </span>
        </div>
      )}

      {isSuperAdmin && activeLogTab === 'platform_releases' ? (
        <PlatformReleaseChangelogPanel />
      ) : (
      <>
      {/* Top Banner & Audit Overview */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                Statutory Compliance
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <ShieldCheck className="w-3 h-3" />
                <span>Company-Isolated Audit Stream</span>
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
              <History className="w-6 h-6 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>Estates CAFM Change Log</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
              Real-time, company-isolated operational audit history across your organisation&apos;s users (Administrators, Managers, Engineers, and PIN Team Members). Every equipment update, PPM sign-off, certificate upload, Purchase Order, reactive breakdown update, and team change is automatically stamped with user identity and visible strictly within your company.
            </p>
          </div>

          {/* Action Download Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              id="btn-download-changelog-csv"
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-all shadow-2xs hover:shadow-xs cursor-pointer"
              title="Download filtered change log as a CSV spreadsheet"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Download CSV</span>
            </button>

            <button
              id="btn-download-changelog-txt"
              type="button"
              onClick={handleDownloadTxt}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-all shadow-2xs hover:shadow-xs cursor-pointer"
              title="Download formatted plain text audit log (.txt)"
            >
              <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Download TXT</span>
            </button>

            <button
              id="btn-open-tab-changelog-txt"
              type="button"
              onClick={() => openAndSaveChangeLogTxt(filteredEntries)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-all shadow-2xs hover:shadow-xs cursor-pointer"
              title="Open formatted audit log in new browser tab and save"
            >
              <ExternalLink className="w-4 h-4" />
              <span className="hidden sm:inline">Open in New Tab</span>
            </button>

            {onClearLog && isViewingActiveSingleCompany && sessionChanges.length > 0 && (
              <button
                id="btn-clear-changelog"
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:text-rose-900 hover:bg-rose-50 dark:hover:bg-rose-950/60 border border-rose-200 dark:border-rose-900 rounded-lg transition cursor-pointer"
                title="Clear change history for this session"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Super Admin Multi-Company Change Log Switcher */}
        {canSwitchCompanies && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Company Scope (Super Admin):</span>
              </div>
              <select
                id="changelog-company-scope-select"
                value={selectedScope}
                onChange={(e) => handleChangeScope(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
              >
                <option value="all">
                  All Companies (Combined Feed · {companies.length})
                </option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code}){c.id === activeCompanyId ? ' — Active Workspace' : ''}
                  </option>
                ))}
              </select>

              {!isViewingActiveSingleCompany && (
                <button
                  type="button"
                  disabled={isLoadingScope}
                  onClick={() => void loadScopedChangeLogs()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer disabled:opacity-60"
                  title="Refresh cloud audit log for selected scope"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingScope ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              )}
            </div>

            {!isViewingActiveSingleCompany &&
              selectedScope !== 'all' &&
              selectedCompanyRecord &&
              onSwitchCompany && (
                <button
                  type="button"
                  onClick={() => onSwitchCompany(selectedCompanyRecord.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition cursor-pointer self-start sm:self-auto"
                >
                  <span>Open {selectedCompanyRecord.name} Workspace</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
          </div>
        )}

        {scopeError && (
          <div className="mt-3 px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{scopeError}</span>
          </div>
        )}

        {/* Audit Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5 pt-5 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Total Logged
            </span>
            <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
              {stats.total}
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Events on record</span>
          </div>

          <div className="p-3 rounded-lg bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60">
            <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider block">
              Today's Activity
            </span>
            <div className="text-xl sm:text-2xl font-black text-blue-950 dark:text-blue-200 font-mono tabular-nums mt-0.5">
              {stats.today}
            </div>
            <span className="text-[10px] text-blue-700 dark:text-blue-400 font-medium">Session changes</span>
          </div>

          <button
            type="button"
            onClick={() =>
              setSelectedActionFilter((prev) =>
                prev === 'ppm_completed' ? 'all' : 'ppm_completed'
              )
            }
            className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
              selectedActionFilter === 'ppm_completed'
                ? 'bg-emerald-100/80 dark:bg-emerald-950/80 border-emerald-500 dark:border-emerald-600'
                : 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-900/60 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/60'
            }`}
            title="Click to filter Audit Trail to completed PPMs"
          >
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span>PPMs Done</span>
            </span>
            <div className="text-xl sm:text-2xl font-black text-emerald-950 dark:text-emerald-200 font-mono tabular-nums mt-0.5">
              {stats.ppmCompletedCount}
            </div>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
              {selectedActionFilter === 'ppm_completed' ? 'Showing PPMs only' : 'Click to filter'}
            </span>
          </button>

          <div className="p-3 rounded-lg bg-teal-50/60 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-900/60">
            <span className="text-[10px] font-bold text-teal-700 dark:text-teal-300 uppercase tracking-wider block">
              Created / Cloned
            </span>
            <div className="text-xl sm:text-2xl font-black text-teal-950 dark:text-teal-200 font-mono tabular-nums mt-0.5">
              {stats.createCount}
            </div>
            <span className="text-[10px] text-teal-700 dark:text-teal-400 font-medium">Equipment additions</span>
          </div>

          <div className="p-3 rounded-lg bg-purple-50/60 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-900/60">
            <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider block">
              Updated / Batch
            </span>
            <div className="text-xl sm:text-2xl font-black text-purple-950 dark:text-purple-200 font-mono tabular-nums mt-0.5">
              {stats.updateCount}
            </div>
            <span className="text-[10px] text-purple-700 dark:text-purple-400 font-medium">Maintenance edits</span>
          </div>

          <div className="p-3 rounded-lg bg-rose-50/60 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60">
            <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider block">
              Deleted / Removed
            </span>
            <div className="text-xl sm:text-2xl font-black text-rose-950 dark:text-rose-200 font-mono tabular-nums mt-0.5">
              {stats.deleteCount}
            </div>
            <span className="text-[10px] text-rose-700 dark:text-rose-400 font-medium">Purged records</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          {/* Keyword Search */}
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="changelog-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isCombinedAllCompaniesMode
                  ? 'Search by company, title, details, user, or asset code...'
                  : 'Search changes by title, details, user, or asset code...'
              }
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Dropdowns */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* User Filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-semibold hidden lg:inline">User:</span>
              <select
                id="changelog-user-filter"
                value={selectedUserFilter}
                onChange={(e) => setSelectedUserFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
              >
                <option value="all">All Users ({combinedEntries.length})</option>
                {allowedUsers.map((u) => {
                  const count = userEntryCounts.get(u.toLowerCase()) || 0;
                  return (
                    <option key={u} value={u}>
                      {u} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Action Type Filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-semibold hidden lg:inline">Action:</span>
              <select
                id="changelog-action-filter"
                value={selectedActionFilter}
                onChange={(e) => setSelectedActionFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
              >
                <option value="all">All Actions</option>
                <option value="ppm_completed">PPM Completions ({stats.ppmCompletedCount})</option>
                <option value="create_clone">Created &amp; Cloned</option>
                <option value="update_batch">Updates &amp; Batch Edits</option>
                <option value="delete">Deleted Records</option>
                <option value="reset">Reverted / Reset</option>
                <option value="export">Exports</option>
              </select>
            </div>

            {/* Date Range Filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-semibold hidden lg:inline">Timeframe:</span>
              <select
                id="changelog-date-filter"
                value={selectedDateFilter}
                onChange={(e) => setSelectedDateFilter(e.target.value as any)}
                className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
              >
                <option value="all">All Time</option>
                <option value="today">Today Only</option>
                <option value="7days">Past 7 Days</option>
                <option value="30days">Past 30 Days</option>
              </select>
            </div>

            {(searchQuery || selectedUserFilter !== 'all' || selectedActionFilter !== 'all' || selectedDateFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedUserFilter('all');
                  setSelectedActionFilter('all');
                  setSelectedDateFilter('all');
                }}
                className="px-2 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 rounded-lg transition"
                title="Reset all filters"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
          <span>
            Showing <strong className="text-slate-900 dark:text-white font-mono">{filteredEntries.length}</strong> of{' '}
            <span className="font-mono">{combinedEntries.length}</span> recorded audit events
            {canSwitchCompanies && (
              <span className="ml-1.5 text-blue-700 dark:text-blue-400 font-semibold">
                ·{' '}
                {isCombinedAllCompaniesMode
                  ? `All ${companies.length} Companies`
                  : selectedCompanyRecord?.name || 'Active Company'}
              </span>
            )}
          </span>
          {currentUser && (
            <span className="hidden md:inline">
              Active Session: <strong className="text-blue-700 dark:text-blue-400 font-medium">{currentUser}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Main Tabular Change Log Stream */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
        {isLoadingScope ? (
          <div className="py-16 px-4 text-center space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {isCombinedAllCompaniesMode
                ? `Loading combined audit trail across ${companies.length} companies…`
                : `Loading audit trail for ${selectedCompanyRecord?.name || 'selected company'}…`}
            </p>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="py-16 px-4 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
              <History className="w-6 h-6 stroke-[1.5]" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              No matching change log records found
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {searchQuery || selectedUserFilter !== 'all' || selectedActionFilter !== 'all' || selectedDateFilter !== 'all'
                ? 'Try broadening your search query or adjusting your user and action filters.'
                : 'No changes have been recorded in this scope yet. As equipment, PPM schedules, and contractors are updated, records will appear here in real time.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4 whitespace-nowrap">Date &amp; Time</th>
                  {isCombinedAllCompaniesMode && (
                    <th className="py-3 px-4 whitespace-nowrap">Company</th>
                  )}
                  <th className="py-3 px-4 whitespace-nowrap">User Attribution</th>
                  <th className="py-3 px-4 whitespace-nowrap">Action</th>
                  <th className="py-3 px-4 whitespace-nowrap">Asset Code</th>
                  <th className="py-3 px-4">Modification Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredEntries.map((entry) => {
                  const badge = getActionBadge(entry);
                  const { dateStr, timeStr } = formatChangeLogDateTime(entry);
                  const userAttr = parseUserAttribution(entry.userName);
                  const userInitials = getUserInitials(userAttr.name);

                  return (
                    <tr
                      key={`${entry.companyId || 'local'}-${entry.id}`}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Date & Time */}
                      <td className="py-3 px-4 whitespace-nowrap text-slate-700 dark:text-slate-300 font-mono text-[11px] tabular-nums align-top">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                            <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                            <span>{dateStr}</span>
                          </div>
                          {timeStr && (
                            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-[10px]">
                              <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{timeStr}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Company Badge (Combined All Companies Mode) */}
                      {isCombinedAllCompaniesMode && (
                        <td className="py-3 px-4 whitespace-nowrap align-top">
                          {entry.companyId ? (
                            <button
                              type="button"
                              onClick={() => handleChangeScope(entry.companyId!)}
                              className="text-left group cursor-pointer"
                              title={`Filter Change Log to ${entry.companyName || entry.companyId}`}
                            >
                              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                                {entry.companyName || entry.companyId}
                              </div>
                              {entry.companyCode && (
                                <span className="inline-block mt-0.5 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                  {entry.companyCode}
                                </span>
                              )}
                            </button>
                          ) : (
                            <span className="text-slate-400 text-[11px]">&mdash;</span>
                          )}
                        </td>
                      )}

                      {/* User Attribution */}
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold text-[10px] flex items-center justify-center shrink-0 border border-blue-200 dark:border-blue-900">
                            {userInitials}
                          </div>
                          <div className="leading-tight">
                            <div className="text-slate-900 dark:text-slate-100 font-bold text-xs">
                              {userAttr.name}
                            </div>
                            {userAttr.role && (
                              <span
                                className={`inline-block mt-0.5 text-[10px] font-semibold ${
                                  userAttr.role.toLowerCase() === 'admin'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-blue-700 dark:text-blue-300'
                                }`}
                              >
                                {userAttr.role}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${badge.color}`}>
                          {badge.isPpm && (
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                          <span>{badge.label}</span>
                        </span>
                      </td>

                      {/* Asset Code */}
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        {entry.assetCode ? (
                          onViewAsset && isViewingActiveSingleCompany ? (
                            <button
                              type="button"
                              onClick={() => onViewAsset(entry.assetCode!)}
                              className="font-mono font-bold text-xs text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                              title={`View ${entry.assetCode} in Asset Register`}
                            >
                              {entry.assetCode}
                            </button>
                          ) : (
                            <span className="font-mono font-bold text-xs text-slate-700 dark:text-slate-300">
                              {entry.assetCode}
                            </span>
                          )
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600 text-[11px]">&mdash;</span>
                        )}
                      </td>

                      {/* Modification Details */}
                      <td className="py-3 px-4 align-top">
                        <div className="space-y-0.5 max-w-3xl">
                          <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                            {entry.title}
                          </div>
                          {entry.details && (
                            <div className="text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed">
                              {entry.details}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Clear Log Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full overflow-hidden shadow-2xl">
            <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono font-semibold text-rose-400">
                    AUDIT LOG RESET
                  </div>
                  <h3 className="font-bold text-base text-white tracking-tight leading-snug">
                    Clear Session Change Log?
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                aria-label="Close"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                This will remove all <strong className="text-slate-900 dark:text-slate-200">{sessionChanges.length}</strong> recorded audit change events from both the shared cloud change log and your local session cache. Asset data, PPM frequencies, and contractor records will not be altered.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(false)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="btn-confirm-clear-changelog"
                  onClick={() => {
                    setShowClearConfirm(false);
                    if (onClearLog) onClearLog();
                  }}
                  className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition shadow-xs cursor-pointer"
                >
                  Clear Log History
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
};
