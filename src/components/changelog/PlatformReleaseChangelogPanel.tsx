import React, { useMemo, useState } from 'react';
import {
  GitCommit,
  Search,
  FileSpreadsheet,
  FileText,
  Sparkles,
  ShieldCheck,
  Wrench,
  Layers,
  CheckCircle2,
  Calendar,
  X,
  GitPullRequest,
  Lock,
} from 'lucide-react';
import type { AppChangeLogEntry } from '../../types';
import { APP_CHANGELOG } from '../../data/appChanges';
import {
  extractReleasePhases,
  filterPlatformReleaseEntries,
  formatReleaseChangelogCsv,
  formatReleaseChangelogTxt,
  type ReleaseTypeFilter,
} from '../../utils/releaseChangelogHelpers';

interface PlatformReleaseChangelogPanelProps {
  entries?: AppChangeLogEntry[];
  isSuperAdmin?: boolean;
}

function getTypeStyle(type: AppChangeLogEntry['type']): {
  label: string;
  badgeClass: string;
  Icon: React.FC<{ className?: string }>;
} {
  switch (type) {
    case 'compliance':
      return {
        label: 'Compliance & Security',
        badgeClass:
          'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        Icon: ShieldCheck,
      };
    case 'feature':
      return {
        label: 'New Feature',
        badgeClass:
          'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800',
        Icon: Sparkles,
      };
    case 'fix':
      return {
        label: 'Fix & Hardening',
        badgeClass:
          'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        Icon: Wrench,
      };
    default:
      return {
        label: 'Enhancement',
        badgeClass:
          'bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        Icon: Layers,
      };
  }
}

export const PlatformReleaseChangelogPanel: React.FC<PlatformReleaseChangelogPanelProps> = ({
  entries = APP_CHANGELOG,
  isSuperAdmin = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<ReleaseTypeFilter>('all');
  const [phaseFilter, setPhaseFilter] = useState<string>('all');

  const phases = useMemo(() => extractReleasePhases(entries), [entries]);

  const filtered = useMemo(
    () =>
      filterPlatformReleaseEntries(entries, {
        searchQuery,
        typeFilter,
        phaseFilter,
      }),
    [entries, searchQuery, typeFilter, phaseFilter]
  );

  const stats = useMemo(() => {
    const autoCount = entries.filter((e) => e.source === 'git_auto').length;
    const featureCount = entries.filter((e) => e.type === 'feature').length;
    const complianceCount = entries.filter((e) => e.type === 'compliance').length;
    const latest = entries[0] || null;
    return {
      total: entries.length,
      autoCount,
      featureCount,
      complianceCount,
      latestVersion: latest?.version || '—',
      latestDate: latest?.date || '—',
    };
  }, [entries]);

  const handleDownloadCsv = () => {
    const csv = formatReleaseChangelogCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `estates-cafm-software-releases-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTxt = () => {
    const txt = formatReleaseChangelogTxt(filtered);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `estates-cafm-software-releases-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isSuperAdmin) {
    return null;
  }

  return (
    <div className="space-y-5">
      {/* Header & Automation Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-slate-900 text-white">
                <Lock className="w-3 h-3" />
                <span>Super User Only</span>
              </span>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                Auto-Synced from Git History (Phase 1 Onwards)
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <GitCommit className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>Estates CAFM Software Release Change Log</span>
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
              Complete engineering history of every feature, compliance upgrade, billing milestone, and fix shipped from Phase 1 onwards. Any future code changes merged to <code className="font-mono text-[11px] px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">main</code> are automatically captured here on every build. Tenant users never see this internal log.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export TXT</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Releases Since Phase 1
            </span>
            <div className="text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {stats.total}
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              Latest: {stats.latestVersion} ({stats.latestDate})
            </span>
          </div>

          <div className="p-3 rounded-lg bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 block">
              Major Features
            </span>
            <div className="text-xl font-black font-mono tabular-nums text-blue-950 dark:text-blue-200 mt-0.5">
              {stats.featureCount}
            </div>
            <span className="text-[10px] text-blue-700 dark:text-blue-400">
              Product modules &amp; billing
            </span>
          </div>

          <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">
              Compliance &amp; Security
            </span>
            <div className="text-xl font-black font-mono tabular-nums text-emerald-950 dark:text-emerald-200 mt-0.5">
              {stats.complianceCount}
            </div>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-400">
              Vault, SFG20 &amp; rules
            </span>
          </div>

          <div className="p-3 rounded-lg bg-purple-50/60 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-900/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300 block">
              Auto-Captured Commits
            </span>
            <div className="text-xl font-black font-mono tabular-nums text-purple-950 dark:text-purple-200 mt-0.5">
              {stats.autoCount}
            </div>
            <span className="text-[10px] text-purple-700 dark:text-purple-400">
              Added automatically on build
            </span>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search releases by phase, PR #, commit SHA, or feature..."
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 text-slate-900 dark:text-slate-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={phaseFilter}
              onChange={(e) => setPhaseFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">All Phases ({entries.length})</option>
              {phases.map((phase) => (
                <option key={phase} value={phase}>
                  {phase}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as ReleaseTypeFilter)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">All Categories</option>
              <option value="feature">New Features</option>
              <option value="compliance">Compliance &amp; Security</option>
              <option value="enhancement">Enhancements</option>
              <option value="fix">Fixes &amp; Hardening</option>
            </select>

            {(searchQuery || typeFilter !== 'all' || phaseFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTypeFilter('all');
                  setPhaseFilter('all');
                }}
                className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
          Showing <strong className="font-mono text-slate-900 dark:text-white">{filtered.length}</strong> of{' '}
          <span className="font-mono">{entries.length}</span> software releases (newest first)
        </div>
      </div>

      {/* Release Cards Timeline */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-12 px-4 text-center space-y-2">
          <GitCommit className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
            No matching software releases found
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Adjust your search term, phase filter, or category filter to view all Phase 1+ updates.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((release) => {
            const style = getTypeStyle(release.type);
            const TypeIcon = style.Icon;
            return (
              <article
                key={`${release.commitHash || release.version}-${release.title}`}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-slate-900 text-white">
                        {release.version}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border ${style.badgeClass}`}
                      >
                        <TypeIcon className="w-3 h-3 shrink-0" />
                        <span>{release.badge}</span>
                      </span>
                      {release.prNumber && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          <GitPullRequest className="w-3 h-3 text-slate-500" />
                          <span>PR #{release.prNumber}</span>
                        </span>
                      )}
                      {release.commitHash && (
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                          {release.commitHash}
                        </span>
                      )}
                      {release.source === 'git_auto' && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                          Auto-Captured
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight">
                      {release.title}
                    </h4>
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                    <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>{release.date}</span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {release.summary}
                </p>

                {release.keyChanges.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {release.keyChanges.map((group) => (
                      <div
                        key={group.category}
                        className="p-3 rounded-lg bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-1.5"
                      >
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          {group.category}
                        </div>
                        <ul className="space-y-1">
                          {group.items.map((item, idx) => (
                            <li
                              key={`${group.category}-${idx}`}
                              className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
