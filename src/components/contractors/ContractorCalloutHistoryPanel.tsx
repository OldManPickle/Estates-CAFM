import React, { useMemo, useState } from 'react';
import {
  Search,
  Calendar,
  Wrench,
  AlertCircle,
  ClipboardCheck,
  Layers,
  ChevronRight,
  History,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ContractorSupplier,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  aggregateContractorCalloutHistory,
  type ContractorCalloutHistoryItem,
  type ContractorCalloutHistoryType,
} from '../../utils/contractorContracts';

interface ContractorCalloutHistoryPanelProps {
  contractor: ContractorSupplier;
  tenantId?: string;
  assets: AssetItem[];
  ppmRegimes?: AssetPpmRegime[];
  callouts?: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onOpenCalloutDetail?: (callout: CalloutRecord) => void;
  onOpenReactiveJob?: (job: ReactiveBreakdownJob) => void;
}

type TypeFilter = 'All' | 'Assets' | 'Breakdowns' | 'PPMs';

const TYPE_FILTER_MAP: Record<Exclude<TypeFilter, 'All'>, ContractorCalloutHistoryType> = {
  Assets: 'Asset',
  Breakdowns: 'Breakdown',
  PPMs: 'PPM',
};

function formatHistoryTimestamp(raw: string): { date: string; time?: string } {
  if (!raw) return { date: 'Date TBC' };
  const trimmed = raw.trim();
  const datePart = trimmed.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    return { date: trimmed };
  }
  const [y, m, d] = datePart.split('-');
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const monthLabel = months[Number(m) - 1] || m;
  const formattedDate = `${d} ${monthLabel} ${y}`;

  if (trimmed.length >= 16 && (trimmed.includes('T') || trimmed.includes(' '))) {
    const timePart = trimmed.slice(11, 16);
    if (/^\d{2}:\d{2}$/.test(timePart) && timePart !== '00:00') {
      return { date: formattedDate, time: timePart };
    }
  }
  return { date: formattedDate };
}

function getStatusClass(status: string): string {
  const s = status.toLowerCase();
  if (s.includes('overdue') || s.includes('critical') || s.includes('failed') || s.includes('defect')) {
    return 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800';
  }
  if (s.includes('in progress') || s.includes('reported') || s.includes('due') || s.includes('remedial')) {
    return 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800';
  }
  return 'text-slate-700 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800 border-slate-200 dark:border-slate-700';
}

function getTypeBadge(type: ContractorCalloutHistoryType) {
  switch (type) {
    case 'Breakdown':
      return {
        label: 'Breakdown',
        icon: <AlertCircle className="w-3 h-3 shrink-0" />,
        className:
          'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200/80 dark:border-rose-800/80',
      };
    case 'PPM':
      return {
        label: 'PPM',
        icon: <ClipboardCheck className="w-3 h-3 shrink-0" />,
        className:
          'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
      };
    default:
      return {
        label: 'Asset',
        icon: <Wrench className="w-3 h-3 shrink-0" />,
        className:
          'text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700',
      };
  }
}

