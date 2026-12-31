import React, { useMemo, useState } from 'react';
import {
  Building2,
  FileCheck2,
  Layers,
  Network,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { RelationalDataset, RelationalEntityType } from '../../utils/relationalGraph';
import {
  buildConnectedWorkstreams,
  buildConnectorBoardData,
  type ConnectedWorkstreamThread,
} from '../../utils/connectedHubEngine';
import {
  ConnectedWorkstreamCanvas,
  type WorkstreamFilterKey,
} from './ConnectedWorkstreamCanvas';
import { ConnectedModuleConnectorMap } from './ConnectedModuleConnectorMap';
import { ConnectedPaperworkGateView } from './ConnectedPaperworkGateView';

export type ConnectedHubTabId = 'workstreams' | 'connector-map' | 'paperwork-gate';

export interface UnifiedConnectedHubViewProps {
  dataset: RelationalDataset;
  canViewCommercial: boolean;
  canApprovePos: boolean;
  initialTab?: ConnectedHubTabId;
  onNavigateEntity: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenAsset360?: (assetId: string) => void;
  onCreatePoForThread?: (thread: ConnectedWorkstreamThread) => void;
  onReviewQuotesForThread?: (thread: ConnectedWorkstreamThread) => void;
  onUploadPaperworkForThread?: (
    thread: ConnectedWorkstreamThread,
    category: 'rams' | 'certificate' | 'invoice'
  ) => void;
  onRequestCertViaMagicLink?: (thread: ConnectedWorkstreamThread) => void;
  onApprovePoPayment?: (thread: ConnectedWorkstreamThread) => Promise<void> | void;
}

export const UnifiedConnectedHubView: React.FC<UnifiedConnectedHubViewProps> = ({
  dataset,
  canViewCommercial,
  canApprovePos,
  initialTab = 'workstreams',
  onNavigateEntity,
  onOpenAsset360,
  onCreatePoForThread,
  onReviewQuotesForThread,
  onUploadPaperworkForThread,
  onRequestCertViaMagicLink,
  onApprovePoPayment,
}) => {
  const [activeTab, setActiveTab] = useState<ConnectedHubTabId>(initialTab);
  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [selectedBuilding, setSelectedBuilding] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [workstreamFilter, setWorkstreamFilter] = useState<WorkstreamFilterKey>('all');
  const [gateFocusThreadId, setGateFocusThreadId] = useState<string | null>(null);

  const workstreamSummary = useMemo(
    () =>
      buildConnectedWorkstreams(dataset, {
        building: selectedBuilding,
        filter: workstreamFilter,
        searchQuery,
        canViewCommercial,
      }),
    [dataset, selectedBuilding, workstreamFilter, searchQuery, canViewCommercial]
  );

  // Paperwork Gate always sees all threads in the selected building/search scope so tab transitions work seamlessly
  const unfilteredBuildingSummary = useMemo(
    () =>
      buildConnectedWorkstreams(dataset, {
        building: selectedBuilding,
        filter: 'all',
        searchQuery,
        canViewCommercial,
      }),
    [dataset, selectedBuilding, searchQuery, canViewCommercial]
  );

  const connectorBoard = useMemo(
    () =>
      buildConnectorBoardData(dataset, {
        building: selectedBuilding,
        searchQuery,
        canViewCommercial,
      }),
    [dataset, selectedBuilding, searchQuery, canViewCommercial]
  );

  const handleOpenPaperworkGateForThread = (thread: ConnectedWorkstreamThread) => {
    setGateFocusThreadId(thread.id);
    setActiveTab('paperwork-gate');
  };

  const handleOpenPaperworkGateForThreadId = (threadId: string) => {
    setGateFocusThreadId(threadId);
    setActiveTab('paperwork-gate');
  };

  const tabs: Array<{
    id: ConnectedHubTabId;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'workstreams',
      label: 'Workstream Canvas',
      description: '5-stage live threads & missing-link fixes',
      icon: Layers,
    },
    {
      id: 'connector-map',
      label: 'Connector Map',
      description: 'Hover-to-illuminate 4-column SVG graph',
      icon: Network,
    },
    {
      id: 'paperwork-gate',
      label: 'Paperwork Gate',
      description: 'RAMS, Certs & 3-way PO invoice sign-off',
      icon: FileCheck2,
    },
  ];

  return (
    <div id="unified-connected-hub-view" className="space-y-5">
      {/* Calm High-Contrast Header Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200 border border-[#E5E7EB] dark:border-slate-700">
                <Sparkles className="w-3 h-3" />
                Unified Connected Hub
              </span>
              {!canViewCommercial && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F3F4F6] text-[#6B7280] border border-[#E5E7EB]">
                  Operational Mode (Commercial Figures Redacted)
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111827] dark:text-white">
              Connected Operations, Visual Connector &amp; Paperwork Gate
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280] dark:text-slate-400">
              See how Assets, PPMs, Reactives, Contractor Callouts, Purchase Orders, and Compliance Paperwork connect end-to-end — and resolve missing POs or certificates in 1 click.
            </p>
          </div>

          {/* 3-Tab Switcher */}
          <div
            role="tablist"
            aria-label="Connected Hub views"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-800 shrink-0"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`connected-hub-tab-${tab.id}`}
                  role="tab"
                  aria-selected={isSelected}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#111827] text-white dark:bg-white dark:text-[#111827] shadow-2xs'
                      : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary KPI Strip + Building & Search Controls */}
        <div className="pt-3 border-t border-[#E5E7EB] dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1">
            <div className="rounded-xl bg-[#F8F9FA] dark:bg-slate-950/60 border border-[#E5E7EB] dark:border-slate-800 px-3 py-2">
              <p className="text-[11px] font-medium text-[#6B7280]">Active Threads</p>
              <p className="text-lg font-bold font-mono text-[#111827] dark:text-white">
                {unfilteredBuildingSummary.counts.all}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8F9FA] dark:bg-slate-950/60 border border-[#E5E7EB] dark:border-slate-800 px-3 py-2">
              <p className="text-[11px] font-medium text-[#6B7280]">Missing Paperwork</p>
              <p
                className={`text-lg font-bold font-mono ${
                  unfilteredBuildingSummary.counts.missingPaperwork > 0
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-[#111827] dark:text-white'
                }`}
              >
                {unfilteredBuildingSummary.counts.missingPaperwork}
              </p>
            </div>
            {canViewCommercial ? (
              <>
                <div className="rounded-xl bg-[#F8F9FA] dark:bg-slate-950/60 border border-[#E5E7EB] dark:border-slate-800 px-3 py-2">
                  <p className="text-[11px] font-medium text-[#6B7280]">Missing PO</p>
                  <p
                    className={`text-lg font-bold font-mono ${
                      unfilteredBuildingSummary.counts.missingPo > 0
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-[#111827] dark:text-white'
                    }`}
                  >
                    {unfilteredBuildingSummary.counts.missingPo}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8F9FA] dark:bg-slate-950/60 border border-[#E5E7EB] dark:border-slate-800 px-3 py-2">
                  <p className="text-[11px] font-medium text-[#6B7280]">3-Way Matched</p>
                  <p className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-400">
                    {unfilteredBuildingSummary.counts.matched3Way}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl bg-[#F8F9FA] dark:bg-slate-950/60 border border-[#E5E7EB] dark:border-slate-800 px-3 py-2">
                  <p className="text-[11px] font-medium text-[#6B7280]">Overdue PPM</p>
                  <p
                    className={`text-lg font-bold font-mono ${
                      unfilteredBuildingSummary.counts.overduePpm > 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-[#111827] dark:text-white'
                    }`}
                  >
                    {unfilteredBuildingSummary.counts.overduePpm}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8F9FA] dark:bg-slate-950/60 border border-[#E5E7EB] dark:border-slate-800 px-3 py-2">
                  <p className="text-[11px] font-medium text-[#6B7280]">Buildings</p>
                  <p className="text-lg font-bold font-mono text-[#111827] dark:text-white">
                    {unfilteredBuildingSummary.buildings.length}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Building Filter + Search */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative">
              <Building2 className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="connected-hub-building-select"
                aria-label="Filter Connected Hub by building"
                value={selectedBuilding}
                onChange={(e) => setSelectedBuilding(e.target.value)}
                className="pl-8 pr-7 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#111827]/15 cursor-pointer"
              >
                <option value="ALL">All Buildings ({unfilteredBuildingSummary.buildings.length})</option>
                {unfilteredBuildingSummary.buildings.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex-1 sm:w-60">
              <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="connected-hub-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search asset, PO, callout, contractor…"
                className="w-full pl-8 pr-7 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#111827]/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Active Visual Tab Body */}
      {activeTab === 'workstreams' && (
        <ConnectedWorkstreamCanvas
          summary={workstreamSummary}
          activeFilter={workstreamFilter}
          onFilterChange={setWorkstreamFilter}
          canViewCommercial={canViewCommercial}
          onNavigateEntity={onNavigateEntity}
          onOpenAsset360={onOpenAsset360}
          onCreatePoForThread={onCreatePoForThread}
          onReviewQuotesForThread={onReviewQuotesForThread}
          onOpenPaperworkGateForThread={handleOpenPaperworkGateForThread}
          onUploadPaperworkForThread={(thread) =>
            onUploadPaperworkForThread?.(thread, 'certificate')
          }
          onResetFilters={() => {
            setSelectedBuilding('ALL');
            setSearchQuery('');
            setWorkstreamFilter('all');
          }}
        />
      )}

      {activeTab === 'connector-map' && (
        <ConnectedModuleConnectorMap
          board={connectorBoard}
          canViewCommercial={canViewCommercial}
          onNavigateEntity={onNavigateEntity}
          onOpenAsset360={onOpenAsset360}
          onOpenPaperworkGateForThreadId={handleOpenPaperworkGateForThreadId}
        />
      )}

      {activeTab === 'paperwork-gate' && (
        <ConnectedPaperworkGateView
          summary={unfilteredBuildingSummary}
          initialSelectedThreadId={gateFocusThreadId}
          canViewCommercial={canViewCommercial}
          canApprovePos={canApprovePos}
          onNavigateEntity={onNavigateEntity}
          onOpenAsset360={onOpenAsset360}
          onCreatePoForThread={onCreatePoForThread}
          onReviewQuotesForThread={onReviewQuotesForThread}
          onUploadPaperworkForThread={onUploadPaperworkForThread}
          onRequestCertViaMagicLink={onRequestCertViaMagicLink}
          onApprovePoPayment={onApprovePoPayment}
        />
      )}
    </div>
  );
};
