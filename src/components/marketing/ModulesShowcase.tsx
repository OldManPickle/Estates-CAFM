import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  ClipboardCheck,
  CalendarClock,
  ShieldCheck,
  Users,
  PhoneCall,
  KanbanSquare,
  LayoutDashboard,
  History,
  Wrench,
} from 'lucide-react';
import { GoodenoughDemoBundle } from '../../data/liveDemoData';
import { buildMaintenanceAuditSummaries } from '../../utils/maintenanceAuditTrail';

type DemoTargetView =
  | 'home'
  | 'table'
  | 'ppm-schedule'
  | 'risk-intelligence'
  | 'contractors'
  | 'reactive'
  | 'callouts'
  | 'audit-trail'
  | 'my-jobs'
  | 'changelog';

interface ModulesShowcaseProps {
  demoBundle: GoodenoughDemoBundle;
  onLaunchDemoAtView: (view: DemoTargetView) => void;
}

interface ModuleSpec {
  id: DemoTargetView;
  number: string;
  shortLabel: string;
  title: string;
  summary: string;
  whyEasier: string;
  capabilities: string[];
  ctaLabel: string;
  icon: React.FC<{ className?: string }>;
}

const MODULE_SPECS: ModuleSpec[] = [
  {
    id: 'home',
    number: '01',
    shortLabel: 'Home Overview',
    title: '01. Single-Vantage Home Overview & Daily Triage',
    summary:
      'Start every shift with one calm command view uniting statutory compliance health, overdue PPMs, active reactive callouts, campus building progress, and your personal task snapshot.',
    whyEasier:
      'Instead of clicking through five modules every morning, sign off overdue plant, inspect open breakdowns, or call a 24/7 contractor straight from Home.',
    capabilities: [
      'Compact 5-tab top bar with customizable More menu and unified + Create quick actions',
      'Tabbed “Needs Attention Today” queue with 1-click PPM sign-off and slide-over Asset Passport access',
      'Building-by-building compliance bars that jump straight into filtered register rows',
      'Always-ready 24/7 servicing contacts and rapid shortcuts for Audit Trail, PDF packs, and SOP guides',
    ],
    ctaLabel: 'Open Home Overview in Live Demo',
    icon: LayoutDashboard,
  },
  {
    id: 'table',
    number: '02',
    shortLabel: 'Asset Register',
    title: '02. Asset Register, Slide-Over Passports & Bulk Tools',
    summary:
      'Replace fragile spreadsheets with one searchable, multi-building plant register carrying SFG20 compliance tiers, BSRIA risk scores, manufacturer data, and full maintenance history.',
    whyEasier:
      'Filter across 6 dimensions in one bar, inspect or edit any asset inside a consistent right-hand slide-over sidebar without losing your table view, and batch-edit or clone equipment in seconds.',
    capabilities: [
      'Instant multi-facet filtering by building, system, SFG20 tier, BSRIA risk, contractor, or overdue status',
      'Universal right-hand slide-over Asset Passports with expand-to-full-width toggle and printable A4 QR stickers',
      'Inline Done PPM and Log Callout row shortcuts plus bulk edit, clone, and smart spreadsheet import',
      'Consistent side-panel inspection across Assets, Contractors, PPMs, Reactives, and Callouts',
    ],
    ctaLabel: 'Open Asset Register in Live Demo',
    icon: ClipboardList,
  },
  {
    id: 'ppm-schedule',
    number: '03',
    shortLabel: 'PPM Schedule',
    title: '03. Visual 3-View Monthly PPM Schedule & Batch Sign-Off',
    summary:
      'Manage your rolling 12-month planned maintenance workload through a stacked compliance bar chart, quick triage tabs, and switchable Contractor Board, Calendar Grid, and 12-Month Matrix views.',
    whyEasier:
      'Triage Overdue, Statutory, and Unassigned visits in one click, inspect exact due dates on a calendar grid, and sign off entire contractor visits with automatic due-date roll-forward.',
    capabilities: [
      'Interactive 12-month stacked bar chart visualizing Statutory, Mandatory, and Overdue workload',
      'Switch seamlessly between Contractor Board, Monthly Calendar Grid, and 12-Month Matrix',
      'Quick triage tabs for Overdue, Statutory, and Unassigned plant plus pre-filled contractor emails',
      'Individual, contractor-group, or full-month sign-off that rolls Next Due Dates forward automatically',
    ],
    ctaLabel: 'Open PPM Schedule in Live Demo',
    icon: CalendarClock,
  },
  {
    id: 'risk-intelligence',
    number: '04',
    shortLabel: 'Risk & Compliance',
    title: '04. Compliance & BSRIA Risk Intelligence',
    summary:
      'Spot statutory exposure, overdue clusters, and quarterly completion trends before insurance audits, fire inspections, or estates committee reviews arrive.',
    whyEasier:
      'Every KPI card and risk heatmap cell is interactive—click a building or risk tier to jump directly to the exact matching assets in the register instead of hunting manually.',
    capabilities: [
      'Interactive SFG20 KPI breakdowns (Statutory, Mandatory, Overdue, Due ≤30 Days) linked to table filters',
      'Historical quarterly completion trend comparing current performance against the previous four quarters',
      'Clickable BSRIA Risk × Building heatmap exposing Critical and High risk plant zones immediately',
      'Automatic overdue priority banners and one-click board-ready compliance PDF reports',
    ],
    ctaLabel: 'Open Risk & Compliance in Live Demo',
    icon: ShieldCheck,
  },
  {
    id: 'contractors',
    number: '05',
    shortLabel: 'Contractors',
    title: '05. Contractors Directory, Asset Linking & 24/7 Dispatch',
    summary:
      'Keep every approved specialist supplier, SLA response level, insurance expiry, contract renewal date, and assigned plant portfolio connected in one directory.',
    whyEasier:
      'No more hunting through Outlook or PDFs during a plant failure. Filter the built-in 24/7 Emergency Directory by trade and see every asset a contractor maintains from their passport.',
    capabilities: [
      'Full supplier profiles with trades, SFG20 disciplines, SLA levels, insurance, and contract dates',
      'Live linked-asset counts and Contractor Passports showing every assigned plant item',
      'Bulk-complete due PPMs for a contractor’s assigned portfolio straight from their profile',
      'Dedicated 24/7 Emergency Escalation Directory filtered by trade for immediate out-of-hours dispatch',
    ],
    ctaLabel: 'Open Contractors Directory in Live Demo',
    icon: Users,
  },
  {
    id: 'reactive',
    number: '06',
    shortLabel: 'Reactive & QR',
    title: '06. Reactive Breakdowns, Pop-Out Reporting & Engineer Mobile',
    summary:
      'Give every company a branded QR code and standalone pop-out breakdown page where customers and staff pick Type of Breakdown and Priority—feeding straight into a Reported → Ongoing → Completed dispatch board.',
    whyEasier:
      'Customers and staff log faults in seconds with zero login, managers assign jobs to themselves or any engineer, and engineers run live work timers, pause reasons, and timestamped notes from their phone.',
    capabilities: [
      'Customer & Staff Pop-Out Breakdown Page & printable company QR posters with Type of Breakdown and P1/P2/P3 Priority',
      'Live 3-stage Reported → Ongoing → Completed dispatch board plus filterable table view',
      'Manager assignment (assign to self or any company engineer) alongside 1-tap engineer self-claim',
      'Installable Engineer Mobile App (Company Code + PIN) with live work stopwatch, pause reasons, and completion notes',
    ],
    ctaLabel: 'Open Reactive & Breakdowns in Live Demo',
    icon: Wrench,
  },
  {
    id: 'callouts',
    number: '07',
    shortLabel: 'Callouts',
    title: '07. Contractor Callouts & Asset Maintenance History',
    summary:
      'Log Emergency, Urgent, and Routine specialist contractor callouts tied directly to buildings, physical assets, and responding suppliers—from first call through verified sign-off.',
    whyEasier:
      'Shift engineers see attendance timestamps, parts-on-order status, temporary mitigations, and monthly breakdown patterns in one place so defects never fall through handover gaps.',
    capabilities: [
      'Fast contractor callout logging linked directly to buildings, physical plant assets, contractors, and job refs',
      'Live open vs resolved monitoring, priority filters, and monthly callout trend charts',
      'Engineer attendance logs, parts tracking, and ongoing shift handover updates',
      'Complete ticket audit trail wired straight into each asset’s Maintenance History & Completion Log',
    ],
    ctaLabel: 'Open Contractor Callouts in Live Demo',
    icon: PhoneCall,
  },
  {
    id: 'audit-trail',
    number: '08',
    shortLabel: 'Audit Trail',
    title: '08. Maintenance & Callout Audit Trail (Problem Asset Radar)',
    summary:
      'Unite every PPM service log, Contractor Callout, and In-House Reactive Breakdown on one visual ledger that automatically ranks repeat-fault problem plant from 0 to 100.',
    whyEasier:
      'Spot failing boilers, lifts, or chillers in seconds via a stacked hotspot chart, flag assets for Watchlist or Replace Planned inline, inspect the full timeline in a slide-over sidebar, and export CSV evidence for CapEx reviews.',
    capabilities: [
      'Aggregates PPM logs, Contractor Callouts, and In-House Reactives into transparent 0–100 Problem Scores',
      'Interactive Top 10 Problem Assets stacked hotspot chart and clickable Building Fault Concentration panel',
      'Inline Watchlist, Under Review, and Replace Planned status flags with persistent manager notes',
      'Slide-over Audit Timeline sidebar with 1-click Callout escalation, Asset Passport link, and CSV export',
    ],
    ctaLabel: 'Open Maintenance Audit Trail in Live Demo',
    icon: ClipboardCheck,
  },
  {
    id: 'my-jobs',
    number: '09',
    shortLabel: 'My Jobs',
    title: '09. My Jobs 4-Stage Visual Kanban Board',
    summary:
      'Give every estates engineer and manager a calm, visual 4-stage Kanban board to create, run, and complete daily tasks without drowning in tables.',
    whyEasier:
      'Move tasks smoothly across Aware → Started → Ongoing → Completed with one-click stage controls, linked slide-over plant passports, and automatic completion timestamps.',
    capabilities: [
      'Clean 4-column workflow board (Aware, Started, Ongoing, Completed) built for daily execution',
      'Link tasks directly to JAM College buildings and plant assets for one-click passport inspection',
      'Create, edit, prioritize, and advance live demo job cards right inside the interactive tour',
      'Private per signed-in user in production while syncing automatically across desktop and mobile',
    ],
    ctaLabel: 'Try My Jobs Board in Live Tour',
    icon: KanbanSquare,
  },
  {
    id: 'changelog',
    number: '10',
    shortLabel: 'Governance & Logs',
    title: '10. Audit Change Log, Standards & Cloud Governance',
    summary:
      'Maintain complete statutory accountability with an immutable company-scoped Change Log, built-in SFG20 & BSRIA guides, team SOPs, and cloud backup snapshots.',
    whyEasier:
      'Every edit, PPM sign-off, audit flag, and callout dispatch is logged automatically with user attribution and timestamps—no manual audit spreadsheets required.',
    capabilities: [
      'Real-time timestamped Change Log capturing creations, edits, PPM completions, review flags, and exports',
      'Built-in SFG20 & BSRIA Risk Standards guide plus interactive Estates SOP user handbook',
      'Company-isolated workspaces with Admin, Manager, Engineer & Standard roles plus 6-digit staff PINs',
      'Point-in-time cloud backup snapshots with section-level or full-estate recovery',
    ],
    ctaLabel: 'Inspect Audit Log in Live Tour',
    icon: History,
  },
];