export const ContractorCalloutHistoryPanel: React.FC<ContractorCalloutHistoryPanelProps> = ({
  contractor,
  tenantId,
  assets,
  ppmRegimes = [],
  callouts = [],
  reactiveJobs = [],
  onOpenAssetPassport,
  onOpenCalloutDetail,
  onOpenReactiveJob,
}) => {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const aggregated = useMemo(
    () =>
      aggregateContractorCalloutHistory({
        contractor,
        tenantId,
        assets,
        ppmRegimes,
        callouts,
        reactiveJobs,
      }),
    [contractor, tenantId, assets, ppmRegimes, callouts, reactiveJobs]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return aggregated.items.filter((item) => {
      if (typeFilter !== 'All' && item.type !== TYPE_FILTER_MAP[typeFilter]) {
        return false;
      }

      const itemDate = item.timestamp ? item.timestamp.slice(0, 10) : '';
      if (dateFrom && (!itemDate || itemDate < dateFrom)) {
        return false;
      }
      if (dateTo && (!itemDate || itemDate > dateTo)) {
        return false;
      }

      if (q) {
        const haystack = [
          item.assetName,
          item.assetCode,
          item.reference,
          item.summary,
          item.site,
          item.location,
          item.status,
          item.type,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [aggregated.items, typeFilter, dateFrom, dateTo, searchQuery]);

  const hasActiveFilters = Boolean(typeFilter !== 'All' || dateFrom || dateTo || searchQuery.trim());

  const handleRowOpen = (item: ContractorCalloutHistoryItem) => {
    if (item.linkedCallout && onOpenCalloutDetail) {
      onOpenCalloutDetail(item.linkedCallout);
      return;
    }
    if (item.linkedReactiveJob && onOpenReactiveJob) {
      onOpenReactiveJob(item.linkedReactiveJob);
      return;
    }
    if (item.linkedAsset && onOpenAssetPassport) {
      onOpenAssetPassport(item.linkedAsset);
    }
  };

  const canOpenItem = (item: ContractorCalloutHistoryItem): boolean =>
    Boolean(
      (item.linkedCallout && onOpenCalloutDetail) ||
        (item.linkedReactiveJob && onOpenReactiveJob) ||
        (item.linkedAsset && onOpenAssetPassport)
    );

  return (
    <section
      id="contractor-callout-history-section"
      aria-labelledby="contractor-callout-history-heading"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3
            id="contractor-callout-history-heading"
            className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5"
          >
            <History className="w-4 h-4 text-slate-700 dark:text-slate-300" />
            <span>Call-Out History</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Unified log of breakdowns, PPM schedules &amp; visits, and asset call-outs linked to{' '}
            {contractor.companyName}.
          </p>
        </div>
      </div>

      {/* 4 Summary Counters — minimalist high-contrast surfaces */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-xl bg-white dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Total Call-Outs
          </span>
          <span
            id="callout-history-total-count"
            className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white mt-0.5 block"
          >
            {aggregated.counts.total}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-white dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Breakdowns
          </span>
          <span
            id="callout-history-breakdowns-count"
            className={`font-mono tabular-nums text-lg font-bold mt-0.5 block ${
              aggregated.counts.breakdowns > 0
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {aggregated.counts.breakdowns}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-white dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            PPMs
          </span>
          <span
            id="callout-history-ppms-count"
            className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white mt-0.5 block"
          >
            {aggregated.counts.ppms}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-white dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Assets Affected
          </span>
          <span
            id="callout-history-assets-count"
            className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white mt-0.5 block"
          >
            {aggregated.counts.assetsAffected}
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/35 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Type Pills */}
          <div className="flex items-center gap-1 flex-wrap" role="group" aria-label="Filter call-out history by type">
            {(['All', 'Assets', 'Breakdowns', 'PPMs'] as TypeFilter[]).map((tab) => {
              const active = typeFilter === tab;
              const tabCount =
                tab === 'All'
                  ? aggregated.counts.total
                  : tab === 'Breakdowns'
                  ? aggregated.counts.breakdowns
                  : tab === 'PPMs'
                  ? aggregated.counts.ppms
                  : aggregated.counts.assets;
              return (
                <button
                  key={tab}
                  type="button"
                  id={`callout-history-filter-${tab.toLowerCase()}`}
                  onClick={() => setTypeFilter(tab)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab}{' '}
                  <span className={`font-mono text-[10px] ${active ? 'opacity-80' : 'text-slate-400'}`}>
                    ({tabCount})
                  </span>
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setTypeFilter('All');
                setDateFrom('');
                setDateTo('');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Search + Date Range */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <div className="sm:col-span-6 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              id="callout-history-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search asset, reference, or site..."
              className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-slate-400 dark:focus:border-slate-500 outline-none"
            />
          </div>

          <div className="sm:col-span-3 relative">
            <Calendar className="w-3 h-3 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              id="callout-history-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Filter call-out history from date"
              title="From date"
              className="w-full pl-7 pr-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-800 dark:text-slate-200 focus:border-slate-400 outline-none"
            />
          </div>

          <div className="sm:col-span-3 relative">
            <Calendar className="w-3 h-3 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              id="callout-history-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Filter call-out history to date"
              title="To date"
              className="w-full pl-7 pr-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-800 dark:text-slate-200 focus:border-slate-400 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Horizontal-Divider Feed / Table */}
      {aggregated.items.length === 0 ? (
        <div
          id="callout-history-empty-state"
          className="p-8 text-center bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl space-y-1.5"
        >
          <Layers className="w-6 h-6 text-slate-400 mx-auto" />
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            No call-out history recorded yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Breakdowns, scheduled PPM visits, and asset service logs linked to{' '}
            {contractor.companyName} will appear here automatically.
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-6 text-center bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl space-y-1">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            No call-outs match your current filters
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Try clearing the date range, type filter, or search term.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3 whitespace-nowrap">Date / Time</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Type</th>
                  <th className="py-2.5 px-3">Asset &amp; Location</th>
                  <th className="py-2.5 px-3">Reference / Summary</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">Status</th>
                  <th className="py-2.5 px-2 w-7" aria-hidden="true" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredItems.map((item) => {
                  const formatted = formatHistoryTimestamp(item.timestamp);
                  const typeMeta = getTypeBadge(item.type);
                  const clickable = canOpenItem(item);

                  return (
                    <tr
                      key={item.id}
                      onClick={clickable ? () => handleRowOpen(item) : undefined}
                      className={`transition-colors ${
                        clickable
                          ? 'hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer group'
                          : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap align-top">
                        <div className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                          {formatted.date}
                        </div>
                        {formatted.time && (
                          <div className="font-mono tabular-nums text-[10px] text-slate-400">
                            {formatted.time}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap align-top">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${typeMeta.className}`}
                        >
                          {typeMeta.icon}
                          <span>{typeMeta.label}</span>
                        </span>
                      </td>

                      <td className="py-2.5 px-3 align-top max-w-[200px]">
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.assetCode ? (
                            <>
                              <span className="font-mono text-slate-600 dark:text-slate-400 mr-1">
                                {item.assetCode}
                              </span>
                              <span>{item.assetName || 'Equipment'}</span>
                            </>
                          ) : (
                            <span>{item.assetName || 'General Site'}</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.site}
                          {item.location ? ` · ${item.location}` : ''}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 align-top max-w-[240px]">
                        <div className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {item.reference}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                          {item.summary}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap text-right align-top">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-medium border ${getStatusClass(
                            item.status
                          )}`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td className="py-2.5 px-2 align-middle text-right">
                        {clickable && (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-3 py-2 bg-slate-50/70 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>
              Showing <strong className="text-slate-700 dark:text-slate-200">{filteredItems.length}</strong> of{' '}
              {aggregated.items.length} record{aggregated.items.length === 1 ? '' : 's'}
            </span>
            <span>Click any linked row to open its record drawer</span>
          </div>
        </div>
      )}
    </section>
  );
};
