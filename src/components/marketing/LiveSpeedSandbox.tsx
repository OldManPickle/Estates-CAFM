import React, { useMemo, useState } from 'react';
import {
  Search,
  ArrowRight,
  Clock,
  CheckCircle2,
  X,
  Building2,
  Wrench,
  ShieldAlert,
  Calendar,
  ExternalLink,
} from 'lucide-react';
import { AssetItem } from '../../types';

interface LiveSpeedSandboxProps {
  assets: AssetItem[];
  onLaunchDemoAtView: (
    view?:
      | 'home'
      | 'table'
      | 'ppm-schedule'
      | 'risk-intelligence'
      | 'contractors'
      | 'callouts'
      | 'audit-trail'
      | 'my-jobs'
      | 'changelog'
  ) => void;
}

type QuickFilterKey = 'all' | 'statutory' | 'high-risk' | 'london-house' | 'wgh';

interface WorkflowComparisonItem {
  id: string;
  label: string;
  legacySteps: string[];
  estatesSteps: string[];
  estatesTargetView: 'table' | 'ppm-schedule' | 'risk-intelligence' | 'contractors' | 'audit-trail';
  estatesCtaLabel: string;
}

const WORKFLOW_COMPARISONS: WorkflowComparisonItem[] = [
  {
    id: 'filter-statutory',
    label: 'Find overdue statutory plant',
    legacySteps: [
      'Log in and wait for dashboard frames to load',
      'Open Maintenance → Compliance → Asset Reports',
      'Set dropdown criteria and submit a server query',
      'Wait for paginated table postback to render results',
    ],
    estatesSteps: [
      'Press Ctrl+K from any screen (or click Statutory / Overdue in the filter toolbar)',
      'Matching assets filter instantaneously with zero reloads',
      'Click any row to inspect its slide-over Asset Passport without leaving the register',
    ],
    estatesTargetView: 'table',
    estatesCtaLabel: 'Try Asset Register Live',
  },
  {
    id: 'batch-ppm',
    label: 'Sign off monthly contractor PPMs',
    legacySteps: [
      'Open each individual work order one by one',
      'Click through multiple popup tabs to record completion date',
      'Manually calculate and re-enter the next service date',
      'Repeat for every boiler, pump, or fan on the visit sheet',
    ],
    estatesSteps: [
      'Open the rolling 12-Month PPM Schedule grouped by contractor',
      'Tick the contractor group or full month batch once',
      'Log date, WO ref, and condition — Next Due Dates roll forward automatically',
    ],
    estatesTargetView: 'ppm-schedule',
    estatesCtaLabel: 'Try PPM Schedule Live',
  },
  {
    id: 'board-pack',
    label: 'Export a board compliance report',
    legacySteps: [
      'Open separate report designer or submit an IT request',
      'Wait for background queue generation or CSV clean-up in Excel',
      'Manually rebuild risk summaries before committee meetings',
    ],
    estatesSteps: [
      'Filter to the building, risk tier, or SFG20 category you need',
      'Click Export PDF, Excel, or CSV from the top workspace bar',
      'Formatted compliance audit pack downloads immediately',
    ],
    estatesTargetView: 'risk-intelligence',
    estatesCtaLabel: 'Try Risk & Compliance Live',
  },
  {
    id: 'emergency-call',
    label: 'Dispatch an out-of-hours contractor',
    legacySteps: [
      'Search email threads or shared drives for an updated callout sheet',
      'Check whether the contractor covers that specific building or asset',
      'Log the breakdown later in a separate helpdesk portal',
    ],
    estatesSteps: [
      'Open the built-in 24/7 Emergency Directory filtered by trade',
      'See the assigned contractor, SLA tier, and direct emergency phone',
      'Log the reactive callout linked straight to the physical asset',
    ],
    estatesTargetView: 'contractors',
    estatesCtaLabel: 'Try Contractors Directory Live',
  },
  {
    id: 'spot-problem-assets',
    label: 'Spot repeat-fault problem plant',
    legacySteps: [
      'Export separate spreadsheets for PPM completions, callouts, and reactive tickets',
      'Manually reconcile asset codes with VLOOKUPs in Excel',
      'Build pivot tables to guess which boilers or lifts are failing most',
      'Chase separate notes to record Watchlist or CapEx replacement decisions',
    ],
    estatesSteps: [
      'Open Maintenance & Callout Audit Trail from More ▾ or Ctrl+K',
      'Review ranked 0–100 Problem Scores and the Top 10 stacked hotspot chart immediately',
      'Flag Watchlist / Replace Planned inline, inspect the slide-over timeline, and export CSV',
    ],
    estatesTargetView: 'audit-trail',
    estatesCtaLabel: 'Try Maintenance Audit Trail Live',
  },
];

