import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Building2,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  FileText,
  PhoneCall,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import {
  AssetItem,
  CalloutRecord,
  ContractorSupplier,
  PersonalJob,
  SummaryStats,
} from '../../types';
import { buildRolling12MonthPpmSchedule } from '../../utils/monthlyPpmSchedule';
import { formatDateUk } from '../ppm/ppmScheduleTypes';

export type WorkspaceViewId =
  | 'home'
  | 'table'
  | 'ppm-schedule'
  | 'risk-intelligence'
  | 'contractors'
  | 'callouts'
  | 'my-jobs'
  | 'changelog'
  | 'users'
  | 'companies';

interface HomeOverviewViewProps {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  personalJobs: PersonalJob[];
  stats: SummaryStats;
  activeCompanyName: string;
  userDisplayName: string;
  onNavigateView: (view: WorkspaceViewId) => void;
  onFilterOverdueInRegister: () => void;
  onFilterBuildingInRegister: (building: string) => void;
  onOpenNewAsset: () => void;
  onOpenNewCallout: () => void;
  onOpenNewPersonalJob: () => void;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onCompletePpmAsset: (asset: AssetItem) => void;
  onOpenCalloutDetail: (callout: CalloutRecord) => void;
  onOpenEmergencyDirectory: () => void;
  onExportPdf: () => void;
  onOpenFrameworkGuide: () => void;
  onOpenUserGuide: () => void;
}

type AttentionTab = 'overdue' | 'due_month' | 'callouts';

function isOverdueDate(iso?: string): boolean {
  if (!iso || iso === 'Unscheduled') return false;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  parsed.setHours(0, 0, 0, 0);
  return parsed < today;
}