export const ModulesShowcase: React.FC<ModulesShowcaseProps> = ({
  demoBundle,
  onLaunchDemoAtView,
}) => {
  const [activeId, setActiveId] = useState<DemoTargetView>('home');
  const activeSpec = MODULE_SPECS.find((m) => m.id === activeId) || MODULE_SPECS[0];

  const stats = useMemo(() => {
    const physicalAssets = demoBundle.assets.filter((a) => !a.isVirtualParent);
    const statutoryCount = physicalAssets.filter((a) => a.sfg20Tier === 'Statutory').length;
    const mandatoryCount = physicalAssets.filter((a) => a.sfg20Tier === 'Mandatory').length;
    const criticalHighCount = physicalAssets.filter(
      (a) => a.bsriaRisk === 'Critical' || a.bsriaRisk === 'High'
    ).length;

    const todayStr = new Date().toISOString().split('T')[0];
    const overdueCount = physicalAssets.filter(
      (a) => a.nextDueDate && a.nextDueDate !== 'Unscheduled' && a.nextDueDate < todayStr
    ).length;
    const complianceRate =
      physicalAssets.length > 0
        ? Math.round(((physicalAssets.length - overdueCount) / physicalAssets.length) * 100)
        : 100;

    const buildings = Array.from(new Set(physicalAssets.map((a) => a.building).filter(Boolean)));
    const buildingSummary = buildings.slice(0, 3).map((b) => {
      const items = physicalAssets.filter((a) => a.building === b);
      const bOverdue = items.filter(
        (a) => a.nextDueDate && a.nextDueDate !== 'Unscheduled' && a.nextDueDate < todayStr
      ).length;
      const bHealth = items.length > 0 ? Math.round(((items.length - bOverdue) / items.length) * 100) : 100;
      return {
        name: b,
        total: items.length,
        critical: items.filter((a) => a.bsriaRisk === 'Critical').length,
        high: items.filter((a) => a.bsriaRisk === 'High').length,
        statutory: items.filter((a) => a.sfg20Tier === 'Statutory').length,
        health: bHealth,
      };
    });

    const openCallouts = demoBundle.callouts.filter((c) => c.status !== 'closed');
    const resolvedCallouts = demoBundle.callouts.filter((c) => c.status === 'closed');

    const contractorsPreview = demoBundle.contractors.slice(0, 4).map((c) => ({
      id: c.id,
      name: c.companyName,
      trade: c.tradeCategory,
      sla: c.slaLevel || 'Standard SLA',
      phone: c.emergencyPhone || c.officePhone || '24/7 Listed',
      linkedCount: physicalAssets.filter(
        (a) => (a.assignedTo || '').toLowerCase() === c.companyName.toLowerCase()
      ).length,
    }));

    const jobsByStage = {
      aware: demoBundle.personalJobs.filter((j) => j.stage === 'aware'),
      started: demoBundle.personalJobs.filter((j) => j.stage === 'started'),
      ongoing: demoBundle.personalJobs.filter((j) => j.stage === 'ongoing'),
      completed: demoBundle.personalJobs.filter((j) => j.stage === 'completed'),
    };

    const openJobsCount = demoBundle.personalJobs.filter((j) => j.stage !== 'completed').length;

    const contractorBucketsMap = new Map<string, number>();
    physicalAssets.forEach((a) => {
      const key = a.assignedTo || 'In-House Estates';
      contractorBucketsMap.set(key, (contractorBucketsMap.get(key) || 0) + 1);
    });
    const topPpmGroups = Array.from(contractorBucketsMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    const reactiveReported = demoBundle.reactiveJobs.filter((j) => j.status === 'reported');
    const reactiveOngoing = demoBundle.reactiveJobs.filter((j) => j.status === 'ongoing');
    const reactiveCompleted = demoBundle.reactiveJobs.filter((j) => j.status === 'completed');

    const auditSummaries = buildMaintenanceAuditSummaries({
      assets: demoBundle.assets,
      callouts: demoBundle.callouts,
      reactiveJobs: demoBundle.reactiveJobs,
      timeWindow: 'all',
    });
    const auditProblemAssetsCount = auditSummaries.filter((s) => s.problemScore >= 40).length;
    const auditTotalEvents = auditSummaries.reduce((sum, s) => sum + s.totalWorkCount, 0);
    const auditTopHotspots = auditSummaries.slice(0, 4);

    return {
      physicalAssets,
      statutoryCount,
      mandatoryCount,
      criticalHighCount,
      overdueCount,
      complianceRate,
      buildingSummary,
      openCallouts,
      resolvedCallouts,
      contractorsPreview,
      jobsByStage,
      openJobsCount,
      topPpmGroups,
      reactiveReported,
      reactiveOngoing,
      reactiveCompleted,
      auditSummariesCount: auditSummaries.length,
      auditProblemAssetsCount,
      auditTotalEvents,
      auditTopHotspots,
    };
  }, [demoBundle]);

  const renderLiveModulePreview = () => {
    switch (activeId) {
      case 'home':
        return (
          <div className="space-y-4">
            <div className="rounded-lg bg-[#0F172A] text-white p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold text-orange-400">
                  JAM College · Single-Vantage Home
                </div>
                <div className="text-sm font-bold mt-0.5">
                  Daily Operations Command View
                </div>
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-300">
                {stats.physicalAssets.length} assets
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {stats.complianceRate}%
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                  On-Schedule
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-lg font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
                  {stats.overdueCount}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                  Overdue PPMs
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  {stats.openCallouts.length}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                  Active Callouts
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {stats.openJobsCount}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                  My Open Jobs
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Campus Compliance by Building
              </div>
              {stats.buildingSummary.map((b) => (
                <div key={b.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-900 dark:text-slate-100">{b.name}</span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {b.health}% · {b.total} {b.total === 1 ? 'asset' : 'assets'}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        b.health >= 90 ? 'bg-emerald-600' : b.health >= 75 ? 'bg-amber-500' : 'bg-rose-600'
                      }`}
                      style={{ width: `${b.health}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'table':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-white">
                JAM College · Live Register Sample
              </span>
              <span className="font-mono tabular-nums">
                {stats.physicalAssets.length} active assets
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {stats.physicalAssets.slice(0, 5).map((asset) => (
                <div
                  key={asset.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {asset.assetDescription}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-200">
                        {asset.assetCode}
                      </span>{' '}
                      · {asset.building} · {asset.assignedTo || 'In-House'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-medium ${
                        asset.sfg20Tier === 'Statutory'
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {asset.sfg20Tier}
                    </div>
                    <div className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Due {asset.nextDueDate || 'Scheduled'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'ppm-schedule':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-white">
                3-View PPM Workspace · Board / Calendar / 12-Month Matrix
              </span>
              <span className="font-mono tabular-nums text-[#EA580C] dark:text-orange-400 font-semibold">
                Batch Sign-Off Ready
              </span>
            </div>
            <div className="space-y-3">
              {stats.topPpmGroups.map(([contractorName, count]) => (
                <div
                  key={contractorName}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {contractorName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Email brief ready · Checklist &amp; permit notes included
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {count} assets
                    </div>
                    <div className="text-[11px] text-[#EA580C] dark:text-orange-400 font-medium">
                      1-click group sign-off
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'risk-intelligence':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-white">
                SFG20 &amp; BSRIA Exposure Snapshot
              </span>
              <span className="font-mono tabular-nums">Live Estate Data</span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
                  {stats.statutoryCount}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Statutory Assets
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  {stats.mandatoryCount}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Mandatory Assets
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {stats.criticalHighCount}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Critical / High Risk
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Building × BSRIA Risk Breakdown
              </div>
              {stats.buildingSummary.map((b) => (
                <div
                  key={b.name}
                  className="py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                >
                  <span className="font-medium text-slate-900 dark:text-slate-100">{b.name}</span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {b.critical} Critical · {b.high} High · {b.total} Total
                  </span>
                </div>
              ))}
            </div>
          </div>
        );

      case 'contractors':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-white">
                Approved Specialist Directory
              </span>
              <span className="font-mono tabular-nums">
                {demoBundle.contractors.length} contractors
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {stats.contractorsPreview.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                      {c.name}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {c.trade} · {c.sla}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {c.linkedCount} linked assets
                    </div>
                    <div className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {c.phone}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'reactive':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-white">
                Reactive Dispatch · QR &amp; Pop-Out Breakdown Board
              </span>
              <span className="font-mono tabular-nums text-[#EA580C] dark:text-orange-400 font-semibold">
                {demoBundle.reactiveJobs.length} live jobs
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  {stats.reactiveReported.length}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">Reported</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-lg font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                  {stats.reactiveOngoing.length}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">Ongoing</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {stats.reactiveCompleted.length}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">Completed</div>
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {demoBundle.reactiveJobs.slice(0, 4).map((job) => {
                const statusLabel =
                  job.status === 'completed'
                    ? 'Completed'
                    : job.status === 'ongoing'
                    ? job.isPaused
                      ? `Paused (${job.pauseReason || 'Hold'})`
                      : 'Active Timer'
                    : 'Reported';
                return (
                  <div key={job.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        <span className="font-mono">{job.referenceNumber}</span> · {job.description}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {job.category} · {job.urgency} · {job.site}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`font-semibold ${
                          job.status === 'completed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : job.status === 'ongoing' && !job.isPaused
                            ? 'text-teal-700 dark:text-teal-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {statusLabel}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {job.assignedEngineerName || 'Open Queue'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'callouts':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-white">
                Reactive Breakdown Log · Live Sample
              </span>
              <span className="font-mono tabular-nums">
                {stats.openCallouts.length} open · {stats.resolvedCallouts.length} resolved
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {demoBundle.callouts.slice(0, 4).map((c) => {
                const statusLabel =
                  c.status === 'closed'
                    ? 'Resolved'
                    : c.status === 'ongoing'
                    ? 'Ongoing'
                    : 'Active';
                return (
                  <div key={c.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {c.assetDescription || c.defectDescription}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {c.building} · {c.contractorName} · {c.priority}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`font-semibold ${
                          c.status === 'closed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {statusLabel}
                      </div>
                      <div className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {c.referenceNumber || c.calloutDateTime?.slice(0, 10)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'my-jobs':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-white">
                4-Stage Private Kanban Board
              </span>
              <span className="font-mono tabular-nums">
                {demoBundle.personalJobs.length} tracked jobs
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  { label: 'Aware', items: stats.jobsByStage.aware },
                  { label: 'Started', items: stats.jobsByStage.started },
                  { label: 'Ongoing', items: stats.jobsByStage.ongoing },
                  { label: 'Completed', items: stats.jobsByStage.completed },
                ] as const
              ).map((col) => (
                <div
                  key={col.label}
                  className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                    <span>{col.label}</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {col.items.length}
                    </span>
                  </div>
                  {col.items.slice(0, 2).map((job) => (
                    <div
                      key={job.id}
                      className="p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-[11px] leading-snug text-slate-700 dark:text-slate-200"
                    >
                      <div className="font-medium line-clamp-2">{job.title}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                        {job.priority} · {job.linkedBuilding || 'Estate'}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        );

      case 'audit-trail': {
        const maxWork = Math.max(
          1,
          ...stats.auditTopHotspots.map((s) => s.totalWorkCount)
        );
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="text-xs text-slate-500 dark:text-slate-400">Assets Audited</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {stats.auditSummariesCount}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="text-xs text-slate-500 dark:text-slate-400">Problem Plant</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 mt-1">
                  {stats.auditProblemAssetsCount}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="text-xs text-slate-500 dark:text-slate-400">Total Events</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#EA580C] dark:text-orange-400 mt-1">
                  {stats.auditTotalEvents}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Top Ranked Problem Assets (PPM + Callouts + Reactives)
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Score / 100
                </span>
              </div>
              {stats.auditTopHotspots.map((item) => {
                const calloutPct = Math.round((item.calloutCount / maxWork) * 100);
                const reactivePct = Math.round((item.reactiveCount / maxWork) * 100);
                const ppmPct = Math.round((item.ppmLogCount / maxWork) * 100);
                return (
                  <div
                    key={item.asset.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white mr-2">
                          {item.asset.assetCode}
                        </span>
                        <span className="text-xs text-slate-700 dark:text-slate-300 truncate">
                          {item.asset.assetDescription}
                        </span>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                          item.problemScore >= 65
                            ? 'text-rose-700 dark:text-rose-400'
                            : item.problemScore >= 40
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {item.problemScore} · {item.severityBand}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                      {calloutPct > 0 && (
                        <div className="h-full bg-rose-600" style={{ width: `${calloutPct}%` }} />
                      )}
                      {reactivePct > 0 && (
                        <div className="h-full bg-amber-500" style={{ width: `${reactivePct}%` }} />
                      )}
                      {ppmPct > 0 && (
                        <div className="h-full bg-emerald-600" style={{ width: `${ppmPct}%` }} />
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <span>{item.asset.building}</span>
                      <span>
                        {item.calloutCount} callouts · {item.reactiveCount} reactives · {item.ppmLogCount} PPM
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      case 'changelog': {
        const recentLogs = demoBundle.changeLogs.slice(0, 4);
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>JAM College Live Audit Stream</span>
              <span className="font-mono tabular-nums">
                {demoBundle.changeLogs.length} recent events
              </span>
            </div>

            <div className="space-y-2">
              {recentLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {entry.title}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {entry.timestamp}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                    {entry.details}
                  </p>
                  <div className="text-[10px] font-medium text-[#EA580C] dark:text-orange-400">
                    {entry.userName || 'Estates Team'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      }
    }
  };

  return (
    <section
      id="modules"
      className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Heading */}
        <div className="max-w-3xl space-y-3">
          <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
            Complete Platform · All 10 JAM College Sections
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
            Everything your estates team runs daily—from one calm vantage point.
          </h2>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Preview all 10 modules below using real JAM College assets, schedules, reactive breakdowns, callouts, problem-asset audit rankings, jobs, and governance logs—then click any section to launch the interactive Guided Walkthrough right there.
          </p>
        </div>

        {/* Module Selector Tabs */}
        <div
          className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          role="tablist"
          aria-label="Estates CAFM Modules"
        >
          {MODULE_SPECS.map((mod) => {
            const Icon = mod.icon;
            const isActive = mod.id === activeId;
            return (
              <button
                key={mod.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveId(mod.id)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#0F172A] dark:bg-white text-white dark:text-slate-950 shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-orange-400 dark:text-[#EA580C]' : ''
                  }`}
                />
                <span>{mod.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Active Module Deep Dive (Asymmetric 12-Col Split) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Explanation Column */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="space-y-2">
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                  {activeSpec.title}
                </h3>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeSpec.summary}
                </p>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                <span className="font-semibold text-slate-950 dark:text-white">
                  Why it’s easier:{' '}
                </span>
                {activeSpec.whyEasier}
              </div>

              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {activeSpec.capabilities.map((cap, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onLaunchDemoAtView(activeSpec.id)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{activeSpec.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Opens live in interactive workspace
              </span>
            </div>
          </div>

          {/* Right Live-Data Preview Card */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col justify-between gap-6">
            {renderLiveModulePreview()}

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>Live JAM College data · Fully interactive inside the Guided Tour</span>
              <button
                type="button"
                onClick={() => onLaunchDemoAtView(activeSpec.id)}
                className="font-semibold text-[#EA580C] dark:text-orange-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open in Guided Tour →
              </button>
            </div>
          </div>
        </div>

        {/* All Modules Quick Index Grid (Balanced 2x5 for 10 Modules) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-2">
          {MODULE_SPECS.map((mod) => {
            const isSelected = mod.id === activeId;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setActiveId(mod.id)}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                  isSelected
                    ? 'border-[#0F172A] dark:border-orange-500 bg-white dark:bg-slate-900'
                    : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums font-semibold text-[#EA580C] dark:text-orange-400">
                    {mod.number}
                  </span>
                  <span>{isSelected ? 'Viewing above' : 'Preview'}</span>
                </div>
                <div className="text-sm font-semibold text-slate-950 dark:text-white">
                  {mod.shortLabel}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                  {mod.summary}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