export const LiveSpeedSandbox: React.FC<LiveSpeedSandboxProps> = ({
  assets,
  onLaunchDemoAtView,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilterKey>('all');
  const [selectedAsset, setSelectedAsset] = useState<AssetItem | null>(null);
  const [activeWorkflowId, setActiveWorkflowId] = useState<string>(WORKFLOW_COMPARISONS[0].id);

  const physicalAssets = useMemo(
    () => assets.filter((a) => !a.isVirtualParent),
    [assets]
  );

  // Measure real client-side filter execution time on the live JAM College dataset
  const filterResult = useMemo(() => {
    const start = performance.now();
    const q = searchQuery.trim().toLowerCase();

    const matched = physicalAssets.filter((asset) => {
      if (quickFilter === 'statutory' && asset.sfg20Tier !== 'Statutory') return false;
      if (
        quickFilter === 'high-risk' &&
        asset.bsriaRisk !== 'Critical' &&
        asset.bsriaRisk !== 'High'
      ) {
        return false;
      }
      if (
        quickFilter === 'london-house' &&
        !(asset.building || '').toLowerCase().includes('london house')
      ) {
        return false;
      }
      if (
        quickFilter === 'wgh' &&
        !(asset.building || '').toLowerCase().includes('jam college house') &&
        !(asset.building || '').toLowerCase().includes('william goodenough')
      ) {
        return false;
      }

      if (!q) return true;
      return (
        (asset.assetCode || '').toLowerCase().includes(q) ||
        (asset.assetDescription || '').toLowerCase().includes(q) ||
        (asset.building || '').toLowerCase().includes(q) ||
        (asset.assetSystem || '').toLowerCase().includes(q) ||
        (asset.assignedTo || '').toLowerCase().includes(q) ||
        (asset.location || '').toLowerCase().includes(q)
      );
    });

    const elapsedMs = Math.max(0.05, performance.now() - start);
    return { matched, elapsedMs };
  }, [physicalAssets, searchQuery, quickFilter]);

  const activeWorkflow =
    WORKFLOW_COMPARISONS.find((w) => w.id === activeWorkflowId) || WORKFLOW_COMPARISONS[0];

  const previewRows = filterResult.matched.slice(0, 6);

  const filterButtons: { key: QuickFilterKey; label: string }[] = [
    { key: 'all', label: 'All Plant' },
    { key: 'statutory', label: 'Statutory SFG20' },
    { key: 'high-risk', label: 'Critical & High Risk' },
    { key: 'london-house', label: 'London House' },
    { key: 'wgh', label: 'JAM College House' },
  ];

  return (
    <section
      id="live-speed"
      className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Heading */}
        <div className="max-w-3xl space-y-3">
          <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
            Live Speed Proof · Measured in Your Browser
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            Don’t take speed claims on faith. Filter the live register right here.
          </h2>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Legacy CAFM tools send every filter click back to a slow server, forcing you through page reloads and spinner bars. Below is the actual JAM College asset register loaded directly in your browser—type anything or click a filter and watch the real execution timer.
          </p>
        </div>

        {/* Interactive Live Filter Bench */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 overflow-hidden">
          {/* Controls Bar */}
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
              <div className="relative flex-1 max-w-xl">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Type boiler, lift, fire, Hamworthy, London House, or an asset code..."
                  aria-label="Filter live sample asset register"
                  className="w-full pl-10 pr-9 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#EA580C] focus:bg-white dark:focus:bg-slate-800 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Real Measured Telemetry Readout (Genuine performance.now() output) */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400 shrink-0">
                <span>
                  Showing{' '}
                  <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {filterResult.matched.length}
                  </strong>{' '}
                  of{' '}
                  <span className="font-mono tabular-nums">{physicalAssets.length}</span>{' '}
                  assets
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-orange-400" />
                  <span>
                    Filter time:{' '}
                    <strong className="font-mono tabular-nums text-[#EA580C] dark:text-orange-400">
                      {filterResult.elapsedMs < 1
                        ? `${filterResult.elapsedMs.toFixed(2)} ms`
                        : `${filterResult.elapsedMs.toFixed(1)} ms`}
                    </strong>
                  </span>
                </span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
                  Zero page reloads
                </span>
              </div>
            </div>

            {/* Interactive Segmented Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80"
                role="tablist"
                aria-label="Quick register filters"
              >
                {filterButtons.map((btn) => {
                  const isActive = quickFilter === btn.key;
                  return (
                    <button
                      key={btn.key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setQuickFilter(btn.key)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onLaunchDemoAtView('table')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] dark:text-orange-400 hover:text-[#C2410C] dark:hover:text-orange-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open all {physicalAssets.length} assets in full workspace</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Live Filtered Rows + Instant Passport Preview Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-8 overflow-x-auto">
              {previewRows.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No matching plant assets for “{searchQuery}”
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Try searching for “Boiler”, “Lift”, “Fire”, “Pump”, or reset the filter above.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setQuickFilter('all');
                    }}
                    className="mt-2 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/80">
                      <th className="py-3 px-4">Asset Code</th>
                      <th className="py-3 px-4">Equipment & Building</th>
                      <th className="py-3 px-4 hidden sm:table-cell">SFG20 / Risk</th>
                      <th className="py-3 px-4 hidden md:table-cell">Next PPM Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 bg-white dark:bg-slate-900/50">
                    {previewRows.map((asset) => {
                      const isSelected = selectedAsset?.id === asset.id;
                      return (
                        <tr
                          key={asset.id}
                          onClick={() => setSelectedAsset(asset)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-orange-50/60 dark:bg-orange-950/25'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {asset.assetCode}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                              {asset.assetDescription}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {asset.building} · {asset.location || asset.assetSystem}
                            </div>
                          </td>
                          <td className="py-3 px-4 hidden sm:table-cell whitespace-nowrap text-xs text-slate-700 dark:text-slate-300">
                            <span
                              className={
                                asset.sfg20Tier === 'Statutory'
                                  ? 'font-semibold text-rose-700 dark:text-rose-400'
                                  : 'font-medium text-slate-700 dark:text-slate-300'
                              }
                            >
                              {asset.sfg20Tier}
                            </span>
                            <span className="mx-1.5 text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span>{asset.bsriaRisk} Risk</span>
                          </td>
                          <td className="py-3 px-4 hidden md:table-cell font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {asset.nextDueDate || 'Scheduled'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {filterResult.matched.length > 6 && (
                <div className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span>
                    Showing first 6 of {filterResult.matched.length} matching records. Click any row to preview its passport.
                  </span>
                  <button
                    type="button"
                    onClick={() => onLaunchDemoAtView('table')}
                    className="font-semibold text-[#EA580C] dark:text-orange-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View all
                  </button>
                </div>
              )}
            </div>

            {/* Instant Asset Passport Quick-Inspector */}
            <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 p-5 flex flex-col justify-between gap-4">
              {selectedAsset || previewRows[0] ? (
                (() => {
                  const inspected = selectedAsset || previewRows[0];
                  return (
                    <>
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            Instant Asset Preview
                          </span>
                          <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                            {inspected.assetCode}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                            {inspected.assetDescription}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {inspected.assetSystem} · {inspected.assetStatus}
                          </p>
                        </div>

                        <dl className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                          <div className="flex items-start justify-between gap-3">
                            <dt className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5 shrink-0">
                              <Building2 className="w-3.5 h-3.5" />
                              <span>Location</span>
                            </dt>
                            <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
                              {inspected.building}
                              {inspected.location ? ` · ${inspected.location}` : ''}
                            </dd>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <dt className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5 shrink-0">
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>Compliance</span>
                            </dt>
                            <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
                              {inspected.sfg20Tier} · BSRIA {inspected.bsriaRisk}
                            </dd>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <dt className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5 shrink-0">
                              <Wrench className="w-3.5 h-3.5" />
                              <span>Servicing</span>
                            </dt>
                            <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
                              {inspected.assignedTo || 'In-House Estates'}
                            </dd>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <dt className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5 shrink-0">
                              <Calendar className="w-3.5 h-3.5" />
                              <span>PPM Cycle</span>
                            </dt>
                            <dd className="text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                              {inspected.ppmFrequency || 'Annual'} · Due {inspected.nextDueDate || 'TBD'}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <button
                        type="button"
                        onClick={() => onLaunchDemoAtView('table')}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Inspect Full QR Passport in Live Demo</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </>
                  );
                })()
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Select any row to inspect its asset passport details instantly.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Real-World Workflow Comparison */}
        <div className="space-y-6 pt-2">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                How everyday jobs actually feel side by side
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Select a real estates task to compare typical legacy CAFM steps against Estates CAFM.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
              {WORKFLOW_COMPARISONS.map((wf) => {
                const active = wf.id === activeWorkflow.id;
                return (
                  <button
                    key={wf.id}
                    type="button"
                    onClick={() => setActiveWorkflowId(wf.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {wf.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Typical Legacy CAFM */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Typical Legacy CAFM Workflow
                </h4>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {activeWorkflow.legacySteps.length} steps · Multi-page reloads
                </span>
              </div>
              <ol className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
                {activeWorkflow.legacySteps.map((stepText, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500 mt-0.5 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span>{stepText}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Estates CAFM */}
            <div className="rounded-xl border border-slate-900/20 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <h4 className="text-sm font-semibold text-slate-950 dark:text-white">
                    Estates CAFM Workflow
                  </h4>
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#EA580C] dark:text-orange-400">
                    {activeWorkflow.estatesSteps.length} steps · Instant in-app view
                  </span>
                </div>
                <ol className="space-y-3 text-sm text-slate-800 dark:text-slate-200">
                  {activeWorkflow.estatesSteps.map((stepText, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                      <span>{stepText}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onLaunchDemoAtView(activeWorkflow.estatesTargetView)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] dark:text-orange-400 hover:text-[#C2410C] dark:hover:text-orange-300 transition-colors cursor-pointer"
                >
                  <span>{activeWorkflow.estatesCtaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