export const HomeOverviewView: React.FC<HomeOverviewViewProps> = React.memo(({
  assets,
  contractors,
  callouts,
  personalJobs,
  stats,
  activeCompanyName,
  userDisplayName,
  onNavigateView,
  onFilterOverdueInRegister,
  onFilterBuildingInRegister,
  onOpenNewAsset,
  onOpenNewCallout,
  onOpenNewPersonalJob,
  onOpenAssetPassport,
  onCompletePpmAsset,
  onOpenCalloutDetail,
  onOpenEmergencyDirectory,
  onExportPdf,
  onOpenFrameworkGuide,
  onOpenUserGuide,
}) => {
  const [attentionTab, setAttentionTab] = useState<AttentionTab>('overdue');

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  const physicalAssets = useMemo(
    () => assets.filter((a) => !a.isVirtualParent),
    [assets]
  );

  // Overdue items prioritized by Statutory first, then BSRIA Risk 5 -> 1, then oldest due date
  const overdueItems = useMemo(() => {
    return physicalAssets
      .filter((a) => isOverdueDate(a.nextDueDate))
      .sort((a, b) => {
        const aStat = a.sfg20Tier === 'Statutory' ? 0 : a.sfg20Tier === 'Mandatory' ? 1 : 2;
        const bStat = b.sfg20Tier === 'Statutory' ? 0 : b.sfg20Tier === 'Mandatory' ? 1 : 2;
        if (aStat !== bStat) return aStat - bStat;
        if ((b.bsriaRisk || 0) !== (a.bsriaRisk || 0)) {
          return (b.bsriaRisk || 0) - (a.bsriaRisk || 0);
        }
        return (a.nextDueDate || '').localeCompare(b.nextDueDate || '');
      });
  }, [physicalAssets]);

  const statutoryStats = useMemo(() => {
    const statutory = physicalAssets.filter((a) => a.sfg20Tier === 'Statutory');
    const overdueStatutory = statutory.filter((a) => isOverdueDate(a.nextDueDate)).length;
    const compliant = Math.max(0, statutory.length - overdueStatutory);
    const rate = statutory.length > 0 ? Math.round((compliant / statutory.length) * 1000) / 10 : 100;
    return {
      total: statutory.length,
      compliant,
      overdue: overdueStatutory,
      rate,
    };
  }, [physicalAssets]);

  // Current month PPM servicing groups
  const currentMonthBucket = useMemo(() => {
    const schedule = buildRolling12MonthPpmSchedule(assets, contractors);
    return schedule[0] || null;
  }, [assets, contractors]);

  // Active reactive callouts
  const openCallouts = useMemo(() => {
    const priorityRank: Record<string, number> = {
      Emergency: 0,
      Urgent: 1,
      Routine: 2,
      Low: 3,
    };
    return callouts
      .filter((c) => c.status !== 'Closed')
      .sort((a, b) => {
        const pa = priorityRank[a.priority] ?? 9;
        const pb = priorityRank[b.priority] ?? 9;
        if (pa !== pb) return pa - pb;
        return (b.reportedAt || '').localeCompare(a.reportedAt || '');
      });
  }, [callouts]);

  const urgentCalloutsCount = useMemo(
    () => openCallouts.filter((c) => c.priority === 'Emergency' || c.priority === 'Urgent').length,
    [openCallouts]
  );

  // Active private personal jobs
  const activePersonalJobs = useMemo(() => {
    const stageRank: Record<string, number> = {
      Ongoing: 0,
      Started: 1,
      Aware: 2,
      Completed: 3,
    };
    return personalJobs
      .filter((j) => j.stage !== 'Completed')
      .sort((a, b) => (stageRank[a.stage] ?? 9) - (stageRank[b.stage] ?? 9));
  }, [personalJobs]);

  // Building health overview (top 6 buildings by asset count)
  const buildingHealth = useMemo(() => {
    const map = new Map<string, { building: string; total: number; overdue: number; critical: number }>();
    for (const asset of physicalAssets) {
      const b = asset.building?.trim() || 'General Campus';
      const entry = map.get(b) || { building: b, total: 0, overdue: 0, critical: 0 };
      entry.total += 1;
      if (isOverdueDate(asset.nextDueDate)) entry.overdue += 1;
      if ((asset.bsriaRisk || 0) >= 4) entry.critical += 1;
      map.set(b, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => {
        if (b.overdue !== a.overdue) return b.overdue - a.overdue;
        return b.total - a.total;
      })
      .slice(0, 6);
  }, [physicalAssets]);

  // Top emergency contractors with 24/7 phone lines
  const emergencyContractors = useMemo(() => {
    return contractors
      .filter((c) => c.status !== 'Archived' && (c.emergencyPhone || c.officePhone))
      .slice(0, 4);
  }, [contractors]);

  const firstName = useMemo(() => {
    const trimmed = (userDisplayName || '').trim();
    if (!trimmed) return 'Estates Team';
    return trimmed.split(/\s+/)[0];
  }, [userDisplayName]);

  return (
    <div id="home-overview-view" className="space-y-6 animate-fadeIn">
      {/* Executive Single-Vantage Banner (Deep Navy + Coral-Orange Primary Action) */}
      <section className="rounded-xl bg-[#0F172A] dark:bg-slate-900 border border-slate-800 px-5 sm:px-7 py-5 sm:py-6 text-white">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
              <span className="font-semibold text-slate-200">{activeCompanyName}</span>
              <span aria-hidden="true">·</span>
              <span>{todayFormatted}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {physicalAssets.length} active plant assets
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
              Welcome back, {firstName}. Everything requiring action today.
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Your single vantage point across statutory compliance, upcoming servicing company visits, reactive callouts, and personal tasks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              id="home-new-asset-btn"
              type="button"
              onClick={onOpenNewAsset}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>New Asset</span>
            </button>
            <button
              id="home-log-callout-btn"
              type="button"
              onClick={onOpenNewCallout}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4 text-rose-400" />
              <span>Log Callout</span>
            </button>
            <button
              id="home-emergency-dir-btn"
              type="button"
              onClick={onOpenEmergencyDirectory}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-medium text-slate-300 hover:text-white bg-transparent hover:bg-slate-800/80 border border-slate-700/80 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>24/7 Emergency</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column Clickable Compliance & Operations KPI Strip */}
      <section aria-label="Key estate metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateView('risk-intelligence')}
          className="group text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Statutory Compliance</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span
              className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${
                statutoryStats.rate >= 95
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : statutoryStats.rate >= 85
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {statutoryStats.rate.toFixed(1)}%
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">
              {statutoryStats.compliant} / {statutoryStats.total} statutory on time
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={onFilterOverdueInRegister}
          className="group text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Overdue PPMs</span>
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                overdueItems.length > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span
              className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${
                overdueItems.length > 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {overdueItems.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {overdueItems.length === 0 ? 'All clear' : 'requiring sign-off'}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">
              {statutoryStats.overdue} statutory · {stats.due30Days} due ≤30d
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateView('callouts')}
          className="group text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Active Callouts</span>
            <PhoneCall
              className={`w-4 h-4 shrink-0 ${
                openCallouts.length > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {openCallouts.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              open reactive logs
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">
              {urgentCalloutsCount} emergency / urgent
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateView('my-jobs')}
          className="group text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>My Open Jobs</span>
            <ClipboardList className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {activePersonalJobs.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              on private board
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">
              {activePersonalJobs.filter((j) => j.stage === 'Ongoing').length} ongoing ·{' '}
              {activePersonalJobs.filter((j) => j.stage === 'Aware' || j.stage === 'Started').length} queued
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
          </div>
        </button>
      </section>

      {/* Main 2-Column Operational Workspace Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (8 cols): Needs Attention Today + Building Compliance Health */}
        <div className="xl:col-span-8 space-y-6">
          {/* Unified Action Queue */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Needs Attention Today
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Direct actions across overdue compliance, this month&apos;s servicing companies, and open callouts.
                </p>
              </div>

              {/* Clean Segmented Filter Tabs */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAttentionTab('overdue')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    attentionTab === 'overdue'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Overdue ({overdueItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAttentionTab('due_month')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    attentionTab === 'due_month'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Due {currentMonthBucket?.shortLabel || 'This Month'} ({currentMonthBucket?.taskCount || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setAttentionTab('callouts')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    attentionTab === 'callouts'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Callouts ({openCallouts.length})
                </button>
              </div>
            </div>

            {/* Tab 1: Overdue Assets */}
            {attentionTab === 'overdue' && (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {overdueItems.length === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      No overdue maintenance tasks
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Every statutory and operational asset is within its scheduled compliance date.
                    </p>
                  </div>
                ) : (
                  <>
                    {overdueItems.slice(0, 7).map((asset) => (
                      <div
                        key={asset.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <button
                              type="button"
                              onClick={() => onOpenAssetPassport(asset)}
                              className="font-mono text-xs font-bold text-slate-900 dark:text-white hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
                            >
                              {asset.assetCode}
                            </button>
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {asset.description}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span
                              className={`font-semibold ${
                                asset.sfg20Tier === 'Statutory'
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : asset.sfg20Tier === 'Mandatory'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {asset.sfg20Tier}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{asset.building || 'General Campus'}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              BSRIA {asset.bsriaRisk}/5
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{asset.assignedContractor || 'Unassigned'}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className="text-xs font-mono font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                              Due {formatDateUk(asset.nextDueDate)}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {asset.ppmFrequency || 'Scheduled'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onCompletePpmAsset(asset)}
                            className="px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Sign Off
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        Showing {Math.min(7, overdueItems.length)} of {overdueItems.length} overdue items
                      </span>
                      <button
                        type="button"
                        onClick={onFilterOverdueInRegister}
                        className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
                      >
                        <span>View all overdue in Register</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab 2: Servicing Companies Due This Month */}
            {attentionTab === 'due_month' && (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {!currentMonthBucket || currentMonthBucket.groups.length === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <CalendarRange className="w-7 h-7 text-slate-400 mx-auto" />
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      No PPM visits scheduled for {currentMonthBucket?.label || 'this month'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigateView('ppm-schedule')}
                      className="text-xs font-semibold text-[#EA580C] hover:underline cursor-pointer"
                    >
                      Inspect rolling 12-month schedule
                    </button>
                  </div>
                ) : (
                  <>
                    {currentMonthBucket.groups.slice(0, 6).map((group) => (
                      <div
                        key={group.key}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {group.companyName}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                              {group.entries.length} task{group.entries.length === 1 ? '' : 's'}
                            </span>
                            {group.statutoryCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-rose-700 dark:text-rose-400 font-semibold font-mono tabular-nums">
                                  {group.statutoryCount} statutory
                                </span>
                              </>
                            )}
                            {group.overdueCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-rose-700 dark:text-rose-400 font-mono tabular-nums">
                                  {group.overdueCount} overdue
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{group.kind.replace('_', ' ')}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onNavigateView('ppm-schedule')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <span>Manage in PPM Schedule</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        {currentMonthBucket.groups.length} servicing groups scheduled in {currentMonthBucket.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigateView('ppm-schedule')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
                      >
                        <span>Open Calendar &amp; 12-Month Matrix</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab 3: Open Reactive Callouts */}
            {attentionTab === 'callouts' && (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {openCallouts.length === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Zero open reactive callouts
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      All logged breakdowns have been resolved and closed.
                    </p>
                  </div>
                ) : (
                  <>
                    {openCallouts.slice(0, 6).map((callout) => (
                      <button
                        key={callout.id}
                        type="button"
                        onClick={() => onOpenCalloutDetail(callout)}
                        className="w-full text-left px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                              {callout.referenceNumber}
                            </span>
                            <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {callout.issueTitle}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span
                              className={`font-semibold ${
                                callout.priority === 'Emergency'
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : callout.priority === 'Urgent'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {callout.priority}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{callout.building || 'General Campus'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{callout.contractorName || 'In-House Estates'}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {callout.status}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </div>
                      </button>
                    ))}
                    <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        {openCallouts.length} active callout{openCallouts.length === 1 ? '' : 's'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigateView('callouts')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
                      >
                        <span>Open Callouts Log</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {/* Campus Building Compliance Overview */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Campus Compliance by Building
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Click any building to filter its plant register immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateView('risk-intelligence')}
                className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                Full Risk Heatmap &rarr;
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {buildingHealth.map((row) => {
                const pct =
                  row.total > 0
                    ? Math.round(((row.total - row.overdue) / row.total) * 100)
                    : 100;
                return (
                  <button
                    key={row.building}
                    type="button"
                    onClick={() => onFilterBuildingInRegister(row.building)}
                    className="w-full text-left px-5 py-3 flex items-center gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="w-40 sm:w-52 min-w-0 shrink-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{row.building}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5 pl-5">
                        {row.total} assets · {row.overdue} overdue
                      </div>
                    </div>

                    <div className="flex-1 min-w-[80px]">
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pct >= 95
                              ? 'bg-emerald-600 dark:bg-emerald-500'
                              : pct >= 85
                              ? 'bg-amber-500'
                              : 'bg-rose-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="w-12 text-right font-mono text-xs font-bold tabular-nums text-slate-800 dark:text-slate-200 shrink-0">
                      {pct}%
                    </div>
                  </button>
                );
              })}
              {buildingHealth.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No building records available yet.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (4 cols): My Jobs Snapshot + 24/7 Emergency Contacts + Quick Shortcuts */}
        <div className="xl:col-span-4 space-y-6">
          {/* My Jobs Private Board Preview */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  My Jobs Snapshot
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Private to your signed-in account
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenNewPersonalJob}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {activePersonalJobs.length === 0 ? (
                <div className="p-5 text-center space-y-2">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Your private board is clear
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Track personal snagging, quotes, or plant-room checks here without cluttering the shared log.
                  </p>
                </div>
              ) : (
                activePersonalJobs.slice(0, 4).map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => onNavigateView('my-jobs')}
                    className="w-full text-left px-5 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer space-y-1"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-1">
                      {job.title}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {job.stage}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{job.priority}</span>
                      {job.dueDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatDateUk(job.dueDate)}</span>
                        </>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onNavigateView('my-jobs')}
                className="w-full flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
              >
                <span>Open 4-Column Kanban Board</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>

          {/* 24/7 Emergency Escalation Contacts */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  24/7 Servicing Contacts
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Direct out-of-hours escalation lines
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenEmergencyDirectory}
                className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                All Contacts &rarr;
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {emergencyContractors.map((vendor) => (
                <div
                  key={vendor.id}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {vendor.companyName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {vendor.tradeCategory || 'Specialist Contractor'}
                    </div>
                  </div>
                  <a
                    href={`tel:${(vendor.emergencyPhone || vendor.officePhone || '').replace(/\s+/g, '')}`}
                    className="font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors whitespace-nowrap shrink-0"
                  >
                    {vendor.emergencyPhone || vendor.officePhone}
                  </a>
                </div>
              ))}
              {emergencyContractors.length === 0 && (
                <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                  Add contractors under More &rarr; Contractors to display 24/7 hotlines here.
                </div>
              )}
            </div>
          </section>

          {/* Direct Workspace Shortcuts */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
              Rapid Workspace Shortcuts
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onNavigateView('ppm-schedule')}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <CalendarRange className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  PPM Calendar
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateView('risk-intelligence')}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <Activity className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  Risk Heatmap
                </span>
              </button>

              <button
                type="button"
                onClick={onExportPdf}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  PDF Audit Pack
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateView('contractors')}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  Contractors
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenFrameworkGuide}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  Standards
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenUserGuide}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  SOP Guide
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
});

HomeOverviewView.displayName = 'HomeOverviewView';
